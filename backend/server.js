// Main server file
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middleware - Configure CORS properly
const corsOptions = {
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Database Connection (skip during tests - test setup uses mongodb-memory-server)
if (process.env.NODE_ENV !== 'test') {
  const connectDB = require('./config/db');
  connectDB();
}

// Import Routes
const authRoutes = require('./routes/authRoutes');
const participantRoutes = require('./routes/participantRoutes');
const organizerRoutes = require('./routes/organizerRoutes');
const eventRoutes = require('./routes/eventRoutes');
const registrationRoutes = require('./routes/registrationRoutes');
const adminRoutes = require('./routes/adminRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const teamRoutes = require('./routes/teamRoutes');
const discussionRoutes = require('./routes/discussionRoutes');

// Use Routes
app.use('/api/auth', authRoutes);
app.use('/api/participants', participantRoutes);
app.use('/api/organizers', organizerRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/discussions', discussionRoutes);

// Seed admin account
const seedAdmin = async () => {
  try {
    const Admin = require('./models/Admin');
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@felicity.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

    console.log('Attempting to seed admin with email:', adminEmail);

    const existingAdmin = await Admin.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const newAdmin = await Admin.create({ email: adminEmail, password: adminPassword });
      console.log('✓ Admin account created successfully:', adminEmail);
      console.log('✓ Admin ID:', newAdmin._id);
    } else {
      console.log('✓ Admin account already exists:', adminEmail);
      console.log('✓ Admin ID:', existingAdmin._id);
    }
  } catch (error) {
    console.error('✗ Error seeding admin:', error.message);
    console.error('Full error:', error);
  }
};

// Seed admin after DB connection (skip during tests)
if (process.env.NODE_ENV !== 'test') {
  setTimeout(seedAdmin, 2000);
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!' });
});

const PORT = process.env.PORT || 5000;

let server;
if (process.env.NODE_ENV !== 'test') {
  server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
} else {
  // During tests, create a dummy server object for Socket.IO
  const http = require('http');
  server = http.createServer(app);
}

// Socket.IO Setup for Real-time Discussion Forum
const socketIO = require('socket.io');
const io = socketIO(server, {
  cors: {
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true
  }
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join event discussion room
  socket.on('join-event', (eventId) => {
    socket.join(`event-${eventId}`);
    console.log(`User ${socket.id} joined event-${eventId}`);
  });

  // Leave event discussion room
  socket.on('leave-event', (eventId) => {
    socket.leave(`event-${eventId}`);
    console.log(`User ${socket.id} left event-${eventId}`);
  });

  // New message
  socket.on('new-message', (data) => {
    io.to(`event-${data.eventId}`).emit('message-received', data.message);
  });

  // Message deleted
  socket.on('delete-message', (data) => {
    io.to(`event-${data.eventId}`).emit('message-deleted', data.messageId);
  });

  // Message pinned/unpinned
  socket.on('pin-message', (data) => {
    io.to(`event-${data.eventId}`).emit('message-pinned', data);
  });

  // User typing indicator
  socket.on('typing', (data) => {
    socket.to(`event-${data.eventId}`).emit('user-typing', {
      userName: data.userName,
      eventId: data.eventId
    });
  });

  // User stopped typing
  socket.on('stop-typing', (data) => {
    socket.to(`event-${data.eventId}`).emit('user-stopped-typing', {
      userName: data.userName,
      eventId: data.eventId
    });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

module.exports = { app, server, io };

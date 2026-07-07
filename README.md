# Felicity Events Platform

A comprehensive event management system for IIIT Hyderabad's Felicity festival, featuring multi-role access, event registration, team management, and real-time analytics.

## 🚀 Key Features

### **Authentication & User Management**
- **Multi-role authentication** (Admin, Organizer, Participant)
- **JWT-based secure sessions** with role-based access control
- **Email verification** for participant registration
- **Profile management** for all user roles

### **Event Management System**
- **Event creation & publishing** by organizers
- **Advanced filtering & search** (fuzzy search, date range, event type)
- **Merchandise events** with variant management (size, color, stock)
- **Event status tracking** (Draft → Published → Ongoing → Completed)
- **Registration limits & deadline enforcement**

### **Registration & Ticketing**
- **Individual & team registration** support
- **QR code ticket generation** for each registration
- **Email ticket delivery** with HTML templates
- **Registration cancellation** with validation and email notifications
- **Payment status tracking** (Paid/Pending for paid events)

### **Participant Dashboard**
- **Upcoming events** with cancel registration functionality
- **Participation history** with filtering (all/normal/merchandise/completed/cancelled)
- **Clickable event records** for quick navigation
- **Ticket ID copying** with visual feedback
- **Calendar export** for selected events (.ics format)
- **Top 5 trending events** (last 24 hours) sidebar

### **Organizer Dashboard**
- **Event analytics** with registration statistics
- **Participant management** with attendance tracking
- **QR code scanning** for event check-in
- **Discord webhook integration** for real-time notifications
- **Registration milestone alerts** (10, 25, 50, 100+ registrations)

### **Admin Dashboard**
- **Organizer management** (create, view, delete)
- **Password reset workflow** for organizers
- **System-wide analytics** and monitoring
- **User management** across all roles

### **Team Management**
- **Team creation** with unique invite codes
- **Team member invitations** via email/code
- **Team registration** for team-based events
- **Team dashboard** for member management

### **Calendar Integration**
- **Individual event export** to .ics format
- **Batch export** for multiple selected events
- **Google Calendar & Outlook** direct integration links
- **Automatic timezone handling**

### **Email System**
- **Registration confirmation emails** with QR codes
- **Cancellation confirmation emails** with refund details
- **Team invitation emails**
- **Password reset notifications**
- **Development mode** with console logging when email API not configured

### **Real-time Features**
- **Discord webhook notifications** for new registrations
- **Live attendance tracking** via QR scanning
- **Trending events** updated in real-time
- **Registration count updates** without page refresh

## 🛠️ Technical Implementation

### **Backend Architecture**
- **Node.js with Express.js** REST API
- **MongoDB with Mongoose** ODM
- **JWT authentication middleware**
- **Role-based route protection**
- **Comprehensive error handling**

### **Frontend Architecture**
- **React.js with functional components**
- **React Router for navigation**
- **Context API for state management**
- **Responsive CSS with CSS variables**
- **Modern UI with hover effects and transitions**

### **Third-party Integrations**
- **Brevo (Sendinblue)** for email delivery
- **QR code generation** for tickets
- **Discord webhooks** for notifications
- **.ics file generation** for calendar exports


## 🚀 Quick Start

1. **Backend Setup**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Configure .env with your settings
   npm run dev
   ```

2. **Frontend Setup**
   ```bash
   cd frontend
   npm install
   cp .env.example .env
   # Set REACT_APP_API_URL to backend URL
   npm start
   ```

## 👥 User Roles

1. **Admin**
   - System administration
   - Organizer management
   - Password reset approvals

2. **Organizer**
   - Event creation & management
   - Participant tracking
   - Attendance management

3. **Participant**
   - Event browsing & registration
   - Ticket management
   - Team participation

---
*Built for IIIT Hyderabad Felicity Festival*
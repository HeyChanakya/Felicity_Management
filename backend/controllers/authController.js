// Auth Controller - Handle authentication for all user types
const Participant = require('../models/Participant');
const Organizer = require('../models/Organizer');
const Admin = require('../models/Admin');
const generateToken = require('../utils/generateToken');
const validator = require('validator');

// @desc    Register participant
// @route   POST /api/auth/register/participant
// @access  Public
const registerParticipant = async (req, res) => {
  try {
    console.log('=== Registration Request Received ===');
    console.log('Request Body:', req.body);
    
    const { firstName, lastName, email, password, participantType, collegeName, contactNumber } = req.body;

    // Validate required fields
    if (!firstName || !lastName || !email || !password || !participantType) {
      console.log('Validation failed: Missing required fields');
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    // Validate email format
    if (!validator.isEmail(email)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }

    // Check if IIIT student and validate email domain (strict validation)
    if (participantType === 'IIIT') {
      const emailDomain = email.split('@')[1];
      const validDomains = ['iiit.ac.in', 'students.iiit.ac.in', 'research.iiit.ac.in'];
      if (!emailDomain || !validDomains.includes(emailDomain.toLowerCase())) {
        return res.status(400).json({ 
          message: 'IIIT students must use their official IIIT email address (@iiit.ac.in, @students.iiit.ac.in, or @research.iiit.ac.in)' 
        });
      }
    }

    // Validate college name for Non-IIIT students
    if (participantType === 'Non-IIIT' && (!collegeName || collegeName.trim().length === 0)) {
      return res.status(400).json({ message: 'College name is required for Non-IIIT students' });
    }

    // Check if user already exists
    const existingUser = await Participant.findOne({ email });
    if (existingUser) {
      console.log('User already exists:', email);
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    console.log('Creating new participant...');
    
    // Create participant
    const participant = await Participant.create({
      firstName,
      lastName,
      email,
      password,
      participantType,
      collegeName,
      contactNumber
    });

    console.log('Participant created successfully:', participant._id);

    if (participant) {
      res.status(201).json({
        _id: participant._id,
        firstName: participant.firstName,
        lastName: participant.lastName,
        email: participant.email,
        participantType: participant.participantType,
        role: 'participant',
        token: generateToken(participant._id, 'participant')
      });
    }
  } catch (error) {
    console.error('Registration error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ message: 'Server error during registration', error: error.message });
  }
};

// @desc    Login user (participant/organizer/admin)
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log('Login attempt for email:', email);

    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password' });
    }

    // Try to find user in all collections
    let user = null;
    let role = null;

    // Check Admin
    user = await Admin.findOne({ email });
    if (user) {
      role = 'admin';
      console.log('Found admin user:', email);
    }

    // Check Organizer
    if (!user) {
      user = await Organizer.findOne({ $or: [{ contactEmail: email }, { loginEmail: email }] });
      if (user) {
        role = 'organizer';
      }
    }

    // Check Participant
    if (!user) {
      user = await Participant.findOne({ email });
      if (user) {
        role = 'participant';
      }
    }

    // If user not found
    if (!user) {
      console.log('✗ User not found for email:', email);
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Check password
    console.log('Checking password for user:', email, 'role:', role);
    const isPasswordMatch = await user.matchPassword(password);
    if (!isPasswordMatch) {
      console.log('✗ Password mismatch for user:', email);
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    
    console.log('✓ Login successful for:', email, 'as', role);

    // Return user data with token
    res.json({
      _id: user._id,
      email: user.email || user.loginEmail || user.contactEmail,
      firstName: user.firstName || null,
      lastName: user.lastName || null,
      organizerName: user.organizerName || null,
      role: role,
      token: generateToken(user._id, role)
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    res.json({
      user: req.user,
      role: req.userRole
    });
  } catch (error) {
    console.error('Get me error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Check if email exists
// @route   POST /api/auth/check-email
// @access  Public
const checkEmailExists = async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    // Check in all user collections
    const participant = await Participant.findOne({ email });
    const organizer = await Organizer.findOne({ 
      $or: [{ contactEmail: email }, { loginEmail: email }] 
    });
    const admin = await Admin.findOne({ email });

    const exists = !!(participant || organizer || admin);
    
    res.json({ 
      exists,
      role: participant ? 'participant' : organizer ? 'organizer' : admin ? 'admin' : null
    });
  } catch (error) {
    console.error('Check email error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { 
  registerParticipant, 
  login, 
  getMe,
  checkEmailExists
};

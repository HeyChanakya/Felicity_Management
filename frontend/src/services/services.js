import api from './api';

// Auth Services
export const authService = {
  login: async (credentials) => {
    const response = await api.post('/auth/login', credentials);
    return response.data;
  },
  register: async (userData) => {
    const response = await api.post('/auth/register/participant', userData);
    return response.data;
  },
  getMe: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  }
};

// Event Services
export const eventService = {
  getAllEvents: async (filters) => {
    const response = await api.get('/events', { params: filters });
    return response.data;
  },
  getEventById: async (id) => {
    const response = await api.get(`/events/${id}`);
    return response.data;
  },
  createEvent: async (eventData) => {
    const response = await api.post('/events', eventData);
    return response.data;
  },
  updateEvent: async (id, eventData) => {
    const response = await api.put(`/events/${id}`, eventData);
    return response.data;
  },
  getTrendingEvents: async () => {
    const response = await api.get('/events/trending');
    return response.data;
  }
};

// Participant Services
export const participantService = {
  getProfile: async () => {
    const response = await api.get('/participants/profile');
    return response.data;
  },
  updateProfile: async (profileData) => {
    const response = await api.put('/participants/profile', profileData);
    return response.data;
  },
  getDashboard: async () => {
    const response = await api.get('/participants/dashboard');
    return response.data;
  },
  followOrganizer: async (organizerId) => {
    const response = await api.post(`/participants/follow/${organizerId}`);
    return response.data;
  },
  changePassword: async (passwordData) => {
    const response = await api.put('/participants/change-password', passwordData);
    return response.data;
  }
};

// Organizer Services
export const organizerService = {
  getProfile: async () => {
    const response = await api.get('/organizers/profile');
    return response.data;
  },
  updateProfile: async (profileData) => {
    const response = await api.put('/organizers/profile', profileData);
    return response.data;
  },
  getDashboard: async () => {
    const response = await api.get('/organizers/dashboard');
    return response.data;
  },
  getAllOrganizers: async () => {
    const response = await api.get('/organizers');
    return response.data;
  },
  getOrganizerById: async (id) => {
    const response = await api.get(`/organizers/${id}`);
    return response.data;
  },
  changePassword: async (passwordData) => {
    const response = await api.put('/organizers/change-password', passwordData);
    return response.data;
  },
  requestPasswordReset: async (reason) => {
    const response = await api.post('/organizers/request-password-reset', { reason });
    return response.data;
  },
  getMyPasswordRequests: async () => {
    const response = await api.get('/organizers/my-password-requests');
    return response.data;
  }
};

// Registration Services
export const registrationService = {
  registerForEvent: async (registrationData) => {
    const response = await api.post('/registrations', registrationData);
    return response.data;
  },
  getMyRegistrations: async () => {
    const response = await api.get('/registrations');
    return response.data;
  },
  getEventParticipants: async (eventId) => {
    const response = await api.get(`/registrations/event/${eventId}`);
    return response.data;
  },
  cancelRegistration: async (registrationId) => {
    const response = await api.delete(`/registrations/${registrationId}`);
    return response.data;
  }
};

// Team Services (Hackathon)
export const teamService = {
  createTeam: async (teamData) => {
    const response = await api.post('/teams', teamData);
    return response.data;
  },
  getMyTeams: async () => {
    const response = await api.get('/teams/my-teams');
    return response.data;
  },
  getTeamById: async (teamId) => {
    const response = await api.get(`/teams/${teamId}`);
    return response.data;
  },
  getTeamByInviteCode: async (inviteCode) => {
    const response = await api.get(`/teams/invite/${inviteCode}`);
    return response.data;
  },
  inviteMember: async (teamId, participantEmail) => {
    const response = await api.post(`/teams/${teamId}/invite`, { participantEmail });
    return response.data;
  },
  joinTeam: async (inviteCode, action) => {
    const response = await api.post(`/teams/join/${inviteCode}`, { action });
    return response.data;
  },
  removeMember: async (teamId, participantId) => {
    const response = await api.delete(`/teams/${teamId}/members/${participantId}`);
    return response.data;
  },
  deleteTeam: async (teamId) => {
    const response = await api.delete(`/teams/${teamId}`);
    return response.data;
  }
};

// Attendance Services
export const attendanceService = {
  scanQRCode: async (ticketId, eventId) => {
    const response = await api.post('/attendance/scan', { ticketId, eventId });
    return response.data;
  },
  manualOverride: async (eventId, ticketId, reason) => {
    const response = await api.post('/attendance/manual-override', { eventId, ticketId, reason });
    return response.data;
  },
  getDashboard: async (eventId) => {
    const response = await api.get(`/attendance/dashboard/${eventId}`);
    return response.data;
  },
  exportCSV: async (eventId) => {
    const response = await api.get(`/attendance/export/${eventId}`, { responseType: 'blob' });
    return response;
  },
  getStats: async () => {
    const response = await api.get('/attendance/stats');
    return response.data;
  }
};

// Discussion Services
export const discussionService = {
  getMessages: async (eventId) => {
    const response = await api.get(`/discussions/${eventId}`);
    return response.data;
  },
  postMessage: async (eventId, content, messageType = 'message') => {
    const response = await api.post(`/discussions/${eventId}`, { content, messageType });
    return response.data;
  },
  deleteMessage: async (messageId) => {
    const response = await api.delete(`/discussions/${messageId}`);
    return response.data;
  },
  pinMessage: async (messageId) => {
    const response = await api.put(`/discussions/${messageId}/pin`);
    return response.data;
  },
  reactToMessage: async (messageId, emoji) => {
    const response = await api.post(`/discussions/${messageId}/react`, { emoji });
    return response.data;
  },
  replyToMessage: async (messageId, content) => {
    const response = await api.post(`/discussions/${messageId}/reply`, { content });
    return response.data;
  }
};

// Calendar Services
export const calendarService = {
  getLinks: async (eventId) => {
    const response = await api.get(`/events/${eventId}/calendar/links`);
    return response.data;
  },
  downloadICS: (eventId) => {
    // Returns download URL (opened in new tab)
    const token = localStorage.getItem('token');
    return `${process.env.REACT_APP_API_URL || 'http://localhost:5000/api'}/events/${eventId}/calendar/download?token=${token}`;
  },
  batchExport: async (eventIds) => {
    const token = localStorage.getItem('token');
    const response = await fetch(
      `${process.env.REACT_APP_API_URL || 'http://localhost:5000/api'}/events/calendar/batch-export`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ eventIds })
      }
    );
    return response;
  }
};

// Admin Services
export const adminService = {
  getDashboard: async () => {
    const response = await api.get('/admin/dashboard');
    return response.data;
  },
  createOrganizer: async (organizerData) => {
    const response = await api.post('/admin/organizers', organizerData);
    return response.data;
  },
  getAllOrganizers: async () => {
    const response = await api.get('/admin/organizers');
    return response.data;
  },
  deleteOrganizer: async (organizerId) => {
    const response = await api.delete(`/admin/organizers/${organizerId}`);
    return response.data;
  },
  resetOrganizerPassword: async (organizerId) => {
    const response = await api.put(`/admin/organizers/${organizerId}/reset-password`);
    return response.data;
  },
  getPasswordRequests: async () => {
    const response = await api.get('/admin/password-requests');
    return response.data;
  },
  approvePasswordRequest: async (requestId, adminComments) => {
    const response = await api.put(`/admin/password-requests/${requestId}/approve`, { adminComments });
    return response.data;
  },
  rejectPasswordRequest: async (requestId, adminComments) => {
    const response = await api.put(`/admin/password-requests/${requestId}/reject`, { adminComments });
    return response.data;
  }
};

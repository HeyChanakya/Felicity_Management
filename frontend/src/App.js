import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Auth Pages
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';

// Participant Pages
import ParticipantDashboard from './pages/participant/Dashboard';
import BrowseEvents from './pages/participant/BrowseEvents';
import EventDetails from './pages/participant/EventDetails';
import ParticipantProfile from './pages/participant/Profile';
import ClubsListing from './pages/participant/ClubsListing';
import OrganizerDetail from './pages/participant/OrganizerDetail';
import Onboarding from './pages/participant/Onboarding';
import TeamManagement from './pages/participant/TeamManagement';
import JoinTeam from './pages/participant/JoinTeam';

// Organizer Pages
import OrganizerDashboard from './pages/organizer/Dashboard';
import CreateEvent from './pages/organizer/CreateEvent';
import OrganizerProfile from './pages/organizer/Profile';
import EventDetail from './pages/organizer/EventDetail';
import EditEvent from './pages/organizer/EditEvent';
import OngoingEvents from './pages/organizer/OngoingEvents';
import QRScanner from './pages/organizer/QRScanner';

// Admin Pages
import AdminDashboard from './pages/admin/Dashboard';
import ManageOrganizers from './pages/admin/ManageOrganizers';
import PasswordRequests from './pages/admin/PasswordRequests';

// Components
import PrivateRoute from './components/common/PrivateRoute';

function App() {
  return (
    <Router>
      <AuthProvider>
        <div className="App">
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Participant Routes */}
            <Route
              path="/participant/onboarding"
              element={
                <PrivateRoute role="participant">
                  <Onboarding />
                </PrivateRoute>
              }
            />
            <Route
              path="/participant/dashboard"
              element={
                <PrivateRoute role="participant">
                  <ParticipantDashboard />
                </PrivateRoute>
              }
            />
            <Route
              path="/participant/browse-events"
              element={
                <PrivateRoute role="participant">
                  <BrowseEvents />
                </PrivateRoute>
              }
            />
            <Route
              path="/participant/events/:id"
              element={
                <PrivateRoute role="participant">
                  <EventDetails />
                </PrivateRoute>
              }
            />
            <Route
              path="/participant/profile"
              element={
                <PrivateRoute role="participant">
                  <ParticipantProfile />
                </PrivateRoute>
              }
            />
            <Route
              path="/participant/clubs"
              element={
                <PrivateRoute role="participant">
                  <ClubsListing />
                </PrivateRoute>
              }
            />
            <Route
              path="/participant/clubs/:id"
              element={
                <PrivateRoute role="participant">
                  <OrganizerDetail />
                </PrivateRoute>
              }
            />
            <Route
              path="/participant/teams"
              element={
                <PrivateRoute role="participant">
                  <TeamManagement />
                </PrivateRoute>
              }
            />
            {/* Join Team - accessible with just auth (invite links) */}
            <Route
              path="/join-team/:inviteCode"
              element={
                <PrivateRoute role="participant">
                  <JoinTeam />
                </PrivateRoute>
              }
            />

            {/* Organizer Routes */}
            <Route
              path="/organizer/dashboard"
              element={
                <PrivateRoute role="organizer">
                  <OrganizerDashboard />
                </PrivateRoute>
              }
            />
            <Route
              path="/organizer/create-event"
              element={
                <PrivateRoute role="organizer">
                  <CreateEvent />
                </PrivateRoute>
              }
            />
            <Route
              path="/organizer/events/:id"
              element={
                <PrivateRoute role="organizer">
                  <EventDetail />
                </PrivateRoute>
              }
            />
            <Route
              path="/organizer/events/:id/edit"
              element={
                <PrivateRoute role="organizer">
                  <EditEvent />
                </PrivateRoute>
              }
            />
            <Route
              path="/organizer/ongoing-events"
              element={
                <PrivateRoute role="organizer">
                  <OngoingEvents />
                </PrivateRoute>
              }
            />
            <Route
              path="/organizer/profile"
              element={
                <PrivateRoute role="organizer">
                  <OrganizerProfile />
                </PrivateRoute>
              }
            />
            <Route
              path="/organizer/qr-scanner"
              element={
                <PrivateRoute role="organizer">
                  <QRScanner />
                </PrivateRoute>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin/dashboard"
              element={
                <PrivateRoute role="admin">
                  <AdminDashboard />
                </PrivateRoute>
              }
            />
            <Route
              path="/admin/organizers"
              element={
                <PrivateRoute role="admin">
                  <ManageOrganizers />
                </PrivateRoute>
              }
            />
            <Route
              path="/admin/password-requests"
              element={
                <PrivateRoute role="admin">
                  <PasswordRequests />
                </PrivateRoute>
              }
            />

            {/* Default Route */}
            <Route path="/" element={<Login />} />
          </Routes>
          <ToastContainer />
        </div>
      </AuthProvider>
    </Router>
  );
}

export default App;

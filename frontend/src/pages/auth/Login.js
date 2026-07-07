import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../../services/services';
import './Auth.css';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await authService.login({ email, password });
      
      // Store token and user info in localStorage for session persistence
      localStorage.setItem('token', data.token);
      localStorage.setItem('userRole', data.role);
      localStorage.setItem('user', JSON.stringify(data));
      
      // Also store in sessionStorage for immediate session management
      sessionStorage.setItem('token', data.token);
      sessionStorage.setItem('userRole', data.role);
      sessionStorage.setItem('user', JSON.stringify(data));

      // Redirect based on role
      if (data.role === 'participant') {
        navigate('/participant/dashboard');
      } else if (data.role === 'organizer') {
        navigate('/organizer/dashboard');
      } else if (data.role === 'admin') {
        navigate('/admin/dashboard');
      }
    } catch (err) {
      console.error('Login error:', err);
      console.error('Error response:', err.response);
      // Display proper error message from backend
      const errorMessage = err.response?.data?.message || 'Invalid email or password. Please check your credentials and try again.';
      setError(errorMessage);
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1>Felicity Event Management</h1>
          <h2>Login to Your Account</h2>
        </div>
        {error && <div className="error-message">{error}</div>}
        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label>Email Address</label>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
            />
          </div>
          <button type="submit" className="auth-button" disabled={loading}>
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
        <div className="auth-footer">
          <p>
            Don't have an account? <a href="/register">Register here</a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;

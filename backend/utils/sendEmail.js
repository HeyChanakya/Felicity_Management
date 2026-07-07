// Email utility functions using Brevo (Sendinblue) API
const axios = require('axios');

const sendEmail = async (options) => {
  // Check if BREVO_API_KEY is configured (not placeholder)
  const apiKey = process.env.BREVO_API_KEY;
  const isApiKeyConfigured = apiKey && apiKey !== 'your_brevo_api_key_here' && apiKey.length > 20;
  
  if (!isApiKeyConfigured) {
    // Log email details instead of sending (development mode)
    console.log('📧 Email not sent (BREVO_API_KEY not configured). Email details:');
    console.log('To:', options.email || options.to);
    console.log('Subject:', options.subject);
    console.log('Message preview:', options.message?.substring(0, 200) + '...');
    console.log('---');
    
    // Simulate successful email sending for development
    return { messageId: 'dev-' + Date.now(), status: 'simulated' };
  }
  
  try {
    const response = await axios.post(
      'https://api.brevo.com/v3/smtp/email',
      {
        sender: {
          name: process.env.BREVO_SENDER_NAME || 'Felicity Events',
          email: process.env.BREVO_SENDER_EMAIL || process.env.EMAIL_USER || 'noreply@felicity.com'
        },
        to: [
          {
            email: options.email || options.to,
            name: options.name || ''
          }
        ],
        subject: options.subject,
        htmlContent: options.message || options.html || ''
      },
      {
        headers: {
          'api-key': process.env.BREVO_API_KEY,
          'Content-Type': 'application/json',
          'accept': 'application/json'
        }
      }
    );
    
    console.log('Email sent successfully via Brevo:', response.data);
    return response.data;
  } catch (error) {
    console.error('Brevo email error:', error.response?.data || error.message);
    throw new Error('Failed to send email via Brevo');
  }
};

module.exports = sendEmail;

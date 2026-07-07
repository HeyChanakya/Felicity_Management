// Discord Webhook Utility
const axios = require('axios');

/**
 * Send notification to Discord webhook
 * @param {String} webhookUrl - Discord webhook URL
 * @param {Object} data - Notification data
 */
const sendDiscordNotification = async (webhookUrl, data) => {
  if (!webhookUrl || !webhookUrl.startsWith('https://discord.com/api/webhooks/')) {
    console.log('Invalid or missing Discord webhook URL');
    return;
  }

  try {
    const { type, eventName, participantName, details } = data;
    
    let embed = {
      title: '',
      description: '',
      color: 0,
      fields: [],
      timestamp: new Date().toISOString()
    };

    // Format message based on notification type
    switch (type) {
      case 'new_registration':
        embed.title = '🎉 New Registration!';
        embed.description = `Someone just registered for **${eventName}**`;
        embed.color = 5763719; // Green
        embed.fields = [
          { name: 'Participant', value: participantName, inline: true },
          { name: 'Event', value: eventName, inline: true }
        ];
        if (details?.email) {
          embed.fields.push({ name: 'Email', value: details.email, inline: false });
        }
        break;

      case 'milestone_reached':
        embed.title = '🎯 Milestone Reached!';
        embed.description = `**${eventName}** has reached a milestone`;
        embed.color = 15844367; // Gold
        embed.fields = [
          { name: 'Milestone', value: details?.milestone || 'Registration milestone', inline: true },
          { name: 'Current Count', value: String(details?.count || 0), inline: true }
        ];
        break;

      case 'event_completed':
        embed.title = '✅ Event Completed!';
        embed.description = `**${eventName}** has been marked as completed`;
        embed.color = 3066993; // Blue
        embed.fields = [
          { name: 'Total Registrations', value: String(details?.totalRegistrations || 0), inline: true },
          { name: 'Total Revenue', value: `₹${details?.totalRevenue || 0}`, inline: true }
        ];
        break;

      case 'event_published':
        embed.title = '🚀 Event Published!';
        embed.description = `**${eventName}** is now live and accepting registrations`;
        embed.color = 10181046; // Purple
        embed.fields = [
          { name: 'Registration Deadline', value: details?.deadline || 'N/A', inline: true },
          { name: 'Event Date', value: details?.eventDate || 'N/A', inline: true }
        ];
        break;

      default:
        embed.title = '📢 Event Notification';
        embed.description = `Update for **${eventName}**`;
        embed.color = 3447003; // Blue
    }

    const payload = {
      username: 'Felicity Event Manager',
      avatar_url: 'https://i.imgur.com/4M34hi2.png',
      embeds: [embed]
    };

    await axios.post(webhookUrl, payload);
    console.log(`Discord notification sent: ${type} for ${eventName}`);
  } catch (error) {
    console.error('Error sending Discord notification:', error.message);
    // Don't throw error - webhook failure shouldn't break the app
  }
};

/**
 * Send notification for new registration
 */
const notifyNewRegistration = async (webhookUrl, eventName, participantName, participantEmail) => {
  await sendDiscordNotification(webhookUrl, {
    type: 'new_registration',
    eventName,
    participantName,
    details: { email: participantEmail }
  });
};

/**
 * Send notification for milestone (e.g., 50 registrations)
 */
const notifyMilestone = async (webhookUrl, eventName, milestone, currentCount) => {
  await sendDiscordNotification(webhookUrl, {
    type: 'milestone_reached',
    eventName,
    details: { milestone, count: currentCount }
  });
};

/**
 * Send notification when event is completed
 */
const notifyEventCompleted = async (webhookUrl, eventName, totalRegistrations, totalRevenue) => {
  await sendDiscordNotification(webhookUrl, {
    type: 'event_completed',
    eventName,
    details: { totalRegistrations, totalRevenue }
  });
};

/**
 * Send notification when event is published
 */
const notifyEventPublished = async (webhookUrl, eventName, deadline, eventDate) => {
  await sendDiscordNotification(webhookUrl, {
    type: 'event_published',
    eventName,
    details: { deadline, eventDate }
  });
};

module.exports = {
  sendDiscordNotification,
  notifyNewRegistration,
  notifyMilestone,
  notifyEventCompleted,
  notifyEventPublished
};

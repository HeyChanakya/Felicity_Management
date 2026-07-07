// Calendar Integration Utility
const ics = require('ics');

// @desc    Generate .ics file for an event
// @param   event - Event object from database
// @returns ICS file content as string
const generateICSFile = (event) => {
  try {
    // Parse event date and time
    const eventDate = new Date(event.eventStartDate);
    const startDate = [
      eventDate.getFullYear(),
      eventDate.getMonth() + 1,
      eventDate.getDate(),
      eventDate.getHours(),
      eventDate.getMinutes()
    ];

    // Calculate end time (use eventEndDate or add 2 hours)
    const endEventDate = event.eventEndDate ? new Date(event.eventEndDate) : new Date(eventDate.getTime() + 2 * 60 * 60000);
    const end = [
      endEventDate.getFullYear(),
      endEventDate.getMonth() + 1,
      endEventDate.getDate(),
      endEventDate.getHours(),
      endEventDate.getMinutes()
    ];

    const eventData = {
      start: startDate,
      end: end,
      title: event.eventName,
      description: event.eventDescription,
      location: event.location || 'IIIT Hyderabad',
      url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/events/${event._id}`,
      status: 'CONFIRMED',
      busyStatus: 'BUSY',
      organizer: { 
        name: event.organizer?.organizerName || 'Felicity',
        email: event.organizer?.contactEmail || 'events@felicity.org'
      },
      alarms: [
        {
          action: 'display',
          description: `Reminder: ${event.eventName}`,
          trigger: { hours: 24, before: true }
        },
        {
          action: 'display',
          description: `Event starts soon: ${event.eventName}`,
          trigger: { hours: 1, before: true }
        }
      ]
    };

    const { error, value } = ics.createEvent(eventData);
    
    if (error) {
      console.error('ICS generation error:', error);
      return null;
    }

    return value;
  } catch (error) {
    console.error('Calendar generation error:', error);
    return null;
  }
};

// @desc    Generate Google Calendar link
// @param   event - Event object
// @returns Google Calendar URL
const generateGoogleCalendarLink = (event) => {
  try {
    const eventDate = new Date(event.eventStartDate);
    const endEventDate = event.eventEndDate ? new Date(event.eventEndDate) : new Date(eventDate.getTime() + 2 * 60 * 60000);

    // Format dates for Google Calendar
    const formatDate = (date) => {
      return date.toISOString().replace(/-|:|\.\d\d\d/g, '');
    };

    const startTime = formatDate(eventDate);
    const endTime = formatDate(endEventDate);

    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: event.eventName,
      details: event.eventDescription,
      location: event.location || 'IIIT Hyderabad',
      dates: `${startTime}/${endTime}`
    });

    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  } catch (error) {
    console.error('Google Calendar link error:', error);
    return null;
  }
};

// @desc    Generate Outlook Calendar link
// @param   event - Event object
// @returns Outlook Calendar URL
const generateOutlookCalendarLink = (event) => {
  try {
    const eventDate = new Date(event.eventStartDate);
    const endEventDate = event.eventEndDate ? new Date(event.eventEndDate) : new Date(eventDate.getTime() + 2 * 60 * 60000);

    // Format dates for Outlook
    const startTime = eventDate.toISOString();
    const endTime = endEventDate.toISOString();

    const params = new URLSearchParams({
      path: '/calendar/action/compose',
      rru: 'addevent',
      subject: event.eventName,
      body: event.eventDescription,
      location: event.location || 'IIIT Hyderabad',
      startdt: startTime,
      enddt: endTime
    });

    return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
  } catch (error) {
    console.error('Outlook Calendar link error:', error);
    return null;
  }
};

module.exports = {
  generateICSFile,
  generateGoogleCalendarLink,
  generateOutlookCalendarLink
};

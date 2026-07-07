import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { eventService } from '../../services/services';
import './Organizer.css';

const EditEvent = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [originalEvent, setOriginalEvent] = useState(null);
  const [eventData, setEventData] = useState(null);
  const [customFields, setCustomFields] = useState([]);
  const [merchandiseDetails, setMerchandiseDetails] = useState({
    price: 0,
    category: '',
    variants: []
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [hasRegistrations, setHasRegistrations] = useState(false);
  const [registrationCount, setRegistrationCount] = useState(0);

  useEffect(() => {
    fetchEventDetails();
  }, [id]);

  const fetchEventDetails = async () => {
    try {
      const event = await eventService.getEventById(id);
      setOriginalEvent(event);
      setEventData(event);
      setCustomFields(event.customFields || []);
      setMerchandiseDetails(event.merchandiseDetails || { price: 0, category: '', variants: [] });
      
      // Check if event has registrations
      const regs = event.currentRegistrations || 0;
      setRegistrationCount(regs);
      setHasRegistrations(regs > 0);
    } catch (error) {
      setError('Failed to load event details');
    } finally {
      setLoading(false);
    }
  };

  // Determine what can be edited based on status and registrations
  const getEditableFields = () => {
    if (!eventData) return { canEdit: false, editableFields: [] };

    const status = eventData.status;

    if (status === 'Draft') {
      // Can edit everything in Draft
      return { 
        canEdit: true, 
        editableFields: 'all',
        message: 'Draft mode: All fields can be edited'
      };
    }

    if (status === 'Published') {
      if (hasRegistrations) {
        // Limited editing after registrations
        return {
          canEdit: true,
          editableFields: ['eventDescription', 'registrationDeadline', 'registrationLimit', 'venue'],
          message: `Form locked: ${registrationCount} registration(s) received. Only description, deadline, limit, and venue can be edited.`,
          locked: true
        };
      } else {
        // Can edit most fields before registrations
        return {
          canEdit: true,
          editableFields: ['eventName', 'eventDescription', 'registrationDeadline', 'eventStartDate', 'eventEndDate', 
                          'eligibility', 'registrationLimit', 'registrationFee', 'venue', 'eventTags', 'customFields'],
          message: 'Published: Can edit most fields (no registrations yet)',
          locked: false
        };
      }
    }

    if (status === 'Ongoing') {
      // Can only change status
      return {
        canEdit: true,
        editableFields: ['status'],
        message: 'Ongoing event: Can only change status to Completed or Closed',
        statusOnly: true
      };
    }

    if (status === 'Completed' || status === 'Closed') {
      return {
        canEdit: false,
        editableFields: [],
        message: `Event is ${status}. No editing allowed.`
      };
    }

    return { canEdit: false, editableFields: [] };
  };

  const canEditField = (fieldName) => {
    const { editableFields } = getEditableFields();
    if (editableFields === 'all') return true;
    if (!Array.isArray(editableFields)) return false;
    return editableFields.includes(fieldName);
  };

  const handleChange = (e) => {
    if (!canEditField(e.target.name)) return;

    const value = e.target.name === 'eventTags' 
      ? e.target.value.split(',').map(tag => tag.trim()) 
      : e.target.value;
    
    setEventData({
      ...eventData,
      [e.target.name]: value
    });
  };

  const handleMerchandiseChange = (e, variantIndex = null, field = null) => {
    if (hasRegistrations) return; // Can't edit merchandise after registrations

    if (variantIndex !== null && field) {
      const updatedVariants = [...merchandiseDetails.variants];
      updatedVariants[variantIndex][field] = e.target.value;
      setMerchandiseDetails({
        ...merchandiseDetails,
        variants: updatedVariants
      });
    } else {
      setMerchandiseDetails({
        ...merchandiseDetails,
        [e.target.name]: e.target.value
      });
    }
  };

  const addVariant = () => {
    if (hasRegistrations) return;
    setMerchandiseDetails({
      ...merchandiseDetails,
      variants: [...merchandiseDetails.variants, { size: '', color: '', stock: 0 }]
    });
  };

  const removeVariant = (index) => {
    if (hasRegistrations) return;
    setMerchandiseDetails({
      ...merchandiseDetails,
      variants: merchandiseDetails.variants.filter((_, i) => i !== index)
    });
  };

  const addCustomField = () => {
    if (hasRegistrations || !canEditField('customFields')) return;
    setCustomFields([
      ...customFields,
      { fieldName: '', fieldType: 'text', isRequired: false, options: [] }
    ]);
  };

  const updateCustomField = (index, field, value) => {
    if (hasRegistrations || !canEditField('customFields')) return;
    const updated = [...customFields];
    updated[index][field] = value;
    setCustomFields(updated);
  };

  const removeCustomField = (index) => {
    if (hasRegistrations || !canEditField('customFields')) return;
    setCustomFields(customFields.filter((_, i) => i !== index));
  };

  const handlePublish = async () => {
    if (eventData.status !== 'Draft') return;
    
    setSaving(true);
    try {
      await eventService.updateEvent(id, { ...eventData, status: 'Published' });
      setSuccess('Event published successfully!');
      setTimeout(() => navigate('/organizer/dashboard'), 1500);
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to publish event');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { canEdit, statusOnly } = getEditableFields();
    
    if (!canEdit) {
      setError('This event cannot be edited in its current state');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = { ...eventData };
      
      if (!statusOnly) {
        if (eventData.eventType === 'Normal' && !hasRegistrations) {
          payload.customFields = customFields;
        }
        
        if (eventData.eventType === 'Merchandise' && !hasRegistrations) {
          payload.merchandiseDetails = merchandiseDetails;
        }
      }

      await eventService.updateEvent(id, payload);
      setSuccess('Event updated successfully!');
      
      if (statusOnly || eventData.status === 'Published') {
        setTimeout(() => navigate('/organizer/dashboard'), 1500);
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to update event');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading event...</p>
      </div>
    );
  }

  if (!eventData) {
    return (
      <div className="page-wrapper">
        <Navbar role="organizer" onLogout={handleLogout} />
        <div className="create-event-container">
          <h2>Event not found</h2>
        </div>
      </div>
    );
  }

  const editRules = getEditableFields();

  return (
    <div className="page-wrapper">
      <Navbar role="organizer" onLogout={handleLogout} />
      <div className="create-event-container">
        <button className="btn-back" onClick={() => navigate('/organizer/dashboard')}>
          ← Back to Dashboard
        </button>

        <div className="page-header">
          <h1>Edit Event</h1>
          <div className="event-status-indicator">
            <span className={`status-badge status-${eventData.status.toLowerCase()}`}>
              {eventData.status}
            </span>
            {hasRegistrations && (
              <span className="registration-badge">
                🔒 {registrationCount} Registration(s)
              </span>
            )}
          </div>
        </div>

        {/* Edit Rules Message */}
        <div className={`edit-rules-banner ${editRules.locked ? 'locked' : editRules.statusOnly ? 'status-only' : 'editable'}`}>
          <span className="icon">{editRules.locked ? '🔒' : editRules.statusOnly ? '⚠️' : 'ℹ️'}</span>
          <p>{editRules.message}</p>
        </div>

        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}

        <form onSubmit={handleSubmit} className="event-form">
          {/* Status Change (for Ongoing events) */}
          {editRules.statusOnly && (
            <div className="form-section">
              <h2>Change Event Status</h2>
              <div className="form-group">
                <label>New Status *</label>
                <select
                  name="status"
                  value={eventData.status}
                  onChange={handleChange}
                  required
                >
                  <option value="Ongoing">Ongoing</option>
                  <option value="Completed">Completed</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Updating...' : 'Update Status'}
              </button>
            </div>
          )}

          {/* Normal Editing Form */}
          {!editRules.statusOnly && editRules.canEdit && (
            <>
              {/* Basic Information */}
              <div className="form-section">
                <h2>Basic Information</h2>
                
                <div className="form-group">
                  <label>Event Name *</label>
                  <input
                    type="text"
                    name="eventName"
                    value={eventData.eventName}
                    onChange={handleChange}
                    disabled={!canEditField('eventName')}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Event Description *</label>
                  <textarea
                    name="eventDescription"
                    value={eventData.eventDescription}
                    onChange={handleChange}
                    disabled={!canEditField('eventDescription')}
                    rows="5"
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Event Type *</label>
                    <input
                      type="text"
                      value={eventData.eventType}
                      disabled
                      title="Event type cannot be changed"
                    />
                  </div>

                  <div className="form-group">
                    <label>Eligibility *</label>
                    <select
                      name="eligibility"
                      value={eventData.eligibility}
                      onChange={handleChange}
                      disabled={!canEditField('eligibility')}
                    >
                      <option value="IIIT Students">IIIT Students</option>
                      <option value="Non-IIIT Students">Non-IIIT Students</option>
                      <option value="Both">Both</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Dates */}
              <div className="form-section">
                <h2>Dates & Deadlines</h2>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>Registration Deadline *</label>
                    <input
                      type="datetime-local"
                      name="registrationDeadline"
                      value={eventData.registrationDeadline?.slice(0, 16)}
                      onChange={handleChange}
                      disabled={!canEditField('registrationDeadline')}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Event Start Date *</label>
                    <input
                      type="datetime-local"
                      name="eventStartDate"
                      value={eventData.eventStartDate?.slice(0, 16)}
                      onChange={handleChange}
                      disabled={!canEditField('eventStartDate')}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Event End Date *</label>
                    <input
                      type="datetime-local"
                      name="eventEndDate"
                      value={eventData.eventEndDate?.slice(0, 16)}
                      onChange={handleChange}
                      disabled={!canEditField('eventEndDate')}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Registration Details */}
              <div className="form-section">
                <h2>Registration Details</h2>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>Registration Limit *</label>
                    <input
                      type="number"
                      name="registrationLimit"
                      value={eventData.registrationLimit}
                      onChange={handleChange}
                      disabled={!canEditField('registrationLimit')}
                      min={registrationCount || 1}
                      required
                    />
                    {hasRegistrations && (
                      <small>Minimum: {registrationCount} (current registrations)</small>
                    )}
                  </div>

                  <div className="form-group">
                    <label>Registration Fee (₹) *</label>
                    <input
                      type="number"
                      name="registrationFee"
                      value={eventData.registrationFee}
                      onChange={handleChange}
                      disabled={!canEditField('registrationFee')}
                      min="0"
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Venue *</label>
                  <input
                    type="text"
                    name="venue"
                    value={eventData.venue || ''}
                    onChange={handleChange}
                    disabled={!canEditField('venue')}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Event Tags (comma-separated)</label>
                  <input
                    type="text"
                    name="eventTags"
                    value={eventData.eventTags?.join(', ') || ''}
                    onChange={handleChange}
                    disabled={!canEditField('eventTags')}
                    placeholder="tech, workshop, coding"
                  />
                </div>
              </div>

              {/* Custom Fields (only for Normal events without registrations) */}
              {eventData.eventType === 'Normal' && !hasRegistrations && canEditField('customFields') && (
                <div className="form-section">
                  <div className="section-header-with-action">
                    <h2>Custom Registration Fields</h2>
                    <button type="button" onClick={addCustomField} className="btn-add-field">
                      + Add Field
                    </button>
                  </div>

                  {customFields.map((field, index) => (
                    <div key={index} className="custom-field-builder">
                      <div className="field-row">
                        <input
                          type="text"
                          placeholder="Field Name"
                          value={field.fieldName}
                          onChange={(e) => updateCustomField(index, 'fieldName', e.target.value)}
                        />
                        <select
                          value={field.fieldType}
                          onChange={(e) => updateCustomField(index, 'fieldType', e.target.value)}
                        >
                          <option value="text">Text</option>
                          <option value="dropdown">Dropdown</option>
                          <option value="checkbox">Checkbox</option>
                          <option value="file">File Upload</option>
                        </select>
                        <label className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={field.isRequired}
                            onChange={(e) => updateCustomField(index, 'isRequired', e.target.checked)}
                          />
                          Required
                        </label>
                        <button
                          type="button"
                          onClick={() => removeCustomField(index)}
                          className="btn-remove-field"
                        >
                          ✕
                        </button>
                      </div>
                      {field.fieldType === 'dropdown' && (
                        <input
                          type="text"
                          placeholder="Options (comma-separated)"
                          value={field.options?.join(', ') || ''}
                          onChange={(e) => updateCustomField(index, 'options', e.target.value.split(',').map(o => o.trim()))}
                          className="options-input"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Merchandise Details (only without registrations) */}
              {eventData.eventType === 'Merchandise' && !hasRegistrations && (
                <div className="form-section">
                  <h2>Merchandise Details</h2>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>Price (₹) *</label>
                      <input
                        type="number"
                        name="price"
                        value={merchandiseDetails.price}
                        onChange={handleMerchandiseChange}
                        min="0"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>Category *</label>
                      <select
                        name="category"
                        value={merchandiseDetails.category}
                        onChange={handleMerchandiseChange}
                        required
                      >
                        <option value="">Select Category</option>
                        <option value="Clothing">Clothing</option>
                        <option value="Accessories">Accessories</option>
                        <option value="Stationery">Stationery</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className="section-header-with-action">
                    <h3>Variants</h3>
                    <button type="button" onClick={addVariant} className="btn-add-field">
                      + Add Variant
                    </button>
                  </div>

                  {merchandiseDetails.variants?.map((variant, index) => (
                    <div key={index} className="variant-builder">
                      <input
                        type="text"
                        placeholder="Size (S, M, L)"
                        value={variant.size}
                        onChange={(e) => handleMerchandiseChange(e, index, 'size')}
                      />
                      <input
                        type="text"
                        placeholder="Color"
                        value={variant.color}
                        onChange={(e) => handleMerchandiseChange(e, index, 'color')}
                      />
                      <input
                        type="number"
                        placeholder="Stock"
                        value={variant.stock}
                        onChange={(e) => handleMerchandiseChange(e, index, 'stock')}
                        min="0"
                      />
                      <button
                        type="button"
                        onClick={() => removeVariant(index)}
                        className="btn-remove-field"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Action Buttons */}
              <div className="form-actions">
                <button
                  type="button"
                  onClick={() => navigate('/organizer/dashboard')}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                
                {eventData.status === 'Draft' && (
                  <button
                    type="button"
                    onClick={handlePublish}
                    className="btn-publish"
                    disabled={saving}
                  >
                    {saving ? 'Publishing...' : 'Publish Event'}
                  </button>
                )}

                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </>
          )}

          {/* No Editing Allowed */}
          {!editRules.canEdit && (
            <div className="no-edit-message">
              <h3>Event Cannot Be Edited</h3>
              <p>{editRules.message}</p>
              <button
                type="button"
                onClick={() => navigate('/organizer/dashboard')}
                className="btn-secondary"
              >
                Back to Dashboard
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

export default EditEvent;

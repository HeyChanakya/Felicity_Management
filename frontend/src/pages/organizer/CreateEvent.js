import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { eventService } from '../../services/services';
import './Organizer.css';

const CreateEvent = () => {
  const navigate = useNavigate();

  // Core event fields
  const [eventData, setEventData] = useState({
    eventName: '',
    eventDescription: '',
    eventType: 'Normal',
    registrationDeadline: '',
    eventStartDate: '',
    eventEndDate: '',
    eligibility: 'Open to all students',
    registrationLimit: 100,
    registrationFee: 0,
    venue: '',
    eventTags: []
  });

  // Custom form fields for Normal events
  const [customFields, setCustomFields] = useState([]);

  // Merchandise details for Merchandise events
  const [merchandiseDetails, setMerchandiseDetails] = useState({
    itemName: '',
    variants: [],
    purchaseLimit: 1
  });

  // Hackathon details
  const [hackathonDetails, setHackathonDetails] = useState({
    minTeamSize: 2,
    maxTeamSize: 5,
    teamJoinPassword: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // ─── handlers ───────────────────────────────────────────────────────────────

  const handleChange = (e) => {
    const value = e.target.name === 'eventTags'
      ? e.target.value.split(',').map(t => t.trim()).filter(Boolean)
      : e.target.value;
    setEventData({ ...eventData, [e.target.name]: value });
  };

  const handleHackathonChange = (e) => {
    setHackathonDetails({ ...hackathonDetails, [e.target.name]: e.target.value });
  };

  // ─── Custom Form Builder ────────────────────────────────────────────────────
  const addCustomField = () => {
    setCustomFields([...customFields, { fieldName: '', fieldType: 'Text', isRequired: false, options: [] }]);
  };

  const updateCustomField = (idx, key, val) => {
    const updated = [...customFields];
    updated[idx] = { ...updated[idx], [key]: val };
    setCustomFields(updated);
  };

  const updateCustomFieldOptions = (idx, raw) => {
    const opts = raw.split(',').map(o => o.trim()).filter(Boolean);
    const updated = [...customFields];
    updated[idx] = { ...updated[idx], options: opts };
    setCustomFields(updated);
  };

  const removeCustomField = (idx) => setCustomFields(customFields.filter((_, i) => i !== idx));

  const moveCustomFieldUp = (idx) => {
    if (idx === 0) return;
    const updated = [...customFields];
    [updated[idx - 1], updated[idx]] = [updated[idx], updated[idx - 1]];
    setCustomFields(updated);
  };

  const moveCustomFieldDown = (idx) => {
    if (idx === customFields.length - 1) return;
    const updated = [...customFields];
    [updated[idx], updated[idx + 1]] = [updated[idx + 1], updated[idx]];
    setCustomFields(updated);
  };

  // ─── Merchandise Variant Builder ────────────────────────────────────────────
  const addVariant = () => {
    setMerchandiseDetails({
      ...merchandiseDetails,
      variants: [...merchandiseDetails.variants, { size: '', color: '', stock: 1 }]
    });
  };

  const updateVariant = (idx, key, val) => {
    const vars = [...merchandiseDetails.variants];
    vars[idx] = { ...vars[idx], [key]: val };
    setMerchandiseDetails({ ...merchandiseDetails, variants: vars });
  };

  const removeVariant = (idx) => {
    setMerchandiseDetails({
      ...merchandiseDetails,
      variants: merchandiseDetails.variants.filter((_, i) => i !== idx)
    });
  };

  // ─── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const payload = { ...eventData };

      if (eventData.eventType === 'Normal' && customFields.length > 0) {
        payload.customFormFields = customFields;
      }

      if (eventData.eventType === 'Merchandise') {
        if (!merchandiseDetails.itemName) throw new Error('Item name is required for Merchandise events');
        if (merchandiseDetails.variants.length === 0) throw new Error('Add at least one variant (size/color/stock)');
        const hasEmptyVariant = merchandiseDetails.variants.some(v => !v.size || !v.color || !v.stock || v.stock < 1);
        if (hasEmptyVariant) throw new Error('All variants must have size, color, and stock > 0');
        payload.merchandiseDetails = {
          itemName: merchandiseDetails.itemName,
          variants: merchandiseDetails.variants.map(v => ({ size: v.size, color: v.color, stock: Number(v.stock) })),
          purchaseLimit: Number(merchandiseDetails.purchaseLimit) || 1
        };
      }

      if (eventData.eventType === 'Hackathon') {
        if (Number(hackathonDetails.minTeamSize) < 2) throw new Error('Minimum team size must be at least 2');
        if (Number(hackathonDetails.maxTeamSize) < Number(hackathonDetails.minTeamSize)) {
          throw new Error('Max team size must be ≥ min team size');
        }
        payload.hackathonDetails = {
          minTeamSize: Number(hackathonDetails.minTeamSize),
          maxTeamSize: Number(hackathonDetails.maxTeamSize),
          teamJoinPassword: hackathonDetails.teamJoinPassword
        };
      }

      await eventService.createEvent(payload);
      setSuccess('✅ Event created successfully!');
      setTimeout(() => navigate('/organizer/dashboard'), 2000);
    } catch (err) {
      setError(err.message || err.response?.data?.message || 'Failed to create event');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => { localStorage.clear(); navigate('/login'); };

  const nowISO = () => new Date().toISOString().slice(0, 16);

  return (
    <div>
      <Navbar role="organizer" onLogout={handleLogout} />
      <div className="create-event-container">
        <h1>Create New Event</h1>

        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">{success}</div>}

        <form onSubmit={handleSubmit} className="event-form">

          {/* ── Section 1: Basic Info ─────────────────────────────────── */}
          <div className="form-section">
            <h3>📋 Basic Information</h3>
            <div className="form-group">
              <label>Event Name *</label>
              <input type="text" name="eventName" value={eventData.eventName}
                onChange={handleChange} placeholder="e.g. Tech Talk 2026" required />
            </div>
            <div className="form-group">
              <label>Event Description *</label>
              <textarea name="eventDescription" value={eventData.eventDescription}
                onChange={handleChange} rows={4} placeholder="Describe your event..." required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Event Type *</label>
                <select name="eventType" value={eventData.eventType} onChange={handleChange}>
                  <option value="Normal">Normal</option>
                  <option value="Merchandise">Merchandise</option>
                  <option value="Hackathon">Hackathon</option>
                </select>
              </div>
              <div className="form-group">
                <label>Eligibility *</label>
                <input type="text" name="eligibility" value={eventData.eligibility}
                  onChange={handleChange} placeholder="e.g. Open to all, IIIT students only" required />
              </div>
            </div>
            <div className="form-group">
              <label>Venue</label>
              <input type="text" name="venue" value={eventData.venue}
                onChange={handleChange} placeholder="e.g. Vindhya C-105, Auditorium" />
            </div>
          </div>

          {/* ── Section 2: Dates & Registration ──────────────────────── */}
          <div className="form-section">
            <h3>📅 Dates &amp; Registration</h3>
            <div className="form-row">
              <div className="form-group">
                <label>Registration Deadline *</label>
                <input type="datetime-local" name="registrationDeadline"
                  value={eventData.registrationDeadline} onChange={handleChange}
                  min={nowISO()} required />
              </div>
              <div className="form-group">
                <label>Event Start Date *</label>
                <input type="datetime-local" name="eventStartDate"
                  value={eventData.eventStartDate} onChange={handleChange}
                  min={nowISO()} required />
              </div>
              <div className="form-group">
                <label>Event End Date *</label>
                <input type="datetime-local" name="eventEndDate"
                  value={eventData.eventEndDate} onChange={handleChange}
                  min={eventData.eventStartDate || nowISO()} required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Registration Limit *</label>
                <input type="number" name="registrationLimit" value={eventData.registrationLimit}
                  onChange={handleChange} min="1" required />
              </div>
              <div className="form-group">
                <label>Registration Fee (₹)</label>
                <input type="number" name="registrationFee" value={eventData.registrationFee}
                  onChange={handleChange} min="0" />
              </div>
            </div>
            <div className="form-group">
              <label>Event Tags (comma-separated)</label>
              <input type="text" name="eventTags"
                placeholder="e.g. sports, cultural, technical" onChange={handleChange} />
            </div>
          </div>

          {/* ── Section 3A: Normal – Custom Form Builder ─────────────── */}
          {eventData.eventType === 'Normal' && (
            <div className="form-section custom-fields-section">
              <h3>📝 Custom Registration Form Fields</h3>
              <p style={{ color: '#aaa', fontSize: '14px', marginBottom: '16px' }}>
                Add extra fields participants must fill when registering (optional).
              </p>
              {customFields.map((field, idx) => (
                <div key={idx} className="custom-field-item">
                  <div className="custom-field-row">
                    <div className="reorder-buttons">
                      <button type="button" className="reorder-btn" 
                        onClick={() => moveCustomFieldUp(idx)}
                        disabled={idx === 0}
                        title="Move up">↑</button>
                      <button type="button" className="reorder-btn" 
                        onClick={() => moveCustomFieldDown(idx)}
                        disabled={idx === customFields.length - 1}
                        title="Move down">↓</button>
                    </div>
                    <div className="form-group" style={{ flex: 2 }}>
                      <label>Field Name</label>
                      <input type="text" placeholder="e.g. T-Shirt Size, GitHub URL"
                        value={field.fieldName}
                        onChange={e => updateCustomField(idx, 'fieldName', e.target.value)} />
                    </div>
                    <div className="form-group" style={{ flex: 1 }}>
                      <label>Type</label>
                      <select value={field.fieldType}
                        onChange={e => updateCustomField(idx, 'fieldType', e.target.value)}>
                        <option value="Text">Text</option>
                        <option value="Number">Number</option>
                        <option value="Email">Email</option>
                        <option value="Dropdown">Dropdown</option>
                        <option value="Checkbox">Checkbox (multi)</option>
                        <option value="File">File Upload</option>
                      </select>
                    </div>
                    <div className="form-group" style={{ flex: 0, minWidth: '100px' }}>
                      <label>Required?</label>
                      <label className="toggle-label">
                        <input type="checkbox" checked={field.isRequired}
                          onChange={e => updateCustomField(idx, 'isRequired', e.target.checked)} />
                        <span style={{ marginLeft: '6px' }}>{field.isRequired ? 'Yes' : 'No'}</span>
                      </label>
                    </div>
                    <button type="button" className="remove-btn"
                      onClick={() => removeCustomField(idx)} title="Remove field">✕</button>
                  </div>
                  {(field.fieldType === 'Dropdown' || field.fieldType === 'Checkbox') && (
                    <div className="form-group" style={{ marginTop: '8px' }}>
                      <label>Options (comma-separated)</label>
                      <input type="text"
                        placeholder="e.g. CS, ECE, Others"
                        value={field.options?.join(', ') || ''}
                        onChange={e => updateCustomFieldOptions(idx, e.target.value)} />
                    </div>
                  )}
                </div>
              ))}
              <button type="button" className="add-field-btn" onClick={addCustomField}>
                + Add Custom Field
              </button>
            </div>
          )}

          {/* ── Section 3B: Merchandise ───────────────────────────────── */}
          {eventData.eventType === 'Merchandise' && (
            <div className="form-section">
              <h3>🛍️ Merchandise Details</h3>
              <div className="form-row">
                <div className="form-group" style={{ flex: 2 }}>
                  <label>Item Name *</label>
                  <input type="text" placeholder="e.g. IIIT Hoodie 2026"
                    value={merchandiseDetails.itemName}
                    onChange={e => setMerchandiseDetails({ ...merchandiseDetails, itemName: e.target.value })} />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Purchase Limit per Person</label>
                  <input type="number" min="1"
                    value={merchandiseDetails.purchaseLimit}
                    onChange={e => setMerchandiseDetails({ ...merchandiseDetails, purchaseLimit: e.target.value })} />
                </div>
              </div>

              <h4 style={{ color: '#a0a0c0', marginTop: '16px', marginBottom: '8px' }}>
                📦 Variants (Size / Color / Stock)
              </h4>
              {merchandiseDetails.variants.length === 0 && (
                <p style={{ color: '#888', fontSize: '14px' }}>No variants yet. Click "Add Variant" to add sizes/colors.</p>
              )}
              {merchandiseDetails.variants.map((v, idx) => (
                <div key={idx} className="variant-row">
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Size</label>
                    <input type="text" placeholder="e.g. S, M, L, XL"
                      value={v.size} onChange={e => updateVariant(idx, 'size', e.target.value)} />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Color</label>
                    <input type="text" placeholder="e.g. Black, Navy Blue"
                      value={v.color} onChange={e => updateVariant(idx, 'color', e.target.value)} />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Stock Qty</label>
                    <input type="number" min="1" value={v.stock}
                      onChange={e => updateVariant(idx, 'stock', e.target.value)} />
                  </div>
                  <button type="button" className="remove-btn"
                    onClick={() => removeVariant(idx)} title="Remove variant">✕</button>
                </div>
              ))}
              <button type="button" className="add-field-btn" onClick={addVariant}>
                + Add Variant
              </button>
            </div>
          )}

          {/* ── Section 3C: Hackathon ─────────────────────────────────── */}
          {eventData.eventType === 'Hackathon' && (
            <div className="form-section">
              <h3>⚡ Hackathon Team Settings</h3>
              <div className="form-row">
                <div className="form-group">
                  <label>Min Team Size *</label>
                  <input type="number" name="minTeamSize" min="2"
                    value={hackathonDetails.minTeamSize} onChange={handleHackathonChange} required />
                </div>
                <div className="form-group">
                  <label>Max Team Size *</label>
                  <input type="number" name="maxTeamSize"
                    min={hackathonDetails.minTeamSize}
                    value={hackathonDetails.maxTeamSize} onChange={handleHackathonChange} required />
                </div>
              </div>
              <div className="form-group">
                <label>Team Join Password (optional)</label>
                <input type="text" name="teamJoinPassword"
                  value={hackathonDetails.teamJoinPassword} onChange={handleHackathonChange}
                  placeholder="Leave blank for open teams. Set to require password to join." />
                <small style={{ color: '#888' }}>
                  If set, participants must enter this password to join a team.
                </small>
              </div>
            </div>
          )}

          <button type="submit" className="submit-btn" disabled={loading}>
            {loading ? 'Creating...' : '🚀 Create Event'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default CreateEvent;

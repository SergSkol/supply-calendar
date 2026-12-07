import React, { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest, AuthProvider, useAuth } from './AuthContext.jsx';

const roleNames = { none: 'Pending access', admin: 'Administrator', manager: 'Manager', viewer: 'Viewer' };
const supplyStatusNames = { draft: 'Draft', 'in progress': 'Open', closed: 'Closed' };
const stepStatusNames = { planned: 'Planned', confirmed: 'Confirmed', finished: 'Finished' };
const STEP_COLORS = ['#DCEEFF', '#DFF3E4', '#FFF1CC', '#FCE1E4', '#E9E1FF', '#DDF5F2', '#FFDCC8', '#E4E1FF', '#E8F0D1', '#F8DDE8'];
const emptySupplyForm = () => ({ title: '', product: '', country: '', status: 'draft', quantity: 0 });
const emptyStepForm = () => ({ date: '', title: '', comment: '', status: 'planned', color: STEP_COLORS[0], duration: 0 });

function StepColorPalette({ value, onChange }) {
  return <div className="step-color-palette" role="group" aria-label="Step color">
    {STEP_COLORS.map((color) => <button
      type="button"
      key={color}
      className={`step-color-option${value === color ? ' selected' : ''}`}
      style={{ backgroundColor: color }}
      aria-label={`Choose ${color} step color`}
      aria-pressed={value === color}
      title={color}
      onClick={() => onChange(color)}
    />)}
  </div>;
}

function formatDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function calendarDateKey(value) {
  return new Date(value).toISOString().slice(0, 10);
}

function makeDateRange(start, end) {
  const first = Date.parse(`${start}T00:00:00Z`);
  const last = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(first) || !Number.isFinite(last) || last < first) return [];
  const dates = [];
  for (let time = first; time <= last; time += 86400000) {
    dates.push(new Date(time).toISOString().slice(0, 10));
  }
  return dates;
}

function displayCalendarDate(value) {
  const [year, month, day] = value.split('-');
  return `${day}/${month}`;
}

function isWeekend(value) {
  const day = new Date(`${value}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

function csvCell(value) {
  const text = value === null || value === undefined
    ? ''
    : value instanceof Date
      ? value.toISOString()
      : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function exportSuppliesToCsv(supplies) {
  const supplyFields = ['_id', 'title', 'product', 'country', 'status', 'quantity', '__v'];
  const stepFields = ['_id', 'date', 'title', 'comment', 'status', 'color', 'duration'];
  const headers = [
    ...supplyFields.map((field) => `supply_${field === '_id' ? 'id' : field === '__v' ? 'version' : field}`),
    ...stepFields.map((field) => `step_${field === '_id' ? 'id' : field}`)
  ];
  const rows = supplies.flatMap((supply) => {
    const steps = supply.steps?.length ? supply.steps : [null];
    return steps.map((step) => [
      ...supplyFields.map((field) => supply[field]),
      ...stepFields.map((field) => step?.[field])
    ]);
  });
  const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `supply-calendar-${formatDateInput(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CalendarView({ supplies, loading, startDate, setStartDate, endDate, setEndDate, compact, setCompact, canEdit, onEditSupply, onEditStep, onMoveStep }) {
  const dates = makeDateRange(startDate, endDate);
  const today = formatDateInput(new Date());
  const invalidRange = !dates.length;
  const [selectedStatuses, setSelectedStatuses] = useState(['in progress', 'draft']);
  const [draggingStep, setDraggingStep] = useState(null);
  const [dragOverDate, setDragOverDate] = useState(null);
  const suppressClickUntil = useRef(0);
  const filteredSupplies = supplies.filter((supply) => selectedStatuses.includes(supply.status || 'draft'));
  const stageLegend = new Map();
  filteredSupplies.forEach((supply) => {
    (supply.steps || []).forEach((step) => {
      const name = step.title?.trim();
      if (!name) return;
      const color = step.color || STEP_COLORS[0];
      if (!stageLegend.has(color)) stageLegend.set(color, new Set());
      stageLegend.get(color).add(name);
    });
  });

  return <section className="panel calendar-panel">
    <div className="calendar-controls">
      <div><h2>Supply calendar</h2><p>Steps are arranged by their scheduled date.</p></div>
      <div className="calendar-range">
        <label className="calendar-compact-toggle">
          <input type="checkbox" checked={compact} onChange={(event) => setCompact(event.target.checked)} />
          Compact
        </label>
        <label><input type="date" aria-label="Start date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
        <span>—</span>
        <label><input type="date" aria-label="End date" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)} /></label>
        <details className="calendar-status-filter">
          <summary>Status ({selectedStatuses.length})</summary>
          <div className="calendar-status-options">
            {['draft', 'in progress', 'closed'].map((status) => <label key={status}>
              <input
                type="checkbox"
                checked={selectedStatuses.includes(status)}
                onChange={(event) => setSelectedStatuses((current) => event.target.checked
                  ? [...current, status]
                  : current.filter((value) => value !== status))}
              />
              {supplyStatusNames[status]}
            </label>)}
          </div>
        </details>
        <button type="button" className="button button-quiet calendar-export" onClick={() => {
          const confirmed = window.confirm(`Export ${filteredSupplies.length} filtered supplies and all of their steps to CSV?`);
          if (confirmed) exportSuppliesToCsv(filteredSupplies);
        }}>Export CSV</button>
      </div>
    </div>
    {invalidRange ? <div className="empty-state">Choose a valid date range.</div> : loading ? <div className="empty-state">Loading data…</div> : <>
      {stageLegend.size > 0 && <div className="calendar-stage-legend" aria-label="Stage color legend">
        {[...stageLegend.entries()].map(([color, names]) => <div className="calendar-stage-legend-item" key={color}>
          <span className="calendar-stage-legend-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
          <span>{[...names].join(', ')}</span>
        </div>)}
      </div>}
      <div className="calendar-scroll">
      <table className="calendar-table">
        <colgroup>
          <col className="calendar-col-title" /><col className="calendar-col-product" /><col className="calendar-col-quantity" />
          <col className="calendar-col-country" /><col className="calendar-col-status" />
          <col span={dates.length} className="calendar-col-date" style={{ width: compact ? '29px' : '110px' }} />
        </colgroup>
        <thead>
          <tr>
            <th className="calendar-fixed calendar-left-title" rowSpan="2">Title</th>
            <th className="calendar-fixed calendar-left-product" rowSpan="2">Product</th>
            <th className="calendar-fixed calendar-left-quantity" rowSpan="2">Quantity</th>
            <th className="calendar-fixed calendar-left-country" rowSpan="2">Country</th>
            <th className="calendar-fixed calendar-left-status" rowSpan="2">Status</th>
            <th className="calendar-dates-heading" colSpan={dates.length}>Dates</th>
          </tr>
          <tr>{dates.map((date) => <th className={`calendar-date-heading${isWeekend(date) ? ' calendar-weekend' : ''}${date === today ? ' calendar-today' : ''}`} key={date}>{displayCalendarDate(date)}</th>)}</tr>
        </thead>
        <tbody>
          {filteredSupplies.map((supply) => <tr key={supply._id}>
            <td className={`calendar-fixed calendar-left-title ${canEdit ? 'calendar-clickable' : ''}`} title={supply.title} onClick={canEdit ? () => onEditSupply(supply) : undefined}>{supply.title}</td>
            <td className={`calendar-fixed calendar-left-product ${canEdit ? 'calendar-clickable' : ''}`} title={supply.product} onClick={canEdit ? () => onEditSupply(supply) : undefined}>{supply.product}</td>
            <td className={`calendar-fixed calendar-left-quantity ${canEdit ? 'calendar-clickable' : ''}`} title={String(supply.quantity)} onClick={canEdit ? () => onEditSupply(supply) : undefined}>{supply.quantity}</td>
            <td className={`calendar-fixed calendar-left-country ${canEdit ? 'calendar-clickable' : ''}`} title={supply.country} onClick={canEdit ? () => onEditSupply(supply) : undefined}>{supply.country || '—'}</td>
            <td className={`calendar-fixed calendar-left-status ${canEdit ? 'calendar-clickable' : ''}`} onClick={canEdit ? () => onEditSupply(supply) : undefined}><span className={`calendar-supply-status calendar-supply-${(supply.status || 'draft').replace(/\s+/g, '-')}`}>{supplyStatusNames[supply.status] || supply.status}</span></td>
            {dates.map((date) => {
              const steps = (supply.steps || []).filter((step) => calendarDateKey(step.date) === date);
              const isDropTarget = draggingStep?.supplyId === supply._id && dragOverDate === date;
              return <td
                className={`calendar-date-cell${isWeekend(date) ? ' calendar-weekend' : ''}${isDropTarget ? ' calendar-date-drop-target' : ''}`}
                key={`${supply._id}-${date}`}
                onDragOver={canEdit && draggingStep?.supplyId === supply._id ? (event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                  setDragOverDate(date);
                } : undefined}
                onDrop={canEdit && draggingStep?.supplyId === supply._id ? (event) => {
                  event.preventDefault();
                  const { step } = draggingStep;
                  setDraggingStep(null);
                  setDragOverDate(null);
                  suppressClickUntil.current = Date.now() + 500;
                  if (calendarDateKey(step.date) !== date) {
                    onMoveStep(supply, step, date);
                  }
                } : undefined}
              >
                {steps.length > 0 && <div className="calendar-step-group" style={{ '--event-count': steps.length }}>
                  {steps.map((step, index) => <article
                    className={`calendar-step${compact ? ' calendar-step-compact' : ' calendar-step-detailed'} ${canEdit ? 'calendar-step-clickable' : ''}${canEdit ? ' calendar-step-draggable' : ''}`}
                    style={{ backgroundColor: step.color || STEP_COLORS[0] }}
                    key={step._id || `${date}-${index}`}
                    draggable={Boolean(canEdit && step._id)}
                    role={canEdit ? 'button' : undefined}
                    tabIndex={0}
                    aria-label={`${step.title}, ${stepStatusNames[step.status] || step.status}${step.comment ? `, ${step.comment}` : ''}`}
                    onDragStart={canEdit && step._id ? (event) => {
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', step._id);
                      setDraggingStep({ supplyId: supply._id, step });
                    } : undefined}
                    onDragEnd={() => { setDraggingStep(null); setDragOverDate(null); }}
                    onClick={canEdit ? () => {
                      if (Date.now() < suppressClickUntil.current) return;
                      onEditStep(supply, step);
                    } : undefined}
                    onKeyDown={canEdit ? (event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onEditStep(supply, step);
                      }
                    } : undefined}
                  >
                    {compact && ['confirmed', 'finished'].includes(step.status) && <span className={`calendar-step-status-icon calendar-step-status-icon-${step.status}`} aria-hidden="true">
                      <svg viewBox="0 0 24 24">
                        {step.status === 'finished' && <circle cx="12" cy="12" r="9.25" />}
                        <path d="m6.5 12.5 3.7 3.7 7.6-8" />
                      </svg>
                    </span>}
                    {compact ? <span className="calendar-step-tooltip" aria-hidden="true">
                      <b>{step.title}</b>
                      <span className="calendar-step-tooltip-status">{stepStatusNames[step.status] || step.status}</span>
                      {step.comment && <span className="calendar-step-tooltip-comment">{step.comment}</span>}
                    </span> : <span className="calendar-step-details">
                      <b>{step.title}</b>
                      <span className="calendar-step-details-status">{stepStatusNames[step.status] || step.status}</span>
                      {step.comment && <span>{step.comment}</span>}
                    </span>}
                  </article>)}
                </div>}
              </td>;
            })}
          </tr>)}
        </tbody>
      </table>
      {!supplies.length ? <div className="empty-state">No supplies yet.</div> : !filteredSupplies.length && <div className="empty-state">No supplies match the selected statuses.</div>}
      </div>
    </>}
  </section>;
}

function Shell({ children }) {
  const { token, user, logout } = useAuth();
  const [contactOpen, setContactOpen] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactFeedback, setContactFeedback] = useState(null);
  const [contactBusy, setContactBusy] = useState(false);

  useEffect(() => {
    if (!user || !token) {
      setProfileEmail('');
      return;
    }
    apiRequest('/api/auth/profile', {}, token)
      .then((profile) => setProfileEmail(profile.email || ''))
      .catch(() => setProfileEmail(''));
  }, [user, token]);

  useEffect(() => {
    if (contactOpen && profileEmail) {
      setContactEmail((current) => current || profileEmail);
    }
  }, [contactOpen, profileEmail]);

  useEffect(() => {
    if (!contactOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setContactOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [contactOpen]);

  function openContact() {
    setContactEmail(user ? profileEmail : '');
    setContactMessage('');
    setContactFeedback(null);
    setContactOpen(true);
  }

  async function submitContact(event) {
    event.preventDefault();
    setContactFeedback(null);
    setContactBusy(true);
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ email: contactEmail, message: contactMessage })
      });
      setContactFeedback({ success: 'Your message has been sent.' });
      setContactMessage('');
    } catch (error) {
      setContactFeedback({ error: error.message });
    } finally {
      setContactBusy(false);
    }
  }

  return <div className="app-shell">
    <header className="topbar">
      <Link className="brand" to={user ? '/dashboard' : '/login'}><span className="brand-mark">S</span> Supply Calendar</Link>
      <nav>
        <button type="button" className="contact-us-button" aria-label="Contact Us" title="Contact Us" onClick={openContact}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 17V7A1.5 1.5 0 0 1 4 5.5Zm-.1 2.1 7.4 5.6a1.2 1.2 0 0 0 1.4 0l7.4-5.6" /></svg>
        </button>
        {user ? <><Link to="/account/password">Change password</Link><span className="role-pill">{roleNames[user.role] || user.role}</span><button className="button button-quiet" onClick={logout}>Sign out</button></> : <><Link to="/login">Sign in</Link><Link className="button button-small" to="/register">Create account</Link></>}
      </nav>
    </header>
    <main className="main-content">{children}</main>
    {contactOpen && <div className="contact-modal-backdrop" onClick={(event) => {
      if (event.target === event.currentTarget) setContactOpen(false);
    }}>
      <section className="contact-modal" role="dialog" aria-modal="true" aria-labelledby="contact-modal-title">
        <div className="contact-modal-heading">
          <div><h2 id="contact-modal-title">Contact Us</h2><p>Send a message to the Supply Calendar team.</p></div>
          <button type="button" className="contact-modal-close" aria-label="Close contact form" onClick={() => setContactOpen(false)}>×</button>
        </div>
        {contactFeedback && <FormMessage {...contactFeedback} />}
        <form className="contact-form" onSubmit={submitContact}>
          <label>Email<input type="email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} required maxLength="254" autoComplete="email" /></label>
          <label>Message<textarea value={contactMessage} onChange={(event) => setContactMessage(event.target.value)} required maxLength="5000" rows="6" /></label>
          <button className="button button-primary" disabled={contactBusy || !contactEmail.trim() || !contactMessage.trim()}>{contactBusy ? 'Sending…' : 'Send message'}</button>
        </form>
      </section>
    </div>}
    <footer>Supply Calendar <span>Plan your supplies together</span></footer>
  </div>;
}

function ProtectedRoute({ allowedRoles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'none' ? '/access-pending' : '/dashboard'} replace />;
  }
  return children;
}

function AuthCard({ eyebrow, title, description, children, footer }) {
  return <section className="auth-layout"><div className="auth-intro"><span className="eyebrow">SUPPLY CALENDAR</span><h1>Stay on top of supplies.</h1><p>One place to plan supplies, track steps, and coordinate your team.</p><div className="auth-decoration"><span>01</span><span>Plan</span><i /><span>02</span><span>Track</span><i /><span>03</span><span>Deliver</span></div></div><div className="auth-card"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2><p className="muted">{description}</p>{children}{footer && <div className="auth-footer">{footer}</div>}</div></section>;
}

function FormMessage({ error, success }) {
  if (!error && !success) return null;
  return <div className={`notice ${error ? 'notice-error' : 'notice-success'}`} role="status">{error || (typeof success === 'string' ? success : success?.message)}</div>;
}

function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '', confirm: '', invitationCode: '' });
  const [message, setMessage] = useState({});
  const [busy, setBusy] = useState(false);
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  async function submit(event) {
    event.preventDefault(); setMessage({});
    if (form.password !== form.confirm) return setMessage({ error: 'Passwords do not match.' });
    setBusy(true);
    try {
      const result = await apiRequest('/api/auth/register', { method: 'POST', body: JSON.stringify({ email: form.email, password: form.password, invitationCode: form.invitationCode }) });
      navigate('/login', { state: { success: result.message } });
    } catch (error) { setMessage({ error: error.message }); }
    finally { setBusy(false); }
  }

  return <AuthCard eyebrow="REGISTER" title="Create your account" description="An administrator will assign your role and access after you register." footer={<>Already have an account? <Link to="/login">Sign in</Link></>}>
    <form className="form-stack" onSubmit={submit}>
      <FormMessage {...message} />
      <label>Invitation code<input type="text" name="invitationCode" autoComplete="off" required value={form.invitationCode} onChange={update} placeholder="Enter your invitation code" /></label>
      <label>Email<input type="email" name="email" autoComplete="email" required value={form.email} onChange={update} placeholder="name@company.com" /></label>
      <label>Password<input type="password" name="password" autoComplete="new-password" minLength="8" required value={form.password} onChange={update} placeholder="At least 8 characters" /></label>
      <label>Confirm password<input type="password" name="confirm" autoComplete="new-password" minLength="8" required value={form.confirm} onChange={update} placeholder="Enter your password again" /></label>
      <button className="button button-primary button-wide" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
    </form>
  </AuthCard>;
}

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, user } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [message, setMessage] = useState({});
  const [busy, setBusy] = useState(false);
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  if (user) return <Navigate to="/dashboard" replace />;
  async function submit(event) {
    event.preventDefault(); setMessage({}); setBusy(true);
    try {
      const result = await apiRequest('/api/auth/login', { method: 'POST', body: JSON.stringify(form) });
      login(result.token); navigate('/dashboard', { replace: true });
    } catch (error) { setMessage({ error: error.message }); }
    finally { setBusy(false); }
  }

  return <AuthCard eyebrow="WELCOME BACK" title="Sign in to your account" description="Enter your details to open the dashboard." footer={<>New here? <Link to="/register">Create an account</Link></>}>
    <form className="form-stack" onSubmit={submit}>
      <FormMessage error={message.error} success={location.state?.success} />
      <label>Email<input type="email" name="email" autoComplete="email" required value={form.email} onChange={update} placeholder="name@company.com" /></label>
      <label>Password<input type="password" name="password" autoComplete="current-password" required value={form.password} onChange={update} placeholder="Your password" /></label>
      <button className="button button-primary button-wide" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </AuthCard>;
}

function AccessPendingPage() {
  const { logout } = useAuth();
  return <AuthCard eyebrow="ACCESS PENDING" title="Account created" description="An administrator must assign your role. Then sign out and sign in again to get access.">
    <button className="button button-primary button-wide" onClick={logout}>Sign out</button>
  </AuthCard>;
}

function ChangePasswordPage() {
  const { token } = useAuth();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [message, setMessage] = useState({});
  const [busy, setBusy] = useState(false);
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    setMessage({});
    if (form.newPassword !== form.confirmPassword) {
      return setMessage({ error: 'The new passwords do not match.' });
    }
    setBusy(true);
    try {
      const result = await apiRequest('/api/auth/change-password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword: form.currentPassword, newPassword: form.newPassword })
      }, token);
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setMessage({ success: result.message });
    } catch (error) {
      setMessage({ error: error.message });
    } finally {
      setBusy(false);
    }
  }

  return <AuthCard eyebrow="ACCOUNT SECURITY" title="Change password" description="Confirm your current password and choose a new one.">
    <form className="form-stack" onSubmit={submit}>
      <FormMessage {...message} />
      <label>Current password<input type="password" name="currentPassword" autoComplete="current-password" required value={form.currentPassword} onChange={update} /></label>
      <label>New password<input type="password" name="newPassword" autoComplete="new-password" minLength="8" required value={form.newPassword} onChange={update} /></label>
      <label>Confirm new password<input type="password" name="confirmPassword" autoComplete="new-password" minLength="8" required value={form.confirmPassword} onChange={update} /></label>
      <button className="button button-primary button-wide" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
    </form>
  </AuthCard>;
}

function emptyTemplateForm() {
  return { title: '', product: '', country: '', steps: [{ title: '', comment: '', duration: 0, color: STEP_COLORS[0] }] };
}

function TemplatesView({ templates, loading, onCreate, onUpdate, onDelete, onApply }) {
  const [form, setForm] = useState(emptyTemplateForm);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [applyingId, setApplyingId] = useState(null);
  const [startDate, setStartDate] = useState('');

  function updateStep(index, field, value) {
    setForm((current) => ({
      ...current,
      steps: current.steps.map((step, stepIndex) => stepIndex === index ? { ...step, [field]: value } : step)
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const saved = editingId ? await onUpdate(editingId, form) : await onCreate(form);
      if (saved) {
        setForm(emptyTemplateForm());
        setEditingId(null);
      }
    } finally {
      setBusy(false);
    }
  }

  function editTemplate(template) {
    setForm({
      title: template.title,
      product: template.product,
      country: template.country || '',
      steps: template.steps.map((step) => ({ title: step.title, comment: step.comment || '', duration: step.duration, color: step.color || STEP_COLORS[0] }))
    });
    setEditingId(template._id);
    setApplyingId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setForm(emptyTemplateForm());
    setEditingId(null);
  }

  async function apply(templateId) {
    if (!startDate) return;
    const applied = await onApply(templateId, startDate);
    if (applied) {
      setApplyingId(null);
      setStartDate('');
    }
  }

  return <section className="templates-view">
    <form className="panel template-form" onSubmit={submit}>
      <div className="panel-heading"><div><span className="eyebrow">SUPPLY TEMPLATES</span><h2>{editingId ? 'Edit template' : 'Create a template'}</h2><p>Supplies created from a template start as Draft with a quantity of 0.</p></div></div>
      <div className="template-fields">
        <label>Title<input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label>Product<input required value={form.product} onChange={(event) => setForm({ ...form, product: event.target.value })} /></label>
        <label>Country<input value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} /></label>
      </div>
      <div className="template-steps-editor">
        <div className="template-steps-heading"><h3>Steps</h3><span>Each step starts as Planned</span></div>
        {form.steps.map((step, index) => <div className="template-step-row" key={index}>
          <label>Title<input required value={step.title} onChange={(event) => updateStep(index, 'title', event.target.value)} /></label>
          <label>Comment<input value={step.comment || ''} onChange={(event) => updateStep(index, 'comment', event.target.value)} /></label>
          <span className="template-step-status">Planned</span>
          <label>Duration, days from previous step<input type="number" min="0" step="1" required value={step.duration} onChange={(event) => updateStep(index, 'duration', event.target.value === '' ? '' : Number(event.target.value))} /></label>
          <label className="step-color-field">Color<StepColorPalette value={step.color || STEP_COLORS[0]} onChange={(color) => updateStep(index, 'color', color)} /></label>
          <button type="button" className="text-button danger-text" disabled={form.steps.length === 1} onClick={() => setForm({ ...form, steps: form.steps.filter((_, stepIndex) => stepIndex !== index) })}>Remove</button>
        </div>)}
        <button type="button" className="text-button" onClick={() => setForm({ ...form, steps: [...form.steps, { title: '', comment: '', duration: 0, color: STEP_COLORS[0] }] })}>+ Add step</button>
      </div>
      <div className="form-actions"><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create template'}</button>{editingId && <button type="button" className="button button-quiet" onClick={cancelEdit}>Cancel</button>}</div>
    </form>

    <section className="panel template-list-panel">
      <div className="panel-heading"><div><h2>Saved templates</h2><p>Choose a template to create a supply with its steps.</p></div><span className="count-badge">{templates.length} templates</span></div>
      {loading ? <div className="empty-state">Loading templates…</div> : !templates.length ? <div className="empty-state">No templates yet.</div> : <div className="template-list">
        {templates.map((template) => <article className="template-card" key={template._id}>
          <div className="template-card-heading"><div><span className="eyebrow">{template.product}</span><h3>{template.title}</h3><p>{template.country || 'Country not specified'}</p></div><div className="template-fixed-values"><span className="status status-neutral">Draft</span><small>Quantity: 0</small></div></div>
          <div className="template-step-list">{template.steps.map((step, index) => {
            const color = step.color || STEP_COLORS[0];
            return <div className="template-step-summary" key={step._id || index}><b><span className="template-step-color-swatch" style={{ backgroundColor: color }} title={`Stage color ${color}`} aria-label={`Stage color ${color}`} />{index + 1}. {step.title}</b><span>Planned</span>{step.comment && <small className="template-step-comment">{step.comment}</small>}<small>{index === 0 ? 'First step — selected date' : `+${step.duration} days from the previous step`}</small></div>;
          })}</div>
          {applyingId === template._id ? <form className="template-apply-form" onSubmit={(event) => { event.preventDefault(); apply(template._id); }}><label>First step date<input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><button className="button button-primary">Create supply</button><button type="button" className="button button-quiet" onClick={() => { setApplyingId(null); setStartDate(''); }}>Cancel</button></form> : <div className="template-card-actions"><button className="button button-primary" onClick={() => { setForm(emptyTemplateForm()); setEditingId(null); setApplyingId(template._id); }}>Apply</button><button className="text-button" onClick={() => editTemplate(template)}>Edit</button><button className="text-button danger-text" onClick={() => onDelete(template)}>Delete</button></div>}
        </article>)}
      </div>}
    </section>
  </section>;
}

function DashboardPage() {
  const { token, user } = useAuth();
  const [supplies, setSupplies] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [users, setUsers] = useState([]);
  const [invitationCodeForm, setInvitationCodeForm] = useState('');
  const [selected, setSelected] = useState(null);
  const [supplyForm, setSupplyForm] = useState(emptySupplyForm);
  const [stepForm, setStepForm] = useState(emptyStepForm);
  const [editing, setEditing] = useState(null);
  const [editingStep, setEditingStep] = useState(null);
  const [calendarEdit, setCalendarEdit] = useState(false);
  const [tab, setTab] = useState('calendar');
  const [calendarCompact, setCalendarCompact] = useState(() => {
    try {
      const saved = window.localStorage.getItem('supplyCalendarCompact');
      return saved === null ? true : saved === 'true';
    } catch (error) {
      return true;
    }
  });
  const stepEditorRef = useRef(null);
  const [calendarStartDate, setCalendarStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 15);
    return formatDateInput(date);
  });
  const [calendarEndDate, setCalendarEndDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 15);
    return formatDateInput(date);
  });
  const [notice, setNotice] = useState({});
  const [loading, setLoading] = useState(true);
  const canEdit = ['admin', 'manager'].includes(user.role);

  useEffect(() => {
    try {
      window.localStorage.setItem('supplyCalendarCompact', String(calendarCompact));
    } catch (error) {
      // The in-memory preference still works when browser storage is unavailable.
    }
  }, [calendarCompact]);

  useEffect(() => {
    if (tab === 'supplies' && editingStep && stepEditorRef.current) {
      stepEditorRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [tab, editingStep]);

  async function loadData() {
    setLoading(true);
    try {
      const data = await apiRequest('/api/supply', {}, token);
      setSupplies(data);
      if (selected) setSelected(data.find((supply) => supply._id === selected._id) || null);
      if (user.role === 'admin' && tab === 'users') {
        const [team, invitation] = await Promise.all([
          apiRequest('/api/admin/users', {}, token),
          apiRequest('/api/admin/invitation-code', {}, token)
        ]);
        setUsers(team);
        setInvitationCodeForm(invitation.code);
      }
      if (canEdit && tab === 'templates') setTemplates(await apiRequest('/api/templates', {}, token));
    } catch (error) { setNotice({ error: error.message }); }
    finally { setLoading(false); }
  }
  useEffect(() => { loadData(); }, [token, tab]);

  async function action(run, success) {
    setNotice({});
    try { await run(); await loadData(); setNotice({ success }); return true; }
    catch (error) { setNotice({ error: error.message }); return false; }
  }

  async function saveSupply(event) {
    event.preventDefault();
    const isEditing = Boolean(editing);
    const url = isEditing ? `/api/supply/${editing}` : '/api/supply';
    const saved = await action(() => apiRequest(url, { method: isEditing ? 'PATCH' : 'POST', body: JSON.stringify(supplyForm) }, token)
      .then(() => { setSupplyForm(emptySupplyForm()); setEditing(null); }), isEditing ? 'Changes saved.' : 'Supply added.');
    if (saved && calendarEdit) {
      setCalendarEdit(false);
      setTab('calendar');
    }
  }
  async function addStep(event, id) {
    event.preventDefault();
    const isEditing = Boolean(editingStep);
    const url = isEditing ? `/api/supply/${id}/steps/${editingStep}` : `/api/supply/${id}`;
    const body = isEditing ? stepForm : { step: stepForm };
    const saved = await action(() => apiRequest(url, { method: isEditing ? 'PATCH' : 'POST', body: JSON.stringify(body) }, token)
      .then(() => { setStepForm(emptyStepForm()); setEditingStep(null); }), isEditing ? 'Step updated.' : 'Step added.');
    if (saved && calendarEdit) {
      setCalendarEdit(false);
      setTab('calendar');
    }
  }
  function deleteStep(supplyId, step) {
    if (!window.confirm(`Delete step “${step.title}”? This action cannot be undone.`)) return;
    action(() => apiRequest(`/api/supply/${supplyId}/steps/${step._id}`, { method: 'DELETE' }, token)
      .then(() => {
        if (editingStep === step._id) {
          setEditingStep(null);
          setStepForm(emptyStepForm());
        }
      }), 'Step deleted.');
  }
  function startEditingStep(step) {
    setEditingStep(step._id);
    setStepForm({
      date: new Date(step.date).toISOString().slice(0, 10),
      title: step.title || '',
      comment: step.comment || '',
      status: step.status || 'planned',
      color: step.color || STEP_COLORS[0],
      duration: step.duration || 0
    });
  }
  function startEditingSupply(supply) {
    setEditing(supply._id);
    setSupplyForm({
      title: supply.title || '',
      product: supply.product || '',
      country: supply.country || '',
      status: supply.status || 'draft',
      quantity: supply.quantity || 0
    });
  }
  function editSupplyFromCalendar(supply) {
    setCalendarEdit(true);
    setSelected(supply);
    startEditingSupply(supply);
    setTab('supplies');
  }
  function editStepFromCalendar(supply, step) {
    setCalendarEdit(true);
    setSelected(supply);
    startEditingStep(step);
    setTab('supplies');
  }
  function moveStepFromCalendar(supply, step, date) {
    action(() => apiRequest(`/api/supply/${supply._id}/steps/${step._id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        date,
        title: step.title,
        comment: step.comment || '',
        status: step.status,
        color: step.color || STEP_COLORS[0],
        duration: step.duration || 0
      })
    }, token), 'Step date updated.');
  }
  function cancelCalendarEdit() {
    setEditing(null);
    setEditingStep(null);
    setSupplyForm(emptySupplyForm());
    setStepForm(emptyStepForm());
    if (calendarEdit) {
      setCalendarEdit(false);
      setTab('calendar');
    }
  }
  function deleteSupply(id) {
    if (!window.confirm('Delete this supply?')) return;
    action(() => apiRequest(`/api/supply/${id}`, { method: 'DELETE' }, token).then(() => setSelected(null)), 'Supply deleted.');
  }
  function changeRole(id, role) {
    action(() => apiRequest(`/api/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }, token), 'User role updated.');
  }
  function deleteUser(member) {
    if (!window.confirm(`Delete account ${member.email}? This action cannot be undone.`)) return;
    action(() => apiRequest(`/api/admin/users/${member._id}`, { method: 'DELETE' }, token), 'Account deleted.');
  }
  function saveInvitationCode(event) {
    event.preventDefault();
    action(async () => {
      const result = await apiRequest('/api/admin/invitation-code', {
        method: 'PUT', body: JSON.stringify({ code: invitationCodeForm })
      }, token);
      setInvitationCodeForm(result.code);
    }, 'Invitation code updated.');
  }
  function createTemplate(template) {
    return action(() => apiRequest('/api/templates', { method: 'POST', body: JSON.stringify(template) }, token), 'Template created.');
  }
  function updateTemplate(id, template) {
    return action(() => apiRequest(`/api/templates/${id}`, { method: 'PATCH', body: JSON.stringify(template) }, token), 'Template updated.');
  }
  function deleteTemplate(template) {
    if (!window.confirm(`Delete template “${template.title}”? This action cannot be undone.`)) return;
    action(() => apiRequest(`/api/templates/${template._id}`, { method: 'DELETE' }, token), 'Template deleted.');
  }
  function applyTemplate(templateId, startDate) {
    return action(async () => {
      const supply = await apiRequest(`/api/templates/${templateId}/apply`, {
        method: 'POST',
        body: JSON.stringify({ startDate })
      }, token);
      const lastOffset = supply.steps.slice(1).reduce((total, step) => total + step.duration, 0);
      const lastDate = new Date(`${startDate}T00:00:00.000Z`);
      lastDate.setUTCDate(lastDate.getUTCDate() + Math.max(6, lastOffset));
      setCalendarStartDate(startDate);
      setCalendarEndDate(lastDate.toISOString().slice(0, 10));
      setTab('calendar');
    }, 'Supply created from template.');
  }

  return <section className="dashboard">
    <div className="tabs">
      <button className={tab === 'calendar' ? 'active' : ''} onClick={() => setTab('calendar')}>Calendar</button>
      <button className={tab === 'supplies' ? 'active' : ''} onClick={() => setTab('supplies')}>Supplies</button>
      {canEdit && <button className={tab === 'templates' ? 'active' : ''} onClick={() => setTab('templates')}>Templates</button>}
      {user.role === 'admin' && <button className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>User management</button>}
    </div>
    <FormMessage {...notice} />
    {tab === 'calendar' ? <CalendarView supplies={supplies} loading={loading} startDate={calendarStartDate} setStartDate={setCalendarStartDate} endDate={calendarEndDate} setEndDate={setCalendarEndDate} compact={calendarCompact} setCompact={setCalendarCompact} canEdit={canEdit} onEditSupply={editSupplyFromCalendar} onEditStep={editStepFromCalendar} onMoveStep={moveStepFromCalendar} /> : tab === 'templates' && canEdit ? <TemplatesView templates={templates} loading={loading} onCreate={createTemplate} onUpdate={updateTemplate} onDelete={deleteTemplate} onApply={applyTemplate} /> : tab === 'users' && user.role === 'admin' ? <><section className="panel"><div className="panel-heading"><div><h2>Invitation code</h2><p>Only administrators can view and change the code required for new registrations.</p></div></div><form className="form-stack invitation-code-form" onSubmit={saveInvitationCode}><label className="invitation-code-field">Current invitation code<input type="text" value={invitationCodeForm} onChange={(event) => setInvitationCodeForm(event.target.value)} maxLength="200" required autoComplete="off" /></label><button className="button button-primary" disabled={loading || !invitationCodeForm.trim()}>Save invitation code</button></form></section><section className="panel"><div className="panel-heading"><div><h2>Team</h2><p>View team members and manage their roles.</p></div><span className="count-badge">{users.length} members</span></div><div className="table-wrap"><table><thead><tr><th>EMAIL</th><th>ROLE</th><th>ACTIONS</th></tr></thead><tbody>{users.map((member) => <tr key={member._id}><td className="email-cell">{member.email}{member._id === user.id && <span className="you-tag">You</span>}</td><td><select value={member.role} disabled={member._id === user.id} onChange={(event) => changeRole(member._id, event.target.value)} aria-label={`Role for ${member.email}`}><option value="none">No access</option><option value="viewer">Viewer</option><option value="manager">Manager</option><option value="admin">Administrator</option></select></td><td><button className="text-button danger-text" disabled={member._id === user.id} onClick={() => deleteUser(member)}>Delete</button></td></tr>)}</tbody></table>{!users.length && <div className="empty-state">No users yet.</div>}</div></section></> : <>
      {canEdit && <form className="create-panel supply-form-panel" onSubmit={saveSupply}>
        <div className="panel-heading"><div><span className="eyebrow">{editing ? 'EDITING' : 'NEW SUPPLY'}</span><h2>{editing ? 'Edit supply' : 'Add a supply'}</h2></div></div>
        <div className="supply-fields">
          <label>Title<input required value={supplyForm.title} onChange={(event) => setSupplyForm({ ...supplyForm, title: event.target.value })} /></label>
          <label>Product<input required value={supplyForm.product} onChange={(event) => setSupplyForm({ ...supplyForm, product: event.target.value })} /></label>
          <label>Country<input value={supplyForm.country} onChange={(event) => setSupplyForm({ ...supplyForm, country: event.target.value })} /></label>
          <label>Status<select value={supplyForm.status} onChange={(event) => setSupplyForm({ ...supplyForm, status: event.target.value })}><option value="draft">Draft</option><option value="in progress">Open</option><option value="closed">Closed</option></select></label>
          <label>Quantity<input type="number" min="0" step="1" required value={supplyForm.quantity} onChange={(event) => setSupplyForm({ ...supplyForm, quantity: event.target.value === '' ? '' : Number(event.target.value) })} /></label>
        </div>
        <div className="form-actions"><button className="button button-primary">{editing ? 'Save changes' : '+ Add supply'}</button>{editing && <button type="button" className="button button-quiet" onClick={cancelCalendarEdit}>Cancel</button>}</div>
      </form>}
      <section className="panel"><div className="panel-heading"><div><h2>Supplies</h2><p>Current calendar entries.</p></div><span className="count-badge">{supplies.length} items</span></div>
        {loading ? <div className="empty-state">Loading data…</div> : <div className="table-wrap"><table><thead><tr><th>TITLE</th><th>PRODUCT</th><th>COUNTRY</th><th>QUANTITY</th><th>STATUS</th><th>STEPS</th><th>ACTIONS</th></tr></thead><tbody>{supplies.map((supply) => <tr key={supply._id} className={selected?._id === supply._id ? 'selected-row' : ''}>
          <td><b>{supply.title}</b></td><td>{supply.product}</td><td>{supply.country || '—'}</td><td>{supply.quantity}</td>
          <td><span className="status status-neutral">{supplyStatusNames[supply.status] || supply.status}</span></td><td>{supply.steps?.length || 0}</td>
          <td><div className="row-actions"><button className="text-button" onClick={() => setSelected(selected?._id === supply._id ? null : supply)}>{selected?._id === supply._id ? 'Hide' : 'View'}</button>{canEdit && <button className="text-button" onClick={() => startEditingSupply(supply)}>Edit</button>}{canEdit && <button className="text-button danger-text" onClick={() => deleteSupply(supply._id)}>Delete</button>}</div></td>
        </tr>)}</tbody></table>{!supplies.length && <div className="empty-state">No supplies yet. Add your first entry above.</div>}</div>}
      </section>
      {selected && <section className="panel detail-panel"><div className="panel-heading"><div><span className="eyebrow">SUPPLY DETAILS</span><h2>{selected.title}</h2><p>{selected.product}</p></div></div>
        {canEdit && <form className="step-editor" ref={stepEditorRef} onSubmit={(event) => addStep(event, selected._id)}>
          <label>Step title<input required value={stepForm.title} onChange={(event) => setStepForm({ ...stepForm, title: event.target.value })} /></label>
          <label>Date<input type="date" required value={stepForm.date} onChange={(event) => setStepForm({ ...stepForm, date: event.target.value })} /></label>
          <label>Comment<input value={stepForm.comment} onChange={(event) => setStepForm({ ...stepForm, comment: event.target.value })} /></label>
          <label>Status<select value={stepForm.status} onChange={(event) => setStepForm({ ...stepForm, status: event.target.value })}><option value="planned">Planned</option><option value="confirmed">Confirmed</option><option value="finished">Finished</option></select></label>
          <label>Duration<input type="number" min="0" step="1" required value={stepForm.duration} onChange={(event) => setStepForm({ ...stepForm, duration: event.target.value === '' ? '' : Number(event.target.value) })} /></label>
          <label className="step-color-field">Color<StepColorPalette value={stepForm.color} onChange={(color) => setStepForm({ ...stepForm, color })} /></label>
          <div className="form-actions step-actions"><button className="button button-primary">{editingStep ? 'Save step' : 'Add step'}</button>{editingStep && <button type="button" className="button button-quiet" onClick={cancelCalendarEdit}>Cancel</button>}</div>
        </form>}
        <div className="steps-list">{selected.steps?.map((step, index) => <article className="step-card" key={step._id || `${step.date}-${index}`}><span className="step-dot" style={{ backgroundColor: step.color || STEP_COLORS[0] }} title={`Stage color ${step.color || STEP_COLORS[0]}`} /><div className="step-card-main"><b>{step.title}</b><span>{step.comment || 'No comment'}</span></div><div className="step-card-meta"><span className="status status-neutral">{stepStatusNames[step.status] || step.status}</span><time>{new Date(step.date).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}</time><small>Duration: {step.duration}</small></div>{canEdit && step._id && <div className="step-actions-row"><button className="text-button" onClick={() => startEditingStep(step)}>Edit</button><button className="text-button danger-text" onClick={() => deleteStep(selected._id, step)}>Delete</button></div>}</article>)}</div>
        {!selected.steps?.length && <p className="muted detail-empty">No steps planned yet.</p>}
      </section>}
    </>}
  </section>;
}

function NotFoundPage() { return <div className="not-found"><span className="eyebrow">404</span><h1>Page not found</h1><Link to="/dashboard">Return to dashboard</Link></div>; }

function AppRoutes() {
  const { user } = useAuth();
  return <BrowserRouter><Shell><Routes>
    <Route path="/" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/access-pending" element={<ProtectedRoute allowedRoles={['none']}><AccessPendingPage /></ProtectedRoute>} />
    <Route path="/account/password" element={<ProtectedRoute><ChangePasswordPage /></ProtectedRoute>} />
    <Route path="/dashboard" element={<ProtectedRoute allowedRoles={['admin', 'manager', 'viewer']}><DashboardPage /></ProtectedRoute>} />
    <Route path="*" element={<NotFoundPage />} />
  </Routes></Shell></BrowserRouter>;
}

export default function App() { return <AuthProvider><AppRoutes /></AuthProvider>; }

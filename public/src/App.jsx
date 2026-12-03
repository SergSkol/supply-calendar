import React, { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest, AuthProvider, useAuth } from './AuthContext.jsx';

const roleNames = { none: 'Очікує доступу', admin: 'Адмін', manager: 'Менеджер', viewer: 'Перегляд' };
const supplyStatusNames = { draft: 'Чернетка', 'in progress': 'У процесі', closed: 'Закрито' };
const stepStatusNames = { planned: 'Заплановано', confirmed: 'Підтверджено', finished: 'Завершено' };
const emptySupplyForm = () => ({ title: '', product: '', country: '', transport: '', status: 'draft', quantity: 0 });
const emptyStepForm = () => ({ date: '', title: '', comment: '', status: 'planned', duration: 0 });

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
  return `${day}/${month}/${year}`;
}

function CalendarView({ supplies, loading, startDate, setStartDate, endDate, setEndDate, canEdit, onEditSupply, onEditStep }) {
  const dates = makeDateRange(startDate, endDate);
  const invalidRange = !dates.length;

  return <section className="panel calendar-panel">
    <div className="calendar-controls">
      <div><h2>Календар поставок</h2><p>Етапи розташовані за датою виконання.</p></div>
      <div className="calendar-range">
        <label>Від<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
        <span>—</span>
        <label>До<input type="date" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)} /></label>
      </div>
    </div>
    {invalidRange ? <div className="empty-state">Оберіть коректний діапазон дат.</div> : loading ? <div className="empty-state">Завантажуємо дані…</div> : <div className="calendar-scroll">
      <table className="calendar-table">
        <colgroup>
          <col className="calendar-col-title" /><col className="calendar-col-product" /><col className="calendar-col-quantity" />
          <col className="calendar-col-country" /><col className="calendar-col-transport" /><col className="calendar-col-status" />
          <col span={dates.length} className="calendar-col-date" />
        </colgroup>
        <thead>
          <tr>
            <th className="calendar-fixed calendar-left-title" rowSpan="2">Title</th>
            <th className="calendar-fixed calendar-left-product" rowSpan="2">Product</th>
            <th className="calendar-fixed calendar-left-quantity" rowSpan="2">Quantity</th>
            <th className="calendar-fixed calendar-left-country" rowSpan="2">Country</th>
            <th className="calendar-fixed calendar-left-transport" rowSpan="2">Transport</th>
            <th className="calendar-fixed calendar-left-status" rowSpan="2">Status</th>
            <th className="calendar-dates-heading" colSpan={dates.length}>Dates</th>
          </tr>
          <tr>{dates.map((date) => <th className="calendar-date-heading" key={date}>{displayCalendarDate(date)}</th>)}</tr>
        </thead>
        <tbody>
          {supplies.map((supply) => <tr key={supply._id}>
            <td className={`calendar-fixed calendar-left-title ${canEdit ? 'calendar-clickable' : ''}`} title={supply.title} onClick={canEdit ? () => onEditSupply(supply) : undefined}>{supply.title}</td>
            <td className={`calendar-fixed calendar-left-product ${canEdit ? 'calendar-clickable' : ''}`} title={supply.product} onClick={canEdit ? () => onEditSupply(supply) : undefined}>{supply.product}</td>
            <td className={`calendar-fixed calendar-left-quantity ${canEdit ? 'calendar-clickable' : ''}`} title={String(supply.quantity)} onClick={canEdit ? () => onEditSupply(supply) : undefined}>{supply.quantity}</td>
            <td className={`calendar-fixed calendar-left-country ${canEdit ? 'calendar-clickable' : ''}`} title={supply.country} onClick={canEdit ? () => onEditSupply(supply) : undefined}>{supply.country || '—'}</td>
            <td className={`calendar-fixed calendar-left-transport ${canEdit ? 'calendar-clickable' : ''}`} title={supply.transport} onClick={canEdit ? () => onEditSupply(supply) : undefined}>{supply.transport || '—'}</td>
            <td className={`calendar-fixed calendar-left-status ${canEdit ? 'calendar-clickable' : ''}`} onClick={canEdit ? () => onEditSupply(supply) : undefined}><span className={`calendar-supply-status calendar-supply-${(supply.status || 'draft').replace(/\s+/g, '-')}`}>{supplyStatusNames[supply.status] || supply.status}</span></td>
            {dates.map((date) => {
              const steps = (supply.steps || []).filter((step) => calendarDateKey(step.date) === date);
              return <td className="calendar-date-cell" key={`${supply._id}-${date}`}>
                {steps.length > 0 && <div className="calendar-step-group" style={{ '--event-count': steps.length }}>
                  {steps.map((step, index) => <article className={`calendar-step calendar-step-${step.status} ${canEdit ? 'calendar-step-clickable' : ''}`} key={step._id || `${date}-${index}`} onClick={canEdit ? () => onEditStep(supply, step) : undefined}>
                    <b>{step.title}</b><span>{stepStatusNames[step.status] || step.status}</span>{step.comment && <small>{step.comment}</small>}
                  </article>)}
                </div>}
              </td>;
            })}
          </tr>)}
        </tbody>
      </table>
      {!supplies.length && <div className="empty-state">Поставок поки немає.</div>}
    </div>}
  </section>;
}

function Shell({ children }) {
  const { user, logout } = useAuth();
  return <div className="app-shell">
    <header className="topbar">
      <Link className="brand" to={user ? '/dashboard' : '/login'}><span className="brand-mark">S</span> Supply Calendar</Link>
      <nav>{user ? <><Link to="/account/password">Змінити пароль</Link><span className="role-pill">{roleNames[user.role] || user.role}</span><button className="button button-quiet" onClick={logout}>Вийти</button></> : <><Link to="/login">Увійти</Link><Link className="button button-small" to="/register">Створити акаунт</Link></>}</nav>
    </header>
    <main className="main-content">{children}</main>
    <footer>Supply Calendar <span>Плануйте постачання разом</span></footer>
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
  return <section className="auth-layout"><div className="auth-intro"><span className="eyebrow">SUPPLY CALENDAR</span><h1>Постачання під контролем.</h1><p>Єдиний простір для планування поставок, етапів і команди.</p><div className="auth-decoration"><span>01</span><span>Плануйте</span><i /><span>02</span><span>Відстежуйте</span><i /><span>03</span><span>Виконуйте</span></div></div><div className="auth-card"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2><p className="muted">{description}</p>{children}{footer && <div className="auth-footer">{footer}</div>}</div></section>;
}

function FormMessage({ error, success }) {
  if (!error && !success) return null;
  return <div className={`notice ${error ? 'notice-error' : 'notice-success'}`} role="status">{error || (typeof success === 'string' ? success : success?.message)}</div>;
}

function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '', confirm: '' });
  const [message, setMessage] = useState({});
  const [busy, setBusy] = useState(false);
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  async function submit(event) {
    event.preventDefault(); setMessage({});
    if (form.password !== form.confirm) return setMessage({ error: 'Паролі не збігаються.' });
    setBusy(true);
    try {
      const result = await apiRequest('/api/auth/register', { method: 'POST', body: JSON.stringify({ email: form.email, password: form.password }) });
      navigate('/login', { state: { success: result.message } });
    } catch (error) { setMessage({ error: error.message }); }
    finally { setBusy(false); }
  }

  return <AuthCard eyebrow="РЕЄСТРАЦІЯ" title="Створіть акаунт" description="Після реєстрації адміністратор призначить вам роль і доступ до системи." footer={<>Вже маєте акаунт? <Link to="/login">Увійти</Link></>}>
    <form className="form-stack" onSubmit={submit}>
      <FormMessage {...message} />
      <label>Email<input type="email" name="email" autoComplete="email" required value={form.email} onChange={update} placeholder="name@company.com" /></label>
      <label>Пароль<input type="password" name="password" autoComplete="new-password" minLength="8" required value={form.password} onChange={update} placeholder="Щонайменше 8 символів" /></label>
      <label>Повторіть пароль<input type="password" name="confirm" autoComplete="new-password" minLength="8" required value={form.confirm} onChange={update} placeholder="Введіть пароль ще раз" /></label>
      <button className="button button-primary button-wide" disabled={busy}>{busy ? 'Створюємо акаунт…' : 'Створити акаунт'}</button>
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

  return <AuthCard eyebrow="З РАДІСТЮ ЗНОВУ" title="Увійдіть до акаунта" description="Введіть дані, щоб перейти до панелі." footer={<>Ще не зареєстровані? <Link to="/register">Створити акаунт</Link></>}>
    <form className="form-stack" onSubmit={submit}>
      <FormMessage error={message.error} success={location.state?.success} />
      <label>Email<input type="email" name="email" autoComplete="email" required value={form.email} onChange={update} placeholder="name@company.com" /></label>
      <label>Пароль<input type="password" name="password" autoComplete="current-password" required value={form.password} onChange={update} placeholder="Ваш пароль" /></label>
      <button className="button button-primary button-wide" disabled={busy}>{busy ? 'Входимо…' : 'Увійти'}</button>
    </form>
  </AuthCard>;
}

function AccessPendingPage() {
  const { logout } = useAuth();
  return <AuthCard eyebrow="ОЧІКУЄ ДОСТУПУ" title="Акаунт створено" description="Адміністратор має призначити вам роль. Після цього вийдіть і ввійдіть знову, щоб отримати доступ.">
    <button className="button button-primary button-wide" onClick={logout}>Вийти</button>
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
      return setMessage({ error: 'Нові паролі не збігаються.' });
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

  return <AuthCard eyebrow="БЕЗПЕКА АКАУНТА" title="Змінити пароль" description="Підтвердьте поточний пароль і задайте новий.">
    <form className="form-stack" onSubmit={submit}>
      <FormMessage {...message} />
      <label>Поточний пароль<input type="password" name="currentPassword" autoComplete="current-password" required value={form.currentPassword} onChange={update} /></label>
      <label>Новий пароль<input type="password" name="newPassword" autoComplete="new-password" minLength="8" required value={form.newPassword} onChange={update} /></label>
      <label>Повторіть новий пароль<input type="password" name="confirmPassword" autoComplete="new-password" minLength="8" required value={form.confirmPassword} onChange={update} /></label>
      <button className="button button-primary button-wide" disabled={busy}>{busy ? 'Зберігаємо…' : 'Змінити пароль'}</button>
    </form>
  </AuthCard>;
}

function DashboardPage() {
  const { token, user } = useAuth();
  const [supplies, setSupplies] = useState([]);
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [supplyForm, setSupplyForm] = useState(emptySupplyForm);
  const [stepForm, setStepForm] = useState(emptyStepForm);
  const [editing, setEditing] = useState(null);
  const [editingStep, setEditingStep] = useState(null);
  const [tab, setTab] = useState('calendar');
  const stepEditorRef = useRef(null);
  const [calendarStartDate, setCalendarStartDate] = useState(() => formatDateInput(new Date()));
  const [calendarEndDate, setCalendarEndDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 6);
    return formatDateInput(date);
  });
  const [notice, setNotice] = useState({});
  const [loading, setLoading] = useState(true);
  const canEdit = ['admin', 'manager'].includes(user.role);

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
      if (user.role === 'admin' && tab === 'users') setUsers(await apiRequest('/api/admin/users', {}, token));
    } catch (error) { setNotice({ error: error.message }); }
    finally { setLoading(false); }
  }
  useEffect(() => { loadData(); }, [token, tab]);

  async function action(run, success) {
    setNotice({});
    try { await run(); await loadData(); setNotice({ success }); }
    catch (error) { setNotice({ error: error.message }); }
  }

  function saveSupply(event) {
    event.preventDefault();
    const isEditing = Boolean(editing);
    const url = isEditing ? `/api/supply/${editing}` : '/api/supply';
    action(() => apiRequest(url, { method: isEditing ? 'PATCH' : 'POST', body: JSON.stringify(supplyForm) }, token)
      .then(() => { setSupplyForm(emptySupplyForm()); setEditing(null); }), isEditing ? 'Зміни збережено.' : 'Поставку додано.');
  }
  function addStep(event, id) {
    event.preventDefault();
    const isEditing = Boolean(editingStep);
    const url = isEditing ? `/api/supply/${id}/steps/${editingStep}` : `/api/supply/${id}`;
    const body = isEditing ? stepForm : { step: stepForm };
    action(() => apiRequest(url, { method: isEditing ? 'PATCH' : 'POST', body: JSON.stringify(body) }, token)
      .then(() => { setStepForm(emptyStepForm()); setEditingStep(null); }), isEditing ? 'Етап оновлено.' : 'Етап додано.');
  }
  function deleteStep(supplyId, step) {
    if (!window.confirm(`Видалити етап «${step.title}»? Цю дію не можна скасувати.`)) return;
    action(() => apiRequest(`/api/supply/${supplyId}/steps/${step._id}`, { method: 'DELETE' }, token)
      .then(() => {
        if (editingStep === step._id) {
          setEditingStep(null);
          setStepForm(emptyStepForm());
        }
      }), 'Етап видалено.');
  }
  function startEditingStep(step) {
    setEditingStep(step._id);
    setStepForm({
      date: new Date(step.date).toISOString().slice(0, 10),
      title: step.title || '',
      comment: step.comment || '',
      status: step.status || 'planned',
      duration: step.duration || 0
    });
  }
  function startEditingSupply(supply) {
    setEditing(supply._id);
    setSupplyForm({
      title: supply.title || '',
      product: supply.product || '',
      country: supply.country || '',
      transport: supply.transport || '',
      status: supply.status || 'draft',
      quantity: supply.quantity || 0
    });
  }
  function editSupplyFromCalendar(supply) {
    setSelected(supply);
    startEditingSupply(supply);
    setTab('supplies');
  }
  function editStepFromCalendar(supply, step) {
    setSelected(supply);
    startEditingStep(step);
    setTab('supplies');
  }
  function deleteSupply(id) {
    if (!window.confirm('Видалити цю поставку?')) return;
    action(() => apiRequest(`/api/supply/${id}`, { method: 'DELETE' }, token).then(() => setSelected(null)), 'Поставку видалено.');
  }
  function changeRole(id, role) {
    action(() => apiRequest(`/api/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }, token), 'Роль користувача змінено.');
  }
  function deleteUser(member) {
    if (!window.confirm(`Видалити акаунт ${member.email}? Цю дію не можна скасувати.`)) return;
    action(() => apiRequest(`/api/admin/users/${member._id}`, { method: 'DELETE' }, token), 'Акаунт видалено.');
  }

  return <section className="dashboard">
    <div className="dashboard-heading"><div><span className="eyebrow">РОБОЧИЙ ПРОСТІР</span><h1>Панель постачання</h1><p>Керуйте поставками та відстежуйте кожен етап.</p></div><div className="user-chip"><span className="avatar">{user.role === 'admin' ? 'A' : user.role === 'manager' ? 'M' : 'V'}</span><span><b>{roleNames[user.role] || user.role}</b><small>{user.id}</small></span></div></div>
     <div className="tabs"><button className={tab === 'calendar' ? 'active' : ''} onClick={() => setTab('calendar')}>Календар</button><button className={tab === 'supplies' ? 'active' : ''} onClick={() => setTab('supplies')}>Поставки</button>{user.role === 'admin' && <button className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>Керування користувачами</button>}</div>
    <FormMessage {...notice} />
    {tab === 'calendar' ? <CalendarView supplies={supplies} loading={loading} startDate={calendarStartDate} setStartDate={setCalendarStartDate} endDate={calendarEndDate} setEndDate={setCalendarEndDate} canEdit={canEdit} onEditSupply={editSupplyFromCalendar} onEditStep={editStepFromCalendar} /> : tab === 'users' && user.role === 'admin' ? <section className="panel"><div className="panel-heading"><div><h2>Команда</h2><p>Перегляд учасників і керування ролями.</p></div><span className="count-badge">{users.length} учасників</span></div><div className="table-wrap"><table><thead><tr><th>EMAIL</th><th>РОЛЬ</th><th>ДІЇ</th></tr></thead><tbody>{users.map((member) => <tr key={member._id}><td className="email-cell">{member.email}{member._id === user.id && <span className="you-tag">Ви</span>}</td><td><select value={member.role} disabled={member._id === user.id} onChange={(event) => changeRole(member._id, event.target.value)} aria-label={`Роль для ${member.email}`}><option value="none">Без доступу</option><option value="viewer">Перегляд</option><option value="manager">Менеджер</option><option value="admin">Адмін</option></select></td><td><button className="text-button danger-text" disabled={member._id === user.id} onClick={() => deleteUser(member)}>Видалити</button></td></tr>)}</tbody></table>{!users.length && <div className="empty-state">Користувачів поки немає.</div>}</div></section> : <>
      {canEdit && <form className="create-panel supply-form-panel" onSubmit={saveSupply}>
        <div className="panel-heading"><div><span className="eyebrow">{editing ? 'РЕДАГУВАННЯ' : 'НОВА ПОСТАВКА'}</span><h2>{editing ? 'Змінити запис' : 'Додати запис'}</h2></div></div>
        <div className="supply-fields">
          <label>Назва<input required value={supplyForm.title} onChange={(event) => setSupplyForm({ ...supplyForm, title: event.target.value })} /></label>
          <label>Продукт<input required value={supplyForm.product} onChange={(event) => setSupplyForm({ ...supplyForm, product: event.target.value })} /></label>
          <label>Країна<input value={supplyForm.country} onChange={(event) => setSupplyForm({ ...supplyForm, country: event.target.value })} /></label>
          <label>Транспорт<input value={supplyForm.transport} onChange={(event) => setSupplyForm({ ...supplyForm, transport: event.target.value })} /></label>
          <label>Статус<select value={supplyForm.status} onChange={(event) => setSupplyForm({ ...supplyForm, status: event.target.value })}><option value="draft">Чернетка</option><option value="in progress">У процесі</option><option value="closed">Закрито</option></select></label>
          <label>Кількість<input type="number" min="0" step="1" required value={supplyForm.quantity} onChange={(event) => setSupplyForm({ ...supplyForm, quantity: event.target.value === '' ? '' : Number(event.target.value) })} /></label>
        </div>
        <div className="form-actions"><button className="button button-primary">{editing ? 'Зберегти зміни' : '+ Додати поставку'}</button>{editing && <button type="button" className="button button-quiet" onClick={() => { setEditing(null); setSupplyForm(emptySupplyForm()); }}>Скасувати</button>}</div>
      </form>}
      <section className="panel"><div className="panel-heading"><div><h2>Поставки</h2><p>Список поточних записів календаря.</p></div><span className="count-badge">{supplies.length} записів</span></div>
        {loading ? <div className="empty-state">Завантажуємо дані…</div> : <div className="table-wrap"><table><thead><tr><th>НАЗВА</th><th>ПРОДУКТ</th><th>КРАЇНА</th><th>ТРАНСПОРТ</th><th>КІЛЬКІСТЬ</th><th>СТАТУС</th><th>ЕТАПИ</th><th>ДІЇ</th></tr></thead><tbody>{supplies.map((supply) => <tr key={supply._id} className={selected?._id === supply._id ? 'selected-row' : ''}>
          <td><b>{supply.title}</b></td><td>{supply.product}</td><td>{supply.country || '—'}</td><td>{supply.transport || '—'}</td><td>{supply.quantity}</td>
          <td><span className="status status-neutral">{supplyStatusNames[supply.status] || supply.status}</span></td><td>{supply.steps?.length || 0}</td>
          <td><div className="row-actions"><button className="text-button" onClick={() => setSelected(selected?._id === supply._id ? null : supply)}>{selected?._id === supply._id ? 'Сховати' : 'Переглянути'}</button>{canEdit && <button className="text-button" onClick={() => startEditingSupply(supply)}>Редагувати</button>}{canEdit && <button className="text-button danger-text" onClick={() => deleteSupply(supply._id)}>Видалити</button>}</div></td>
        </tr>)}</tbody></table>{!supplies.length && <div className="empty-state">Поки що немає поставок. Додайте перший запис вище.</div>}</div>}
      </section>
      {selected && <section className="panel detail-panel"><div className="panel-heading"><div><span className="eyebrow">ДЕТАЛІ ПОСТАВКИ</span><h2>{selected.title}</h2><p>{selected.product}</p></div></div>
        {canEdit && <form className="step-editor" ref={stepEditorRef} onSubmit={(event) => addStep(event, selected._id)}>
          <label>Назва етапу<input required value={stepForm.title} onChange={(event) => setStepForm({ ...stepForm, title: event.target.value })} /></label>
          <label>Дата<input type="date" required value={stepForm.date} onChange={(event) => setStepForm({ ...stepForm, date: event.target.value })} /></label>
          <label>Коментар<input value={stepForm.comment} onChange={(event) => setStepForm({ ...stepForm, comment: event.target.value })} /></label>
          <label>Статус<select value={stepForm.status} onChange={(event) => setStepForm({ ...stepForm, status: event.target.value })}><option value="planned">Заплановано</option><option value="confirmed">Підтверджено</option><option value="finished">Завершено</option></select></label>
          <label>Тривалість<input type="number" min="0" step="1" required value={stepForm.duration} onChange={(event) => setStepForm({ ...stepForm, duration: event.target.value === '' ? '' : Number(event.target.value) })} /></label>
          <div className="form-actions step-actions"><button className="button button-primary">{editingStep ? 'Зберегти етап' : 'Додати етап'}</button>{editingStep && <button type="button" className="button button-quiet" onClick={() => { setEditingStep(null); setStepForm(emptyStepForm()); }}>Скасувати</button>}</div>
        </form>}
        <div className="steps-list">{selected.steps?.map((step, index) => <article className="step-card" key={step._id || `${step.date}-${index}`}><span className="step-dot" /><div className="step-card-main"><b>{step.title}</b><span>{step.comment || 'Без коментаря'}</span></div><div className="step-card-meta"><span className="status status-neutral">{stepStatusNames[step.status] || step.status}</span><time>{new Date(step.date).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })}</time><small>Тривалість: {step.duration}</small></div>{canEdit && step._id && <div className="step-actions-row"><button className="text-button" onClick={() => startEditingStep(step)}>Редагувати</button><button className="text-button danger-text" onClick={() => deleteStep(selected._id, step)}>Видалити</button></div>}</article>)}</div>
        {!selected.steps?.length && <p className="muted detail-empty">Етапи ще не заплановані.</p>}
      </section>}
    </>}
  </section>;
}

function NotFoundPage() { return <div className="not-found"><span className="eyebrow">404</span><h1>Сторінку не знайдено</h1><Link to="/dashboard">Повернутися до панелі</Link></div>; }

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

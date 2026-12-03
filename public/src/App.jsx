import React, { useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { apiRequest, AuthProvider, useAuth } from './AuthContext.jsx';

const roleNames = { admin: 'Адмін', manager: 'Менеджер', viewer: 'Перегляд' };

function Shell({ children }) {
  const { user, logout } = useAuth();
  return <div className="app-shell">
    <header className="topbar">
      <Link className="brand" to={user ? '/dashboard' : '/login'}><span className="brand-mark">S</span> Supply Calendar</Link>
      <nav>{user ? <><span className="role-pill">{roleNames[user.role] || user.role}</span><button className="button button-quiet" onClick={logout}>Вийти</button></> : <><Link to="/login">Увійти</Link><Link className="button button-small" to="/register">Створити акаунт</Link></>}</nav>
    </header>
    <main className="main-content">{children}</main>
    <footer>Supply Calendar <span>Плануйте постачання разом</span></footer>
  </div>;
}

function ProtectedRoute({ allowedRoles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

function AuthCard({ eyebrow, title, description, children, footer }) {
  return <section className="auth-layout"><div className="auth-intro"><span className="eyebrow">SUPPLY CALENDAR</span><h1>Постачання під контролем.</h1><p>Єдиний простір для планування поставок, етапів і команди.</p><div className="auth-decoration"><span>01</span><span>Плануйте</span><i /><span>02</span><span>Відстежуйте</span><i /><span>03</span><span>Виконуйте</span></div></div><div className="auth-card"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2><p className="muted">{description}</p>{children}{footer && <div className="auth-footer">{footer}</div>}</div></section>;
}

function FormMessage({ error, success }) {
  if (!error && !success) return null;
  return <div className={`notice ${error ? 'notice-error' : 'notice-success'}`} role="status">{error || (typeof success === 'string' ? success : success?.message)}{success?.emailPreviewUrl && <> <a href={success.emailPreviewUrl} target="_blank" rel="noreferrer">Відкрити тестовий лист</a></>}</div>;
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
      navigate('/login', { state: { success: { message: result.message, emailPreviewUrl: result.emailPreviewUrl } } });
    } catch (error) { setMessage({ error: error.message }); }
    finally { setBusy(false); }
  }

  return <AuthCard eyebrow="РЕЄСТРАЦІЯ" title="Створіть акаунт" description="Підтвердьте пошту, щоб почати працювати." footer={<>Вже маєте акаунт? <Link to="/login">Увійти</Link></>}>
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

function VerifyEmailPage() {
  const { token } = useParams();
  const [state, setState] = useState({ busy: true });
  useEffect(() => {
    let active = true;
    apiRequest(`/api/auth/verify/${encodeURIComponent(token)}`)
      .then((result) => active && setState({ success: result.message }))
      .catch((error) => active && setState({ error: error.message }))
      .finally(() => active && setState((current) => ({ ...current, busy: false })));
    return () => { active = false; };
  }, [token]);

  return <AuthCard eyebrow="ПІДТВЕРДЖЕННЯ ПОШТИ" title={state.busy ? 'Перевіряємо адресу…' : state.error ? 'Посилання недійсне' : 'Пошта підтверджена'} description={state.busy ? 'Зачекайте, це займе лише мить.' : state.error || state.success}>
    {!state.busy && <Link className="button button-primary button-wide" to="/login">Перейти до входу</Link>}
  </AuthCard>;
}

function DashboardPage() {
  const { token, user } = useAuth();
  const [supplies, setSupplies] = useState([]);
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [title, setTitle] = useState('');
  const [step, setStep] = useState('');
  const [editing, setEditing] = useState(null);
  const [tab, setTab] = useState('supplies');
  const [notice, setNotice] = useState({});
  const [loading, setLoading] = useState(true);
  const canEdit = ['admin', 'manager'].includes(user.role);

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

  function addSupply(event) {
    event.preventDefault();
    action(() => apiRequest('/api/supply', { method: 'POST', body: JSON.stringify({ title }) }, token).then(() => setTitle('')), 'Поставку додано.');
  }
  function saveTitle(event, id) {
    event.preventDefault();
    action(() => apiRequest(`/api/supply/${id}`, { method: 'PATCH', body: JSON.stringify({ title: editing.title }) }, token).then(() => setEditing(null)), 'Зміни збережено.');
  }
  function addStep(event, id) {
    event.preventDefault();
    action(() => apiRequest(`/api/supply/${id}`, { method: 'POST', body: JSON.stringify({ step }) }, token).then(() => setStep('')), 'Етап додано.');
  }
  function deleteSupply(id) {
    if (!window.confirm('Видалити цю поставку?')) return;
    action(() => apiRequest(`/api/supply/${id}`, { method: 'DELETE' }, token).then(() => setSelected(null)), 'Поставку видалено.');
  }
  function changeRole(id, role) {
    action(() => apiRequest(`/api/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }, token), 'Роль користувача змінено.');
  }

  return <section className="dashboard">
    <div className="dashboard-heading"><div><span className="eyebrow">РОБОЧИЙ ПРОСТІР</span><h1>Панель постачання</h1><p>Керуйте поставками та відстежуйте кожен етап.</p></div><div className="user-chip"><span className="avatar">{user.role === 'admin' ? 'A' : user.role === 'manager' ? 'M' : 'V'}</span><span><b>{roleNames[user.role] || user.role}</b><small>{user.id}</small></span></div></div>
    {user.role === 'admin' && <div className="tabs"><button className={tab === 'supplies' ? 'active' : ''} onClick={() => setTab('supplies')}>Поставки</button><button className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>Керування користувачами</button></div>}
    <FormMessage {...notice} />
    {tab === 'users' && user.role === 'admin' ? <section className="panel"><div className="panel-heading"><div><h2>Команда</h2><p>Перегляд учасників і керування ролями.</p></div><span className="count-badge">{users.length} учасників</span></div><div className="table-wrap"><table><thead><tr><th>EMAIL</th><th>СТАТУС</th><th>РОЛЬ</th></tr></thead><tbody>{users.map((member) => <tr key={member._id}><td className="email-cell">{member.email}{member._id === user.id && <span className="you-tag">Ви</span>}</td><td><span className={`status ${member.isVerified ? 'status-ok' : 'status-wait'}`}>{member.isVerified ? 'Підтверджено' : 'Очікує'}</span></td><td><select value={member.role} disabled={member._id === user.id} onChange={(event) => changeRole(member._id, event.target.value)} aria-label={`Роль для ${member.email}`}><option value="viewer">Перегляд</option><option value="manager">Менеджер</option><option value="admin">Адмін</option></select></td></tr>)}</tbody></table>{!users.length && <div className="empty-state">Користувачів поки немає.</div>}</div></section> : <>
      {canEdit && <form className="create-panel" onSubmit={addSupply}><div><span className="eyebrow">НОВА ПОСТАВКА</span><h2>Додати запис</h2></div><div className="inline-form"><input aria-label="Назва поставки" required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Наприклад, Пакування для виробництва" /><button className="button button-primary">+ Додати поставку</button></div></form>}
      <section className="panel"><div className="panel-heading"><div><h2>Поставки</h2><p>Список поточних записів календаря.</p></div><span className="count-badge">{supplies.length} записів</span></div>
        {loading ? <div className="empty-state">Завантажуємо дані…</div> : <div className="table-wrap"><table><thead><tr><th>НАЗВА</th><th>СТАТУС</th><th>ЕТАПИ</th><th>ДІЇ</th></tr></thead><tbody>{supplies.map((supply) => <tr key={supply._id} className={selected?._id === supply._id ? 'selected-row' : ''}>
          <td>{editing?._id === supply._id ? <form className="edit-title" onSubmit={(event) => saveTitle(event, supply._id)}><input autoFocus required value={editing.title} onChange={(event) => setEditing({ ...editing, title: event.target.value })} /><button className="text-button">Зберегти</button><button type="button" className="text-button muted-text" onClick={() => setEditing(null)}>Скасувати</button></form> : <b>{supply.title}</b>}</td>
          <td><span className="status status-neutral">{supply.status || 'У процесі'}</span></td><td>{supply.steps?.length || 0}</td>
          <td><div className="row-actions"><button className="text-button" onClick={() => setSelected(selected?._id === supply._id ? null : supply)}>{selected?._id === supply._id ? 'Сховати' : 'Переглянути'}</button>{canEdit && <button className="text-button" onClick={() => { setSelected(supply); setEditing({ _id: supply._id, title: supply.title }); }}>Редагувати</button>}{canEdit && <button className="text-button danger-text" onClick={() => deleteSupply(supply._id)}>Видалити</button>}</div></td>
        </tr>)}</tbody></table>{!supplies.length && <div className="empty-state">Поки що немає поставок. Додайте перший запис вище.</div>}</div>}
      </section>
      {selected && <section className="panel detail-panel"><div className="panel-heading"><div><span className="eyebrow">КАЛЕНДАР ЕТАПІВ</span><h2>{selected.title}</h2></div></div>{canEdit && <form className="inline-form step-form" onSubmit={(event) => addStep(event, selected._id)}><label>Додати дату етапу<input type="date" required value={step} onChange={(event) => setStep(event.target.value)} /></label><button className="button button-primary">Додати етап</button></form>}<ol className="steps-list">{selected.steps?.map((date, index) => <li key={`${date}-${index}`}><span className="step-dot" /><span>Етап {index + 1}</span><time>{new Date(date).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })}</time></li>)}</ol>{!selected.steps?.length && <p className="muted">Етапи ще не заплановані.</p>}</section>}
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
    <Route path="/verify-email/:token" element={<VerifyEmailPage />} />
    <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
    <Route path="*" element={<NotFoundPage />} />
  </Routes></Shell></BrowserRouter>;
}

export default function App() { return <AuthProvider><AppRoutes /></AuthProvider>; }

import { useEffect, useMemo, useState } from 'react';
import { employeesApi } from './api.js';

const emptyEmployee = { name: '', email: '', department: '', designation: '', salary: '' };
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

function EmployeeForm({ employee, onSave, onCancel, saving }) {
  const [values, setValues] = useState(employee || emptyEmployee);
  const [formError, setFormError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setFormError('');
    try {
      await onSave({ ...values, salary: Number(values.salary) });
    } catch (error) {
      setFormError(error.message);
    }
  }

  function change(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <form className="employee-form" onSubmit={submit}>
      <label>Full name<input name="name" value={values.name} onChange={change} maxLength="120" required /></label>
      <label>Email address<input name="email" type="email" value={values.email} onChange={change} maxLength="254" required /></label>
      <div className="form-row">
        <label>Department<input name="department" value={values.department} onChange={change} maxLength="100" required /></label>
        <label>Designation<input name="designation" value={values.designation} onChange={change} maxLength="100" required /></label>
      </div>
      <label>Annual salary (USD)<input name="salary" type="number" min="0" step="0.01" value={values.salary} onChange={change} required /></label>
      {formError && <p className="error-text" role="alert">{formError}</p>}
      <div className="form-actions">
        <button type="button" className="button button-muted" onClick={onCancel}>Cancel</button>
        <button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save employee'}</button>
      </div>
    </form>
  );
}

export default function App() {
  const [employees, setEmployees] = useState([]);
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState(null);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function refresh() {
    setError('');
    try {
      setEmployees(await employeesApi.list());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return employees;
    return employees.filter((person) =>
      [person.name, person.email, person.department, person.designation]
        .some((value) => value.toLowerCase().includes(normalized)),
    );
  }, [employees, query]);

  async function save(employee) {
    setBusy(true);
    try {
      if (dialog.mode === 'edit') await employeesApi.update(dialog.employee.id, employee);
      else await employeesApi.create(employee);
      setDialog(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(employee) {
    if (!window.confirm(`Delete ${employee.name}? This cannot be undone.`)) return;
    try {
      await employeesApi.remove(employee.id);
      if (selected?.id === employee.id) setSelected(null);
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  async function showDetails(employee) {
    try {
      setSelected(await employeesApi.get(employee.id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="PeopleDesk home"><span className="brand-mark">P</span><span>people<span className="brand-light">desk</span></span></a>
        <p className="nav-caption">WORKSPACE</p>
        <a className="nav-item active" href="#employees"><span>▦</span> Employees</a>
        <div className="sidebar-footer"><span className="avatar">HR</span><span><strong>HR Workspace</strong><small>Team administrator</small></span></div>
      </aside>

      <section className="content">
        <header className="topbar"><span>Workspace <span className="crumb">/</span> Employees</span><span className="topbar-status"><i /> People operations</span></header>
        <div className="page">
          <div className="page-heading">
            <div><p className="eyebrow">PEOPLE OPERATIONS</p><h1>Employee directory</h1><p className="subtitle">Manage your people, all in one place.</p></div>
            <button className="button button-primary add-button" onClick={() => setDialog({ mode: 'create' })}><span>＋</span> Add employee</button>
          </div>

          <section className="summary-card">
            <div className="summary-icon">♙</div>
            <div><span className="summary-label">Total employees</span><strong className="summary-value">{employees.length}</strong><span className="summary-note">Across all departments</span></div>
            <div className="summary-decoration" aria-hidden="true">↗</div>
          </section>

          <section className="directory-card" id="employees">
            <div className="directory-heading"><div><h2>All employees</h2><p>{employees.length} {employees.length === 1 ? 'person' : 'people'} in your directory</p></div>
              <label className="search-box"><span>⌕</span><input aria-label="Search employees" placeholder="Search employees..." value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            </div>
            {error && <div className="notice error-text" role="alert">{error} <button className="text-button" onClick={refresh}>Retry</button></div>}
            <div className="table-wrap">
              <table><thead><tr><th>EMPLOYEE</th><th>DEPARTMENT</th><th>DESIGNATION</th><th>SALARY</th><th aria-label="Actions" /></tr></thead>
                <tbody>
                  {loading && <tr><td colSpan="5" className="empty-state">Loading employees…</td></tr>}
                  {!loading && filtered.length === 0 && <tr><td colSpan="5" className="empty-state">{query ? 'No employees match your search.' : 'No employees yet. Add your first team member.'}</td></tr>}
                  {filtered.map((employee, index) => <tr key={employee.id}>
                    <td><button className="person-cell" onClick={() => showDetails(employee)}><span className={`person-avatar tone-${index % 5}`}>{employee.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{employee.name}</strong><small>{employee.email}</small></span></button></td>
                    <td><span className="department-pill">{employee.department}</span></td><td>{employee.designation}</td><td>{currency.format(Number(employee.salary))}</td>
                    <td><div className="row-actions"><button title="View details" onClick={() => showDetails(employee)}>View</button><button title="Edit employee" onClick={() => setDialog({ mode: 'edit', employee })}>Edit</button><button title="Delete employee" className="delete-action" onClick={() => remove(employee)}>Delete</button></div></td>
                  </tr>)}
                </tbody>
              </table>
            </div>
            <div className="table-footer">Showing {filtered.length} of {employees.length} employees</div>
          </section>
          <footer className="page-footer">PeopleDesk <span>·</span> Employee management</footer>
        </div>
      </section>

      {dialog && <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
        <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
          <div className="dialog-heading"><div><p className="eyebrow">{dialog.mode === 'edit' ? 'UPDATE RECORD' : 'NEW TEAM MEMBER'}</p><h2 id="dialog-title">{dialog.mode === 'edit' ? 'Edit employee' : 'Add employee'}</h2></div><button className="close-button" aria-label="Close dialog" onClick={() => setDialog(null)}>×</button></div>
          <EmployeeForm employee={dialog.employee} onSave={save} onCancel={() => setDialog(null)} saving={busy} />
        </section>
      </div>}

      {selected && <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
        <section className="dialog details-dialog" role="dialog" aria-modal="true" aria-labelledby="details-title">
          <div className="dialog-heading"><div><p className="eyebrow">EMPLOYEE PROFILE</p><h2 id="details-title">Employee details</h2></div><button className="close-button" aria-label="Close details" onClick={() => setSelected(null)}>×</button></div>
          <div className="profile-header"><span className="person-avatar tone-2">{selected.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><div><h3>{selected.name}</h3><p>{selected.designation}</p></div></div>
          <dl className="details-list"><div><dt>Email</dt><dd>{selected.email}</dd></div><div><dt>Department</dt><dd>{selected.department}</dd></div><div><dt>Annual salary</dt><dd>{currency.format(Number(selected.salary))}</dd></div><div><dt>Employee ID</dt><dd>#{selected.id}</dd></div></dl>
          <button className="button button-primary full-button" onClick={() => { setSelected(null); setDialog({ mode: 'edit', employee: selected }); }}>Edit employee</button>
        </section>
      </div>}
    </main>
  );
}

// Coordinator controls for classmate messaging in one section: the on/off switch,
// reported messages (dismiss, warn, turn off messaging) and students with messaging turned off.
// Coordinators never see classmate chats unless a student reports a message.
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { adminRequest } from '../adminApi';
import Icon from './Icons';
import './ClassmateSafety.css';

const when = v => (v ? new Date(v).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');

export default function ClassmateSafety({ section, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [view, setView] = useState('open');

  const load = useCallback(async () => {
    setError('');
    try { setData(await adminRequest(`/coordinator/sections/${encodeURIComponent(section.id)}/message-reports`)); }
    catch (e) { setError(e?.message || 'Could not load reports.'); }
  }, [section.id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const act = async (key, path, body) => {
    setBusy(key);
    try { await adminRequest(path, { method: 'POST', body: JSON.stringify(body) }); await load(); }
    catch (e) { setError(e?.message || 'Could not save.'); }
    finally { setBusy(''); }
  };
  const toggle = () => act('toggle', `/coordinator/sections/${encodeURIComponent(section.id)}/classmate-messaging`, { enabled: !data.enabled });
  const resolve = (report, action) => act(`${report.id}:${action}`, `/coordinator/message-reports/${encodeURIComponent(report.id)}`, { action });

  const reports = (data?.reports || []).filter(r => (view === 'open' ? r.status === 'open' : r.status !== 'open'));
  const openCount = (data?.reports || []).filter(r => r.status === 'open').length;

  return createPortal(<div className="cms-overlay" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <aside className="cms-drawer" role="dialog" aria-modal="true" aria-labelledby="cms-title">
      <header className="cms-head">
        <div><h2 id="cms-title">Classmate messaging</h2><p>{section.name}</p></div>
        <button type="button" className="cms-icon" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
      </header>
      {error && <p className="cms-error" role="status">{error}</p>}
      {!data ? <p className="cms-muted">Loading…</p> : <>
        <section className="cms-switch">
          <div><strong>Allow students to message classmates</strong><span>Only students in this section, one to one. You only see a chat if a student reports a message.</span></div>
          <button type="button" role="switch" aria-checked={data.enabled} className="cms-toggle" onClick={toggle} disabled={busy === 'toggle'}><i /></button>
        </section>

        <div className="cms-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={view === 'open'} onClick={() => setView('open')}>Reports {openCount > 0 && <b>{openCount}</b>}</button>
          <button type="button" role="tab" aria-selected={view === 'done'} onClick={() => setView('done')}>Resolved</button>
        </div>
        <div className="cms-list">
          {!reports.length && <p className="cms-muted">{view === 'open' ? 'No reported messages.' : 'Nothing resolved yet.'}</p>}
          {reports.map(r => <article key={r.id} className="cms-report">
            <p className="cms-meta"><strong>{r.reportedName}</strong> to {r.reporterName} · {when(r.messageCreatedAt)}</p>
            <blockquote>{r.body}</blockquote>
            {r.reason && <p className="cms-meta">Reason: {r.reason}</p>}
            {r.status === 'open' ? <div className="cms-acts">
              <button type="button" className="rq-btn" disabled={!!busy} onClick={() => resolve(r, 'dismiss')}>Dismiss</button>
              <button type="button" className="rq-btn" disabled={!!busy} onClick={() => resolve(r, 'warn')}>Warn {r.reportedName.split(' ')[0]}</button>
              <button type="button" className="rq-btn cms-danger" disabled={!!busy} onClick={() => resolve(r, 'disable')}>Turn off their messaging</button>
            </div> : <p className="cms-meta">{{ dismiss: 'Dismissed', warn: 'Warning sent', disable: 'Messaging turned off' }[r.resolution] || 'Resolved'} · {when(r.resolvedAt)}</p>}
          </article>)}
        </div>

        {data.disabledStudents.length > 0 && <section className="cms-off">
          <h3>Messaging turned off</h3>
          {data.disabledStudents.map(s => {
            const report = (data.reports || []).find(r => r.reportedId === s.id);
            return <div key={s.id} className="cms-off-row"><span>{s.name}</span>
              {report && <button type="button" className="rq-link" disabled={!!busy} onClick={() => resolve(report, 'enable')}>Turn back on</button>}</div>;
          })}
        </section>}
      </>}
    </aside>
  </div>, document.body);
}

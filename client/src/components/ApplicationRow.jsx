import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import { OPEN_STATUSES, STATUSES, formatDate, isDue } from '../utils/format';

export default function ApplicationRow({ application, onStatusChange, onDelete, busy }) {
  const { id, company, role, location, status, jobUrl, appliedDate, followUpDate } = application;
  const due = OPEN_STATUSES.includes(status) && isDue(followUpDate);

  return (
    <li className={`row${busy ? ' row--busy' : ''}`}>
      <div className="row__main">
        <div className="row__title">
          <Link to={`/applications/${id}/edit`} className="row__company">
            {company}
          </Link>
          <StatusBadge status={status} />
        </div>
        <div className="row__meta">
          <span>{role}</span>
          {location && <span>· {location}</span>}
          {appliedDate && <span>· Applied {formatDate(appliedDate)}</span>}
          {jobUrl && (
            <a href={jobUrl} target="_blank" rel="noopener noreferrer">
              · Posting ↗
            </a>
          )}
        </div>
        {followUpDate && OPEN_STATUSES.includes(status) && (
          <div className={`row__followup${due ? ' row__followup--due' : ''}`}>
            {due ? 'Follow up due' : 'Follow up'} {formatDate(followUpDate)}
          </div>
        )}
      </div>

      <div className="row__actions">
        <label className="visually-hidden" htmlFor={`status-${id}`}>
          Status for {company}
        </label>
        <select
          id={`status-${id}`}
          value={status}
          disabled={busy}
          onChange={(e) => onStatusChange(application, e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <Link to={`/applications/${id}/edit`} className="btn btn--small">
          Edit
        </Link>
        <button
          type="button"
          className="btn btn--small btn--danger"
          disabled={busy}
          onClick={() => onDelete(application)}
        >
          Delete
        </button>
      </div>
    </li>
  );
}

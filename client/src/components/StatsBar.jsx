import { STATUSES } from '../utils/format';

/** Count per status; clicking a card filters the list to that status. */
export default function StatsBar({ stats, activeStatus, onSelect }) {
  if (!stats) return null;
  return (
    <section className="stats" aria-label="Applications by status">
      <button
        type="button"
        className={`stat${!activeStatus ? ' stat--active' : ''}`}
        onClick={() => onSelect('')}
      >
        <span className="stat__count">{stats.total}</span>
        <span className="stat__label">All</span>
      </button>
      {STATUSES.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          className={`stat stat--${value}${activeStatus === value ? ' stat--active' : ''}`}
          onClick={() => onSelect(activeStatus === value ? '' : value)}
          aria-pressed={activeStatus === value}
        >
          <span className="stat__count">{stats.byStatus[value]}</span>
          <span className="stat__label">{label}</span>
        </button>
      ))}
    </section>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { applicationsApi } from '../api/applications';
import ApplicationRow from '../components/ApplicationRow';
import StatsBar from '../components/StatsBar';
import Spinner from '../components/Spinner';
import Alert from '../components/Alert';
import ConfirmDialog from '../components/ConfirmDialog';
import useDebounce from '../hooks/useDebounce';
import { statusLabel } from '../utils/format';

const PAGE_SIZE = 10;

export default function DashboardPage() {
  // Filters live in the URL so they survive a refresh and work with the back button.
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const sort = params.get('sort') || 'updated';
  const page = Number(params.get('page')) || 1;

  const [searchInput, setSearchInput] = useState(params.get('search') || '');
  const search = useDebounce(searchInput.trim(), 300);

  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  // The last response, tagged with the request it answers. We are "loading"
  // whenever the current filters differ from the ones that response was for,
  // so no extra loading state has to be kept in sync by hand.
  const requestKey = JSON.stringify([status, search, sort, page, reloadKey]);
  const [result, setResult] = useState({ key: null, data: null, stats: null, error: '' });
  const loading = result.key !== requestKey;
  const { data, stats } = result;

  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const error = actionError || result.error;

  const setParam = useCallback(
    (key, value) => {
      setParams(
        (prev) => {
          if ((prev.get(key) || '') === (value || '')) return prev; // nothing changed
          const next = new URLSearchParams(prev);
          if (value) next.set(key, value);
          else next.delete(key);
          if (key !== 'page') next.delete('page'); // a new filter starts at page 1
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Push the debounced search box into the URL. Depends only on `search`, so
  // clearing filters (which empties the URL first) cannot re-add a stale value.
  useEffect(() => {
    setParam('search', search);
  }, [search, setParam]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      applicationsApi.list({ status, search, sort, page, limit: PAGE_SIZE }, controller.signal),
      applicationsApi.stats(controller.signal),
    ])
      .then(([list, counts]) => setResult({ key: requestKey, data: list, stats: counts, error: '' }))
      .catch((err) => {
        if (err.name === 'AbortError') return;
        // Keep the previous list on screen and show the error above it.
        setResult((prev) => ({ ...prev, key: requestKey, error: err.message }));
      });
    // Cancel the request if filters change again before it finishes.
    return () => controller.abort();
  }, [status, search, sort, page, requestKey]);

  const handleStatusChange = async (application, newStatus) => {
    setBusyId(application.id);
    setActionError('');
    try {
      await applicationsApi.update(application.id, { status: newStatus });
      reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  // Deleting asks first: the row's Delete button only remembers which
  // application is pending, and the dialog's Delete button does the work.
  const [pendingDelete, setPendingDelete] = useState(null);

  const confirmDelete = async () => {
    const application = pendingDelete;
    setPendingDelete(null); // close the dialog; the row's busy state shows progress
    setBusyId(application.id);
    setActionError('');
    try {
      await applicationsApi.remove(application.id);
      // If we just removed the last item on this page, step back a page.
      if (data.items.length === 1 && page > 1) setParam('page', String(page - 1));
      else reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const hasFilters = Boolean(status || search);
  const items = data?.items ?? [];

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Your applications</h1>
          {stats?.followUpsDue > 0 && (
            <p className="due-banner">
              {stats.followUpsDue} follow-up{stats.followUpsDue > 1 ? 's' : ''} due today or overdue
            </p>
          )}
        </div>
        <Link to="/applications/new" className="btn btn--primary">
          + Add application
        </Link>
      </div>

      <StatsBar stats={stats} activeStatus={status} onSelect={(value) => setParam('status', value)} />

      <div className="toolbar">
        <input
          type="search"
          className="toolbar__search"
          placeholder="Search company, role or location"
          aria-label="Search applications"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <label className="toolbar__sort">
          Sort by
          <select value={sort} onChange={(e) => setParam('sort', e.target.value === 'updated' ? '' : e.target.value)}>
            <option value="updated">Recently updated</option>
            <option value="created">Recently added</option>
            <option value="company">Company (A–Z)</option>
            <option value="followUp">Follow-up date</option>
          </select>
        </label>
      </div>

      <Alert
        onRetry={() => {
          setActionError('');
          reload();
        }}
      >
        {error}
      </Alert>

      {loading && !data ? (
        <Spinner label="Loading applications" />
      ) : items.length === 0 ? (
        <div className="empty card">
          {hasFilters ? (
            <>
              <p>
                No applications match
                {status && <> status <strong>{statusLabel(status)}</strong></>}
                {search && <> “{search}”</>}.
              </p>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setSearchInput('');
                  setParams({}, { replace: true });
                }}
              >
                Clear filters
              </button>
            </>
          ) : (
            <>
              <p>No applications yet. Add the first job you are interested in.</p>
              <Link to="/applications/new" className="btn btn--primary">
                + Add application
              </Link>
            </>
          )}
        </div>
      ) : (
        <ul className={`list${loading ? ' list--loading' : ''}`} aria-busy={loading}>
          {items.map((application) => (
            <ApplicationRow
              key={application.id}
              application={application}
              busy={busyId === application.id}
              onStatusChange={handleStatusChange}
              onDelete={setPendingDelete}
            />
          ))}
        </ul>
      )}

      {data?.pagination.pages > 1 && (
        <nav className="pagination" aria-label="Pagination">
          <button type="button" className="btn btn--small" disabled={page <= 1} onClick={() => setParam('page', String(page - 1))}>
            ← Previous
          </button>
          <span>
            Page {data.pagination.page} of {data.pagination.pages}
          </span>
          <button
            type="button"
            className="btn btn--small"
            disabled={page >= data.pagination.pages}
            onClick={() => setParam('page', String(page + 1))}
          >
            Next →
          </button>
        </nav>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete application?"
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      >
        <p>
          Delete your application to <strong>{pendingDelete?.company}</strong>? This cannot be undone.
        </p>
      </ConfirmDialog>
    </>
  );
}

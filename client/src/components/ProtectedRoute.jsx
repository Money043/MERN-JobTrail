import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from './Spinner';
import Alert from './Alert';

/** Waits until we know who is signed in; shows a retry if the server was unreachable. */
function SessionGate({ children }) {
  const { isReady, sessionError, retrySession } = useAuth();
  if (sessionError) return <Alert onRetry={retrySession}>{sessionError}</Alert>;
  if (!isReady) return <Spinner label="Checking your session" />;
  return children;
}

/** Renders child routes only for signed-in users; others go to /login. */
export default function ProtectedRoute() {
  const { user } = useAuth();
  const location = useLocation();
  return (
    <SessionGate>
      {user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location }} />}
    </SessionGate>
  );
}

/**
 * The opposite: login/register pages bounce signed-in users away, back to the
 * page they originally asked for (saved by ProtectedRoute) or the dashboard.
 */
export function GuestRoute() {
  const { user } = useAuth();
  const location = useLocation();
  const target = location.state?.from?.pathname || '/';
  return <SessionGate>{user ? <Navigate to={target} replace /> : <Outlet />}</SessionGate>;
}

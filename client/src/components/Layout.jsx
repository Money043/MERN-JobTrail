import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="layout">
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand__mark" aria-hidden="true">◆</span> JobTrail
        </Link>
        {user && (
          <nav className="topbar__nav">
            <span className="topbar__user">Hi, {user.name.split(' ')[0]}</span>
            <button type="button" className="btn btn--ghost" onClick={logout}>
              Log out
            </button>
          </nav>
        )}
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}

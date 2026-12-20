import React from 'react';
import {
  Snowflake,
  Menu,
  X,
  LogIn,
  LogOut,
  UserCircle,
  UserPlus,
  Eye,
  Shield,
} from 'lucide-react';

export default function Header({ page, setPage, user, onLogout }) {
  const [open, setOpen] = React.useState(false);
  const links = [
    ['Home', 'home'],
    ['AI Assistant', 'assistant'],
    ['Travel Guide', 'travel'],
    ['Consumer Protection', 'consumer'],
    ['Dashboard', 'dashboard'],
  ];

  // Admin link is shown strictly to verified admin accounts.
  if (user?.role === 'admin') {
    links.push(['Admin', 'admin']);
  }

  const navigate = (key) => {
    setPage(key);
    setOpen(false);
  };

  return (
    <header className="header">
      <div className="nav-wrap">
        <button type="button" className="brand" onClick={() => navigate('home')}>
          <span className="brand-mark">
            <Snowflake size={21} />
          </span>
          <span>
            WinterWise<span className="brand-ai"> AI</span>
          </span>
        </button>

        <nav className={open ? 'nav-links show' : 'nav-links'} aria-label="Main navigation">
          {links.map(([label, key]) => (
            <button
              type="button"
              key={key}
              className={page === key ? 'nav-link active' : 'nav-link'}
              aria-current={page === key ? 'page' : undefined}
              onClick={() => navigate(key)}
            >
              {key === 'admin' && <Shield size={13} className="inline-icon" />}
              {label}
            </button>
          ))}

          {user ? (
            <button
              type="button"
              className="nav-auth"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
            >
              <LogOut size={16} /> Sign out
            </button>
          ) : (
            <div className="nav-auth-group">
              <button
                type="button"
                className={page === 'login' ? 'nav-auth active' : 'nav-auth'}
                onClick={() => navigate('login')}
              >
                <LogIn size={15} /> Login
              </button>
              <button
                type="button"
                className="nav-auth nav-register"
                onClick={() => navigate('register')}
              >
                <UserPlus size={15} /> Register
              </button>
            </div>
          )}
        </nav>

        <button
          type="button"
          className="mobile-menu"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>

      {user ? (
        <div className="signed-strip">
          <UserCircle size={14} />
          <span>Signed in as {user.name}</span>
          <span className={user.provider === 'cognito' ? 'cognito-pill' : 'demo-pill'}>
            {user.provider === 'cognito' ? 'AWS COGNITO' : 'LOCAL PREVIEW'}
          </span>
        </div>
      ) : (
        <div className="signed-strip guest-strip">
          <span className="guest-pill">
            <Eye size={12} /> GUEST MODE
          </span>
          <span>Browsing public guides & AI assistant.</span>
          <button type="button" className="strip-link" onClick={() => navigate('login')}>
            Sign in to save
          </button>
        </div>
      )}
    </header>
  );
}

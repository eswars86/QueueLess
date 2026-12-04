import { useAuth } from "../context/AuthContext.jsx";
import { useNavigate } from "react-router-dom";

function DashboardLayout({ user, roleLabel, children }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <div className="sidebar-brand">
          <span className="brand-mark" aria-hidden="true">Q</span>
          <span>QueueLess</span>
        </div>
        <div className="sidebar-section-label">Workspace</div>
        <nav className="sidebar-nav" aria-label="Dashboard navigation">
          <a className="sidebar-link active" href="#overview"><span aria-hidden="true">▦</span> Overview</a>
          <a className="sidebar-link" href="#queue"><span aria-hidden="true">◷</span> My queue</a>
          <a className="sidebar-link" href="#account"><span aria-hidden="true">○</span> Account</a>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <span className="avatar">{user.name?.trim().charAt(0).toUpperCase() || "Q"}</span>
            <span className="sidebar-user-copy">
              <strong>{user.name}</strong>
              <small>{roleLabel}</small>
            </span>
          </div>
        </div>
      </aside>
      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <span className="breadcrumb">Workspace <span aria-hidden="true">/</span> Overview</span>
            <h1>Dashboard</h1>
          </div>
          <div className="dashboard-topbar-actions">
            <span className="topbar-user">{user.email}</span>
            <button className="dashboard-signout" type="button" onClick={() => {
              signOut();
              navigate("/");
            }}>
              <span aria-hidden="true">↗</span> Log out
            </button>
          </div>
        </header>
        <main className="dashboard-content">{children}</main>
      </div>
    </div>
  );
}

export default DashboardLayout;

import DashboardLayout from "../components/DashboardLayout.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function AdminDashboard() {
  const { user } = useAuth();

  return (
    <DashboardLayout user={user} roleLabel="Administrator">
      <section className="welcome-panel admin-welcome" id="overview">
        <div>
          <span className="eyebrow">Administrator workspace</span>
          <h2>Welcome, {user.name.split(" ")[0]}.</h2>
          <p>Your QueueLess management overview is ready.</p>
        </div>
        <div className="welcome-illustration" aria-hidden="true">
          <span className="illustration-ring ring-one" />
          <span className="illustration-ring ring-two" />
          <span className="illustration-clock">⌘</span>
        </div>
      </section>

      <section className="stats-grid" aria-label="Administration overview">
        <article className="stat-card">
          <span className="stat-icon teal-icon" aria-hidden="true">◷</span>
          <span className="stat-label">Waiting now</span>
          <strong>0</strong>
          <small>Queue management coming soon</small>
        </article>
        <article className="stat-card">
          <span className="stat-icon blue-icon" aria-hidden="true">✓</span>
          <span className="stat-label">Served today</span>
          <strong>0</strong>
          <small>No queue activity yet</small>
        </article>
        <article className="stat-card">
          <span className="stat-icon violet-icon" aria-hidden="true">⌖</span>
          <span className="stat-label">Service locations</span>
          <strong>—</strong>
          <small>Location tools coming soon</small>
        </article>
      </section>

      <section className="content-card queue-card" id="queue">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Queue operations</span>
            <h2>Queue management</h2>
          </div>
          <span className="feature-badge">Coming soon</span>
        </div>
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">⌘</span>
          <h3>Your operations hub is on its way.</h3>
          <p>Queue creation, customer calling, and live management are intentionally outside today&apos;s scope.</p>
        </div>
      </section>

      <section className="content-card account-card" id="account">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Administrator profile</span>
            <h2>Account information</h2>
          </div>
        </div>
        <dl className="account-details">
          <div><dt>Full name</dt><dd>{user.name}</dd></div>
          <div><dt>Email address</dt><dd>{user.email}</dd></div>
          <div><dt>Account type</dt><dd>Administrator</dd></div>
        </dl>
      </section>
    </DashboardLayout>
  );
}

export default AdminDashboard;

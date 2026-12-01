import DashboardLayout from "../components/DashboardLayout.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function UserDashboard() {
  const { user } = useAuth();

  return (
    <DashboardLayout user={user} roleLabel="QueueLess member">
      <section className="welcome-panel" id="overview">
        <div>
          <span className="eyebrow">Your personal overview</span>
          <h2>Welcome back, {user.name.split(" ")[0]}.</h2>
          <p>Your QueueLess space is ready when you are.</p>
        </div>
        <div className="welcome-illustration" aria-hidden="true">
          <span className="illustration-ring ring-one" />
          <span className="illustration-ring ring-two" />
          <span className="illustration-clock">◷</span>
        </div>
      </section>

      <section className="stats-grid" aria-label="Queue overview">
        <article className="stat-card">
          <span className="stat-icon teal-icon" aria-hidden="true">◷</span>
          <span className="stat-label">Active queues</span>
          <strong>0</strong>
          <small>No active visits</small>
        </article>
        <article className="stat-card">
          <span className="stat-icon blue-icon" aria-hidden="true">✓</span>
          <span className="stat-label">Visits completed</span>
          <strong>0</strong>
          <small>Your history starts here</small>
        </article>
        <article className="stat-card">
          <span className="stat-icon violet-icon" aria-hidden="true">⌖</span>
          <span className="stat-label">Nearby locations</span>
          <strong>—</strong>
          <small>Coming in a future update</small>
        </article>
      </section>

      <section className="content-card queue-card" id="queue">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Stay in the know</span>
            <h2>Upcoming queues</h2>
          </div>
          <span className="feature-badge">Coming soon</span>
        </div>
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">◷</span>
          <h3>Your next visit will feel simpler.</h3>
          <p>Queue joining and live status updates are planned for a later release. There&apos;s nothing to manage here just yet.</p>
        </div>
      </section>

      <section className="content-card account-card" id="account">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Your details</span>
            <h2>Account information</h2>
          </div>
        </div>
        <dl className="account-details">
          <div><dt>Full name</dt><dd>{user.name}</dd></div>
          <div><dt>Email address</dt><dd>{user.email}</dd></div>
          <div><dt>Account type</dt><dd>QueueLess member</dd></div>
        </dl>
      </section>
    </DashboardLayout>
  );
}

export default UserDashboard;

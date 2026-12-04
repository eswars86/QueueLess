import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleUserRound,
  Clock3,
  LogOut,
  Play,
  ShieldCheck,
  SkipForward,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  advanceQueue,
  createStaff,
  getAdminHistory,
  getAdminQueue,
  getCenters,
  updateTokenStatus,
} from "../api/queueApi.js";
import Toast from "../components/Toast.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCenterSocket } from "../context/useCenterSocket.js";
import AdminLogin from "./AdminLogin.jsx";

function AdminDashboard() {
  const { user, status: authStatus, signOut } = useAuth();
  const navigate = useNavigate();
  const [centers, setCenters] = useState([]);
  const [centersLoading, setCentersLoading] = useState(true);
  const [centersError, setCentersError] = useState("");
  const [centerId, setCenterId] = useState("");
  const [queue, setQueue] = useState(null);
  const [history, setHistory] = useState([]);
  const [queueError, setQueueError] = useState("");
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueBusy, setQueueBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [eventMessage, setEventMessage] = useState("");
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffCenterId, setStaffCenterId] = useState("");
  const [staffBusy, setStaffBusy] = useState(false);

  const loadCenters = useCallback(async () => {
    setCentersLoading(true);
    setCentersError("");
    setCenters([]);
    try {
      const { centers: result } = await getCenters();
      const available = user.role === "staff"
        ? result.filter((center) => center._id === user.serviceCenterId)
        : result;
      setCenters(available);
      setCenterId((current) => current && available.some((center) => center._id === current)
        ? current
        : available[0]?._id || "");
      if (!available.length) {
        setToast({ tone: "info", message: "No active service centers are assigned to this account." });
      }
    } catch (error) {
      setCentersError(error.message);
      setCenterId("");
    } finally {
      setCentersLoading(false);
    }
  }, [user]);

  const loadQueue = useCallback(async (serviceCenterId = centerId, quiet = false) => {
    if (!serviceCenterId) {
      setQueue(null);
      setHistory([]);
      setQueueError("");
      return false;
    }
    setQueueError("");
    if (!quiet) {
      setQueueLoading(true);
      setQueue(null);
      setHistory([]);
    }
    try {
      const [queueResponse, historyResponse] = await Promise.all([
        getAdminQueue(serviceCenterId),
        getAdminHistory(serviceCenterId),
      ]);
      setQueue({
        ...queueResponse,
        servingToken: queueResponse.servingToken
          ? { ...queueResponse.servingToken, id: queueResponse.servingToken._id }
          : null,
        waitingTokens: queueResponse.waitingTokens.map((token) => ({
          ...token,
          id: token._id,
        })),
      });
      setHistory(historyResponse.tokens || []);
      return true;
    } catch (error) {
      setQueue(null);
      setHistory([]);
      setQueueError(error.message);
      setToast({
        tone: "error",
        message: error.status === 401
          ? "Your session expired. Please sign in again."
          : error.message,
      });
      if (error.status === 401) {
        signOut();
        navigate("/");
      }
      return false;
    } finally {
      if (!quiet) setQueueLoading(false);
    }
  }, [navigate, signOut]);

  const handleQueueUpdated = useCallback((payload) => {
    if (payload?.serviceCenterId === centerId) {
      setQueue((current) => current ? { ...current, ...payload } : current);
      loadQueue(centerId, true);
    }
  }, [centerId, loadQueue]);

  const handleTokenCalled = useCallback((payload) => {
    if (!payload?.tokenNumber) return;
    setEventMessage(payload.phase === "SERVING"
      ? `Token ${payload.tokenNumber} is now being served.`
      : `Token ${payload.tokenNumber} is next.`);
    loadQueue(centerId, true);
  }, [centerId, loadQueue]);

  const { connected, socketError, retry: retrySocket } = useCenterSocket(
    ["admin", "staff"].includes(user?.role) ? centerId : null,
    {
      onQueueUpdated: handleQueueUpdated,
      onTokenCalled: handleTokenCalled,
    }
  );

  useEffect(() => {
    if (!["admin", "staff"].includes(user?.role)) return undefined;
    loadCenters();
    return undefined;
  }, [loadCenters, user?.role]);

  useEffect(() => {
    if (["admin", "staff"].includes(user?.role) && centerId) {
      loadQueue(centerId);
      setEventMessage("");
    }
  }, [centerId, loadQueue, user?.role]);

  const callNext = async () => {
    if (!centerId) return;
    setQueueBusy(true);
    setToast(null);
    try {
      const result = await advanceQueue(centerId);
      setEventMessage(result.message);
      await loadQueue(centerId, true);
      setToast({ tone: "success", message: result.message });
    } catch (error) {
      setToast({ tone: "error", message: error.message });
      if (error.status === 401) {
        signOut();
        navigate("/");
      }
    } finally {
      setQueueBusy(false);
    }
  };

  const skipServing = async () => {
    const servingToken = queue?.servingToken;
    if (!servingToken?.id) return;
    setQueueBusy(true);
    setToast(null);
    try {
      await updateTokenStatus(servingToken.id, { status: "SKIPPED" });
      setEventMessage(`Token ${servingToken.tokenNumber} was skipped.`);
      await loadQueue(centerId, true);
      setToast({ tone: "success", message: "Current token skipped." });
    } catch (error) {
      setToast({ tone: "error", message: error.message });
      if (error.status === 401) {
        signOut();
        navigate("/");
      }
    } finally {
      setQueueBusy(false);
    }
  };

  const retryLiveData = () => {
    if (centersError) return loadCenters();
    if (queueError) return loadQueue(centerId);
    if (socketError) return retrySocket();
    return loadQueue(centerId);
  };

  const handleStaffCreate = async (event) => {
    event.preventDefault();
    setStaffBusy(true);
    setToast(null);
    try {
      await createStaff({
        name: staffName.trim(),
        email: staffEmail.trim(),
        password: staffPassword,
        serviceCenterId: staffCenterId,
      });
      setStaffName("");
      setStaffEmail("");
      setStaffPassword("");
      setToast({ tone: "success", message: "Staff account created. They can now sign in here." });
    } catch (error) {
      setToast({ tone: "error", message: error.message });
      if (error.status === 401) {
        signOut();
        navigate("/");
      }
    } finally {
      setStaffBusy(false);
    }
  };

  if (authStatus === "loading") {
    return <div className="staff-page"><div className="staff-auth-card">Checking your session…</div></div>;
  }
  if (!user || !["admin", "staff"].includes(user.role)) return <AdminLogin />;

  const selectedCenter = centers.find((center) => center._id === centerId);
  const servingToken = queue?.servingToken;
  const waitingTokens = queue?.waitingTokens || [];

  return (
    <div className="staff-page">
      <div className="staff-dashboard">
        <header className="staff-page-heading">
          <div>
            <span className="eyebrow">Live counter workspace</span>
            <h1>Queue operations</h1>
            <p>Manage the current MongoDB queue and keep customers moving.</p>
          </div>
          <div className="staff-user-actions">
            <span className="staff-user-chip"><CircleUserRound size={17} />{user.name} <small>{user.role}</small></span>
            <button className="signout-button" type="button" onClick={() => { signOut(); navigate("/"); }}><LogOut size={16} /> Sign out</button>
          </div>
        </header>

        <Toast
          message={centersError || queueError || toast?.message || socketError}
          tone={centersError || queueError || socketError || toast?.tone === "error" ? "error" : toast?.tone}
          onClose={() => {
            setCentersError("");
            setQueueError("");
            setToast(null);
          }}
          actionLabel={centersError || queueError || socketError || toast?.tone === "error" ? "Retry" : undefined}
          onAction={centersError || queueError || socketError || toast?.tone === "error" ? retryLiveData : undefined}
        />

        <section className="counter-toolbar">
          <label className="center-select-label">
            <span>Managing service center</span>
            <span className="select-wrap">
              <select value={centerId} disabled={centersLoading || user.role === "staff"} onChange={(event) => setCenterId(event.target.value)}>
                {!centers.length && <option value="">No centers available</option>}
                {centers.map((center) => <option value={center._id} key={center._id}>{center.name} · {center.category}</option>)}
              </select>
              <ChevronDown size={16} />
            </span>
          </label>
          <span className={`connection-pill ${connected ? "is-connected" : ""}`}>
            {connected ? <Wifi size={15} /> : <WifiOff size={15} />}
            {connected ? "Live updates on" : "Connecting to live queue"}
          </span>
        </section>

        <section className="counter-stats-grid">
          <article className={`serving-card ${servingToken ? "serving-card-active" : ""}`}>
            <div className="serving-card-heading">
              <span className="eyebrow">{selectedCenter?.name || "Selected center"}</span>
              <span className="serving-live"><span className="live-dot" /> LIVE COUNTER</span>
            </div>
            <span className="serving-label">Currently serving</span>
            <strong className="serving-number">{servingToken?.tokenNumber || queue?.currentlyServingToken || "—"}</strong>
            <span className="serving-caption">{servingToken ? `Serving ${servingToken.customerName}` : eventMessage || "No customer is currently being served."}</span>
            <div className="serving-actions">
              <button type="button" className="button button-white" disabled={!centerId || !queue || Boolean(queueError) || queueBusy || queueLoading || centersLoading} onClick={callNext}>
                {queueBusy ? <><span className="spinner spinner-dark" /> Updating…</> : servingToken ? <><Check size={17} /> Complete & call next</> : <><Play size={16} fill="currentColor" /> Call next customer</>}
              </button>
              {servingToken && (
                <button type="button" className="button button-ghost-light" disabled={queueBusy} onClick={skipServing}>
                  <SkipForward size={16} /> Skip
                </button>
              )}
            </div>
          </article>
          <article className="waiting-stat-card">
            <span className="waiting-stat-icon"><Users size={20} /></span>
            <span className="stat-label">Customers waiting</span>
            <strong>{queueLoading ? "…" : queue?.waitingCount ?? "—"}</strong>
            <small>{queue?.queueDate ? `Queue date · ${queue.queueDate}` : "Live MongoDB queue"}</small>
            <div className="waiting-stat-foot"><Clock3 size={15} /> Updated in real time</div>
          </article>
        </section>

        <section className="staff-content-grid">
          <article className="staff-panel waiting-list-panel">
            <div className="staff-panel-heading">
              <div><span className="eyebrow">Live MongoDB queue</span><h2>Waiting list</h2></div>
              <span className="waiting-count-pill">{queue?.waitingCount ?? "—"} waiting</span>
            </div>
            {waitingTokens.length ? (
              <div className="queue-token-list">
                {waitingTokens.map((token, index) => (
                  <div className="queue-token-row" key={token.id}>
                    <span className="queue-token-number">{token.tokenNumber}</span>
                    <span className="queue-token-person"><strong>{token.customerName}</strong><small>{token.serviceType}</small></span>
                    <span className="queue-token-ahead">{index ? `${index} ahead` : "Next up"}</span>
                  </div>
                ))}
              </div>
            ) : queueError ? (
              <div className="queue-list-empty" role="alert">
                <strong>Live queue unavailable</strong>
                <p>{queueError}</p>
                <button type="button" className="button button-primary" onClick={() => loadQueue(centerId)}>Retry</button>
              </div>
            ) : !queue ? (
              <div className="queue-list-empty">
                <strong>{centersLoading || queueLoading ? "Loading live queue…" : "Select a service center"}</strong>
              </div>
            ) : (
              <div className="queue-list-empty">
                <span className="empty-queue-icon"><Users size={21} /></span>
                <strong>{queueLoading ? "Loading live queue…" : "No customers waiting"}</strong>
                <p>New customer tokens appear here as soon as they join this service center.</p>
              </div>
            )}
          </article>

          {user.role === "admin" && (
            <article className="staff-panel staff-provision-panel">
              <div className="staff-panel-heading">
                <div><span className="eyebrow">Team access</span><h2>Staff accounts</h2></div>
                <button type="button" className="text-button" onClick={() => setShowStaffForm((visible) => !visible)}>
                  {showStaffForm ? "Close" : "Add staff"} <ArrowRight size={15} />
                </button>
              </div>
              {showStaffForm ? (
                <form className="staff-create-form" onSubmit={handleStaffCreate}>
                  <label className="form-field"><span>Full name</span><input required minLength={2} maxLength={100} value={staffName} onChange={(event) => setStaffName(event.target.value)} /></label>
                  <label className="form-field"><span>Work email</span><input required type="email" value={staffEmail} onChange={(event) => setStaffEmail(event.target.value)} /></label>
                  <label className="form-field"><span>Temporary password</span><input required type="password" minLength={8} maxLength={72} value={staffPassword} onChange={(event) => setStaffPassword(event.target.value)} /></label>
                  <label className="form-field"><span>Assigned center</span><select required value={staffCenterId} onChange={(event) => setStaffCenterId(event.target.value)}><option value="">Choose a center</option>{centers.map((center) => <option value={center._id} key={center._id}>{center.name}</option>)}</select></label>
                  <button type="submit" className="button button-primary" disabled={staffBusy || !centers.length}>{staffBusy ? "Creating account…" : "Create staff account"}</button>
                </form>
              ) : (
                <div className="staff-provision-empty">
                  <ShieldCheck size={21} />
                  <p>Add a team member and assign them to one service center. Staff can only manage their assigned center.</p>
                </div>
              )}
            </article>
          )}
        </section>

        <section className="staff-panel queue-history-panel">
          <div className="staff-panel-heading"><div><span className="eyebrow">MongoDB records</span><h2>Previous queue tokens</h2></div></div>
          {history.length ? (
            <div className="queue-history-list">
              {history.map((token) => (
                <article className="queue-history-row" key={token._id}>
                  <span className="queue-token-number">{token.tokenNumber}</span>
                  <span className="queue-history-customer"><strong>{token.customerName}</strong><small>{token.serviceType}</small></span>
                  <span className="queue-history-location"><strong>{selectedCenter?.name || "Service center"}</strong><small>{token.queueDate}</small></span>
                  <time dateTime={token.completedAt || token.updatedAt}>{new Date(token.completedAt || token.updatedAt).toLocaleString()}</time>
                  <span className={`queue-history-status status-${token.status.toLowerCase()}`}>{token.status}</span>
                </article>
              ))}
            </div>
          ) : queueError ? <div className="queue-list-empty queue-history-empty"><strong>Token history unavailable</strong><p>{queueError}</p><button type="button" className="button button-primary" onClick={() => loadQueue(centerId)}>Retry</button></div> : queue ? <div className="queue-list-empty queue-history-empty"><strong>No previous tokens</strong><p>Completed, cancelled, and skipped tokens from this center will appear here.</p></div> : <div className="queue-list-empty queue-history-empty"><strong>History is waiting for live queue data.</strong></div>}
        </section>

        <section className="staff-activity-strip">
          <span className="activity-icon"><Check size={17} /></span>
          <span><strong>{eventMessage || "Counter ready"}</strong><small>{selectedCenter ? `${selectedCenter.name} · ${selectedCenter.category}` : "Select a service center to begin"}</small></span>
          <span className="activity-clock">{queue?.queueDate || "Today"}</span>
        </section>
      </div>
    </div>
  );
}

export default AdminDashboard;

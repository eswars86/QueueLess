import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, BellRing, Check, Clock3, Headphones, MapPin, RotateCw, Volume2, VolumeX } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { clearActiveToken, getActiveToken } from "../api/activeToken.js";
import { getTokenStatus, updateTokenStatus } from "../api/queueApi.js";
import Toast from "../components/Toast.jsx";
import { useCenterSocket } from "../context/useCenterSocket.js";

const terminalStatuses = ["COMPLETED", "CANCELLED", "SKIPPED"];

function TokenPage() {
  const { tokenId } = useParams();
  const navigate = useNavigate();
  const saved = getActiveToken();
  const tokenInfo = saved?.tokenId === tokenId ? saved : null;
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [toast, setToast] = useState(null);
  const [statusError, setStatusError] = useState("");
  const [notice, setNotice] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem("queueless_chime") === "on");
  const lastPeopleAhead = useRef(null);
  const notifiedTurn = useRef(false);

  const playChime = useCallback(() => {
    if (!soundEnabled || typeof window.AudioContext === "undefined") return;
    try {
      const audio = new window.AudioContext();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(740, audio.currentTime);
      oscillator.frequency.setValueAtTime(990, audio.currentTime + 0.13);
      gain.gain.setValueAtTime(0.0001, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, audio.currentTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.45);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.46);
      oscillator.onended = () => audio.close();
    } catch {
      setToast({ tone: "info", message: "Sound is unavailable in this browser." });
    }
  }, [soundEnabled]);

  const announce = useCallback((message) => {
    setNotice(message);
    playChime();
  }, [playChime]);

  const refreshStatus = useCallback(async (quiet = false, announceNear = false) => {
    if (!quiet) setRefreshing(true);
    try {
      const result = await getTokenStatus(tokenId);
      if (!result) throw new Error("This token could not be found. Return to the service center and join the queue again.");
      if (terminalStatuses.includes(result.status) && tokenInfo) {
        clearActiveToken();
      }
      if (lastPeopleAhead.current !== null
        && lastPeopleAhead.current > 1
        && result.peopleAhead <= 1
        && !notifiedTurn.current) {
        notifiedTurn.current = true;
        announce(result.peopleAhead === 0 ? "You’re next. Please stay nearby." : "You’re almost up. One person is ahead.");
      }
      if (result.status === "SERVING" && !notifiedTurn.current) {
        notifiedTurn.current = true;
        announce("It’s your turn. Please go to the service counter.");
      } else if (
        announceNear
        && result.status === "WAITING"
        && result.peopleAhead <= 1
        && !notifiedTurn.current
      ) {
        notifiedTurn.current = true;
        announce(result.peopleAhead === 0 ? "You’re next. Please stay nearby." : "You’re almost up. One person is ahead.");
      }
      lastPeopleAhead.current = result.peopleAhead;
      setStatus(result);
      setStatusError("");
      setToast(null);
    } catch (error) {
      if ([400, 404].includes(error.status)) {
        if (getActiveToken()?.tokenId === tokenId) clearActiveToken();
        navigate("/", {
          replace: true,
          state: { queueNotice: "That saved token is no longer available. Please choose a service center and book a fresh token." },
        });
        return;
      }
      setStatus(null);
      setStatusError(error.message);
      setToast({ tone: "error", message: error.message });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [announce, navigate, tokenId, tokenInfo]);

  const tokenCenterId = status?.serviceCenterId || tokenInfo?.serviceCenterId;
  const handleQueueUpdated = useCallback((payload) => {
    if (payload?.serviceCenterId === tokenCenterId) refreshStatus(true, true);
  }, [refreshStatus, tokenCenterId]);

  const handleTokenCalled = useCallback((payload) => {
    if (payload?.tokenId !== tokenId) return;
    refreshStatus(true);
    if (payload.phase === "SERVING") {
      announce("It’s your turn. Please go to the service counter.");
      notifiedTurn.current = true;
    } else {
      announce("You’re next. Please stay nearby.");
    }
  }, [announce, refreshStatus, tokenId]);

  const { connected, socketError, retry: retrySocket } = useCenterSocket(tokenCenterId, {
    onQueueUpdated: handleQueueUpdated,
    onTokenCalled: handleTokenCalled,
  });

  useEffect(() => {
    refreshStatus();
    const intervalId = window.setInterval(() => refreshStatus(true), 20000);
    return () => window.clearInterval(intervalId);
  }, [refreshStatus]);

  const cancelToken = async () => {
    if (!tokenInfo?.customerPhone || !window.confirm("Leave this queue and cancel your token?")) return;
    setCanceling(true);
    try {
      await updateTokenStatus(tokenId, {
        status: "CANCELLED",
        customerPhone: tokenInfo.customerPhone,
      });
      notifiedTurn.current = true;
      await refreshStatus(true);
      setToast({ tone: "success", message: "Your token has been cancelled." });
    } catch (error) {
      setToast({ tone: "error", message: error.message });
    } finally {
      setCanceling(false);
    }
  };

  const toggleSound = () => {
    setSoundEnabled((enabled) => {
      const next = !enabled;
      localStorage.setItem("queueless_chime", next ? "on" : "off");
      return next;
    });
  };

  if (loading) {
    return (
      <div className="tracker-page">
        <div className="tracker-wrap">
          <div className="token-skeleton" />
          <p className="loading-copy">Finding your place in line…</p>
        </div>
      </div>
    );
  }

  const isServing = status?.status === "SERVING";
  const isTerminal = terminalStatuses.includes(status?.status);

  return (
    <div className="tracker-page">
      <div className="tracker-wrap">
        <Link to="/" className="back-link"><ArrowLeft size={17} /> Back to service centers</Link>
        <div className={`turn-banner ${isServing ? "turn-banner-serving" : ""}`} aria-live="polite">
          <span className="turn-banner-icon"><BellRing size={20} /></span>
          <span><strong>{notice || (isServing ? "It’s your turn" : "You’re all set")}</strong><small>{isServing ? "Please make your way to the counter." : "We’ll keep your queue position up to date."}</small></span>
          <button type="button" className="sound-toggle" onClick={toggleSound} aria-label={soundEnabled ? "Turn off notification chime" : "Turn on notification chime"} title={soundEnabled ? "Turn off chime" : "Turn on chime"}>
            {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>

        <Toast
          message={statusError || toast?.message || socketError}
          tone={statusError || socketError || toast?.tone === "error" ? "error" : toast?.tone}
          onClose={() => {
            setStatusError("");
            setToast(null);
          }}
          actionLabel={statusError || toast?.tone === "error" ? "Retry" : socketError ? "Retry connection" : undefined}
          onAction={statusError || toast?.tone === "error" ? () => refreshStatus() : socketError ? retrySocket : undefined}
        />

        <section className={`digital-pass ${isServing ? "digital-pass-serving" : ""}`}>
          <div className="pass-topline">
            <div className="pass-brand"><span className="brand-mark">Q</span><span>QueueLess <small>DIGITAL QUEUE PASS</small></span></div>
            <span className={`status-badge status-${status?.status?.toLowerCase()}`}>{status?.status}</span>
          </div>
          <div className="pass-main">
            <span className="pass-label">YOUR TOKEN NUMBER</span>
            <strong className="pass-number">{status?.tokenNumber || "—"}</strong>
            <span className="pass-date">{status?.queueDate ? new Date(`${status.queueDate}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) : "Today"}</span>
          </div>
          <div className="pass-divider"><span /><i /><span /></div>
          <div className="pass-metrics">
            <div className="pass-metric">
              <span className="metric-icon"><Headphones size={18} /></span>
              <span><small>Currently serving</small><strong>{status?.currentlyServingToken || "—"}</strong></span>
            </div>
            <div className="pass-metric">
              <span className="metric-icon"><MapPin size={18} /></span>
              <span><small>People ahead</small><strong>{status?.peopleAhead ?? "—"} {status?.peopleAhead === 1 ? "person" : "people"}</strong></span>
            </div>
            <div className="pass-metric">
              <span className="metric-icon"><Clock3 size={18} /></span>
              <span><small>Estimated wait</small><strong>{status?.estimatedWaitingMinutes === 0 ? "Almost now" : `~${status?.estimatedWaitingMinutes ?? "—"} mins`}</strong></span>
            </div>
          </div>
          <div className="pass-footer">
            <span><span className={`live-dot ${connected ? "" : "live-dot-muted"}`} /> {connected ? "Live queue updates" : "Checking for updates"}</span>
            <button type="button" onClick={() => refreshStatus()} disabled={refreshing} aria-label="Refresh token status">
              <RotateCw size={15} className={refreshing ? "spin-icon" : ""} /> Refresh
            </button>
          </div>
        </section>

        <section className="tracker-help">
          {isServing ? <Check size={19} /> : <Clock3 size={19} />}
          <p>{isTerminal ? "This token is no longer active." : isServing ? "Have your token number ready when you reach the counter." : "You can leave this page. Your place is saved on this device."}</p>
        </section>

        {!tokenInfo && (
          <p className="form-message form-error">This token was opened without the device details used to create it. Live status is available, but cancellation requires the original device and phone number.</p>
        )}
        {!isTerminal && !isServing && tokenInfo?.customerPhone && (
          <button className="cancel-token-button" type="button" disabled={canceling} onClick={cancelToken}>
            {canceling ? "Cancelling…" : "Leave queue / cancel token"}
          </button>
        )}
      </div>
    </div>
  );
}

export default TokenPage;

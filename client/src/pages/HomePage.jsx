import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Clock3,
  Hospital,
  Landmark,
  MapPin,
  Search,
  Stethoscope,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { clearActiveToken, getActiveToken, saveActiveToken } from "../api/activeToken.js";
import { generateToken, getCenters, getTokenStatus } from "../api/queueApi.js";
import Toast from "../components/Toast.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useCenterSocket } from "../context/useCenterSocket.js";

const categories = ["All", "Hospital", "Bank", "Clinic", "Government"];
const iconByCategory = {
  Hospital,
  Bank: Landmark,
  Clinic: Stethoscope,
  Government: Building2,
};
const serviceOptions = [
  "General consultation",
  "Follow-up visit",
  "Account services",
  "Cash services",
  "Customer support",
  "Document services",
  "Utility bill payment",
];
function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(1);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedCenter, setSelectedCenter] = useState(null);
  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerPhone, setCustomerPhone] = useState("");
  const [serviceType, setServiceType] = useState(serviceOptions[0]);
  const [customService, setCustomService] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);
  const [centersError, setCentersError] = useState("");
  const [activeToken, setActiveToken] = useState(getActiveToken());
  const [liveQueue, setLiveQueue] = useState(null);
  const bookingFormRef = useRef(null);

  const loadCenters = useCallback(async () => {
    setLoading(true);
    setCentersError("");
    setCenters([]);
    setSelectedCenter(null);
    setLiveQueue(null);
    setStep(1);
    try {
      const { centers: result } = await getCenters();
      setCenters(result);
    } catch (error) {
      setCentersError(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCenters();
  }, [loadCenters]);

  const visibleCenters = useMemo(() => {
    const query = search.trim().toLowerCase();
    return centers.filter((center) => {
      const matchesCategory = category === "All" || center.category === category;
      const matchesQuery = !query
        || [center.name, center.address, center.category].some((value) =>
          value.toLowerCase().includes(query)
        );
      return matchesCategory && matchesQuery;
    });
  }, [centers, category, search]);

  const categoryCounts = useMemo(() => {
    const result = new Map([["All", centers.length]]);
    centers.forEach((center) => result.set(center.category, (result.get(center.category) || 0) + 1));
    return result;
  }, [centers]);

  useEffect(() => {
    if (!location.state?.queueNotice) return;
    setToast({ tone: "info", message: location.state.queueNotice });
    navigate("/", { replace: true, state: null });
  }, [location.state, navigate]);

  useEffect(() => {
    if (!user || !location.state?.bookingCenterId || loading) return;
    const center = centers.find((item) => item._id === location.state.bookingCenterId);
    if (center) {
      setSelectedCenter(center);
      setStep(2);
      navigate("/", { replace: true, state: null });
    }
  }, [centers, loading, location.state, navigate, user]);

  const activeCenterId = selectedCenter?._id || activeToken?.serviceCenterId;
  const handleQueueUpdated = useCallback(async (payload) => {
    if (payload?.serviceCenterId !== activeCenterId) return;
    setLiveQueue(payload);
    if (activeToken?.serviceCenterId !== payload.serviceCenterId) return;
    try {
      const currentToken = await getTokenStatus(activeToken.tokenId);
      if (currentToken.status === "SERVING") {
        setToast({ tone: "success", message: `Your turn: token ${currentToken.tokenNumber} is being served.` });
      } else if (currentToken.peopleAhead <= 1) {
        setToast({ tone: "info", message: `Your token is almost up. ${currentToken.peopleAhead} people ahead.` });
      }
    } catch (error) {
      if ([400, 404].includes(error.status)) {
        clearActiveToken();
        setActiveToken(null);
        setToast({ tone: "info", message: "Your saved token is no longer available. Book a fresh token from the live service list." });
      } else {
        setToast({ tone: "error", message: error.message });
      }
    }
  }, [activeCenterId, activeToken]);
  const handleTokenCalled = useCallback(async (payload) => {
    if (payload?.tokenId !== activeToken?.tokenId) return;
    try {
      const currentToken = await getTokenStatus(activeToken.tokenId);
      setToast({
        tone: currentToken.status === "SERVING" ? "success" : "info",
        message: currentToken.status === "SERVING"
          ? `Your turn: token ${currentToken.tokenNumber} is being served.`
          : `Token ${currentToken.tokenNumber} is next.`,
      });
    } catch (error) {
      if ([400, 404].includes(error.status)) {
        clearActiveToken();
        setActiveToken(null);
        setToast({ tone: "info", message: "Your saved token is no longer available. Book a fresh token from the live service list." });
        return;
      }
      setToast({ tone: "error", message: error.message });
    }
  }, [activeToken]);
  const { socketError, retry: retrySocket } = useCenterSocket(
    activeCenterId,
    { onQueueUpdated: handleQueueUpdated, onTokenCalled: handleTokenCalled }
  );

  const requireCustomer = (center) => {
    if (!user) {
      navigate("/login", {
        state: { from: "/", bookingCenterId: center._id },
      });
      return false;
    }
    if (user.role !== "user") {
      setToast({ tone: "info", message: "Use a customer account to join a queue. Staff access is in the counter portal." });
      return false;
    }
    return true;
  };

  const chooseCenter = (center) => {
    if (!requireCustomer(center)) return;
    setSelectedCenter(center);
    setLiveQueue(null);
    setCustomerName(user?.name || "");
    setStep(2);
    setToast(null);
  };

  const submitToken = async (event) => {
    event.preventDefault();
    setToast(null);
    if (!selectedCenter) return;
    const service = serviceType === "Other" ? customService.trim() : serviceType;
    if (service.length < 2) {
      setToast({ tone: "error", message: "Enter the service you need." });
      return;
    }

    setSubmitting(true);
    try {
      let tokenId;
      let tokenNumber;
      const result = await generateToken({
        serviceCenterId: selectedCenter._id,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        serviceType: service,
      });
      tokenId = result.token?.id || result.token?._id;
      tokenNumber = result.token?.tokenNumber;
      if (!tokenId) throw new Error("The queue service did not return a token ID.");
      const saved = {
        tokenId,
        serviceCenterId: selectedCenter._id,
        customerPhone: customerPhone.trim(),
        customerName: customerName.trim(),
        serviceType: service,
        tokenNumber,
        centerName: selectedCenter.name,
        category: selectedCenter.category,
        address: selectedCenter.address,
        averageServiceTimeMinutes: selectedCenter.averageServiceTimeMinutes,
      };
      saveActiveToken(saved);
      setActiveToken(saved);
      setToast(null);
      navigate(`/token/${tokenId}`);
    } catch (error) {
      if (error.status === 409 && error.data?.token?.id) {
        const existing = error.data.token;
        const saved = {
          tokenId: existing.id,
          serviceCenterId: selectedCenter._id,
          customerPhone: customerPhone.trim(),
          customerName: customerName.trim(),
          serviceType: service,
          tokenNumber: existing.tokenNumber,
          centerName: selectedCenter.name,
          category: selectedCenter.category,
          address: selectedCenter.address,
          averageServiceTimeMinutes: selectedCenter.averageServiceTimeMinutes,
        };
        saveActiveToken(saved);
        setActiveToken(saved);
        setToast({ tone: "info", message: "You already have an active token here. Opening it now…" });
        window.setTimeout(() => navigate(`/token/${existing.id}`), 650);
      } else {
        setToast({
          tone: "error",
          message: error.status === 400
            ? `Please check your details. ${error.message}`
            : error.message,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="home-page bg-queue-canvas text-slate-900">
      <section className="hero-section">
        <div className="hero-content">
          <div className="hero-copy">
            <span className="hero-kicker"><span className="hero-kicker-dot" /> A calmer way to get things done</span>
            <h1>Your time matters.<br /><span>Skip the waiting room.</span></h1>
            <p>Join a nearby queue from wherever you are. Get your line number in seconds and stay up to date until it’s your turn.</p>
            <a className="button button-primary hero-cta" href="#centers">
              Find a service center <ArrowRight size={17} />
            </a>
            <div className="hero-proof">
              <span className="proof-avatar">Q</span>
              <span><strong>Simple, thoughtful service</strong><small>One less thing to wait for.</small></span>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-orbit orbit-outer" />
            <div className="art-orbit orbit-inner" />
            <div className="art-card">
                <span className="art-card-label"><span className="live-dot" /> LIVE QUEUE SERVICE</span>
                <span className="art-token"><Check size={42} /></span>
              <span className="art-card-line" />
                <span className="art-card-bottom"><span>Connected to your service center</span><strong>Real-time updates</strong></span>
            </div>
              <div className="art-floating art-pin"><MapPin size={17} /><span>Live locations</span></div>
              <div className="art-floating art-time"><Clock3 size={17} /><span>Live wait estimates</span></div>
          </div>
        </div>
        <div className="hero-wave" />
      </section>

      <section className="center-section" id="centers">
        <div className="section-title-row">
          <div>
            <span className="eyebrow">{step === 1 ? "Your journey starts here" : "Step 2 of 2"}</span>
            <h2>{step === 1 ? "Choose a service center" : "Your visit details"}</h2>
            <p>{step === 1 ? "Select an active location from the live service directory." : "Share a few details to get your queue number."}</p>
          </div>
          {activeToken?.tokenId && (
            <Link className="button button-light active-shortcut" to={`/token/${activeToken.tokenId}`}>
              View my active token <ArrowRight size={16} />
            </Link>
          )}
        </div>

        <div className="booking-stepper" aria-label="Queue booking progress">
          {[
            ["01", "Choose location"],
            ["02", "Your details"],
          ].map(([number, label], index) => {
            const stepNumber = index + 1;
            return (
              <div className={`stepper-item ${stepNumber <= step ? "stepper-active" : ""}`} key={number}>
                <span className="stepper-number">{stepNumber < step ? <Check size={14} /> : number}</span>
                <span>{label}</span>
                {index < 1 && <i />}
              </div>
            );
          })}
        </div>

        <Toast
          message={centersError || toast?.message || socketError}
          tone={centersError || socketError || toast?.tone === "error" ? "error" : toast?.tone}
          onClose={() => {
            setCentersError("");
            setToast(null);
          }}
          actionLabel={centersError ? "Retry" : socketError ? "Retry connection" : toast?.tone === "error" && step === 2 ? "Retry booking" : undefined}
          onAction={centersError ? loadCenters : socketError ? retrySocket : toast?.tone === "error" && step === 2 ? () => bookingFormRef.current?.requestSubmit() : undefined}
        />

        {!user && (
          <div className="booking-login-prompt">
            <span className="city-monogram"><MapPin size={20} /></span>
            <div>
              <strong>Sign in to join a queue</strong>
              <p>Your saved queue tickets and live updates stay connected to your account.</p>
            </div>
            <div className="booking-login-actions">
              <Link className="button button-primary" to="/login">Login</Link>
              <Link className="button button-light" to="/register">Sign Up</Link>
            </div>
          </div>
        )}
        {user && user.role !== "user" && (
          <div className="booking-login-prompt">
            <span className="city-monogram"><Building2 size={20} /></span>
            <div>
              <strong>Queue booking is for customer accounts</strong>
              <p>Open the staff counter to manage your assigned service center.</p>
            </div>
            <div className="booking-login-actions">
              <Link className="button button-primary" to="/admin">Open counter <ArrowRight size={14} /></Link>
            </div>
          </div>
        )}

        {user?.role === "user" && step === 1 && (
          <div className="service-selection">
            {centersError && <div className="empty-panel"><Building2 size={24} /><h3>Service centers unavailable</h3><p>{centersError}</p><button className="button button-primary" type="button" onClick={loadCenters}>Retry</button></div>}
            <div className="center-controls">
              <div className="category-tabs" role="tablist" aria-label="Filter centers by category">
                {categories.map((item) => (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={category === item}
                    className={`category-tab ${category === item ? "selected" : ""}`}
                    key={item}
                    onClick={() => setCategory(item)}
                  >
                    {item}{categoryCounts.has(item) && <small>{categoryCounts.get(item)}</small>}
                  </button>
                ))}
              </div>
              <label className="search-field">
                <Search size={18} aria-hidden="true" />
                <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search centers or locations" aria-label="Search service centers" />
              </label>
            </div>
            {loading ? (
              <div className="center-grid" aria-label="Loading service centers">
                {Array.from({ length: 4 }, (_, index) => <div className="center-skeleton" key={index} />)}
              </div>
            ) : visibleCenters.length ? (
              <div className="center-grid">
                {visibleCenters.map((center) => {
                  const CenterIcon = iconByCategory[center.category] || Building2;
                  return (
                    <button type="button" className="center-card" key={center._id} onClick={() => chooseCenter(center)}>
                      <span className={`center-icon category-${center.category.toLowerCase()}`}><CenterIcon size={22} strokeWidth={1.8} /></span>
                      <span className="center-card-top">
                        <span className={`category-badge category-badge-${center.category.toLowerCase()}`}>{center.category}</span>
                        <ArrowRight className="center-arrow" size={18} />
                      </span>
                      <strong className="center-name">{center.name}</strong>
                      <span className="center-address"><MapPin size={15} />{center.address}</span>
                      <span className="center-time"><Clock3 size={15} />About {center.averageServiceTimeMinutes} min per visit</span>
                      <span className="center-card-action">Choose this location <ArrowRight size={15} /></span>
                    </button>
                  );
                })}
              </div>
            ) : centersError ? (
              <div className="empty-panel"><Building2 size={24} /><h3>Service centers unavailable</h3><p>Could not load live locations from the backend.</p><button className="button button-primary" type="button" onClick={loadCenters}>Retry</button></div>
            ) : (
              <div className="empty-panel"><Search size={24} /><h3>No matching centers</h3><p>Try a different search or service category.</p></div>
            )}
          </div>
        )}

        {user?.role === "user" && step === 2 && selectedCenter && (
          <section className="booking-details-card">
            <button type="button" className="change-city-link" onClick={() => setStep(1)}><ArrowLeft size={15} /> Back to locations</button>
            <div className="booking-location-summary">
              <span className={`center-icon category-${selectedCenter.category.toLowerCase()}`}>
                {(() => {
                  const CenterIcon = iconByCategory[selectedCenter.category] || Building2;
                  return <CenterIcon size={21} />;
                })()}
              </span>
              <span><strong>{selectedCenter.name}</strong><small><MapPin size={13} /> {selectedCenter.address}</small></span>
              <button type="button" className="change-inline" onClick={() => setStep(1)}>Change</button>
              {liveQueue && <small className="live-center-queue">{liveQueue.waitingCount} waiting · Now serving {liveQueue.currentlyServingToken || "—"}</small>}
            </div>
            <Toast message={toast?.message} tone={toast?.tone} onClose={() => setToast(null)} />
            <form ref={bookingFormRef} className="booking-form" onSubmit={submitToken}>
              <div className="booking-form-heading"><span className="eyebrow">Almost there</span><h3>Tell us about your visit</h3><p>We’ll use these details to create your place in line.</p></div>
              <div className="booking-fields-grid">
                <label className="form-field"><span>Your name</span><input required minLength={2} maxLength={100} value={customerName} onChange={(event) => setCustomerName(event.target.value)} autoComplete="name" placeholder="Full name" /></label>
                <label className="form-field"><span>Mobile number</span><input required minLength={7} maxLength={30} pattern="[+]?[0-9() -]{7,30}" value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} autoComplete="tel" placeholder="+1 555 123 4567" /></label>
              </div>
              <label className="form-field"><span>Reason for your visit</span><select value={serviceType} onChange={(event) => setServiceType(event.target.value)}>{serviceOptions.map((option) => <option key={option}>{option}</option>)}<option>Other</option></select></label>
              {serviceType === "Other" && <label className="form-field"><span>Tell us what you need</span><input required minLength={2} maxLength={100} value={customService} onChange={(event) => setCustomService(event.target.value)} placeholder="Briefly describe your visit" /></label>}
              <div className="booking-submit-row">
                <span className="privacy-note">Your details are only used to manage this visit.</span>
                <button className="button button-primary queue-submit" type="submit" disabled={submitting}>
                  {submitting ? <><span className="spinner" /> Getting your number…</> : <>Join the queue <ArrowRight size={17} /></>}
                </button>
              </div>
            </form>
          </section>
        )}
      </section>

      <section className="how-section">
        <div className="how-inner">
          <span className="eyebrow">A little less waiting</span>
          <h2>Three steps. More time back.</h2>
          <div className="steps-grid">
            <article><span>01</span><strong>Choose a city and center</strong><p>Find the service location that works for you.</p></article>
            <article><span>02</span><strong>Get your digital line number</strong><p>Join the line without standing in it.</p></article>
            <article><span>03</span><strong>Track your turn</strong><p>Check your place and estimated wait live.</p></article>
          </div>
        </div>
      </section>
    </div>
  );
}

export default HomePage;

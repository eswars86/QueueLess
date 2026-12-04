import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const iconByTone = {
  error: AlertCircle,
  success: CheckCircle2,
  info: Info,
};

function Toast({ message, tone = "info", onClose, actionLabel, onAction }) {
  if (!message) return null;
  const Icon = iconByTone[tone] || Info;

  return (
    <div className={`toast toast-${tone}`} role={tone === "error" ? "alert" : "status"}>
      <Icon size={19} aria-hidden="true" />
      <span>{message}</span>
      {actionLabel && onAction && (
        <button type="button" className="toast-action" onClick={onAction}>
          {actionLabel}
        </button>
      )}
      {onClose && (
        <button type="button" className="toast-close" onClick={onClose} aria-label="Dismiss message">
          <X size={17} />
        </button>
      )}
    </div>
  );
}

export default Toast;

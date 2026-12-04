const ACTIVE_TOKEN_KEY = "queueless_active_token";

export function saveActiveToken(value) {
  window.localStorage.setItem(ACTIVE_TOKEN_KEY, JSON.stringify(value));
}

export function getActiveToken() {
  try {
    const value = window.localStorage.getItem(ACTIVE_TOKEN_KEY);
    if (!value) return null;
    const parsed = JSON.parse(value);
    if (parsed && /^[a-f\d]{24}$/i.test(parsed.tokenId || "")) return parsed;
    clearActiveToken();
    return null;
  } catch {
    clearActiveToken();
    return null;
  }
}

export function clearActiveToken() {
  window.localStorage.removeItem(ACTIVE_TOKEN_KEY);
}

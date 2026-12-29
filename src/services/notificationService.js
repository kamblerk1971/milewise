
export async function requestNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  try { return await window.Notification.requestPermission(); }
  catch (error) { console.warn("Notification permission request failed", error); return "denied"; }
}
export function showSafeNotification(title, options = {}) {
  try {
    if (typeof window === "undefined" || !("Notification" in window)) return false;
    if (window.Notification.permission !== "granted") return false;
    new window.Notification(title, options);
    return true;
  } catch (error) {
    console.warn("Could not display browser notification", error);
    return false;
  }
}

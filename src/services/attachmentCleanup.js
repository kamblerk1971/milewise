
export function readAttachmentDeleteQueue(userId) {
  try {
    const value = JSON.parse(localStorage.getItem(`milewise-attachment-cleanup-${userId}`) || "[]");
    return Array.isArray(value) ? value.filter(path => typeof path === "string" && path.startsWith(`users/${userId}/roadlog/`)) : [];
  } catch { return []; }
}
export function persistAttachmentDeleteQueue(userId, paths) {
  const safe = [...new Set([...paths].filter(path => typeof path === "string" && path.startsWith(`users/${userId}/roadlog/`)))];
  localStorage.setItem(`milewise-attachment-cleanup-${userId}`, JSON.stringify(safe));
}

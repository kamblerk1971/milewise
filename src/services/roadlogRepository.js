import { onValue, ref, runTransaction } from "firebase/database";
import { database } from "../firebase.js";

export function subscribeToRoadlog(userId, onData, onError) {
  if (!database) throw new Error("Firebase Realtime Database is not configured.");
  return onValue(ref(database, `users/${userId}/roadlog`), onData, onError);
}

/**
 * Revision-guarded dataset write. A stale browser cannot silently overwrite a
 * newer cloud snapshot. Conflicts are surfaced to the UI for an explicit reload.
 */
export async function saveRoadlog(userId, data, expectedRevision = 0) {
  if (!database) throw new Error("Firebase Realtime Database is not configured.");
  const target = ref(database, `users/${userId}/roadlog`);
  const result = await runTransaction(target, current => {
    const currentRevision = Number(current?._meta?.revision || 0);
    if (currentRevision !== expectedRevision) return;
    return {
      ...data,
      _meta: {
        revision: currentRevision + 1,
        updatedAt: new Date().toISOString()
      }
    };
  }, { applyLocally: false });

  if (!result.committed) {
    const error = new Error("This Roadlog account changed in another browser or device. Reload the cloud copy before saving more changes.");
    error.code = "roadlog/conflict";
    throw error;
  }
  return Number(result.snapshot.val()?._meta?.revision || expectedRevision + 1);
}

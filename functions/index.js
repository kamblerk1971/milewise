
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getDatabase } = require("firebase-admin/database");
const { getStorage } = require("firebase-admin/storage");

initializeApp();

exports.deleteMyAccount = onCall({ enforceAppCheck: true }, async request => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in before deleting your account.");
  if (request.auth.token.email_verified !== true) {
    throw new HttpsError("permission-denied", "Verify your email before deleting your account.");
  }

  try {
    await getStorage().bucket().deleteFiles({ prefix: `users/${uid}/roadlog/` });
    await getDatabase().ref(`users/${uid}`).remove();
    await getAuth().deleteUser(uid);
    return { deleted: true };
  } catch (error) {
    console.error("Account deletion failed", { uid, code: error.code });
    throw new HttpsError("internal", "Account deletion could not be completed. Contact support if this continues.");
  }
});

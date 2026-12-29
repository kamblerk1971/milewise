
import { EmailAuthProvider, reauthenticateWithCredential, signOut } from "firebase/auth";
import { getFunctions, httpsCallable } from "firebase/functions";
import { auth } from "../firebase.js";

export async function permanentlyDeleteAccount(password) {
  const user = auth?.currentUser;
  if (!user?.email || !password) throw new Error("Enter your password to confirm account deletion.");
  const credential = EmailAuthProvider.credential(user.email, password);
  await reauthenticateWithCredential(user, credential);
  const functions = getFunctions(auth.app);
  const deleteAccount = httpsCallable(functions, "deleteMyAccount");
  await deleteAccount({});
  await signOut(auth);
}

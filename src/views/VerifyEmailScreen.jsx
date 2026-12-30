import { useState } from "react";
import { reload, sendEmailVerification, signOut } from "firebase/auth";
import { auth } from "../firebase.js";
import { Mail } from "lucide-react";

export default function VerifyEmailScreen({ user }) {
  const [message, setMessage] = useState("Please verify your email address before using Milewise.");
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    try {
      await reload(user);
      await user.getIdToken(true);
      if (auth.currentUser?.emailVerified) window.location.reload();
      else setMessage("Email is not verified yet. Open the verification link in your inbox, then check again.");
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  };
  const resend = async () => {
    //a 
    setBusy(true);
    try { await sendEmailVerification(user); setMessage("A new verification email has been sent."); }
    catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  };
  return <main className="auth-page"><section className="auth-card" style={{margin:"10vh auto",maxWidth:480}}>
    <div className="auth-symbol"><Mail size={24}/></div><h1>Verify your email</h1>
    <p className="auth-intro">We sent a verification link to <strong>{user.email}</strong>.</p>
    <p role="status">{message}</p>
    <button className="button button-primary" disabled={busy} onClick={check}>I've verified my email</button>
    <button className="button button-outline" disabled={busy} onClick={resend}>Resend verification email</button>
    <button className="button button-quiet" onClick={() => signOut(auth)}>Sign out</button>
  </section></main>;
}
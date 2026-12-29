import { Fuel, Settings2, ChevronRight } from "lucide-react";

export default function FirebaseSetupScreen() {
  return <div className="auth-page">
    <header className="topbar auth-topbar"><a className="brand" href="#" onClick={e => e.preventDefault()}><span className="brand-mark"><Fuel size={19}/></span><span>MILEWISE<small>VEHICLE COMPANION</small></span></a></header>
    <main className="auth-main"><section className="auth-card">
      <div className="auth-symbol"><Settings2 size={23}/></div>
      <div className="eyebrow">ONE-TIME CONFIGURATION</div>
      <h1>Connect your Firebase project</h1>
      <p className="auth-intro">Milewise is ready for cloud accounts, but Firebase settings have not been added yet. Create a Firebase project, copy its Web App configuration into your local <code>.env</code> file, and add the same values as GitHub Actions repository secrets for deployment.</p>
      <ol className="setup-steps"><li>Create a Firebase project and add a Web app.</li><li>Enable Email/Password in Authentication.</li><li>Create Realtime Database and publish <code>database.rules.json</code>.</li><li>Fill in the seven <code>VITE_FIREBASE_*</code> settings from <code>.env.example</code>.</li></ol>
      <a className="button button-primary auth-submit setup-link" href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">Open Firebase Console <ChevronRight size={16}/></a>
    </section></main>
  </div>;
}
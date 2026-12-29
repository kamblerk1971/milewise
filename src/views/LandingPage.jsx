import { useState } from "react";
import {
  Activity, ArrowDownRight, ArrowRight, BarChart3, BellRing, Check,
  ChevronDown, CircleHelp, Cloud, Fuel, Gauge, Menu, ShieldCheck,
  Smartphone, Wrench, X, Zap
} from "lucide-react";
import "./LandingPage.css";

const photos = {
  hero: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=2200&q=88",
  car: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1400&q=85",
  road: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1400&q=85",
  service: "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=1200&q=85",
  interior: "https://images.unsplash.com/photo-1507136566006-cfc505b114fc?auto=format&fit=crop&w=1200&q=85"
};

const features = [
  { icon: Fuel, title: "Fuel, without the guesswork", text: "Log every fill-up and understand your real-world fuel efficiency, fuel spend and cost per kilometre." },
  { icon: Gauge, title: "Mileage that makes sense", text: "Use odometer readings and full-tank intervals to build a clearer picture of your vehicle's efficiency." },
  { icon: Wrench, title: "Maintenance, remembered", text: "Keep service visits, parts, invoices and upcoming maintenance details together in one tidy history." },
  { icon: BarChart3, title: "Your costs, made clear", text: "See fuel and maintenance spending over time, with reports that help you make informed decisions." },
  { icon: BellRing, title: "Helpful reminders", text: "Keep an eye on service dates, insurance, PUC and the vehicle tasks you don't want to miss." },
  { icon: Cloud, title: "Your records, in sync", text: "Sign in to access your records across devices, with account-based cloud storage." }
];

const faqs = [
  ["Is Milewise only for cars?", "No. You can create separate profiles for cars, bikes and other vehicles, and keep each vehicle's records organized."],
  ["How is mileage calculated?", "Milewise uses recorded odometer readings and fuel entries. Completed full-tank intervals provide the measured mileage; partial fills are included in the interval calculation."],
  ["Can I keep service bills?", "Yes. Maintenance records can include service details and invoice attachments, so the history stays alongside your vehicle."],
  ["Can I use Milewise on more than one device?", "Yes. Sign in with the same account and your cloud-synced records can be accessed from supported devices."],
  ["Is my vehicle data public?", "Your records are associated with your account. Firebase security rules are designed to restrict access to the signed-in account's data." ]
];

export default function LandingPage({ onGetStarted, onSignIn }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [imageFailed, setImageFailed] = useState({});
  const jump = id => { document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }); setMenuOpen(false); };
  const image = (key, className = "") => !imageFailed[key] && <img className={className} src={photos[key]} alt="" loading={key === "hero" ? "eager" : "lazy"} onError={() => setImageFailed(old => ({ ...old, [key]: true }))}/>;

  return <div className="rl-landing">
    <header className="rl-nav">
      <a className="rl-brand" href="#top" onClick={e => { e.preventDefault(); jump("top"); }} aria-label="Milewise home">
        <span className="rl-brand-mark"><Fuel size={19}/></span><span>MILEWISE<small>VEHICLE COMPANION</small></span>
      </a>
      <nav className={menuOpen ? "rl-nav-links is-open" : "rl-nav-links"} aria-label="Main navigation">
        <button onClick={() => jump("features")}>Features</button>
        <button onClick={() => jump("why-roadlog")}>Why Milewise</button>
        <button onClick={() => jump("how-it-works")}>How it works</button>
        <button onClick={() => jump("faq")}>FAQs</button>
        <div className="rl-mobile-actions"><button className="rl-nav-signin" onClick={onSignIn}>Sign in</button><button className="rl-nav-cta" onClick={onGetStarted}>Get started <ArrowRight size={16}/></button></div>
      </nav>
      <div className="rl-nav-actions"><button className="rl-nav-signin" onClick={onSignIn}>Sign in</button><button className="rl-nav-cta" onClick={onGetStarted}>Get started <ArrowRight size={16}/></button></div>
      <button className="rl-menu-toggle" onClick={() => setMenuOpen(v => !v)} aria-label={menuOpen ? "Close menu" : "Open menu"}>{menuOpen ? <X/> : <Menu/>}</button>
    </header>

    <main id="top">
      <section className="rl-hero">
        <div className="rl-hero-photo">{image("hero")}</div>
        <div className="rl-hero-shade"/>
        <div className="rl-hero-content">
          <div className="rl-eyebrow rl-eyebrow-light"><span/> A CLEARER WAY TO CARE FOR YOUR VEHICLE</div>
          <h1>Every kilometre<br/>has a <em>story.</em></h1>
          <p>Know what your vehicle costs to run. Keep fuel, mileage and maintenance in one simple place — and spend less time searching through old notes.</p>
          <div className="rl-hero-actions"><button className="rl-primary" onClick={onGetStarted}>Start tracking for free <ArrowRight size={17}/></button><button className="rl-hero-link" onClick={() => jump("features")}>Explore Milewise <ArrowDownRight size={17}/></button></div>
          <div className="rl-hero-proof"><span><ShieldCheck size={16}/> Private account-based records</span><span><Cloud size={16}/> Cloud sync</span><span><Smartphone size={16}/> Responsive on your devices</span></div>
        </div>
        <div className="rl-hero-caption"><span>YOUR VEHICLE. YOUR JOURNEY.</span><span>MAKE EVERY DETAIL COUNT</span></div>
      </section>

      <section className="rl-intro-band">
        <p>MORE THAN A FUEL LOG</p><h2>A better view of the road<br className="rl-desktop-break"/> starts with the details.</h2>
        <div className="rl-intro-copy">Fuel receipts. Service dates. Odometer readings. They're easy to forget and hard to connect. Milewise brings the details together, so you can understand the bigger picture of vehicle ownership.</div>
      </section>

      <section className="rl-features section-wrap" id="features">
        <div className="rl-section-heading"><div><div className="rl-eyebrow"><span/> BUILT AROUND REAL OWNERSHIP</div><h2>Everything your vehicle<br/>needs. <em>All in one place.</em></h2></div><p>Useful tools for the everyday things that keep you moving — from the next fuel stop to the next service visit.</p></div>
        <div className="rl-feature-grid">{features.map(({icon:Icon,title,text},i)=><article className="rl-feature-card" key={title}><div className="rl-feature-top"><span>0{i+1}</span><Icon size={21}/></div><h3>{title}</h3><p>{text}</p><div className="rl-feature-rule"/></article>)}</div>
      </section>

      <section className="rl-editorial" id="why-roadlog">
        <div className="rl-editorial-image">{image("car")}<span className="rl-image-tag">OWNERSHIP, IN FOCUS</span></div>
        <div className="rl-editorial-copy"><div className="rl-eyebrow"><span/> WHY MILEWISE</div><h2>Less scattered data.<br/><em>More confident decisions.</em></h2><p>Vehicle ownership comes with a lot of small details. Milewise gives those details a home, then turns your entries into useful insights you can come back to.</p>
          <ul><li><Check size={16}/> One history for every vehicle</li><li><Check size={16}/> Clear fuel and maintenance spending</li><li><Check size={16}/> Mileage based on your actual entries</li><li><Check size={16}/> Exportable records when you need them</li></ul>
          <button className="rl-text-cta" onClick={onGetStarted}>Make your records work harder <ArrowRight size={17}/></button>
        </div>
      </section>

      <section className="rl-image-story">
        <div className="rl-story-copy"><div className="rl-eyebrow rl-eyebrow-light"><span/> MADE FOR THE LONG RUN</div><h2>Look after the vehicle.<br/><em>Understand the journey.</em></h2><p>From your first entry to years of service history, build a record that grows with every trip.</p><button className="rl-light-cta" onClick={onGetStarted}>Create your Milewise <ArrowRight size={17}/></button></div>
        <div className="rl-story-photo">{image("road")}</div>
      </section>

      <section className="rl-how section-wrap" id="how-it-works">
        <div className="rl-section-heading"><div><div className="rl-eyebrow"><span/> GET GOING IN MINUTES</div><h2>Simple from the<br/><em>very first entry.</em></h2></div><p>No complicated setup. Add your vehicle, record the details and let your history take shape over time.</p></div>
        <div className="rl-steps"><article><span>01</span><div className="rl-step-image">{image("interior")}</div><h3>Add your vehicle</h3><p>Create a profile with its name, registration and starting odometer reading.</p></article><article><span>02</span><div className="rl-step-image">{image("service")}</div><h3>Log the everyday</h3><p>Add fuel fills, maintenance visits, expenses and reminders as they happen.</p></article><article><span>03</span><div className="rl-step-image rl-step-graphic"><BarChart3 size={42}/><div><b>Clearer insights</b><small>Fuel · Mileage · Costs</small></div></div><h3>See the bigger picture</h3><p>Review your mileage, spending trends and vehicle history whenever you need them.</p></article></div>
      </section>

      <section className="rl-trust-strip"><div><ShieldCheck size={24}/><span><b>Your records stay yours.</b><small>Account-based access and private vehicle records.</small></span></div><div><Cloud size={24}/><span><b>Pick up where you left off.</b><small>Cloud sync keeps your records available across devices.</small></span></div><div><Zap size={24}/><span><b>Made for everyday use.</b><small>Clear screens, practical tools and no unnecessary clutter.</small></span></div></section>

      <section className="rl-faq section-wrap" id="faq"><div className="rl-faq-heading"><div className="rl-eyebrow"><span/> GOOD TO KNOW</div><h2>Questions, <em>answered.</em></h2><p>Need a little more detail before you begin? Here's what people often ask.</p></div><div className="rl-faq-list">{faqs.map(([q,a],i)=><article className={openFaq===i?"is-open":""} key={q}><button onClick={() => setOpenFaq(openFaq===i?-1:i)} aria-expanded={openFaq===i}><span>{q}</span><ChevronDown size={19}/></button>{openFaq===i&&<p>{a}</p>}</article>)}</div></section>

      <section className="rl-final-cta"><div className="rl-final-photo">{image("hero")}</div><div className="rl-final-overlay"/><div className="rl-final-content"><div className="rl-eyebrow rl-eyebrow-light"><span/> YOUR NEXT JOURNEY STARTS HERE</div><h2>Make every kilometre<br/>count.</h2><p>Start building a clearer picture of your vehicle — one entry at a time.</p><button className="rl-primary" onClick={onGetStarted}>Get started with Milewise <ArrowRight size={17}/></button></div></section>
    </main>

    <footer className="rl-footer"><div className="rl-footer-main"><a className="rl-brand rl-brand-footer" href="#top" onClick={e=>{e.preventDefault();jump("top");}}><span className="rl-brand-mark"><Fuel size={19}/></span><span>MILEWISE<small>VEHICLE COMPANION</small></span></a><p>Know your vehicle. Understand every kilometre.</p><div className="rl-footer-links"><button onClick={() => jump("features")}>Features</button><button onClick={() => jump("why-roadlog")}>Why Milewise</button><button onClick={() => jump("how-it-works")}>How it works</button><button onClick={() => jump("faq")}>FAQs</button><button onClick={onSignIn}>Sign in</button></div></div><div className="rl-footer-bottom"><span>© {new Date().getFullYear()} Milewise. Built for every journey.</span><span>Vehicle records, made clearer.</span></div></footer>
  </div>;
}

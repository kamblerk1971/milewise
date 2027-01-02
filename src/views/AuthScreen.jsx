import { useEffect, useState } from "react";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification } from "firebase/auth";
import { auth } from "../firebase.js";
import { Activity, AlertCircle, ArrowRight, CalendarDays, CarFront, Check, CheckCircle2, ChevronRight, Download, Upload, Bell, Fuel, Eye, EyeOff, Lock, Moon, Sun, Gauge, Plus, Search, Trash2, Wrench, X, Pencil, Menu, Bike, Settings2, ChevronDown, ChevronLeft, RotateCcw, LogOut, Cloud, CloudOff, ShieldCheck, Mail, PanelLeftClose, PanelLeftOpen, Wallet, TrendingUp, CircleHelp, SlidersHorizontal } from "lucide-react";

export default function AuthScreen({ initialMode = "login", onBack }) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authTheme, setAuthTheme] = useState(() =>
    localStorage.getItem("roadlog-theme") === "dark" ? "dark" : "light"
  );
  const isDark = authTheme === "dark";

  useEffect(() => {
    localStorage.setItem("roadlog-theme", authTheme);
    document.documentElement.dataset.roadlogTheme = authTheme;
    document.documentElement.style.colorScheme = authTheme;
  }, [authTheme]);

  const [mobile, setMobile] = useState(window.innerWidth <= 700);

  useEffect(() => {
    const handleResize = () => setMobile(window.innerWidth <= 700);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Keep authentication surfaces in sync with the shared Milewise design tokens.
  const colors = {
    bg: isDark ? "#111815" : "#f7f8f6",
    text: isDark ? "#edf4f0" : "#202a25",
    muted: isDark ? "#a4b3aa" : "#68746d",
    border: isDark ? "#304039" : "#e5eae6",
    input: isDark ? "#1a2721" : "#ffffff",
    primary: isDark ? "#62c5ae" : "#0f766e",
    left: isDark ? "#101b17" : "#172321"
  };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setMessage("");
    setPassword("");
    setShowPassword(false);
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const cleanEmail = email.trim();

      if (mode === "register") {
        const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await sendEmailVerification(credential.user);
        setMessage("Verification email sent. Verify your email, then sign in again.");
      } else if (mode === "reset") {
        await sendPasswordResetEmail(auth, cleanEmail);
        setMessage("Password reset email sent. Check your inbox.");
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (e) {
      const messages = {
        "auth/email-already-in-use": "An account already exists with this email. Try signing in.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/invalid-credential": "Email or password is incorrect.",
        "auth/user-not-found": "No account found. Create an account first.",
        "auth/weak-password": "Use a password with at least 6 characters.",
        "auth/user-disabled": "This account has been disabled. Contact the administrator.",
        "auth/operation-not-allowed": "Email and password sign-in is not enabled in Firebase Authentication.",
        "auth/too-many-requests": "Too many attempts. Please wait and try again.",
        "auth/network-request-failed": "Network error. Check your internet connection."
      };

      setError(messages[e.code] || "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const isRegister = mode === "register";
  const isReset = mode === "reset";

  const fieldStyle = {
    width: "100%",
    height: 52,
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "0 15px",
    border: `1px solid ${colors.border}`,
    borderRadius: 11,
    background: colors.input,
    color: colors.muted,
    boxSizing: "border-box",
    transition: "border-color .2s, box-shadow .2s"
  };

  const inputStyle = {
    width: "100%",
    minWidth: 0,
    height: "100%",
    border: "none",
    outline: "none",
    background: "transparent",
    color: colors.text,
    fontSize: 14
  };

  const labelStyle = {
    display: "block",
    marginBottom: 10,
    color: colors.text,
    fontSize: 13,
    fontWeight: 700
  };

  const linkStyle = {
    border: "none",
    background: "transparent",
    color: colors.primary,
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
    padding: 4
  };

  const features = [
    {
      icon: <Gauge size={21} />,
      title: "Fuel & Mileage Tracking",
      description: "Monitor every fill-up and calculate real mileage."
    },
    {
      icon: <Wrench size={21} />,
      title: "Vehicle Maintenance",
      description: "Keep service records and expenses organized."
    },
    {
      icon: <Cloud size={21} />,
      title: "Cloud Synchronization",
      description: "Access your vehicle records from anywhere."
    }
  ];

  return (
    <div className="auth-page" style={{
      minHeight: "100vh",
      display: "grid",
      gridTemplateColumns: mobile ? "1fr" : "1fr 1fr",
      background: colors.bg,
      color: colors.text,
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      position: "relative",
      "--auth-primary": colors.primary,
      "--auth-muted": colors.muted
    }}>
      {onBack && <button type="button" className="auth-back-home" onClick={onBack}><ChevronLeft size={16}/> Back to Milewise</button>}
      <button
        type="button"
        onClick={() => setAuthTheme(value => value === "dark" ? "light" : "dark")}
        aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
        title={`Switch to ${isDark ? "light" : "dark"} theme`}
        style={{
          position: "absolute", top: 18, right: 20, zIndex: 10,
          width: 40, height: 40, display: "grid", placeItems: "center",
          border: `1px solid ${colors.border}`, borderRadius: 10,
          background: colors.input, color: colors.text, cursor: "pointer"
        }}
      >
        {isDark ? <Sun size={18}/> : <Moon size={18}/>}
      </button>

      {/* LEFT COLUMN - BRANDING */}

      {!mobile && (
        <section style={{
          position: "relative",
          minWidth: 0,
          minHeight: "100vh",
          overflow: "hidden",
          padding: "42px 9%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          boxSizing: "border-box",
          color: "#ffffff",
          background: "radial-gradient(ellipse at 88% 18%, rgba(64,166,143,.18), transparent 43%), linear-gradient(145deg, #172321, #1b2d28 56%, #101b18)"
        }}>

          <div style={{
            position: "absolute",
            width: 500,
            height: 500,
            border: "1px solid rgba(91,153,243,.12)",
            borderRadius: "50%",
            right: -300,
            top: "5%",
            pointerEvents: "none"
          }} />

          <div style={{
            position: "absolute",
            width: 650,
            height: 650,
            border: "1px solid rgba(91,153,243,.09)",
            borderRadius: "50%",
            right: -380,
            top: "-5%",
            pointerEvents: "none"
          }} />

          {/* BRAND */}
          <a
            href="#"
            onClick={(e) => e.preventDefault()}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              color: "#ffffff",
              textDecoration: "none",
              fontSize: 19,
              fontWeight: 850,
              letterSpacing: 1.2,
              position: "relative",
              zIndex: 1
            }}
          >
            <span style={{
              width: 46,
              height: 46,
              borderRadius: 13,
              background: colors.primary,
              display: "grid",
              placeItems: "center"
            }}>
              <Fuel size={23} />
            </span>

            <span>
              MILEWISE
              <small style={{
                display: "block",
                marginTop: 4,
                fontSize: 9,
                letterSpacing: 2,
                opacity: .65
              }}>
                VEHICLE TRACKER
              </small>
            </span>
          </a>

          {/* BRAND CONTENT */}
          <div style={{
            maxWidth: 510,
            margin: "55px auto",
            width: "100%",
            position: "relative",
            zIndex: 1
          }}>

            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: "#a7c7f3",
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.8
            }}>
              <span style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "#4ed5a0",
                boxShadow: "0 0 12px #4ed5a0"
              }} />
              YOUR VEHICLE. YOUR JOURNEY.
            </div>

            <h1 style={{
              margin: "27px 0 20px",
              fontSize: "clamp(42px, 5vw, 66px)",
              lineHeight: 1.12,
              fontWeight: 850,
              letterSpacing: -2.8
            }}>
              Drive smarter.
              <br />
              Track better.
              <br />
              <span style={{ color: "#75c9b3" }}>Stay ahead.</span>
            </h1>

            <p style={{
              maxWidth: 430,
              color: "#aab9cb",
              fontSize: 14,
              lineHeight: 1.9,
              margin: 0
            }}>
              Everything your vehicle needs, organized in one place.
              Track fuel efficiency, manage maintenance and understand
              your vehicle expenses with ease.
            </p>

            <div style={{
              display: "grid",
              gap: 25,
              marginTop: 43
            }}>
              {features.map((item, index) => (
                <div key={index} style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 15
                }}>
                  <div style={{
                    width: 46,
                    height: 46,
                    flexShrink: 0,
                    borderRadius: 12,
                    display: "grid",
                    placeItems: "center",
                    color: "#8bd6c1",
                    background: "rgba(255,255,255,.055)",
                    border: "1px solid rgba(255,255,255,.085)"
                  }}>
                    {item.icon}
                  </div>

                  <div>
                    <strong style={{
                      display: "block",
                      fontSize: 13,
                      fontWeight: 750
                    }}>
                      {item.title}
                    </strong>

                    <span style={{
                      display: "block",
                      marginTop: 5,
                      color: "#91a3b8",
                      fontSize: 12,
                      lineHeight: 1.5
                    }}>
                      {item.description}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* LEFT FOOTER */}
          <div style={{
            position: "relative",
            zIndex: 1,
            display: "flex",
            alignItems: "center",
            gap: 9,
            paddingTop: 20,
            borderTop: "1px solid rgba(255,255,255,.12)",
            color: "#9aadc3",
            fontSize: 12
          }}>
            <ShieldCheck size={16} />
            Private, secure and always accessible.
          </div>

        </section>
      )}

      {/* RIGHT COLUMN - AUTH */}

      <main style={{
        minWidth: 0,
        minHeight: "100vh",
        padding: mobile ? "28px 22px" : "45px 9%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: colors.bg
      }}>

        <div style={{
          width: "100%",
          maxWidth: 430,
          margin: "auto"
        }}>

          {/* MOBILE BRAND */}
          {mobile && (
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 11,
              marginBottom: 55,
              fontWeight: 850,
              fontSize: 18,
              letterSpacing: 1
            }}>
              <span style={{
                width: 43,
                height: 43,
                borderRadius: 12,
                display: "grid",
                placeItems: "center",
                color: "#fff",
                background: colors.primary
              }}>
                <Fuel size={22} />
              </span>
              MILEWISE
            </div>
          )}

          {/* HEADING */}
          <div style={{ marginBottom: 35 }}>

            <div style={{
              width: 46,
              height: 46,
              borderRadius: 13,
              display: "grid",
              placeItems: "center",
              color: colors.primary,
              background: `${colors.primary}15`,
              marginBottom: 25
            }}>
              {isReset ? <Lock size={22} /> : <Activity size={22} />}
            </div>

            <div style={{
              color: colors.primary,
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.8,
              marginBottom: 11
            }}>
              {isRegister ? "GET STARTED" : isReset ? "ACCOUNT RECOVERY" : "WELCOME BACK"}
            </div>

            <h2 style={{
              margin: 0,
              color: colors.text,
              fontSize: 32,
              lineHeight: 1.25,
              fontWeight: 800,
              letterSpacing: -1
            }}>
              {isRegister
                ? "Create your account"
                : isReset
                  ? "Reset your password"
                  : "Welcome back."}
            </h2>

            <p style={{
              margin: "12px 0 0",
              color: colors.muted,
              fontSize: 14,
              lineHeight: 1.8
            }}>
              {isRegister
                ? "Start your journey with smarter vehicle management."
                : isReset
                  ? "Enter your registered email to receive a reset link."
                  : "Sign in to continue to your vehicle dashboard and records."}
            </p>
          </div>

          {/* FORM */}
          <form onSubmit={submit} style={{
            display: "grid",
            gap: 23
          }}>

            {/* EMAIL */}
            <div>
              <label htmlFor="roadlog-email" style={labelStyle}>
                Email address
              </label>

              <div style={fieldStyle}>
                <Mail size={18} />

                <input
                  id="roadlog-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                  disabled={busy}
                  style={inputStyle}
                />
              </div>
            </div>

            {/* PASSWORD */}
            {!isReset && (
              <div>
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                  gap: 8
                }}>
                  <label htmlFor="roadlog-password" style={{
                    ...labelStyle,
                    margin: 0
                  }}>
                    Password
                  </label>

                  {!isRegister && (
                    <button
                      type="button"
                      onClick={() => changeMode("reset")}
                      style={linkStyle}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>

                <div style={fieldStyle}>
                  <Lock size={18} />

                  <input
                    id="roadlog-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    disabled={busy}
                    style={inputStyle}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    style={{
                      border: 0,
                      background: "transparent",
                      color: colors.muted,
                      cursor: "pointer",
                      display: "grid",
                      placeItems: "center",
                      padding: 3
                    }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                {isRegister && (
                  <p style={{
                    fontSize: 11,
                    color: colors.muted,
                    margin: "8px 0 0"
                  }}>
                    Use at least 6 characters.
                  </p>
                )}
              </div>
            )}

            {/* ERROR */}
            {error && (
              <div role="alert" style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 9,
                padding: 13,
                borderRadius: 10,
                color: "#dc5050",
                background: "rgba(220,80,80,.09)",
                border: "1px solid rgba(220,80,80,.2)",
                fontSize: 12,
                lineHeight: 1.6
              }}>
                <AlertCircle size={17} style={{ flexShrink: 0 }} />
                {error}
              </div>
            )}

            {/* SUCCESS */}
            {message && (
              <div role="status" style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                padding: 13,
                borderRadius: 10,
                color: "#159768",
                background: "rgba(21,151,104,.09)",
                border: "1px solid rgba(21,151,104,.2)",
                fontSize: 12,
                lineHeight: 1.6
              }}>
                <CheckCircle2 size={17} style={{ flexShrink: 0 }} />
                {message}
              </div>
            )}

            {/* SUBMIT */}
            <button
              type="submit"
              className="button button-primary"
              disabled={busy}
              style={{
                width: "100%",
                height: 54,
                borderRadius: 11,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 11,
                fontSize: 14,
                fontWeight: 750,
                cursor: busy ? "not-allowed" : "pointer",
                opacity: busy ? .7 : 1
              }}
            >
              {busy ? (
                <>
                  <span style={{
                    width: 17,
                    height: 17,
                    border: "2px solid rgba(255,255,255,.4)",
                    borderTopColor: "#fff",
                    borderRadius: "50%",
                    animation: "roadlog-spin .7s linear infinite"
                  }} />
                  Please wait...
                </>
              ) : (
                <>
                  {isRegister ? "Create account" : isReset ? "Send reset link" : "Sign in"}
                  <ArrowRight size={18} />
                </>
              )}
            </button>

          </form>

          {/* MODE SWITCH */}
          <div style={{
            marginTop: 27,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 5,
            color: colors.muted,
            fontSize: 13
          }}>
            {mode === "login" && (
              <>
                New to Milewise?
                <button onClick={() => changeMode("register")} style={linkStyle}>
                  Create an account
                </button>
              </>
            )}

            {mode === "register" && (
              <>
                Already registered?
                <button onClick={() => changeMode("login")} style={linkStyle}>
                  Sign in
                </button>
              </>
            )}

            {mode === "reset" && (
              <button
                onClick={() => changeMode("login")}
                style={{
                  ...linkStyle,
                  display: "flex",
                  alignItems: "center",
                  gap: 5
                }}
              >
                <ChevronLeft size={17} />
                Back to sign in
              </button>
            )}
          </div>

          {/* SECURITY */}
          <div style={{
            marginTop: 43,
            paddingTop: 20,
            borderTop: `1px solid ${colors.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            color: colors.muted,
            fontSize: 11,
            textAlign: "center"
          }}>
            <ShieldCheck size={16} color={colors.primary} />
            Your vehicle records are private to your account.
          </div>

        </div>

        {/* FOOTER */}
        <footer style={{
          width: "100%",
          maxWidth: 430,
          display: "flex",
          justifyContent: "space-between",
          gap: 10,
          marginTop: 30,
          color: colors.muted,
          fontSize: 11
        }}>
          <span>© {new Date().getFullYear()} Milewise</span>
          <span>Built for every journey.</span>
        </footer>

      </main>

    </div>
  );
}
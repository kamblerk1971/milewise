
import React from "react";
export default class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error, info) { console.error("Milewise UI error", error, info); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main role="alert" style={{maxWidth:640,margin:"12vh auto",padding:28,fontFamily:"system-ui"}}>
      <h1>Something went wrong</h1>
      <p>Your saved vehicle data has not been intentionally deleted. Reload Milewise to try again.</p>
      <button type="button" onClick={() => window.location.reload()}>Reload application</button>
    </main>;
  }
}

import React from "react";

export default class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("DoctorPrime page failed to render.", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main role="alert">
          <h1>This page could not be loaded.</h1>
          <p>Reload the page to try again.</p>
          <button type="button" onClick={() => window.location.reload()}>Reload</button>
        </main>
      );
    }

    return this.props.children;
  }
}

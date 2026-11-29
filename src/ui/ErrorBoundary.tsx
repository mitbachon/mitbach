import { Component, type ReactNode } from 'react';

/**
 * If a screen hits an unexpected error, show a calm message with "try again" instead of a blank page.
 * Projects are saved separately, so nothing is lost.
 */
export class ErrorBoundary extends Component<{ children: ReactNode; label?: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error(error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash" role="alert">
        <b>משהו השתבש{this.props.label ? ` ב${this.props.label}` : ''}.</b>
        <span className="mute small">העבודה שלך שמורה.</span>
        <div className="btns">
          <button type="button" className="btn pri" onClick={() => this.setState({ error: null })}>נסו שוב</button>
          <button type="button" className="btn" onClick={() => location.reload()}>רענון האתר</button>
        </div>
      </div>
    );
  }
}

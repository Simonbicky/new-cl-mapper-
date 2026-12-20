import { Component, type ReactNode } from "react";

/** A crash in one mode shows a reload button instead of a black page. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError(_e: unknown) { return { error: true }; }
  componentDidUpdate(prev: { resetKey: string }) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: false }); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="stage empty-hint" style={{ pointerEvents: "auto" }}>
        Something went wrong<small>Your show is saved.</small>
        <button className="btn primary" style={{ marginTop: 12 }} onClick={() => location.reload()}>Reload</button>
      </div>
    );
  }
}

// Error boundary around the lazy WebGL phone of the desktop landing. A failed
// load of the Phone3D chunk, a failed WebGL context creation or any later
// error inside the canvas renders `fallback` (the flat phone) in its place,
// so the landing with its QR code stays up instead of the app's error screen.
// Once failed it stays on the fallback.
import { Component } from 'react';

export class PhoneErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.warn('3D-Vorschau nicht verfügbar, flache Vorschau aktiv:', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

import { Component } from "react";
import type { ReactNode } from "react";
import { markWorldFailed, type WorldId } from "./worldStore";

// Catches a lazy world failing to load (its chunk, a GLB, a texture) so the
// rest of the app keeps running: the failure is reported to the world store,
// which fades back out of the trip instead of holding the screen on a dead
// world.

interface Props {
  world: WorldId;
  children: ReactNode;
}

interface State {
  failed: boolean;
}

export default class WorldBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(`Could not load the "${this.props.world}" world:`, error);
    markWorldFailed(this.props.world);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

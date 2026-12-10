import type { Credit } from "./example/catalog";
import type { MediaKind } from "./input/media-gate";

// Shared app-level types, kept out of App.tsx so UI components can import them without a cycle.
export interface Media {
  src: string; // object URL for an upload, or the remote URL of a bundled example
  kind: MediaKind;
  /** Source credit, shown with the player (bundled media examples only). */
  credit?: Credit;
}

/**
 * Feature switches. The app currently focuses on scanning bills and reward points, so the
 * requirements / "post a demand" features are hidden. Nothing is deleted: set
 * `requirements` back to true to bring every screen, button and feed tab back.
 */
export const FEATURES = {
  /** Post a requirement, the requirements feed, My Demands and responding to customer requirements. */
  requirements: false,
} as const;

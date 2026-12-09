/**
 * Feature switches. The app currently focuses on scanning bills and reward points, so the
 * requirements / "post a demand" features and subscriptions (Connect Guru Pro) are hidden.
 * Nothing is deleted: set a switch back to true to bring its screens, buttons and prompts back.
 */
export const FEATURES = {
  /** Post a requirement, the requirements feed, My Demands and responding to customer requirements. */
  requirements: false,
  /**
   * Subscriptions: Connect Guru Pro, Free/Pro plans, upgrade prompts, Plans / Payment /
   * My Subscription screens and admin plan management. Hidden for now — set back to true.
   */
  subscriptions: false,
} as const;

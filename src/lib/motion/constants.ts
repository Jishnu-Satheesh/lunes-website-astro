/** Approved production defaults for the Molten Horizon hero motion. */
export const MOTION_DEFAULTS = {
  /** Founder-approved material response. */
  strength: 0.4,
  /** Founder-approved ambient flow speed multiplier. */
  ambientSpeed: 0.25,
  /** Pointer smoothing rate in 1/s (frame-rate independent). */
  pointerSmoothing: 11,
  /** Maximum pointer velocity exposed to subscribers, CSS px/s. */
  maxPointerVelocity: 2400,
  /** Velocity magnitude that corresponds to energy 1 (matches lab feel). */
  fullEnergyVelocity: 1155,
  /** Gaussian influence reach: max(110 CSS px, hero width * 0.19). */
  minReach: 110,
  reachWidthRatio: 0.19,
  /** Decorative cursor follower geometry/response. */
  cursorDiameter: 28,
  cursorBorder: 1.5,
  cursorMinOpacity: 0.55,
  cursorEnergyOpacity: 0.3,
  cursorEnergyScale: 0.55,
  /** Wake samples. */
  maxWakes: 6,
  wakeLifetime: 1.05,
  wakeMinInterval: 0.075,
  wakeMinLag: 1.2,
  /** Circular disturbances. */
  maxPulses: 3,
  pulseLifetime: 2.1,
  pulsePropagation: 230,
  /** Backing-buffer pixel ceiling. */
  maxBackingPixels: 1_250_000,
  /** Balanced default scale cap (does not render at native high-DPR). */
  defaultRenderScale: 1,
  /** Largest frame delta accepted after resume, seconds. */
  maxFrameDelta: 0.05,
} as const;

/** Selector for elements that suppress the decorative follower and pulses. */
export const SUPPRESS_INTERACTION_SELECTOR = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  '[role="button"]',
  '[role="switch"]',
  '[role="link"]',
  '[contenteditable="true"]',
  '[data-hero-preview]',
  '[data-hero-mascot]',
  '[data-hero-motion-toggle]',
  '.hero-copy',
  '.hero-copy h1',
  '.hero-copy p',
  '.hero-copy .hero-announcement',
  '.hero-copy .hero-badge',
  '.hero-copy .hero-lead',
].join(', ');

/**
 * Narrow host bridge between the Feature Carousel (Concept 03) and the single
 * page-level mascot journey controller.
 *
 * The gallery owns its DOM geometry cache, rail spring destination and local
 * card-hop timeline. The journey controller stays the sole owner of the one
 * MascotRuntime, clip playback, attention, lifecycle and journey phases; it
 * only reads this adapter for cached anchor geometry/hop state and reports
 * its current journey phase back so the card hopper can stay adjacent-only
 * while the mascot is actually present in the gallery.
 */

export interface GalleryGeometry {
  vw: number;
  vh: number;
  dpr: number;
  small: boolean;
  mobile: boolean;
  linked: boolean;
  pinned: boolean;
  headerHeight: number;
  top: number;
  stageHeight: number;
  trackHeight: number;
  railMax: number;
  startY: number;
  endY: number;
  trackDocTop: number;
  stageStaticDocTop: number;
  stageDocLeft: number;
  railDocLeft: number;
  railClientWidth: number;
  card0DocLeftBase: number;
  card0DocTopBase: number;
  cardStep: number;
  cardWidth: number;
  cardHeight: number;
  mascotWidth: number;
  mascotHeight: number;
  gap: number;
  /** Measured offset from the live gallery stage top to the real card top edge. */
  cardTopOffset: number;
}

export interface GalleryCardHopVisual {
  active: boolean;
  position: number;
  lift: number;
  tilt: number;
  from: number;
  to: number;
  progress: number;
}

export interface GalleryCardHopState {
  from: number;
  to: number;
  start: number;
  duration: number;
}

export interface GalleryOccupiedCard {
  /** Continuous occupied position along the rail (honours an active card hop). */
  position: number;
  /** Nearest discrete occupied card index. */
  index: number;
  /** Document-space left of a visible-width anchor box over the occupied card. */
  anchorDocLeft: number;
  /** Real measured document-space top edge of the occupied card. */
  cardDocTop: number;
  cardDocBottom: number;
  cardDocLeft: number;
  cardDocRight: number;
  cardWidth: number;
  cardHeight: number;
  hopping: boolean;
}

export interface GalleryAdapter {
  readonly stage: HTMLElement;
  readonly hop: Readonly<GalleryCardHopState> | null;
  getGeometry(): GalleryGeometry | null;
  getHopVisual(now: number): GalleryCardHopVisual;
  /** Document-space left of the mascot-width anchor box for a card position. */
  getCardAnchorDocLeft(index: number, visibleWidth: number): number;
  /** Current occupied card geometry (real card top edge + anchor box). */
  getOccupiedCard(now: number, scrollY: number, visibleWidth: number): GalleryOccupiedCard | null;
  /** Cancel an in-flight card hop and invalidate its generation before handoff. */
  invalidateHops(): void;
  /** Current sticky/static document-space top of the gallery stage. */
  getStageDocTop(scrollY: number): number;
  /** Journey reports its current phase and whether the single runtime is live. */
  setJourneyState(phase: string | null, live: boolean): void;
  subscribe(listener: () => void): () => void;
}

let activeGalleryAdapter: GalleryAdapter | null = null;

export function registerGalleryAdapter(adapter: GalleryAdapter): () => void {
  activeGalleryAdapter = adapter;
  window.dispatchEvent(new Event('lunes:gallery-ready'));
  return () => {
    if (activeGalleryAdapter === adapter) activeGalleryAdapter = null;
  };
}

export function getGalleryAdapter(): GalleryAdapter | null {
  return activeGalleryAdapter;
}

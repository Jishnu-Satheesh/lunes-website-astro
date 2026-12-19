/**
 * Narrow host bridge between the Product Tabs section (Concept 01) and the
 * single page-level mascot journey controller.
 *
 * The Product Tabs section owns its DOM, Liquid Selection state, pill/caption
 * motion and accessibility semantics. It exposes cached frame/anchor/selection
 * geometry through this adapter so the journey controller (sole owner of the
 * one MascotRuntime, transform/clipping, gaze/expression and journey phases)
 * can place the single mascot without duplicating tab state or re-measuring on
 * the scroll hot path.
 */

export type ProductTabsMascotState =
  | 'static'
  | 'loading'
  | 'live'
  | 'fallback'
  | 'runtime-fallback';

export type ProductTabsSelectionSource = 'init' | 'click' | 'keyboard' | 'programmatic';

export interface ProductTabsGeometry {
  vw: number;
  vh: number;
  mobile: boolean;
  sectionDocTop: number;
  sectionDocBottom: number;
  frameDocLeft: number;
  frameDocTop: number;
  frameDocBottom: number;
  frameWidth: number;
  frameHeight: number;
  anchorDocLeft: number;
  anchorDocTop: number;
  anchorWidth: number;
  anchorHeight: number;
  selectedTabDocLeft: number;
  selectedTabDocTop: number;
  selectedTabWidth: number;
  selectedTabHeight: number;
  selectedTabCenterDocX: number;
  selectedTabCenterDocY: number;
}

export interface ProductTabsSelectionState {
  index: number;
  /** Monotonic selection generation; increments on every accepted change. */
  sequence: number;
  /** `performance.now()` timestamp of the accepted change (0 before first user change). */
  changedAt: number;
  source: ProductTabsSelectionSource;
}

export interface ProductTabsAdapterEvent {
  type: 'selection' | 'geometry' | 'journey';
}

export interface ProductTabsAdapter {
  readonly section: HTMLElement;
  readonly frame: HTMLElement;
  readonly anchor: HTMLElement;
  /** Cached layout relative to the actual showcase frame and anchor box. */
  getGeometry(): ProductTabsGeometry | null;
  getSelection(): Readonly<ProductTabsSelectionState>;
  /** Viewport rect of the selected tab; read only for a reaction start. */
  getSelectedTabRect(): DOMRect | null;
  /** Journey reports the current phase and whether the single runtime is live. */
  setJourneyState(phase: string | null, live: boolean): void;
  /** Journey reports the anchor state so the static fallback hides when live. */
  setMascotState(state: ProductTabsMascotState): void;
  subscribe(listener: (event: ProductTabsAdapterEvent) => void): () => void;
}

let activeProductTabsAdapter: ProductTabsAdapter | null = null;

export function registerProductTabsAdapter(
  adapter: ProductTabsAdapter,
): () => void {
  activeProductTabsAdapter = adapter;
  window.dispatchEvent(new Event('lunes:product-tabs-ready'));
  return () => {
    if (activeProductTabsAdapter === adapter) activeProductTabsAdapter = null;
  };
}

export function getProductTabsAdapter(): ProductTabsAdapter | null {
  return activeProductTabsAdapter;
}

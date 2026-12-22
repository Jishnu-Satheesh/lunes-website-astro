import { createMascotJourneyController } from '../mascot/mascot-journey-controller';
import { CursorFollower } from './cursor-follower';
import { MoltenHorizonRenderer } from './molten-horizon';
import { MotionCoordinator } from './motion-coordinator';
import type { HeroMotionController, MotionSnapshot } from './types';

let activeController: HeroMotionController | null = null;

function createHeroMotion(): HeroMotionController | null {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const background = document.querySelector<HTMLElement>('[data-hero-background]');
  if (!hero || !background) return null;

  const cursorMount = document.querySelector<HTMLElement>('[data-hero-cursor]');
  const coordinator = new MotionCoordinator(hero);

  let disposed = false;
  const renderer = new MoltenHorizonRenderer(background, (backend) => {
    if (!disposed) coordinator.setRendererBackend(backend);
  });
  const cursor = cursorMount ? new CursorFollower(cursorMount) : null;
  const mascot = createMascotJourneyController(coordinator);
  const unsubscribers: Array<() => void> = [];

  let lastRenderer = '';
  let lastRunning: boolean | null = null;
  let lastMode = '';

  const syncUi = (state: Readonly<MotionSnapshot>): void => {
    if (lastRenderer !== state.renderer) {
      lastRenderer = state.renderer;
      background.dataset.rendererState = state.renderer;
      hero.dataset.heroMotionState = state.renderer;
    }
    if (lastRunning !== state.running) {
      lastRunning = state.running;
      const running = String(state.running);
      background.dataset.rendererRunning = running;
      hero.dataset.heroMotionRunning = running;
    }
    if (lastMode !== state.motionMode) {
      lastMode = state.motionMode;
      hero.dataset.heroMotionMode = state.motionMode;
    }
  };

  unsubscribers.push(coordinator.subscribe((state) => renderer.render(state)));
  unsubscribers.push(coordinator.subscribe(syncUi));
  if (cursor) unsubscribers.push(coordinator.subscribe((state) => cursor.update(state)));


  const initialBackend = renderer.init();
  coordinator.setRendererBackend(initialBackend);

  const controller: HeroMotionController = {
    coordinator,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      for (const unsubscribe of unsubscribers) unsubscribe();
      unsubscribers.length = 0;
      mascot?.dispose();
      cursor?.dispose();
      renderer.dispose();
      coordinator.dispose();
      background.dataset.rendererState = 'disposed';
      background.dataset.rendererRunning = 'false';
      hero.dataset.heroMotionState = 'disposed';
      hero.dataset.heroMotionRunning = 'false';
      if (activeController === controller) activeController = null;
    },
  };

  return controller;
}

export function initHeroMotion(): HeroMotionController | null {
  if (activeController) return activeController;
  const controller = createHeroMotion();
  if (controller) {
    activeController = controller;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('lunes:motion-ready', {
          detail: { coordinator: controller.coordinator },
        }),
      );
    }
  }
  return controller;
}

/** Access the live controller for future mascot/rig integration without a global. */
export function getHeroMotion(): HeroMotionController | null {
  return activeController;
}

/** Tear down the active controller (used by integration tests and route swaps). */
export function disposeHeroMotion(): void {
  activeController?.dispose();
}

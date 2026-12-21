import { billingLabels } from './data';

export function initPricingBilling(): void {
  const selector = document.querySelector<HTMLElement>('[data-billing-selector]');
  if (!selector) return;
  const pill = selector.querySelector<HTMLElement>('.billing-pill');
  const buttons = [...selector.querySelectorAll<HTMLButtonElement>('button[data-period]')];
  let chosen: keyof typeof billingLabels = 'Monthly';
  const align = (instant = false): void => {
    const button = buttons.find((candidate) => candidate.dataset.period === chosen);
    if (!button || !pill) return;
    pill.style.transitionDuration = instant || document.documentElement.dataset.motionPaused === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off' ? '0ms' : '420ms';
    pill.style.width = `${button.offsetWidth}px`;
    pill.style.left = `${button.offsetLeft}px`;
  };
  const choose = (period: keyof typeof billingLabels): void => {
    chosen = period;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.period === chosen));
    for (const label of document.querySelectorAll<HTMLElement>('[data-billing]')) label.textContent = billingLabels[chosen];
    align();
  };
  for (const button of buttons) button.addEventListener('click', () => choose(button.dataset.period as keyof typeof billingLabels));
  const resizeObserver = new ResizeObserver(() => align(true));
  resizeObserver.observe(selector);
  document.fonts.ready.then(() => align(true));
  align(true);
}

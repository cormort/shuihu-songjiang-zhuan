/**
 * One tooltip for everything that carries `data-tip`: on hover, keyboard focus, or a long press of a finger.
 * Native `title` never shows on tablets, hence this.
 */
export function initTooltips() {
  const tip = document.createElement('div');
  tip.id = 'tooltip';
  tip.className = 'tooltip';
  tip.setAttribute('role', 'tooltip');
  tip.setAttribute('popover', 'manual'); // the top layer, so it also shows over an open <dialog>
  tip.hidden = true;
  document.body.appendChild(tip);

  let anchor: HTMLElement | null = null;
  let timer = 0;
  let longPressed = false;

  const find = (e: Event) => (e.target instanceof Element ? e.target.closest<HTMLElement>('[data-tip]') : null);

  const hide = () => {
    window.clearTimeout(timer);
    anchor?.removeAttribute('aria-describedby');
    anchor = null;
    if (!tip.hidden) tip.hidePopover?.();
    tip.hidden = true;
  };

  const show = (el: HTMLElement) => {
    hide();
    if (!el.isConnected || !el.dataset.tip) return;
    anchor = el;
    el.setAttribute('aria-describedby', tip.id);
    tip.textContent = el.dataset.tip;
    tip.style.left = '0'; // or its old place would squeeze the width measured below
    tip.hidden = false;
    tip.showPopover?.();
    const r = el.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = tip;
    const below = r.bottom + 8 + h <= window.innerHeight;
    tip.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    tip.style.top = `${below ? r.bottom + 8 : Math.max(8, r.top - h - 8)}px`;
  };

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = find(e);
    if (el && el === anchor) return;
    hide();
    if (el) timer = window.setTimeout(() => show(el), 250);
  });
  document.documentElement.addEventListener('pointerleave', hide);

  document.addEventListener(
    'pointerdown',
    (e) => {
      hide();
      longPressed = false;
      const el = find(e);
      if (!el || e.pointerType === 'mouse') return;
      timer = window.setTimeout(() => {
        longPressed = true;
        show(el);
      }, 450);
    },
    true,
  );
  for (const type of ['pointerup', 'pointercancel']) {
    document.addEventListener(type, () => window.clearTimeout(timer), true);
  }
  // Reading the tip with a long press must not also press the button
  document.addEventListener(
    'click',
    (e) => {
      if (!longPressed) return;
      longPressed = false;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );

  document.addEventListener('focusin', (e) => {
    const el = find(e);
    if (el?.matches(':focus-visible')) show(el);
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('keydown', hide, true);
  document.addEventListener('scroll', hide, true);
}

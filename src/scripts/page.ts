// Page behaviour: the services slider, the header (section links, sheet number, progress bar)
// and the copy-address buttons. The page works without it; the drawing is in model.ts.

export const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T | null =>
  root.querySelector<T>(selector);
export const $$ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T[] => [
  ...root.querySelectorAll<T>(selector),
];
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
/** Whether the visitor asks for less motion. Read each time, so changing the setting needs no reload. */
export const reduced = () => reducedQuery.matches;

export const sheets = $$('.sheet');
export const slides = $$('.slide');
/** Everything in the Work section that belongs to a role; `data-step` is its step on the staircase. */
export const steps = $$('[data-step]');

/** What is on screen now. The drawing reads this to choose its figure. */
export const state = { sheet: 0, slide: 0, step: Math.max(0, ...steps.map((el) => Number(el.dataset.step))) };

const scrambling = new WeakMap<Element, number>();
/** Settle a label into place from random letters. */
export function scramble(el: Element | null, text: string): void {
  if (!el) return;
  clearInterval(scrambling.get(el));
  if (reduced()) {
    el.textContent = text;
    return;
  }
  const pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+-[]';
  const total = 16;
  let f = 0;
  const timer = window.setInterval(() => {
    f++;
    const settled = Math.floor((text.length * f) / total);
    let out = text.slice(0, settled);
    for (let i = settled; i < text.length; i++) out += text[i] === ' ' ? ' ' : pool[(Math.random() * pool.length) | 0];
    el.textContent = f >= total ? text : out;
    if (f >= total) clearInterval(timer);
  }, 28);
  scrambling.set(el, timer);
}

function initSlider(): void {
  const track = $('#slides');
  const rail = $('.rail');
  const prev = $('#prev');
  const next = $('#next');
  if (!track || !rail || !prev || !next || !slides.length) return;
  const tabs = $$('.rail__tab');
  const caption = $('#svcCap');
  const orb = $('#orb');
  const last = slides.length - 1;
  const leftOf = (i: number) => slides[i]!.offsetLeft - slides[0]!.offsetLeft;

  function show(i: number): void {
    if (i === state.slide) return;
    state.slide = i;
    const { figno = '', cap = '', code = '', alt = '' } = slides[i]!.dataset;
    tabs.forEach((tab, k) => (k === i ? tab.setAttribute('aria-current', 'true') : tab.removeAttribute('aria-current')));
    // aria-disabled, not disabled: a disabled button drops the keyboard focus it holds.
    prev!.setAttribute('aria-disabled', String(i === 0));
    next!.setAttribute('aria-disabled', String(i === last));
    const count = $('#cnt');
    if (count) count.textContent = `0${i + 1}`;
    if (orb) orb.textContent = i === last ? '\u2190' : '\u2192';
    if (caption) {
      const number = $('b', caption);
      const description = $('.vh', caption);
      if (number) number.textContent = figno;
      if (description) description.textContent = alt;
      scramble($('#svcCode', caption), code);
      scramble($('.cap', caption), cap);
    }
    // Keep a link to the service on screen in the address bar.
    window.history.replaceState(window.history.state, '', `#${slides[i]!.id}`);
  }

  function go(i: number): void {
    const target = clamp(i, 0, last);
    // If the reader is deep inside a slide, bring the top of the next one back under the rail.
    if (track!.getBoundingClientRect().top < rail!.getBoundingClientRect().bottom - 4)
      track!.scrollIntoView({ behavior: 'instant', block: 'start' });
    track!.scrollTo({ left: leftOf(target), behavior: reduced() ? 'instant' : 'smooth' });
    // Keep the focus on the current tab when the arrow keys are used from the rail.
    if (tabs.includes(document.activeElement as HTMLElement)) tabs[target]?.focus({ preventScroll: true });
  }

  track.addEventListener(
    'scroll',
    () => {
      let best = 0;
      let gap = Infinity;
      slides.forEach((_, k) => {
        const distance = Math.abs(leftOf(k) - track.scrollLeft);
        if (distance < gap) {
          gap = distance;
          best = k;
        }
      });
      show(best);
      changed();
    },
    { passive: true },
  );
  tabs.forEach((tab, k) => tab.addEventListener('click', () => go(k)));
  prev.addEventListener('click', () => go(state.slide - 1));
  next.addEventListener('click', () => go(state.slide + 1));
  orb?.addEventListener('click', () => go(state.slide === last ? 0 : state.slide + 1));
  for (const el of [track, rail]) {
    el.addEventListener('keydown', (event) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      go(state.slide + step);
    });
  }

  // After a reload the browser restores the page's scroll position but not the slider's.
  const linked = slides.findIndex((slide) => `#${slide.id}` === location.hash);
  if (linked > 0) track.scrollTo({ left: leftOf(linked), behavior: 'instant' });
}

function initCopy(): void {
  for (const button of $$<HTMLButtonElement>('[data-copy]')) {
    const { copy = '', copied = '', selected = '', copiedLong = '', selectedLong = '' } = button.dataset;
    const words = button.textContent;
    let timer = 0;
    button.addEventListener('click', async () => {
      let ok = true;
      try {
        await navigator.clipboard.writeText(copy);
      } catch {
        ok = false;
        const address = $('.addr', button.parentElement ?? document);
        if (address) getSelection()?.selectAllChildren(address);
      }
      const status = $('[role="status"]', button.parentElement ?? document);
      // Keep the button's width, so nothing beside it moves while the label changes.
      button.style.minWidth = `${button.offsetWidth}px`;
      button.textContent = ok ? copied : selected;
      if (status) status.textContent = ok ? copiedLong : selectedLong;
      const reset = () => {
        button.textContent = words;
        button.style.minWidth = '';
        if (status) status.textContent = '';
      };
      clearTimeout(timer);
      // After a failure there is still something to do, so the message stays until they move on.
      if (ok) timer = window.setTimeout(reset, 2600);
      else button.addEventListener('blur', reset, { once: true });
    });
  }
}

const listeners: (() => void)[] = [];
/** Run `fn` when the page scrolls, resizes or shows another service. */
export const onChange = (fn: () => void) => listeners.push(fn);
function changed(): void {
  for (const fn of listeners) fn();
}

function initHeader(): void {
  const links = $$<HTMLAnchorElement>('.nav li a');
  const sheetNo = $('#sheetNo');
  const bar = $('#bar');
  const band = $('#websites');

  function track(): void {
    const height = innerHeight;
    let current = 0;
    sheets.forEach((sheet, i) => {
      if (sheet.getBoundingClientRect().top <= height * 0.5) current = i;
    });
    state.sheet = current;
    const sheet = sheets[current];
    // The websites band sits between two sheets and has its own nav link.
    const line = 192;
    const box = band?.getBoundingClientRect();
    const shown = band && box && box.top <= line && box.bottom > line ? band : sheet;
    const open = shown?.id;
    if (sheetNo && shown?.dataset.sheet) sheetNo.textContent = shown.dataset.sheet;
    for (const link of links) {
      if (link.hash === `#${open}`) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }

    const range = document.documentElement.scrollHeight - height;
    if (bar) bar.style.transform = `scaleX(${range > 0 ? clamp(scrollY / range, 0, 1) : 0})`;

    if (sheet?.id === 'work') {
      let active = steps[0];
      for (const el of steps) if (el.getBoundingClientRect().top <= height * 0.55) active = el;
      state.step = Number(active?.dataset.step ?? state.step);
      for (const el of steps) el.classList.toggle('is-active', el === active);
    }
    changed();
  }
  addEventListener('scroll', track, { passive: true });
  addEventListener('resize', track);
  track();
}

export function initPage(): void {
  initSlider();
  initCopy();
  if (sheets.length) initHeader();
}

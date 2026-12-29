/** A dialog that can be moved, and tabs. */

/** How far a window may be moved from where it is, so that it stays inside the page. `box` is its place without any move. */
export function keepInside({ x, y }, box, page, gap = 8) {
  const fit = (move, start, size, room) => {
    const least = gap - start;
    const most = room - gap - size - start;
    // A window larger than the page keeps its start in view.
    return Math.max(least, Math.min(move, Math.max(least, most)));
  };
  return { x: fit(x, box.left, box.width, page.width), y: fit(y, box.top, box.height, page.height) };
}

const STEP = 24;
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Move `dialog` by dragging `bar`, or with the arrow keys while `grip` has the focus. */
export function makeMovable(dialog, bar, grip) {
  let at = { x: 0, y: 0 };
  const move = (to) => {
    const now = dialog.getBoundingClientRect();
    const box = { left: now.left - at.x, top: now.top - at.y, width: now.width, height: now.height };
    at = keepInside(to, box, { width: document.documentElement.clientWidth, height: innerHeight });
    dialog.style.translate = `${at.x}px ${at.y}px`;
  };
  bar.addEventListener('pointerdown', (down) => {
    if (down.button || (down.target.closest('button') && !grip.contains(down.target))) return;
    const from = { x: at.x - down.clientX, y: at.y - down.clientY };
    const drag = (event) => move({ x: from.x + event.clientX, y: from.y + event.clientY });
    const end = () => {
      bar.removeEventListener('pointermove', drag);
      bar.classList.remove('moving');
    };
    bar.setPointerCapture(down.pointerId);
    bar.classList.add('moving');
    bar.addEventListener('pointermove', drag);
    bar.addEventListener('lostpointercapture', end, { once: true });
  });
  grip.addEventListener('keydown', (event) => {
    const way = ARROWS[event.key];
    if (!way) return;
    event.preventDefault();
    move({ x: at.x + way[0] * STEP, y: at.y + way[1] * STEP });
  });
  addEventListener('resize', () => { if (dialog.open) move(at); });
}

/** The tab to go to for a key, or -1. */
export function tabFor(key, current, count) {
  if (key === 'ArrowRight') return (current + 1) % count;
  if (key === 'ArrowLeft') return (current + count - 1) % count;
  return { Home: 0, End: count - 1 }[key] ?? -1;
}

/** Make the tabs in `list` work. Returns a function that shows the tab with an id. */
export function makeTabs(list) {
  const tabs = [...list.querySelectorAll('[role=tab]')];
  const show = (id) => {
    for (const tab of tabs) {
      const on = tab.id === id;
      tab.ariaSelected = String(on);
      tab.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      // Panels keep their room, so that the window does not change its size.
      panel.classList.toggle('off', !on);
      if (on) panel.parentElement.scrollTop = 0;
    }
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => show(tab.id));
    tab.addEventListener('keydown', (event) => {
      const next = tabFor(event.key, i, tabs.length);
      if (next < 0) return;
      event.preventDefault();
      show(tabs[next].id);
      tabs[next].focus();
    });
  });
  show(tabs[0].id);
  return show;
}

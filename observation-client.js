// The same viewing mode for the aquarium, savanna, and crossing.
export function connectObservationWatch(root) {
  const enter = root.querySelector('[data-watch-enter]');
  const exit = root.querySelector('[data-watch-exit]');
  let active = false;
  let returnY = 0;

  function setWatch(value) {
    if (active === value) return;
    active = value;
    if (value) returnY = window.scrollY;
    root.classList.toggle('observation-watching', value);
    document.body.classList.toggle('observation-view-only', value);
    enter.setAttribute('aria-pressed', String(value));
    exit.hidden = !value;
    if (value) {
      exit.focus({preventScroll:true});
    } else {
      window.scrollTo(0, returnY);
      enter.focus({preventScroll:true});
    }
  }

  enter.addEventListener('click', () => setWatch(true));
  exit.addEventListener('click', () => setWatch(false));
  document.addEventListener('keydown', event => {
    if (active && !event.defaultPrevented && event.key === 'Escape') {
      event.preventDefault();
      setWatch(false);
    }
  });
}

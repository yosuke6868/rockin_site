const links = [...document.querySelectorAll('[data-season]')];
const panels = [...document.querySelectorAll('.season')];

function seasonalKey(month) {
  if (month < 3 || month === 12) return 'winter';
  if (month < 6) return 'spring';
  return month < 9 ? 'summer' : 'autumn';
}
const month = Number(new Intl.DateTimeFormat('en-US', {month:'numeric', timeZone:'Asia/Tokyo'}).format(new Date()));
const current = seasonalKey(month);

function select(key) {
  for (const panel of panels) panel.hidden = panel.id !== 'season-' + key;
  for (const link of links) {
    if (link.dataset.season === key) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}
function fromLocation() {
  const match = links.find(link => link.hash === location.hash);
  if (match) select(match.dataset.season);
  return Boolean(match);
}
if (!fromLocation()) select(current);
for (const link of links) {
  link.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    select(link.dataset.season);
  });
}
window.addEventListener('popstate', () => { if (!fromLocation()) select(current); });
window.addEventListener('hashchange', fromLocation);

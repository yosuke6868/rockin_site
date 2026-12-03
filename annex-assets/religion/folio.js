(() => {
  const dialog = document.querySelector('.folio-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const links = [...document.querySelectorAll('[data-view]')];
  const image = dialog.querySelector('#slide-img');
  const title = dialog.querySelector('#slide-title');
  const note = dialog.querySelector('#slide-note');
  const count = dialog.querySelector('#slide-count');
  const close = dialog.querySelector('[data-close]');
  const back = dialog.querySelector('[data-step="-1"]');
  const forward = dialog.querySelector('[data-step="1"]');
  let index = 0;

  function show(next) {
    index = Math.max(0, Math.min(next, links.length - 1));
    const link = links[index];
    const figure = link.closest('figure');
    const chapter = figure.closest('section').querySelector('h2').textContent;
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    title.textContent = figure.querySelector('h3').textContent;
    note.textContent = figure.querySelector('figcaption p').textContent;
    count.textContent = chapter + '　' + (index + 1) + ' / ' + links.length;
    back.disabled = index === 0;
    forward.disabled = index === links.length - 1;
  }

  links.forEach((link, position) => link.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(position);
    dialog.showModal();
    close.focus();
  }));
  close.addEventListener('click', () => dialog.close());
  back.addEventListener('click', () => show(index - 1));
  forward.addEventListener('click', () => show(index + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog && (event.clientX < dialog.getBoundingClientRect().left ||
        event.clientX > dialog.getBoundingClientRect().right || event.clientY < dialog.getBoundingClientRect().top ||
        event.clientY > dialog.getBoundingClientRect().bottom)) dialog.close();
  });
})();

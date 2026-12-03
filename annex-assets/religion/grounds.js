(() => {
  const pins = [...document.querySelectorAll('[data-place]')];
  const places = [...document.querySelectorAll('.place')];

  function showPlace() {
    const current = pins.find(pin => pin.hash === location.hash) || pins[0];
    for (const pin of pins) {
      if (pin.hash === current.hash) pin.setAttribute('aria-current', 'location');
      else pin.removeAttribute('aria-current');
    }
    for (const place of places) place.hidden = '#' + place.id !== current.hash;
  }
  showPlace();
  for (const pin of pins) {
    pin.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== pin.hash) history.pushState(null, '', pin.hash);
      showPlace();
    });
  }
  window.addEventListener('popstate', showPlace);
  window.addEventListener('hashchange', showPlace);

  const phases = [
    [0, '新月', '空の暗い晩には、戸口の一灯を早めにともします。'],
    [4, '三日月', '細い光を見つけたら、帳面の余白にひと筆。'],
    [8, '上弦の月', '半分の月が、水盤に映るころです。'],
    [13, '満ちる月', '縁側を掃いて、月待ちの席を整えます。'],
    [15, '満月', '庭の縁に、誰かのための席をひとつ。'],
    [20, '欠ける月', '帰り道に振り返ると、屋根の上に遅い月が見えます。'],
    [23, '下弦の月', '夜明けの半月を、書庫の窓から眺めます。'],
    [28, '明け方の細月', '明け方の細い月を、ひと月の末尾に描きます。'],
    [29, '新月', '新しい帳面の表紙を開く夜です。']
  ];
  const slider = document.querySelector('#moon-age');
  const orb = document.querySelector('.orb');
  function showMoon() {
    const day = Number(slider.value);
    const [, name, custom] = phases.find(([end]) => day <= end);
    orb.style.backgroundPosition = (day % 6) * 20 + '% ' + Math.floor(day / 6) * 25 + '%';
    orb.setAttribute('aria-label', name + 'の形');
    document.querySelector('#phase-name').textContent = name;
    document.querySelector('#phase-day').textContent = (day + 1) + '日目';
    document.querySelector('#phase-custom').textContent = custom;
    slider.setAttribute('aria-valuetext', (day + 1) + '日目、' + name);
  }
  slider.disabled = false;
  slider.addEventListener('input', showMoon);
  showMoon();
})();

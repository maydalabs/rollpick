// Local app preview. The film strip only uses the supplied demo photographs.
(() => {
  'use strict';
  const frames = [
    ['media/01.jpg', 'Crouching before takeoff'],
    ['media/02.jpg', 'Starting to rise'],
    ['media/03.jpg', 'Popping the tail of the board'],
    ['media/04.jpg', 'Lifting off, board tilted upwards'],
    ['media/05.jpg', 'At the peak of the jump, arms spread'],
    ['media/06.jpg', 'Floating above the ramp'],
    ['media/07.jpg', 'Descending with the board level'],
    ['media/08.jpg', 'Wheels just above the ground'],
    ['media/09.jpg', 'Touching down'],
    ['media/10.jpg', 'Crouching into the landing'],
    ['media/11.jpg', 'Straightening up on the board'],
    ['media/12.jpg', 'Rolling away']
  ];
  const svg = path => '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' + path + '</svg>';
  const icons = {
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    burst: svg('<path d="M2 8v8M6 6v12"/><rect x="10" y="4" width="12" height="16" rx="2"/>'),
    next: svg('<path d="M4 12h16M14 6l6 6-6 6"/>'),
    check: svg('<path d="M4 12l5 5L20 6"/>'),
    grid: svg('<path d="M4 4h6v6H4zM4 14h6v6H4zM14 4h6v6h-6zM14 14h6v6h-6z"/>'),
    star: svg('<path d="M12 2l3 6.6 7 .9-5.2 5 1.5 7-6.3-3.6-6.3 3.6 1.5-7-5.2-5 7-.9z"/>'),
    download: svg('<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>'),
    replay: svg('<path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>')
  };
  const number = i => String(i + 1).padStart(2, '0');
  const photo = (i, decorative = false) => '<img width="370" height="346" src="' + frames[i][0] + '" alt="' +
    (decorative ? '' : 'Shot ' + number(i) + '. ' + frames[i][1]) + '">';
  const dialog = document.createElement('dialog');
  dialog.id = 'tryRoll';
  dialog.setAttribute('aria-labelledby', 'rpTitle');
  dialog.setAttribute('aria-describedby', 'rpHint');
  dialog.innerHTML = `
    <div class="rpBar">
      <span class="rpLogo">${icons.burst}Rollpick</span>
      <span class="rpMeter"></span>
      <button type="button" data-rp="close" class="rpX" aria-label="Close Rollpick">${icons.close}</button>
    </div>
    <div id="rpPage"></div>`;
  const page = dialog.querySelector('#rpPage');
  const meter = dialog.querySelector('.rpMeter');
  document.body.append(dialog);
  let opener, pick;
  const sheet = () => '<div class="rpSheet" role="group" aria-label="Skateboard burst, 12 shots">' +
    frames.map((_, i) => `<button type="button" data-rp="pick" data-index="${i}">
      ${photo(i)}<span aria-hidden="true">${number(i)}</span></button>`).join('') + '</div>';
  const print = (step, i) => `
    <div class="rpPrint">
      ${step === 1 ? '<div class="rpBack">' + photo(1, true) + '</div><div class="rpBack">' + photo(8, true) + '</div>' : ''}
      <div class="rpFront">
        ${photo(i)}
        <div class="rpCaption" aria-hidden="true">
          <span>${step === 1 ? 'BURST 01' : 'SHOT ' + number(i)}</span>
          <span class="rpStrip">${frames.map((_, n) => '<i' + (i === n ? ' class="rpHere"' : '') + '></i>').join('')}</span>
          <span>${step === 1 ? '12 SHOTS' : '01 — 12'}</span>
        </div>
        ${step === 4 ? '<span class="rpSeal">' + icons.star + '</span>' : ''}
      </div>
    </div>`;
  const btn = (action, label, icon, secondary = false) =>
    `<button type="button" class="${secondary ? 'rpAlt' : 'rpAction'}" data-rp="${action}">${icon}${label}</button>`;

  function render(step, refocus = false) {
    if (step === 1) pick = 4;
    const title = ['One jump. 12 shots.', 'Pick your favorite.', 'Keep shot ' + number(pick) + '?', 'Shot ' + number(pick) + ' kept.'][step - 1];
    const hint = ['Try a sample burst. Your photos stay private.', 'Choose one frame to see it up close.',
      'Just this frame. The other 11 stay untouched.', 'Download a copy before closing or replaying.'][step - 1];
    dialog.dataset.step = step;
    meter.textContent = step === 4 ? 'DONE' : 'STEP ' + step + ' / 3';
    let controls;
    if (step === 1) controls = btn('open', 'Open burst', icons.next);
    if (step === 2) controls = '';
    if (step === 3) controls = btn('keep', 'Keep this shot', icons.check) + btn('change', 'Pick another', icons.grid, true);
    if (step === 4) {
      controls = `<a class="rpAction" href="${frames[pick][0]}" download="Rollpick-${number(pick)}.jpg">${icons.download}Download JPEG</a>
        <div class="rpPair">${btn('replay', 'Replay', icons.replay, true)}${btn('close', 'Done', icons.check, true)}</div>`;
    }
    page.innerHTML = `<h2 id="rpTitle" tabindex="-1" aria-describedby="rpHint">${title}</h2>
      <p id="rpHint">${hint}</p>${step === 2 ? sheet() : print(step, pick)}${controls}`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    const target = refocus ? page.querySelector('[data-index="' + pick + '"]') : page.querySelector('#rpTitle');
    target.focus({ preventScroll: !refocus });
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-try]');
    if (!button || dialog.open) return;
    event.preventDefault();
    opener = button;
    render(1);
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
      return;
    }
    const button = event.target.closest('[data-rp]');
    if (!button) return;
    switch (button.dataset.rp) {
      case 'close': dialog.close(); break;
      case 'open': render(2); break;
      case 'pick': pick = Number(button.dataset.index); render(3); break;
      case 'change': render(2, true); break;
      case 'keep': render(4); break;
      case 'replay': render(1); break;
    }
  });
  dialog.addEventListener('close', () => {
    page.replaceChildren();
    pick = undefined;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  });
})();

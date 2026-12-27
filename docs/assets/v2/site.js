const local = (en, es) => document.documentElement.lang === "es" ? es : en;
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const frames = all('.frames li');
const labels = frames.map(frame => frame.querySelector('span').textContent);
const rowButtons = all('[data-row]');
const playback = all('[data-play]');
const tabs = all('[role=tab]');
let frameIndex = 0;
let playing = !reducedMotion.matches;
let timer;

function showFrame() {
  for (const [index, frame] of frames.entries()) frame.classList.toggle('now', frameIndex === index);
  $('.play').style.setProperty('--i', frameIndex);
  $('.punch').style.setProperty('--i', frameIndex);
}

function syncPlayback() {
  clearInterval(timer);
  for (const button of playback) button.textContent = playing ? local("Pause", "Pausar") : local("Play", "Reproducir");
  $('.play p').textContent = playing ? local("Playing", "En marcha") : local("Paused", "En pausa");
  if (playing && !document.hidden) {
    timer = setInterval(() => {
      frameIndex = (frameIndex + 1) % frames.length;
      showFrame();
    }, 125);
  }
}

for (const button of rowButtons) {
  button.onclick = () => {
    const fixed = button.dataset.row === 'after';
    $('.bench').classList.toggle('fixed', fixed);
    for (const [i, frame] of frames.entries()) {
      const redrawn = labels[i] !== local("Good", "Bien");
      frame.classList.toggle('bad', redrawn && !fixed);
      frame.querySelector('span').textContent = fixed && redrawn ? local("Drawn again", "Redibujado") : labels[i];
    }
    for (const other of rowButtons) other.setAttribute('aria-pressed', other === button);
  };
}

for (const button of playback) {
  button.onclick = () => {
    playing = !playing;
    syncPlayback();
  };
}
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    playing = false;
    syncPlayback();
  }
});
document.addEventListener('visibilitychange', syncPlayback);
showFrame();
syncPlayback();

function showJob(selected) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', active);
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  }
}

for (const [index, tab] of tabs.entries()) {
  tab.onclick = () => showJob(tab);
  tab.onkeydown = event => {
    const delta = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1}[event.key];
    if (!delta) return;
    event.preventDefault();
    const next = tabs[(index + delta + tabs.length) % tabs.length];
    showJob(next);
    next.focus();
  };
}

$('#theme-toggle').onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
};

for (const button of all('.install-command')) {
  button.onclick = async () => {
    const label = button.querySelector('b');
    const code = button.querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      label.textContent = local("Copied", "Copiado");
      $('.sr').textContent = local("Command copied", "Comando copiado");
    } catch {
      window.getSelection().selectAllChildren(code);
      label.textContent = local("Copy manually", "Copiar a mano");
      $('.sr').textContent = local("Select and copy the command manually.", "Seleccioná y copiá el comando a mano.");
    }
    setTimeout(() => { label.textContent = local("Copy", "Copiar"); }, 1800);
  };
}

// Comportamento comum dos jogos: modo claro/escuro, tela inicial e chave da publicidade.
// Fonte única; `node tools/apply-theme.mjs` embute este arquivo no <head> de cada <pasta>/index.html.
const THEME_KEY = 'cnn-jogos:theme';
// Publicidade desligada por enquanto. Para religar: true aqui + ads.enabled nos *_CONFIG dos jogos.
const ADS_ENABLED = false;

const LEAVE_MSG = 'Quer mesmo sair do jogo?';
function confirmLeave(confirmFn) {
  try { return !!confirmFn(LEAVE_MSG); } catch (e) { return false; }
}

function resolveTheme(saved, prefersDark) {
  if (saved === 'dark' || saved === 'light') return saved;
  return prefersDark ? 'dark' : 'light';
}
function nextTheme(current) { return current === 'dark' ? 'light' : 'dark'; }
function readSavedTheme(storage) {
  try { return storage.getItem(THEME_KEY); } catch (e) { return null; }
}
function saveTheme(storage, theme) {
  try { storage.setItem(THEME_KEY, theme); } catch (e) { /* storage bloqueado: a escolha vale só nesta visita */ }
}

if (typeof document !== 'undefined') {
  (function () {
    const root = document.documentElement;
    let storage = null;
    try { storage = window.localStorage; storage.getItem(THEME_KEY); } catch (e) { storage = null; }
    const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    let choice = storage ? readSavedTheme(storage) : null;
    let theme = resolveTheme(choice, !!(mq && mq.matches));

    function paint() {
      root.dataset.theme = theme;
      root.dataset.ads = ADS_ENABLED ? 'on' : 'off';
      for (const btn of document.querySelectorAll('[data-theme-toggle]')) {
        btn.textContent = theme === 'dark' ? '\u2600' : '\u263E';
        btn.setAttribute('aria-label', theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro');
      }
    }
    function apply(next) {
      if (next === theme) return;
      theme = next;
      paint();
      window.dispatchEvent(new Event('cnn-themechange'));
    }

    window.CNNTheme = {
      current() { return theme; },
      toggle() {
        choice = nextTheme(theme);
        if (storage) saveTheme(storage, choice);
        apply(choice);
      },
      color(name) { return getComputedStyle(root).getPropertyValue(name).trim(); },
    };

    function resync() {
      choice = storage ? readSavedTheme(storage) : null;
      apply(resolveTheme(choice, !!(mq && mq.matches)));
      paint();
    }
    window.addEventListener('pageshow', e => { if (e.persisted) resync(); });
    window.addEventListener('storage', e => { if (e.key === THEME_KEY || e.key === null) resync(); });

    if (mq) {
      const onSystem = e => { if (choice !== 'dark' && choice !== 'light') apply(resolveTheme(null, e.matches)); };
      if (mq.addEventListener) mq.addEventListener('change', onSystem);
      else if (mq.addListener) mq.addListener(onSystem);
    }

    window.CNNStart = {
      init(onLocal) {
        const dlg = document.getElementById('start-screen');
        if (!dlg) { onLocal(); return; }
        const local = document.getElementById('btn-local');
        const online = document.getElementById('btn-online');
        if (online) online.disabled = true;
        let started = false;
        dlg.addEventListener('cancel', e => e.preventDefault());
        // Esc repetido pode fechar o dialog (cancel não cancelável): reabre até o jogo iniciar.
        dlg.addEventListener('close', () => { if (!started) { dlg.showModal(); if (local) local.focus(); } });
        if (local) local.addEventListener('click', () => {
          if (started) return;
          started = true;
          dlg.close();
          onLocal();
        });
        if (!dlg.open) dlg.showModal();
        if (local) local.focus();
      },
    };

    paint();
    function bind() {
      for (const btn of document.querySelectorAll('[data-theme-toggle]')) btn.addEventListener('click', () => window.CNNTheme.toggle());
      for (const link of document.querySelectorAll('.back-link--header')) {
        link.addEventListener('click', e => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
          if (!confirmLeave(window.confirm.bind(window))) e.preventDefault();
        });
      }
      paint();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
    else bind();
  })();
}

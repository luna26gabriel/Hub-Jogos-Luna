// Comportamento comum dos jogos: modo claro/escuro, tela inicial e chave da publicidade.
// Fonte única; `node tools/apply-theme.mjs` embute este arquivo no <head> de cada <pasta>/index.html.
const THEME_KEY = 'luna-jogos:theme';
// Publicidade desligada por enquanto. Para religar: true aqui + ads.enabled nos *_CONFIG dos jogos.
const ADS_ENABLED = false;

const LEAVE_MSG = 'Quer mesmo sair do jogo?';
// Clique que abre em outra aba/janela (Ctrl/Cmd/Shift ou botão do meio) não sai do jogo: não pergunta.
function isNewTabClick(e) { return !!(e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0); }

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
      window.dispatchEvent(new Event('luna-themechange'));
    }

    window.LunaTheme = {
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

    window.LunaStart = {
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

    // Modal "Quer mesmo sair do jogo?" no estilo do site (no lugar do confirm do navegador).
    // Aberto, ele conta como dialog[open]: os jogos que param o tempo com modal aberto param aqui também.
    // Os jogos ouvem 'luna-leaveprompt' para pausar o que não para sozinho (ex.: Cobrinha).
    let leaveDlg = null, leaveHref = null, leaveFrom = null;
    function leaveDialog() {
      if (leaveDlg) return leaveDlg;
      const dlg = document.createElement('dialog');
      dlg.id = 'leave-dialog';
      dlg.className = 'leave-dialog';
      dlg.setAttribute('aria-labelledby', 'leave-title');
      dlg.innerHTML = '<div class="leave-body"><p id="leave-title" class="leave-msg"></p>' +
        '<div class="leave-actions"><button type="button" class="btn-sec" data-leave="stay">Cancelar</button>' +
        '<button type="button" class="btn-main" data-leave="go">Sair</button></div></div>';
      dlg.querySelector('.leave-msg').textContent = LEAVE_MSG;
      dlg.querySelector('[data-leave="stay"]').addEventListener('click', () => dlg.close());
      dlg.querySelector('[data-leave="go"]').addEventListener('click', () => {
        const href = leaveHref;
        leaveFrom = null;
        dlg.close();
        if (href) window.location.href = href;
      });
      dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }); // clique fora = Cancelar
      dlg.addEventListener('close', () => { if (leaveFrom && leaveFrom.focus) leaveFrom.focus(); leaveFrom = null; });
      document.body.appendChild(dlg);
      leaveDlg = dlg;
      return dlg;
    }
    function askLeave(link) {
      const dlg = leaveDialog();
      if (dlg.open) return;
      leaveHref = link.href;
      leaveFrom = link;
      window.dispatchEvent(new Event('luna-leaveprompt'));
      dlg.showModal();
      dlg.querySelector('[data-leave="stay"]').focus();
    }

    paint();
    function bind() {
      for (const btn of document.querySelectorAll('[data-theme-toggle]')) btn.addEventListener('click', () => window.LunaTheme.toggle());
      for (const link of document.querySelectorAll('.back-link--header')) {
        link.addEventListener('click', e => {
          if (isNewTabClick(e)) return;
          e.preventDefault();
          askLeave(link);
        });
      }
      paint();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
    else bind();
  })();
}

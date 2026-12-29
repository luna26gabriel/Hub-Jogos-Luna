// Comportamento comum dos jogos: modo claro/escuro, tela inicial, histórico/recordes e chave da publicidade.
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

// Histórico: as últimas partidas terminadas de cada jogo, a mais recente primeiro.
// Entrada: { at, id?, level, result, detail }, com os textos já prontos para exibir.
const HISTORY_MAX = 10;
function historyKey(game) { return 'luna-' + game + ':history'; }
function isHistoryEntry(e) {
  // O teste via Date descarta também números fora do intervalo de datas.
  return !!e && typeof e.at === 'number' && !Number.isNaN(new Date(e.at).getTime()) &&
    typeof e.level === 'string' && typeof e.result === 'string' && typeof e.detail === 'string';
}
// Com id, substitui o registro da mesma partida em vez de duplicar.
function pushHistory(list, entry) {
  const rest = entry.id === undefined ? list : list.filter(e => e.id !== entry.id);
  return [entry, ...rest].slice(0, HISTORY_MAX);
}
function readHistory(storage, game) {
  try {
    const list = JSON.parse(storage.getItem(historyKey(game)));
    return Array.isArray(list) ? list.filter(isHistoryEntry).slice(0, HISTORY_MAX) : [];
  } catch (e) { return []; }
}
function writeHistory(storage, game, list) {
  try { storage.setItem(historyKey(game), JSON.stringify(list)); } catch (e) { /* storage bloqueado: o histórico vale só nesta visita */ }
}
function formatDay(ms) {
  const d = new Date(ms);
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
}

// Regras: abrem sozinhas ao começar o jogo; fechadas, só voltam a abrir sozinhas depois deste prazo.
const RULES_DAYS = 30;
function rulesKey(game) { return 'luna-' + game + ':rules-closed'; }
function rulesDue(storage, game, now) {
  let closed = null;
  try { closed = storage.getItem(rulesKey(game)); } catch (e) { /* storage bloqueado: mostra */ }
  const age = closed ? now - Number(closed) : NaN;
  // Data inválida ou no futuro (relógio do aparelho mudou) não pode esconder as regras para sempre.
  return !(age >= 0 && age < RULES_DAYS * 86400000);
}
function saveRulesClosed(storage, game, now) {
  try { storage.setItem(rulesKey(game), String(now)); } catch (e) { /* storage bloqueado: abre de novo na próxima visita */ }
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

    // Histórico: relido do storage a cada partida (outra aba pode ter gravado). A lista em memória vale com storage bloqueado.
    let game = null, history = [];
    window.LunaHistory = {
      add({ id, level = '', result = '', detail = '' }) {
        if (!game) return;
        const entry = { at: Date.now(), level, result, detail };
        if (id !== undefined) entry.id = id;
        history = pushHistory(storage ? readHistory(storage, game) : history, entry);
        writeHistory(storage, game, history);
      },
    };

    // Quadros Recordes e Histórico da tela inicial. Textos sempre por textContent.
    function el(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    }
    function panel(title, content) {
      const section = el('section', 'start-panel');
      section.append(el('h2', '', title), content);
      return section;
    }
    function recordList(rows) {
      const dl = el('dl', 'record-list');
      for (const [label, value] of rows) {
        const row = el('div');
        row.append(el('dt', '', label), el('dd', '', value));
        dl.append(row);
      }
      return dl;
    }
    function historyList() {
      if (!history.length) return el('p', 'history-empty', 'Nenhuma partida terminada ainda.');
      const ol = el('ol', 'history-list');
      for (const entry of history) {
        const d = new Date(entry.at);
        const day = formatDay(entry.at);
        const time = el('time', '', day);
        time.dateTime = d.getFullYear() + '-' + day.slice(3) + '-' + day.slice(0, 2);
        const li = el('li');
        li.append(time, el('span', 'h-level', entry.level), el('strong', '', entry.result), el('span', 'h-detail', entry.detail));
        ol.append(li);
      }
      return ol;
    }

    window.LunaStart = {
      // opts: { game: '<pasta>', records: () => [[rótulo, valor], ...], resume?: () => boolean }. Sem opts, não há quadros.
      // resume: há partida salva em andamento, que onLocal vai retomar.
      init(onLocal, opts) {
        if (opts) {
          game = opts.game;
          history = readHistory(storage, game);
        }
        const dlg = document.getElementById('start-screen');
        if (!dlg) { onLocal(); return; }
        const local = document.getElementById('btn-local');
        const online = document.getElementById('btn-online');
        if (online) online.disabled = true;
        try { if (local && opts && opts.resume && opts.resume()) local.textContent = 'Continuar partida'; } catch (e) { console.error(e); }
        let started = false;
        dlg.setAttribute('closedby', 'none'); // no Android, o "voltar" fecharia o menu em vez de ir ao HUB
        dlg.addEventListener('cancel', e => e.preventDefault());
        // Esc repetido pode fechar o dialog (cancel não cancelável): reabre até o jogo iniciar.
        dlg.addEventListener('close', () => { if (!started) { dlg.showModal(); if (local) local.focus(); } });
        if (local) local.addEventListener('click', () => {
          if (started) return;
          started = true;
          enterGame();
          dlg.close();
          onLocal();
        });
        if (opts) {
          const panels = el('div', 'start-panels');
          // Estatística salva inválida não pode impedir a tela inicial: fica sem o quadro Recordes.
          try { panels.append(panel('Recordes', recordList(opts.records()))); } catch (e) { console.error(e); }
          panels.append(panel('Histórico', historyList()));
          dlg.append(panels);
        }
        if (!dlg.open) dlg.showModal();
        if (local) local.focus();
        // Página recarregada durante o jogo: ela abre no menu, então desfaz o passo que o jogo tinha registrado.
        if (atGameStep()) window.history.back();
      },
    };

    // Modal de regras (#help-modal): mesmo comportamento em todos os jogos.
    window.LunaRules = {
      open() {
        const dlg = document.getElementById('help-modal');
        if (dlg.open) return;
        dlg.showModal();
        const body = dlg.querySelector('.rules-body');
        body.scrollTop = 0;
        body.focus(); // as setas rolam o texto, e um Enter segurado não fecha sem querer
      },
      // Ao começar o jogo: abre se não foi fechado no último mês.
      auto() { if (rulesDue(storage, game, Date.now())) this.open(); },
    };
    function bindRules() {
      const dlg = document.getElementById('help-modal');
      if (!dlg) return;
      const save = () => saveRulesClosed(storage, game, Date.now());
      // Grava já no clique: o evento close chega depois, e quem sai da página logo em seguida o perderia.
      const close = () => { save(); dlg.close(); };
      for (const btn of dlg.querySelectorAll('[data-close]')) btn.addEventListener('click', close);
      dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
      dlg.addEventListener('cancel', save); // Esc e o "voltar" do Android
      document.getElementById('btn-help').addEventListener('click', () => window.LunaRules.open());
    }

    // Modal de confirmação no estilo do site (no lugar do confirm do navegador).
    // Aberto, ele conta como dialog[open]: os jogos que param o tempo com modal aberto param aqui também.
    let confirmDlg = null, pending = null; // pending: { resolve, from } da pergunta em aberto
    function answer(ok) {
      if (!pending) return;
      const { resolve, from } = pending;
      pending = null;
      if (confirmDlg.open) confirmDlg.close();
      if (from && from.focus) from.focus();
      resolve(ok);
    }
    function confirmDialog() {
      if (confirmDlg) return confirmDlg;
      const dlg = document.createElement('dialog');
      dlg.id = 'leave-dialog';
      dlg.className = 'leave-dialog';
      dlg.setAttribute('aria-labelledby', 'leave-title');
      dlg.innerHTML = '<div class="leave-body"><p id="leave-title" class="leave-msg"></p>' +
        '<div class="leave-actions"><button type="button" class="btn-sec" data-leave="stay">Cancelar</button>' +
        '<button type="button" class="btn-main" data-leave="go"></button></div></div>';
      dlg.querySelector('[data-leave="stay"]').addEventListener('click', () => answer(false));
      dlg.querySelector('[data-leave="go"]').addEventListener('click', () => answer(true));
      dlg.addEventListener('click', e => { if (e.target === dlg) answer(false); }); // clique fora = Cancelar
      // Fechamento sem botão (Esc) = Cancelar. O evento chega depois: com o modal já reaberto por outra pergunta, ignora.
      dlg.addEventListener('close', () => { if (!dlg.open) answer(false); });
      document.body.appendChild(dlg);
      confirmDlg = dlg;
      return dlg;
    }
    // Já há uma pergunta aberta: a nova resolve false e a primeira continua valendo.
    function ask(message, okLabel, from = document.activeElement) {
      if (pending && confirmDlg.open) return Promise.resolve(false);
      answer(false); // fechado por Esc e o evento ainda não chegou: encerra a anterior
      const dlg = confirmDialog();
      dlg.querySelector('.leave-msg').textContent = message;
      dlg.querySelector('[data-leave="go"]').textContent = okLabel;
      return new Promise(resolve => {
        pending = { resolve, from };
        dlg.showModal();
        dlg.querySelector('[data-leave="stay"]').focus();
      });
    }
    window.LunaConfirm = { ask: (message, okLabel) => ask(message, okLabel) };

    // O menu e o jogo são a mesma página. Começar a jogar registra um passo no histórico do navegador,
    // e o "voltar" do celular desfaz esse passo: jogo → menu do jogo → HUB.
    let inGame = false, leaving = false;
    function atGameStep() { return !!(window.history.state && window.history.state.lunaGame); }
    function pushGameStep() {
      try { if (!atGameStep()) window.history.pushState({ lunaGame: true }, ''); } catch (e) { /* histórico indisponível: fica só o botão Menu */ }
    }
    function enterGame() { inGame = true; pushGameStep(); }
    // O menu abre recarregando a página. replace: sem deixar um passo repetido no histórico.
    function openMenu() { window.location.replace('index.html'); }
    function leaveGame() {
      if (leaving) return;
      leaving = true;
      if (!atGameStep()) { openMenu(); return; }
      window.history.back(); // o popstate abre o menu
      setTimeout(openMenu, 500); // garantia, se ele não vier
    }
    window.addEventListener('popstate', () => {
      if (leaving) { openMenu(); return; }
      if (!inGame) { if (atGameStep()) window.history.back(); return; } // "avançar" no menu não abre o jogo
      if (atGameStep()) return;
      pushGameStep(); // continua no jogo até a resposta
      if (pending) { answer(false); return; }
      const open = [...document.querySelectorAll('dialog[open]')].pop();
      if (!open) { askLeave(); return; }
      // Regras, estatísticas etc.: o "voltar" só fecha a janela, como o Esc.
      if (open.dispatchEvent(new Event('cancel', { cancelable: true }))) open.close();
    });

    // Voltar ao menu do jogo, pelo botão ou pelo "voltar" do celular: sempre pergunta. Os jogos ouvem 'luna-leaveprompt' para pausar o que não para sozinho (ex.: Cobrinha).
    function askLeave() {
      if (pending) return;
      window.dispatchEvent(new Event('luna-leaveprompt'));
      ask(LEAVE_MSG, 'Sair', document.querySelector('.back-link--header')).then(ok => { if (ok) leaveGame(); });
    }

    paint();
    function bind() {
      for (const btn of document.querySelectorAll('[data-theme-toggle]')) btn.addEventListener('click', () => window.LunaTheme.toggle());
      for (const link of document.querySelectorAll('.back-link--header')) {
        link.addEventListener('click', e => {
          if (isNewTabClick(e)) return;
          e.preventDefault();
          askLeave();
        });
      }
      bindRules();
      paint();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
    else bind();
  })();
}

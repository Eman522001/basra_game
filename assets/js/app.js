// Game controller: single player against the computer, guest, no backend.
import * as R from './rules.js';
import { chooseMove } from './ai.js';
import { t, setLang, applyI18n, rankLabel, cardCaption, cardAria, cardText } from './i18n.js';

const $ = (id) => document.getElementById(id);
const LS_KEY = 'basra.settings.v1';

const state = {
  lang: 'ar',
  theme: 'royal',
  labels: 'both',
  difficulty: 'medium',
  target: '150',
  mode: 'computer',
  awaitingPass: false,
  match: null,
  selected: -1,
  lastMove: null,
  aiTimer: null,
  autoTimer: null,
};

/* ---------------- settings ---------------- */

function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    for (const k of ['lang', 'theme', 'labels', 'difficulty', 'target']) {
      if (s[k] !== undefined && s[k] !== null) state[k] = s[k];
    }
  } catch (e) { /* first run, nothing saved */ }
}

function saveSettings() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({
      lang: state.lang, theme: state.theme, labels: state.labels,
      difficulty: state.difficulty, target: state.target,
    }));
  } catch (e) { /* private mode */ }
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
}

function applyLang() {
  setLang(state.lang);
  const html = document.documentElement;
  html.lang = state.lang === 'en' ? 'en' : 'ar';
  html.dir = state.lang === 'en' ? 'ltr' : 'rtl';
  applyI18n();
  document.title = t('title') + ' — Basra';
  updateStartSummary();
  render();
}

/* ---------------- match ---------------- */

function newMatch() {
  state.mode = $('set-mode')?.value || 'computer';
  state.awaitingPass = false;
  clearTimeout(state.aiTimer);
  clearInterval(state.autoTimer);
  for (const id of ['dlg-round', 'dlg-end', 'dlg-start']) {
    const d = $(id);
    if (d && d.open) d.close();
  }
  state.match = {
    deck: [], table: [], hands: [[], []], captured: [[], []], basras: [[], []],
    turn: 0, dealer: 1, starter: Math.random() < 0.5 ? 0 : 1,
    scores: [0, 0], round: 1, fawra: false, lastCapturer: null,
    over: false, roundOver: false, roundResult: null, nextStarter: null,
    target: state.target,
  };
  state.selected = -1;
  state.lastMove = null;
  startRound();
  render();
  if (state.mode === 'local' && state.match.turn === 1) showPassScreen();
  else if (state.mode === 'computer' && state.match.turn === 1) scheduleAi();
}

function startRound() {
  const m = state.match;
  const d = R.dealRound();
  m.deck = d.deck;
  m.table = d.table;
  m.hands = d.hands;
  m.captured = [[], []];
  m.basras = [[], []];
  m.turn = m.starter;
  m.lastCapturer = null;
  m.roundOver = false;
  m.roundResult = null;
  state.selected = -1;
}

function applyMove(m, player, card, mv) {
  if (mv.captured.length) {
    const ids = new Set(mv.captured.map(R.cardId));
    m.table = m.table.filter((c) => !ids.has(R.cardId(c)));
    m.captured[player].push(...mv.captured, card);
    m.lastCapturer = player;
    if (mv.basra) {
      m.basras[player].push({ type: mv.basra, points: mv.points });
      toast(basraText(mv.basra) + ' +' + mv.points);
    }
  } else {
    m.table.push(card);
  }
}

function playHuman(idx) {
  const m = state.match;
  const player = state.mode === 'local' ? m?.turn : 0;
  if (!m || m.over || m.roundOver || state.awaitingPass || (state.mode === 'computer' && m.turn !== 0)) return;
  const card = m.hands[player][idx];
  if (!card) return;
  const mv = R.computeMove(card, m.table);
  m.hands[player].splice(idx, 1);
  state.lastMove = { player, card, count: mv.captured.length, basra: mv.basra };
  applyMove(m, player, card, mv);
  state.selected = -1;
  afterMove(m, player);
}

function afterMove(m, player) {
  R.refill(m.deck, m.hands);
  if (!m.deck.length && !m.hands[0].length && !m.hands[1].length) {
    render();
    finishRound();
    return;
  }
  m.turn = player === 0 ? 1 : 0;
  render();
  if (state.mode === 'local') showPassScreen();
  else if (m.turn === 1) scheduleAi();
}

function showPassScreen() {
  const m = state.match;
  if (!m || state.mode !== 'local' || m.over || m.roundOver) return;
  state.awaitingPass = true;
  state.selected = -1;
  $('pass-player').textContent = t('playerTurn', { n: m.turn + 1 });
  $('dlg-pass').showModal();
  render();
}

function readyForTurn() {
  state.awaitingPass = false;
  if ($('dlg-pass').open) $('dlg-pass').close();
  render();
}

function playerName(player) {
  if (state.mode === 'local') return t(player === 0 ? 'playerOne' : 'playerTwo');
  return t(player === 0 ? 'you' : 'computer');
}

function scheduleAi() {
  const m = state.match;
  clearTimeout(state.aiTimer);
  state.aiTimer = setTimeout(() => {
    const cur = state.match;
    if (!cur || cur.over || cur.roundOver || cur.turn !== 1) return;
    const idx = chooseMove({
      hand: cur.hands[1],
      table: cur.table,
      captured: cur.captured,
      deckCount: cur.deck.length,
      difficulty: state.difficulty,
    });
    if (idx === null || idx === undefined || !cur.hands[1][idx]) return;
    const card = cur.hands[1][idx];
    const mv = R.computeMove(card, cur.table);
    state.lastMove = { player: 1, card, count: mv.captured.length, basra: mv.basra };
    cur.hands[1].splice(idx, 1);
    applyMove(cur, 1, card, mv);
    afterMove(cur, 1);
  }, 650 + Math.random() * 450);
}

function finishRound() {
  const m = state.match;
  m.roundOver = true;
  if (m.lastCapturer !== null && m.table.length) {
    m.captured[m.lastCapturer].push(...m.table);
    m.table = [];
  }
  const res = R.scoreRound(m.captured, m.basras, m.fawra);
  m.scores[0] += res.roundPts[0];
  m.scores[1] += res.roundPts[1];
  m.roundResult = res;
  m.fawra = res.tie;
  m.nextStarter = res.roundPts[0] === res.roundPts[1]
    ? m.starter
    : (res.roundPts[0] > res.roundPts[1] ? 0 : 1);
  render();
  showRoundDialog(res);
}

function showRoundDialog(res) {
  const m = state.match;
  $('round-title').textContent = t('roundTitle', { n: m.round });
  document.querySelectorAll('[data-round-player-label="0"]').forEach(el => el.textContent = playerName(0));
  document.querySelectorAll('[data-round-player-label="1"]').forEach(el => el.textContent = playerName(1));
  $('rr-cards-you').textContent = res.counts[0];
  $('rr-cards-ai').textContent = res.counts[1];
  $('rr-cp-you').textContent = res.cardPts[0];
  $('rr-cp-ai').textContent = res.cardPts[1];
  $('rr-bp-you').textContent = res.basraPts[0];
  $('rr-bp-ai').textContent = res.basraPts[1];
  $('rr-tp-you').textContent = res.roundPts[0];
  $('rr-tp-ai').textContent = res.roundPts[1];

  const notes = [];
  if (res.tie) notes.push(t('tieRound'));
  if (res.doubled) notes.push(t('fawra'));
  $('round-note').textContent = notes.join(' · ');

  clearInterval(state.autoTimer);
  let left = 7;
  const label = () => {
    $('btn-next-round').textContent = t('nextRound') + ' · ' + t('autoNext', { n: left });
  };
  label();
  state.autoTimer = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      clearInterval(state.autoTimer);
      advanceRound();
    } else {
      label();
    }
  }, 1000);
  $('dlg-round').showModal();
}

function advanceRound() {
  clearInterval(state.autoTimer);
  const m = state.match;
  if (!m) return;
  if ($('dlg-round').open) $('dlg-round').close();
  const target = m.target === 'open' ? Infinity : Number(m.target);
  if (m.scores[0] >= target || m.scores[1] >= target) {
    endMatch();
    return;
  }
  m.round += 1;
  m.dealer = 1 - m.dealer;
  if (m.nextStarter !== null && m.nextStarter !== undefined) m.starter = m.nextStarter;
  startRound();
  render();
  if (state.mode === 'local' && m.turn === 1) showPassScreen();
  else if (state.mode === 'computer' && m.turn === 1) scheduleAi();
}

function endMatch() {
  const m = state.match;
  if (!m) return;
  m.over = true;
  clearTimeout(state.aiTimer);
  clearInterval(state.autoTimer);
  if ($('dlg-round').open) $('dlg-round').close();
  const verdict = m.scores[0] === m.scores[1]
    ? t('drawMatch')
    : (m.scores[0] > m.scores[1] ? t('youWin') : t('aiWin'));
  $('end-verdict').textContent = verdict;
  $('end-score').textContent = t('finalScore') + ': ' + m.scores[0] + ' – ' + m.scores[1];
  render();
  $('dlg-end').showModal();
}

/* ---------------- rendering ---------------- */

function basraText(type) {
  if (type === 'komi') return t('basraKomi');
  if (type === 'jack') return t('basraJack');
  if (type === 'image') return t('basraImage');
  return t('basra');
}

const SUIT_PATH = {
  hearts: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
  diamonds: 'M12 1.8l6.6 10.2L12 22.2 5.4 12z',
  spades: 'M12 2c2.9 3.2 7 5.7 7 9.3 0 2.2-1.7 3.9-3.8 3.9-1 0-1.9-.4-2.6-1 .3 2.2 1.2 4 2.4 5.3h-6c1.2-1.3 2.1-3.1 2.4-5.3-.7.6-1.6 1-2.6 1C7.7 15.2 6 13.5 6 11.3 6 7.7 9.1 5.2 12 2z',
  clubs: 'M12 2.4a3.2 3.2 0 0 1 3.1 4A3.4 3.4 0 1 1 18.4 13c-.6 0-1.2-.2-1.7-.5.2 1.9 1 3.5 2.1 4.7H7.2c1.1-1.2 1.9-2.8 2.1-4.7-.5.3-1.1.5-1.7.5A3.4 3.4 0 1 1 8.9 6.4a3.2 3.2 0 0 1 3.1-4z',
};

const SVG_NS = 'http://www.w3.org/2000/svg';

function suitIcon(suit, cls) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'suit ' + (cls || ''));
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', SUIT_PATH[suit]);
  path.setAttribute('fill', 'currentColor');
  svg.append(path);
  return svg;
}

function cardEl(card, inHand) {
  const el = document.createElement(inHand ? 'button' : 'div');
  if (inHand) el.type = 'button';
  const suit = R.SUITS[card.s];
  el.className = 'card ' + R.SUIT_COLOR[suit] + (inHand ? ' in-hand' : '');
  el.dataset.id = R.cardId(card);
  el.setAttribute('aria-label', cardAria(card));

  const corner = document.createElement('span');
  corner.className = 'c-tl';
  const rank = document.createElement('b');
  rank.textContent = rankLabel(card);
  corner.append(rank, suitIcon(suit, 'tiny'));

  const pip = document.createElement('span');
  pip.className = 'c-pip';
  pip.append(suitIcon(suit, 'big'));

  el.append(corner, pip);

  const cap = cardCaption(card, state.labels);
  if (cap) {
    const name = document.createElement('span');
    name.className = 'c-name';
    name.textContent = cap;
    el.append(name);
  }
  return el;
}

function currentPreview() {
  const m = state.match;
  if (!m || state.selected < 0 || state.awaitingPass) return null;
  const player = state.mode === 'local' ? m.turn : 0;
  if (state.mode === 'computer' && m.turn !== 0) return null;
  const card = m.hands[player][state.selected];
  if (!card) return null;
  return { card, mv: R.computeMove(card, m.table) };
}

function render() {
  const m = state.match;
  const on = !!m;

  $('score-you').textContent = on ? m.scores[0] : 0;
  $('score-ai').textContent = on ? m.scores[1] : 0;
  document.querySelectorAll('[data-player-label="0"]').forEach(el => el.textContent = playerName(0));
  document.querySelectorAll('[data-player-label="1"]').forEach(el => el.textContent = playerName(1));
  $('ai-side').classList.toggle('hidden-hand', state.mode === 'local' && (!on || m.turn !== 1 || state.awaitingPass));
  $('me-side').classList.toggle('hidden-hand', state.mode === 'local' && (!on || m.turn !== 0 || state.awaitingPass));
  $('pill-round').textContent = on ? t('round', { n: m.round }) : '—';
  $('pill-deck').textContent = on ? t('deck', { n: m.deck.length }) : '—';
  $('pill-target').textContent = on
    ? (m.target === 'open' ? t('openTarget') : t('target', { n: m.target }))
    : '—';
  $('pill-me-cards').textContent = on ? m.captured[0].length : 0;
  $('pill-ai-cards').textContent = on ? m.captured[1].length : 0;
  $('pill-me-basras').textContent = on ? m.basras[0].length : 0;
  $('pill-ai-basras').textContent = on ? m.basras[1].length : 0;

  const preview = currentPreview();
  const willTake = preview && preview.mv.captured.length
    ? new Set(preview.mv.captured.map(R.cardId))
    : new Set();

  const tableArea = $('table-area');
  tableArea.textContent = '';
  const myTurn = on && !m.roundOver && !m.over && !state.awaitingPass && (state.mode === 'local' || m.turn === 0);
  tableArea.classList.toggle('is-turn-me', myTurn);
  tableArea.classList.toggle('is-turn-ai', on && !m.roundOver && m.turn === 1);
  if (on) {
    for (const c of m.table) {
      const el = cardEl(c, false);
      if (willTake.has(R.cardId(c))) el.classList.add('will-take');
      tableArea.append(el);
    }
  }

  const me = $('me-hand');
  me.textContent = '';
  if (on && !state.awaitingPass && (state.mode === 'computer' || m.turn === 0)) {
    m.hands[0].forEach((c, i) => {
      const el = cardEl(c, true);
      if (i === state.selected) el.classList.add('selected');
      el.disabled = !myTurn;
      el.addEventListener('click', () => onCardTap(i));
      me.append(el);
    });
  }

  const ai = $('ai-hand');
  ai.textContent = '';
  if (on && !state.awaitingPass) {
    if (state.mode === 'local' && m.turn === 1) {
      m.hands[1].forEach((c, i) => {
        const el = cardEl(c, true);
        if (i === state.selected) el.classList.add('selected');
        el.disabled = !myTurn;
        el.addEventListener('click', () => onCardTap(i));
        ai.append(el);
      });
    } else {
      for (let i = 0; i < m.hands[1].length; i++) {
        const back = document.createElement('div');
        back.className = 'card back mini';
        ai.append(back);
      }
    }
  }

  const banner = $('turn-banner');
  if (on && state.lastMove) {
    const lm = state.lastMove;
    const key = state.mode === 'local'
      ? (lm.count ? 'localPlayed' : 'localPlayedNone')
      : (lm.player === 0 ? (lm.count ? 'youPlayed' : 'youPlayedNone') : (lm.count ? 'aiPlayed' : 'aiPlayedNone'));
    banner.textContent = t(key, { player: playerName(lm.player), card: cardText(lm.card), n: lm.count });
  } else {
    banner.textContent = '';
  }

  let status = '';
  if (!on) status = '';
  else if (m.over || m.roundOver) status = '';
  else if (state.awaitingPass) status = t('passDevice');
  else if (state.mode === 'computer' && m.turn === 1) status = t('aiThinking');
  else if (preview) {
    const n = preview.mv.captured.length;
    const head = n === 0 ? t('willTakeNothing')
      : (preview.mv.basra ? t('willTakeBasra', { n }) : t('willTake', { n }));
    status = head + ' · ' + t('pickHint');
  } else status = t('yourTurn');
  $('status').textContent = status;

  const playBtn = $('btn-play');
  playBtn.hidden = !(myTurn && preview);
  playBtn.textContent = t('play');

  $('btn-finish').hidden = !(on && !m.over && m.target === 'open');
}

/* ---------------- ui events ---------------- */

function onCardTap(idx) {
  const m = state.match;
  if (!m || m.roundOver || m.over || state.awaitingPass || (state.mode === 'computer' && m.turn !== 0)) return;
  if (state.selected === idx) {
    playHuman(idx);
    return;
  }
  state.selected = idx;
  render();
}

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 1700);
}

function updateStartSummary() {
  const mode = $('set-mode')?.value || state.mode;
  const tgt = state.target === 'open' ? t('openTarget') : t('target', { n: state.target });
  $('start-summary').textContent = (mode === 'local' ? t('localMode') : t('computerMode')) + ' · ' + t('targetScore') + ': ' + tgt;
}

function syncSettingsInputs() {
  $('set-mode').value = state.mode;
  $('set-lang').value = state.lang;
  $('set-theme').value = state.theme;
  $('set-diff').value = state.difficulty;
  $('set-target').value = String(state.target);
  $('set-labels').value = state.labels;
}

function bindUi() {
  $('btn-start').addEventListener('click', () => newMatch());
  $('btn-new').addEventListener('click', () => {
    syncSettingsInputs();
    updateStartSummary();
    $('dlg-start').showModal();
  });
  $('btn-again').addEventListener('click', () => newMatch());
  $('btn-play').addEventListener('click', () => {
    if (state.selected >= 0) playHuman(state.selected);
  });
  $('btn-finish').addEventListener('click', () => endMatch());
  $('btn-next-round').addEventListener('click', () => advanceRound());
  $('btn-ready').addEventListener('click', readyForTurn);
  $('set-mode').addEventListener('change', updateStartSummary);

  $('btn-settings').addEventListener('click', () => {
    syncSettingsInputs();
    $('dlg-settings').showModal();
  });
  $('btn-help').addEventListener('click', () => $('dlg-help').showModal());

  $('set-lang').addEventListener('change', (e) => {
    state.lang = e.target.value;
    saveSettings();
    applyLang();
  });
  $('set-theme').addEventListener('change', (e) => {
    state.theme = e.target.value;
    saveSettings();
    applyTheme();
  });
  $('set-diff').addEventListener('change', (e) => {
    state.difficulty = e.target.value;
    saveSettings();
    updateStartSummary();
  });
  $('set-target').addEventListener('change', (e) => {
    state.target = e.target.value;
    saveSettings();
    updateStartSummary();
  });
  $('set-labels').addEventListener('change', (e) => {
    state.labels = e.target.value;
    saveSettings();
    render();
  });
}

/* ---------------- boot ---------------- */

function boot() {
  loadSettings();
  applyTheme();
  bindUi();
  applyLang();
  syncSettingsInputs();
  render();
  $('dlg-start').showModal();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
}

boot();

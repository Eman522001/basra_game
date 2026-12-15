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
  animationTimer: null,
  animating: false,
  movePreview: null,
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
  clearTimeout(state.animationTimer);
  clearInterval(state.autoTimer);
  state.animating = false;
  state.movePreview = null;
  for (const id of ['dlg-round', 'dlg-end', 'dlg-start']) {
    const d = $(id);
    if (d && d.open) d.close();
  }
  state.match = {
    deck: [], table: [], hands: [[], []], captured: [[], []], basras: [[], []], initialDeal: true,
    turn: 0, dealer: 1, starter: Math.random() < 0.5 ? 0 : 1,
    scores: [0, 0], round: 1, fawra: false, lastCapturer: null,
    over: false, roundOver: false, roundResult: null, nextStarter: null,
    target: state.target,
  };
  state.selected = -1;
  state.lastMove = null;
  startRound();
  render();
  animateDealQueue(() => activateTurn());
}

function startRound() {
  const m = state.match;
  const d = R.dealRound();
  m.deck = d.deck;
  m.table = [];
  m.hands = [[], []];
  m.dealQueue = [
    ...d.table.map(card => ({ zone: 'table', card })),
    ...Array.from({ length: 4 }, (_, i) => [
      { zone: 'hand', player: 0, card: d.hands[0][i] },
      { zone: 'hand', player: 1, card: d.hands[1][i] },
    ]).flat(),
  ];
  m.dealLastCard = null;
  m.dealing = true;
  m.initialDeal = true;
  m.captured = [[], []];
  m.basras = [[], []];
  m.turn = m.starter;
  m.lastCapturer = null;
  m.roundOver = false;
  m.roundResult = null;
  state.selected = -1;
  state.lastMove = null;
}

function animateDealQueue(onComplete) {
  const m = state.match;
  clearTimeout(state.animationTimer);
  if (!m || !m.dealQueue?.length) {
    if (m) m.dealing = false;
    render();
    onComplete?.();
    return;
  }
  const next = () => {
    const item = m.dealQueue.shift();
    if (item.zone === 'table') m.table.push(item.card);
    else m.hands[item.player].push(item.card);
    m.dealLastCard = R.cardId(item.card);
    render();
    if (m.dealQueue.length) {
      state.animationTimer = setTimeout(next, 155);
    } else {
      state.animationTimer = setTimeout(() => {
        m.dealing = false;
        m.dealLastCard = null;
        render();
        onComplete?.();
      }, 180);
    }
  };
  state.animationTimer = setTimeout(next, 180);
}

function activateTurn() {
  const m = state.match;
  if (!m || m.over || m.roundOver) return;
  if (state.mode === 'local' && m.turn === 1) showPassScreen();
  else if (state.mode === 'computer' && m.turn === 1) scheduleAi();
}

function applyMove(m, player, card, mv) {
  m.initialDeal = false;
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

function presentMove(player, idx, mv) {
  const m = state.match;
  const card = m?.hands[player]?.[idx];
  if (!m || !card || state.animating || m.dealing) return;
  m.hands[player].splice(idx, 1);
  state.movePreview = { player, card, move: mv };
  state.animating = true;
  state.selected = -1;
  render();

  clearTimeout(state.animationTimer);
  state.animationTimer = setTimeout(() => {
    const cur = state.match;
    const preview = state.movePreview;
    if (!cur || !preview) return;
    state.movePreview = null;
    state.animating = false;
    state.lastMove = {
      player: preview.player,
      card: preview.card,
      count: preview.move.captured.length,
      basra: preview.move.basra,
    };
    applyMove(cur, preview.player, preview.card, preview.move);
    afterMove(cur, preview.player);
  }, 850);
}

function playHuman(idx) {
  const m = state.match;
  const player = state.mode === 'local' ? m?.turn : 0;
  if (!m || m.over || m.roundOver || m.dealing || state.animating || state.awaitingPass || (state.mode === 'computer' && m.turn !== 0)) return;
  const card = m.hands[player][idx];
  if (!card) return;
  presentMove(player, idx, R.computeMove(card, m.table));
}

function afterMove(m, player) {
  if (!m.deck.length && !m.hands[0].length && !m.hands[1].length) {
    render();
    finishRound();
    return;
  }

  // Refill each hand one card at a time, alternating between the players.
  if (!m.hands[0].length && !m.hands[1].length && m.deck.length) {
    const refillHands = [[], []];
    R.refill(m.deck, refillHands);
    m.dealQueue = Array.from({ length: Math.max(refillHands[0].length, refillHands[1].length) }, (_, i) => [
      ...(refillHands[0][i] ? [{ zone: 'hand', player: 0, card: refillHands[0][i] }] : []),
      ...(refillHands[1][i] ? [{ zone: 'hand', player: 1, card: refillHands[1][i] }] : []),
    ]).flat();
    m.dealing = true;
    render();
    animateDealQueue(() => finishTurn(m, player));
    return;
  }
  finishTurn(m, player);
}

function finishTurn(m, player) {
  if (!m.deck.length && !m.hands[0].length && !m.hands[1].length) {
    render();
    finishRound();
    return;
  }
  m.turn = player === 0 ? 1 : 0;
  render();
  activateTurn();
}

function showPassScreen() {
  const m = state.match;
  if (!m || state.mode !== 'local' || m.over || m.roundOver || m.dealing || state.animating) return;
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
  if (!m || state.mode !== 'computer' || m.over || m.roundOver || m.dealing || state.animating || m.turn !== 1) return;

  state.aiTimer = setTimeout(() => {
    const cur = state.match;
    if (!cur || cur.over || cur.roundOver || state.mode !== 'computer' || cur.turn !== 1) return;
    if (!Array.isArray(cur.hands[1]) || cur.hands[1].length === 0) return;

    let idx = -1;
    try {
      idx = chooseMove({
        hand: cur.hands[1],
        table: cur.table,
        captured: cur.captured,
        deckCount: cur.deck.length,
        difficulty: state.difficulty,
      });
    } catch (error) {
      console.error('Basra AI decision failed; using a safe fallback move.', error);
    }

    // Never leave the match stuck if the strategy encounters an unexpected state.
    if (!Number.isInteger(idx) || idx < 0 || idx >= cur.hands[1].length) {
      idx = Math.floor(Math.random() * cur.hands[1].length);
    }

    const card = cur.hands[1][idx];
    let mv;
    try {
      mv = R.computeMove(card, cur.table);
    } catch (error) {
      console.error('Basra AI move calculation failed.', error);
      mv = { captured: [], basra: null, points: 0 };
      idx = 0;
    }
    presentMove(1, idx, mv);
  }, 650 + Math.random() * 450);
}

function finishRound() {
  const m = state.match;
  if (!m || m.counting) return;
  m.roundOver = true;
  if (m.lastCapturer !== null && m.table.length) {
    m.captured[m.lastCapturer].push(...m.table);
    m.table = [];
  }

  // Count captured cards visibly, one by one, before showing the round result.
  m.counting = true;
  m.countDisplay = [0, 0];
  render();
  const countStep = () => {
    for (let player = 0; player < 2; player++) {
      if (m.countDisplay[player] < m.captured[player].length) m.countDisplay[player] += 1;
    }
    render();
    const done = m.countDisplay[0] >= m.captured[0].length &&
      m.countDisplay[1] >= m.captured[1].length;
    if (done) {
      m.counting = false;
      m.countDisplay = null;
      finalizeRoundScore(m);
    } else {
      state.animationTimer = setTimeout(countStep, 55);
    }
  };
  state.animationTimer = setTimeout(countStep, 180);
}

function finalizeRoundScore(m) {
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
  animateDealQueue(() => activateTurn());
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
const SUIT_GLYPH = { hearts: '♥', diamonds: '♦', spades: '♠', clubs: '♣' };
const SVG_NS = 'http://www.w3.org/2000/svg';
const PIP_LAYOUT = {
  1: [[50,50]], 2: [[50,22],[50,78]], 3: [[50,18],[50,50],[50,82]],
  4: [[30,24],[70,24],[30,76],[70,76]], 5: [[30,22],[70,22],[50,50],[30,78],[70,78]],
  6: [[30,18],[70,18],[30,50],[70,50],[30,82],[70,82]],
  7: [[30,17],[70,17],[50,34],[30,50],[70,50],[30,83],[70,83]],
  8: [[30,17],[70,17],[50,34],[30,50],[70,50],[50,66],[30,83],[70,83]],
  9: [[30,17],[70,17],[30,34],[70,34],[50,50],[30,66],[70,66],[30,83],[70,83]],
  10: [[30,15],[70,15],[30,32],[70,32],[30,50],[70,50],[30,68],[70,68],[30,85],[70,85]],
};
function suitIcon(suit, cls) {
  const svg=document.createElementNS(SVG_NS,'svg'); svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('class','suit '+(cls||'')); svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(SVG_NS,'path'); path.setAttribute('d',SUIT_PATH[suit]); path.setAttribute('fill','currentColor'); svg.append(path); return svg;
}
function svgNode(parent,tag,attrs) {
  const node=document.createElementNS(SVG_NS,tag);
  for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
  parent.append(node); return node;
}
function courtPortrait(card,suit) {
  const svg=document.createElementNS(SVG_NS,'svg'); svg.setAttribute('viewBox','0 0 100 132');
  svg.setAttribute('class','court-art'); svg.setAttribute('role','img'); svg.setAttribute('aria-label',rankLabel(card));
  const ink=R.SUIT_COLOR[suit]==='red'?'#b51f32':'#17283b', gold='#c79b42', skin='#f1c79e';
  const half=(transform)=>{
    const g=svgNode(svg,'g',{transform});
    svgNode(g,'path',{d:'M9 59 Q17 34 50 38 Q83 34 91 59 L91 64 L9 64Z',fill:ink,stroke:gold,'stroke-width':2});
    svgNode(g,'path',{d:'M16 61 Q20 43 36 43 L64 43 Q80 43 84 61 L78 88 L22 88Z',fill:'#f4ead4',stroke:ink,'stroke-width':2});
    svgNode(g,'path',{d:'M31 58 L50 76 L69 58 L64 92 L36 92Z',fill:ink});
    svgNode(g,'path',{d:'M43 48 L57 48 L60 64 L50 73 L40 64Z',fill:skin,stroke:'#9b654b','stroke-width':1.2});
    svgNode(g,'ellipse',{cx:50,cy:30,rx:17,ry:21,fill:skin,stroke:'#9b654b','stroke-width':1.4});
    svgNode(g,'path',{d:'M33 29 Q29 5 50 8 Q72 5 67 31 L62 20 Q49 25 36 18Z',fill:ink,stroke:gold,'stroke-width':1.5});
    svgNode(g,'path',{d:'M40 30 L46 30 M54 30 L60 30',stroke:'#352b29','stroke-width':2,'stroke-linecap':'round'});
    svgNode(g,'path',{d:'M49 32 L47 39 L52 39',fill:'none',stroke:'#9b654b','stroke-width':1.2});
    svgNode(g,'path',{d:'M44 44 Q50 48 56 44',fill:'none',stroke:'#8b3e3e','stroke-width':1.5});
    if(card.r===13) svgNode(g,'path',{d:'M36 42 Q50 57 64 42 L61 54 Q50 63 39 54Z',fill:'#5c3829',stroke:gold,'stroke-width':1});
    if(card.r===12) svgNode(g,'path',{d:'M33 14 L37 2 L45 10 L50 0 L56 10 L64 2 L68 15Z',fill:gold,stroke:ink,'stroke-width':1.5});
    else if(card.r===13) svgNode(g,'path',{d:'M34 15 L37 4 L45 11 L50 1 L56 11 L64 4 L67 15Z',fill:gold,stroke:ink,'stroke-width':1.5});
    else svgNode(g,'path',{d:'M34 17 Q22 4 29 0 Q40 2 39 12 M65 17 Q78 4 71 0 Q60 2 61 12',fill:'none',stroke:gold,'stroke-width':3});
    svgNode(g,'path',{d:'M23 76 L50 91 L77 76 L72 113 L28 113Z',fill:ink,stroke:gold,'stroke-width':1.5});
    svgNode(g,'path',{d:'M50 76 L56 91 L50 106 L44 91Z',fill:'#f4ead4',stroke:gold,'stroke-width':1});
    svgNode(g,'path',{d:'M18 118 L82 118',stroke:gold,'stroke-width':2});
  };
  half(''); half('rotate(180 50 66)');
  svgNode(svg,'path',{d:'M5 66 H95',stroke:gold,'stroke-width':1.2});
  svgNode(svg,'path',{d:'M50 61 L55 66 L50 71 L45 66Z',fill:ink,stroke:gold,'stroke-width':1});
  return svg;
}
function cardEl(card,inHand) {
  const el=document.createElement(inHand?'button':'div'); if(inHand)el.type='button';
  const suit=R.SUITS[card.s]; el.className='card '+R.SUIT_COLOR[suit]+(inHand?' in-hand':'');
  el.dataset.id=R.cardId(card); el.setAttribute('aria-label',cardAria(card));
  const corner=(cls)=>{
    const c=document.createElement('span'); c.className='card-corner '+cls;
    const rank=document.createElement('b'); rank.textContent=rankLabel(card);
    const sym=document.createElement('span'); sym.className='corner-suit'; sym.textContent=SUIT_GLYPH[suit];
    c.append(rank,sym); return c;
  };
  el.append(corner('corner-top'));
  if(card.r>=11){
    el.classList.add('court-card'); const frame=document.createElement('div'); frame.className='court-frame';
    frame.append(courtPortrait(card,suit)); el.append(frame);
  } else {
    el.classList.add('number-card'); const grid=document.createElement('div'); grid.className='pip-grid';
    for(const [x,y] of PIP_LAYOUT[card.r]){
      const pip=document.createElement('span'); pip.className='pip-symbol'+(y>50?' pip-inverted':'');
      pip.textContent=SUIT_GLYPH[suit]; pip.style.left=x+'%'; pip.style.top=y+'%'; grid.append(pip);
    }
    el.append(grid);
  }
  el.append(corner('corner-bottom'));
  return el;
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
  $('ai-side').classList.toggle('active-player', on && !m.roundOver && m.turn === 1);
  $('me-side').classList.toggle('active-player', on && !m.roundOver && m.turn === 0);
  $('pill-round').textContent = on ? t('round', { n: m.round }) : '—';
  $('pill-deck').textContent = on ? t('deck', { n: m.deck.length + (m.dealQueue?.length || 0) }) : '—';
  $('pill-target').textContent = on
    ? (m.target === 'open' ? t('openTarget') : t('target', { n: m.target }))
    : '—';
  $('pill-me-cards').textContent = on ? (m.counting ? m.countDisplay[0] : m.captured[0].length) : 0;
  $('pill-ai-cards').textContent = on ? (m.counting ? m.countDisplay[1] : m.captured[1].length) : 0;
  $('pill-me-cards').parentElement.classList.toggle('counting', !!m?.counting);
  $('pill-ai-cards').parentElement.classList.toggle('counting', !!m?.counting);
  $('pill-me-basras').textContent = on ? m.basras[0].length : 0;
  $('pill-ai-basras').textContent = on ? m.basras[1].length : 0;

  const tableArea = $('table-area');
  tableArea.textContent = '';
  const myTurn = on && !m.roundOver && !m.over && !m.dealing && !state.animating && !state.awaitingPass && (state.mode === 'local' || m.turn === 0);
  tableArea.classList.toggle('is-turn-me', myTurn);
  tableArea.classList.toggle('is-turn-ai', on && !m.roundOver && m.turn === 1);
  tableArea.classList.toggle('initial-deal', on && m.initialDeal && m.table.length === 4);
  if (on) {
    const preview = state.movePreview;
    const taking = new Set(preview?.move.captured.map(R.cardId) || []);
    for (const c of m.table) {
      const el = cardEl(c, false);
      if (taking.has(R.cardId(c))) el.classList.add('being-taken');
      if (m.dealLastCard === R.cardId(c)) el.classList.add('dealt');
      tableArea.append(el);
    }
    if (preview) {
      const played = cardEl(preview.card, false);
      played.classList.add('played-preview');
      tableArea.append(played);
    }
  }

  const me = $('me-hand');
  me.textContent = '';
  if (on && !state.awaitingPass && (state.mode === 'computer' || m.turn === 0)) {
    m.hands[0].forEach((c, i) => {
      const el = cardEl(c, true);
      if (m.dealLastCard === R.cardId(c)) el.classList.add('dealt');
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
        if (m.dealLastCard === R.cardId(c)) el.classList.add('dealt');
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
  else if (m.counting) status = state.lang === 'en' ? 'Counting captured cards…' : 'جاري عدّ الورق…';
  else if (m.over || m.roundOver) status = '';
  else if (state.awaitingPass) status = t('passDevice');
  else if (m.dealing) status = state.lang === 'en' ? 'Dealing cards…' : 'جاري توزيع الورق…';
  else if (state.animating) status = state.lang === 'en' ? 'Playing card…' : 'جاري تنفيذ الحركة…';
  else if (state.mode === 'computer' && m.turn === 1) status = t('aiThinking');
  else status = t('yourTurn');
  $('status').textContent = status;

  $('btn-finish').hidden = !(on && !m.over && m.target === 'open');
}

/* ---------------- ui events ---------------- */

function onCardTap(idx) {
  const m = state.match;
  if (!m || m.roundOver || m.over || m.dealing || state.animating || state.awaitingPass || (state.mode === 'computer' && m.turn !== 0)) return;
  playHuman(idx);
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

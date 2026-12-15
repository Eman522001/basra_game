// Basra (Egyptian) rules engine. Pure functions, no DOM.
// Suits: 0 hearts (الكبة), 1 diamonds (الديناري), 2 spades (السباتي), 3 clubs (البستوني)

export const SUITS = ['hearts', 'diamonds', 'spades', 'clubs'];
export const SUIT_SYMBOL = { hearts: '♥', diamonds: '♦', spades: '♠', clubs: '♣' };
export const SUIT_COLOR = { hearts: 'red', diamonds: 'red', spades: 'black', clubs: 'black' };

export function makeCard(r, s) { return { r, s }; }
export function cardValue(c) { return c.r <= 10 ? c.r : 0; }          // A..10 count, J/Q/K = 0
export function isImage(c) { return c.r >= 11; }                       // J, Q, K
export function isKomi(c) { return c.r === 7 && c.s === 1; }           // 7♦
export function cardId(c) { return c.s + ':' + c.r; }
export function sameCard(a, b) { return a.r === b.r && a.s === b.s; }
export function sumValues(cards) { return cards.reduce((a, c) => a + cardValue(c), 0); }

export function newDeck() {
  const d = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) d.push(makeCard(r, s));
  return d;
}

export function shuffle(deck, rng = Math.random) {
  const d = deck.slice();
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = d[i]; d[i] = d[j]; d[j] = tmp;
  }
  return d;
}

// Deal: 4 cards to each player and 4 face up on the table; the opening table excludes Jacks and the 7♦ komi.
export function dealRound(rng = Math.random) {
  const deck = shuffle(newDeck(), rng);
  const table = [];
  let guard = 0;
  while (table.length < 4 && guard++ < 500) {
    const c = deck.pop();
    if (c.r === 11 || isKomi(c)) { deck.unshift(c); continue; }
    table.push(c);
  }
  const hands = [[], []];
  for (let i = 0; i < 4; i++) { hands[0].push(deck.pop()); hands[1].push(deck.pop()); }
  return { deck, table, hands };
}

// Redeal 4 to each player when both hands are empty and the deck still has cards.
export function refill(deck, hands) {
  if (hands[0].length || hands[1].length || !deck.length) return false;
  for (let i = 0; i < 4 && deck.length; i++) {
    hands[0].push(deck.pop());
    if (deck.length) hands[1].push(deck.pop());
  }
  return true;
}

// Every subset of `cards` whose values add up to `target`.
function subsetsWithSum(cards, target) {
  const out = [];
  const n = cards.length;
  if (n > 16) return out;
  for (let mask = 1; mask < (1 << n); mask++) {
    let sum = 0;
    const sub = [];
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) {
        sum += cardValue(cards[i]);
        if (sum > target) break;
        sub.push(cards[i]);
      }
    }
    if (sum === target) out.push(sub);
  }
  return out;
}

// What happens if `card` is played onto `table`.
// Returns { captured: Card[], basra: null|'normal'|'komi'|'jack'|'image', points }
export function computeMove(card, table) {
  const captured = [];
  let basra = null;
  const numerics = table.filter(c => !isImage(c));
  const images = table.filter(isImage);

  if (card.r === 11) {
    // Jack eats everything on the table.
    captured.push(...table);
    if (table.length === 1 && table[0].r === 11) basra = 'jack';
    else if (table.length > 1 && images.length === table.length && table.every(c => c.r === 11)) basra = 'image';
  } else if (isKomi(card)) {
    // Komi (7♦) eats everything too, and can score a basra on a small table.
    captured.push(...table);
    if (table.length > 0) {
      // A komi basra is either exactly one picture by itself,
      // or a numeric-only table whose total is 10 or less. Mixing pictures
      // and numeric cards never scores a basra.
      const lonePicture = images.length === 1 && numerics.length === 0;
      const numericTotal = sumValues(numerics);
      // A small numeric-only table is a komi basra as before. Also count
      // two equal-value groups as a basra (e.g. 8+2 versus 10).
      const twoEqualGroups = images.length === 0 && numerics.length > 1 &&
        numericTotal > 0 && numericTotal <= 20 && numericTotal % 2 === 0 &&
        subsetsWithSum(numerics, numericTotal / 2).some(group => group.length < numerics.length);
      const smallNumericOnlyTable = images.length === 0 && numerics.length > 0 && numericTotal <= 10;
      if (lonePicture || smallNumericOnlyTable || twoEqualGroups) basra = 'komi';
    }
  } else if (isImage(card)) {
    // Q / K eat the cards of the same rank only.
    for (const c of table) if (c.r === card.r) captured.push(c);
    if (captured.length > 0 && captured.length === table.length && table.every(c => c.r === card.r)) basra = 'image';
  } else {
    // Number card: take every separate combination that adds up to it.
    const subsets = subsetsWithSum(numerics, card.r);
    const seen = new Set();
    for (const sub of subsets) {
      for (const c of sub) {
        const k = cardId(c);
        if (!seen.has(k)) { seen.add(k); captured.push(c); }
      }
    }
    const numericTotal = sumValues(numerics);
    if (captured.length && captured.length === table.length && images.length === 0 &&
        ((numericTotal === card.r && numericTotal <= 10) || numericTotal === card.r * 2)) {
      // Keep the original small-table basra rule, and also count two equivalent
      // groups of the played value (e.g. 8+2 and 10) as a basra.
      basra = 'normal';
    }
  }

  const points = basra === 'jack' ? 20 : (basra ? 10 : 0);
  return { captured, basra, points };
}

// Round scoring. `captured` and `basras` are per-player arrays.
export function scoreRound(captured, basras, fawra) {
  const counts = [captured[0].length, captured[1].length];
  const basraPts = [
    basras[0].reduce((a, b) => a + b.points, 0),
    basras[1].reduce((a, b) => a + b.points, 0),
  ];
  const cardPts = [0, 0];
  let tie = false;
  let winner = null;

  if (counts[0] > 26 || counts[1] > 26) {
    winner = counts[0] > counts[1] ? 0 : 1;
    cardPts[winner] = fawra ? 50 : 25;
  } else if (counts[0] === counts[1]) {
    tie = true;
  }

  return {
    counts,
    basraPts,
    cardPts,
    roundPts: [cardPts[0] + basraPts[0], cardPts[1] + basraPts[1]],
    tie,
    winner,
    doubled: !!fawra && winner !== null,
  };
}

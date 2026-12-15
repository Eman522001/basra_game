// Computer opponent. Three levels with genuinely different decision logic.
import { computeMove, cardValue, isImage, isKomi, sameCard, cardId, sumValues } from './rules.js';

// Cards the computer cannot see: the deck remainder plus the opponent's hand.
function unseenCards(table, hand, captured) {
  const known = new Set();
  for (const c of table) known.add(cardId(c));
  for (const c of hand) known.add(cardId(c));
  for (const pile of captured) for (const c of pile) known.add(cardId(c));
  const out = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) {
    if (!known.has(s + ':' + r)) out.push({ r, s });
  }
  return out;
}

// Expected cards the opponent would take from `table` on their next move,
// plus a small bonus for the basra they could reach.
function tableThreat(table, unseen) {
  if (!table.length || !unseen.length) return 0;
  let cards = 0;
  let basra = 0;
  for (const c of unseen) {
    const mv = computeMove(c, table);
    cards += mv.captured.length;
    if (mv.basra) basra += 1;
  }
  return cards / unseen.length + (basra / unseen.length) * 2.2;
}

function afterMoveTable(table, mv, card) {
  if (!mv.captured.length) return table.concat([card]);
  return table.filter(c => !mv.captured.some(x => sameCard(x, c)));
}

function numerics(cards) { return cards.filter(c => !isImage(c)); }

function smallTableRisk(table) {
  const nums = numerics(table);
  if (!nums.length) return 0;
  const sum = sumValues(nums);
  if (sum <= 10) return 2;
  if (sum <= 12) return 0.6;
  return 0;
}

// Never burn a Jack or komi while an ordinary card is available.
// A special card that actually captures cards remains a valid choice.
function eligibleMoveIndices(hand, table) {
  const hasOrdinaryCard = hand.some(card => card.r !== 11 && !isKomi(card));
  const indices = hand.map((card, i) => ({ card, i })).filter(({ card }) => {
    if (!hasOrdinaryCard || (card.r !== 11 && !isKomi(card))) return true;
    return computeMove(card, table).captured.length > 0;
  }).map(({ i }) => i);
  return indices.length ? indices : hand.map((_, i) => i);
}

// Easy: pick at random among the eligible cards.
function pickEasy(hand, table) {
  const eligible = eligibleMoveIndices(hand, table);
  return eligible[Math.floor(Math.random() * eligible.length)];
}

// Medium: greedy on the immediate gain, with a light check on what it leaves behind.
function pickMedium({ hand, table, captured }) {
  const unseen = unseenCards(table, hand, captured);
  let best = 0;
  let bestScore = -Infinity;
  eligibleMoveIndices(hand, table).forEach((i) => {
    const card = hand[i];
    const mv = computeMove(card, table);
    const next = afterMoveTable(table, mv, card);
    let score = mv.captured.length * 1.6;
    if (mv.basra) score += mv.basra === 'jack' ? 14 : 8;
    score -= tableThreat(next, unseen) * 0.9;
    score -= smallTableRisk(next);
    score -= next.length * 0.1;
    score += Math.random() * 0.4;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}

// Hard: greedy plus a card-count strategy and a sharper read of the opponent's chances.
function pickHard({ hand, table, captured, deckCount }) {
  const unseen = unseenCards(table, hand, captured);
  const myCount = captured[1].length;
  const oppCount = captured[0].length;
  const behind = myCount <= oppCount;
  const endgame = deckCount <= 4;
  let best = 0;
  let bestScore = -Infinity;

  eligibleMoveIndices(hand, table).forEach((i) => {
    const card = hand[i];
    const mv = computeMove(card, table);
    const next = afterMoveTable(table, mv, card);
    const gain = mv.captured.length;
    let score = 0;

    // Volume matters more when behind on cards or when the deck is nearly done.
    const volume = (behind || endgame) ? 2.6 : 1.3;
    score += gain * volume;
    if (mv.basra) score += mv.basra === 'jack' ? 18 : 11;

    // Do not waste the two cards that clear the table for a small take.
    if ((isKomi(card) || card.r === 11) && gain < 3 && !mv.basra) score -= 3.5;

    // What the table hands to the opponent next.
    score -= tableThreat(next, unseen) * 1.25;
    score -= smallTableRisk(next) * 1.4;
    score -= next.length * 0.18;

    // Keeping an image back is worth something when it can eat later.
    if (isImage(card) && !mv.captured.length) score -= 0.8;

    // A table left with one small card invites a cheap basra.
    const nums = numerics(next);
    if (nums.length === 1 && sumValues(nums) <= 5) score -= 1.1;

    score += Math.random() * 0.5;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}

export function chooseMove({ hand, table, captured, deckCount = 0, difficulty = 'medium' }) {
  if (!hand || !hand.length) return null;
  if (difficulty === 'easy') return pickEasy(hand, table);
  if (difficulty === 'hard') return pickHard({ hand, table, captured, deckCount });
  return pickMedium({ hand, table, captured });
}

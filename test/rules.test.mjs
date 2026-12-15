// Rules engine checks. Run: node test/rules.test.mjs
import assert from 'node:assert/strict';
import * as R from '../assets/js/rules.js';
import { chooseMove } from '../assets/js/ai.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('ok   ' + name);
  } catch (err) {
    console.error('FAIL ' + name);
    console.error(err.message);
    process.exitCode = 1;
  }
}

const C = (r, s) => R.makeCard(r, s); // s: 0 hearts, 1 diamonds, 2 spades, 3 clubs
const H = (r) => C(r, 0);
const D = (r) => C(r, 1);
const S = (r) => C(r, 2);
const CB = (r) => C(r, 3);
const ids = (cards) => cards.map(R.cardId).sort().join(',');

test('deck is 52 cards, no jokers', () => {
  const d = R.newDeck();
  assert.equal(d.length, 52);
  assert.equal(new Set(d.map(R.cardId)).size, 52);
});

test('deal gives 4 each, 4 on the table, and no Jack or komi on the opening table', () => {
  for (let i = 0; i < 200; i++) {
    const { deck, table, hands } = R.dealRound();
    assert.equal(table.length, 4);
    assert.equal(hands[0].length, 4);
    assert.equal(hands[1].length, 4);
    assert.equal(deck.length, 40);
    assert.ok(table.every((c) => c.r !== 11 && !R.isKomi(c)), 'table has a Jack or komi');
    const all = [...deck, ...table, ...hands[0], ...hands[1]];
    assert.equal(new Set(all.map(R.cardId)).size, 52);
  }
});

test('matching card takes the same value', () => {
  const mv = R.computeMove(H(5), [S(5), H(9)]);
  assert.equal(ids(mv.captured), ids([S(5)]));
  assert.equal(mv.basra, null);
});

test('number card takes every combination that adds up to it', () => {
  const mv = R.computeMove(H(5), [S(2), S(3), S(5), S(7)]);
  assert.equal(ids(mv.captured), ids([S(2), S(3), S(5)]));
  assert.equal(mv.basra, null);
});

test('taking the whole table over 10 is not a basra', () => {
  const table = [S(1), S(2), S(3), S(4), S(5)];
  const mv = R.computeMove(H(5), table);
  assert.equal(mv.captured.length, 5);
  assert.equal(mv.basra, null);
});

test('basra: clears a table totalling 10 or less', () => {
  const mv = R.computeMove(H(7), [S(3), S(4)]);
  assert.equal(mv.captured.length, 2);
  assert.equal(mv.basra, 'normal');
  assert.equal(mv.points, 10);
});

test('a picture on the table blocks the basra', () => {
  const mv = R.computeMove(H(8), [C(12, 3), S(3), S(5)]);
  assert.equal(ids(mv.captured), ids([S(3), S(5)]));
  assert.equal(mv.basra, null);
});

test('jack takes everything, and a lone jack is a 20 point basra', () => {
  const big = R.computeMove(H(11), [S(2), S(9), C(13, 3), D(7)]);
  assert.equal(big.captured.length, 4);
  assert.equal(big.basra, null);

  const lone = R.computeMove(H(11), [D(11)]);
  assert.equal(lone.captured.length, 1);
  assert.equal(lone.basra, 'jack');
  assert.equal(lone.points, 20);
});

test('komi (7♦) takes everything and scores a basra on a numeric-only table of 10 or less', () => {
  const mv = R.computeMove(D(7), [S(2), S(3), S(5)]);
  assert.equal(mv.captured.length, 3);
  assert.equal(mv.basra, 'komi');
  assert.equal(mv.points, 10);
});

test('8+2 and 10 are treated as two equal-value groups: normal 10 basra', () => {
  const mv = R.computeMove(H(10), [S(8), C(2, 1), D(10)]);
  assert.equal(mv.captured.length, 3);
  assert.equal(mv.basra, 'normal');
  assert.equal(mv.points, 10);
});

test('8+2 and 10 are treated as two equal-value groups: komi basra', () => {
  const mv = R.computeMove(D(7), [S(8), C(2, 1), D(10)]);
  assert.equal(mv.captured.length, 3);
  assert.equal(mv.basra, 'komi');
  assert.equal(mv.points, 10);
});

test('komi scores basra when the table splits into two equal groups up to 10', () => {
  const mv = R.computeMove(D(7), [S(6), C(4, 1), D(7), H(3)]);
  assert.equal(mv.captured.length, 4);
  assert.equal(mv.basra, 'komi');
});

test('komi with a big table takes all but scores no basra', () => {
  const mv = R.computeMove(D(7), [S(9), S(8), S(4)]);
  assert.equal(mv.captured.length, 3);
  assert.equal(mv.basra, null);
});

test('komi on one picture is a basra, on two different pictures it is not', () => {
  assert.equal(R.computeMove(D(7), [C(12, 3)]).basra, 'komi');
  assert.equal(R.computeMove(D(7), [C(12, 3), C(13, 2)]).basra, null);
});

test('komi cannot score a basra when pictures and numeric cards are mixed', () => {
  const mv = R.computeMove(D(7), [C(12, 3), S(2)]);
  assert.equal(mv.captured.length, 2);
  assert.equal(mv.basra, null);
});

test('queen takes queens only, and a lone queen is a basra', () => {
  const mv = R.computeMove(C(12, 0), [C(12, 3), S(5)]);
  assert.equal(ids(mv.captured), ids([C(12, 3)]));
  assert.equal(mv.basra, null);
  assert.equal(R.computeMove(C(12, 0), [C(12, 3)]).basra, 'image');
});

test('two identical pictures can be taken together as a basra', () => {
  const mv = R.computeMove(C(12, 0), [C(12, 3), C(12, 2)]);
  assert.equal(mv.captured.length, 2);
  assert.equal(mv.basra, 'image');
});

test('a card that takes nothing stays on the table', () => {
  const mv = R.computeMove(H(9), [S(2), S(4)]);
  assert.equal(mv.captured.length, 0);
  assert.equal(mv.basra, null);
});

test('round scoring: more than 26 cards scores 25', () => {
  const res = R.scoreRound([new Array(27).fill(0), new Array(25).fill(0)], [[], []], false);
  assert.deepEqual(res.cardPts, [25, 0]);
  assert.equal(res.tie, false);
});

test('round scoring: 26-26 is a tie, then the next win doubles', () => {
  const tie = R.scoreRound([new Array(26).fill(0), new Array(26).fill(0)], [[], []], false);
  assert.equal(tie.tie, true);
  assert.deepEqual(tie.cardPts, [0, 0]);

  const doubled = R.scoreRound([new Array(27).fill(0), new Array(25).fill(0)], [[], []], true);
  assert.equal(doubled.cardPts[0], 50);
});

test('basra points are added on top of card points', () => {
  const basras = [[{ type: 'normal', points: 10 }, { type: 'jack', points: 20 }], []];
  const res = R.scoreRound([new Array(28).fill(0), new Array(24).fill(0)], basras, false);
  assert.equal(res.basraPts[0], 30);
  assert.equal(res.roundPts[0], 55);
});

test('AI never burns a Jack or komi on an empty table while an ordinary card is available', () => {
  const hand = [H(11), D(7), H(9)];
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let i = 0; i < 30; i++) {
      const idx = chooseMove({ hand, table: [], captured: [[], []], deckCount: 20, difficulty });
      assert.equal(idx, 2, difficulty + ' burned a special card');
    }
  }
});

test('every difficulty returns a playable card', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let i = 0; i < 50; i++) {
      const { table, hands } = R.dealRound();
      const idx = chooseMove({ hand: hands[1], table, captured: [[], []], deckCount: 40, difficulty });
      assert.ok(idx >= 0 && idx < hands[1].length, difficulty + ' returned ' + idx);
    }
  }
});

test('a full match plays out with 52 cards always accounted for', () => {
  for (let game = 0; game < 40; game++) {
    let d = R.dealRound();
    const hands = d.hands;
    let deck = d.deck;
    let table = d.table;
    const captured = [[], []];
    let turn = game % 2;

    for (let moves = 0; moves < 400; moves++) {
      if (!deck.length && !hands[0].length && !hands[1].length) break;
      const idx = chooseMove({
        hand: hands[turn], table, captured, deckCount: deck.length,
        difficulty: ['easy', 'medium', 'hard'][moves % 3],
      });
      const card = hands[turn].splice(idx, 1)[0];
      const mv = R.computeMove(card, table);
      if (mv.captured.length) {
        const taken = new Set(mv.captured.map(R.cardId));
        table = table.filter((c) => !taken.has(R.cardId(c)));
        captured[turn].push(...mv.captured, card);
      } else {
        table.push(card);
      }
      R.refill(deck, hands);
      turn = 1 - turn;

      const total = deck.length + table.length + hands[0].length + hands[1].length +
        captured[0].length + captured[1].length;
      assert.equal(total, 52, 'card count drifted on move ' + moves);
    }
    assert.equal(deck.length + hands[0].length + hands[1].length, 0, 'round did not finish');
  }
});

console.log('\n' + passed + ' checks passed');

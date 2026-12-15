// All interface text, Arabic (default) and English.
import { SUITS } from './rules.js';

const STR = {
  ar: {
    title: 'بصرة',
    gameMode: 'نمط اللعب', computerMode: 'ضد الكمبيوتر', localMode: 'لاعبان على نفس الجهاز',
    playerOne: 'اللاعب الأول', playerTwo: 'اللاعب الثاني', playerTurn: 'الدور الآن: اللاعب {n}',
    passTitle: 'سلّم الجهاز', passInstruction: 'أخفينا الأوراق. سلّم الجهاز للاعب التالي، ولا تعرض أوراقك إلا بعد أن يصبح مستعدًا.',
    readyBtn: 'أنا جاهز', passDevice: 'مرّر الجهاز للاعب التالي.',
    localPlayed: '{player} لعب {card} · أخد {n}', localPlayedNone: '{player} لعب {card} · مفيش أكل',
    subtitle: 'لعبة البصرة المصرية',
    youPlayed: 'لعبت {card} · أخدت {n}',
    youPlayedNone: 'لعبت {card} · مفيش أكل',
    aiPlayed: 'الكمبيوتر لعب {card} · أخد {n}',
    aiPlayedNone: 'الكمبيوتر لعب {card} · مفيش أكل',
    you: 'أنت',
    computer: 'الكمبيوتر',
    cardsLabel: 'أوراق',
    basrasLabel: 'بصائر',
    round: 'الجولة {n}',
    deck: 'باقي {n} ورقة',
    target: 'الهدف {n}',
    openTarget: 'لعب مفتوح',
    yourTurn: 'دورك. دوس على ورقة من إيدك.',
    aiThinking: 'الكمبيوتر بيلعب…',
    pickHint: 'دوس على الورقة تاني عشان تلعبها',
    willTake: 'هتاخد {n} أوراق',
    willTakeBasra: 'بصرة! هتاخد {n} أوراق',
    willTakeNothing: 'مفيش أكل. الورقة هتنزل على الطاولة.',
    play: 'العب',
    cancel: 'إلغاء',
    newMatch: 'مباراة جديدة',
    finishMatch: 'إنهاء المباراة',
    settings: 'الإعدادات',
    help: 'القواعد',
    language: 'اللغة',
    theme: 'شكل الطاولة',
    difficulty: 'مستوى الكمبيوتر',
    targetScore: 'هدف النقاط',
    cardNames: 'أسماء الأوراق',
    easy: 'مبتدئ',
    medium: 'متوسط',
    hard: 'محترف',
    open: 'مفتوح',
    labelsAr: 'عربي',
    labelsIntl: 'دولي',
    labelsBoth: 'الاتنين',
    themeRoyal: 'أخضر ملكي',
    themeNight: 'أزرق ليلي',
    themeCharcoal: 'فحمي',
    themeFun: 'ألوان مرحة',
    guestNote: 'لعب كضيف من غير تسجيل. إعداداتك محفوظة على الجهاز.',
    startTitle: 'يلا نلعب بصرة',
    startBtn: 'ابدأ اللعب',
    roundTitle: 'نتيجة الجولة {n}',
    cardPoints: 'نقاط الأوراق',
    basraPoints: 'نقاط البصائر',
    roundTotal: 'مجموع الجولة',
    nextRound: 'الجولة الجاية',
    autoNext: 'هتبدأ لوحدها بعد {n}',
    matchOver: 'المباراة خلصت',
    youWin: 'كسبت!',
    aiWin: 'الكمبيوتر كسب',
    drawMatch: 'تعادل',
    finalScore: 'النتيجة النهائية',
    playAgain: 'مباراة جديدة',
    close: 'قفل',
    basra: 'بصرة!',
    basraKomi: 'بصرة الكومي!',
    basraJack: 'بصرة الولد!',
    basraImage: 'بصرة صورة!',
    fawra: 'فورة! نقاط الأوراق في الجولة الجاية مضاعفة',
    tieRound: 'الجولة دي تعادلت',
    rulesTitle: 'قواعد سريعة',
    rulesBody: 'التوزيع: ٤ أوراق لكل لاعب و٤ على الطاولة، ومن غير ولد في الفرش الأول.\nالأكل: الورقة بتاخد الورقة اللي زيها، أو كل التركيبات اللي مجموعها يساوي قيمتها.\nالولد (J) بياخد كل اللي على الطاولة، والكومي (٧♦) كمان.\nالبصرة: تاخد كل اللي على الطاولة ومجموع الأرقام ١٠ أو أقل من غير صور = ١٠ نقطة. بصرة الولد = ٢٠.\nالنقاط: اللي يجمع أكتر من ٢٦ ورقة ياخد ٢٥، والبصائر بتتضاف. أول واحد يوصل للهدف يكسب.',
    takesAll: 'بياخد كل اللي على الطاولة',
    yourHand: 'إيدك',
    opponentHand: 'إيد الخصم',
    roundWinner: 'كسب الجولة',
    cardsCount: 'أوراق: {n}',
    basrasCount: 'بصائر: {n}',
    suitNames: 'الكبة ♥ · الديناري ♦ · السباتي ♠ · البستوني ♣',
    newRoundStart: 'جولة جديدة',
    guestBadge: 'ضيف',
  },
  en: {
    title: 'Basra',
    gameMode: 'Game mode', computerMode: 'Play against computer', localMode: 'Two players on this device',
    playerOne: 'Player 1', playerTwo: 'Player 2', playerTurn: 'Now playing: Player {n}',
    passTitle: 'Pass the device', passInstruction: 'Hands are hidden. Pass the device to the next player; their cards appear only when they are ready.',
    readyBtn: "I'm ready", passDevice: 'Pass the device to the next player.',
    localPlayed: '{player} played {card} · took {n}', localPlayedNone: '{player} played {card} · no capture',
    subtitle: 'Egyptian Basra',
    youPlayed: 'You played {card} · took {n}',
    youPlayedNone: 'You played {card} · no capture',
    aiPlayed: 'Computer played {card} · took {n}',
    aiPlayedNone: 'Computer played {card} · no capture',
    you: 'You',
    computer: 'Computer',
    cardsLabel: 'Cards',
    basrasLabel: 'Basras',
    round: 'Round {n}',
    deck: '{n} left in deck',
    target: 'Target {n}',
    openTarget: 'Open play',
    yourTurn: 'Your turn. Tap a card in your hand.',
    aiThinking: 'Computer is playing…',
    pickHint: 'Tap the card again to play it',
    willTake: 'Takes {n} cards',
    willTakeBasra: 'Basra! Takes {n} cards',
    willTakeNothing: 'No capture. The card goes to the table.',
    play: 'Play',
    cancel: 'Cancel',
    newMatch: 'New match',
    finishMatch: 'End match',
    settings: 'Settings',
    help: 'Rules',
    language: 'Language',
    theme: 'Table style',
    difficulty: 'Computer level',
    targetScore: 'Score target',
    cardNames: 'Card names',
    easy: 'Beginner',
    medium: 'Medium',
    hard: 'Pro',
    open: 'Open',
    labelsAr: 'Arabic',
    labelsIntl: 'International',
    labelsBoth: 'Both',
    themeRoyal: 'Royal green',
    themeNight: 'Night blue',
    themeCharcoal: 'Charcoal',
    themeFun: 'Playful',
    guestNote: 'Playing as a guest, no sign-up. Your settings stay on this device.',
    startTitle: "Let's play Basra",
    startBtn: 'Start playing',
    roundTitle: 'Round {n} result',
    cardPoints: 'Card points',
    basraPoints: 'Basra points',
    roundTotal: 'Round total',
    nextRound: 'Next round',
    autoNext: 'Starts by itself in {n}',
    matchOver: 'Match over',
    youWin: 'You win!',
    aiWin: 'Computer wins',
    drawMatch: 'Draw',
    finalScore: 'Final score',
    playAgain: 'New match',
    close: 'Close',
    basra: 'Basra!',
    basraKomi: 'Komi basra!',
    basraJack: 'Jack basra!',
    basraImage: 'Picture basra!',
    fawra: 'Fawra! Card points double next round',
    tieRound: 'This round was a tie',
    rulesTitle: 'Quick rules',
    rulesBody: 'Deal: 4 cards each and 4 on the table, no Jack in the first four.\nCapture: a card takes its match, or every combination that adds up to its value.\nJack (J) takes the whole table, and so does the Komi (7♦).\nBasra: clearing the table with a total of 10 or less and no picture cards = 10 points. Jack basra = 20.\nScoring: more than 26 cards scores 25, basras add on top. First to the target wins.',
    takesAll: 'Takes everything on the table',
    yourHand: 'Your hand',
    opponentHand: "Opponent's hand",
    roundWinner: 'won the round',
    cardsCount: 'Cards: {n}',
    basrasCount: 'Basras: {n}',
    suitNames: 'Hearts ♥ · Diamonds ♦ · Spades ♠ · Clubs ♣',
    newRoundStart: 'New round',
    guestBadge: 'Guest',
  },
};

let lang = 'ar';

export function setLang(l) { lang = l === 'en' ? 'en' : 'ar'; }
export function getLang() { return lang; }

export function t(key, vars) {
  let s = (STR[lang] && STR[lang][key]) || STR.en[key] || key;
  if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}

export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}

const IMAGE_AR = { 11: 'ولد', 12: 'بنت', 13: 'شايب' };
const IMAGE_EN = { 11: 'Jack', 12: 'Queen', 13: 'King' };

// Corner label: A, 2..10, J, Q, K.
export function rankLabel(card) {
  if (card.r === 1) return 'A';
  if (card.r === 11) return 'J';
  if (card.r === 12) return 'Q';
  if (card.r === 13) return 'K';
  return String(card.r);
}

// Small caption under the pip: the Arabic picture-card name when Arabic names are on.
export function cardCaption(card, labels) {
  if (labels === 'intl') return '';
  if (card.r < 11) return '';
  return lang === 'ar' ? IMAGE_AR[card.r] : IMAGE_EN[card.r];
}

const SUIT_AR = { hearts: 'الكبة', diamonds: 'الديناري', spades: 'السباتي', clubs: 'البستوني' };
const SUIT_EN = { hearts: 'Hearts', diamonds: 'Diamonds', spades: 'Spades', clubs: 'Clubs' };

export function suitName(s) {
  const key = typeof s === 'number' ? SUITS[s] : s;
  return (lang === 'ar' ? SUIT_AR : SUIT_EN)[key];
}

export function cardText(card) {
  const name = card.r >= 11
    ? (lang === 'ar' ? IMAGE_AR[card.r] : IMAGE_EN[card.r])
    : rankLabel(card);
  return name + ' ' + suitName(card.s);
}

export function cardAria(card) {
  const name = card.r >= 11 ? (lang === 'ar' ? IMAGE_AR[card.r] : IMAGE_EN[card.r]) : rankLabel(card);
  return name + ' ' + suitName(card.s);
}

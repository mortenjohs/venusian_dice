import { lower, type Strings } from './types'

const s = (n: number, one: string, many: string) => (n === 1 ? one : many)
const list = new Intl.ListFormat('en', { type: 'conjunction' })

const deathray = { one: 'Death ray', many: 'Death rays' }

export const en: Strings = {
  lang: 'en',
  page: {
    by: 'by',
    newGame: 'New game',
    howToPlay: 'How to play',
    about: 'About',
    options: 'Options',
    currentTurn: 'Current turn',
    keptThisTurn: 'Kept this turn',
    rollShortcut: 'Shortcut: R',
    bankShortcut: 'Shortcut: B',
    continueShortcut: 'Shortcut: C or Enter',
    scores: 'Scores',
    gameLog: 'Game log',
    footerCredit:
      'An unofficial fan version of Martian Dice, a game by Scott Almes (<a href="https://boardgamegeek.com/boardgame/99875/martian-dice">BoardGameGeek</a>).',
    sourceOnGitHub: 'Source on GitHub',
    passDeviceTo: 'Pass the device to',
    startTurn: 'Start turn',
    newGameIntro: 'Play on one device: mix humans and AIs in any order. Seats play in this order, unless the order is random.',
    addPlayer: 'Add player',
    firstTo: 'First to',
    randomOrder: 'Random order (playing last is an advantage)',
    points: 'points',
    cancel: 'Cancel',
    startGame: 'Start game',
    theme: 'Theme',
    aiSpeed: 'AI speed',
    language: 'Language',
    animations: 'Animations: night sky, snow and moving dice',
    reducedMotionNote: 'Your device asks for reduced motion, so animations stay off.',
    done: 'Done',
    close: 'Close',
    playAgain: 'Play again',
    gotIt: 'Got it',
    replayIntro: 'Show the intro and tips again',
    aboutBody: `
      <p><strong>Venusian Dice</strong> is a fan version of <strong>Martian Dice</strong>, designed by <strong>Scott Almes</strong> and first published in 2011 by Tasty Minstrel Games. Read more about it, and find the real thing, on <a href="https://boardgamegeek.com/boardgame/99875/martian-dice" target="_blank" rel="noopener">BoardGameGeek</a>.</p>
      <p class="muted">It is unofficial and not affiliated with the designer or the publishers. If you like it, buy the game!</p>
      <h3>From dice to browser</h3>
      <ol class="timeline">
        <li>
          <span class="when">2011</span>
          <div><strong>The dice game.</strong> Thirteen custom dice, a push-your-luck turn and a simple question: keep rolling for more Earthlings, or stop before the tanks win?</div>
        </li>
        <li>
          <span class="when">2013</span>
          <div><strong>The Ruby version.</strong> I bought the game at Spiel in Essen in October 2013. Soon after, I implemented the rules in Ruby to explore the strategy, with an AI that tries hundreds of random ways to finish the turn before each move, and a test harness pitting it against random play. In December it became a small web game (Sinatra and jQuery) for playing against the AI: the <em>Christmas Edition</em>, with Santas, reindeer and snowpeople, packaged as a Mac app and a Windows program.</div>
        </li>
        <li>
          <span class="when">2026</span>
          <div><strong>This version.</strong> Ported to TypeScript and running entirely in the browser, with no server or install. Games recorded from the Ruby code were replayed to make sure the rules match exactly. New: the game ends at a target score, up to six players can share one device, and there are four AI levels. The top two compute the best play for a turn exactly; <em>Expert</em> plays for the best chance of winning the game rather than the most points. The Christmas dice are still here: choose the theme under Options. And the aliens moved from Mars to Venus, hence the new name. Ported with the help of LLMs.</div>
        </li>
      </ol>
      <p><a href="https://github.com/mortenjohs/venusian_dice" target="_blank" rel="noopener">Source code on GitHub</a></p>`,
  },
  themes: {
    standard: {
      label: 'Standard',
      title: 'Venusian Dice',
      faces: {
        cow: { one: 'Cow', many: 'Cows' },
        human: { one: 'Human', many: 'Humans' },
        chicken: { one: 'Chicken', many: 'Chickens' },
        deathray,
        tanks: { one: 'Tank', many: 'Tanks' },
      },
    },
    christmas: {
      label: 'Christmas',
      title: 'Venusian Dice – Christmas Edition',
      faces: {
        cow: { one: 'Santa', many: 'Santas' },
        human: { one: 'Snowperson', many: 'Snowpeople' },
        chicken: { one: 'Reindeer', many: 'Reindeer' },
        deathray,
        tanks: { one: 'Fighter jet', many: 'Fighter jets' },
      },
    },
  },
  themeAuto: 'Automatic (Christmas in December)',
  languageAuto: 'Automatic (from the browser)',
  aiLevels: {
    easy: { label: 'Easy', description: 'Tries a few random continuations of the turn' },
    medium: { label: 'Medium', description: 'Tries many random continuations of the turn' },
    hard: { label: 'Hard', description: 'Plays each turn perfectly for the most points' },
    expert: { label: 'Expert', description: 'Plays each turn perfectly for the best chance of winning the game' },
  },
  aiSpeeds: { slow: 'Slow', normal: 'Normal', fast: 'Fast' },

  count: (faces, face, n) => `${n} ${s(n, faces[face].one, faces[face].many)}`,
  list: (items) => list.format(items),

  playerName: (n) => `Player ${n}`,
  human: 'Human',
  ai: (level) => `AI · ${level}`,
  nameLabel: 'Name',
  playerTypeLabel: 'Player type',
  removePlayer: 'Remove player',
  die: 'Die',

  winsWith: (p) => ` wins with ${p} points!`,
  shareWinWith: (p) => ` share the win with ${p} points!`,
  results: 'Results',
  aiBanks: (p, total) => ` banks ${p} ${s(p, 'point', 'points')} (total ${total}).`,
  beatenBy: (f) => ` was beaten by the ${lower(f.tanks.many)}: 0 points.`,
  isPlaying: (level) => ` (${level}) is playing`,
  usedEveryDie: ' used every die',
  nothingToKeep: ' has nothing to keep',
  turnOverEndIt: ': the turn is over. End it to score.',
  yourTurnRoll: ', your turn: roll the dice!',
  rollOrBank: ', roll again or bank your points.',
  chooseFace: ', choose a face to keep.',

  turnScore: 'Turn score: ',
  versus: 'vs',
  outnumber: (f) => `${f.tanks.many} outnumber ${lower(f.deathray.many)}: scoring 0 for now.`,
  allThreeBonus: 'All three kinds: +3 bonus!',
  keepForBonus: (f, kind) => `Keep ${lower(f[kind].many)} too for a +3 bonus.`,

  rolling: 'Rolling…',
  rolled: 'Rolled',
  gameOver: 'Game over.',
  noDiceLeft: 'No dice left',
  diceToRoll: (n) => `${n} ${s(n, 'die', 'dice')} to roll`,
  everyDieKept: 'Every die is kept.',
  pickFace: 'Rolled: pick one face to keep',
  nothingYouCanKeep: 'Rolled: nothing you can keep',
  keep: (c) => `Keep ${c}`,
  alreadyKept: (c) => `${c} (already kept)`,
  setAside: (c) => `${c}: set aside`,
  nothingBut: (f) => `Nothing but ${lower(f.tanks.many)}!`,

  rollDice: (n) => `Roll ${n} ${s(n, 'die', 'dice')}`,
  bankPoints: (p) => `Bank ${p} ${s(p, 'point', 'points')}`,
  endTurn: 'End turn',
  bankTitle: 'Bank the points and end your turn (B)',
  endTurnTitle: 'End your turn with 0 points (B)',
  continue: 'Continue',
  continueYourTurn: 'Continue: your turn',
  continueTurnOf: (name) => `Continue: ${name}'s turn`,

  round: (r, target) => `Round ${r} · first to ${target}`,
  final: (target) => `Final · first to ${target}`,

  rules: (f, img) => `
    <p>You are Venusians abducting Earthlings. Score the most points; the game ends after the round in which someone reaches the target score.</p>
    <h3>Your turn</h3>
    <ul>
      <li><strong>Roll</strong> all your free dice. ${img('tanks')} ${f.tanks.many} are set aside automatically.</li>
      <li><strong>Keep</strong> all dice of one face: ${img('deathray')} ${lower(f.deathray.many)}, or one kind of Earthling: ${img('cow')} ${lower(f.cow.many)}, ${img('human')} ${lower(f.human.many)} or ${img('chicken')} ${lower(f.chicken.many)}.</li>
      <li>Each kind of Earthling can be kept only <em>once</em> per turn; ${lower(f.deathray.many)} can be kept again and again.</li>
      <li>Then roll the rest again, or <strong>bank</strong> your points and end the turn.</li>
      <li>If you can't keep anything after a roll, or every die is kept, your turn ends at once and is scored.</li>
    </ul>
    <h3>Scoring</h3>
    <ul>
      <li>1 point per Earthling kept, +3 if you kept all three kinds.</li>
      <li>But if ${lower(f.tanks.many)} outnumber ${lower(f.deathray.many)} when the turn ends, it scores 0.</li>
      <li>${f.deathray.one} is on two faces of each die, so it comes up twice as often.</li>
    </ul>
    <h3>Shortcuts</h3>
    <p><kbd>R</kbd> roll, <kbd>B</kbd> bank, <kbd>C</kbd> or <kbd>Enter</kbd> continue after an AI's turn.</p>`,

  welcome: {
    cards: [
      {
        title: 'Welcome, Venusian!',
        body: (f, img, target) => `
          <p>Your mission: abduct Earthlings. ${img('cow')} ${lower(f.cow.many)}, ${img('human')} ${lower(f.human.many)} and ${img('chicken')} ${lower(f.chicken.many)}.</p>
          <p>Players take turns rolling 13 dice. The first to reach ${target} points ends the game, but the round is played to the end, so everyone gets the same number of turns.</p>`,
      },
      {
        title: 'Roll, keep, roll again',
        body: (f, img) => `
          <p>After each roll, keep <strong>all</strong> the dice of one face, then roll the rest again. ${img('tanks')} ${f.tanks.many} are set aside by themselves.</p>
          <p>Each kind of Earthling can be kept only once per turn; ${img('deathray')} ${lower(f.deathray.many)} as often as you like.</p>`,
      },
      {
        title: 'Know when to stop',
        body: (f) => `
          <p>Stop whenever you like and bank your points: 1 per Earthling, +3 if you have all three kinds.</p>
          <p>But if ${lower(f.tanks.many)} outnumber your ${lower(f.deathray.many)} when the turn ends, it scores 0.</p>`,
      },
    ],
    step: (n, total) => `${n} / ${total}`,
    showTips: 'Show tips while I play',
    skip: 'Skip',
    back: 'Back',
    next: 'Next',
    play: 'Let’s play!',
  },

  tips: {
    roll: () => 'Roll the dice to start your turn (shortcut R).',
    tanks: (f) => `${f.tanks.many} are set aside at once and can’t be rolled again. By the end of the turn you need at least as many ${lower(f.deathray.many)}, or it scores 0.`,
    keep: (f) => `Pick a group to keep all the dice of that face: each kind of Earthling once per turn, ${lower(f.deathray.many)} as often as you like.`,
    earthlings: (f) => `Each Earthling kept is worth 1 point. Keep ${lower(f.cow.many)}, ${lower(f.human.many)} and ${lower(f.chicken.many)} in one turn for a +3 bonus.`,
    bank: (f) => `Bank to add these points to your score and end your turn (B). Rolling again may bring more Earthlings, or more ${lower(f.tanks.many)}.`,
    danger: (f) => `${f.tanks.many} outnumber your ${lower(f.deathray.many)}, so ending the turn now scores 0. Roll again and keep ${lower(f.deathray.many)} to catch up.`,
    turnOver: () => 'When a roll leaves nothing you can keep, or every die is kept, the turn is over. End it to score what you have.',
    ai: (_f, name) => `${name} is played by the computer. Watch what it keeps; when it’s done, press Continue (C).`,
    scores: () => 'Banked points add up here. The full rules are always under How to play.',
  },
  tip: 'Tip',
  noMoreTips: 'No more tips',

  log(e, f) {
    switch (e.type) {
      case 'rolled':
        return `rolled ${e.faces.map(([face, n]) => this.count(f, face, n)).join(', ')}.`
      case 'kept':
        return `kept ${this.count(f, e.face, e.n)}.`
      case 'usedEveryDie':
        return 'used every die: turn over.'
      case 'nothingToKeep':
        return 'had nothing to keep: turn over.'
      case 'bust':
        return `was beaten by the ${lower(f.tanks.many)}: 0 points.`
      case 'banked':
        return `banked ${e.score} ${s(e.score, 'point', 'points')} (total ${e.total}).`
      case 'wins':
        return `wins with ${e.score}!`
      case 'shareWin':
        return `and ${list.format(e.others)} share the win with ${e.score}!`
    }
  },

  resultsWins: (name) => `${name} wins!`,
  resultsShareWin: (names) => `${list.format(names)} share the win!`,
  resultsSub: (p, r) => `With ${p} points, after ${r} ${s(r, 'round', 'rounds')}.`,
  scoreByRound: 'Score by round',
  abductedByAll: 'Earthlings abducted by all players',
  abductedByPlayer: 'Earthlings abducted, by player',
  roundAxis: 'Round',
  start: 'Start',
  afterRound: (r) => `After round ${r}`,
  target: (n) => `Target ${n}`,
  inAll: (n) => `${n} in all`,
  statsTitle: 'Turns, player by player',
  statsPlayer: 'Player',
  statsRolls: 'Rolls per turn',
  statsDiceLeft: 'Dice left per turn',
  statsBestTurn: 'Best turn',
  statsTanks: (f) => `${f.tanks.many} rolled`,
}

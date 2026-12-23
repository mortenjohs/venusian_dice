import { lower, type Strings } from './types'

// Norwegian (bokmål).
const s = (n: number, one: string, many: string) => (n === 1 ? one : many)
const list = new Intl.ListFormat('nb', { type: 'conjunction' })

const deathray = { one: 'Dødsstråle', many: 'Dødsstråler' }

export const nb: Strings = {
  lang: 'nb',
  page: {
    by: 'av',
    newGame: 'Nytt spill',
    howToPlay: 'Slik spiller du',
    about: 'Om',
    options: 'Innstillinger',
    currentTurn: 'Denne runden',
    keptThisTurn: 'Beholdt denne runden',
    rollShortcut: 'Snarvei: R',
    bankShortcut: 'Snarvei: B',
    continueShortcut: 'Snarvei: C eller Enter',
    scores: 'Poeng',
    gameLog: 'Spillogg',
    footerCredit:
      'En uoffisiell fanversjon av Martian Dice, et spill av Scott Almes (<a href="https://boardgamegeek.com/boardgame/99875/martian-dice">BoardGameGeek</a>).',
    sourceOnGitHub: 'Kildekode på GitHub',
    passDeviceTo: 'Gi enheten til',
    startTurn: 'Start runden',
    newGameIntro: 'Spill på én enhet: bland mennesker og KI-er i den rekkefølgen du vil. Det spilles i denne rekkefølgen, med mindre den er tilfeldig.',
    addPlayer: 'Legg til spiller',
    firstTo: 'Først til',
    randomOrder: 'Tilfeldig rekkefølge (å spille sist er en fordel)',
    points: 'poeng',
    cancel: 'Avbryt',
    startGame: 'Start spillet',
    theme: 'Tema',
    aiSpeed: 'KI-hastighet',
    language: 'Språk',
    animations: 'Animasjoner: stjernehimmel, snø og terninger i bevegelse',
    reducedMotionNote: 'Enheten din ber om mindre bevegelse, så animasjonene er av.',
    done: 'Ferdig',
    close: 'Lukk',
    playAgain: 'Spill igjen',
    gotIt: 'Skjønner',
    replayIntro: 'Vis introduksjonen og tipsene igjen',
    aboutBody: `
      <p><strong>Venusian Dice</strong> er en fanversjon av <strong>Martian Dice</strong>, laget av <strong>Scott Almes</strong> og først utgitt i 2011 av Tasty Minstrel Games. Les mer om spillet, og finn det ekte, på <a href="https://boardgamegeek.com/boardgame/99875/martian-dice" target="_blank" rel="noopener">BoardGameGeek</a>.</p>
      <p class="muted">Den er uoffisiell og har ingen tilknytning til spilldesigneren eller forlagene. Liker du den, så kjøp spillet!</p>
      <h3>Fra terninger til nettleser</h3>
      <ol class="timeline">
        <li>
          <span class="when">2011</span>
          <div><strong>Terningspillet.</strong> Tretten spesialterninger, en tur der du frister flaksen, og ett enkelt spørsmål: kaste videre for flere jordboere, eller stoppe før stridsvognene vinner?</div>
        </li>
        <li>
          <span class="when">2013</span>
          <div><strong>Ruby-versjonen.</strong> Jeg kjøpte spillet på Spiel i Essen i oktober 2013. Kort tid etter programmerte jeg reglene i Ruby for å utforske strategien, med en KI som prøver hundrevis av tilfeldige måter å fullføre runden på før hvert trekk, og et testoppsett som lot den spille mot tilfeldig spill. I desember ble det et lite nettspill (Sinatra og jQuery) for å spille mot KI-en: <em>Juleutgaven</em>, med julenisser, reinsdyr og snømenn, pakket som Mac-app og Windows-program.</div>
        </li>
        <li>
          <span class="when">2026</span>
          <div><strong>Denne versjonen.</strong> Skrevet om til TypeScript og kjører helt i nettleseren, uten server eller installasjon. Partier tatt opp fra Ruby-koden ble spilt av på nytt for å sikre at reglene er nøyaktig like. Nytt: spillet slutter ved en målpoengsum, opptil seks spillere kan dele én enhet, og det er fire KI-nivåer. De to øverste regner ut det beste spillet for en tur nøyaktig; <em>Ekspert</em> spiller for best mulig sjanse til å vinne spillet heller enn for flest poeng. Juleterningene er fortsatt med: velg tema under Innstillinger. Og romvesenene flyttet fra Mars til Venus, derav det nye navnet. Skrevet om med hjelp fra LLM-er.</div>
        </li>
      </ol>
      <p><a href="https://github.com/mortenjohs/venusian_dice" target="_blank" rel="noopener">Kildekode på GitHub</a></p>`,
  },
  themes: {
    standard: {
      label: 'Standard',
      title: 'Venusian Dice',
      faces: {
        cow: { one: 'Ku', many: 'Kyr' },
        human: { one: 'Menneske', many: 'Mennesker' },
        chicken: { one: 'Høne', many: 'Høner' },
        deathray,
        tanks: { one: 'Stridsvogn', many: 'Stridsvogner' },
      },
    },
    christmas: {
      label: 'Jul',
      title: 'Venusian Dice – Juleutgaven',
      faces: {
        cow: { one: 'Julenisse', many: 'Julenisser' },
        human: { one: 'Snømann', many: 'Snømenn' },
        chicken: { one: 'Reinsdyr', many: 'Reinsdyr' },
        deathray,
        tanks: { one: 'Jagerfly', many: 'Jagerfly' },
      },
    },
  },
  themeAuto: 'Automatisk (jul i desember)',
  languageAuto: 'Automatisk (fra nettleseren)',
  aiLevels: {
    easy: { label: 'Lett', description: 'Prøver noen få tilfeldige fortsettelser av runden' },
    medium: { label: 'Middels', description: 'Prøver mange tilfeldige fortsettelser av runden' },
    hard: { label: 'Vanskelig', description: 'Spiller hver tur perfekt for flest mulig poeng' },
    expert: { label: 'Ekspert', description: 'Spiller hver tur perfekt for best mulig sjanse til å vinne spillet' },
  },
  aiSpeeds: { slow: 'Sakte', normal: 'Normal', fast: 'Rask' },

  count: (faces, face, n) => `${n} ${lower(s(n, faces[face].one, faces[face].many))}`,
  list: (items) => list.format(items),

  playerName: (n) => `Spiller ${n}`,
  human: 'Menneske',
  ai: (level) => `KI · ${level}`,
  nameLabel: 'Navn',
  playerTypeLabel: 'Spillertype',
  removePlayer: 'Fjern spiller',
  die: 'Terning',

  winsWith: (p) => ` vinner med ${p} poeng!`,
  shareWinWith: (p) => ` deler seieren med ${p} poeng!`,
  results: 'Resultater',
  aiBanks: (p, total) => ` sikrer ${p} poeng (totalt ${total}).`,
  beatenBy: (f) => ` ble slått av ${lower(f.tanks.many)}: 0 poeng.`,
  isPlaying: (level) => ` (${level}) spiller`,
  usedEveryDie: ' brukte alle terningene',
  nothingToKeep: ' har ingenting å beholde',
  turnOverEndIt: ': runden er over. Avslutt den for å få poengene.',
  yourTurnRoll: ', din tur: kast terningene!',
  rollOrBank: ', kast igjen eller sikre poengene.',
  chooseFace: ', velg en side å beholde.',

  turnScore: 'Poeng denne runden: ',
  versus: 'mot',
  outnumber: (f) => `Flere ${lower(f.tanks.many)} enn ${lower(f.deathray.many)}: 0 poeng foreløpig.`,
  allThreeBonus: 'Alle tre slagene: +3 i bonus!',
  keepForBonus: (f, kind) => `Behold ${lower(f[kind].many)} også for +3 i bonus.`,

  rolling: 'Kaster…',
  rolled: 'Kastet',
  gameOver: 'Spillet er over.',
  noDiceLeft: 'Ingen terninger igjen',
  diceToRoll: (n) => `${n} ${s(n, 'terning', 'terninger')} å kaste`,
  everyDieKept: 'Alle terningene er beholdt.',
  pickFace: 'Kastet: velg én side å beholde',
  nothingYouCanKeep: 'Kastet: ingenting du kan beholde',
  keep: (c) => `Behold ${c}`,
  alreadyKept: (c) => `${c} (allerede beholdt)`,
  setAside: (c) => `${c}: lagt til side`,
  nothingBut: (f) => `Bare ${lower(f.tanks.many)}!`,

  rollDice: (n) => `Kast ${n} ${s(n, 'terning', 'terninger')}`,
  bankPoints: (p) => `Sikre ${p} poeng`,
  endTurn: 'Avslutt runden',
  bankTitle: 'Sikre poengene og avslutt runden (B)',
  endTurnTitle: 'Avslutt runden med 0 poeng (B)',
  continue: 'Fortsett',
  continueYourTurn: 'Fortsett: din tur',
  continueTurnOf: (name) => `Fortsett: ${name} sin tur`,

  round: (r, target) => `Runde ${r} · først til ${target}`,
  final: (target) => `Ferdig · først til ${target}`,

  rules: (f, img) => `
    <p>Du er venusianere som bortfører jordboere. Få flest poeng; spillet slutter etter runden der noen når målet.</p>
    <h3>Din tur</h3>
    <ul>
      <li><strong>Kast</strong> alle de frie terningene. ${img('tanks')} ${f.tanks.many} legges automatisk til side.</li>
      <li><strong>Behold</strong> alle terningene med samme side: ${img('deathray')} ${lower(f.deathray.many)}, eller ett slag jordboere: ${img('cow')} ${lower(f.cow.many)}, ${img('human')} ${lower(f.human.many)} eller ${img('chicken')} ${lower(f.chicken.many)}.</li>
      <li>Hvert slag jordboere kan bare beholdes <em>én gang</em> per tur; ${lower(f.deathray.many)} kan beholdes igjen og igjen.</li>
      <li>Kast så resten på nytt, eller <strong>sikre</strong> poengene og avslutt runden.</li>
      <li>Kan du ikke beholde noe etter et kast, eller er alle terningene beholdt, er runden over med én gang og poengene telles.</li>
    </ul>
    <h3>Poeng</h3>
    <ul>
      <li>1 poeng per jordboer du beholder, +3 hvis du beholdt alle tre slagene.</li>
      <li>Men er det flere ${lower(f.tanks.many)} enn ${lower(f.deathray.many)} når runden slutter, gir den 0 poeng.</li>
      <li>${f.deathray.one} står på to sider av hver terning, så den kommer opp dobbelt så ofte.</li>
    </ul>
    <h3>Snarveier</h3>
    <p><kbd>R</kbd> kast, <kbd>B</kbd> sikre, <kbd>C</kbd> eller <kbd>Enter</kbd> fortsett etter runden til en KI.</p>`,

  welcome: {
    cards: [
      {
        title: 'Velkommen, venusianer!',
        body: (f, img, target) => `
          <p>Oppdraget ditt: bortføre jordboere. ${img('cow')} ${lower(f.cow.many)}, ${img('human')} ${lower(f.human.many)} og ${img('chicken')} ${lower(f.chicken.many)}.</p>
          <p>Spillerne kaster 13 terninger etter tur. Den første som når ${target} poeng, avslutter spillet, men runden spilles ferdig, så alle får like mange turer.</p>`,
      },
      {
        title: 'Kast, behold, kast igjen',
        body: (f, img) => `
          <p>Etter hvert kast beholder du <strong>alle</strong> terningene med én side og kaster resten på nytt. ${img('tanks')} ${f.tanks.many} legges til side av seg selv.</p>
          <p>Hvert slag jordboere kan bare beholdes én gang per runde; ${img('deathray')} ${lower(f.deathray.many)} så ofte du vil.</p>`,
      },
      {
        title: 'Vit når du skal stoppe',
        body: (f) => `
          <p>Stopp når du vil og sikre poengene: 1 per jordboer, +3 hvis du har alle tre slagene.</p>
          <p>Men er det flere ${lower(f.tanks.many)} enn ${lower(f.deathray.many)} når runden slutter, gir den 0 poeng.</p>`,
      },
    ],
    step: (n, total) => `${n} / ${total}`,
    showTips: 'Vis tips mens jeg spiller',
    skip: 'Hopp over',
    back: 'Tilbake',
    next: 'Neste',
    play: 'Sett i gang!',
  },

  tips: {
    roll: () => 'Kast terningene for å starte runden din (snarvei R).',
    tanks: (f) => `${f.tanks.many} legges til side med én gang og kan ikke kastes på nytt. Når runden slutter, trenger du minst like mange ${lower(f.deathray.many)}, ellers gir den 0 poeng.`,
    keep: (f) => `Velg en gruppe for å beholde alle terningene med den siden: hvert slag jordboere én gang per runde, ${lower(f.deathray.many)} så ofte du vil.`,
    earthlings: (f) => `Hver jordboer du beholder, gir 1 poeng. Behold ${lower(f.cow.many)}, ${lower(f.human.many)} og ${lower(f.chicken.many)} i samme runde for +3 i bonus.`,
    bank: (f) => `Sikre for å legge poengene til summen din og avslutte runden (B). Kaster du igjen, kan du få flere jordboere, eller flere ${lower(f.tanks.many)}.`,
    danger: (f) => `Det er flere ${lower(f.tanks.many)} enn ${lower(f.deathray.many)}, så avslutter du nå, får du 0 poeng. Kast igjen og behold ${lower(f.deathray.many)} for å ta dem igjen.`,
    turnOver: () => 'Kan du ikke beholde noe etter et kast, eller er alle terningene beholdt, er runden over. Avslutt den for å få poengene.',
    ai: (_f, name) => `${name} spilles av datamaskinen. Se hva den beholder; når den er ferdig, trykk Fortsett (C).`,
    scores: () => 'Poengene du sikrer, legges sammen her. Hele reglene finner du alltid under Slik spiller du.',
  },
  tip: 'Tips',
  noMoreTips: 'Ingen flere tips',

  log(e, f) {
    switch (e.type) {
      case 'rolled':
        return `kastet ${e.faces.map(([face, n]) => this.count(f, face, n)).join(', ')}.`
      case 'kept':
        return `beholdt ${this.count(f, e.face, e.n)}.`
      case 'usedEveryDie':
        return 'brukte alle terningene: runden er over.'
      case 'nothingToKeep':
        return 'hadde ingenting å beholde: runden er over.'
      case 'bust':
        return `ble slått av ${lower(f.tanks.many)}: 0 poeng.`
      case 'banked':
        return `sikret ${e.score} poeng (totalt ${e.total}).`
      case 'wins':
        return `vinner med ${e.score}!`
      case 'shareWin':
        return `og ${list.format(e.others)} deler seieren med ${e.score}!`
    }
  },

  resultsWins: (name) => `${name} vinner!`,
  resultsShareWin: (names) => `${list.format(names)} deler seieren!`,
  resultsSub: (p, r) => `Med ${p} poeng, etter ${r} ${s(r, 'runde', 'runder')}.`,
  scoreByRound: 'Poeng per runde',
  abductedByAll: 'Jordboere bortført av alle spillerne',
  abductedByPlayer: 'Jordboere bortført, per spiller',
  roundAxis: 'Runde',
  start: 'Start',
  afterRound: (r) => `Etter runde ${r}`,
  target: (n) => `Mål ${n}`,
  inAll: (n) => `${n} til sammen`,
  statsTitle: 'Rundene, spiller for spiller',
  statsPlayer: 'Spiller',
  statsRolls: 'Kast per runde',
  statsDiceLeft: 'Terninger igjen per runde',
  statsBestTurn: 'Beste runde',
  statsTanks: (f) => `${f.tanks.many} totalt`,
}

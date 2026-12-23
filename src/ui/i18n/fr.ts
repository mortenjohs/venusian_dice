import { lower, type Strings } from './types'

// French: 0 and 1 take the singular. Spaces before : ! ? are non-breaking
// (  before a colon, a narrow   before ! and ?).
const s = (n: number, one: string, many: string) => (n <= 1 ? one : many)
const list = new Intl.ListFormat('fr', { type: 'conjunction' })

const deathray = { one: 'Rayon de la mort', many: 'Rayons de la mort' }

/** "de chars", but "d’avions", "d’humains": de, elided before a vowel or a mute h. */
const de = (word: string) => (/^[aeiouyàâéèêh]/i.test(word) ? `d’${word}` : `de ${word}`)

export const fr: Strings = {
  lang: 'fr',
  page: {
    by: 'par',
    newGame: 'Nouvelle partie',
    howToPlay: 'Règles',
    about: 'À propos',
    options: 'Options',
    currentTurn: 'Tour en cours',
    keptThisTurn: 'Gardés ce tour-ci',
    rollShortcut: 'Raccourci : R',
    bankShortcut: 'Raccourci : B',
    continueShortcut: 'Raccourci : C ou Entrée',
    scores: 'Scores',
    gameLog: 'Journal de la partie',
    footerCredit:
      'Une version de fan non officielle de Martian Dice, un jeu de Scott Almes (<a href="https://boardgamegeek.com/boardgame/99875/martian-dice">BoardGameGeek</a>).',
    sourceOnGitHub: 'Code source sur GitHub',
    passDeviceTo: 'Passe l’appareil à',
    startTurn: 'Commencer le tour',
    newGameIntro: 'Joue sur un seul appareil : mélange humains et IA dans l’ordre que tu veux. On joue dans cet ordre, sauf si l’ordre est aléatoire.',
    addPlayer: 'Ajouter un joueur',
    firstTo: 'Premier à',
    randomOrder: 'Ordre aléatoire (jouer en dernier est un avantage)',
    points: 'points',
    cancel: 'Annuler',
    startGame: 'Commencer',
    theme: 'Thème',
    aiSpeed: 'Vitesse de l’IA',
    language: 'Langue',
    animations: 'Animations : ciel étoilé, neige et dés en mouvement',
    reducedMotionNote: 'Ton appareil demande de réduire les animations, elles restent donc désactivées.',
    done: 'OK',
    close: 'Fermer',
    playAgain: 'Rejouer',
    gotIt: 'Compris',
    replayIntro: 'Revoir l’introduction et les conseils',
    aboutBody: `
      <p><strong>Venusian Dice</strong> est une version de fan de <strong>Martian Dice</strong>, un jeu conçu par <strong>Scott Almes</strong> et publié pour la première fois en 2011 par Tasty Minstrel Games. Pour en savoir plus, et trouver le vrai jeu, va sur <a href="https://boardgamegeek.com/boardgame/99875/martian-dice" target="_blank" rel="noopener">BoardGameGeek</a>.</p>
      <p class="muted">Elle n’est pas officielle et n’a aucun lien avec l’auteur ni avec les éditeurs. Si elle te plaît, achète le jeu !</p>
      <h3>Des dés au navigateur</h3>
      <ol class="timeline">
        <li>
          <span class="when">2011</span>
          <div><strong>Le jeu de dés.</strong> Treize dés spéciaux, un tour où l’on tente sa chance et une question simple : continuer à lancer pour enlever plus de Terriens, ou s’arrêter avant que les chars ne gagnent ?</div>
        </li>
        <li>
          <span class="when">2013</span>
          <div><strong>La version Ruby.</strong> J’ai acheté le jeu au salon Spiel d’Essen en octobre 2013. Peu après, j’en ai programmé les règles en Ruby pour explorer la stratégie, avec une IA qui essaie des centaines de façons aléatoires de finir le tour avant chaque coup, et un banc d’essai qui la faisait jouer contre le hasard. En décembre, c’est devenu un petit jeu web (Sinatra et jQuery) pour jouer contre l’IA : l’<em>Édition de Noël</em>, avec pères Noël, rennes et bonshommes de neige, en application Mac et en programme Windows.</div>
        </li>
        <li>
          <span class="when">2026</span>
          <div><strong>Cette version.</strong> Réécrite en TypeScript, elle tourne entièrement dans le navigateur, sans serveur ni installation. Des parties enregistrées avec le code Ruby ont été rejouées pour vérifier que les règles sont exactement les mêmes. Nouveau : la partie s’arrête à un score cible, jusqu’à six joueurs peuvent partager un appareil, et l’IA a quatre niveaux. Les deux plus forts calculent exactement le meilleur jeu pour un tour ; <em>Expert</em> joue pour avoir le plus de chances de gagner la partie plutôt que le plus de points. Les dés de Noël sont toujours là : choisis le thème dans les Options. Et les extraterrestres ont quitté Mars pour Vénus, d’où le nouveau nom. Réécrite avec l’aide de LLM.</div>
        </li>
      </ol>
      <p><a href="https://github.com/mortenjohs/venusian_dice" target="_blank" rel="noopener">Code source sur GitHub</a></p>`,
  },
  themes: {
    standard: {
      label: 'Standard',
      title: 'Venusian Dice',
      faces: {
        cow: { one: 'Vache', many: 'Vaches' },
        human: { one: 'Humain', many: 'Humains' },
        chicken: { one: 'Poule', many: 'Poules' },
        deathray,
        tanks: { one: 'Char', many: 'Chars' },
      },
    },
    christmas: {
      label: 'Noël',
      title: 'Venusian Dice – Édition de Noël',
      faces: {
        cow: { one: 'Père Noël', many: 'Pères Noël' },
        human: { one: 'Bonhomme de neige', many: 'Bonshommes de neige' },
        chicken: { one: 'Renne', many: 'Rennes' },
        deathray,
        tanks: { one: 'Avion de chasse', many: 'Avions de chasse' },
      },
    },
  },
  themeAuto: 'Automatique (Noël en décembre)',
  languageAuto: 'Automatique (selon le navigateur)',
  aiLevels: {
    easy: { label: 'Facile', description: 'Essaie quelques suites aléatoires du tour' },
    medium: { label: 'Moyen', description: 'Essaie de nombreuses suites aléatoires du tour' },
    hard: { label: 'Difficile', description: 'Joue chaque tour parfaitement pour marquer le plus de points' },
    expert: { label: 'Expert', description: 'Joue chaque tour parfaitement pour avoir le plus de chances de gagner la partie' },
  },
  aiSpeeds: { slow: 'Lente', normal: 'Normale', fast: 'Rapide' },

  count: (faces, face, n) => `${n} ${lower(s(n, faces[face].one, faces[face].many))}`,
  list: (items) => list.format(items),

  playerName: (n) => `Joueur ${n}`,
  human: 'Humain',
  ai: (level) => `IA · ${level}`,
  nameLabel: 'Nom',
  playerTypeLabel: 'Type de joueur',
  removePlayer: 'Retirer le joueur',
  die: 'Dé',

  winsWith: (p) => ` gagne avec ${p} ${s(p, 'point', 'points')} !`,
  shareWinWith: (p) => ` se partagent la victoire avec ${p} ${s(p, 'point', 'points')} !`,
  results: 'Résultats',
  aiBanks: (p, total) => ` encaisse ${p} ${s(p, 'point', 'points')} (total ${total}).`,
  beatenBy: (f) => ` a été battu par les ${lower(f.tanks.many)} : 0 point.`,
  isPlaying: (level) => ` (${level}) joue`,
  usedEveryDie: ' a utilisé tous ses dés',
  nothingToKeep: ' n’a rien à garder',
  turnOverEndIt: ' : le tour est fini. Termine-le pour marquer.',
  yourTurnRoll: ', à toi : lance les dés !',
  rollOrBank: ', relance ou encaisse tes points.',
  chooseFace: ', choisis une face à garder.',

  turnScore: 'Score du tour : ',
  versus: 'vs',
  outnumber: (f) => `Plus ${de(lower(f.tanks.many))} que ${de(lower(f.deathray.many))} : 0 point pour l’instant.`,
  allThreeBonus: 'Les trois espèces : bonus de +3 !',
  keepForBonus: (f, kind) => `Garde aussi des ${lower(f[kind].many)} pour un bonus de +3.`,

  rolling: 'Les dés roulent…',
  rolled: 'Lancer',
  gameOver: 'Partie terminée.',
  noDiceLeft: 'Plus aucun dé',
  diceToRoll: (n) => `${n} ${s(n, 'dé', 'dés')} à lancer`,
  everyDieKept: 'Tous les dés sont gardés.',
  pickFace: 'Lancer : choisis une face à garder',
  nothingYouCanKeep: 'Lancer : rien à garder',
  keep: (c) => `Garder ${c}`,
  alreadyKept: (c) => `${c} (espèce déjà gardée)`,
  setAside: (c) => `${c} : mis de côté`,
  nothingBut: (f) => `Rien que des ${lower(f.tanks.many)} !`,

  rollDice: (n) => `Lancer ${n} ${s(n, 'dé', 'dés')}`,
  bankPoints: (p) => `Encaisser ${p} ${s(p, 'point', 'points')}`,
  endTurn: 'Finir le tour',
  bankTitle: 'Encaisser les points et finir ton tour (B)',
  endTurnTitle: 'Finir ton tour avec 0 point (B)',
  continue: 'Continuer',
  continueYourTurn: 'Continuer : à toi',
  continueTurnOf: (name) => `Continuer : au tour de ${name}`,

  round: (r, target) => `Manche ${r} · premier à ${target}`,
  final: (target) => `Terminé · premier à ${target}`,

  rules: (f, img) => `
    <p>Tu es un Vénusien qui enlève des Terriens. Marque le plus de points ; la partie s’arrête à la fin de la manche où quelqu’un atteint le score cible.</p>
    <h3>Ton tour</h3>
    <ul>
      <li><strong>Lance</strong> tous tes dés libres. Les ${img('tanks')} ${lower(f.tanks.many)} sont mis de côté automatiquement.</li>
      <li><strong>Garde</strong> tous les dés d’une même face : ${img('deathray')} ${lower(f.deathray.many)}, ou une espèce de Terriens : ${img('cow')} ${lower(f.cow.many)}, ${img('human')} ${lower(f.human.many)} ou ${img('chicken')} ${lower(f.chicken.many)}.</li>
      <li>Chaque espèce de Terriens ne peut être gardée qu’<em>une fois</em> par tour ; les ${lower(f.deathray.many)} peuvent être gardés encore et encore.</li>
      <li>Ensuite, relance le reste, ou <strong>encaisse</strong> tes points pour finir le tour.</li>
      <li>Si tu ne peux rien garder après un lancer, ou si tous les dés sont gardés, ton tour s’arrête aussitôt et il est compté.</li>
    </ul>
    <h3>Score</h3>
    <ul>
      <li>1 point par Terrien gardé, +3 si tu as gardé les trois espèces.</li>
      <li>Mais s’il y a plus ${de(lower(f.tanks.many))} que ${de(lower(f.deathray.many))} à la fin du tour, il rapporte 0 point.</li>
      <li>Le ${lower(f.deathray.one)} occupe deux faces de chaque dé : il sort donc deux fois plus souvent.</li>
    </ul>
    <h3>Raccourcis</h3>
    <p><kbd>R</kbd> lancer, <kbd>B</kbd> encaisser, <kbd>C</kbd> ou <kbd>Entrée</kbd> continuer après le tour d’une IA.</p>`,

  welcome: {
    cards: [
      {
        title: 'Bienvenue, Vénusien !',
        body: (f, img, target) => `
          <p>Ta mission : enlever des Terriens. ${img('cow')} ${lower(f.cow.many)}, ${img('human')} ${lower(f.human.many)} et ${img('chicken')} ${lower(f.chicken.many)}.</p>
          <p>Chacun son tour, on lance 13 dés. Le premier à atteindre ${target} points met fin à la partie, mais la manche est jouée jusqu’au bout, pour que chacun ait autant de tours.</p>`,
      },
      {
        title: 'Lancer, garder, relancer',
        body: (f, img) => `
          <p>Après chaque lancer, garde <strong>tous</strong> les dés d’une même face, puis relance le reste. Les ${img('tanks')} ${lower(f.tanks.many)} sont mis de côté tout seuls.</p>
          <p>Chaque espèce de Terriens ne peut être gardée qu’une fois par tour ; les ${img('deathray')} ${lower(f.deathray.many)}, autant que tu veux.</p>`,
      },
      {
        title: 'Sache t’arrêter',
        body: (f) => `
          <p>Arrête-toi quand tu veux et encaisse tes points : 1 par Terrien, +3 si tu as les trois espèces.</p>
          <p>Mais s’il y a plus ${de(lower(f.tanks.many))} que ${de(lower(f.deathray.many))} à la fin du tour, il rapporte 0 point.</p>`,
      },
    ],
    step: (n, total) => `${n} / ${total}`,
    showTips: 'Afficher des conseils pendant que je joue',
    skip: 'Passer',
    back: 'Retour',
    next: 'Suivant',
    play: 'C’est parti !',
  },

  tips: {
    roll: () => 'Lance les dés pour commencer ton tour (raccourci R).',
    tanks: (f) => `Les ${lower(f.tanks.many)} sont mis de côté aussitôt et ne peuvent pas être relancés. À la fin du tour, il te faut au moins autant ${de(lower(f.deathray.many))}, sinon il rapporte 0 point.`,
    keep: (f) => `Choisis un groupe pour garder tous les dés de cette face : chaque espèce de Terriens une fois par tour, les ${lower(f.deathray.many)} autant que tu veux.`,
    earthlings: (f) => `Chaque Terrien gardé rapporte 1 point. Garde des ${lower(f.cow.many)}, des ${lower(f.human.many)} et des ${lower(f.chicken.many)} dans le même tour pour un bonus de +3.`,
    bank: (f) => `Encaisse pour ajouter ces points à ton score et finir ton tour (B). Relancer peut amener d’autres Terriens, ou d’autres ${lower(f.tanks.many)}.`,
    danger: (f) => `Il y a plus ${de(lower(f.tanks.many))} que ${de(lower(f.deathray.many))} : finir le tour maintenant rapporte 0 point. Relance et garde des ${lower(f.deathray.many)} pour rattraper.`,
    turnOver: () => 'Quand un lancer ne laisse rien à garder, ou que tous les dés sont gardés, le tour est fini. Termine-le pour marquer tes points.',
    ai: (_f, name) => `${name} est joué par l’ordinateur. Regarde ce qu’il garde ; quand il a fini, appuie sur Continuer (C).`,
    scores: () => 'Les points encaissés s’additionnent ici. Les règles complètes sont toujours sous Règles.',
  },
  tip: 'Conseil',
  noMoreTips: 'Plus de conseils',

  log(e, f) {
    switch (e.type) {
      case 'rolled':
        return `a lancé ${e.faces.map(([face, n]) => this.count(f, face, n)).join(', ')}.`
      case 'kept':
        return `a gardé ${this.count(f, e.face, e.n)}.`
      case 'usedEveryDie':
        return 'a utilisé tous ses dés : tour fini.'
      case 'nothingToKeep':
        return 'n’avait rien à garder : tour fini.'
      case 'bust':
        return `a été battu par les ${lower(f.tanks.many)} : 0 point.`
      case 'banked':
        return `a encaissé ${e.score} ${s(e.score, 'point', 'points')} (total ${e.total}).`
      case 'wins':
        return `gagne avec ${e.score} !`
      case 'shareWin':
        return `et ${list.format(e.others)} se partagent la victoire avec ${e.score} !`
    }
  },

  resultsWins: (name) => `${name} gagne !`,
  resultsShareWin: (names) => `${list.format(names)} se partagent la victoire !`,
  resultsSub: (p, r) => `Avec ${p} ${s(p, 'point', 'points')}, en ${r} ${s(r, 'manche', 'manches')}.`,
  scoreByRound: 'Score par manche',
  abductedByAll: 'Terriens enlevés par tous les joueurs',
  abductedByPlayer: 'Terriens enlevés, par joueur',
  roundAxis: 'Manche',
  start: 'Départ',
  afterRound: (r) => `Après la manche ${r}`,
  target: (n) => `Objectif ${n}`,
  inAll: (n) => `${n} au total`,
  statsTitle: 'Les tours, joueur par joueur',
  statsPlayer: 'Joueur',
  statsRolls: 'Lancers par tour',
  statsDiceLeft: 'Dés restants par tour',
  statsBestTurn: 'Meilleur tour',
  statsTanks: (f) => `${f.tanks.many} obtenus`,
}

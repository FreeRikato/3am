type Range = readonly [least: number, most: number];

export type Job = "look" | "restart" | "delete";

export const PACE = {
  breathBeforeWaitingLine: [330, 430],
  handsStart: [700, 850],
  realAnswerAt: {
    talk: [600, 900],
    again: [1850, 2150],
    look: [3250, 3800],
    restart: [4250, 4750],
    delete: [5250, 5750],
  },
  eachExtraStep: 1100,
  longestTurn: 7700,
  extraStepsAreQuickerBy: 0.8,
  mostHurry: 0.4,
  mostLinger: 1.35,

  pointerTravel: [320, 480],
  beforeClick: [70, 130],
  windowOpens: [260, 380],
  key: [55, 115],
  afterSpaceOrSlash: [60, 170],
  tabFillsIn: [110, 170],
  noticesTypo: [200, 340],
  finishesAddress: [130, 220],
  findsPaste: [350, 520],
  upArrow: [150, 240],
  checksLongCommand: [380, 560],
  beforeEnter: [120, 240],

  commandRuns: { again: [260, 400], look: [480, 720], restart: [1050, 1350], delete: [240, 340] },
  eachDiskDrop: [310, 420],
  reads: [360, 540],
  longestStillPause: 420,

  waitingLineAgain: [2300, 2900],
  pointerDrifts: [680, 820],
  driftTravel: [280, 460],
  teamLineNeeds: 1850,

  typoChance: 0.2,
  teamLineChance: 0.75,
  longestTypedCommand: 40,
  longestTypedEnding: 22,
  keyVolume: 0.09,
} as const satisfies Record<string, number | Range | Readonly<Record<string, Range>>>;

export const pick = (random: () => number, [least, most]: Range): number => least + (most - least) * random();

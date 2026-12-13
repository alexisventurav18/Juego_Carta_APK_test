import type { Card } from '@/games/cards';
import type { GameId } from '@/games/shared';
import type { TranslationKey } from '../../i18n';

// Los textos visibles van como claves i18n (fragmento tutorial): se traducen
// al pintar en Tutorial.tsx, para que cambiar de idioma repinte el paso actual.

const card = (id: string, suit: Card['suit'], rank: number): Card => ({ id, suit, rank });

/** Práctica de tocar una carta: acierta con la que cumple `correct`. */
export interface TapPractice {
  kind: 'tap';
  cards: Card[];
  /** Las cartas se ven boca abajo hasta que se toca una (robar). */
  faceDown?: boolean;
  /** Etiqueta de cada carta cuando están boca abajo (Monte, Pozo...). */
  labels?: TranslationKey[];
  correct: (card: Card, index: number) => boolean;
  /** Carta que se descubre al acertar, para practicar el robo. */
  reveal?: Card;
  success: TranslationKey;
  /** Clave del aviso al fallar, o '' si la práctica no puede fallar. */
  wrong: TranslationKey | '';
}

/** Práctica de elegir una carta de la mano (y, si hay, cartas de la mesa) y pulsar el botón de la jugada. */
export interface PlayPractice {
  kind: 'play';
  hand: Card[];
  table: Card[];
  action: TranslationKey;
  check: (hand: Card, table: Card[]) => boolean;
  success: TranslationKey;
  wrong: TranslationKey | '';
}

export type Practice = TapPractice | PlayPractice;

export interface TutorialStep {
  title: TranslationKey;
  body: TranslationKey[];
  /** Cartas de adorno para ilustrar el paso (sin interacción). */
  demo?: { cards: Card[]; faceDown?: boolean; caption?: TranslationKey }[];
  practice?: Practice;
}

const sameIds = (cards: Card[], ids: string[]) => cards.length === ids.length && ids.every((id) => cards.some((c) => c.id === id));

const CASINO: TutorialStep[] = [
  {
    title: 'tutorial.casino.welcomeTitle',
    body: [
      'tutorial.casino.welcomeBody1',
      'tutorial.casino.welcomeBody2',
    ],
    demo: [
      { cards: [card('d1', 'corazones', 6), card('d2', 'picas', 9), card('d3', 'diamantes', 4), card('d4', 'treboles', 13)], caption: 'tutorial.captionTable' },
      { cards: [card('d5', 'corazones', 7), card('d6', 'treboles', 3), card('d7', 'picas', 12), card('d8', 'diamantes', 10)], caption: 'tutorial.captionHand' },
    ],
  },
  {
    title: 'tutorial.casino.pickTitle',
    body: ['tutorial.casino.pickBody1', 'tutorial.casino.pickBody2'],
    practice: {
      kind: 'tap',
      cards: [card('t1', 'corazones', 7), card('t2', 'treboles', 3), card('t3', 'picas', 13), card('t4', 'diamantes', 10)],
      correct: (c) => c.id === 't1',
      success: 'tutorial.casino.pickSuccess',
      wrong: 'tutorial.casino.pickWrong',
    },
  },
  {
    title: 'tutorial.casino.matchTitle',
    body: [
      'tutorial.casino.matchBody1',
      'tutorial.casino.matchBody2',
    ],
    practice: {
      kind: 'play',
      hand: [card('p1', 'corazones', 7), card('p2', 'treboles', 3), card('p3', 'picas', 13)],
      table: [card('q1', 'picas', 7), card('q2', 'diamantes', 4), card('q3', 'treboles', 12)],
      action: 'tutorial.actionCapture',
      check: (hand, table) => hand.id === 'p1' && sameIds(table, ['q1']),
      success: 'tutorial.casino.matchSuccess',
      wrong: 'tutorial.casino.matchWrong',
    },
  },
  {
    title: 'tutorial.casino.sumTitle',
    body: [
      'tutorial.casino.sumBody1',
      'tutorial.casino.sumBody2',
    ],
    practice: {
      kind: 'play',
      hand: [card('s1', 'diamantes', 9), card('s2', 'treboles', 2), card('s3', 'picas', 13)],
      table: [card('u1', 'picas', 4), card('u2', 'corazones', 5), card('u3', 'treboles', 12)],
      action: 'tutorial.actionCapture',
      check: (hand, table) => hand.id === 's1' && sameIds(table, ['u1', 'u2']),
      success: 'tutorial.casino.sumSuccess',
      wrong: 'tutorial.casino.sumWrong',
    },
  },
  {
    title: 'tutorial.casino.buildTitle',
    body: [
      'tutorial.casino.buildBody1',
      'tutorial.casino.buildBody2',
      'tutorial.casino.buildBody3',
    ],
  },
  {
    title: 'tutorial.casino.scoringTitle',
    body: [
      'tutorial.casino.scoringBody1',
      'tutorial.casino.scoringBody2',
    ],
    demo: [{ cards: [card('a1', 'corazones', 1), card('a2', 'diamantes', 10), card('a3', 'picas', 2)], caption: 'tutorial.casino.scoringCaption' }],
  },
  {
    title: 'tutorial.casino.closingTitle',
    body: [
      'tutorial.casino.closingBody1',
      'tutorial.casino.closingBody2',
    ],
  },
  {
    title: 'tutorial.controlsTitle',
    body: [
      'tutorial.casino.controlsBody1',
      'tutorial.casino.controlsBody2',
    ],
  },
];

const TRES_Y_DOS: TutorialStep[] = [
  {
    title: 'tutorial.tresydos.welcomeTitle',
    body: [
      'tutorial.tresydos.welcomeBody1',
      'tutorial.tresydos.welcomeBody2',
    ],
    demo: [{ cards: [card('w1', 'picas', 13), card('w2', 'corazones', 13), card('w3', 'treboles', 13), card('w4', 'diamantes', 8), card('w5', 'treboles', 8)], caption: 'tutorial.tresydos.welcomeCaption' }],
  },
  {
    title: 'tutorial.tresydos.drawTitle',
    body: ['tutorial.tresydos.drawBody1', 'tutorial.tresydos.drawBody2'],
    practice: {
      kind: 'tap',
      cards: [card('m1', 'treboles', 4), card('m2', 'diamantes', 9)],
      faceDown: true,
      labels: ['tutorial.tresydos.labelStock', 'tutorial.tresydos.labelDiscard'],
      correct: (_c, index) => index === 0,
      reveal: card('m1', 'treboles', 4),
      success: 'tutorial.tresydos.drawSuccess',
      wrong: 'tutorial.tresydos.drawWrong',
    },
  },
  {
    title: 'tutorial.tresydos.discardTitle',
    body: [
      'tutorial.tresydos.discardBody1',
      'tutorial.tresydos.discardBody2',
    ],
    practice: {
      kind: 'play',
      hand: [card('b1', 'picas', 13), card('b2', 'corazones', 13), card('b3', 'treboles', 13), card('b4', 'diamantes', 8), card('b5', 'treboles', 8), card('b6', 'treboles', 4)],
      table: [],
      action: 'tutorial.actionDiscard',
      check: (hand) => hand.id === 'b6',
      success: 'tutorial.tresydos.discardSuccess',
      wrong: 'tutorial.tresydos.discardWrong',
    },
  },
  {
    title: 'tutorial.tresydos.discardRuleTitle',
    body: [
      'tutorial.tresydos.discardRuleBody1',
      'tutorial.tresydos.discardRuleBody2',
    ],
  },
  {
    title: 'tutorial.controlsTitle',
    body: [
      'tutorial.tresydos.controlsBody1',
      'tutorial.tresydos.controlsBody2',
    ],
  },
];

const CAGAO: TutorialStep[] = [
  {
    title: 'tutorial.cagao.welcomeTitle',
    body: [
      'tutorial.cagao.welcomeBody1',
      'tutorial.cagao.welcomeBody2',
    ],
    demo: [{ cards: [card('picas-1', 'picas', 1)], caption: 'tutorial.cagao.welcomeCaption' }],
  },
  {
    title: 'tutorial.cagao.pairsTitle',
    body: ['tutorial.cagao.pairsBody1', 'tutorial.cagao.pairsBody2'],
    practice: {
      kind: 'tap',
      cards: [card('c1', 'corazones', 7), card('c2', 'treboles', 7), card('c3', 'diamantes', 12), card('c4', 'picas', 3), card('c5', 'corazones', 3), card('c6', 'treboles', 9)],
      correct: (c) => c.rank === 7 || c.rank === 3,
      success: 'tutorial.cagao.pairsSuccess',
      wrong: 'tutorial.cagao.pairsWrong',
    },
  },
  {
    title: 'tutorial.cagao.stealTitle',
    body: [
      'tutorial.cagao.stealBody1',
      'tutorial.cagao.stealBody2',
    ],
    practice: {
      kind: 'tap',
      cards: [card('r1', 'diamantes', 9), card('r2', 'picas', 5), card('r3', 'treboles', 11)],
      faceDown: true,
      correct: () => true,
      reveal: card('r1', 'diamantes', 9),
      success: 'tutorial.cagao.stealSuccess',
      wrong: '',
    },
  },
  {
    title: 'tutorial.cagao.escapeTitle',
    body: [
      'tutorial.cagao.escapeBody1',
      'tutorial.cagao.escapeBody2',
      'tutorial.cagao.escapeBody3',
    ],
  },
  {
    title: 'tutorial.controlsTitle',
    body: [
      'tutorial.cagao.controlsBody1',
      'tutorial.cagao.controlsBody2',
    ],
  },
];

const ROBAITO: TutorialStep[] = [
  {
    title: 'tutorial.robaito.welcomeTitle',
    body: [
      'tutorial.robaito.welcomeBody1',
      'tutorial.robaito.welcomeBody2',
    ],
    demo: [
      { cards: [card('w1', 'corazones', 6), card('w2', 'picas', 9), card('w3', 'diamantes', 4), card('w4', 'treboles', 13)], caption: 'tutorial.captionTable' },
      { cards: [card('w5', 'corazones', 9), card('w6', 'treboles', 3), card('w7', 'picas', 12), card('w8', 'diamantes', 10)], caption: 'tutorial.captionHand' },
    ],
  },
  {
    title: 'tutorial.robaito.liftTitle',
    body: [
      'tutorial.robaito.liftBody1',
      'tutorial.robaito.liftBody2',
    ],
    practice: {
      kind: 'play',
      hand: [card('h1', 'corazones', 7), card('h2', 'treboles', 3), card('h3', 'picas', 13)],
      table: [card('q1', 'picas', 7), card('q2', 'diamantes', 4), card('q3', 'diamantes', 7), card('q4', 'treboles', 12)],
      action: 'tutorial.actionLift',
      check: (hand, table) => hand.id === 'h1' && sameIds(table, ['q1', 'q3']),
      success: 'tutorial.robaito.liftSuccess',
      wrong: 'tutorial.robaito.liftWrong',
    },
  },
  {
    title: 'tutorial.robaito.stealTitle',
    body: [
      'tutorial.robaito.stealBody1',
      'tutorial.robaito.stealBody2',
    ],
    practice: {
      kind: 'tap',
      cards: [card('s1', 'treboles', 9), card('s2', 'diamantes', 12), card('s3', 'picas', 5)],
      labels: ['tutorial.robaito.labelMateo', 'tutorial.robaito.labelCamila', 'tutorial.robaito.labelSantiago'],
      correct: (c) => c.rank === 9,
      success: 'tutorial.robaito.stealSuccess',
      wrong: 'tutorial.robaito.stealWrong',
    },
  },
  {
    title: 'tutorial.robaito.allTitle',
    body: [
      'tutorial.robaito.allBody1',
      'tutorial.robaito.allBody2',
    ],
  },
  {
    title: 'tutorial.robaito.redealTitle',
    body: [
      'tutorial.robaito.redealBody1',
      'tutorial.robaito.redealBody2',
    ],
  },
  {
    title: 'tutorial.controlsTitle',
    body: [
      'tutorial.robaito.controlsBody1',
      'tutorial.robaito.controlsBody2',
    ],
  },
];

export const TUTORIALS: Record<GameId, TutorialStep[]> = {
  casino: CASINO,
  tresydos: TRES_Y_DOS,
  cagao: CAGAO,
  robaito: ROBAITO,
};

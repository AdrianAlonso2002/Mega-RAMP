import { MINIGAME_CONFIG, type Difficulty } from "./MinigameData";
export interface Card {
  rank: number;
  character: number;
}
export type Side = 0 | 1;
export interface SlapReveal {
  side: Side;
  recipient: Side;
  correct: boolean;
  at: number;
  cards: Card[];
}
export const SOTA_SLAP_SECONDS = 1.15;
export const SOTA_DEAL_SECONDS = 0.26;
export const SOTA_COLLECT_SECONDS = 0.48;
/** All transitions conserve the forty cards, including pending challenge captures. */
export class SotaGame {
  hands: [Card[], Card[]] = [[], []];
  pile: Card[] = [];
  turn: Side = 0;
  challenge: { owner: Side; remaining: number } | null = null;
  pending: { owner: Side; at: number } | null = null;
  winner: Side | null = null;
  time = 0;
  message = "Toca tu baraja para sacar. Toca la mesa para palmear.";
  lastAction = -SOTA_DEAL_SECONDS;
  lastDrawer: Side = 0;
  reveal: SlapReveal | null = null;
  collecting: { recipient: Side; at: number } | null = null;
  private botAt = 0;
  private slapAt = Infinity;
  captures = 0;
  lastCapture: Side | null = null;
  constructor(
    readonly difficulty: Difficulty,
    private random: () => number = Math.random,
  ) {
    const deck: Card[] = [];
    for (let c = 0; c < 4; c++)
      for (const rank of [1, 2, 3, 4, 5, 6, 7, 10, 11, 12])
        deck.push({ rank, character: c });
    for (let i = 39; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.hands = [deck.slice(0, 20), deck.slice(20)];
  }
  get match(): boolean {
    return (
      this.pile.length >= 2 && this.pile.at(-1)!.rank === this.pile.at(-2)!.rank
    );
  }
  draw(side: Side): boolean {
    if (
      this.winner !== null ||
      side !== this.turn ||
      (this.pending && !this.match) ||
      this.reveal ||
      this.collecting ||
      this.time - this.lastAction < SOTA_DEAL_SECONDS
    )
      return false;
    if (this.match) {
      this.pending = null;
      if (this.challenge?.owner === side) this.challenge = null;
    }
    const card = this.hands[side].shift();
    if (!card) {
      this.settleEmpty(side);
      return false;
    }
    this.pile.push(card);
    this.lastDrawer = side;
    this.lastAction = this.time;
    const obligation = card.rank >= 10 ? card.rank - 9 : 0;
    if (obligation) {
      this.challenge = { owner: side, remaining: obligation };
      this.turn = (1 - side) as Side;
      this.message = `${card.rank === 10 ? "Sota" : card.rank === 11 ? "Caballo" : "Rey"}: ${obligation} carta${obligation === 1 ? "" : "s"} de obligación.`;
    } else if (this.challenge) {
      this.challenge.remaining--;
      if (this.challenge.remaining === 0)
        this.pending = { owner: this.challenge.owner, at: this.time + 0.8 };
    } else this.turn = (1 - side) as Side;
    const ai = MINIGAME_CONFIG.sota[this.difficulty];
    this.slapAt = Infinity;
    if (this.match) {
      if (this.random() < ai.slapChance)
        this.slapAt =
          this.time +
          SOTA_DEAL_SECONDS +
          ai.reaction * (0.9 + this.random() * 0.2);
    } else {
      const previous = this.pile.at(-2),
        similar =
          previous &&
          (Math.abs(previous.rank - card.rank) === 1 ||
            previous.character === card.character ||
            (previous.rank >= 10 && card.rank >= 10));
      if (similar && this.random() < ai.falseSlapChance)
        this.slapAt =
          this.time +
          SOTA_DEAL_SECONDS +
          ai.reaction * (0.9 + this.random() * 0.2);
    }
    this.botAt = this.time + MINIGAME_CONFIG.sota[this.difficulty].drawDelay;
    return true;
  }
  slap(side: Side): boolean {
    if (
      this.winner !== null ||
      this.reveal ||
      this.collecting ||
      !this.pile.length ||
      this.time - this.lastAction < SOTA_DEAL_SECONDS
    )
      return false;
    const correct = this.match;
    this.reveal = {
      side,
      recipient: correct ? side : ((1 - side) as Side),
      correct,
      at: this.time,
      cards: [...this.pile],
    };
    this.pending = null;
    this.slapAt = Infinity;
    this.message = correct
      ? side === 0
        ? "¡BIEN! Te llevas la mesa."
        : "¡BIEN! El rival se lleva la mesa."
      : side === 0
        ? "MAL. La mesa es para el rival."
        : "MAL. Te llevas la mesa.";
    return correct;
  }
  private beginCollect(side: Side): void {
    this.pending = null;
    this.slapAt = Infinity;
    if (!this.pile.length) {
      this.capture(side);
      return;
    }
    this.collecting = { recipient: side, at: this.time };
  }
  private capture(side: Side): void {
    this.collecting = null;
    this.hands[side].push(...this.pile);
    this.pile = [];
    this.pending = null;
    this.challenge = null;
    this.turn = side;
    this.message =
      side === 0
        ? "Mesa para ti. Toca tu baraja para empezar."
        : "Mesa para el rival. Empieza él.";
    this.captures++;
    this.lastCapture = side;
    this.slapAt = Infinity;
    this.lastAction = this.time;
    this.botAt = this.time + MINIGAME_CONFIG.sota[this.difficulty].drawDelay;
    if (this.hands[1 - side].length === 0) this.winner = side;
  }
  private settleEmpty(side: Side): void {
    // A player with no hand can still win the last double by slapping it.
    if (this.match && this.time - this.lastAction < SOTA_DEAL_SECONDS + 0.25)
      return;
    this.beginCollect(this.challenge?.owner ?? ((1 - side) as Side));
  }
  update(dt: number): void {
    if (this.winner !== null) return;
    this.time += dt;
    if (this.collecting) {
      if (this.time - this.collecting.at >= SOTA_COLLECT_SECONDS)
        this.capture(this.collecting.recipient);
      return;
    }
    if (this.reveal) {
      if (this.time - this.reveal.at >= SOTA_SLAP_SECONDS) {
        const recipient = this.reveal.recipient;
        this.reveal = null;
        this.beginCollect(recipient);
      }
      return;
    }
    if (this.time >= this.slapAt) {
      this.slap(1);
      return;
    }
    if (this.pending && this.time >= this.pending.at) {
      this.beginCollect(this.pending.owner);
      return;
    }
    if (!this.hands[this.turn].length) {
      this.settleEmpty(this.turn);
      return;
    }
    if (
      this.turn === 1 &&
      this.time >= this.botAt &&
      (!this.match || !Number.isFinite(this.slapAt))
    )
      this.draw(1);
  }
}

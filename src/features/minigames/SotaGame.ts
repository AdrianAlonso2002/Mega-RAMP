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
  resolved: boolean;
}
export const SOTA_UNCERTAINTY_SECONDS = 1;
export const SOTA_SLAP_SECONDS = 2;
export const SOTA_OBLIGATION_WAIT = 1;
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
  cardsPlayed = 0;
  lastCapture: Side | null = null;
  dealTilt = 0;
  dealArc = 1;
  private sample(min: number, max: number): number {
    return min + (max - min) * this.random();
  }
  private scheduleBot(): void {
    const ai = MINIGAME_CONFIG.sota[this.difficulty];
    const hesitation =
      this.random() < ai.hesitationChance
        ? this.sample(0, ai.hesitationMax)
        : 0;
    this.botAt =
      this.time +
      Math.max(
        SOTA_DEAL_SECONDS,
        this.sample(ai.drawMin, ai.drawMax) + hesitation,
      );
  }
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
    const rivalCounts:Record<Difficulty,readonly number[]>={easy:[1,1,1],medium:[2,2,2],hard:[3,2,2],impossible:[4,3,3]};
    const hands:[Card[],Card[]]=[[],[]];
    for(const [index,rank] of [10,11,12].entries()){
      const figures=deck.filter(card=>card.rank===rank),count=rivalCounts[difficulty][index];
      hands[1].push(...figures.slice(0,count));hands[0].push(...figures.slice(count));
    }
    const numbers=deck.filter(card=>card.rank<10),needed=20-hands[0].length;
    hands[0].push(...numbers.slice(0,needed));hands[1].push(...numbers.slice(needed));
    for(const hand of hands)for(let i=hand.length-1;i>0;i--){
      const j=Math.floor(this.random()*(i+1));[hand[i],hand[j]]=[hand[j],hand[i]];
    }
    this.hands=hands;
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
      this.pending ||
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
    this.cardsPlayed++;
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
        this.pending = {
          owner: this.challenge.owner,
          at: this.time + SOTA_DEAL_SECONDS + SOTA_OBLIGATION_WAIT,
        };
    } else this.turn = (1 - side) as Side;
    const ai = MINIGAME_CONFIG.sota[this.difficulty];
    this.slapAt = Infinity;
    if (this.match) {
      if (this.random() < ai.slapChance)
        this.slapAt =
          this.time +
          SOTA_DEAL_SECONDS +
          this.sample(ai.reactionMin, ai.reactionMax);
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
          this.sample(ai.reactionMin, ai.reactionMax);
    }
    this.dealTilt = side === 1 ? this.sample(-0.12, 0.12) : 0;
    this.dealArc = side === 1 ? this.sample(0.65, 1.35) : 1;
    this.scheduleBot();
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
      resolved: false,
    };
    this.pending = null;
    this.slapAt = Infinity;
    this.message = side === 0 ? "¡Has palmeado!" : "¡El rival ha palmeado!";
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
    // Collection has finished: no additional input cooldown is needed.
    this.lastAction = -Infinity;
    this.scheduleBot();
    if (this.hands[1 - side].length === 0) this.winner = side;
  }
  private settleEmpty(side: Side): void {
    // A player with no hand can still win the last double by slapping it.
    if (
      this.match &&
      this.time - this.lastAction < SOTA_DEAL_SECONDS + SOTA_OBLIGATION_WAIT
    )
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
      if (
        !this.reveal.resolved &&
        this.time - this.reveal.at >= SOTA_UNCERTAINTY_SECONDS
      ) {
        this.reveal.resolved = true;
        this.message = this.reveal.correct
          ? this.reveal.side === 0
            ? "¡BIEN! Te llevas la mesa."
            : "¡BIEN! El rival se lleva la mesa."
          : this.reveal.side === 0
            ? "MAL. La mesa es para el rival."
            : "MAL. Te llevas la mesa.";
      }
      if (this.time - this.reveal.at >= SOTA_SLAP_SECONDS) {
        const recipient = this.reveal.recipient;
        this.reveal = null;
        this.beginCollect(recipient);
      }
      return;
    }
    if (
      this.time >= this.slapAt &&
      (!this.pending || this.slapAt <= this.pending.at)
    ) {
      this.slap(1);
      return;
    }
    if (this.pending) {
      if (this.time >= this.pending.at) this.beginCollect(this.pending.owner);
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

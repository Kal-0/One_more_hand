/**
 * Player.js — Player Entity for "One More Hand"
 *
 * Represents a single player at the table with their hand, money,
 * body state, and round-specific flags.
 */

const BodyParts = require('./BodyParts');
const { STARTING_MONEY } = require('./constants');
const { calculateHandValue } = require('../utils/helpers');

class Player {
  /**
   * @param {string} id   — unique player identifier (from WebSocket)
   * @param {string} name — display name
   * @param {number} seatIndex — 0-3 seat at the table
   */
  constructor(id, name, seatIndex) {
    // ── Identity ────────────────────────────────────────────────────
    this.id = id;
    this.name = name;
    this.seatIndex = seatIndex;

    // ── Resources ───────────────────────────────────────────────────
    this.money = STARTING_MONEY;
    this.hand = [];          // array of card objects
    this.bodyParts = new BodyParts();

    // ── State Flags ─────────────────────────────────────────────────
    this.alive = true;       // false = permanently dead
    this.folded = false;     // folded this round
    this.standing = false;   // standing (no more cards)
    this.connected = true;   // WebSocket connected

    // ── Betting State (per round) ───────────────────────────────────
    this.currentBet = 0;         // amount committed in the current betting cycle
    this.totalBetThisRound = 0;  // cumulative money bet this round
    this.bodyBets = [];          // part IDs bet this round
    this.lifeBet = false;        // true if player bet their life this round

    // ── Ability Cooldowns (per round) ───────────────────────────────
    this.usedAbilities = {
      xray: false,
      secret_compartment: false,
      ultrasonic: false,
      voice_synth: false,
      hacker: false
    };
  }

  // ── Hand Management ─────────────────────────────────────────────

  /**
   * Calculate the best blackjack value of the current hand.
   * @returns {number}
   */
  getHandValue() {
    return calculateHandValue(this.hand);
  }

  /**
   * Add a card to the player's hand.
   * @param {object} card — { suit, rank, value, hidden }
   */
  addCard(card) {
    this.hand.push(card);
  }

  /**
   * Check if the player has busted (hand > 21).
   * @returns {boolean}
   */
  isBusted() {
    return this.getHandValue() > 21;
  }

  /**
   * Check if the player has a natural blackjack (21 with 2 cards).
   * @returns {boolean}
   */
  hasBlackjack() {
    return this.hand.length === 2 && this.getHandValue() === 21;
  }

  // ── Round Reset ─────────────────────────────────────────────────

  /**
   * Reset per-round state for a new round.
   * Does NOT reset money, body parts, or alive status.
   */
  resetForNewRound() {
    this.hand = [];
    this.folded = false;
    this.standing = false;
    this.currentBet = 0;
    this.totalBetThisRound = 0;
    this.bodyBets = [];
    this.lifeBet = false;
    this.usedAbilities = {
      xray: false,
      secret_compartment: false,
      ultrasonic: false,
      voice_synth: false,
      hacker: false
    };
  }

  // ── Capability Checks ───────────────────────────────────────────

  /**
   * Can the player raise? Requires functional vocal cords (not missing).
   * Prosthetic/upgraded vocal cords still allow raising.
   * @returns {boolean}
   */
  canRaise() {
    const status = this.bodyParts.getStatus('vocal_cords');
    return status !== 'missing';
  }

  /**
   * Check if the player can afford a given amount.
   * @param {number} amount
   * @returns {boolean}
   */
  canAfford(amount) {
    return this.money >= amount;
  }

  /**
   * Whether the player is still actively in the round.
   * @returns {boolean}
   */
  isActive() {
    return this.alive && !this.folded;
  }

  // ── Serialization ───────────────────────────────────────────────

  /**
   * Build the public state object to send to a specific viewer.
   * Hidden cards are masked when viewed by opponents.
   * @param {string} forPlayerId — the player receiving this data
   * @returns {object}
   */
  getPublicState(forPlayerId) {
    const isOwner = forPlayerId === this.id;

    return {
      id: this.id,
      name: this.name,
      seatIndex: this.seatIndex,
      money: this.money,
      alive: this.alive,
      folded: this.folded,
      standing: this.standing,
      currentBet: this.currentBet,
      totalBetThisRound: this.totalBetThisRound,
      bodyBets: [...this.bodyBets],
      lifeBet: this.lifeBet,
      connected: this.connected,
      handValue: isOwner ? this.getHandValue() : null,
      hand: this.hand.map(card => {
        // Owner always sees their own cards
        if (isOwner) return { ...card };
        // Opponents see face-up cards; hidden cards are masked
        if (!card.faceUp) {
          return { faceUp: false, suit: null, rank: null, value: null };
        }
        return { ...card };
      }),
      handCount: this.hand.length,
      bodyParts: this.bodyParts.toJSON(),
      usedAbilities: { ...this.usedAbilities }
    };
  }

  /**
   * Full JSON representation (server-side only, includes everything).
   * @returns {object}
   */
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      seatIndex: this.seatIndex,
      money: this.money,
      hand: this.hand.map(c => ({ ...c })),
      handValue: this.getHandValue(),
      alive: this.alive,
      folded: this.folded,
      standing: this.standing,
      currentBet: this.currentBet,
      totalBetThisRound: this.totalBetThisRound,
      bodyBets: [...this.bodyBets],
      lifeBet: this.lifeBet,
      connected: this.connected,
      bodyParts: this.bodyParts.toJSON(),
      usedAbilities: { ...this.usedAbilities }
    };
  }
}

module.exports = Player;

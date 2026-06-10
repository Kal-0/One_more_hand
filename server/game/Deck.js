/**
 * Deck.js — Standard 52-Card Deck for "One More Hand"
 *
 * Cards are created with face values (J/Q/K = 10, A = 11).
 * Ace adjustment to 1 happens in calculateHandValue().
 */

const { shuffleArray } = require('../utils/helpers');

const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

/**
 * Map rank string to its numeric value.
 * Face cards = 10, Ace = 11 (hand calculator adjusts aces later).
 */
function rankToValue(rank) {
  if (rank === 'A') return 11;
  if (['J', 'Q', 'K'].includes(rank)) return 10;
  return parseInt(rank, 10);
}

class Deck {
  /**
   * Create and auto-shuffle a fresh 52-card deck.
   */
  constructor() {
    this.cards = [];
    this._buildDeck();
    this.shuffle();
  }

  /**
   * Populate the cards array with 52 cards (13 ranks × 4 suits).
   * @private
   */
  _buildDeck() {
    this.cards = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        this.cards.push({
          suit,
          rank,
          value: rankToValue(rank),
          hidden: false  // visibility flag — set by dealing logic
        });
      }
    }
  }

  /**
   * Shuffle the deck in place using Fisher-Yates.
   */
  shuffle() {
    shuffleArray(this.cards);
  }

  /**
   * Draw the top card from the deck.
   * @returns {object|null} card object, or null if empty
   */
  draw() {
    if (this.cards.length === 0) return null;
    return this.cards.pop();
  }

  /**
   * Number of cards remaining in the deck.
   * @returns {number}
   */
  remaining() {
    return this.cards.length;
  }

  /**
   * Peek at the top card without removing it (for X-ray vision).
   * @returns {object|null}
   */
  peek() {
    if (this.cards.length === 0) return null;
    return { ...this.cards[this.cards.length - 1] };
  }

  /**
   * Add a card back into the deck at a random position.
   * @param {object} card
   */
  addCard(card) {
    const pos = Math.floor(Math.random() * (this.cards.length + 1));
    this.cards.splice(pos, 0, card);
  }

  /**
   * Reset and re-shuffle the deck for a new round.
   */
  reset() {
    this._buildDeck();
    this.shuffle();
  }
}

module.exports = Deck;

/**
 * helpers.js — Utility Functions for "One More Hand"
 *
 * Pure utility helpers with no game-state side effects.
 */

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1 to avoid confusion

/**
 * Generate a random 6-character alphanumeric room code.
 * @returns {string}
 */
function generateRoomCode() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_CHARS.charAt(Math.floor(Math.random() * ROOM_CODE_CHARS.length));
  }
  return code;
}

/**
 * Fisher-Yates in-place shuffle.
 * @param {Array} arr — array to shuffle (mutated in place)
 * @returns {Array} the same array, shuffled
 */
function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Clamp a numeric value between min and max (inclusive).
 * @param {number} val
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Returns true with probability `pct` (0-1 range).
 * @param {number} pct — probability between 0 and 1
 * @returns {boolean}
 */
function randomChance(pct) {
  return Math.random() < pct;
}

/**
 * Remove hidden card data from a player object for transmission to opponents.
 * Cards that are face-down (hidden === true) are replaced with a placeholder.
 * @param {object} player — Player instance or plain object
 * @returns {object} sanitized copy safe to send to opponents
 */
function sanitizePlayerForOpponent(player) {
  const sanitized = { ...player };
  if (sanitized.hand) {
    sanitized.hand = sanitized.hand.map(card => {
      if (card.hidden) {
        return { hidden: true, suit: null, rank: null, value: null };
      }
      return { ...card };
    });
  }
  return sanitized;
}

/**
 * Calculate the best blackjack hand value for a set of cards.
 * Aces count as 11 unless that would bust, in which case they count as 1.
 * @param {Array<{rank: string, value: number}>} cards
 * @returns {number} best hand value
 */
function calculateHandValue(cards) {
  let total = 0;
  let aces = 0;

  for (const card of cards) {
    if (card.rank === 'A') {
      aces++;
      total += 11;
    } else {
      total += card.value;
    }
  }

  // Downgrade aces from 11 → 1 as needed to avoid busting
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }

  return total;
}

module.exports = {
  generateRoomCode,
  shuffleArray,
  clamp,
  randomChance,
  sanitizePlayerForOpponent,
  calculateHandValue
};

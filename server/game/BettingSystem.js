/**
 * BettingSystem.js — Pot & Betting Manager for "One More Hand"
 *
 * Handles money bets, body-part bets, life bets, raising, calling,
 * checking, folding, and pot distribution. All validation is server-side.
 */

const { BODY_PARTS, LIFE_BET_VALUE } = require('./constants');

class BettingSystem {
  constructor() {
    this.pot = 0;
    this.currentBet = 0;          // the current bet level everyone must match
    this.bettingRound = 0;        // increments each betting phase
    this.actionQueue = [];        // log of actions this round (for replay/audit)
  }

  // ── Core Betting ──────────────────────────────────────────────────

  /**
   * Place a generic money bet. Deducts from player, adds to pot.
   * @param {Player} player
   * @param {number} amount
   * @returns {{ success: boolean, error?: string }}
   */
  placeBet(player, amount) {
    if (amount <= 0) {
      return { success: false, error: 'Valor de aposta inválido' };
    }
    if (!player.canAfford(amount)) {
      return { success: false, error: 'Dinheiro insuficiente' };
    }

    player.money -= amount;
    player.currentBet += amount;
    player.totalBetThisRound += amount;
    this.pot += amount;

    this._logAction(player.id, 'bet', { amount });
    return { success: true };
  }

  /**
   * Raise: increase the current bet level. Validates vocal cords (not mute).
   * The `amount` is the TOTAL new bet level (not the increment).
   * @param {Player} player
   * @param {number} amount — new total bet level
   * @returns {{ success: boolean, error?: string }}
   */
  raise(player, amount) {
    // Must have vocal cords to raise
    if (!player.canRaise()) {
      return { success: false, error: 'Sem cordas vocais — não pode dar raise' };
    }

    if (amount <= this.currentBet) {
      return { success: false, error: 'Raise precisa ser maior que a aposta atual' };
    }

    const toAdd = amount - player.currentBet;
    if (!player.canAfford(toAdd)) {
      return { success: false, error: 'Dinheiro insuficiente para raise' };
    }

    player.money -= toAdd;
    player.totalBetThisRound += toAdd;
    player.currentBet = amount;
    this.pot += toAdd;
    this.currentBet = amount;

    this._logAction(player.id, 'raise', { amount, totalPot: this.pot });
    return { success: true };
  }

  /**
   * Call: match the current bet level.
   * Eardrums debuff: if player has no eardrums and tries to raise below current needed,
   * silently converts to call.
   * @param {Player} player
   * @returns {{ success: boolean, error?: string }}
   */
  call(player) {
    const toAdd = this.currentBet - player.currentBet;

    if (toAdd <= 0) {
      // Already at or above current bet — treat as check
      this._logAction(player.id, 'check', {});
      return { success: true };
    }

    if (!player.canAfford(toAdd)) {
      // All-in: put whatever they have left
      const allIn = player.money;
      player.money = 0;
      player.currentBet += allIn;
      player.totalBetThisRound += allIn;
      this.pot += allIn;
      this._logAction(player.id, 'call_allin', { amount: allIn });
      return { success: true };
    }

    player.money -= toAdd;
    player.currentBet = this.currentBet;
    player.totalBetThisRound += toAdd;
    this.pot += toAdd;

    this._logAction(player.id, 'call', { amount: toAdd });
    return { success: true };
  }

  /**
   * Check: only valid if the player has already matched the current bet.
   * @param {Player} player
   * @returns {{ success: boolean, error?: string }}
   */
  check(player) {
    if (player.currentBet < this.currentBet) {
      return { success: false, error: 'Não pode dar check — há uma aposta pendente' };
    }
    this._logAction(player.id, 'check', {});
    return { success: true };
  }

  /**
   * Fold: the player gives up the round.
   * Body bets and life bets are processed immediately on fold.
   * @param {Player} player
   * @returns {{ success: boolean, lostParts: string[], died: boolean }}
   */
  fold(player) {
    player.folded = true;
    const lostParts = [];
    let died = false;

    // Process body part losses from bets
    for (const partId of player.bodyBets) {
      player.bodyParts.removePart(partId);
      lostParts.push(partId);
    }

    // Process life bet loss
    if (player.lifeBet) {
      player.alive = false;
      died = true;
    }

    this._logAction(player.id, 'fold', { lostParts, died });
    return { success: true, lostParts, died };
  }

  // ── Special Bets ──────────────────────────────────────────────────

  /**
   * Bet a body part. The part's sell price is added to the pot.
   * If the player loses or folds, the part is removed.
   * @param {Player} player
   * @param {string} partId
   * @returns {{ success: boolean, value?: number, error?: string }}
   */
  betBodyPart(player, partId) {
    const partInfo = BODY_PARTS[partId];
    if (!partInfo) {
      return { success: false, error: 'Parte do corpo inválida' };
    }

    const status = player.bodyParts.getStatus(partId);
    if (status === 'missing') {
      return { success: false, error: 'Parte já está faltando' };
    }

    if (player.bodyBets.includes(partId)) {
      return { success: false, error: 'Parte já foi apostada nesta rodada' };
    }

    player.bodyBets.push(partId);
    this.pot += partInfo.sellPrice;

    this._logAction(player.id, 'bet_body', { partId, value: partInfo.sellPrice });
    return { success: true, value: partInfo.sellPrice };
  }

  /**
   * Bet your life. Adds 1000$ to the pot. One time per round.
   * If the player loses, they die permanently.
   * @param {Player} player
   * @returns {{ success: boolean, error?: string }}
   */
  betLife(player) {
    if (player.lifeBet) {
      return { success: false, error: 'Vida já foi apostada nesta rodada' };
    }

    player.lifeBet = true;
    this.pot += LIFE_BET_VALUE;

    this._logAction(player.id, 'bet_life', { value: LIFE_BET_VALUE });
    return { success: true };
  }

  // ── Pot Distribution ──────────────────────────────────────────────

  /**
   * Split the pot among the winner(s). Equal split.
   * @param {Player[]} winners
   * @returns {{ perPlayer: number, totalPot: number }}
   */
  distributePot(winners) {
    if (winners.length === 0) {
      const totalPot = this.pot;
      this.pot = 0;
      return { perPlayer: 0, totalPot };
    }

    const totalPot = this.pot;
    const perPlayer = Math.floor(this.pot / winners.length);

    for (const winner of winners) {
      winner.money += perPlayer;
    }

    // Remainder goes to first winner (seat priority)
    const remainder = this.pot - perPlayer * winners.length;
    if (remainder > 0) {
      winners[0].money += remainder;
    }

    this.pot = 0;
    return { perPlayer, totalPot };
  }

  // ── Reset ─────────────────────────────────────────────────────────

  /**
   * Reset betting state for a new round.
   */
  reset() {
    this.pot = 0;
    this.currentBet = 0;
    this.bettingRound++;
    this.actionQueue = [];
  }

  /**
   * Reset only the per-cycle bet levels (between betting phases within a round).
   */
  resetCycleBets(players) {
    this.currentBet = 0;
    for (const player of players) {
      player.currentBet = 0;
    }
  }

  // ── Eardrums Debuff Helper ────────────────────────────────────────

  /**
   * Apply eardrums debuff: if a player has no eardrums and tries to raise
   * below the required amount, silently convert to a call.
   * @param {Player} player
   * @param {number} intendedRaise
   * @returns {{ converted: boolean, action: string }}
   */
  applyEardrumsDebuff(player, intendedRaise) {
    const eardrumsStatus = player.bodyParts.getStatus('eardrums');
    if (eardrumsStatus === 'missing' && intendedRaise < this.currentBet) {
      // Can't hear — silently do a call instead
      this.call(player);
      return { converted: true, action: 'call' };
    }
    return { converted: false, action: 'raise' };
  }

  // ── Internal ──────────────────────────────────────────────────────

  /**
   * Log an action for audit/replay purposes.
   * @private
   */
  _logAction(playerId, action, data) {
    this.actionQueue.push({
      playerId,
      action,
      data,
      timestamp: Date.now()
    });
  }
}

module.exports = BettingSystem;

/**
 * GameEngine.js — Main game orchestrator for One More Hand
 * 
 * Round-based state machine:
 *   Ante → Deal → Round 1 (poker-only) → Rounds 2-5 (poker+blackjack) → Showdown → Shop
 * 
 * Round 1: Players bet based on their face-up card only. Poker actions pass the turn.
 * Rounds 2+: Players see their hidden card. Blackjack actions (hit/stand) pass the turn.
 *            Poker actions (raise/call/check/fold) do NOT pass the turn.
 * Showdown triggers when: all players stand+check (no raise, no hit), or Round 5 ends.
 */

const { PHASES, TURN_TIMEOUT, BODY_PARTS, SPASM_ACTIONS, LIFE_BET_VALUE, STARTING_MONEY, MAX_ROUNDS_PER_HAND } = require('./constants');
const { calculateHandValue, randomChance } = require('../utils/helpers');
const Deck = require('./Deck');
const BettingSystem = require('./BettingSystem');
const PhaseManager = require('./PhaseManager');
const RiskEngine = require('./RiskEngine');
const Shop = require('./Shop');
const AbilityManager = require('./AbilityManager');

class GameEngine {
  constructor(broadcastFn, sendToFn) {
    this.players = new Map();
    this.deck = null;
    this.bettingSystem = new BettingSystem();
    this.phaseManager = new PhaseManager();
    this.broadcastFn = broadcastFn;
    this.sendToFn = sendToFn;
    this.turnOrder = [];
    this.currentTurnIndex = 0;
    this.turnTimer = null;
    this.turnTimerStart = null;
    this.gameStarted = false;
    this.playersReadyForNext = new Set();

    // ── Round tracking ──
    this.currentRound = 0;           // 0 = not started, 1 = blind betting, 2-5 = blackjack rounds
    this.turnsTakenThisRound = 0;
    this.anyRaiseThisRound = false;   // Track if anyone raised this round
    this.anyHitThisRound = false;     // Track if anyone hit this round
    this.currentPlayerDidBet = false; // Track if current player already made a poker action this turn
  }

  // ═══════════════════════════════════════════════════════════════
  //  Player Management
  // ═══════════════════════════════════════════════════════════════

  addPlayer(player) { this.players.set(player.id, player); }

  removePlayer(id) {
    this.players.delete(id);
    this.turnOrder = this.turnOrder.filter(pid => pid !== id);
  }

  getActivePlayers() {
    return Array.from(this.players.values()).filter(p => p.alive && !p.folded);
  }

  getAlivePlayers() {
    return Array.from(this.players.values()).filter(p => p.alive);
  }

  getAllPlayers() {
    return Array.from(this.players.values());
  }

  getCurrentTurnPlayer() {
    if (this.turnOrder.length === 0) return null;
    const playerId = this.turnOrder[this.currentTurnIndex % this.turnOrder.length];
    return this.players.get(playerId);
  }

  // ═══════════════════════════════════════════════════════════════
  //  Match Lifecycle
  // ═══════════════════════════════════════════════════════════════

  startMatch() {
    this.gameStarted = true;
    if (!this.sessionPlayerCount) {
      this.sessionPlayerCount = this.players.size;
    }
    this.deck = new Deck();
    this.deck.shuffle();
    this.bettingSystem.reset();
    this.phaseManager.resetForNewMatch();
    this.playersReadyForNext.clear();
    this.currentRound = 0;

    for (const player of this.players.values()) {
      player.resetForNewRound();
    }

    this.turnOrder = Array.from(this.players.values())
      .filter(p => p.alive)
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map(p => p.id);

    this.currentTurnIndex = 0;
    this.executeAntePhase();
  }

  // ═══════════════════════════════════════════════════════════════
  //  Phase 1: ANTE
  // ═══════════════════════════════════════════════════════════════

  executeAntePhase() {
    this.phaseManager.currentPhase = PHASES.ANTE;
    this.broadcastFn('phase_change', { phase: PHASES.ANTE, message: 'TAXA DA MESA' });

    const alivePlayers = this.getAlivePlayers();
    const result = this.phaseManager.executePhase1_Ante(alivePlayers, this.bettingSystem);

    for (const death of result.deadPlayers) {
      this.broadcastFn('player_died', death);
    }

    this.broadcastFn('pot_update', {
      pot: this.bettingSystem.pot,
      lastAction: { playerId: 'system', action: 'ante', amount: result.pot }
    });

    setTimeout(() => this.executeDealAndStartRound1(), 1500);
  }

  // ═══════════════════════════════════════════════════════════════
  //  Phase 2: DEAL + Round 1 (Blind Betting — poker only)
  // ═══════════════════════════════════════════════════════════════

  executeDealAndStartRound1() {
    this.phaseManager.currentPhase = PHASES.BLIND_BETTING;
    this.broadcastFn('phase_change', { phase: PHASES.BLIND_BETTING, message: 'APOSTAS ÀS CEGAS' });

    const alivePlayers = this.getAlivePlayers();
    const dealEvents = this.phaseManager.executePhase2_DealCards(alivePlayers, this.deck);

    // Process round risks (spasm, glitch) for prosthetic players
    for (const player of alivePlayers) {
      this.processRoundRisks(player);
    }

    // Send deal events with staggered timing
    let delay = 0;
    for (const event of dealEvents) {
      setTimeout(() => {
        if (event.card.faceUp) {
          this.broadcastFn('card_dealt', event);
        } else {
          this.broadcastFn('card_dealt', {
            playerId: event.playerId,
            card: { suit: 'hidden', rank: 'hidden', faceUp: false },
            position: event.position
          });
        }
      }, delay);
      delay += 400;
    }

    // Start Round 1
    this.currentRound = 1;
    this.startNewRound();

    // Delay to let deal animations finish
    setTimeout(() => {
      this.broadcastGameState();
      this.startTurn();
    }, delay + 500);
  }

  // ═══════════════════════════════════════════════════════════════
  //  Phase 3: REVEAL + Rounds 2-5 (Blackjack + Poker)
  // ═══════════════════════════════════════════════════════════════

  startRevealPhase() {
    this.phaseManager.currentPhase = PHASES.REVEAL_BLACKJACK;
    this.broadcastFn('phase_change', { phase: PHASES.REVEAL_BLACKJACK, message: 'BLACKJACK E REVELAÇÃO' });

    const alivePlayers = this.getAlivePlayers().filter(p => !p.folded);
    const { revealEvents, armDropEvents } = this.phaseManager.executePhase3_Reveal(alivePlayers);

    // Send arm drop events to ALL players
    for (const event of armDropEvents) {
      this.broadcastFn('card_revealed', event);
    }

    // Send hidden card reveal to card OWNERS only
    for (const event of revealEvents) {
      const player = this.players.get(event.playerId);
      if (player) {
        this.sendToFn(event.playerId, 'reveal_hidden_card', { card: event.card });
      }
    }

    // Process round risks again
    for (const player of alivePlayers) {
      this.processRoundRisks(player);
    }

    // Start Round 2
    this.currentRound = 2;
    this.startNewRound();

    setTimeout(() => {
      this.broadcastGameState();
      this.startTurn();
    }, 1500);
  }

  // ═══════════════════════════════════════════════════════════════
  //  Round Management
  // ═══════════════════════════════════════════════════════════════

  /**
   * Reset state for a new round within the current hand
   */
  startNewRound() {
    this.turnsTakenThisRound = 0;
    this.anyRaiseThisRound = false;
    this.anyHitThisRound = false;
    this.currentPlayerDidBet = false;
    this.raisesThisRound = 0; // Cap raises to 3 per round

    // Reset per-round betting state
    for (const player of this.getActivePlayers()) {
      player.currentBet = 0;
    }
    this.bettingSystem.currentBet = 0;

    // Build turn order: active non-folded players, sorted by seat
    const candidates = this.getActivePlayers()
      .filter(p => !p.folded)
      .sort((a, b) => a.seatIndex - b.seatIndex);

    // In rounds 2+, skip players who are already standing or busted
    if (this.currentRound >= 2) {
      this.turnOrder = candidates
        .filter(p => !p.standing && calculateHandValue(p.hand) <= 21)
        .map(p => p.id);
    } else {
      this.turnOrder = candidates.map(p => p.id);
    }

    this.currentTurnIndex = 0;
  }

  // ═══════════════════════════════════════════════════════════════
  //  Turn Management
  // ═══════════════════════════════════════════════════════════════

  /**
   * Clear any existing timer
   */
  clearTurnTimer() {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
      this.turnTimerStart = null;
    }
  }

  /**
   * Start the current player's turn
   */
  startTurn() {
    this.clearTurnTimer();
    this.currentPlayerDidBet = false;

    const activePlayers = this.getActivePlayers().filter(p => !p.folded);
    if (activePlayers.length <= 1) {
      this.endCurrentRound();
      return;
    }

    // ── Check if this round is complete ──
    if (this.isRoundComplete(activePlayers)) {
      this.endCurrentRound();
      return;
    }

    // ── Find next valid player ──
    let attempts = 0;
    let currentPlayer = null;
    while (attempts < this.turnOrder.length) {
      const player = this.getCurrentTurnPlayer();
      if (!player || !player.alive || player.folded) {
        this.currentTurnIndex++;
        attempts++;
        continue;
      }
      // In rounds 2+, check if we should skip standing/busted players
      if (this.currentRound >= 2) {
        const busted = calculateHandValue(player.hand) > 21;
        const owesMoney = this.bettingSystem.currentBet > player.currentBet;
        
        // Skip if busted. If standing, skip ONLY if they don't owe money
        if (busted || (player.standing && !owesMoney)) {
          this.currentTurnIndex++;
          attempts++;
          continue;
        }
      }
      currentPlayer = player;
      break;
    }

    if (!currentPlayer || attempts >= this.turnOrder.length) {
      this.endCurrentRound();
      return;
    }

    this.turnsTakenThisRound++;

    // Send turn notification
    const validActions = this.getValidActions(currentPlayer.id);
    this.sendToFn(currentPlayer.id, 'your_turn', {
      validActions,
      minRaise: this.bettingSystem.currentBet + 10,
      maxRaise: currentPlayer.money,
      timeLeft: TURN_TIMEOUT,
      currentRound: this.currentRound
    });

    this.broadcastFn('timer_update', {
      playerId: currentPlayer.id,
      timeLeft: TURN_TIMEOUT
    });

    this.broadcastGameState();

    // Set turn timer
    this.turnTimerStart = Date.now();
    this.turnTimer = setTimeout(() => {
      this.handleTimeout(currentPlayer.id);
    }, TURN_TIMEOUT);
  }

  /**
   * Check if the current round is complete
   */
  isRoundComplete(activePlayers) {
    const playersStillActing = activePlayers.filter(p => {
      // Busted players don't act
      if (calculateHandValue(p.hand) > 21) return false;
      // If round 2+, and they are standing, they only act if they owe money
      if (this.currentRound >= 2 && p.standing) {
        return this.bettingSystem.currentBet > p.currentBet && p.money > 0;
      }
      return true;
    });

    if (playersStillActing.length === 0) return true;

    // Everyone must have taken at least one turn AND all bets must be matched
    const highestBet = this.bettingSystem.currentBet;
    const allMatched = activePlayers.every(
      p => p.currentBet === highestBet || p.money === 0 || p.folded
    );

    return allMatched && this.turnsTakenThisRound >= playersStillActing.length;
  }

  /**
   * Handle turn timeout — auto-action
   */
  handleTimeout(playerId) {
    const player = this.players.get(playerId);
    if (!player) return;

    if (this.currentRound === 1) {
      // Round 1: auto check or call
      if (this.bettingSystem.currentBet > player.currentBet) {
        this.handleBetAction(playerId, 'call', 0);
      } else {
        this.handleBetAction(playerId, 'check', 0);
      }
    } else {
      // Rounds 2+: auto stand (passes turn)
      this.handleCardAction(playerId, 'stand');
    }

    this.broadcastFn('notification', {
      message: `${player.name} ficou sem tempo — ação automática`,
      type: 'warning'
    });
  }

  // ═══════════════════════════════════════════════════════════════
  //  Valid Actions
  // ═══════════════════════════════════════════════════════════════

  getValidActions(playerId) {
    const player = this.players.get(playerId);
    if (!player || !player.alive || player.folded) return [];

    const actions = [];
    const owesMoney = this.bettingSystem.currentBet > player.currentBet;

    // ── Poker actions (only if haven't bet yet this turn) ──
    if (!this.currentPlayerDidBet) {
      if (owesMoney) {
        actions.push('call');
        actions.push('fold');
        if (player.money > (this.bettingSystem.currentBet - player.currentBet) && this.raisesThisRound < 3) {
          actions.push('raise');
        }
      } else {
        actions.push('check');
        if (player.money > 0 && this.raisesThisRound < 3) {
          actions.push('raise');
        }
        actions.push('fold');
      }

      // Body/life bet options
      const fleshParts = player.bodyParts.getFleshParts();
      if (fleshParts.length > 0) {
        actions.push('bet_body');
      }
      if (!player.lifeBet) {
        actions.push('bet_life');
      }
    }

    // ── Blackjack actions (only in rounds 2+) ──
    const handValue = calculateHandValue(player.hand);
    if (this.currentRound >= 2 && !player.standing && handValue <= 21) {
      // Can only hit/stand if debts are paid (or just paid this turn)
      if (!owesMoney || this.currentPlayerDidBet) {
        actions.push('hit');
        actions.push('stand');
      }
    }

    // Ability actions
    if (this.hasUsableAbilities(player)) {
      actions.push('use_ability');
    }

    return actions;
  }

  hasUsableAbilities(player) {
    return AbilityManager.hasUsableAbilities(player);
  }

  // ═══════════════════════════════════════════════════════════════
  //  Player Action Router
  // ═══════════════════════════════════════════════════════════════

  handlePlayerAction(playerId, action, data) {
    const player = this.players.get(playerId);
    if (!player || !player.alive) return;

    const currentPlayer = this.getCurrentTurnPlayer();
    const isTurn = currentPlayer && currentPlayer.id === playerId;

    switch (action) {
      case 'action_bet':
        if (isTurn) this.handleBetAction(playerId, data.action, data.amount);
        break;
      case 'action_card':
        if (isTurn) this.handleCardAction(playerId, data.action);
        break;
      case 'action_body_bet':
        if (isTurn) this.handleBodyBet(playerId, data.partId);
        break;
      case 'action_life_bet':
        if (isTurn) this.handleLifeBet(playerId);
        break;
      case 'use_ability':
        this.processAbility(playerId, data.abilityId, data.targetId);
        break;
      case 'cash_out':
        this.handleCashOut(playerId);
        break;
      case 'shop_sell':
        this.handleShopSell(playerId, data.partId);
        break;
      case 'shop_buy':
        this.handleShopBuy(playerId, data.itemType, data.itemId);
        break;
      case 'ready_next':
        this.handleReadyNext(playerId);
        break;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  //  Betting Actions
  // ═══════════════════════════════════════════════════════════════

  handleBetAction(playerId, action, amount) {
    const player = this.players.get(playerId);
    if (!player) return;

    this.clearTurnTimer();

    let actionResult;

    switch (action) {
      case 'raise': {
        const result = this.bettingSystem.raise(player, amount || 0);
        if (!result.success) {
          if (player.bodyParts.getStatus('eardrums') === 'missing') {
            actionResult = this.bettingSystem.call(player);
            actionResult.silentConvert = true;
          } else {
            this.sendToFn(playerId, 'notification', { message: result.message, type: 'warning' });
            this.startTurn(); // Retry turn, don't advance
            return;
          }
        } else {
          actionResult = result;
          this.anyRaiseThisRound = true;
          this.raisesThisRound++;
        }
        break;
      }
      case 'check': {
        actionResult = this.bettingSystem.check(player);
        if (!actionResult.success) {
          this.sendToFn(playerId, 'notification', { message: actionResult.message, type: 'warning' });
          this.startTurn();
          return;
        }
        break;
      }
      case 'call': {
        actionResult = this.bettingSystem.call(player);
        if (!actionResult.success) {
          this.sendToFn(playerId, 'notification', { message: actionResult.message, type: 'warning' });
          this.startTurn();
          return;
        }
        break;
      }
      case 'fold': {
        actionResult = this.bettingSystem.fold(player);
        break;
      }
      default:
        return;
    }

    // Broadcast the action result
    this.broadcastFn('pot_update', {
      pot: this.bettingSystem.pot,
      lastAction: {
        playerId,
        action: actionResult.silentConvert ? 'call' : action,
        amount: actionResult.amount || 0
      }
    });

    this.broadcastFn('notification', {
      message: `${player.name}: ${this.getActionText(action, actionResult.amount || amount)}`,
      type: 'info'
    });

    // Check if only one player left
    const activePlayers = this.getActivePlayers();
    if (activePlayers.length <= 1) {
      this.clearTurnTimer();
      this.executeShowdownPhase();
      return;
    }

    // ── Turn advancement logic ──
    if (this.currentRound === 1) {
      // Round 1: poker actions pass the turn
      this.currentTurnIndex++;
      this.startTurn();
    } else {
      // Rounds 2+: poker actions do NOT pass the turn
      // Mark that this player made a bet, then re-show actions
      // (they still need to hit or stand to end their turn)
      this.currentPlayerDidBet = true;
      if (action === 'fold' || player.standing) {
        // Fold always ends the turn. If player is standing, their turn also ends immediately!
        this.currentTurnIndex++;
        this.startTurn();
      } else {
        // Re-send the turn prompt (player still needs to hit/stand)
        const validActions = this.getValidActions(playerId);
        this.sendToFn(playerId, 'your_turn', {
          validActions,
          minRaise: this.bettingSystem.currentBet + 10,
          maxRaise: player.money,
          timeLeft: TURN_TIMEOUT,
          currentRound: this.currentRound
        });
        this.broadcastGameState();

        // Reset timer for the card action
        this.turnTimerStart = Date.now();
        this.turnTimer = setTimeout(() => {
          this.handleTimeout(playerId);
        }, TURN_TIMEOUT);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════
  //  Card Actions (Hit / Stand)
  // ═══════════════════════════════════════════════════════════════

  handleCardAction(playerId, action) {
    const player = this.players.get(playerId);
    if (!player) return;

    this.clearTurnTimer();

    if (action === 'hit') {
      const card = this.deck.draw();
      card.faceUp = true;
      player.hand.push(card);
      this.anyHitThisRound = true;

      this.broadcastFn('card_dealt', {
        playerId,
        card: { suit: card.suit, rank: card.rank, faceUp: true },
        position: player.hand.length - 1
      });

      const handValue = calculateHandValue(player.hand);

      if (handValue > 21) {
        player.standing = true;
        this.broadcastFn('notification', {
          message: `${player.name} ESTOUROU com ${handValue}!`,
          type: 'danger'
        });
      }

      // Trigger ultrasonic hearing for opponents
      if ((handValue >= 12 && handValue <= 16) || handValue > 21) {
        this.triggerUltrasonicHearing(playerId, handValue);
      }

      if (handValue === 21) {
        player.standing = true;
        this.broadcastFn('notification', {
          message: `${player.name} tem 21! BLACKJACK!`,
          type: 'success'
        });
      }
    } else if (action === 'stand') {
      player.standing = true;
      this.broadcastFn('notification', {
        message: `${player.name} manteve a mão`,
        type: 'info'
      });
    }

    // Card action always passes the turn in rounds 2+
    this.currentTurnIndex++;
    this.startTurn();
  }

  // ═══════════════════════════════════════════════════════════════
  //  Body & Life Bets
  // ═══════════════════════════════════════════════════════════════

  handleBodyBet(playerId, partId) {
    const player = this.players.get(playerId);
    if (!player) return;

    const result = this.bettingSystem.betBodyPart(player, partId);
    if (result.success) {
      this.broadcastFn('pot_update', {
        pot: this.bettingSystem.pot,
        lastAction: { playerId, action: 'bet_body', amount: result.amount }
      });
      this.broadcastFn('notification', {
        message: `${player.name} apostou ${BODY_PARTS[partId]?.name || partId} ($${result.amount})!`,
        type: 'danger'
      });
      this.broadcastGameState();
    } else {
      this.sendToFn(playerId, 'notification', { message: result.message, type: 'warning' });
    }
  }

  handleLifeBet(playerId) {
    const player = this.players.get(playerId);
    if (!player) return;

    const result = this.bettingSystem.betLife(player);
    if (result.success) {
      this.broadcastFn('pot_update', {
        pot: this.bettingSystem.pot,
        lastAction: { playerId, action: 'bet_life', amount: LIFE_BET_VALUE }
      });
      this.broadcastFn('notification', {
        message: `⚠️ ${player.name} APOSTOU A PRÓPRIA VIDA! ($${LIFE_BET_VALUE})`,
        type: 'danger'
      });
      this.broadcastGameState();
    } else {
      this.sendToFn(playerId, 'notification', { message: result.message, type: 'warning' });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  //  Shop Actions
  // ═══════════════════════════════════════════════════════════════

  handleShopSell(playerId, partId) {
    if (this.phaseManager.getCurrentPhase() !== PHASES.SHOP) return;

    const player = this.players.get(playerId);
    if (!player) return;

    const result = Shop.sellBodyPart(player, partId);
    this.sendToFn(playerId, 'shop_result', {
      success: result.success,
      action: 'sell',
      item: partId,
      message: result.error || result.message,
      money: player.money
    });
    this.broadcastGameState();
  }

  handleShopBuy(playerId, itemType, itemId) {
    if (this.phaseManager.getCurrentPhase() !== PHASES.SHOP) return;

    const player = this.players.get(playerId);
    if (!player) return;

    let result;
    switch (itemType) {
      case 'prosthetic':
        result = Shop.buyProsthetic(player, itemId);
        break;
      case 'upgrade':
        result = Shop.buyUpgrade(player, itemId);
        break;
      case 'neural':
        if (itemId === 'neural_chip') result = Shop.buyNeuralChip(player);
        else if (itemId === 'adrenaline_injector') result = Shop.buyAdrenalineInjector(player);
        else if (itemId === 'hacker_module') result = Shop.buyHackerModule(player);
        else result = { success: false, message: 'Item não encontrado' };
        break;
      default:
        result = { success: false, message: 'Tipo inválido' };
    }

    this.sendToFn(playerId, 'shop_result', {
      success: result.success,
      action: 'buy',
      item: itemId,
      message: result.error || result.message,
      money: player.money
    });
    this.broadcastGameState();
  }

  handleCashOut(playerId) {
    if (this.phaseManager.getCurrentPhase() !== PHASES.SHOP) return;

    const player = this.players.get(playerId);
    if (!player) return;

    const target = 0.9 * STARTING_MONEY * (this.sessionPlayerCount || 1);

    if (player.money >= target) {
      this.broadcastFn('notification', {
        message: `🔥 ${player.name} PAGOU O AGIOTA COM $${player.money} E VENCEU A SESSÃO! 🔥`,
        type: 'success'
      });
      this.broadcastFn('game_over', {
        reason: `${player.name} pagou a dívida! Os capangas do agiota vieram cobrar o resto de vocês...`,
        winnerId: playerId
      });
      this.gameStarted = false;
      this.clearTurnTimer();
      this.playersReadyForNext.clear();
    }
  }

  handleReadyNext(playerId) {
    this.playersReadyForNext.add(playerId);

    const alivePlayers = this.getAlivePlayers();
    if (this.playersReadyForNext.size >= alivePlayers.length) {
      if (alivePlayers.length >= 1) {
        this.startMatch();
      }
    } else {
      this.broadcastFn('notification', {
        message: `${this.players.get(playerId)?.name} está pronto (${this.playersReadyForNext.size}/${alivePlayers.length})`,
        type: 'info'
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  //  Showdown
  // ═══════════════════════════════════════════════════════════════

  executeShowdownPhase() {
    this.phaseManager.currentPhase = PHASES.SHOWDOWN;
    this.broadcastFn('phase_change', { phase: PHASES.SHOWDOWN, message: 'RESULTADO' });

    const allPlayers = this.getAllPlayers();

    // Reveal all cards
    for (const player of allPlayers) {
      if (player.alive && !player.folded) {
        for (const card of player.hand) {
          card.faceUp = true;
        }
      }
    }

    const result = this.phaseManager.executePhase4_Showdown(allPlayers, this.bettingSystem);

    setTimeout(() => {
      this.broadcastFn('showdown', {
        results: result.results,
        potDistribution: result.potDistribution
      });

      if (result.bodyLossEvents) {
        for (const event of result.bodyLossEvents) {
          this.broadcastFn('notification', {
            message: `${this.players.get(event.playerId)?.name || 'Jogador'} perdeu: ${BODY_PARTS[event.partId]?.name || event.partId}`,
            type: 'danger'
          });
        }
      }

      if (result.deathEvents) {
        for (const death of result.deathEvents) {
          this.broadcastFn('player_died', death);
        }
      }

      // Broadcast final state with all cards revealed
      this.broadcastGameState();

      setTimeout(() => this.executeShopPhase(), 3000);
    }, 1000);
  }

  // ═══════════════════════════════════════════════════════════════
  //  Shop Phase
  // ═══════════════════════════════════════════════════════════════

  executeShopPhase() {
    this.phaseManager.currentPhase = PHASES.SHOP;
    this.broadcastFn('phase_change', { phase: PHASES.SHOP, message: 'MERCADO NEGRO' });
    this.broadcastFn('shop_open', {});
    this.playersReadyForNext.clear();
    this.broadcastGameState();
  }

  // ═══════════════════════════════════════════════════════════════
  //  End of Round — Advance to next round or showdown
  // ═══════════════════════════════════════════════════════════════

  endCurrentRound() {
    this.clearTurnTimer();

    const activePlayers = this.getActivePlayers().filter(p => !p.folded);

    // Only 1 or 0 players left → showdown
    if (activePlayers.length <= 1) {
      setTimeout(() => this.executeShowdownPhase(), 1000);
      return;
    }

    if (this.currentRound === 1) {
      // Round 1 just finished → move to reveal phase (round 2)
      setTimeout(() => this.startRevealPhase(), 1000);
      return;
    }

    // Rounds 2+: check if all players have stood/busted
    const allDone = activePlayers.every(p => p.standing || calculateHandValue(p.hand) > 21);

    if (allDone) {
      setTimeout(() => this.executeShowdownPhase(), 1000);
      return;
    }

    // Check if game should end early: nobody raised AND nobody hit this round
    if (!this.anyRaiseThisRound && !this.anyHitThisRound) {
      // Stalemate — force showdown
      this.broadcastFn('notification', {
        message: 'Nenhum jogador apostou ou pediu carta — partida encerrada!',
        type: 'warning'
      });
      setTimeout(() => this.executeShowdownPhase(), 1000);
      return;
    }

    // Check max rounds
    if (this.currentRound >= MAX_ROUNDS_PER_HAND) {
      this.broadcastFn('notification', {
        message: 'Limite de rodadas atingido — Showdown!',
        type: 'warning'
      });
      setTimeout(() => this.executeShowdownPhase(), 1000);
      return;
    }

    // Advance to next round
    this.currentRound++;
    this.startNewRound();

    if (this.turnOrder.length > 0) {
      this.broadcastGameState();
      this.startTurn();
    } else {
      setTimeout(() => this.executeShowdownPhase(), 1000);
    }
  }

  // ═══════════════════════════════════════════════════════════════
  //  Abilities
  // ═══════════════════════════════════════════════════════════════

  processAbility(playerId, abilityId, targetId) {
    const player = this.players.get(playerId);
    AbilityManager.processAbility(player, abilityId, targetId, this);
  }

  triggerUltrasonicHearing(targetPlayerId, handValue) {
    AbilityManager.triggerUltrasonicHearing(this, targetPlayerId, handValue);
  }

  // ═══════════════════════════════════════════════════════════════
  //  Round Risks (Spasm, Glitch)
  // ═══════════════════════════════════════════════════════════════

  processRoundRisks(player) {
    const risks = RiskEngine.processRoundRisks(player);

    if (risks.spasm) {
      const spasmAction = risks.spasm.action;
      this.broadcastFn('glitch_event', {
        playerId: player.id,
        type: 'spasm',
        action: spasmAction,
        part: risks.spasm.part,
        message: `ESPASMO CIBERNÉTICO — ${player.name} executou ação involuntária!`
      });

      switch (spasmAction) {
        case 'raise_30pct': {
          const raiseAmount = Math.max(10, Math.floor(this.bettingSystem.pot * 0.3));
          if (player.money >= raiseAmount) {
            this.bettingSystem.raise(player, raiseAmount);
          }
          break;
        }
        case 'call':
          this.bettingSystem.call(player);
          break;
        case 'hit': {
          if (!player.standing && this.currentRound >= 2) {
            const card = this.deck.draw();
            card.faceUp = true;
            player.hand.push(card);
            this.broadcastFn('card_dealt', {
              playerId: player.id,
              card: { suit: card.suit, rank: card.rank, faceUp: true },
              position: player.hand.length - 1
            });
          }
          break;
        }
        case 'stand':
          player.standing = true;
          break;
      }
    }

    if (risks.glitches && risks.glitches.length > 0) {
      player.disabledProsthetics = player.disabledProsthetics || [];
      for (const partId of risks.glitches) {
        if (!player.disabledProsthetics.includes(partId)) {
          player.disabledProsthetics.push(partId);
        }
        this.broadcastFn('glitch_event', {
          playerId: player.id,
          type: 'glitch_disable',
          part: partId,
          message: `FALHA DE SISTEMA — Prótese ${BODY_PARTS[partId]?.name} offline!`
        });
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════
  //  State Broadcasting
  // ═══════════════════════════════════════════════════════════════

  /**
   * Broadcast sanitized game state to all players.
   * Each player gets their own personalized view.
   */
  broadcastGameState() {
    const phase = this.phaseManager.getCurrentPhase();
    const currentPlayer = this.getCurrentTurnPlayer();

    for (const [playerId] of this.players) {
      const players = [];
      for (const [otherId, otherPlayer] of this.players) {
        const isSelf = otherId === playerId;
        players.push(this.getPlayerState(otherPlayer, isSelf));
      }

      this.sendToFn(playerId, 'game_state', {
        phase,
        pot: this.bettingSystem.pot,
        currentBet: this.bettingSystem.currentBet,
        players,
        turnPlayerId: currentPlayer ? currentPlayer.id : null,
        turnTimeLeft: this.turnTimerStart ? Math.max(0, TURN_TIMEOUT - (Date.now() - this.turnTimerStart)) : 0,
        sessionPlayerCount: this.sessionPlayerCount || this.players.size,
        currentRound: this.currentRound,
        maxRounds: MAX_ROUNDS_PER_HAND
      });
    }
  }

  /**
   * Get sanitized player state for transmission.
   * 
   * Card visibility rules:
   * - Face-up cards (public): always show suit/rank to everyone
   * - Face-down cards (secret): show hidden data to opponents, show real data to owner only in reveal phase or later
   * - Showdown: all cards are revealed to everyone
   */
  getPlayerState(player, isSelf) {
    const currentPhase = this.phaseManager ? this.phaseManager.getCurrentPhase() : 'waiting';
    const isShowdownOrLater = currentPhase === PHASES.SHOWDOWN || currentPhase === PHASES.SHOP;
    const isRevealPhaseOrLater = currentPhase === PHASES.REVEAL_BLACKJACK || isShowdownOrLater;

    const hand = player.hand.map(card => {
      // During showdown/shop, all cards are visible to everyone
      if (isShowdownOrLater) {
        return { suit: card.suit, rank: card.rank, faceUp: true };
      }

      // Public cards (faceUp=true on server) are visible to everyone
      if (card.faceUp) {
        return { suit: card.suit, rank: card.rank, faceUp: true };
      }

      // Private cards (faceUp=false): only the owner sees them, and only in reveal phase+
      if (isSelf && isRevealPhaseOrLater) {
        return { suit: card.suit, rank: card.rank, faceUp: true };
      }

      // Everything else: hidden
      return { suit: 'hidden', rank: 'hidden', faceUp: false };
    });

    // Hand value: only send to self (or during showdown to everyone)
    const handValue = (isSelf || isShowdownOrLater) ? calculateHandValue(player.hand) : null;

    return {
      id: player.id,
      name: player.name,
      seatIndex: player.seatIndex,
      money: player.money,
      hand,
      handValue,
      alive: player.alive,
      folded: player.folded,
      standing: player.standing,
      currentBet: player.currentBet,
      totalBetThisRound: player.totalBetThisRound,
      bodyBets: player.bodyBets || [],
      lifeBet: player.lifeBet || false,
      bodyParts: player.bodyParts.toJSON(),
      debuffs: player.bodyParts.getDebuffs(),
      prosthetics: player.bodyParts.getProsthetics(),
      upgrades: player.bodyParts.getUpgrades(),
      neuralChip: player.bodyParts.neuralChip,
      adrenalineInjector: player.bodyParts.adrenalineInjector,
      hackerModule: player.bodyParts.hackerModule,
      disabledProsthetics: player.disabledProsthetics || []
    };
  }

  // ═══════════════════════════════════════════════════════════════
  //  Utility
  // ═══════════════════════════════════════════════════════════════

  getActionText(action, amount) {
    switch (action) {
      case 'raise': return `Aumentou $${amount}`;
      case 'check': return 'Passou';
      case 'call': return 'Cobriu';
      case 'fold': return 'Desistiu';
      case 'hit': return 'Pediu carta';
      case 'stand': return 'Manteve';
      default: return action;
    }
  }
}

module.exports = GameEngine;

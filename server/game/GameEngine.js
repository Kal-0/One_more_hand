/**
 * GameEngine.js — Main game orchestrator for One More Hand
 * Manages the full game loop, player turns, phase transitions, and abilities
 */

const { PHASES, TURN_TIMEOUT, BODY_PARTS, SPASM_ACTIONS, LIFE_BET_VALUE } = require('./constants');
const { calculateHandValue, randomChance } = require('../utils/helpers');
const Deck = require('./Deck');
const BettingSystem = require('./BettingSystem');
const PhaseManager = require('./PhaseManager');
const RiskEngine = require('./RiskEngine');
const Shop = require('./Shop');

class GameEngine {
  constructor(broadcastFn, sendToFn) {
    this.players = new Map(); // id -> Player
    this.deck = null;
    this.bettingSystem = new BettingSystem();
    this.phaseManager = new PhaseManager();
    this.broadcastFn = broadcastFn;     // (event, data) => void
    this.sendToFn = sendToFn;           // (playerId, event, data) => void
    this.turnOrder = [];                // array of player IDs in turn order
    this.currentTurnIndex = 0;
    this.turnTimer = null;
    this.turnTimerStart = null;
    this.gameStarted = false;
    this.bettingComplete = false;
    this.cardActionsComplete = false;
    this.playersReadyForNext = new Set();
  }

  addPlayer(player) {
    this.players.set(player.id, player);
  }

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

  /**
   * Start a new match
   */
  startMatch() {
    this.gameStarted = true;
    this.deck = new Deck();
    this.deck.shuffle();
    this.bettingSystem.reset();
    this.phaseManager.resetForNewMatch();
    this.playersReadyForNext.clear();

    // Reset all players for new round
    for (const player of this.players.values()) {
      player.resetForNewRound();
    }

    // Set turn order based on seat indices
    this.turnOrder = Array.from(this.players.values())
      .filter(p => p.alive)
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map(p => p.id);

    this.currentTurnIndex = 0;

    // Start Phase 1: Ante
    this.executeAntePhase();
  }

  /**
   * Phase 1: ANTE
   */
  executeAntePhase() {
    const phase = this.phaseManager.nextPhase(); // -> 'ante'
    this.broadcastFn('phase_change', { phase, message: 'TAXA DA MESA' });

    const alivePlayers = this.getAlivePlayers();
    const result = this.phaseManager.executePhase1_Ante(alivePlayers, this.bettingSystem);

    // Broadcast death events
    for (const death of result.deadPlayers) {
      this.broadcastFn('player_died', death);
    }

    this.broadcastFn('pot_update', {
      pot: this.bettingSystem.pot,
      lastAction: { playerId: 'system', action: 'ante', amount: result.pot }
    });

    // Small delay then move to Phase 2
    setTimeout(() => this.executeBlindDealPhase(), 1500);
  }

  /**
   * Phase 2: BLIND BETTING — Deal cards then start betting turns
   */
  executeBlindDealPhase() {
    const phase = this.phaseManager.nextPhase(); // -> 'blind_betting'
    this.broadcastFn('phase_change', { phase, message: 'APOSTAS ÀS CEGAS' });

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
        // Send public card info to everyone
        if (event.card.faceUp) {
          this.broadcastFn('card_dealt', event);
        } else {
          // Face-down card: send hidden version to everyone
          this.broadcastFn('card_dealt', {
            playerId: event.playerId,
            card: { suit: 'hidden', rank: 'hidden', faceUp: false },
            position: event.position
          });
        }
      }, delay);
      delay += 400;
    }

    // After dealing, start betting turns
    this.bettingComplete = false;
    this.turnOrder = this.getActivePlayers()
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map(p => p.id);
    this.currentTurnIndex = 0;

    // Reset per-round betting state
    for (const player of this.getActivePlayers()) {
      player.currentBet = 0;
    }
    this.bettingSystem.currentBet = 0;

    setTimeout(() => {
      this.broadcastGameState();
      this.startTurn();
    }, delay + 500);
  }

  /**
   * Phase 3: REVEAL + BLACKJACK
   */
  executeRevealPhase() {
    const phase = this.phaseManager.nextPhase(); // -> 'reveal_blackjack'
    this.broadcastFn('phase_change', { phase, message: 'BLACKJACK' });

    const alivePlayers = this.getAlivePlayers().filter(p => !p.folded);
    const { revealEvents, armDropEvents } = this.phaseManager.executePhase3_Reveal(alivePlayers);

    // Send arm drop events to ALL players
    for (const event of armDropEvents) {
      this.broadcastFn('card_revealed', event);
    }

    // Send hidden card reveal to card OWNERS only
    for (const event of revealEvents) {
      // Check if player has image_processor upgrade (sees card in phase 2 already)
      const player = this.players.get(event.playerId);
      if (player) {
        // Mark the hidden card as visible to owner
        const hiddenCard = player.hand.find(c => !c.faceUp);
        if (hiddenCard) {
          hiddenCard.faceUp = true; // Now the owner can see it
        }
        this.sendToFn(event.playerId, 'reveal_hidden_card', { card: event.card });
      }
    }

    // Process round risks again for this phase
    for (const player of alivePlayers) {
      this.processRoundRisks(player);
    }

    // Start blackjack + betting turns
    this.bettingComplete = false;
    this.cardActionsComplete = false;
    this.turnOrder = this.getActivePlayers()
      .filter(p => !p.folded)
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map(p => p.id);
    this.currentTurnIndex = 0;

    // Reset per-round betting
    for (const player of this.getActivePlayers()) {
      player.currentBet = 0;
    }
    this.bettingSystem.currentBet = 0;

    setTimeout(() => {
      this.broadcastGameState();
      this.startTurn();
    }, 1500);
  }

  /**
   * Phase 4: SHOWDOWN
   */
  executeShowdownPhase() {
    const phase = this.phaseManager.nextPhase(); // -> 'showdown'
    this.broadcastFn('phase_change', { phase, message: 'RESULTADO' });

    const allPlayers = this.getAllPlayers();
    const result = this.phaseManager.executePhase4_Showdown(allPlayers, this.bettingSystem);

    // Broadcast showdown results
    setTimeout(() => {
      this.broadcastFn('showdown', {
        results: result.results,
        potDistribution: result.potDistribution
      });

      // Body loss events
      if (result.bodyLossEvents) {
        for (const event of result.bodyLossEvents) {
          this.broadcastFn('notification', {
            message: `${this.players.get(event.playerId)?.name || 'Jogador'} perdeu: ${BODY_PARTS[event.partId]?.name || event.partId}`,
            type: 'danger'
          });
        }
      }

      // Death events
      if (result.deathEvents) {
        for (const death of result.deathEvents) {
          this.broadcastFn('player_died', death);
        }
      }

      // Move to shop phase after delay
      setTimeout(() => this.executeShopPhase(), 3000);
    }, 1000);
  }

  /**
   * Phase 5: SHOP
   */
  executeShopPhase() {
    const phase = this.phaseManager.nextPhase(); // -> 'shop'
    this.broadcastFn('phase_change', { phase, message: 'MERCADO NEGRO' });
    this.broadcastFn('shop_open', {});
    this.playersReadyForNext.clear();
    this.broadcastGameState();
  }

  /**
   * Start the current player's turn with timer
   */
  startTurn() {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }

    // Skip folded/dead/standing players
    let attempts = 0;
    while (attempts < this.turnOrder.length) {
      const player = this.getCurrentTurnPlayer();
      if (!player || !player.alive || player.folded) {
        this.currentTurnIndex++;
        attempts++;
        continue;
      }
      // In phase 3, skip players who are standing (for card actions)
      if (this.phaseManager.getCurrentPhase() === PHASES.REVEAL_BLACKJACK && player.standing) {
        this.currentTurnIndex++;
        attempts++;
        continue;
      }
      break;
    }

    if (attempts >= this.turnOrder.length) {
      // All players have acted — end this betting/card round
      this.endCurrentRound();
      return;
    }

    const currentPlayer = this.getCurrentTurnPlayer();
    if (!currentPlayer) {
      this.endCurrentRound();
      return;
    }

    // Send turn notification
    const validActions = this.getValidActions(currentPlayer.id);
    this.sendToFn(currentPlayer.id, 'your_turn', {
      validActions,
      minRaise: this.bettingSystem.currentBet + 10,
      maxRaise: currentPlayer.money,
      timeLeft: TURN_TIMEOUT
    });

    this.broadcastFn('timer_update', {
      playerId: currentPlayer.id,
      timeLeft: TURN_TIMEOUT
    });

    this.broadcastGameState();

    // Set 20-second timer
    this.turnTimerStart = Date.now();
    this.turnTimer = setTimeout(() => {
      this.handleTimeout(currentPlayer.id);
    }, TURN_TIMEOUT);
  }

  /**
   * Handle turn timeout — auto Call/Check or Stand
   */
  handleTimeout(playerId) {
    const player = this.players.get(playerId);
    if (!player) return;

    const phase = this.phaseManager.getCurrentPhase();

    if (phase === PHASES.BLIND_BETTING) {
      // Auto-Call if there's a bet, otherwise Check
      if (this.bettingSystem.currentBet > player.currentBet) {
        this.handleBetAction(playerId, 'call', 0);
      } else {
        this.handleBetAction(playerId, 'check', 0);
      }
    } else if (phase === PHASES.REVEAL_BLACKJACK) {
      // Auto-Stand for card action
      if (!player.standing) {
        this.handleCardAction(playerId, 'stand');
      } else if (this.bettingSystem.currentBet > player.currentBet) {
        this.handleBetAction(playerId, 'call', 0);
      } else {
        this.handleBetAction(playerId, 'check', 0);
      }
    }

    this.broadcastFn('notification', {
      message: `${player.name} ficou sem tempo — ação automática`,
      type: 'warning'
    });
  }

  /**
   * Get valid actions for a player based on current phase
   */
  getValidActions(playerId) {
    const player = this.players.get(playerId);
    if (!player || !player.alive || player.folded) return [];

    const phase = this.phaseManager.getCurrentPhase();
    const actions = [];

    if (phase === PHASES.BLIND_BETTING || phase === PHASES.REVEAL_BLACKJACK) {
      // Betting actions
      if (this.bettingSystem.currentBet > player.currentBet) {
        actions.push('call');
        actions.push('fold');
        if (player.canRaise() && player.money > (this.bettingSystem.currentBet - player.currentBet)) {
          actions.push('raise');
        }
      } else {
        actions.push('check');
        if (player.canRaise() && player.money > 0) {
          actions.push('raise');
        }
        actions.push('fold');
      }

      // Body/life bet options during betting phases
      const fleshParts = player.bodyParts.getFleshParts();
      if (fleshParts.length > 0) {
        actions.push('bet_body');
      }
      if (!player.lifeBet) {
        actions.push('bet_life');
      }
    }

    if (phase === PHASES.REVEAL_BLACKJACK && !player.standing) {
      actions.push('hit');
      actions.push('stand');
    }

    // Ability actions
    if (this.hasUsableAbilities(player)) {
      actions.push('use_ability');
    }

    return actions;
  }

  /**
   * Check if player has any usable abilities
   */
  hasUsableAbilities(player) {
    const bp = player.bodyParts;
    if (bp.hasUpgrade('xray_vision') && !player.usedAbilities.xray) return true;
    if (bp.hasUpgrade('secret_compartment') && !player.usedAbilities.secret_compartment) return true;
    if (bp.hasUpgrade('ultrasonic_hearing') && !player.usedAbilities.ultrasonic) return true;
    if (bp.hasUpgrade('voice_synth') && !player.usedAbilities.voice_synth) return true;
    if (bp.hackerModule && !player.usedAbilities.hacker) return true;
    return false;
  }

  /**
   * Handle a player's action
   */
  handlePlayerAction(playerId, action, data) {
    const player = this.players.get(playerId);
    if (!player || !player.alive) return;

    // Verify it's this player's turn (for turn-based actions)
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

  /**
   * Handle betting action (raise, check, call, fold)
   */
  handleBetAction(playerId, action, amount) {
    const player = this.players.get(playerId);
    if (!player) return;

    clearTimeout(this.turnTimer);

    let actionResult;

    switch (action) {
      case 'raise': {
        const result = this.bettingSystem.raise(player, amount || 0);
        if (!result.success) {
          // If eardrums debuff: silently convert failed raise to call
          if (player.bodyParts.getStatus('eardrums') === 'missing') {
            actionResult = this.bettingSystem.call(player);
            actionResult.silentConvert = true;
          } else {
            this.sendToFn(playerId, 'notification', { message: result.message, type: 'warning' });
            this.startTurn(); // re-start turn
            return;
          }
        } else {
          actionResult = result;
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

    // Broadcast the action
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

    // Check if only one player left (everyone else folded)
    const activePlayers = this.getActivePlayers();
    if (activePlayers.length <= 1) {
      // Skip to showdown
      clearTimeout(this.turnTimer);
      this.executeShowdownPhase();
      return;
    }

    // Advance to next turn
    this.currentTurnIndex++;
    this.startTurn();
  }

  /**
   * Handle card action (hit, stand)
   */
  handleCardAction(playerId, action) {
    const player = this.players.get(playerId);
    if (!player) return;

    clearTimeout(this.turnTimer);

    if (action === 'hit') {
      const card = this.deck.draw();
      card.faceUp = true;
      player.hand.push(card);

      this.broadcastFn('card_dealt', {
        playerId,
        card: { suit: card.suit, rank: card.rank, faceUp: true },
        position: player.hand.length - 1
      });

      const handValue = calculateHandValue(player.hand);

      // Check if busted
      if (handValue > 21) {
        player.standing = true; // Can't act anymore
        this.broadcastFn('notification', {
          message: `${player.name} ESTOUROU com ${handValue}!`,
          type: 'danger'
        });
      }

      // Check ultrasonic hearing trigger for opponents
      if (handValue >= 12 && handValue <= 16 || handValue > 21) {
        this.triggerUltrasonicHearing(playerId, handValue);
      }

      // Check if natural 21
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

    // In phase 3, after card action, also do betting
    // Move to next turn
    this.currentTurnIndex++;
    this.startTurn();
  }

  /**
   * Handle body part bet
   */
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

  /**
   * Handle life bet
   */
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

  /**
   * Handle shop sell
   */
  handleShopSell(playerId, partId) {
    if (this.phaseManager.getCurrentPhase() !== PHASES.SHOP) return;

    const player = this.players.get(playerId);
    if (!player) return;

    const result = Shop.sellBodyPart(player, partId);
    this.sendToFn(playerId, 'shop_result', {
      success: result.success,
      action: 'sell',
      item: partId,
      message: result.message,
      money: player.money
    });
    this.broadcastGameState();
  }

  /**
   * Handle shop buy
   */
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
      message: result.message,
      money: player.money
    });
    this.broadcastGameState();
  }

  /**
   * Handle player ready for next round
   */
  handleReadyNext(playerId) {
    this.playersReadyForNext.add(playerId);

    const alivePlayers = this.getAlivePlayers();
    if (this.playersReadyForNext.size >= alivePlayers.length) {
      // All alive players ready — start new match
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

  /**
   * Process ability usage
   */
  processAbility(playerId, abilityId, targetId) {
    const player = this.players.get(playerId);
    if (!player) return;

    switch (abilityId) {
      case 'xray_vision': {
        if (player.usedAbilities.xray) {
          this.sendToFn(playerId, 'ability_result', { success: false, abilityId, message: 'Já usou esta rodada' });
          return;
        }
        // Reveal next card from deck
        const nextCard = this.deck.peek();
        player.usedAbilities.xray = true;
        this.sendToFn(playerId, 'ability_result', {
          success: true, abilityId,
          data: { card: nextCard ? { suit: nextCard.suit, rank: nextCard.rank } : null },
          message: nextCard ? `Próxima carta: ${nextCard.rank} de ${nextCard.suit}` : 'Baralho vazio'
        });
        break;
      }
      case 'secret_compartment': {
        if (player.usedAbilities.secret_compartment) {
          this.sendToFn(playerId, 'ability_result', { success: false, abilityId, message: 'Já usou esta rodada' });
          return;
        }
        // Swap hidden card with random from deck
        const hiddenIdx = player.hand.findIndex(c => !c.faceUp);
        if (hiddenIdx >= 0 && this.deck.remaining() > 0) {
          const oldCard = player.hand[hiddenIdx];
          const newCard = this.deck.draw();
          newCard.faceUp = oldCard.faceUp;
          player.hand[hiddenIdx] = newCard;
          // Put old card back in deck
          this.deck.addCard(oldCard);
          player.usedAbilities.secret_compartment = true;
          this.sendToFn(playerId, 'ability_result', {
            success: true, abilityId,
            data: { card: { suit: newCard.suit, rank: newCard.rank } },
            message: `Carta trocada! Nova carta: ${newCard.rank}`
          });
          this.sendToFn(playerId, 'reveal_hidden_card', {
            card: { suit: newCard.suit, rank: newCard.rank }
          });
        }
        break;
      }
      case 'ultrasonic_hearing': {
        // Passive ability — triggered automatically
        this.sendToFn(playerId, 'ability_result', {
          success: false, abilityId, message: 'Habilidade passiva — ativada automaticamente'
        });
        break;
      }
      case 'voice_synth': {
        if (player.usedAbilities.voice_synth) {
          this.sendToFn(playerId, 'ability_result', { success: false, abilityId, message: 'Já usou esta rodada' });
          return;
        }
        // Force next player to check
        const nextIdx = (this.currentTurnIndex + 1) % this.turnOrder.length;
        const nextPlayerId = this.turnOrder[nextIdx];
        const nextPlayer = this.players.get(nextPlayerId);
        if (nextPlayer && !nextPlayer.folded && !nextPlayer.standing) {
          nextPlayer._forcedCheck = true;
          player.usedAbilities.voice_synth = true;
          this.broadcastFn('notification', {
            message: `${player.name} usou o Sintetizador de Voz! ${nextPlayer.name} será forçado a Passar.`,
            type: 'warning'
          });
          this.sendToFn(playerId, 'ability_result', { success: true, abilityId, message: 'Próximo jogador forçado a Passar' });
        }
        break;
      }
      case 'hacker_module': {
        if (player.usedAbilities.hacker || !targetId) {
          this.sendToFn(playerId, 'ability_result', { success: false, abilityId, message: 'Uso inválido' });
          return;
        }
        const target = this.players.get(targetId);
        if (target) {
          target.disabledProsthetics = target.bodyParts.getProsthetics().map(p => p.id);
          player.usedAbilities.hacker = true;
          this.broadcastFn('notification', {
            message: `${player.name} hackeou ${target.name}! Todas as próteses desativadas esta partida.`,
            type: 'danger'
          });
          this.broadcastFn('glitch_event', {
            playerId: targetId,
            type: 'glitch_disable',
            message: 'SISTEMA HACKEADO — PRÓTESES OFFLINE'
          });
          this.sendToFn(playerId, 'ability_result', { success: true, abilityId, message: `${target.name} hackeado!` });
        }
        break;
      }
    }
  }

  /**
   * Trigger ultrasonic hearing for opponents who have the upgrade
   */
  triggerUltrasonicHearing(targetPlayerId, handValue) {
    for (const player of this.players.values()) {
      if (player.id === targetPlayerId) continue;
      if (!player.alive || player.folded) continue;

      // Check if player has ultrasonic hearing upgrade and hasn't used it
      if (player.bodyParts.hasUpgrade('ultrasonic_hearing') && !player.usedAbilities.ultrasonic) {
        // Check if target has adrenaline injector (counters this)
        const target = this.players.get(targetPlayerId);
        if (target && target.bodyParts.adrenalineInjector) continue;

        player.usedAbilities.ultrasonic = true;
        this.sendToFn(player.id, 'heartbeat_alert', {
          playerId: targetPlayerId,
          duration: 3000
        });
      }
    }
  }

  /**
   * Process round risks (spasm, glitch)
   */
  processRoundRisks(player) {
    const risks = RiskEngine.processRoundRisks(player);

    // Handle spasms
    if (risks.spasm) {
      const spasmAction = risks.spasm.action;
      this.broadcastFn('glitch_event', {
        playerId: player.id,
        type: 'spasm',
        action: spasmAction,
        part: risks.spasm.part,
        message: `ESPASMO CIBERNÉTICO — ${player.name} executou ação involuntária!`
      });

      // Execute the forced action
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
          if (!player.standing && this.phaseManager.getCurrentPhase() === PHASES.REVEAL_BLACKJACK) {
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

    // Handle glitches (disable prosthetics)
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

  /**
   * End the current round and advance to next phase
   */
  endCurrentRound() {
    clearTimeout(this.turnTimer);

    const phase = this.phaseManager.getCurrentPhase();

    if (phase === PHASES.BLIND_BETTING) {
      // Move to Phase 3: Reveal + Blackjack
      setTimeout(() => this.executeRevealPhase(), 1000);
    } else if (phase === PHASES.REVEAL_BLACKJACK) {
      // Check if all players have stood or busted
      const activePlayers = this.getActivePlayers().filter(p => !p.folded);
      const allDone = activePlayers.every(p => p.standing || calculateHandValue(p.hand) > 21);

      if (allDone) {
        // Move to showdown
        setTimeout(() => this.executeShowdownPhase(), 1000);
      } else {
        // Another round of turns
        this.currentTurnIndex = 0;
        this.turnOrder = activePlayers
          .filter(p => !p.standing && calculateHandValue(p.hand) <= 21)
          .sort((a, b) => a.seatIndex - b.seatIndex)
          .map(p => p.id);
        if (this.turnOrder.length > 0) {
          this.startTurn();
        } else {
          setTimeout(() => this.executeShowdownPhase(), 1000);
        }
      }
    }
  }

  /**
   * Broadcast sanitized game state to all players
   */
  broadcastGameState() {
    const phase = this.phaseManager.getCurrentPhase();
    const currentPlayer = this.getCurrentTurnPlayer();

    for (const [playerId, player] of this.players) {
      const players = [];
      for (const [otherId, otherPlayer] of this.players) {
        if (otherId === playerId) {
          // Send full state to self
          players.push(this.getPlayerState(otherPlayer, true));
        } else {
          // Send sanitized state to opponents
          players.push(this.getPlayerState(otherPlayer, false));
        }
      }

      this.sendToFn(playerId, 'game_state', {
        phase,
        pot: this.bettingSystem.pot,
        currentBet: this.bettingSystem.currentBet,
        players,
        turnPlayerId: currentPlayer ? currentPlayer.id : null,
        turnTimeLeft: this.turnTimerStart ? Math.max(0, TURN_TIMEOUT - (Date.now() - this.turnTimerStart)) : 0
      });
    }
  }

  /**
   * Get player state for transmission
   */
  getPlayerState(player, isSelf) {
    const hand = player.hand.map(card => {
      if (isSelf || card.faceUp) {
        return { suit: card.suit, rank: card.rank, faceUp: card.faceUp };
      }
      return { suit: 'hidden', rank: 'hidden', faceUp: false };
    });

    const handValue = isSelf ? calculateHandValue(player.hand) : null;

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

  /**
   * Get human-readable action text
   */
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

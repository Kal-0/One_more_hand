/**
 * PhaseManager.js — Phase state machine for One More Hand
 * Controls the flow: ANTE → BLIND_BETTING → REVEAL_BLACKJACK → SHOWDOWN → SHOP
 */

const { PHASES, ANTE_COST, TURN_TIMEOUT, BODY_PARTS } = require('./constants');
const { calculateHandValue, randomChance } = require('../utils/helpers');
const RiskEngine = require('./RiskEngine');

class PhaseManager {
  constructor() {
    this.currentPhase = PHASES.WAITING;
    this.phaseOrder = [PHASES.ANTE, PHASES.BLIND_BETTING, PHASES.REVEAL_BLACKJACK, PHASES.SHOWDOWN, PHASES.SHOP];
    this.phaseIndex = -1;
  }

  getCurrentPhase() {
    return this.currentPhase;
  }

  setPhase(phase) {
    this.currentPhase = phase;
  }

  /**
   * Advance to next phase and return the new phase name
   */
  nextPhase() {
    this.phaseIndex++;
    if (this.phaseIndex >= this.phaseOrder.length) {
      this.phaseIndex = 0; // loop back to ante for new round
    }
    this.currentPhase = this.phaseOrder[this.phaseIndex];
    return this.currentPhase;
  }

  resetForNewMatch() {
    this.phaseIndex = -1;
    this.currentPhase = PHASES.WAITING;
  }

  /**
   * Phase 1: ANTE — deduct 50$ from each active player
   * Returns events to broadcast
   */
  executePhase1_Ante(players, bettingSystem) {
    const events = [];
    const deadPlayers = [];

    for (const player of players) {
      if (!player.alive) continue;

      // Run death check at start of match
      const deathResult = RiskEngine.rollDeathCheck(player);
      if (deathResult.died) {
        player.alive = false;
        deadPlayers.push({
          playerId: player.id,
          cause: `Faleceu por falha orgânica (${Math.round(deathResult.chance * 100)}% chance de morte)`,
          chance: deathResult.chance
        });
        continue;
      }

      // Deduct ante
      if (player.money >= ANTE_COST) {
        player.money -= ANTE_COST;
        bettingSystem.pot += ANTE_COST;
      } else {
        // Player can't afford ante — Game Over por Falência!
        bettingSystem.pot += player.money;
        player.money = 0;
        player.alive = false;
        deadPlayers.push({
          playerId: player.id,
          cause: `Game Over por Falência (não conseguiu pagar $${ANTE_COST})`,
          chance: 0
        });
      }
    }

    return { deadPlayers, pot: bettingSystem.pot };
  }

  /**
   * Phase 2: BLIND BETTING — deal 2 cards, start betting
   * Returns deal events
   */
  executePhase2_DealCards(players, deck) {
    const dealEvents = [];

    for (const player of players) {
      if (!player.alive || player.folded) continue;

      // First card: face UP (public)
      const card1 = deck.draw();
      card1.faceUp = true;
      player.hand.push(card1);
      dealEvents.push({
        playerId: player.id,
        card: { suit: card1.suit, rank: card1.rank, faceUp: true },
        position: 0
      });

      // Second card: face DOWN (secret)
      const card2 = deck.draw();
      card2.faceUp = false;
      player.hand.push(card2);
      // Only tell the player it exists, but not its value (sent separately)
      dealEvents.push({
        playerId: player.id,
        card: { suit: 'hidden', rank: 'hidden', faceUp: false },
        position: 1
      });
    }

    return dealEvents;
  }

  /**
   * Phase 3: REVEAL + BLACKJACK
   * Checks arm drop, reveals hidden cards to owners
   */
  executePhase3_Reveal(players) {
    const revealEvents = [];
    const armDropEvents = [];

    for (const player of players) {
      if (!player.alive || player.folded) continue;

      // Check arm drop (missing right arm = 25% chance to drop card)
      const armDropped = RiskEngine.rollArmDropCheck(player);
      if (armDropped && player.hand.length > 1) {
        const hiddenCard = player.hand.find(c => !c.faceUp);
        if (hiddenCard) {
          armDropEvents.push({
            playerId: player.id,
            card: { suit: hiddenCard.suit, rank: hiddenCard.rank },
            duration: 1000
          });
        }
      }

      // Reveal hidden card to the player themselves
      const hiddenCard = player.hand.find(c => !c.faceUp);
      if (hiddenCard) {
        revealEvents.push({
          playerId: player.id,
          card: { suit: hiddenCard.suit, rank: hiddenCard.rank }
        });
      }

      // Check for image processor upgrade (reveals card in phase 2, but we handle in phase 3)
      // The upgrade logic is handled in GameEngine
    }

    return { revealEvents, armDropEvents };
  }

  /**
   * Phase 4: SHOWDOWN — determine winners, process results
   */
  executePhase4_Showdown(players, bettingSystem) {
    const activePlayers = players.filter(p => p.alive && !p.folded);
    const results = [];

    if (activePlayers.length === 0) {
      return { results: [], potDistribution: 0 };
    }

    // Calculate hand values
    for (const player of activePlayers) {
      const handValue = calculateHandValue(player.hand);
      results.push({
        playerId: player.id,
        hand: player.hand.map(c => ({ suit: c.suit, rank: c.rank })),
        handValue,
        busted: handValue > 21,
        won: false,
        prize: 0
      });
    }

    // Determine winners
    const nonBusted = results.filter(r => !r.busted);

    let winners;
    if (nonBusted.length > 0) {
      // Highest value without busting
      const maxValue = Math.max(...nonBusted.map(r => r.handValue));
      winners = nonBusted.filter(r => r.handValue === maxValue);
    } else {
      // All busted — everyone ties (split pot among all)
      winners = results;
    }

    // Distribute pot
    const share = Math.floor(bettingSystem.pot / winners.length);
    for (const winner of winners) {
      winner.won = true;
      winner.prize = share;
      const player = players.find(p => p.id === winner.playerId);
      if (player) {
        player.money += share;
      }
    }

    // Process body part losses for losers
    const losers = results.filter(r => !r.won);
    const bodyLossEvents = [];
    const deathEvents = [];

    for (const loser of losers) {
      const player = players.find(p => p.id === loser.playerId);
      if (!player) continue;

      // Process body bets — parts are lost
      if (player.bodyBets && player.bodyBets.length > 0) {
        for (const partId of player.bodyBets) {
          player.bodyParts.removePart(partId);
          bodyLossEvents.push({ playerId: player.id, partId });
        }
      }

      // Process life bet — player dies
      if (player.lifeBet) {
        player.alive = false;
        deathEvents.push({
          playerId: player.id,
          cause: 'Perdeu a aposta de vida'
        });
      }
    }

    // Winners recover their body/life bets
    for (const winner of winners) {
      const player = players.find(p => p.id === winner.playerId);
      if (player) {
        // Body parts are kept (they were just collateral)
        player.bodyBets = [];
        player.lifeBet = false;
      }
    }

    // Also process folded players' body/life bets
    const foldedPlayers = players.filter(p => p.alive && p.folded);
    for (const player of foldedPlayers) {
      if (player.bodyBets && player.bodyBets.length > 0) {
        for (const partId of player.bodyBets) {
          player.bodyParts.removePart(partId);
          bodyLossEvents.push({ playerId: player.id, partId });
        }
      }
      if (player.lifeBet) {
        player.alive = false;
        deathEvents.push({
          playerId: player.id,
          cause: 'Desistiu após apostar a vida'
        });
      }
    }

    const potDistributed = bettingSystem.pot;
    bettingSystem.reset();

    return {
      results,
      potDistribution: potDistributed,
      bodyLossEvents,
      deathEvents
    };
  }
}

module.exports = PhaseManager;

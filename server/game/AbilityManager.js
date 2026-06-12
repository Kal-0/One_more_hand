/**
 * AbilityManager.js — Centralizes logic for cybernetic abilities and implants
 */

const { BODY_PARTS } = require('./constants');

class AbilityManager {
  /**
   * Check if player has any usable abilities
   */
  static hasUsableAbilities(player) {
    const bp = player.bodyParts;
    if (bp.hasUpgrade('xray_vision') && !player.usedAbilities.xray) return true;
    if (bp.hasUpgrade('secret_compartment') && !player.usedAbilities.secret_compartment) return true;
    if (bp.hasUpgrade('ultrasonic_hearing') && !player.usedAbilities.ultrasonic) return true;
    if (bp.hasUpgrade('voice_synth') && !player.usedAbilities.voice_synth) return true;
    if (bp.hackerModule && !player.usedAbilities.hacker) return true;
    return false;
  }

  /**
   * Process ability usage
   */
  static processAbility(player, abilityId, targetId, gameEngine) {
    if (!player) return;

    switch (abilityId) {
      case 'xray_vision': {
        if (player.usedAbilities.xray) {
          gameEngine.sendToFn(player.id, 'ability_result', { success: false, abilityId, message: 'Já usou esta rodada' });
          return;
        }
        // Reveal next card from deck
        const nextCard = gameEngine.deck.peek();
        player.usedAbilities.xray = true;
        gameEngine.sendToFn(player.id, 'ability_result', {
          success: true, abilityId,
          data: { card: nextCard ? { suit: nextCard.suit, rank: nextCard.rank } : null },
          message: nextCard ? `Próxima carta: ${nextCard.rank} de ${nextCard.suit}` : 'Baralho vazio'
        });
        break;
      }
      case 'secret_compartment': {
        if (player.usedAbilities.secret_compartment) {
          gameEngine.sendToFn(player.id, 'ability_result', { success: false, abilityId, message: 'Já usou esta rodada' });
          return;
        }
        // Swap hidden card with random from deck
        const hiddenIdx = player.hand.findIndex(c => !c.faceUp);
        if (hiddenIdx >= 0 && gameEngine.deck.remaining() > 0) {
          const oldCard = player.hand[hiddenIdx];
          const newCard = gameEngine.deck.draw();
          newCard.faceUp = oldCard.faceUp;
          player.hand[hiddenIdx] = newCard;
          // Put old card back in deck
          gameEngine.deck.addCard(oldCard);
          player.usedAbilities.secret_compartment = true;
          gameEngine.sendToFn(player.id, 'ability_result', {
            success: true, abilityId,
            data: { card: { suit: newCard.suit, rank: newCard.rank } },
            message: `Carta trocada! Nova carta: ${newCard.rank}`
          });
          gameEngine.sendToFn(player.id, 'reveal_hidden_card', {
            card: { suit: newCard.suit, rank: newCard.rank }
          });
        }
        break;
      }
      case 'ultrasonic_hearing': {
        // Passive ability — triggered automatically
        gameEngine.sendToFn(player.id, 'ability_result', {
          success: false, abilityId, message: 'Habilidade passiva — ativada automaticamente'
        });
        break;
      }
      case 'voice_synth': {
        if (player.usedAbilities.voice_synth) {
          gameEngine.sendToFn(player.id, 'ability_result', { success: false, abilityId, message: 'Já usou esta rodada' });
          return;
        }
        // Force next player to check
        const nextIdx = (gameEngine.currentTurnIndex + 1) % gameEngine.turnOrder.length;
        const nextPlayerId = gameEngine.turnOrder[nextIdx];
        const nextPlayer = gameEngine.players.get(nextPlayerId);
        if (nextPlayer && !nextPlayer.folded && !nextPlayer.standing) {
          nextPlayer._forcedCheck = true;
          player.usedAbilities.voice_synth = true;
          gameEngine.broadcastFn('notification', {
            message: `${player.name} usou o Sintetizador de Voz! ${nextPlayer.name} será forçado a Passar.`,
            type: 'warning'
          });
          gameEngine.sendToFn(player.id, 'ability_result', { success: true, abilityId, message: 'Próximo jogador forçado a Passar' });
        }
        break;
      }
      case 'hacker_module': {
        if (player.usedAbilities.hacker || !targetId) {
          gameEngine.sendToFn(player.id, 'ability_result', { success: false, abilityId, message: 'Uso inválido' });
          return;
        }
        const target = gameEngine.players.get(targetId);
        if (target) {
          target.disabledProsthetics = target.bodyParts.getProsthetics().map(p => p.id);
          player.usedAbilities.hacker = true;
          gameEngine.broadcastFn('notification', {
            message: `${player.name} hackeou ${target.name}! Todas as próteses desativadas esta partida.`,
            type: 'danger'
          });
          gameEngine.broadcastFn('glitch_event', {
            playerId: targetId,
            type: 'glitch_disable',
            message: 'SISTEMA HACKEADO — PRÓTESES OFFLINE'
          });
          gameEngine.sendToFn(player.id, 'ability_result', { success: true, abilityId, message: `${target.name} hackeado!` });
        }
        break;
      }
    }
  }

  /**
   * Trigger ultrasonic hearing for opponents who have the upgrade
   */
  static triggerUltrasonicHearing(gameEngine, targetPlayerId, handValue) {
    for (const player of gameEngine.players.values()) {
      if (player.id === targetPlayerId) continue;
      if (!player.alive || player.folded) continue;

      // Check if player has ultrasonic hearing upgrade and hasn't used it
      if (player.bodyParts.hasUpgrade('ultrasonic_hearing') && !player.usedAbilities.ultrasonic) {
        // Check if target has adrenaline injector (counters this)
        const target = gameEngine.players.get(targetPlayerId);
        if (target && target.bodyParts.adrenalineInjector) continue;

        player.usedAbilities.ultrasonic = true;
        gameEngine.sendToFn(player.id, 'heartbeat_alert', {
          playerId: targetPlayerId,
          duration: 3000
        });
      }
    }
  }
}

module.exports = AbilityManager;

/**
 * renderer.js — Main Game Renderer for One More Hand
 * Updates the DOM based on game state from the server
 */

window.GameRenderer = (() => {
  let localPlayerId = null;
  let localSeatIndex = 0;

  // Position mapping: relative to local player
  const POSITION_MAP = ['seat-bottom', 'seat-right', 'seat-top', 'seat-left'];

  return {
    init(playerId) {
      localPlayerId = playerId;
    },

    /**
     * Main update — called on every game_state event
     */
    updateTable(gameState) {
      if (!gameState) return;

      // Find local player's seat index
      const localPlayer = gameState.players.find(p => p.id === localPlayerId);
      if (localPlayer) {
        localSeatIndex = localPlayer.seatIndex;
      }

      // Update all player seats
      // First, reset all seats to empty
      for (let i = 0; i < 4; i++) {
        const seat = document.getElementById(`player-seat-${i}`);
        if (seat) seat.classList.add('is-empty');
      }

      // Render each player
      gameState.players.forEach(player => {
        const displaySeatIndex = this.mapSeatToPosition(player.seatIndex, localSeatIndex);
        this.renderPlayerSeat(displaySeatIndex, player, player.id === localPlayerId);
      });

      // Update pot
      this.updatePot(gameState.pot);

      // Update phase indicator
      const phaseEl = document.getElementById('phase-indicator');
      if (phaseEl) {
        phaseEl.textContent = PHASE_NAMES[gameState.phase] || gameState.phase;
      }

      // Update turn indicator
      if (gameState.turnPlayerId) {
        const turnPlayer = gameState.players.find(p => p.id === gameState.turnPlayerId);
        if (turnPlayer) {
          const turnSeat = this.mapSeatToPosition(turnPlayer.seatIndex, localSeatIndex);
          HUDManager.setActivePlayer(turnSeat);
        }
      } else {
        HUDManager.setActivePlayer(-1);
      }

      // Update local player specific elements
      if (localPlayer) {
        HUDManager.updateMoney(localPlayer.money, false);
        HUDManager.updateBodyDiagram(localPlayer.bodyParts);
        if (localPlayer.debuffs) {
          EffectsManager.applyDebuffs(localPlayer.debuffs);
        }
      }
    },

    /**
     * Render a single player seat
     */
    renderPlayerSeat(seatIndex, playerData, isLocal) {
      const seat = document.getElementById(`player-seat-${seatIndex}`);
      if (!seat) return;

      // Update position class
      seat.className = `player-seat ${POSITION_MAP[seatIndex]}`;
      if (playerData.folded) seat.classList.add('is-folded');
      if (!playerData.alive) seat.classList.add('is-dead');

      seat.dataset.playerId = playerData.id;

      // Update player info
      HUDManager.updatePlayerInfo(seatIndex, playerData);

      // Update cards — use getHandDisplay which respects server-side card sanitization
      const cardsContainer = seat.querySelector('.player-cards');
      if (cardsContainer) {
        cardsContainer.innerHTML = '';
        if (playerData.hand && playerData.hand.length > 0) {
          const handDisplay = CardManager.getHandDisplay(playerData.hand, isLocal);
          // Append children individually to keep the .player-cards container
          while (handDisplay.firstChild) {
            cardsContainer.appendChild(handDisplay.firstChild);
          }
        }
      }

      // Update hand value (only for local player or during showdown)
      const handValueEl = seat.querySelector('.hand-value');
      if (handValueEl) {
        if (playerData.handValue && playerData.handValue > 0) {
          handValueEl.textContent = playerData.handValue;
          handValueEl.classList.toggle('busted', playerData.handValue > 21);
        } else {
          handValueEl.textContent = '';
        }
      }
    },

    /**
     * Update pot display
     */
    updatePot(pot) {
      const potEl = document.getElementById('pot-amount');
      if (!potEl) return;
      if (potEl.dataset.hidden === 'true') {
        potEl.textContent = '$???';
      } else {
        potEl.textContent = `$${pot || 0}`;
      }
    },

    /**
     * Show/hide action buttons based on valid actions
     */
    updateActionPanel(validActions, currentBet, playerMoney) {
      const panel = document.getElementById('action-panel');
      const buttons = {
        raise: document.getElementById('btn-raise'),
        check: document.getElementById('btn-check'),
        call: document.getElementById('btn-call'),
        fold: document.getElementById('btn-fold'),
        hit: document.getElementById('btn-hit'),
        stand: document.getElementById('btn-stand'),
        bet_body: document.getElementById('btn-bet-body'),
        bet_life: document.getElementById('btn-bet-life')
      };
      const raiseControls = document.getElementById('raise-controls');

      if (!validActions || validActions.length === 0) {
        panel.classList.remove('visible');
        return;
      }

      panel.classList.add('visible');

      for (const [action, btn] of Object.entries(buttons)) {
        if (btn) {
          btn.classList.toggle('visible', validActions.includes(action));
        }
      }

      // Show raise controls if raise is available
      if (raiseControls) {
        if (validActions.includes('raise')) {
          raiseControls.classList.add('visible');
          const amount = document.getElementById('raise-amount');
          const allInBtn = document.getElementById('btn-all-in');
          if (amount) {
            amount.min = currentBet + 10;
            amount.max = playerMoney;
            amount.value = Math.min(currentBet + 50, playerMoney);
          }
          if (allInBtn) {
            allInBtn.classList.add('visible');
            allInBtn.onclick = () => {
              if (amount) amount.value = playerMoney;
            };
          }
        } else {
          raiseControls.classList.remove('visible');
        }
      }
    },

    /**
     * Hide the action panel
     */
    hideActionPanel() {
      const panel = document.getElementById('action-panel');
      if (panel) panel.classList.remove('visible');
      document.querySelectorAll('.action-btn').forEach(btn => btn.classList.remove('visible'));
      const raiseControls = document.getElementById('raise-controls');
      if (raiseControls) raiseControls.classList.remove('visible');
    },

    /**
     * Add entry to game log
     */
    addToGameLog(message, type = 'info') {
      const log = document.getElementById('game-log');
      if (!log) return;

      const entry = document.createElement('div');
      entry.className = `log-entry type-${type}`;
      entry.textContent = message;
      log.insertBefore(entry, log.firstChild);

      // Keep max 50 entries
      while (log.children.length > 50) {
        log.removeChild(log.lastChild);
      }
    },

    /**
     * Map a seat index relative to local player
     * Local player is always at position 0 (bottom)
     */
    mapSeatToPosition(seatIndex, localSeat) {
      const offset = (seatIndex - localSeat + 4) % 4;
      return offset;
    }
  };
})();

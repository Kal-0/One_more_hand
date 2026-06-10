/**
 * hud.js — HUD Management for One More Hand
 */

window.HUDManager = (() => {
  let timerInterval = null;
  let currentTimerValue = 0;

  return {
    /**
     * Update body diagram visual states
     */
    updateBodyDiagram(bodyParts) {
      if (!bodyParts || !bodyParts.parts) return;

      const partMap = {
        eye_left: '.eye-left',
        eye_right: '.eye-right',
        vocal_cords: '.vocal-cords',
        eardrums: '.eardrums',
        arm_right: '.arm-right'
      };

      for (const [partId, selector] of Object.entries(partMap)) {
        const el = document.querySelector(`#body-diagram ${selector}`);
        if (!el) continue;

        const part = bodyParts.parts[partId];
        if (!part) continue;

        // Remove all status classes
        el.classList.remove('status-flesh', 'status-missing', 'status-prosthetic', 'status-upgraded');
        el.classList.add(`status-${part.status}`);
      }
    },

    /**
     * Update local money display
     */
    updateMoney(amount, animate = true) {
      const el = document.getElementById('local-money');
      if (!el) return;

      if (animate) {
        const old = parseInt(el.textContent) || 0;
        EffectsManager.animateMoneyChange(el, old, amount);
      } else {
        el.textContent = `$${amount}`;
      }
    },

    /**
     * Start countdown timer
     */
    startTimer(duration) {
      this.stopTimer();
      currentTimerValue = Math.ceil(duration / 1000);
      const timerDisplay = document.getElementById('timer-display');
      const timerValueEl = document.getElementById('timer-value');
      const timerFill = document.querySelector('.timer-bar-fill');

      if (!timerDisplay) return;
      timerDisplay.classList.add('visible');

      const maxTime = currentTimerValue;

      timerInterval = setInterval(() => {
        currentTimerValue--;
        if (timerValueEl) timerValueEl.textContent = currentTimerValue;

        // Update bar
        if (timerFill) {
          const pct = (currentTimerValue / maxTime) * 100;
          timerFill.style.width = `${pct}%`;
          if (currentTimerValue <= 5) {
            timerFill.classList.add('urgent');
          } else {
            timerFill.classList.remove('urgent');
          }
        }

        if (currentTimerValue <= 0) {
          this.stopTimer();
        }
      }, 1000);
    },

    /**
     * Stop and hide timer
     */
    stopTimer() {
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
      const timerDisplay = document.getElementById('timer-display');
      if (timerDisplay) timerDisplay.classList.remove('visible');
      const timerFill = document.querySelector('.timer-bar-fill');
      if (timerFill) {
        timerFill.style.width = '100%';
        timerFill.classList.remove('urgent');
      }
    },

    /**
     * Update timer display
     */
    updateTimer(timeLeft) {
      const secs = Math.ceil(timeLeft / 1000);
      const timerValueEl = document.getElementById('timer-value');
      if (timerValueEl) timerValueEl.textContent = secs;
    },

    /**
     * Update debuff indicators
     */
    updateDebuffIndicators(debuffs) {
      // This is handled by EffectsManager.applyDebuffs
    },

    /**
     * Show death chance percentage
     */
    updateDeathChance(percentage) {
      // Could add a visual indicator near the body diagram
    },

    /**
     * Show ability buttons based on available abilities
     */
    showAbilityButtons(abilities, sendFn) {
      const panel = document.getElementById('ability-panel');
      if (!panel) return;
      panel.innerHTML = '';

      if (!abilities || abilities.length === 0) return;

      abilities.forEach(ability => {
        const btn = document.createElement('button');
        btn.className = 'ability-btn';
        btn.textContent = ability.name;
        btn.disabled = ability.used;
        btn.addEventListener('click', () => {
          if (ability.needsTarget) {
            // For hacker module — would need target selection
            sendFn('use_ability', { abilityId: ability.id });
          } else {
            sendFn('use_ability', { abilityId: ability.id });
          }
        });
        panel.appendChild(btn);
      });
    },

    /**
     * Update a player seat's info
     */
    updatePlayerInfo(seatIndex, playerData) {
      const seat = document.getElementById(`player-seat-${seatIndex}`);
      if (!seat) return;

      const nameEl = seat.querySelector('.player-name');
      const moneyEl = seat.querySelector('.player-money');
      const avatarLetter = seat.querySelector('.avatar-letter');

      if (nameEl) nameEl.textContent = playerData.name || '—';
      if (moneyEl) moneyEl.textContent = `$${playerData.money || 0}`;
      if (avatarLetter) avatarLetter.textContent = (playerData.name || '?').charAt(0).toUpperCase();

      seat.classList.remove('is-empty');
      seat.dataset.playerId = playerData.id;

      // Update body indicators
      const indicators = seat.querySelector('.player-body-indicators');
      if (indicators && playerData.bodyParts && playerData.bodyParts.parts) {
        indicators.innerHTML = '';
        for (const [partId, part] of Object.entries(playerData.bodyParts.parts)) {
          const dot = document.createElement('div');
          dot.className = `body-indicator ${part.status}`;
          dot.title = `${BODY_PART_NAMES[partId]}: ${part.status}`;
          indicators.appendChild(dot);
        }
      }

      // Folded state
      seat.classList.toggle('is-folded', !!playerData.folded);

      // Dead state
      seat.classList.toggle('is-dead', !playerData.alive);
    },

    /**
     * Highlight the active player
     */
    setActivePlayer(seatIndex) {
      document.querySelectorAll('.player-seat').forEach((seat, i) => {
        seat.classList.toggle('is-active-turn', i === seatIndex);
      });
    },

    /**
     * Mark a player as dead
     */
    markPlayerDead(seatIndex) {
      const seat = document.getElementById(`player-seat-${seatIndex}`);
      if (seat) seat.classList.add('is-dead');
    },

    /**
     * Mark a player as folded
     */
    markPlayerFolded(seatIndex) {
      const seat = document.getElementById(`player-seat-${seatIndex}`);
      if (seat) seat.classList.add('is-folded');
    }
  };
})();

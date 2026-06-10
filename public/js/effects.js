/**
 * effects.js — Visual Effects Manager for One More Hand
 */

window.EffectsManager = (() => {
  let activeDebuffs = [];

  return {
    /**
     * Apply visual debuffs based on player's missing body parts
     */
    applyDebuffs(debuffs) {
      activeDebuffs = debuffs || [];
      const leftOverlay = document.getElementById('debuff-overlay-left');
      const rightOverlay = document.getElementById('debuff-overlay-right');
      const potAmount = document.getElementById('pot-amount');

      // Reset
      leftOverlay.classList.remove('active');
      rightOverlay.classList.remove('active');
      if (potAmount) potAmount.dataset.hidden = 'false';

      for (const debuff of activeDebuffs) {
        switch (debuff.partId) {
          case 'eye_left':
            leftOverlay.classList.add('active');
            break;
          case 'eye_right':
            rightOverlay.classList.add('active');
            break;
          case 'eardrums':
            if (potAmount) {
              potAmount.dataset.hidden = 'true';
              potAmount.textContent = '$???';
            }
            break;
        }
      }
    },

    removeDebuffs() {
      activeDebuffs = [];
      document.getElementById('debuff-overlay-left').classList.remove('active');
      document.getElementById('debuff-overlay-right').classList.remove('active');
      const potAmount = document.getElementById('pot-amount');
      if (potAmount) potAmount.dataset.hidden = 'false';
    },

    /**
     * Show dramatic phase announcement
     */
    showPhaseAnnouncement(phaseName) {
      const overlay = document.getElementById('phase-announcement');
      const nameEl = document.getElementById('phase-name');
      nameEl.textContent = phaseName;
      overlay.classList.add('visible');
      setTimeout(() => overlay.classList.remove('visible'), 2000);
    },

    /**
     * Show toast notification
     */
    showNotification(message, type = 'info') {
      const container = document.getElementById('notification-container');
      const toast = document.createElement('div');
      toast.className = `notification-toast type-${type}`;
      toast.textContent = message;
      container.appendChild(toast);
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(20px)';
        setTimeout(() => toast.remove(), 300);
      }, 4000);
    },

    /**
     * Show card reveal (arm drop)
     */
    showCardReveal(playerId, card, duration) {
      this.showNotification(
        `Carta revelada! ${card.rank} ${SUIT_SYMBOLS[card.suit] || card.suit}`,
        'danger'
      );
      // The card flip is handled by CardManager in the appropriate seat
    },

    /**
     * Trigger heartbeat animation on a player's avatar
     */
    triggerHeartbeat(playerId, duration) {
      // Find the player seat element
      const seats = document.querySelectorAll('.player-seat');
      seats.forEach(seat => {
        const heartEl = seat.querySelector('.heartbeat-anim');
        if (heartEl && seat.dataset.playerId === playerId) {
          heartEl.classList.add('active');
          setTimeout(() => heartEl.classList.remove('active'), duration);
        }
      });
      AudioManager.playHeartbeat();
    },

    /**
     * Add glitch effect to an element
     */
    triggerGlitch(element) {
      if (typeof element === 'string') {
        element = document.getElementById(element);
      }
      if (!element) return;
      element.classList.add('glitch-active');
      setTimeout(() => element.classList.remove('glitch-active'), 500);
    },

    /**
     * Dramatic death sequence for a player
     */
    triggerDeathSequence(playerId, isLocal) {
      if (isLocal) {
        const overlay = document.getElementById('death-overlay');
        overlay.classList.add('visible');
        AudioManager.playDeath();
      }
      // Glitch the player's seat
      for (let i = 0; i < 4; i++) {
        const seat = document.getElementById(`player-seat-${i}`);
        if (seat && seat.dataset.playerId === playerId) {
          seat.classList.add('is-dead');
          this.triggerGlitch(seat);
          break;
        }
      }
    },

    /**
     * Screen shake effect
     */
    shakeScreen() {
      document.body.classList.add('screen-shake');
      setTimeout(() => document.body.classList.remove('screen-shake'), 400);
    },

    /**
     * Flash the pot display
     */
    flashPot() {
      const pot = document.getElementById('pot-display');
      if (pot) {
        pot.classList.add('pot-flash');
        setTimeout(() => pot.classList.remove('pot-flash'), 600);
      }
    },

    /**
     * Animate a money value change (counting animation)
     */
    animateMoneyChange(element, oldValue, newValue) {
      if (!element) return;
      const diff = newValue - oldValue;
      const steps = 20;
      const stepVal = diff / steps;
      let current = oldValue;
      let step = 0;

      const interval = setInterval(() => {
        step++;
        current += stepVal;
        if (step >= steps) {
          current = newValue;
          clearInterval(interval);
        }
        element.textContent = `$${Math.round(current)}`;
      }, 30);
    },

    /**
     * Show large centered warning
     */
    showWarning(message) {
      const warning = document.createElement('div');
      warning.style.cssText = `
        position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
        font-family: var(--font-heading); font-size: 2rem; color: #ef4444;
        text-shadow: 0 0 40px rgba(239,68,68,0.8); z-index: 800;
        letter-spacing: 4px; text-transform: uppercase; pointer-events: none;
        animation: fadeIn 0.3s ease;
      `;
      warning.textContent = message;
      document.body.appendChild(warning);
      setTimeout(() => {
        warning.style.opacity = '0';
        warning.style.transition = 'opacity 1s';
        setTimeout(() => warning.remove(), 1000);
      }, 2000);
    },

    /**
     * Check if eardrums debuff is active (hides pot)
     */
    isPotHidden() {
      return activeDebuffs.some(d => d.partId === 'eardrums');
    }
  };
})();

/**
 * cards.js — Card Rendering for One More Hand
 * Creates and animates pure CSS/HTML playing cards
 * Uses BEM classes matching cards.css: .card-wrapper, .card__face, .card__back, etc.
 */

window.CardManager = (() => {

  /**
   * Create a full-size card element (for local player)
   * Returns a .card-wrapper element containing .card with front/back faces
   */
  function createCardElement(card, faceUp = true) {
    const wrapper = document.createElement('div');
    wrapper.className = 'card-wrapper';

    const cardEl = document.createElement('div');
    cardEl.className = 'card';

    // If faceDown, rotate to show back
    if (!faceUp || !card || card.suit === 'hidden' || card.rank === 'hidden') {
      cardEl.classList.add('card--facedown');
    }

    // Suit modifier class for color
    if (card && card.suit !== 'hidden') {
      cardEl.classList.add(`card--${card.suit}`);
    }

    // Face card modifier
    if (card && ['J', 'Q', 'K'].includes(card.rank)) {
      cardEl.classList.add('card--face-card');
    }

    // Front face
    const front = document.createElement('div');
    front.className = 'card__face card__front';

    if (card && card.suit !== 'hidden' && card.rank !== 'hidden') {
      const symbol = SUIT_SYMBOLS[card.suit] || '?';
      front.innerHTML = `
        <div class="card__corner card__corner--top">
          <span class="card__rank">${card.rank}</span>
          <span class="card__suit-small">${symbol}</span>
        </div>
        <div class="card__suit-center">${symbol}</div>
        <div class="card__corner card__corner--bottom">
          <span class="card__rank">${card.rank}</span>
          <span class="card__suit-small">${symbol}</span>
        </div>
      `;
    }

    // Back face
    const back = document.createElement('div');
    back.className = 'card__face card__back';

    cardEl.appendChild(front);
    cardEl.appendChild(back);
    wrapper.appendChild(cardEl);

    return wrapper;
  }

  /**
   * Create a mini card (for opponents) — smaller wrapper
   */
  function createMiniCard(card, faceUp = true) {
    const el = createCardElement(card, faceUp);
    el.classList.add('card-wrapper--sm');
    return el;
  }

  /**
   * Flip a card element to reveal a new card (used for reveal_hidden_card)
   */
  function flipCard(wrapperElement, newCard) {
    if (!wrapperElement) return;
    const cardEl = wrapperElement.querySelector('.card');
    if (!cardEl) return;

    // Update front face content
    const front = cardEl.querySelector('.card__front');
    if (front && newCard) {
      const symbol = SUIT_SYMBOLS[newCard.suit] || '?';
      front.innerHTML = `
        <div class="card__corner card__corner--top">
          <span class="card__rank">${newCard.rank}</span>
          <span class="card__suit-small">${symbol}</span>
        </div>
        <div class="card__suit-center">${symbol}</div>
        <div class="card__corner card__corner--bottom">
          <span class="card__rank">${newCard.rank}</span>
          <span class="card__suit-small">${symbol}</span>
        </div>
      `;
    }

    // Add suit color class
    if (newCard && newCard.suit !== 'hidden') {
      cardEl.classList.add(`card--${newCard.suit}`);
    }

    // Flip from back to front
    cardEl.classList.remove('card--facedown');
    cardEl.classList.add('card--revealed');

    setTimeout(() => {
      cardEl.classList.remove('card--revealed');
    }, 600);

    if (window.AudioManager) AudioManager.playFlip();
  }

  /**
   * Deal a card with animation into a target container
   */
  function dealCard(targetContainer, card, faceUp, delay = 0) {
    setTimeout(() => {
      const el = createCardElement(card, faceUp);
      const cardEl = el.querySelector('.card');
      if (cardEl) cardEl.classList.add('card--dealing');
      targetContainer.appendChild(el);
      if (window.AudioManager) AudioManager.playDeal();

      setTimeout(() => {
        if (cardEl) cardEl.classList.remove('card--dealing');
      }, 500);
    }, delay);
  }

  /**
   * Trigger card drop animation (arm malfunction)
   */
  function dropCard(wrapperElement) {
    if (!wrapperElement) return;
    const cardEl = wrapperElement.querySelector('.card');
    if (cardEl) {
      cardEl.classList.add('card--dropping');
      setTimeout(() => cardEl.classList.remove('card--dropping'), 1000);
    }
  }

  /**
   * Clear all cards from a container
   */
  function clearCards(container) {
    if (!container) return;
    container.innerHTML = '';
  }

  /**
   * Build a hand display from an array of cards
   * isLocalPlayer: if true, the local player always sees their own cards face up
   *                (the server controls what data is sent, so if it's hidden, it stays hidden)
   */
  function getHandDisplay(cards, isLocalPlayer = false) {
    const container = document.createElement('div');
    container.className = 'hand hand--overlap';
    if (!isLocalPlayer) container.classList.add('hand--overlap-sm');

    if (!cards || cards.length === 0) return container;

    cards.forEach((card) => {
      // The server already sanitizes card data:
      // - For opponents: hidden cards have suit='hidden', rank='hidden', faceUp=false
      // - For self: hidden cards show data only after reveal phase
      const showFace = card.faceUp !== false && card.suit !== 'hidden';

      const cardEl = isLocalPlayer
        ? createCardElement(card, showFace)
        : createMiniCard(card, showFace);

      // Add indicator for local player when a card is hidden from opponents
      // (card is visible to us but originally dealt face-down)
      if (isLocalPlayer && showFace && card.wasHidden) {
        const indicator = document.createElement('div');
        indicator.className = 'card-hidden-tag';
        indicator.textContent = '🔒 Oculta';
        cardEl.appendChild(indicator);
      }

      container.appendChild(cardEl);
    });

    return container;
  }

  return {
    createCardElement,
    createMiniCard,
    flipCard,
    dealCard,
    dropCard,
    clearCards,
    getHandDisplay
  };
})();

/**
 * cards.js — Card Rendering for One More Hand
 * Creates and animates pure CSS/HTML playing cards
 */

window.CardManager = (() => {

  /**
   * Create a card DOM element
   */
  function createCardElement(card, faceUp = true) {
    const el = document.createElement('div');
    el.className = 'card';

    if (!faceUp || !card || card.suit === 'hidden' || card.rank === 'hidden') {
      el.classList.add('card-back');
      el.innerHTML = `<div class="card-back-design"><div class="circuit-pattern"></div></div>`;
      return el;
    }

    el.classList.add('card-face');
    const color = SUIT_COLORS[card.suit] || '#fff';
    const symbol = SUIT_SYMBOLS[card.suit] || '?';

    el.innerHTML = `
      <div class="card-inner" style="color: ${color}">
        <div class="card-corner card-corner-top">
          <span class="card-rank">${card.rank}</span>
          <span class="card-suit">${symbol}</span>
        </div>
        <div class="card-center">
          <span class="card-suit-large">${symbol}</span>
        </div>
        <div class="card-corner card-corner-bottom">
          <span class="card-rank">${card.rank}</span>
          <span class="card-suit">${symbol}</span>
        </div>
      </div>
    `;

    return el;
  }

  /**
   * Create a mini card (for opponents)
   */
  function createMiniCard(card, faceUp = true) {
    const el = createCardElement(card, faceUp);
    el.classList.add('card-mini');
    return el;
  }

  /**
   * Flip a card element to reveal new card
   */
  function flipCard(cardElement, newCard) {
    if (!cardElement) return;
    cardElement.classList.add('card-flipping');

    setTimeout(() => {
      // Replace content
      const color = SUIT_COLORS[newCard.suit] || '#fff';
      const symbol = SUIT_SYMBOLS[newCard.suit] || '?';

      cardElement.classList.remove('card-back');
      cardElement.classList.add('card-face');
      cardElement.innerHTML = `
        <div class="card-inner" style="color: ${color}">
          <div class="card-corner card-corner-top">
            <span class="card-rank">${newCard.rank}</span>
            <span class="card-suit">${symbol}</span>
          </div>
          <div class="card-center">
            <span class="card-suit-large">${symbol}</span>
          </div>
          <div class="card-corner card-corner-bottom">
            <span class="card-rank">${newCard.rank}</span>
            <span class="card-suit">${symbol}</span>
          </div>
        </div>
      `;
    }, 250); // Half of flip animation

    setTimeout(() => {
      cardElement.classList.remove('card-flipping');
    }, 500);

    AudioManager.playFlip();
  }

  /**
   * Deal a card with animation
   */
  function dealCard(targetContainer, card, faceUp, delay = 0) {
    setTimeout(() => {
      const el = createCardElement(card, faceUp);
      el.classList.add('card-dealing');
      targetContainer.appendChild(el);
      AudioManager.playDeal();

      setTimeout(() => el.classList.remove('card-dealing'), 500);
    }, delay);
  }

  /**
   * Trigger card drop animation (arm malfunction)
   */
  function dropCard(cardElement) {
    if (!cardElement) return;
    cardElement.classList.add('card-dropping');
    setTimeout(() => cardElement.classList.remove('card-dropping'), 1000);
  }

  /**
   * Clear all cards from a container
   */
  function clearCards(container) {
    if (!container) return;
    container.innerHTML = '';
  }

  /**
   * Build a hand display from array of cards
   */
  function getHandDisplay(cards, isLocalPlayer = false) {
    const container = document.createElement('div');
    container.className = 'hand-container';

    if (!cards || cards.length === 0) return container;

    cards.forEach((card, i) => {
      const cardEl = isLocalPlayer
        ? createCardElement(card, card.faceUp !== false)
        : createMiniCard(card, card.faceUp !== false);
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

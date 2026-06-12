/**
 * shop.js — Black Market Shop UI for One More Hand
 */

window.ShopManager = (() => {
  let currentTab = 'sell';
  let playerData = null;
  let sendFn = null;

  function setSendFunction(fn) {
    sendFn = fn;
  }

  function open(data, _sendFn) {
    playerData = data;
    if (_sendFn) sendFn = _sendFn;

    const overlay = document.getElementById('shop-overlay');
    overlay.classList.add('visible');
    
    const readyBtn = document.getElementById('btn-ready-next');
    if (readyBtn) readyBtn.disabled = false;

    updateShopMoney(data.money);
    switchTab('sell');
  }

  function close() {
    document.getElementById('shop-overlay').classList.remove('visible');
  }

  function updateShopMoney(amount) {
    const el = document.getElementById('shop-money');
    if (el) el.textContent = `$${amount}`;

    const target = 0.9 * 1200 * (playerData?.sessionPlayerCount || 1);
    const header = document.querySelector('.shop-header');
    if (amount >= target && header) {
      if (!document.getElementById('btn-cash-out')) {
        const btn = document.createElement('button');
        btn.id = 'btn-cash-out';
        btn.className = 'cyber-btn btn-warning';
        btn.style.marginLeft = '10px';
        btn.innerHTML = '<span class="btn-text">🔥 PAGAR AGIOTA 🔥</span>';
        btn.onclick = () => {
          if (sendFn) sendFn('cash_out');
        };
        header.insertBefore(btn, document.getElementById('shop-close'));
      }
    } else {
      const btn = document.getElementById('btn-cash-out');
      if (btn) btn.remove();
    }
  }

  function switchTab(tabName) {
    currentTab = tabName;

    // Update tab buttons
    document.querySelectorAll('.shop-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.tab === tabName);
    });

    const content = document.getElementById('shop-content');
    if (!content) return;
    content.innerHTML = '';

    switch (tabName) {
      case 'sell': renderSellTab(content); break;
      case 'prosthetics': renderProstheticsTab(content); break;
      case 'upgrades': renderUpgradesTab(content); break;
      case 'neural': renderNeuralTab(content); break;
    }
  }

  function renderSellTab(container) {
    if (!playerData || !playerData.bodyParts) return;

    for (const [partId, partData] of Object.entries(playerData.bodyParts.parts || {})) {
      const price = BODY_PART_SELL_PRICES[partId];
      const canSell = partData.status === 'flesh';

      const item = createShopItem({
        name: BODY_PART_NAMES[partId],
        price: `+$${price}`,
        desc: canSell ? `Venda sua carne por $${price}. Debuff permanente até comprar prótese.` : `Status: ${partData.status}`,
        status: canSell ? 'DISPONÍVEL' : partData.status.toUpperCase(),
        statusClass: canSell ? 'available' : 'owned',
        btnText: 'VENDER',
        btnClass: 'sell-btn',
        disabled: !canSell,
        onClick: (btn) => handleSell(partId, btn)
      });

      container.appendChild(item);
    }
  }

  function renderProstheticsTab(container) {
    if (!playerData || !playerData.bodyParts) return;

    for (const [partId, partData] of Object.entries(playerData.bodyParts.parts || {})) {
      const price = PROSTHETIC_PRICES[partId];
      const isMissing = partData.status === 'missing';
      const canBuy = isMissing && playerData.money >= price;

      let statusText, statusClass;
      if (partData.status === 'prosthetic' || partData.status === 'upgraded') {
        statusText = 'INSTALADA'; statusClass = 'owned';
      } else if (partData.status === 'flesh') {
        statusText = 'NÃO PRECISA'; statusClass = 'owned';
      } else if (!canBuy && isMissing) {
        statusText = 'SEM DINHEIRO'; statusClass = 'cant-afford';
      } else {
        statusText = 'DISPONÍVEL'; statusClass = 'available';
      }

      const item = createShopItem({
        name: `Prótese: ${BODY_PART_NAMES[partId]}`,
        price: `$${price}`,
        desc: `Remove o debuff de ${BODY_PART_NAMES[partId]} faltando. Adiciona riscos cibernéticos.`,
        status: statusText,
        statusClass,
        btnText: 'COMPRAR',
        disabled: !canBuy,
        onClick: (btn) => handleBuy('prosthetic', partId, btn)
      });

      container.appendChild(item);
    }
  }

  function renderUpgradesTab(container) {
    if (!playerData) return;

    for (const [upgradeId, info] of Object.entries(UPGRADE_INFO)) {
      const partData = playerData.bodyParts?.parts?.[info.part];
      const hasProsthetic = partData && (partData.status === 'prosthetic' || partData.status === 'upgraded');
      const hasUpgrade = partData && partData.upgrades && partData.upgrades.includes(upgradeId);
      const canBuy = hasProsthetic && !hasUpgrade && playerData.money >= info.price;

      let statusText, statusClass;
      if (hasUpgrade) {
        statusText = 'INSTALADO'; statusClass = 'owned';
      } else if (!hasProsthetic) {
        statusText = `REQUER PRÓTESE: ${BODY_PART_NAMES[info.part]}`; statusClass = 'requires';
      } else if (playerData.money < info.price) {
        statusText = 'SEM DINHEIRO'; statusClass = 'cant-afford';
      } else {
        statusText = 'DISPONÍVEL'; statusClass = 'available';
      }

      const item = createShopItem({
        name: info.name,
        price: `$${info.price}`,
        desc: info.desc,
        status: statusText,
        statusClass,
        btnText: 'INSTALAR',
        disabled: !canBuy,
        onClick: (btn) => handleBuy('upgrade', upgradeId, btn)
      });

      container.appendChild(item);
    }
  }

  function renderNeuralTab(container) {
    if (!playerData) return;

    const hasChip = playerData.neuralChip;
    const hasAdrenaline = playerData.adrenalineInjector;
    const hasHacker = playerData.hackerModule;

    // Neural Chip
    const chipItem = createShopItem({
      name: NEURAL_INFO.neural_chip.name,
      price: `$${NEURAL_INFO.neural_chip.price}`,
      desc: NEURAL_INFO.neural_chip.desc,
      status: hasChip ? 'INSTALADO' : (playerData.money >= 100 ? 'DISPONÍVEL' : 'SEM DINHEIRO'),
      statusClass: hasChip ? 'owned' : (playerData.money >= 100 ? 'available' : 'cant-afford'),
      btnText: 'INSTALAR',
      disabled: hasChip || playerData.money < 100,
      onClick: (btn) => handleBuy('neural', 'neural_chip', btn),
      isNeural: true
    });
    container.appendChild(chipItem);

    // Adrenaline Injector
    const adrItem = createShopItem({
      name: NEURAL_INFO.adrenaline_injector.name,
      price: `$${NEURAL_INFO.adrenaline_injector.price}`,
      desc: NEURAL_INFO.adrenaline_injector.desc,
      status: hasAdrenaline ? 'INSTALADO' : (!hasChip ? 'REQUER CHIP NEURAL' : (playerData.money >= 350 ? 'DISPONÍVEL' : 'SEM DINHEIRO')),
      statusClass: hasAdrenaline ? 'owned' : (!hasChip ? 'requires' : (playerData.money >= 350 ? 'available' : 'cant-afford')),
      btnText: 'INSTALAR',
      disabled: hasAdrenaline || !hasChip || playerData.money < 350,
      onClick: (btn) => handleBuy('neural', 'adrenaline_injector', btn),
      isNeural: true
    });
    container.appendChild(adrItem);

    // Hacker Module
    const hackItem = createShopItem({
      name: NEURAL_INFO.hacker_module.name,
      price: `$${NEURAL_INFO.hacker_module.price}`,
      desc: NEURAL_INFO.hacker_module.desc,
      status: hasHacker ? 'INSTALADO' : (!hasChip ? 'REQUER CHIP NEURAL' : (playerData.money >= 500 ? 'DISPONÍVEL' : 'SEM DINHEIRO')),
      statusClass: hasHacker ? 'owned' : (!hasChip ? 'requires' : (playerData.money >= 500 ? 'available' : 'cant-afford')),
      btnText: 'INSTALAR',
      disabled: hasHacker || !hasChip || playerData.money < 500,
      onClick: (btn) => handleBuy('neural', 'hacker_module', btn),
      isNeural: true
    });
    container.appendChild(hackItem);
  }

  function createShopItem({ name, price, desc, status, statusClass, btnText, btnClass, disabled, onClick, isNeural }) {
    const item = document.createElement('div');
    item.className = `shop-item${disabled ? ' disabled' : ''}${isNeural ? ' neural' : ''}`;

    item.innerHTML = `
      <div class="item-name">${name}</div>
      <div class="item-price">${price}</div>
      <div class="item-desc">${desc}</div>
      <div class="item-status ${statusClass || ''}">${status}</div>
    `;

    const btn = document.createElement('button');
    btn.className = `item-btn ${btnClass || ''}`;
    btn.textContent = btnText;
    btn.disabled = disabled;
    if (!disabled && onClick) {
      btn.addEventListener('click', (e) => onClick(e.currentTarget));
    }
    item.appendChild(btn);

    return item;
  }

  function handleSell(partId, btnElement) {
    if (btnElement) btnElement.disabled = true;
    if (sendFn) sendFn('shop_sell', { partId });
  }

  function handleBuy(itemType, itemId, btnElement) {
    if (btnElement) btnElement.disabled = true;
    if (sendFn) sendFn('shop_buy', { itemType, itemId });
  }

  function showTransactionResult(result) {
    if (result.success) {
      EffectsManager.showNotification(result.message || 'Transação concluída!', 'success');
      AudioManager.playChip();
    } else {
      EffectsManager.showNotification(result.message || 'Transação falhou!', 'danger');
    }

    if (result.money !== undefined) {
      updateShopMoney(result.money);
    }
  }

  function updatePlayerData(data) {
    playerData = data;
    switchTab(currentTab); // Re-render current tab
  }

  // Tab click handlers
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.shop-tab').forEach(tab => {
      tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });

    document.getElementById('shop-close')?.addEventListener('click', close);
  });

  return {
    open,
    close,
    switchTab,
    updateShopMoney,
    showTransactionResult,
    updatePlayerData,
    setSendFunction
  };
})();

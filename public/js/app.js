/**
 * app.js — Main Application Controller for One More Hand
 * WebSocket client, state management, and event handling
 */

(function () {
  'use strict';

  // ── State ─────────────────────────────────────────────────────
  let ws = null;
  let localPlayerId = null;
  let gameState = null;
  let myTurn = false;
  let validActions = [];
  let reconnectAttempts = 0;
  let audioInitialized = false;

  // Lobby state
  let isHost = false;
  let currentRoomCode = null;

  // ── DOM Elements ──────────────────────────────────────────────
  const $ = id => document.getElementById(id);
  
  // Lobby Elements
  const lobbyView = $('lobby-view');
  const gameView = $('game-view');
  const lobbyPanels = $('lobby-panels');
  const waitingRoom = $('waiting-room');
  const nameInput = $('player-name');
  const codeInput = $('room-code-input');
  const displayCode = $('display-room-code');
  const playerSlots = $('player-slots');
  const btnStart = $('btn-start-game');
  const connStatus = $('connection-status');
  const errorMsg = $('error-message');
  const waitHint = $('waiting-hint');

  // ── Helpers ───────────────────────────────────────────────────
  function showError(msg) {
    if (errorMsg) {
      errorMsg.textContent = msg;
      errorMsg.style.display = 'block';
      setTimeout(() => errorMsg.style.display = 'none', 4000);
    }
  }

  function updateConnectionStatus(connected) {
    if (!connStatus) return;
    const dot = connStatus.querySelector('.status-dot');
    const text = connStatus.querySelector('.status-text');
    if (connected) {
      dot.classList.add('connected');
      text.textContent = 'Conectado';
    } else {
      dot.classList.remove('connected');
      text.textContent = 'Desconectado';
    }
  }

  // ── WebSocket Connection ──────────────────────────────────────
  function connect() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${protocol}//${location.host}`);

    ws.onopen = () => {
      reconnectAttempts = 0;
      updateConnectionStatus(true);
      if (GameRenderer && GameRenderer.addToGameLog) {
        GameRenderer.addToGameLog('Conectado ao servidor', 'success');
      }
      
      // If we already have a room and player ID, try to rejoin
      if (currentRoomCode && localPlayerId) {
        send('join_room', { roomCode: currentRoomCode, name: nameInput.value || 'Jogador', playerId: localPlayerId });
      }
    };

    ws.onmessage = (e) => {
      try {
        const message = JSON.parse(e.data);
        handleMessage(message.type, message.data);
      } catch (err) {
        console.error('Message parse error:', err);
      }
    };

    ws.onclose = () => {
      updateConnectionStatus(false);
      if (GameRenderer && GameRenderer.addToGameLog) {
        GameRenderer.addToGameLog('Desconectado do servidor', 'danger');
      }
      setTimeout(() => {
        reconnectAttempts++;
        if (reconnectAttempts < 20) connect();
      }, 3000);
    };

    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
      updateConnectionStatus(false);
    };
  }

  function send(type, data = {}) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, data }));
    }
  }

  // ── Message Router ────────────────────────────────────────────
  function handleMessage(type, data) {
    switch (type) {
      case 'room_joined':
        handleRoomJoined(data);
        break;
      case 'room_update':
        handleRoomUpdate(data);
        break;
      case 'game_state':
        handleGameState(data);
        break;
      case 'your_turn':
        handleYourTurn(data);
        break;
      case 'phase_change':
        handlePhaseChange(data);
        break;
      case 'card_dealt':
        handleCardDealt(data);
        break;
      case 'card_revealed':
        handleCardRevealed(data);
        break;
      case 'reveal_hidden_card':
        handleRevealHiddenCard(data);
        break;
      case 'pot_update':
        handlePotUpdate(data);
        break;
      case 'showdown':
        handleShowdown(data);
        break;
      case 'player_died':
        handlePlayerDied(data);
        break;
      case 'player_eliminated':
        handlePlayerEliminated(data);
        break;
      case 'glitch_event':
        handleGlitchEvent(data);
        break;
      case 'shop_open':
        handleShopOpen(data);
        break;
      case 'shop_result':
        handleShopResult(data);
        break;
      case 'timer_update':
        handleTimerUpdate(data);
        break;
      case 'notification':
        handleNotification(data);
        break;
      case 'ability_result':
        handleAbilityResult(data);
        break;
      case 'heartbeat_alert':
        handleHeartbeatAlert(data);
        break;
      case 'game_over':
        handleGameOver(data);
        break;
      case 'error':
        showError(data.message);
        if (EffectsManager && EffectsManager.showNotification) {
          EffectsManager.showNotification(data.message || 'Erro!', 'danger');
        }
        break;
    }
  }

  // ── Event Handlers ────────────────────────────────────────────

  function handleRoomJoined(data) {
    localPlayerId = data.playerId;
    currentRoomCode = data.roomCode;
    isHost = data.isHost;
    
    if (displayCode) displayCode.textContent = data.roomCode;
    if (lobbyPanels) lobbyPanels.style.display = 'none';
    if (waitingRoom) waitingRoom.style.display = 'block';
    if (btnStart && isHost) btnStart.style.display = 'block';
    
    updatePlayerSlots(data.players);

    if (GameRenderer && GameRenderer.init) {
      GameRenderer.init(localPlayerId);
      GameRenderer.addToGameLog(`Entrou na sala ${data.roomCode}`, 'success');
    }
    if (ShopManager && ShopManager.setSendFunction) {
      ShopManager.setSendFunction(send);
    }
  }

  function handleRoomUpdate(data) {
    updatePlayerSlots(data.players);
    if (data.hostId === localPlayerId) {
      isHost = true;
      if (btnStart) btnStart.style.display = 'block';
    }
  }

  function updatePlayerSlots(players) {
    if (!playerSlots) return;
    const slots = playerSlots.querySelectorAll('.player-slot');
    slots.forEach((slot, i) => {
      const player = players.find(p => p.seatIndex === i);
      const icon = slot.querySelector('.slot-icon');
      const name = slot.querySelector('.slot-name');
      if (player) {
        slot.classList.add('occupied');
        icon.textContent = '◆';
        name.textContent = player.name + (player.isHost ? ' ★' : '');
      } else {
        slot.classList.remove('occupied');
        icon.textContent = '◇';
        name.textContent = 'Aguardando...';
      }
    });
    if (waitHint) waitHint.textContent = `${players.length}/4 jogadores`;
  }

  function handleGameState(data) {
    gameState = data;
    if (GameRenderer && GameRenderer.updateTable) {
      GameRenderer.updateTable(gameState);
    }

    // Update shop data if in shop phase
    if (gameState.phase === PHASES.SHOP && ShopManager) {
      const localPlayer = gameState.players.find(p => p.id === localPlayerId);
      if (localPlayer) {
        localPlayer.sessionPlayerCount = gameState.sessionPlayerCount;
        ShopManager.updatePlayerData(localPlayer);
      }
    }

    // If not my turn, hide action panel
    if (gameState.turnPlayerId !== localPlayerId && GameRenderer) {
      myTurn = false;
      GameRenderer.hideActionPanel();
    }
  }

  function handleYourTurn(data) {
    myTurn = true;
    validActions = data.validActions || [];

    const localPlayer = gameState?.players.find(p => p.id === localPlayerId);
    const currentBet = gameState?.currentBet || 0;
    const playerMoney = localPlayer?.money || 0;

    if (GameRenderer) GameRenderer.updateActionPanel(validActions, currentBet, playerMoney);
    if (HUDManager) HUDManager.startTimer(data.timeLeft || 60000);

    // Show ability buttons if applicable
    if (validActions.includes('use_ability') && localPlayer) {
      showAbilities(localPlayer);
    }

    if (EffectsManager) EffectsManager.showNotification('SUA VEZ!', 'info');
    if (AudioManager) AudioManager.playAlert();
  }

  function handlePhaseChange(data) {
    // Transition from Lobby to Game View
    if (lobbyView && lobbyView.style.display !== 'none') {
      lobbyView.style.display = 'none';
      if (gameView) gameView.style.display = 'block';
    }

    const phaseName = PHASE_NAMES[data.phase] || data.message || data.phase;
    if (EffectsManager) EffectsManager.showPhaseAnnouncement(phaseName);
    if (GameRenderer) {
      GameRenderer.addToGameLog(`Fase: ${phaseName}`, 'info');
      // Hide action panel between phases
      GameRenderer.hideActionPanel();
    }
    if (HUDManager) HUDManager.stopTimer();
    myTurn = false;

    // Close shop if leaving shop phase
    if (data.phase !== PHASES.SHOP && ShopManager) {
      ShopManager.close();
    }
  }

  function handleCardDealt(data) {
    if (GameRenderer) {
      GameRenderer.addToGameLog(
        `Carta distribuída para ${getPlayerName(data.playerId)}`,
        'info'
      );
    }
    if (AudioManager) AudioManager.playDeal();
  }

  function handleCardRevealed(data) {
    // Arm drop — card revealed to everyone briefly
    if (EffectsManager) {
      EffectsManager.showCardReveal(data.playerId, data.card, data.duration);
      EffectsManager.shakeScreen();
    }
    if (GameRenderer) {
      GameRenderer.addToGameLog(
        `⚠️ ${getPlayerName(data.playerId)} derrubou a carta! ${data.card.rank} ${SUIT_SYMBOLS[data.card.suit] || ''}`,
        'danger'
      );
    }
    if (AudioManager) AudioManager.playGlitch();
  }

  function handleRevealHiddenCard(data) {
    // Our hidden card is revealed to us
    if (EffectsManager) {
      EffectsManager.showNotification(
        `Sua carta secreta: ${data.card.rank} ${SUIT_SYMBOLS[data.card.suit] || ''}`,
        'success'
      );
    }
    if (AudioManager) AudioManager.playFlip();
  }

  function handlePotUpdate(data) {
    if (EffectsManager) EffectsManager.flashPot();
    if (AudioManager) AudioManager.playChip();

    if (data.lastAction && GameRenderer) {
      const name = getPlayerName(data.lastAction.playerId);
      const actionTexts = {
        raise: `${name} aumentou $${data.lastAction.amount}`,
        check: `${name} passou`,
        call: `${name} cobriu`,
        fold: `${name} desistiu`,
        ante: 'Taxa da mesa recolhida',
        bet_body: `${name} apostou parte do corpo!`,
        bet_life: `${name} APOSTOU A VIDA!`
      };
      const msg = actionTexts[data.lastAction.action] || `${name}: ${data.lastAction.action}`;
      GameRenderer.addToGameLog(msg, data.lastAction.action === 'fold' ? 'warning' : 'info');
    }

    // Update pot display unless eardrums debuff
    if (EffectsManager && !EffectsManager.isPotHidden()) {
      const potEl = document.getElementById('pot-amount');
      if (potEl) potEl.textContent = `$${data.pot}`;
    }
  }

  function handleShowdown(data) {
    if (!GameRenderer) return;
    GameRenderer.addToGameLog('═══ RESULTADO ═══', 'info');

    if (data.results) {
      data.results.forEach(result => {
        const name = getPlayerName(result.playerId);
        const status = result.won ? '🏆 VITÓRIA' : (result.busted ? '💀 ESTOUROU' : '❌ PERDEU');
        const prize = result.won ? ` (+$${result.prize})` : '';
        GameRenderer.addToGameLog(
          `${name}: ${result.handValue} ${status}${prize}`,
          result.won ? 'success' : 'danger'
        );

        if (result.won && result.playerId === localPlayerId) {
          if (AudioManager) AudioManager.playWin();
          if (EffectsManager) EffectsManager.showWarning(`VITÓRIA! +$${result.prize}`);
        }
      });
    }
  }

  function handlePlayerDied(data) {
    const isLocal = data.playerId === localPlayerId;
    if (EffectsManager) EffectsManager.triggerDeathSequence(data.playerId, isLocal);
    if (GameRenderer) GameRenderer.addToGameLog(`☠️ ${getPlayerName(data.playerId)} MORREU: ${data.cause}`, 'danger');

    if (isLocal) {
      const causeEl = document.getElementById('death-cause');
      if (causeEl) causeEl.textContent = data.cause;
    }
  }

  function handlePlayerEliminated(data) {
    if (GameRenderer) GameRenderer.addToGameLog(`${getPlayerName(data.playerId)} foi eliminado da mesa`, 'danger');
  }

  function handleGlitchEvent(data) {
    if (EffectsManager) {
      EffectsManager.triggerGlitch(document.getElementById('game-table'));
    }
    if (AudioManager) AudioManager.playGlitch();
    if (GameRenderer) GameRenderer.addToGameLog(`⚡ ${data.message}`, 'warning');

    if (data.playerId === localPlayerId && EffectsManager) {
      EffectsManager.showNotification(data.message, 'danger');
      EffectsManager.shakeScreen();
    }
  }

  function handleShopOpen() {
    const localPlayer = gameState?.players.find(p => p.id === localPlayerId);
    if (localPlayer && ShopManager) {
      localPlayer.sessionPlayerCount = gameState?.sessionPlayerCount;
      ShopManager.open(localPlayer, send);
    }
  }

  function handleShopResult(data) {
    if (ShopManager) ShopManager.showTransactionResult(data);
    if (data.money !== undefined && HUDManager) {
      HUDManager.updateMoney(data.money);
    }
  }

  function handleTimerUpdate(data) {
    if (data.playerId === localPlayerId && myTurn && HUDManager) {
      HUDManager.updateTimer(data.timeLeft);
    }
  }

  function handleNotification(data) {
    if (EffectsManager) EffectsManager.showNotification(data.message, data.type || 'info');
    if (GameRenderer) GameRenderer.addToGameLog(data.message, data.type || 'info');
  }

  function handleAbilityResult(data) {
    if (data.success) {
      if (EffectsManager) EffectsManager.showNotification(data.message, 'success');
      if (AudioManager) AudioManager.playAlert();

      // Handle X-ray vision result
      if (data.abilityId === 'xray_vision' && data.data?.card) {
        if (EffectsManager) {
          EffectsManager.showWarning(
            `Próxima carta: ${data.data.card.rank} ${SUIT_SYMBOLS[data.data.card.suit] || ''}`
          );
        }
      }
    } else {
      if (EffectsManager) EffectsManager.showNotification(data.message, 'warning');
    }
    if (GameRenderer) GameRenderer.addToGameLog(`Habilidade: ${data.message}`, data.success ? 'success' : 'warning');
  }

  function handleHeartbeatAlert(data) {
    if (EffectsManager) {
      EffectsManager.triggerHeartbeat(data.playerId, data.duration);
      EffectsManager.showNotification(
        `💓 Batimento acelerado detectado em ${getPlayerName(data.playerId)}!`,
        'warning'
      );
    }
  }

  function handleGameOver(data) {
    if (EffectsManager) EffectsManager.showWarning(data.reason || 'GAME OVER');
  }

  // ── Ability Display ───────────────────────────────────────────
  function showAbilities(player) {
    if (!HUDManager) return;
    const abilities = [];
    const bp = player.bodyParts;
    if (!bp) return;

    // Check for upgrade abilities
    const parts = bp.parts || {};

    if (hasUpgrade(parts, 'xray_vision') && !player.usedAbilities?.xray) {
      abilities.push({ id: 'xray_vision', name: '👁 Raio-X', used: false });
    }
    if (hasUpgrade(parts, 'secret_compartment') && !player.usedAbilities?.secret_compartment) {
      abilities.push({ id: 'secret_compartment', name: '🔄 Trocar Carta', used: false });
    }
    if (hasUpgrade(parts, 'voice_synth') && !player.usedAbilities?.voice_synth) {
      abilities.push({ id: 'voice_synth', name: '🗣 Silenciar', used: false });
    }
    if (player.hackerModule && !player.usedAbilities?.hacker) {
      abilities.push({ id: 'hacker_module', name: '💻 Hackear', used: false, needsTarget: true });
    }

    HUDManager.showAbilityButtons(abilities, send);
  }

  function hasUpgrade(parts, upgradeId) {
    for (const part of Object.values(parts)) {
      if (part.upgrades && part.upgrades.includes(upgradeId)) return true;
    }
    return false;
  }

  // ── Helper ────────────────────────────────────────────────────
  function getPlayerName(playerId) {
    if (!gameState) return playerId;
    const player = gameState.players.find(p => p.id === playerId);
    return player ? player.name : (playerId === 'system' ? 'Sistema' : playerId);
  }

  // ── Button Click Handlers ─────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    // Initialize audio on first interaction
    document.addEventListener('click', () => {
      if (!audioInitialized && window.AudioManager) {
        AudioManager.init();
        audioInitialized = true;
      }
    }, { once: true });

    // Lobby Handlers
    if ($('btn-create-room')) {
      $('btn-create-room').addEventListener('click', () => {
        const name = nameInput.value.trim();
        if (!name) { showError('Digite seu nome!'); nameInput.focus(); return; }
        send('create_room', { name });
      });
    }

    if ($('btn-join-room')) {
      $('btn-join-room').addEventListener('click', () => {
        const name = nameInput.value.trim();
        const code = codeInput.value.trim().toUpperCase();
        if (!name) { showError('Digite seu nome!'); nameInput.focus(); return; }
        if (!code || code.length < 4) { showError('Digite o código da sala!'); codeInput.focus(); return; }
        send('join_room', { name, roomCode: code });
      });
    }

    if ($('btn-start-game')) {
      $('btn-start-game').addEventListener('click', () => {
        send('start_game');
      });
    }

    if ($('btn-copy-code')) {
      $('btn-copy-code').addEventListener('click', () => {
        navigator.clipboard.writeText(displayCode.textContent).then(() => {
          $('btn-copy-code').textContent = '✓';
          setTimeout(() => $('btn-copy-code').textContent = '📋', 1500);
        });
      });
    }

    if (codeInput) {
      codeInput.addEventListener('input', (e) => {
        e.target.value = e.target.value.toUpperCase();
      });
      codeInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') $('btn-join-room').click();
      });
    }

    if (nameInput) {
      nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          if (codeInput) codeInput.focus();
        }
      });
    }

    // Game Actions
    document.getElementById('btn-raise')?.addEventListener('click', () => {
      const amount = parseInt(document.getElementById('raise-amount')?.value || 0);
      send('action_bet', { action: 'raise', amount });
      myTurn = false;
      if (GameRenderer) GameRenderer.hideActionPanel();
      if (HUDManager) HUDManager.stopTimer();
    });

    document.getElementById('btn-all-in')?.addEventListener('click', () => {
      const maxAmount = parseInt(document.getElementById('raise-amount')?.max || 0);
      if (maxAmount > 0) {
        send('action_bet', { action: 'raise', amount: maxAmount });
        myTurn = false;
        if (GameRenderer) GameRenderer.hideActionPanel();
        if (HUDManager) HUDManager.stopTimer();
      }
    });
    document.getElementById('btn-check')?.addEventListener('click', () => {
      send('action_bet', { action: 'check' });
      myTurn = false;
      if (GameRenderer) GameRenderer.hideActionPanel();
      if (HUDManager) HUDManager.stopTimer();
    });

    document.getElementById('btn-call')?.addEventListener('click', () => {
      send('action_bet', { action: 'call' });
      myTurn = false;
      if (GameRenderer) GameRenderer.hideActionPanel();
      if (HUDManager) HUDManager.stopTimer();
    });

    document.getElementById('btn-fold')?.addEventListener('click', () => {
      send('action_bet', { action: 'fold' });
      myTurn = false;
      if (GameRenderer) GameRenderer.hideActionPanel();
      if (HUDManager) HUDManager.stopTimer();
    });

    // Card actions
    document.getElementById('btn-hit')?.addEventListener('click', () => {
      send('action_card', { action: 'hit' });
      myTurn = false;
      if (GameRenderer) GameRenderer.hideActionPanel();
      if (HUDManager) HUDManager.stopTimer();
    });

    document.getElementById('btn-stand')?.addEventListener('click', () => {
      send('action_card', { action: 'stand' });
      myTurn = false;
      if (GameRenderer) GameRenderer.hideActionPanel();
      if (HUDManager) HUDManager.stopTimer();
    });

    // Body bet
    document.getElementById('btn-bet-body')?.addEventListener('click', () => {
      showBodyBetModal();
    });

    // Life bet
    document.getElementById('btn-bet-life')?.addEventListener('click', () => {
      if (confirm('⚠️ APOSTAR SUA VIDA? Se perder, você morre permanentemente. Valor: $1000 no pote.')) {
        send('action_life_bet', {});
        if (EffectsManager) EffectsManager.shakeScreen();
      }
    });

    // Ensure raise amount bounds
    const raiseAmount = document.getElementById('raise-amount');
    if (raiseAmount) {
      raiseAmount.addEventListener('input', () => {
        const val = parseInt(raiseAmount.value, 10);
        const max = parseInt(raiseAmount.max, 10);
        const min = parseInt(raiseAmount.min, 10);
        if (val > max) raiseAmount.value = max;
      });
    }

    // Body bet modal cancel
    document.getElementById('body-bet-cancel')?.addEventListener('click', () => {
      document.getElementById('body-bet-modal').classList.remove('visible');
    });

    // Ready next round
    document.getElementById('btn-ready-next')?.addEventListener('click', () => {
      send('ready_next');
      if (EffectsManager) EffectsManager.showNotification('Pronto para próxima rodada!', 'success');
      document.getElementById('btn-ready-next').disabled = true;
    });

    // Connect WebSocket on page load since everything is in a SPA
    connect();
  });

  // ── Body Bet Modal ────────────────────────────────────────────
  function showBodyBetModal() {
    const modal = document.getElementById('body-bet-modal');
    const options = document.getElementById('body-bet-options');
    if (!modal || !options) return;

    options.innerHTML = '';

    const localPlayer = gameState?.players.find(p => p.id === localPlayerId);
    if (!localPlayer || !localPlayer.bodyParts?.parts) return;

    for (const [partId, partData] of Object.entries(localPlayer.bodyParts.parts)) {
      if (partData.status !== 'flesh') continue;
      // Don't show parts already bet this round
      if (localPlayer.bodyBets && localPlayer.bodyBets.includes(partId)) continue;

      const option = document.createElement('div');
      option.className = 'body-bet-option';
      option.innerHTML = `
        <span class="part-name">${BODY_PART_NAMES[partId]}</span>
        <span class="part-value">$${BODY_PART_SELL_PRICES[partId]}</span>
      `;
      option.addEventListener('click', () => {
        send('action_body_bet', { partId });
        modal.classList.remove('visible');
        if (AudioManager) AudioManager.playBodyLoss();
      });
      options.appendChild(option);
    }

    if (options.children.length === 0) {
      options.innerHTML = '<p style="color: var(--text-muted); text-align: center;">Nenhuma parte disponível para apostar</p>';
    }

    modal.classList.add('visible');
  }
})();

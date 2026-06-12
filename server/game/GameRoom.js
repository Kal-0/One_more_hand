/**
 * GameRoom.js — Room management for One More Hand
 * Handles player connections, message routing, and room lifecycle
 */

const { generateRoomCode } = require('../utils/helpers');
const GameEngine = require('./GameEngine');
const Player = require('./Player');

class GameRoom {
  constructor() {
    this.code = generateRoomCode();
    this.connections = new Map(); // playerId -> { ws, player }
    this.disconnectedPlayers = new Map(); // playerId -> { player, timeoutId }
    this.host = null;
    this.nextSeatIndex = 0;
    this.engine = null;
    this.maxPlayers = 4;
    this.reconnectGraceMs = 5000;
  }

  /**
   * Add a player to the room
   */
  addPlayer(ws, name, reconnectId = null) {
    if (reconnectId && this.disconnectedPlayers.has(reconnectId)) {
      const disconnected = this.disconnectedPlayers.get(reconnectId);
      clearTimeout(disconnected.timeoutId);
      this.disconnectedPlayers.delete(reconnectId);

      this.connections.set(reconnectId, { ws, player: disconnected.player });
      ws._playerId = reconnectId;
      ws._roomCode = this.code;

      this.sendTo(reconnectId, 'room_joined', {
        roomCode: this.code,
        playerId: reconnectId,
        isHost: this.host === reconnectId,
        players: this.getPlayerList()
      });

      this.broadcast('room_update', {
        players: this.getPlayerList(),
        hostId: this.host
      });

      if (this.engine) {
        this.broadcast('notification', {
          message: `${disconnected.player.name} reconectou à sala!`,
          type: 'success'
        });
        this.engine.broadcastGameState();
      }

      return { success: true, playerId: reconnectId };
    }

    if (this.connections.size >= this.maxPlayers) {
      return { success: false, message: 'Sala cheia (máximo 4 jogadores)' };
    }

    const playerId = `player_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    const seatIndex = this.findNextSeat();
    const player = new Player(playerId, name, seatIndex);

    this.connections.set(playerId, { ws, player });

    if (!this.host) {
      this.host = playerId;
    }

    // Store playerId on ws for disconnect handling
    ws._playerId = playerId;
    ws._roomCode = this.code;

    // Notify the joining player
    this.sendTo(playerId, 'room_joined', {
      roomCode: this.code,
      playerId,
      isHost: this.host === playerId,
      players: this.getPlayerList()
    });

    // Notify all players of room update
    this.broadcast('room_update', {
      players: this.getPlayerList(),
      hostId: this.host
    });

    return { success: true, playerId };
  }

  /**
   * Remove a player from the room immediately
   */
  removePlayer(playerId) {
    const conn = this.connections.get(playerId);
    if (!conn) return;

    this.connections.delete(playerId);

    // If engine is running, remove from engine
    if (this.engine) {
      this.engine.removePlayer(playerId);
    }

    // Transfer host if needed
    if (this.host === playerId && this.connections.size > 0) {
      this.host = this.connections.keys().next().value;
    }

    // Notify remaining players
    this.broadcast('room_update', {
      players: this.getPlayerList(),
      hostId: this.host
    });

    if (this.engine) {
      this.broadcast('notification', {
        message: `${conn.player.name} desconectou`,
        type: 'warning'
      });
      this.engine.broadcastGameState();
    }
  }

  /**
   * Gracefully disconnect a player and allow quick reconnect
   */
  handlePlayerDisconnect(playerId) {
    const conn = this.connections.get(playerId);
    if (!conn) return;

    this.connections.delete(playerId);

    if (this.engine && this.engine.gameStarted) {
      const timeoutId = setTimeout(() => {
        this.disconnectedPlayers.delete(playerId);
        this.removePlayer(playerId);
      }, this.reconnectGraceMs);

      this.disconnectedPlayers.set(playerId, {
        player: conn.player,
        timeoutId
      });

      this.broadcast('room_update', {
        players: this.getPlayerList(),
        hostId: this.host
      });

      this.broadcast('notification', {
        message: `${conn.player.name} desconectou — aguardando reconexão...`,
        type: 'warning'
      });

      if (this.engine) {
        this.engine.broadcastGameState();
      }
      return;
    }

    this.removePlayer(playerId);
  }

  /**
   * Handle incoming message from a player
   */
  handleMessage(playerId, message) {
    try {
      const { type, data } = message;

      switch (type) {
        case 'start_game':
          if (playerId === this.host) {
            this.startGame();
          }
          break;

        case 'action_bet':
        case 'action_card':
        case 'action_body_bet':
        case 'action_life_bet':
        case 'use_ability':
        case 'cash_out':
        case 'shop_sell':
        case 'shop_buy':
        case 'ready_next':
          if (this.engine) {
            this.engine.handlePlayerAction(playerId, type, data || {});
          }
          break;

        default:
          console.log(`Unknown message type: ${type}`);
      }
    } catch (err) {
      console.error(`Error handling message from ${playerId}:`, err);
    }
  }

  /**
   * Start the game
   */
  startGame() {
    if (this.connections.size < 1) {
      this.sendTo(this.host, 'notification', {
        message: 'Precisa de pelo menos 1 jogador para iniciar',
        type: 'warning'
      });
      return;
    }

    // Create engine with broadcast functions
    this.engine = new GameEngine(
      (event, data) => this.broadcast(event, data),
      (playerId, event, data) => this.sendTo(playerId, event, data)
    );

    // Add all players to engine
    for (const [id, conn] of this.connections) {
      this.engine.addPlayer(conn.player);
    }

    this.broadcast('notification', {
      message: 'A PARTIDA COMEÇOU',
      type: 'success'
    });

    this.engine.startMatch();
  }

  /**
   * Send a message to a specific player
   */
  sendTo(playerId, event, data) {
    const conn = this.connections.get(playerId);
    if (conn && conn.ws.readyState === 1) { // WebSocket.OPEN
      try {
        conn.ws.send(JSON.stringify({ type: event, data }));
      } catch (err) {
        console.error(`Error sending to ${playerId}:`, err);
      }
    }
  }

  /**
   * Broadcast a message to all connected players
   */
  broadcast(event, data) {
    for (const [playerId] of this.connections) {
      this.sendTo(playerId, event, data);
    }
  }

  /**
   * Get player list for lobby display
   */
  getPlayerList() {
    const list = [];
    for (const [id, conn] of this.connections) {
      list.push({
        id,
        name: conn.player.name,
        seatIndex: conn.player.seatIndex,
        isHost: id === this.host
      });
    }
    return list;
  }

  /**
   * Find the next available seat
   */
  findNextSeat() {
    const takenSeats = new Set();
    for (const [, conn] of this.connections) {
      takenSeats.add(conn.player.seatIndex);
    }
    for (let i = 0; i < this.maxPlayers; i++) {
      if (!takenSeats.has(i)) return i;
    }
    return this.connections.size;
  }

  /**
   * Check if room is empty
   */
  isEmpty() {
    return this.connections.size === 0 && this.disconnectedPlayers.size === 0;
  }
}

module.exports = GameRoom;

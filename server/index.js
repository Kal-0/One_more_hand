/**
 * index.js — Main server entry point for One More Hand
 * Express + WebSocket server
 */

const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const path = require('path');
const GameRoom = require('./game/GameRoom');

const PORT = process.env.PORT || 3000;

// Express app
const app = express();
app.use(express.static(path.join(__dirname, '..', 'public')));

// HTTP server
const server = http.createServer(app);

// WebSocket server
const wss = new WebSocketServer({ server });

// Active rooms
const rooms = new Map();

// Player -> Room mapping
const playerRooms = new Map();

wss.on('connection', (ws) => {
  console.log('Nova conexão WebSocket');

  ws.on('message', (raw) => {
    try {
      const message = JSON.parse(raw.toString());
      const { type, data } = message;

      switch (type) {
        case 'create_room': {
          const room = new GameRoom();
          rooms.set(room.code, room);
          const result = room.addPlayer(ws, data.name || 'Jogador');
          if (result.success) {
            playerRooms.set(result.playerId, room.code);
          }
          console.log(`Sala criada: ${room.code} por ${data.name}`);
          break;
        }

        case 'join_room': {
          const roomCode = (data.roomCode || '').toUpperCase();
          const room = rooms.get(roomCode);
          if (!room) {
            ws.send(JSON.stringify({
              type: 'error',
              data: { message: 'Sala não encontrada' }
            }));
            return;
          }
          const result = room.addPlayer(ws, data.name || 'Jogador', data.playerId || null);
          if (result.success) {
            playerRooms.set(result.playerId, room.code);
          } else {
            ws.send(JSON.stringify({
              type: 'error',
              data: { message: result.message }
            }));
          }
          break;
        }

        default: {
          // Route game messages to the player's room
          const playerId = ws._playerId;
          const roomCode = ws._roomCode;
          if (playerId && roomCode) {
            const room = rooms.get(roomCode);
            if (room) {
              room.handleMessage(playerId, message);
            }
          }
          break;
        }
      }
    } catch (err) {
      console.error('Erro ao processar mensagem:', err);
    }
  });

  ws.on('close', () => {
    const playerId = ws._playerId;
    const roomCode = ws._roomCode;

    if (playerId && roomCode) {
      const room = rooms.get(roomCode);
      if (room) {
        room.handlePlayerDisconnect(playerId);
        playerRooms.delete(playerId);

        // Cleanup empty rooms
        if (room.isEmpty()) {
          rooms.delete(roomCode);
          console.log(`Sala ${roomCode} removida (vazia)`);
        }
      }
    }
    console.log('Conexão WebSocket fechada');
  });

  ws.on('error', (err) => {
    console.error('Erro WebSocket:', err);
  });
});

// Start server
server.listen(PORT, () => {
  console.log(`\n  ╔══════════════════════════════════════╗`);
  console.log(`  ║     ONE MORE HAND — Server v1.0      ║`);
  console.log(`  ║   http://localhost:${PORT}              ║`);
  console.log(`  ╚══════════════════════════════════════╝\n`);
});

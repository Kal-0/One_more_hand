/**
 * constants.js — Game Constants for "One More Hand"
 * 
 * Central configuration for all game parameters:
 * money, timers, body parts, prosthetics, upgrades, neural implants,
 * risk factors, phases, and spasm actions.
 */

module.exports = {
  // ── Starting Resources ──────────────────────────────────────────────
  STARTING_MONEY: 1200,
  ANTE_COST: 100,

  // ── Timers ──────────────────────────────────────────────────────────
  TURN_TIMEOUT: 60000,          // 60 seconds per turn
  CARD_REVEAL_DURATION: 1000,   // 1 second for arm drop reveal animation
  MAX_ROUNDS_PER_HAND: 5,       // Maximum rounds per hand before forced showdown

  // ── Risk Probabilities ─────────────────────────────────────────────
  ARM_DROP_CHANCE: 0.25,            // 25% chance to drop card if arm is missing
  GLITCH_CHANCE: 0.15,             // 15% per prosthetic per round
  PROSTHETIC_DEATH_BONUS: 0.01,    // +1% death chance per installed prosthetic

  // ── Body Parts ──────────────────────────────────────────────────────
  // Each body part has a sell price, death factor (when missing), and spasm factor (when prosthetic)
  BODY_PARTS: {
    eye_right:   { name: 'Olho Direito',    sellPrice: 150, deathFactor: 0.04, spasmFactor: 0.01 },
    eye_left:    { name: 'Olho Esquerdo',   sellPrice: 150, deathFactor: 0.04, spasmFactor: 0.01 },
    vocal_cords: { name: 'Cordas Vocais',   sellPrice: 200, deathFactor: 0.04, spasmFactor: 0.01 },
    eardrums:    { name: 'Tímpanos',        sellPrice: 200, deathFactor: 0.04, spasmFactor: 0.01 },
    arm_right:   { name: 'Braço Direito',   sellPrice: 300, deathFactor: 0.04, spasmFactor: 0.01 }
  },

  // ── Prosthetic Prices ───────────────────────────────────────────────
  PROSTHETIC_PRICES: {
    eye_right:   75,
    eye_left:    75,
    vocal_cords: 100,
    eardrums:    100,
    arm_right:   150
  },

  // ── Upgrade Modules ─────────────────────────────────────────────────
  // Each upgrade requires a prosthetic on the specified body part
  UPGRADE_PRICES: {
    image_processor:    { part: 'eye_right',   price: 300, name: 'Módulo de Processamento de Imagem' },
    xray_vision:        { part: 'eye_left',    price: 500, name: 'Módulo de Visão Raio-X' },
    secret_compartment: { part: 'arm_right',   price: 600, name: 'Módulo de Compartimento Secreto' },
    ultrasonic_hearing: { part: 'eardrums',    price: 200, name: 'Módulo de Audição Ultrassônica' },
    voice_synth:        { part: 'vocal_cords', price: 350, name: 'Sintetizador de Voz' }
  },

  // ── Neural Implants ─────────────────────────────────────────────────
  NEURAL_PRICES: {
    neural_chip:          100,
    adrenaline_injector:  350,
    hacker_module:        500
  },

  // ── Life Bet ────────────────────────────────────────────────────────
  LIFE_BET_VALUE: 1000,

  // ── Game Phases ─────────────────────────────────────────────────────
  PHASES: {
    WAITING:           'waiting',
    ANTE:              'ante',
    BLIND_BETTING:     'blind_betting',
    REVEAL_BLACKJACK:  'reveal_blackjack',
    SHOWDOWN:          'showdown',
    SHOP:              'shop'
  },

  // ── Spasm Possible Actions ──────────────────────────────────────────
  // When a prosthetic spasms, one of these actions is forced on the player
  SPASM_ACTIONS: ['raise_30pct', 'call', 'hit', 'stand']
};

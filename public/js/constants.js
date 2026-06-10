/**
 * constants.js — Client-side constants for One More Hand
 */

const PHASES = {
  WAITING: 'waiting', ANTE: 'ante', BLIND_BETTING: 'blind_betting',
  REVEAL_BLACKJACK: 'reveal_blackjack', SHOWDOWN: 'showdown', SHOP: 'shop'
};

const PHASE_NAMES = {
  waiting: 'AGUARDANDO', ante: 'TAXA DA MESA', blind_betting: 'APOSTAS ÀS CEGAS',
  reveal_blackjack: 'BLACKJACK', showdown: 'RESULTADO', shop: 'MERCADO NEGRO'
};

const BODY_PART_NAMES = {
  eye_right: 'Olho Direito', eye_left: 'Olho Esquerdo',
  vocal_cords: 'Cordas Vocais', eardrums: 'Tímpanos', arm_right: 'Braço Direito'
};

const BODY_PART_SELL_PRICES = {
  eye_right: 150, eye_left: 150, vocal_cords: 200, eardrums: 200, arm_right: 300
};

const PROSTHETIC_PRICES = {
  eye_right: 75, eye_left: 75, vocal_cords: 100, eardrums: 100, arm_right: 150
};

const UPGRADE_INFO = {
  image_processor: { part: 'eye_right', price: 300, name: 'Processamento de Imagem', desc: 'Revela carta secreta na Fase 2' },
  xray_vision: { part: 'eye_left', price: 500, name: 'Visão Raio-X', desc: 'Vê a próxima carta do baralho (1x)' },
  secret_compartment: { part: 'arm_right', price: 600, name: 'Compartimento Secreto', desc: 'Troca carta secreta por outra (1x)' },
  ultrasonic_hearing: { part: 'eardrums', price: 200, name: 'Audição Ultrassônica', desc: 'Detecta mão ruim do oponente (1x)' },
  voice_synth: { part: 'vocal_cords', price: 350, name: 'Sintetizador de Voz', desc: 'Força oponente a Passar (1x)' }
};

const NEURAL_INFO = {
  neural_chip: { price: 100, name: 'Chip Neural', desc: 'Requisito para implantes digitais' },
  adrenaline_injector: { price: 350, name: 'Injetor de Adrenalina', desc: 'Anula Audição Ultrassônica dos rivais', requires: 'neural_chip' },
  hacker_module: { price: 500, name: 'Módulo Hacker', desc: 'Desliga próteses de um oponente (1x)', requires: 'neural_chip' }
};

const SUIT_SYMBOLS = { hearts: '♥', diamonds: '♦', clubs: '♣', spades: '♠' };
const SUIT_COLORS = { hearts: '#ff3366', diamonds: '#ff3366', clubs: '#00f0ff', spades: '#00f0ff' };

const DEBUFF_DESCRIPTIONS = {
  eye_right: 'Visão parcial (lado direito)',
  eye_left: 'Visão parcial (lado esquerdo)',
  vocal_cords: 'Mudo — não pode dar Raise',
  eardrums: 'Surdo — não vê o pote',
  arm_right: '25% de chance de derrubar carta'
};

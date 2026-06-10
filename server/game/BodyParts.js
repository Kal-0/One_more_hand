/**
 * BodyParts.js — Player Body State Manager for "One More Hand"
 *
 * Tracks the status of each body part (flesh → missing → prosthetic → upgraded),
 * which upgrade modules are installed, and which neural implants are active.
 */

const { BODY_PARTS, PROSTHETIC_PRICES, UPGRADE_PRICES, NEURAL_PRICES } = require('./constants');

class BodyParts {
  constructor() {
    // ── Part Status ───────────────────────────────────────────────────
    // Possible statuses: 'flesh' | 'missing' | 'prosthetic' | 'upgraded'
    this.parts = {};
    for (const partId of Object.keys(BODY_PARTS)) {
      this.parts[partId] = {
        status: 'flesh',
        upgrades: []  // list of installed upgrade IDs on this part
      };
    }

    // ── Neural Implants ───────────────────────────────────────────────
    this.hasNeuralChip = false;
    this.hasAdrenalineInjector = false;
    this.hasHackerModule = false;
  }

  // Aliases for consistent access from GameEngine
  get neuralChip() { return this.hasNeuralChip; }
  set neuralChip(v) { this.hasNeuralChip = v; }
  get adrenalineInjector() { return this.hasAdrenalineInjector; }
  set adrenalineInjector(v) { this.hasAdrenalineInjector = v; }
  get hackerModule() { return this.hasHackerModule; }
  set hackerModule(v) { this.hasHackerModule = v; }

  // ── Queries ───────────────────────────────────────────────────────

  /**
   * Get the status of a body part.
   * @param {string} partId
   * @returns {string} 'flesh' | 'missing' | 'prosthetic' | 'upgraded'
   */
  getStatus(partId) {
    if (!this.parts[partId]) return null;
    return this.parts[partId].status;
  }

  /**
   * Get all parts that are currently missing (no flesh, no prosthetic).
   * @returns {string[]} array of part IDs
   */
  getMissingParts() {
    return Object.keys(this.parts).filter(id => this.parts[id].status === 'missing');
  }

  /**
   * Get all parts that have a prosthetic or upgrade installed.
   * @returns {string[]} array of part IDs
   */
  getProsthetics() {
    return Object.keys(this.parts).filter(
      id => this.parts[id].status === 'prosthetic' || this.parts[id].status === 'upgraded'
    );
  }

  /**
   * Get all parts that still have flesh (can be sold or bet).
   * @returns {string[]} array of part IDs
   */
  getFleshParts() {
    return Object.keys(this.parts).filter(id => this.parts[id].status === 'flesh');
  }

  /**
   * Get active debuffs caused by missing body parts.
   * @returns {object[]} array of { partId, name, effect }
   */
  getDebuffs() {
    const debuffs = [];
    for (const [partId, part] of Object.entries(this.parts)) {
      if (part.status === 'missing') {
        const info = BODY_PARTS[partId];
        debuffs.push({
          partId,
          name: info.name,
          effect: this._getDebuffDescription(partId)
        });
      }
    }
    return debuffs;
  }

  /**
   * Get upgrades — if partId provided, for that part; otherwise all upgrades.
   * @param {string} [partId]
   * @returns {string[]} upgrade IDs
   */
  getUpgrades(partId) {
    if (partId) {
      if (!this.parts[partId]) return [];
      return [...this.parts[partId].upgrades];
    }
    // Return all upgrades across all parts
    const allUpgrades = [];
    for (const part of Object.values(this.parts)) {
      allUpgrades.push(...part.upgrades);
    }
    return allUpgrades;
  }

  /**
   * Check if a specific upgrade is installed anywhere.
   * @param {string} upgradeId
   * @returns {boolean}
   */
  hasUpgrade(upgradeId) {
    for (const part of Object.values(this.parts)) {
      if (part.upgrades.includes(upgradeId)) return true;
    }
    return false;
  }

  // ── Mutations ─────────────────────────────────────────────────────

  /**
   * Sell a body part (voluntary). Part must be 'flesh'.
   * @param {string} partId
   * @returns {{ success: boolean, sellPrice?: number, error?: string }}
   */
  sellPart(partId) {
    if (!this.parts[partId]) {
      return { success: false, error: 'Parte do corpo inválida' };
    }
    if (this.parts[partId].status !== 'flesh') {
      return { success: false, error: 'Só é possível vender partes orgânicas' };
    }
    this.parts[partId].status = 'missing';
    return { success: true, sellPrice: BODY_PARTS[partId].sellPrice };
  }

  /**
   * Remove a body part (lost in a bet or penalty). Works on flesh or prosthetic.
   * Removes any upgrades installed on the part.
   * @param {string} partId
   * @returns {{ success: boolean, error?: string }}
   */
  removePart(partId) {
    if (!this.parts[partId]) {
      return { success: false, error: 'Parte do corpo inválida' };
    }
    if (this.parts[partId].status === 'missing') {
      return { success: false, error: 'Parte já está faltando' };
    }
    this.parts[partId].status = 'missing';
    this.parts[partId].upgrades = [];
    return { success: true };
  }

  /**
   * Buy and install a prosthetic on a missing body part.
   * @param {string} partId
   * @returns {{ success: boolean, cost?: number, error?: string }}
   */
  buyProsthetic(partId) {
    if (!this.parts[partId]) {
      return { success: false, error: 'Parte do corpo inválida' };
    }
    if (this.parts[partId].status !== 'missing') {
      return { success: false, error: 'A parte precisa estar faltando para instalar prótese' };
    }
    const cost = PROSTHETIC_PRICES[partId];
    if (cost === undefined) {
      return { success: false, error: 'Prótese não disponível para esta parte' };
    }
    this.parts[partId].status = 'prosthetic';
    return { success: true, cost };
  }

  /**
   * Buy and install an upgrade module on a prosthetic body part.
   * @param {string} upgradeId
   * @returns {{ success: boolean, cost?: number, partId?: string, error?: string }}
   */
  buyUpgrade(upgradeId) {
    const upgrade = UPGRADE_PRICES[upgradeId];
    if (!upgrade) {
      return { success: false, error: 'Upgrade inválido' };
    }
    const partId = upgrade.part;
    const part = this.parts[partId];

    if (!part || (part.status !== 'prosthetic' && part.status !== 'upgraded')) {
      return { success: false, error: 'Requer prótese instalada nessa parte' };
    }
    if (part.upgrades.includes(upgradeId)) {
      return { success: false, error: 'Upgrade já instalado' };
    }

    part.upgrades.push(upgradeId);
    part.status = 'upgraded';
    return { success: true, cost: upgrade.price, partId };
  }

  // ── Serialization ─────────────────────────────────────────────────

  /**
   * Full state for saving/transmitting.
   * @returns {object}
   */
  toJSON() {
    return {
      parts: JSON.parse(JSON.stringify(this.parts)),
      hasNeuralChip: this.hasNeuralChip,
      hasAdrenalineInjector: this.hasAdrenalineInjector,
      hasHackerModule: this.hasHackerModule
    };
  }

  // ── Private ───────────────────────────────────────────────────────

  /**
   * Human-readable debuff description for a missing part.
   * @private
   */
  _getDebuffDescription(partId) {
    const descriptions = {
      eye_right:   'Não pode ver cartas de um oponente (1 carta oculta)',
      eye_left:    'Visão parcial — interface reduzida',
      vocal_cords: 'Não pode dar raise — mudo',
      eardrums:    'Não consegue ouvir raises — pode errar valor de call',
      arm_right:   '25% de chance de derrubar carta ao revelar'
    };
    return descriptions[partId] || 'Debuff desconhecido';
  }
}

module.exports = BodyParts;

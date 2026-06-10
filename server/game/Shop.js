/**
 * Shop.js — In-Game Shop for "One More Hand"
 *
 * Static helper class for all buy/sell transactions between rounds.
 * All validation is performed here — the caller just forwards results.
 */

const {
  BODY_PARTS,
  PROSTHETIC_PRICES,
  UPGRADE_PRICES,
  NEURAL_PRICES
} = require('./constants');

class Shop {
  /**
   * Sell a body part for money.
   * Only organic ('flesh') parts can be sold.
   * @param {Player} player
   * @param {string} partId
   * @returns {{ success: boolean, sellPrice?: number, error?: string }}
   */
  static sellBodyPart(player, partId) {
    const partInfo = BODY_PARTS[partId];
    if (!partInfo) {
      return { success: false, error: 'Parte do corpo inválida' };
    }

    const result = player.bodyParts.sellPart(partId);
    if (!result.success) return result;

    player.money += partInfo.sellPrice;
    return { success: true, sellPrice: partInfo.sellPrice };
  }

  /**
   * Buy a prosthetic for a missing body part.
   * @param {Player} player
   * @param {string} partId
   * @returns {{ success: boolean, cost?: number, error?: string }}
   */
  static buyProsthetic(player, partId) {
    const cost = PROSTHETIC_PRICES[partId];
    if (cost === undefined) {
      return { success: false, error: 'Prótese não disponível para esta parte' };
    }

    if (!player.canAfford(cost)) {
      return { success: false, error: 'Dinheiro insuficiente' };
    }

    const result = player.bodyParts.buyProsthetic(partId);
    if (!result.success) return result;

    player.money -= cost;
    return { success: true, cost };
  }

  /**
   * Buy an upgrade module for an existing prosthetic.
   * @param {Player} player
   * @param {string} upgradeId
   * @returns {{ success: boolean, cost?: number, partId?: string, name?: string, error?: string }}
   */
  static buyUpgrade(player, upgradeId) {
    const upgrade = UPGRADE_PRICES[upgradeId];
    if (!upgrade) {
      return { success: false, error: 'Upgrade inválido' };
    }

    if (!player.canAfford(upgrade.price)) {
      return { success: false, error: 'Dinheiro insuficiente' };
    }

    const result = player.bodyParts.buyUpgrade(upgradeId);
    if (!result.success) return result;

    player.money -= upgrade.price;
    return { success: true, cost: upgrade.price, partId: upgrade.part, name: upgrade.name };
  }

  /**
   * Buy a neural chip implant.
   * @param {Player} player
   * @returns {{ success: boolean, cost?: number, error?: string }}
   */
  static buyNeuralChip(player) {
    if (player.bodyParts.hasNeuralChip) {
      return { success: false, error: 'Chip neural já instalado' };
    }

    const cost = NEURAL_PRICES.neural_chip;
    if (!player.canAfford(cost)) {
      return { success: false, error: 'Dinheiro insuficiente' };
    }

    player.money -= cost;
    player.bodyParts.hasNeuralChip = true;
    return { success: true, cost };
  }

  /**
   * Buy an adrenaline injector (requires neural chip).
   * @param {Player} player
   * @returns {{ success: boolean, cost?: number, error?: string }}
   */
  static buyAdrenalineInjector(player) {
    if (!player.bodyParts.hasNeuralChip) {
      return { success: false, error: 'Requer chip neural instalado' };
    }
    if (player.bodyParts.hasAdrenalineInjector) {
      return { success: false, error: 'Injetor de adrenalina já instalado' };
    }

    const cost = NEURAL_PRICES.adrenaline_injector;
    if (!player.canAfford(cost)) {
      return { success: false, error: 'Dinheiro insuficiente' };
    }

    player.money -= cost;
    player.bodyParts.hasAdrenalineInjector = true;
    return { success: true, cost };
  }

  /**
   * Buy a hacker module (requires neural chip).
   * @param {Player} player
   * @returns {{ success: boolean, cost?: number, error?: string }}
   */
  static buyHackerModule(player) {
    if (!player.bodyParts.hasNeuralChip) {
      return { success: false, error: 'Requer chip neural instalado' };
    }
    if (player.bodyParts.hasHackerModule) {
      return { success: false, error: 'Módulo hacker já instalado' };
    }

    const cost = NEURAL_PRICES.hacker_module;
    if (!player.canAfford(cost)) {
      return { success: false, error: 'Dinheiro insuficiente' };
    }

    player.money -= cost;
    player.bodyParts.hasHackerModule = true;
    return { success: true, cost };
  }

  /**
   * Get all available shop actions for a player.
   * Returns categorized lists of what can be bought and sold.
   * @param {Player} player
   * @returns {object}
   */
  static getAvailableActions(player) {
    const actions = {
      sellable: [],
      prosthetics: [],
      upgrades: [],
      neural: []
    };

    // Sellable body parts (only organic/flesh)
    for (const [partId, partInfo] of Object.entries(BODY_PARTS)) {
      if (player.bodyParts.getStatus(partId) === 'flesh') {
        actions.sellable.push({
          partId,
          name: partInfo.name,
          sellPrice: partInfo.sellPrice
        });
      }
    }

    // Buyable prosthetics (only missing parts)
    for (const [partId, cost] of Object.entries(PROSTHETIC_PRICES)) {
      if (player.bodyParts.getStatus(partId) === 'missing' && player.canAfford(cost)) {
        actions.prosthetics.push({
          partId,
          name: BODY_PARTS[partId].name,
          cost
        });
      }
    }

    // Buyable upgrades (requires prosthetic on the part)
    for (const [upgradeId, upgrade] of Object.entries(UPGRADE_PRICES)) {
      const partStatus = player.bodyParts.getStatus(upgrade.part);
      const alreadyInstalled = player.bodyParts.hasUpgrade(upgradeId);
      if ((partStatus === 'prosthetic' || partStatus === 'upgraded') &&
          !alreadyInstalled &&
          player.canAfford(upgrade.price)) {
        actions.upgrades.push({
          upgradeId,
          name: upgrade.name,
          partId: upgrade.part,
          cost: upgrade.price
        });
      }
    }

    // Neural implants
    if (!player.bodyParts.hasNeuralChip && player.canAfford(NEURAL_PRICES.neural_chip)) {
      actions.neural.push({ itemId: 'neural_chip', name: 'Chip Neural', cost: NEURAL_PRICES.neural_chip });
    }
    if (player.bodyParts.hasNeuralChip) {
      if (!player.bodyParts.hasAdrenalineInjector && player.canAfford(NEURAL_PRICES.adrenaline_injector)) {
        actions.neural.push({ itemId: 'adrenaline_injector', name: 'Injetor de Adrenalina', cost: NEURAL_PRICES.adrenaline_injector });
      }
      if (!player.bodyParts.hasHackerModule && player.canAfford(NEURAL_PRICES.hacker_module)) {
        actions.neural.push({ itemId: 'hacker_module', name: 'Módulo Hacker', cost: NEURAL_PRICES.hacker_module });
      }
    }

    return actions;
  }
}

module.exports = Shop;

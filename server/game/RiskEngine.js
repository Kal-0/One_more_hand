/**
 * RiskEngine.js — Risk & Random Event Engine for "One More Hand"
 *
 * Handles all risk-based mechanics: death checks, prosthetic spasms,
 * glitches, arm drops, and round-level risk processing.
 * All methods are static — no mutable state.
 */

const {
  BODY_PARTS,
  ARM_DROP_CHANCE,
  GLITCH_CHANCE,
  PROSTHETIC_DEATH_BONUS,
  SPASM_ACTIONS
} = require('./constants');

const { randomChance } = require('../utils/helpers');

class RiskEngine {
  /**
   * Calculate the total death chance for a player.
   * Death chance = sum of (deathFactor) for each MISSING part
   *              + PROSTHETIC_DEATH_BONUS (1%) per installed prosthetic
   * @param {Player} player
   * @returns {number} probability 0-1
   */
  static calculateDeathChance(player) {
    let chance = 0;

    for (const [partId, partInfo] of Object.entries(BODY_PARTS)) {
      const status = player.bodyParts.getStatus(partId);
      if (status === 'missing') {
        // Missing parts increase death chance by their death factor
        chance += partInfo.deathFactor;
      } else if (status === 'prosthetic' || status === 'upgraded') {
        // Each prosthetic adds a small cumulative death chance
        chance += PROSTHETIC_DEATH_BONUS;
      }
    }

    return Math.min(chance, 1); // cap at 100%
  }

  /**
   * Roll a death check at match start.
   * @param {Player} player
   * @returns {{ died: boolean, chance: number }}
   */
  static rollDeathCheck(player) {
    const chance = RiskEngine.calculateDeathChance(player);
    const died = chance > 0 && randomChance(chance);

    if (died) {
      player.alive = false;
    }

    return { died, chance };
  }

  /**
   * Roll spasm checks for all prosthetic parts.
   * Each prosthetic has a chance to trigger an involuntary action.
   * Spasm chance = spasmFactor of the original body part.
   * @param {Player} player
   * @returns {{ spasm: boolean, action: string, part: string }|null}
   */
  static rollSpasmCheck(player) {
    const prosthetics = player.bodyParts.getProsthetics();

    for (const partId of prosthetics) {
      const partInfo = BODY_PARTS[partId];
      if (!partInfo) continue;

      const spasmChance = partInfo.spasmFactor;
      if (randomChance(spasmChance)) {
        // Pick a random spasm action
        const action = SPASM_ACTIONS[Math.floor(Math.random() * SPASM_ACTIONS.length)];
        return { spasm: true, action, part: partId };
      }
    }

    return null;
  }

  /**
   * Roll glitch checks for all prosthetic parts.
   * Each prosthetic has a 15% chance per round to glitch (temporarily disable).
   * @param {Player} player
   * @returns {Array<{ partId: string, name: string }>} array of disabled prosthetics
   */
  static rollGlitchCheck(player) {
    const prosthetics = player.bodyParts.getProsthetics();
    const glitched = [];

    for (const partId of prosthetics) {
      if (randomChance(GLITCH_CHANCE)) {
        const partInfo = BODY_PARTS[partId];
        glitched.push({
          partId,
          name: partInfo ? partInfo.name : partId
        });
      }
    }

    return glitched;
  }

  /**
   * Roll an arm drop check. If the right arm is missing, there's a 25%
   * chance the player drops a card when it's revealed.
   * @param {Player} player
   * @returns {boolean} true if the card was dropped
   */
  static rollArmDropCheck(player) {
    const armStatus = player.bodyParts.getStatus('arm_right');
    if (armStatus !== 'missing') return false;
    return randomChance(ARM_DROP_CHANCE);
  }

  /**
   * Process all round-level risk events (spasms + glitches).
   * Called once at the start of each round.
   * @param {Player} player
   * @returns {{ spasm: object|null, glitched: Array }}
   */
  static processRoundRisks(player) {
    const spasm = RiskEngine.rollSpasmCheck(player);
    const glitched = RiskEngine.rollGlitchCheck(player);

    return { spasm, glitched };
  }

  /**
   * Process match-start risks (death check).
   * Called when a new match begins.
   * @param {Player} player
   * @returns {{ died: boolean, chance: number }}
   */
  static processMatchStartRisks(player) {
    return RiskEngine.rollDeathCheck(player);
  }
}

module.exports = RiskEngine;

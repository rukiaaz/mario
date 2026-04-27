import { CHARACTERS, LEVELS } from "./levels";
import type { Block, CharacterId, GameState, Level } from "./types";

function makeBlocks(level: Level): Block[] {
  const blocks: Block[] = [];

  for (let x = -12; x < level.worldEnd; x++) {
    blocks.push({ x, y: 15, type: "grass" });
  }

  for (const platform of level.platforms) {
    for (let x = platform.from; x < platform.to; x++) {
      blocks.push({ x, y: platform.y, type: platform.type });
    }
  }

  for (const spikeX of level.spikes) {
    blocks.push({ x: spikeX, y: 14, type: "spike" });
  }

  return blocks;
}

export function makeState(
  levelIndex = 0,
  characterId: CharacterId = "scout",
  carry?: Partial<GameState>
): GameState {
  const level = LEVELS[levelIndex];
  const character = CHARACTERS[characterId];

  return {
    levelIndex,
    player: {
      x: level.spawn.x,
      y: level.spawn.y,
      w: 25,
      h: 31,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      health: carry?.player?.health ?? character.maxHealth,
      invincible: 0,
      spawnX: level.spawn.x,
      spawnY: level.spawn.y,
    },
    camera: { x: 0, y: 0 },
    blocks: makeBlocks(level),
    crystals: level.crystals.map((crystal) => ({ ...crystal, taken: false })),
    powerUps: level.powerUps.map((powerUp) => ({ ...powerUp, taken: false })),
    enemies: level.enemies.map((enemy) => ({
      ...enemy,
      w: enemy.type === "guard" ? 31 : 28,
      h: enemy.type === "hopper" ? 25 : 22,
      vy: 0,
      alive: true,
      jumpTimer: 0,
    })),
    particles: [],
    checkpoint: { ...level.checkpoint, active: false },
    portal: { ...level.portal },
    inventory: {
      wood: carry?.inventory?.wood ?? level.inventory.wood + character.woodBonus,
      stone: carry?.inventory?.stone ?? level.inventory.stone + character.stoneBonus,
    },
    crystalCount: carry?.crystalCount ?? 0,
    activePowerUps: {
      speed: 0,
      shield: 0,
      doubleJump: 0,
      magnet: 0,
    },
    doubleJumpAvailable: character.hasDoubleJump,
    time: carry?.time ?? 0,
    levelComplete: false,
    campaignComplete: false,
  };
}
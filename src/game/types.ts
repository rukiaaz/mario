export type Screen = "menu" | "playing" | "paused";
export type MenuPanel = "main" | "settings" | "characters";
export type CharacterId = "scout" | "miner" | "ranger";
export type Difficulty = "easy" | "normal" | "hard";

export type BlockType = "grass" | "wood" | "stone" | "spike";
export type BuildBlock = "wood" | "stone";
export type EnemyType = "slime" | "runner" | "hopper" | "guard";
export type PowerUpType = "speed" | "shield" | "doubleJump" | "magnet" | "heart";

export type Rect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type Block = {
  x: number;
  y: number;
  type: BlockType;
};

export type Enemy = {
  type: EnemyType;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  left: number;
  right: number;
  alive: boolean;
  jumpTimer: number;
};

export type Crystal = {
  x: number;
  y: number;
  taken: boolean;
};

export type PowerUp = {
  type: PowerUpType;
  x: number;
  y: number;
  taken: boolean;
};

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
};

export type CharacterStats = {
  name: string;
  description: string;
  speed: number;
  jump: number;
  maxHealth: number;
  woodBonus: number;
  stoneBonus: number;
  enemyRewardBonus: number;
  hasDoubleJump: boolean;
};

export type Level = {
  name: string;
  worldEnd: number;
  spawn: { x: number; y: number };
  platforms: { from: number; to: number; y: number; type: "wood" | "stone" }[];
  spikes: number[];
  crystals: { x: number; y: number }[];
  powerUps: { type: PowerUpType; x: number; y: number }[];
  enemies: { type: EnemyType; x: number; y: number; left: number; right: number; vx: number }[];
  checkpoint: { x: number; y: number };
  portal: { x: number; y: number };
  inventory: { wood: number; stone: number };
};

export type GameState = {
  levelIndex: number;
  player: {
    x: number;
    y: number;
    w: number;
    h: number;
    vx: number;
    vy: number;
    facing: number;
    grounded: boolean;
    health: number;
    invincible: number;
    spawnX: number;
    spawnY: number;
  };
  camera: { x: number; y: number };
  blocks: Block[];
  crystals: Crystal[];
  powerUps: PowerUp[];
  enemies: Enemy[];
  particles: Particle[];
  checkpoint: { x: number; y: number; active: boolean };
  portal: { x: number; y: number };
  inventory: { wood: number; stone: number };
  crystalCount: number;
  activePowerUps: {
    speed: number;
    shield: number;
    doubleJump: number;
    magnet: number;
  };
  doubleJumpAvailable: boolean;
  time: number;
  levelComplete: boolean;
  campaignComplete: boolean;
};

export const TILE = 32;
export const WIDTH = 960;
export const HEIGHT = 540;
export const GRAVITY = 0.75;
export const SAVE_KEY = "moon-builder-save";
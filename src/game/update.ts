import { CHARACTERS } from "./levels";
import { clamp, hit } from "./collision";
import type { BuildBlock, CharacterId, Difficulty, Enemy, GameState, Screen, TILE as TileType } from "./types";
import { GRAVITY, TILE } from "./types";
import type { SoundType } from "./audio";

type UpdateParams = {
  game: GameState;
  keys: Record<string, boolean>;
  screen: Screen;
  selectedCharacter: CharacterId;
  difficulty: Difficulty;
  soundEnabled: boolean;
  playSound: (enabled: boolean, type: SoundType) => void;
  setMessage: (message: string) => void;
  rerender: () => void;
};

type MouseParams = {
  game: GameState;
  screen: Screen;
  mouse: { x: number; y: number };
  selectedBlock: BuildBlock;
  soundEnabled: boolean;
  playSound: (enabled: boolean, type: SoundType) => void;
  setMessage: (message: string) => void;
  rerender: () => void;
  event: MouseEvent;
};

function addParticles(game: GameState, x: number, y: number, color: string, amount = 12) {
  for (let i = 0; i < amount; i++) {
    game.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 4,
      vy: -Math.random() * 3.5,
      life: 25 + Math.random() * 20,
      color,
    });
  }
}

function solidBlocks(game: GameState) {
  return game.blocks
    .filter((block) => block.type !== "spike")
    .map((block) => ({
      x: block.x * TILE,
      y: block.y * TILE,
      w: TILE,
      h: TILE,
      block,
    }));
}

function blockAt(game: GameState, tx: number, ty: number) {
  return game.blocks.find((block) => block.x === tx && block.y === ty);
}

function hasBlock(game: GameState, tx: number, ty: number) {
  return Boolean(blockAt(game, tx, ty));
}

function hurtPlayer(params: UpdateParams, reason: string) {
  const { game, screen, difficulty, soundEnabled, playSound, setMessage, rerender } = params;
  const p = game.player;

  if (p.invincible > 0 || screen !== "playing") return;

  if (game.activePowerUps.shield > 0) {
    game.activePowerUps.shield = 0;
    p.invincible = 70;
    setMessage("Shield absorbed the hit!");
    addParticles(game, p.x + p.w / 2, p.y + p.h / 2, "#93c5fd", 24);
    playSound(soundEnabled, "crystal");
    rerender();
    return;
  }

  const damage = difficulty === "hard" ? 2 : 1;

  p.health -= damage;
  p.invincible = 90;
  p.vy = -9;
  p.vx = -p.facing * 5;

  setMessage(reason);
  addParticles(game, p.x + p.w / 2, p.y + p.h / 2, "#fb7185", 20);
  playSound(soundEnabled, "hurt");

  if (p.health <= 0) {
    p.health = CHARACTERS[params.selectedCharacter].maxHealth;
    p.x = p.spawnX;
    p.y = p.spawnY;
    p.vx = 0;
    p.vy = 0;
    game.inventory.wood = Math.max(game.inventory.wood, 8);
    setMessage("You were rescued by the moon camp. Health restored.");
  }

  rerender();
}

function updateEnemy(enemy: Enemy, player: GameState["player"]) {
  if (!enemy.alive) return;

  if (enemy.type === "runner" && Math.abs(player.x - enemy.x) < 220) {
    enemy.vx += player.x > enemy.x ? 0.05 : -0.05;
    enemy.vx = clamp(enemy.vx, -2.7, 2.7);
  }

  if (enemy.type === "hopper") {
    enemy.jumpTimer -= 1;

    if (enemy.jumpTimer <= 0) {
      enemy.vy = -8.5;
      enemy.jumpTimer = 90;
    }
  }

  if (enemy.type === "guard") {
    const close = Math.abs(player.x - enemy.x) < 150 && Math.abs(player.y - enemy.y) < 80;
    if (close) enemy.vx = player.x > enemy.x ? 1.9 : -1.9;
  }

  enemy.x += enemy.vx;
  enemy.vy += 0.35;
  enemy.y += enemy.vy;

  if (enemy.y > 452) {
    enemy.y = 452;
    enemy.vy = 0;
  }

  if (enemy.x < enemy.left || enemy.x > enemy.right) {
    enemy.vx *= -1;
  }
}

export function updateGame(params: UpdateParams) {
  const { game, keys, screen, selectedCharacter, soundEnabled, playSound, setMessage, rerender } = params;
  const p = game.player;
  const character = CHARACTERS[selectedCharacter];

  if (screen !== "playing" || game.levelComplete || game.campaignComplete) return;

  game.time += 1;

  game.activePowerUps.speed = Math.max(0, game.activePowerUps.speed - 1);
  game.activePowerUps.doubleJump = Math.max(0, game.activePowerUps.doubleJump - 1);
  game.activePowerUps.magnet = Math.max(0, game.activePowerUps.magnet - 1);

  if (p.invincible > 0) p.invincible -= 1;

  const left = keys.a || keys.arrowleft;
  const right = keys.d || keys.arrowright;
  const jumpDown = keys.w || keys.arrowup || keys[" "];
  const jumpPressed = jumpDown && !keys.__jumpHeld;
  keys.__jumpHeld = Boolean(jumpDown);

  if (left) {
    p.vx -= 0.65;
    p.facing = -1;
  }

  if (right) {
    p.vx += 0.65;
    p.facing = 1;
  }

  if (!left && !right) {
    p.vx *= 0.82;
  }

  const maxSpeed = character.speed + (game.activePowerUps.speed > 0 ? 1.8 : 0);
  p.vx = clamp(p.vx, -maxSpeed, maxSpeed);

  if (jumpPressed && p.grounded) {
    p.vy = -character.jump;
    p.grounded = false;
    game.doubleJumpAvailable = character.hasDoubleJump || game.activePowerUps.doubleJump > 0;
    playSound(soundEnabled, "jump");
    addParticles(game, p.x + p.w / 2, p.y + p.h, "#cbd5e1", 10);
  } else if (jumpPressed && !p.grounded && game.doubleJumpAvailable) {
    p.vy = -character.jump * 0.88;
    game.doubleJumpAvailable = false;
    playSound(soundEnabled, "jump");
    addParticles(game, p.x + p.w / 2, p.y + p.h, "#7dd3fc", 16);
  }

  p.vy = Math.min(p.vy + GRAVITY, 17);

  p.x += p.vx;

  for (const solid of solidBlocks(game)) {
    if (hit({ x: p.x, y: p.y, w: p.w, h: p.h }, solid)) {
      if (p.vx > 0) p.x = solid.x - p.w;
      if (p.vx < 0) p.x = solid.x + solid.w;
      p.vx = 0;
    }
  }

  p.y += p.vy;
  p.grounded = false;

  for (const solid of solidBlocks(game)) {
    if (hit({ x: p.x, y: p.y, w: p.w, h: p.h }, solid)) {
      if (p.vy > 0) {
        p.y = solid.y - p.h;
        p.vy = 0;
        p.grounded = true;
        game.doubleJumpAvailable = character.hasDoubleJump || game.activePowerUps.doubleJump > 0;
      } else if (p.vy < 0) {
        p.y = solid.y + solid.h;
        p.vy = 0;
      }
    }
  }

  for (const block of game.blocks) {
    if (block.type === "spike") {
      const spikeRect = {
        x: block.x * TILE + 4,
        y: block.y * TILE + 9,
        w: 24,
        h: 23,
      };

      if (hit({ x: p.x, y: p.y, w: p.w, h: p.h }, spikeRect)) {
        hurtPlayer(params, "Spikes hurt. Build a bridge or jump over them.");
      }
    }
  }

  for (const enemy of game.enemies) {
    updateEnemy(enemy, p);
    if (!enemy.alive) continue;

    const enemyRect = { x: enemy.x, y: enemy.y, w: enemy.w, h: enemy.h };
    const playerRect = { x: p.x, y: p.y, w: p.w, h: p.h };

    if (hit(playerRect, enemyRect)) {
      if (p.vy > 1 && p.y + p.h - enemy.y < 18) {
        enemy.alive = false;
        p.vy = -10;

        const reward =
          (enemy.type === "guard" ? 4 : enemy.type === "runner" ? 3 : 2) +
          character.enemyRewardBonus;

        game.inventory.wood += reward;

        addParticles(game, enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, "#86efac", 20);
        setMessage(`${enemy.type} defeated! +${reward} wood.`);
        playSound(soundEnabled, "crystal");
        rerender();
      } else {
        hurtPlayer(params, `A ${enemy.type} hit you. Jump on enemies to defeat them.`);
      }
    }
  }

  if (p.y > 780) {
    hurtPlayer(params, "You fell into the void.");
    p.x = p.spawnX;
    p.y = p.spawnY;
    p.vx = 0;
    p.vy = 0;
  }

  for (const crystal of game.crystals) {
    if (crystal.taken) continue;

    if (game.activePowerUps.magnet > 0) {
      const crystalWorldX = crystal.x * TILE + 16;
      const crystalWorldY = crystal.y * TILE + 16;
      const dx = p.x + p.w / 2 - crystalWorldX;
      const dy = p.y + p.h / 2 - crystalWorldY;
      const distance = Math.hypot(dx, dy);

      if (distance > 0 && distance < 180) {
        crystal.x += (dx / distance) * 0.08;
        crystal.y += (dy / distance) * 0.08;
      }
    }

    const crystalRect = {
      x: crystal.x * TILE + 8,
      y: crystal.y * TILE + 8,
      w: 16,
      h: 16,
    };

    if (hit({ x: p.x, y: p.y, w: p.w, h: p.h }, crystalRect)) {
      crystal.taken = true;
      game.crystalCount += 1;
      game.inventory.wood += 3;
      game.inventory.stone += 1;

      addParticles(game, crystalRect.x + 8, crystalRect.y + 8, "#fde047", 18);
      setMessage("Crystal collected. You can craft with it.");
      playSound(soundEnabled, "crystal");
      rerender();
    }
  }

  for (const powerUp of game.powerUps) {
    if (powerUp.taken) continue;

    const powerRect = {
      x: powerUp.x * TILE + 8,
      y: powerUp.y * TILE + 8,
      w: 18,
      h: 18,
    };

    if (hit({ x: p.x, y: p.y, w: p.w, h: p.h }, powerRect)) {
      powerUp.taken = true;

      if (powerUp.type === "speed") {
        game.activePowerUps.speed = 600;
        setMessage("Speed Boost activated!");
        addParticles(game, powerRect.x + 9, powerRect.y + 9, "#38bdf8", 24);
      }

      if (powerUp.type === "shield") {
        game.activePowerUps.shield = 1;
        setMessage("Shield activated! It blocks one hit.");
        addParticles(game, powerRect.x + 9, powerRect.y + 9, "#93c5fd", 24);
      }

      if (powerUp.type === "doubleJump") {
        game.activePowerUps.doubleJump = 900;
        game.doubleJumpAvailable = true;
        setMessage("Double Jump activated!");
        addParticles(game, powerRect.x + 9, powerRect.y + 9, "#a78bfa", 24);
      }

      if (powerUp.type === "magnet") {
        game.activePowerUps.magnet = 900;
        setMessage("Crystal Magnet activated!");
        addParticles(game, powerRect.x + 9, powerRect.y + 9, "#facc15", 24);
      }

      if (powerUp.type === "heart") {
        p.health = Math.min(character.maxHealth, p.health + 1);
        setMessage("Heart restored!");
        addParticles(game, powerRect.x + 9, powerRect.y + 9, "#fb7185", 24);
      }

      playSound(soundEnabled, "crystal");
      rerender();
    }
  }

  const checkpointRect = {
    x: game.checkpoint.x * TILE + 2,
    y: game.checkpoint.y * TILE - 52,
    w: 52,
    h: 56,
  };

  if (!game.checkpoint.active && hit({ x: p.x, y: p.y, w: p.w, h: p.h }, checkpointRect)) {
    game.checkpoint.active = true;
    p.spawnX = game.checkpoint.x * TILE;
    p.spawnY = game.checkpoint.y * TILE - p.h;
    setMessage("Checkpoint activated.");
    playSound(soundEnabled, "crystal");
    rerender();
  }

  const portalRect = {
    x: game.portal.x * TILE + 6,
    y: game.portal.y * TILE - 24,
    w: 40,
    h: 78,
  };

  if (hit({ x: p.x, y: p.y, w: p.w, h: p.h }, portalRect)) {
    game.levelComplete = true;
    setMessage("Level complete! Press Next Level.");
    playSound(soundEnabled, "win");
    rerender();
  }

  game.camera.x += (p.x - 960 * 0.42 - game.camera.x) * 0.09;
  game.camera.y += (p.y - 540 * 0.58 - game.camera.y) * 0.06;
  game.camera.x = Math.max(-140, game.camera.x);
  game.camera.y = clamp(game.camera.y, -130, 220);

  for (const particle of game.particles) {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += 0.15;
    particle.life -= 1;
  }

  game.particles = game.particles.filter((particle) => particle.life > 0);

  if (game.time % 30 === 0) rerender();
}

export function handleMouseDown(params: MouseParams) {
  const { game, screen, mouse, selectedBlock, soundEnabled, playSound, setMessage, rerender, event } = params;

  const p = game.player;

  if (screen !== "playing" || game.levelComplete || game.campaignComplete) return;

  const tx = Math.floor((mouse.x + game.camera.x) / TILE);
  const ty = Math.floor((mouse.y + game.camera.y) / TILE);
  const target = { x: tx * TILE, y: ty * TILE, w: TILE, h: TILE };
  const near = Math.hypot(target.x + 16 - (p.x + 12), target.y + 16 - (p.y + 15)) < 180;

  if (event.shiftKey) {
    const block = blockAt(game, tx, ty);

    if (block && (block.type === "wood" || block.type === "stone") && near) {
      game.blocks = game.blocks.filter((candidate) => !(candidate.x === tx && candidate.y === ty));
      game.inventory[block.type] += 1;
      addParticles(game, tx * TILE + 16, ty * TILE + 16, "#cbd5e1", 14);
      setMessage(`${block.type} mined.`);
      playSound(soundEnabled, "mine");
      rerender();
    }

    return;
  }

  const valid = !hasBlock(game, tx, ty) && !hit(target, { x: p.x, y: p.y, w: p.w, h: p.h }) && near;

  if (valid && game.inventory[selectedBlock] > 0) {
    game.blocks.push({ x: tx, y: ty, type: selectedBlock });
    game.inventory[selectedBlock] -= 1;
    addParticles(game, tx * TILE + 16, ty * TILE + 16, "#cbd5e1", 10);
    setMessage(`${selectedBlock} placed.`);
    playSound(soundEnabled, "build");
    rerender();
  } else if (!near) {
    setMessage("Too far away to build there.");
  } else if (game.inventory[selectedBlock] <= 0) {
    setMessage(`Out of ${selectedBlock}. Craft or mine blocks.`);
  }
}
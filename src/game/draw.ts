import { CHARACTERS, LEVELS } from "./levels";
import { clamp, hit } from "./collision";
import type { BuildBlock, CharacterId, GameState, Screen } from "./types";
import { HEIGHT, TILE, WIDTH } from "./types";

type DrawParams = {
  ctx: CanvasRenderingContext2D;
  game: GameState;
  tick: number;
  screen: Screen;
  selectedBlock: BuildBlock;
  selectedCharacter: CharacterId;
  mouse: { x: number; y: number };
};

function hasBlock(game: GameState, tx: number, ty: number) {
  return game.blocks.some((block) => block.x === tx && block.y === ty);
}

function drawBlock(ctx: CanvasRenderingContext2D, game: GameState, block: GameState["blocks"][number]) {
  const camera = game.camera;
  const x = block.x * TILE - camera.x;
  const y = block.y * TILE - camera.y;

  if (block.type === "grass") {
    ctx.fillStyle = "#3f6212";
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = "#84cc16";
    ctx.fillRect(x, y, TILE, 7);
  } else if (block.type === "wood") {
    ctx.fillStyle = "#92400e";
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = "#b45309";
    ctx.fillRect(x + 4, y, 4, TILE);
    ctx.fillRect(x + 18, y, 3, TILE);
  } else if (block.type === "stone") {
    ctx.fillStyle = "#64748b";
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(x + 3, y + 3, 11, 7);
    ctx.fillRect(x + 18, y + 15, 10, 8);
  } else {
    ctx.fillStyle = "#020617";
    ctx.fillRect(x, y + 20, TILE, 12);
    ctx.fillStyle = "#e2e8f0";

    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 8, y + 30);
      ctx.lineTo(x + i * 8 + 4, y + 9);
      ctx.lineTo(x + i * 8 + 8, y + 30);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.strokeStyle = "rgba(15, 23, 42, 0.4)";
  ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
}

export function drawGame(params: DrawParams) {
  const { ctx, game, tick, screen, selectedBlock, selectedCharacter, mouse } = params;
  const p = game.player;
  const camera = game.camera;

  const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  bg.addColorStop(0, game.levelIndex === 2 ? "#1e1b4b" : "#0f172a");
  bg.addColorStop(0.5, game.levelIndex === 1 ? "#075985" : "#1e3a8a");
  bg.addColorStop(1, "#111827");

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "rgba(255,255,255,0.8)";
  for (let i = 0; i < 90; i++) {
    const sx = (i * 137 - camera.x * 0.18) % WIDTH;
    const sy = 20 + ((i * 71) % 240);
    ctx.globalAlpha = 0.4 + Math.sin(tick / 30 + i) * 0.3;
    ctx.fillRect((sx + WIDTH) % WIDTH, sy, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.arc(760 - camera.x * 0.04, 88, 34, 0, Math.PI * 2);
  ctx.fill();

  for (const crystal of game.crystals) {
    if (crystal.taken) continue;

    const x = crystal.x * TILE + 16 - camera.x;
    const y = crystal.y * TILE + 16 - camera.y + Math.sin(tick / 12 + crystal.x) * 4;

    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(x - 2, y - 6, 4, 12);
  }

  for (const powerUp of game.powerUps) {
    if (powerUp.taken) continue;

    const x = powerUp.x * TILE + 16 - camera.x;
    const y = powerUp.y * TILE + 16 - camera.y + Math.sin(tick / 10 + powerUp.x) * 4;

    const color =
      powerUp.type === "speed"
        ? "#38bdf8"
        : powerUp.type === "shield"
          ? "#93c5fd"
          : powerUp.type === "doubleJump"
            ? "#a78bfa"
            : powerUp.type === "magnet"
              ? "#facc15"
              : "#fb7185";

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tick / 25);
    ctx.fillStyle = color;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }

  const cpX = game.checkpoint.x * TILE + 16 - camera.x;
  const cpY = game.checkpoint.y * TILE - camera.y;

  ctx.fillStyle = "#78350f";
  ctx.fillRect(cpX - 2, cpY - 48, 4, 48);

  ctx.fillStyle = game.checkpoint.active ? "#22c55e" : "#f97316";
  ctx.beginPath();
  ctx.moveTo(cpX + 2, cpY - 48);
  ctx.lineTo(cpX + 32, cpY - 39 + Math.sin(tick / 10) * 3);
  ctx.lineTo(cpX + 2, cpY - 30);
  ctx.closePath();
  ctx.fill();

  const portalX = game.portal.x * TILE + 16 - camera.x;
  const portalY = game.portal.y * TILE + 16 - camera.y;

  ctx.save();
  ctx.translate(portalX, portalY);
  ctx.rotate(tick / 50);
  ctx.strokeStyle = "#e879f9";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 31, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#60a5fa";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 28, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  for (const block of game.blocks) {
    drawBlock(ctx, game, block);
  }

  for (const enemy of game.enemies) {
    if (!enemy.alive) continue;

    const x = enemy.x - camera.x;
    const y = enemy.y - camera.y;

    const color =
      enemy.type === "runner"
        ? "#f97316"
        : enemy.type === "hopper"
          ? "#a855f7"
          : enemy.type === "guard"
            ? "#ef4444"
            : "#22c55e";

    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(x + 2, y + enemy.h - 2, enemy.w - 2, 5);

    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 7, enemy.w - 1, enemy.h - 6);

    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x + 7, y + 10, 4, 4);
    ctx.fillRect(x + enemy.w - 10, y + 10, 4, 4);
  }

  if (!(p.invincible > 0 && Math.floor(p.invincible / 6) % 2 === 0)) {
    const x = Math.round(p.x - camera.x);
    const y = Math.round(p.y - camera.y);

    ctx.save();
    ctx.translate(x + p.w / 2, y + p.h / 2);
    ctx.scale(p.facing, 1);
    ctx.translate(-p.w / 2, -p.h / 2);

    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.fillRect(3, 28, 20, 4);

    ctx.fillStyle = "#334155";
    ctx.fillRect(6, 20, 6, 9);
    ctx.fillRect(15, 20, 6, 9);

    ctx.fillStyle =
      selectedCharacter === "miner"
        ? "#f97316"
        : selectedCharacter === "ranger"
          ? "#22c55e"
          : "#38bdf8";

    ctx.fillRect(5, 10, 17, 13);

    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(2, 12, 5, 10);
    ctx.fillRect(20, 12, 5, 10);

    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(6, 1, 15, 12);

    ctx.fillStyle = "#92400e";
    ctx.fillRect(5, 0, 17, 4);

    ctx.fillStyle = "#111827";
    ctx.fillRect(15, 6, 3, 3);

    ctx.restore();
  }

  for (const particle of game.particles) {
    ctx.globalAlpha = clamp(particle.life / 30, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x - camera.x, particle.y - camera.y, 4, 4);
  }
  ctx.globalAlpha = 1;

  if (screen === "playing" && !game.levelComplete && !game.campaignComplete) {
    const tx = Math.floor((mouse.x + camera.x) / TILE);
    const ty = Math.floor((mouse.y + camera.y) / TILE);
    const target = { x: tx * TILE, y: ty * TILE, w: TILE, h: TILE };
    const near = Math.hypot(target.x + 16 - (p.x + 12), target.y + 16 - (p.y + 15)) < 180;
    const valid =
      !hasBlock(game, tx, ty) &&
      !hit(target, { x: p.x, y: p.y, w: p.w, h: p.h }) &&
      near &&
      game.inventory[selectedBlock] > 0;

    ctx.globalAlpha = 0.58;
    ctx.fillStyle = valid ? selectedBlock === "stone" ? "#94a3b8" : "#b45309" : "#ef4444";
    ctx.fillRect(tx * TILE - camera.x, ty * TILE - camera.y, TILE, TILE);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = "rgba(2, 6, 23, 0.68)";
  ctx.fillRect(18, 18, 500, 122);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 18px monospace";
  ctx.fillText(`LEVEL ${game.levelIndex + 1}: ${LEVELS[game.levelIndex].name}`, 34, 44);

  ctx.font = "13px monospace";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText("A/D move | W/Space jump | Click build | Shift+Click mine", 34, 70);
  ctx.fillText("1 wood | 2 stone | C craft wood | V craft stone | Esc pause", 34, 89);
  ctx.fillText(`Hero: ${CHARACTERS[selectedCharacter].name}`, 34, 108);

  const power =
    game.activePowerUps.speed > 0
      ? "Speed"
      : game.activePowerUps.doubleJump > 0
        ? "Double Jump"
        : game.activePowerUps.magnet > 0
          ? "Magnet"
          : game.activePowerUps.shield > 0
            ? "Shield"
            : "None";

  ctx.fillText(`Power: ${power}`, 34, 127);

  if (screen === "menu" || screen === "paused" || game.levelComplete || game.campaignComplete) {
    ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.textAlign = "center";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 48px monospace";

    const title =
      screen === "menu"
        ? "MOON BUILDER"
        : screen === "paused"
          ? "PAUSED"
          : game.campaignComplete
            ? "CAMPAIGN COMPLETE"
            : "LEVEL COMPLETE";

    ctx.fillText(title, WIDTH / 2, HEIGHT / 2 - 20);

    ctx.font = "18px monospace";
    ctx.fillStyle = "#cbd5e1";

    const subtitle =
      screen === "menu"
        ? "Press Start Game or Load Save"
        : screen === "paused"
          ? "Press Resume or Escape"
          : game.campaignComplete
            ? "Start a new game or load a save"
            : "Press Next Level";

    ctx.fillText(subtitle, WIDTH / 2, HEIGHT / 2 + 20);
    ctx.textAlign = "left";
  }
}
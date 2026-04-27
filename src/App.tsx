import { useEffect, useRef, useState } from "react";
import "./App.css";

import { playSound, startMusic, stopMusic } from "./game/audio";
import { drawGame } from "./game/draw";
import { CHARACTERS, LEVELS } from "./game/levels";
import { makeState } from "./game/state";
import { handleMouseDown, updateGame } from "./game/update";
import type { BuildBlock, CharacterId, Difficulty, GameState, MenuPanel, Screen } from "./game/types";
import { HEIGHT, SAVE_KEY, WIDTH } from "./game/types";

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const mouseRef = useRef({ x: 0, y: 0 });
  const gameRef = useRef<GameState>(makeState(0, "scout"));

  const [screen, setScreen] = useState<Screen>("menu");
  const [menuPanel, setMenuPanel] = useState<MenuPanel>("main");
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>("scout");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [selectedBlock, setSelectedBlock] = useState<BuildBlock>("wood");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [message, setMessage] = useState("Press Start Game to begin.");
  const [, forceRender] = useState(0);

  const game = gameRef.current;
  const level = LEVELS[game.levelIndex];
  const maxCrystals = level.crystals.length;
  const hasSave = Boolean(localStorage.getItem(SAVE_KEY));

  function rerender() {
    forceRender((value) => value + 1);
  }

  function startGame() {
    gameRef.current = makeState(0, selectedCharacter);
    setScreen("playing");
    setMenuPanel("main");
    setMessage(`${CHARACTERS[selectedCharacter].name} entered the moon ruins. Reach the glowing portal.`);
    playSound(soundEnabled, "click");
    rerender();
  }

  function resetLevel() {
    gameRef.current = makeState(gameRef.current.levelIndex, selectedCharacter);
    setMessage("Level restarted.");
    rerender();
  }

  function saveGame() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(gameRef.current));
    setMessage("Game saved in this browser.");
    playSound(soundEnabled, "crystal");
    rerender();
  }

  function loadGame() {
    const raw = localStorage.getItem(SAVE_KEY);

    if (!raw) {
      setMessage("No save found.");
      return;
    }

    try {
      gameRef.current = JSON.parse(raw) as GameState;
      gameRef.current.particles = [];
      setScreen("playing");
      setMenuPanel("main");
      setMessage("Save loaded.");
      playSound(soundEnabled, "crystal");
      rerender();
    } catch {
      setMessage("Save could not be loaded.");
    }
  }

  function deleteSave() {
    localStorage.removeItem(SAVE_KEY);
    setMessage("Save deleted.");
    playSound(soundEnabled, "mine");
    rerender();
  }

  function nextLevel() {
    const current = gameRef.current;
    const next = current.levelIndex + 1;

    if (next >= LEVELS.length) {
      current.campaignComplete = true;
      setMessage(`Campaign complete! Final time: ${Math.floor(current.time / 60)}s.`);
      playSound(soundEnabled, "win");
      rerender();
      return;
    }

    gameRef.current = makeState(next, selectedCharacter, {
      inventory: {
        wood: current.inventory.wood + 8,
        stone: current.inventory.stone + 4,
      },
      crystalCount: current.crystalCount,
      time: current.time,
      player: {
        ...current.player,
        health: CHARACTERS[selectedCharacter].maxHealth,
      },
    });

    setMessage(`Level ${next + 1}: ${LEVELS[next].name}`);
    playSound(soundEnabled, "win");
    rerender();
  }

  function craftWood() {
    const state = gameRef.current;

    if (state.crystalCount < 1) {
      setMessage("Need 1 crystal to craft wood.");
      playSound(soundEnabled, "hurt");
      return;
    }

    const amount = selectedCharacter === "miner" ? 12 : 8;

    state.crystalCount -= 1;
    state.inventory.wood += amount;

    setMessage(`Crafted +${amount} wood.`);
    playSound(soundEnabled, "craft");
    rerender();
  }

  function craftStone() {
    const state = gameRef.current;

    if (state.crystalCount < 2) {
      setMessage("Need 2 crystals to craft stone.");
      playSound(soundEnabled, "hurt");
      return;
    }

    const amount = selectedCharacter === "miner" ? 9 : 6;

    state.crystalCount -= 2;
    state.inventory.stone += amount;

    setMessage(`Crafted +${amount} stone.`);
    playSound(soundEnabled, "craft");
    rerender();
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;

    function keyDown(event: KeyboardEvent) {
      keysRef.current[event.key.toLowerCase()] = true;

      if (event.key === "1") setSelectedBlock("wood");
      if (event.key === "2") setSelectedBlock("stone");
      if (event.key.toLowerCase() === "c") craftWood();
      if (event.key.toLowerCase() === "v") craftStone();

      if (event.key === "Escape") {
        setScreen((current) => {
          if (current === "playing") return "paused";
          if (current === "paused") return "playing";
          return current;
        });
      }

      if ([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
      }
    }

    function keyUp(event: KeyboardEvent) {
      keysRef.current[event.key.toLowerCase()] = false;
    }

    function mouseMove(event: MouseEvent) {
      const rect = canvas!.getBoundingClientRect();
      mouseRef.current.x = (event.clientX - rect.left) * (WIDTH / rect.width);
      mouseRef.current.y = (event.clientY - rect.top) * (HEIGHT / rect.height);
    }

    function mouseDown(event: MouseEvent) {
      handleMouseDown({
        game: gameRef.current,
        screen,
        mouse: mouseRef.current,
        selectedBlock,
        soundEnabled,
        playSound,
        setMessage,
        rerender,
        event,
      });
    }

    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    canvas.addEventListener("mousemove", mouseMove);
    canvas.addEventListener("mousedown", mouseDown);

    let tick = 0;

    function loop() {
      tick += 1;

      updateGame({
        game: gameRef.current,
        keys: keysRef.current,
        screen,
        selectedCharacter,
        difficulty,
        soundEnabled,
        playSound,
        setMessage,
        rerender,
      });

      drawGame({
        ctx: ctx!,
        game: gameRef.current,
        tick,
        screen,
        selectedBlock,
        selectedCharacter,
        mouse: mouseRef.current,
      });

      animationRef.current = requestAnimationFrame(loop);
    }

    loop();

    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
      }

      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      canvas.removeEventListener("mousemove", mouseMove);
      canvas.removeEventListener("mousedown", mouseDown);
    };
  }, [screen, selectedBlock, selectedCharacter, difficulty, soundEnabled]);

  useEffect(() => {
    if (screen === "playing" && soundEnabled && musicEnabled) {
      startMusic(soundEnabled, musicEnabled, () => screen);
    } else {
      stopMusic();
    }

    return stopMusic;
  }, [screen, soundEnabled, musicEnabled]);

  return (
    <main className="game-page">
      <section className="game-shell">
        <div className="canvas-wrap">
          <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} />
        </div>

        <header className="game-hud">
          <div>
            <h1>Moon Builder</h1>
            <p>
              {screen === "playing"
                ? "Explore, build, craft, fight, and survive."
                : "Fullscreen indie platformer prototype."}
            </p>
          </div>

          <div className="stat-grid">
            <span>Level {game.levelIndex + 1}: {level.name}</span>
            <span>Hero: {CHARACTERS[selectedCharacter].name}</span>
            <span>Difficulty: {difficulty}</span>
            <span>Wood: {game.inventory.wood}</span>
            <span>Stone: {game.inventory.stone}</span>
            <span>Crystals: {game.crystalCount}/{maxCrystals}</span>
            <span>
              Health: {"♥".repeat(game.player.health)}
              {"♡".repeat(Math.max(0, CHARACTERS[selectedCharacter].maxHealth - game.player.health))}
            </span>
            <span>Time: {Math.floor(game.time / 60)}s</span>
          </div>
        </header>

        {screen === "playing" && (
          <div className="controls in-game-controls">
            <button className={selectedBlock === "wood" ? "active" : ""} onClick={() => setSelectedBlock("wood")}>
              1 Wood
            </button>

            <button className={selectedBlock === "stone" ? "active" : ""} onClick={() => setSelectedBlock("stone")}>
              2 Stone
            </button>

            <button onClick={craftWood}>Craft Wood</button>
            <button onClick={craftStone}>Craft Stone</button>
            <button onClick={saveGame}>Save</button>
            <button onClick={() => setScreen("paused")}>Pause</button>

            {(game.levelComplete || game.campaignComplete) && (
              <button onClick={nextLevel}>Next Level</button>
            )}

            <span className="mini-status">
              Checkpoint: {game.checkpoint.active ? "active" : "not reached"} | Save: {hasSave ? "found" : "none"}
            </span>
          </div>
        )}

        {screen === "menu" && (
          <div className="game-menu">
            {menuPanel === "main" && (
              <div className="menu-card">
                <h2>Moon Builder</h2>
                <p className="menu-subtitle">
                  Build platforms, collect crystals, defeat enemies, craft blocks, and escape through the moon portal.
                </p>

                <div className="menu-actions">
                  <button onClick={startGame}>Start Game</button>
                  <button onClick={loadGame}>Load Save</button>
                  <button onClick={() => setMenuPanel("characters")}>Character Select</button>
                  <button onClick={() => setMenuPanel("settings")}>Settings</button>
                </div>

                <div className="menu-footer">
                  Selected hero: <strong>{CHARACTERS[selectedCharacter].name}</strong>
                </div>
              </div>
            )}

            {menuPanel === "characters" && (
              <div className="menu-card wide">
                <h2>Choose Your Hero</h2>

                <div className="character-grid">
                  {(Object.keys(CHARACTERS) as CharacterId[]).map((id) => (
                    <button
                      key={id}
                      className={`character-card ${selectedCharacter === id ? "selected" : ""}`}
                      onClick={() => setSelectedCharacter(id)}
                    >
                      <div className={`character-preview ${id}`}>
                        <div className="pixel-head" />
                        <div className="pixel-body" />
                        <div className="pixel-legs" />
                      </div>

                      <h3>{CHARACTERS[id].name}</h3>
                      <p>{CHARACTERS[id].description}</p>
                      <small>
                        HP {CHARACTERS[id].maxHealth} · Speed {CHARACTERS[id].speed} · Jump {CHARACTERS[id].jump}
                      </small>
                    </button>
                  ))}
                </div>

                <div className="menu-actions">
                  <button onClick={() => setMenuPanel("main")}>Back</button>
                  <button onClick={startGame}>Start With {CHARACTERS[selectedCharacter].name}</button>
                </div>
              </div>
            )}

            {menuPanel === "settings" && (
              <div className="menu-card">
                <h2>Settings</h2>

                <div className="settings-list">
                  <label>
                    Sound Effects
                    <button onClick={() => setSoundEnabled((value) => !value)}>
                      {soundEnabled ? "On" : "Off"}
                    </button>
                  </label>

                  <label>
                    Music
                    <button onClick={() => setMusicEnabled((value) => !value)}>
                      {musicEnabled ? "On" : "Off"}
                    </button>
                  </label>

                  <label>
                    Difficulty
                    <select value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}>
                      <option value="easy">Easy</option>
                      <option value="normal">Normal</option>
                      <option value="hard">Hard</option>
                    </select>
                  </label>
                </div>

                <div className="menu-actions">
                  <button onClick={deleteSave}>Delete Save</button>
                  <button onClick={() => setMenuPanel("main")}>Back</button>
                </div>
              </div>
            )}
          </div>
        )}

        {screen === "paused" && (
          <div className="game-menu">
            <div className="menu-card">
              <h2>Paused</h2>
              <p className="menu-subtitle">Take a breath. Your run is still safe.</p>

              <div className="menu-actions">
                <button onClick={() => setScreen("playing")}>Resume</button>
                <button onClick={saveGame}>Save Game</button>
                <button onClick={resetLevel}>Restart Level</button>
                <button
                  onClick={() => {
                    setScreen("menu");
                    setMenuPanel("main");
                  }}
                >
                  Main Menu
                </button>
              </div>
            </div>
          </div>
        )}

        {screen === "playing" && (
          <>
            <div className="help-grid">
              <div><strong>Move</strong><br />A/D or arrows. W, Up, or Space jumps.</div>
              <div><strong>Build & Mine</strong><br />Click to build. Shift-click to mine. 1/2 switches blocks.</div>
              <div><strong>Crafting</strong><br />C crafts wood. V crafts stone.</div>
              <div><strong>Enemies</strong><br />Jump on enemies to defeat them.</div>
            </div>

            <p className="message">{message}</p>
          </>
        )}
      </section>
    </main>
  );
}
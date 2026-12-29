(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const startScreen = document.getElementById("startScreen");
  const pauseScreen = document.getElementById("pauseScreen");
  const victoryScreen = document.getElementById("victoryScreen");
  const finalVictoryScreen = document.getElementById("finalVictoryScreen");
  const gameOverScreen = document.getElementById("gameOverScreen");
  const startBtn = document.getElementById("startBtn");
  const selectLevel1Btn = document.getElementById("selectLevel1Btn");
  const selectLevel2Btn = document.getElementById("selectLevel2Btn");
  const skipLevel1Btn = document.getElementById("skipLevel1Btn");
  const unlockLevel2Btn = document.getElementById("unlockLevel2Btn");
  const resumeBtn = document.getElementById("resumeBtn");
  const nextLevelBtn = document.getElementById("nextLevelBtn");
  const victoryRestartBtn = document.getElementById("victoryRestartBtn");
  const playAgainFinalBtn = document.getElementById("playAgainFinalBtn");
  const mainMenuBtn = document.getElementById("mainMenuBtn");
  const restartBtn = document.getElementById("restartBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const ventBtn = document.getElementById("ventBtn");
  const soundToggle = document.getElementById("soundToggle");

  const scoreDisplay = document.getElementById("scoreDisplay");
  const thermalDisplay = document.getElementById("thermalDisplay");
  const progressDisplay = document.getElementById("progressDisplay");
  const multiDisplay = document.getElementById("multiDisplay");
  const timerBox = document.getElementById("timerBox");
  const timerDisplay = document.getElementById("timerDisplay");
  const livesDisplay = document.getElementById("livesDisplay");
  const heatFill = document.getElementById("heatFill");
  const heatText = document.getElementById("heatText");
  const victoryTimeEl = document.getElementById("victoryTime");
  const victoryEnergyEl = document.getElementById("victoryEnergy");
  const finalTotalScoreEl = document.getElementById("finalTotalScore");
  const finalL2TimeEl = document.getElementById("finalL2Time");
  const l1SummaryEl = document.getElementById("l1Summary");
  const l2SummaryEl = document.getElementById("l2Summary");
  const finalScoreEl = document.getElementById("finalScore");
  const bestScoreEl = document.getElementById("bestScore");
  const levelBadge = document.querySelector(".level-badge");

  const W = canvas.width;
  const H = canvas.height;
  const STORAGE_KEY = "horology_thermopile_best";

  // Simple Web Audio synthesizer for steampunk sound effects
  let audioCtx = null;
  let soundEnabled = true;

  function playTone(freq, type, duration, gainVal = 0.08) {
    if (!soundEnabled) return;
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audioCtx = new AudioContext();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  function playSteamHiss() {
    if (!soundEnabled) return;
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audioCtx = new AudioContext();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    const bufferSize = audioCtx.sampleRate * 0.25;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 1200;
    const gain = audioCtx.createGain();
    gain.gain.value = 0.12;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    noise.start();
  }

  soundToggle.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundToggle.textContent = soundEnabled ? "🔊" : "🔇";
  });

  // Background decorative gears (interlocking pocketwatch train)
  const bgGears = [
    { x: 150, y: 150, r: 86, teeth: 16, speed: 0.22, angle: 0, spokes: 5 },
    { x: 268, y: 215, r: 54, teeth: 10, speed: -0.35, angle: 0.3, spokes: 4 },
    { x: 750, y: 145, r: 94, teeth: 18, speed: -0.18, angle: 0.1, spokes: 6 },
    { x: 632, y: 222, r: 50, teeth: 10, speed: 0.34, angle: 0.5, spokes: 4 },
    { x: 450, y: 280, r: 132, teeth: 24, speed: 0.1, angle: 0, spokes: 6 },
    { x: 450, y: 280, r: 64, teeth: 12, speed: -0.24, angle: 0.2, spokes: 5 }
  ];

  // Game state
  let state = "start"; // "start" | "playing" | "paused" | "victory" | "gameover"
  let currentLevel = 1;
  let level1Result = { time: 0, energy: 0, score: 0 };
  let score = 0;
  let thermalEnergy = 0;
  let thermopileMode = "hot"; // "hot" | "cold"
  let multiplier = 1;
  let lives = 3;
  let heat = 0;
  let ventCooldown = 0;
  let shakeTime = 0;
  let spawnTimer = 0;
  let elapsed = 0;
  let emergencyTimer = 90;
  let lastTime = 0;

  const player = {
    x: W / 2,
    y: H - 42,
    w: 36,
    h: 48,
    maxSpeed: 360,
    accel: 2400,
    friction: 2000,
    vx: 0,
    vy: 0,
    jumpForce: 560,
    gravity: 1400,
    onGround: true,
    coyoteTimer: 0,
    facing: 1,
    animTime: 0,
    animState: "idle"
  };

  // Level-specific layouts
  const level1Platforms = [
    { x: 48, y: 250, w: 145, h: 16 },
    { x: 707, y: 250, w: 145, h: 16 },
    { x: 120, y: 410, w: 175, h: 14 },
    { x: 605, y: 410, w: 175, h: 14 },
    { x: 240, y: 330, w: 120, h: 14 },
    { x: 540, y: 330, w: 120, h: 14 }
  ];

  const level2Platforms = [
    { x: 40, y: 430, w: 120, h: 14 },
    { x: 205, y: 355, w: 110, h: 14 },
    { x: 80, y: 265, w: 125, h: 14 },
    { x: 375, y: 240, w: 150, h: 14 },
    { x: 695, y: 265, w: 125, h: 14 },
    { x: 585, y: 355, w: 110, h: 14 },
    { x: 740, y: 430, w: 120, h: 14 }
  ];

  let platforms = level1Platforms;

  // Sequential multi-node thermopile system
  const heatNodes = [
    { x: 120, y: 210, r: 18, color: "#ff8c2b", label: "NODE 1 (HOT)", energy: 0, maxEnergy: 50, type: "hot" },
    { x: 780, y: 210, r: 18, color: "#4fd8eb", label: "NODE 2 (COLD)", energy: 0, maxEnergy: 50, type: "cold" },
    { x: 450, y: 195, r: 18, color: "#ffd166", label: "NODE 3 (CORE)", energy: 0, maxEnergy: 50, type: "core" }
  ];
  let activeNodeIndex = 0;
  let gravityDir = 0; // 0: Down, 1: Left, 2: Up, 3: Right (90° clockwise steps)
  let gravityWarningTimer = 0;
  let pendingGravityShift = false;
  let visualGravityAngle = 0;
  const GRAVITY_VECTORS = [
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
    { x: 1, y: 0 }
  ];

  const coolingEmbers = [
    { x: 208, y: 390, r: 15, activated: false },
    { x: 692, y: 390, r: 15, activated: false }
  ];

  const auxDoor = {
    x: W / 2,
    y: H - 18 - 76,
    w: 64,
    h: 76,
    cost: 80,
    unlocked: false,
    openProgress: 0
  };

  let checkpoint = { x: 84, y: H - 42 };
  const level2Checkpoints = [
    { x: 84, y: H - 42, activated: true },
    { x: 142, y: 265 - 24, activated: false },
    { x: 757, y: 265 - 24, activated: false }
  ];

  const level1HazardGears = [
    { x: 320, y: 310, r: 26, teeth: 10, speed: 2.2, angle: 0 },
    { x: 580, y: 310, r: 26, teeth: 10, speed: -2.2, angle: 0.5 }
  ];

  const level2HazardGears = [
    { x: 260, y: 280, r: 26, teeth: 10, speed: 2.9, angle: 0 },
    { x: 450, y: 175, r: 28, teeth: 12, speed: -3.2, angle: 0.3 },
    { x: 640, y: 280, r: 26, teeth: 10, speed: -2.9, angle: 0.6 }
  ];

  let hazardGears = level1HazardGears;

  const mechanicalObstacles = [
    { x: 350, y: H - 18 - 34, w: 32, h: 34 },
    { x: 518, y: H - 18 - 34, w: 32, h: 34 }
  ];

  // Level 2 moving mainspring coils
  const mainspringCoils = [
    { baseX: 290, baseY: 430, x: 290, y: 430, r: 18, rangeX: 110, speed: 2.1, phase: 0 },
    { baseX: 610, baseY: 220, x: 610, y: 220, r: 18, rangeX: 120, speed: 2.4, phase: Math.PI }
  ];

  // Moving mechanical platforms (respond to current gravity direction)
  const movingPlatforms = [
    { baseX: 450, baseY: 455, x: 450, y: 455, w: 120, h: 14, range: 95, speed: 1.5, phase: 0, dx: 0, dy: 0 },
    { baseX: 450, baseY: 165, x: 450, y: 165, w: 110, h: 14, range: 85, speed: 1.8, phase: Math.PI, dx: 0, dy: 0 }
  ];

  // Rotating gear bridges
  const gearBridges = [
    { x: 220, y: 180, w: 96, h: 14, r: 22, angle: 0, speed: 1.6 },
    { x: 680, y: 180, w: 96, h: 14, r: 22, angle: 0, speed: -1.6 }
  ];

  const keys = { left: false, right: false, up: false };
  let items = [];
  let particles = [];
  let popups = [];
  let energyRings = [];

  function resetGame() {
    score = 0;
    thermalEnergy = 0;
    thermopileMode = "hot";
    multiplier = 1;
    lives = 3;
    heat = 0;
    ventCooldown = 0;
    shakeTime = 0;
    spawnTimer = 0.4;
    elapsed = 0;
    emergencyTimer = 90;
    if (timerBox) timerBox.style.display = currentLevel === 2 ? "flex" : "none";
    player.x = W / 2;
    player.y = H - 42;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.animState = "idle";
    items = [];
    particles = [];
    popups = [];
    energyRings = [];
    coolingEmbers.forEach((ce) => { ce.activated = false; });
    auxDoor.unlocked = false;
    auxDoor.openProgress = 0;
    activeNodeIndex = 0;
    gravityDir = 0;
    gravityWarningTimer = 0;
    pendingGravityShift = false;
    visualGravityAngle = 0;
    checkpoint = { x: 84, y: H - 42 };
    level2Checkpoints.forEach((cp, i) => { cp.activated = i === 0; });
    heatNodes.forEach((n) => { n.energy = 0; });
    updateHUD();
  }

  function startGame(level = 1) {
    currentLevel = level;
    platforms = level === 2 ? level2Platforms : level1Platforms;
    hazardGears = level === 2 ? level2HazardGears : level1HazardGears;
    auxDoor.cost = level === 2 ? 120 : 80;
    resetGame();
    if (levelBadge) levelBadge.textContent = `LEVEL ${level}`;
    state = "playing";
    startScreen.classList.remove("active");
    pauseScreen.classList.remove("active");
    victoryScreen.classList.remove("active");
    finalVictoryScreen.classList.remove("active");
    gameOverScreen.classList.remove("active");
    pauseBtn.textContent = "⏸";
    playTone(440, "triangle", 0.15, 0.08);
  }

  function showVictory() {
    state = "victory";
    if (currentLevel === 1) {
      level1Result = { time: elapsed, energy: thermalEnergy, score };
      victoryTimeEl.textContent = `${elapsed.toFixed(1)}s`;
      victoryEnergyEl.textContent = `${thermalEnergy} J`;
      victoryScreen.classList.add("active");
    } else {
      const totalScore = level1Result.score + score;
      finalTotalScoreEl.textContent = totalScore;
      finalL2TimeEl.textContent = `${elapsed.toFixed(1)}s`;
      l1SummaryEl.textContent = `Level 1: ${level1Result.time.toFixed(1)}s | ${level1Result.energy} J | ${level1Result.score} V`;
      l2SummaryEl.textContent = `Level 2: ${elapsed.toFixed(1)}s | ${thermalEnergy} J | ${score} V`;
      finalVictoryScreen.classList.add("active");
    }
    playTone(660, "triangle", 0.15, 0.08);
    setTimeout(() => playTone(880, "sine", 0.25, 0.08), 100);
  }

  function goToMainMenu() {
    state = "start";
    finalVictoryScreen.classList.remove("active");
    victoryScreen.classList.remove("active");
    gameOverScreen.classList.remove("active");
    pauseScreen.classList.remove("active");
    startScreen.classList.add("active");
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      pauseScreen.classList.add("active");
      pauseBtn.textContent = "▶";
    } else if (state === "paused") {
      state = "playing";
      pauseScreen.classList.remove("active");
      pauseBtn.textContent = "⏸";
    }
  }

  function endGame() {
    state = "gameover";
    const prevBest = Number(localStorage.getItem(STORAGE_KEY) || 0);
    const best = Math.max(prevBest, score);
    localStorage.setItem(STORAGE_KEY, String(best));
    finalScoreEl.textContent = score;
    bestScoreEl.textContent = best;
    gameOverScreen.classList.add("active");
    playTone(130, "sawtooth", 0.4, 0.1);
  }

  function updateHUD() {
    scoreDisplay.textContent = String(score).padStart(4, "0");
    thermalDisplay.textContent = `${thermalEnergy} J`;
    const pct = auxDoor.unlocked
      ? 100
      : Math.min(95, Math.round((thermalEnergy / auxDoor.cost) * 95));
    progressDisplay.textContent = `${pct}%`;
    multiDisplay.textContent = `x${multiplier}`;
    livesDisplay.textContent = "⚙".repeat(Math.max(0, lives)) || "—";
    const clampedHeat = Math.max(0, Math.min(100, Math.round(heat)));
    heatFill.style.width = `${clampedHeat}%`;
    heatText.textContent = `${clampedHeat}%`;
  }

  function spawnParticles(x, y, color, count = 10, speed = 140) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        r: 2 + Math.random() * 3.5,
        color
      });
    }
  }

  function rotateGravity() {
    if (pendingGravityShift) return;
    pendingGravityShift = true;
    gravityWarningTimer = 0.45;
    playTone(380, "sine", 0.08, 0.05);
  }

  function addPopup(x, y, text, color) {
    popups.push({ x, y, text, color, life: 0.85 });
  }

  function triggerEnergyCollectEffect(x, y, color) {
    energyRings.push({ x, y, r: 10, maxR: 54, life: 0.4, maxLife: 0.4, color });
    energyRings.push({ x: player.x, y: player.y, r: 14, maxR: 46, life: 0.35, maxLife: 0.35, color });
    thermalDisplay.classList.remove("pulse");
    void thermalDisplay.offsetWidth;
    thermalDisplay.classList.add("pulse");
  }

  function ventSteam() {
    if (state !== "playing" || ventCooldown > 0 || heat < 8) return;
    ventCooldown = 1.6;
    heat = Math.max(0, heat - 42);
    shakeTime = 0.22;
    playSteamHiss();
    rotateGravity();

    // Steam burst particles
    for (let i = 0; i < 28; i++) {
      particles.push({
        x: player.x + (Math.random() - 0.5) * player.w,
        y: player.y - 8,
        vx: (Math.random() - 0.5) * 220,
        vy: -120 - Math.random() * 200,
        life: 0.6 + Math.random() * 0.4,
        maxLife: 1.0,
        r: 6 + Math.random() * 8,
        color: "rgba(220, 235, 240, 0.75)"
      });
    }

    // Clear nearby hazards
    items = items.filter((it) => {
      if (it.type === "hazard" && Math.hypot(it.x - player.x, it.y - player.y) < 190) {
        spawnParticles(it.x, it.y, "#e04638", 8);
        addPopup(it.x, it.y, "VENTED!", "#4fd8eb");
        return false;
      }
      return true;
    });

    updateHUD();
  }

  function spawnItem() {
    const roll = Math.random();
    let type = "ember";
    if (roll > 0.82) type = "hazard";
    else if (roll > 0.66) type = "coolant";
    else if (roll > 0.44) type = "cog";

    const speedBoost = Math.min(180, elapsed * 3.2);
    items.push({
      x: 40 + Math.random() * (W - 80),
      y: -24,
      r: type === "cog" ? 16 : 14,
      vy: 150 + Math.random() * 90 + speedBoost,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 4,
      type
    });
  }

  // Input handlers
  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
      if (state === "playing") e.preventDefault();
      keys.up = true;
    }
    if (e.key === " ") {
      if (state === "playing") {
        e.preventDefault();
        ventSteam();
      }
    }
    if (e.key === "p" || e.key === "P" || e.key === "Escape") {
      if (state === "playing" || state === "paused") togglePause();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") keys.up = false;
  });

  function movePointer(clientX) {
    if (state !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    player.x = Math.max(player.w / 2 + 10, Math.min(W - player.w / 2 - 10, (clientX - rect.left) * scaleX));
  }

  canvas.addEventListener("mousemove", (e) => movePointer(e.clientX));
  canvas.addEventListener("touchmove", (e) => {
    if (e.touches[0]) movePointer(e.touches[0].clientX);
  }, { passive: true });

  startBtn.addEventListener("click", () => startGame(1));
  if (selectLevel1Btn) selectLevel1Btn.addEventListener("click", () => startGame(1));
  if (selectLevel2Btn) selectLevel2Btn.addEventListener("click", () => startGame(2));
  if (skipLevel1Btn) skipLevel1Btn.addEventListener("click", () => startGame(2));
  if (unlockLevel2Btn) {
    unlockLevel2Btn.addEventListener("click", () => {
      localStorage.setItem("horology_thermopile_l2_unlocked", "true");
      unlockLevel2Btn.textContent = "LEVEL 2 UNLOCKED ✓";
      playTone(660, "triangle", 0.12, 0.08);
    });
  }
  resumeBtn.addEventListener("click", togglePause);
  pauseBtn.addEventListener("click", togglePause);
  nextLevelBtn.addEventListener("click", () => startGame(2));
  victoryRestartBtn.addEventListener("click", () => startGame(1));
  playAgainFinalBtn.addEventListener("click", () => startGame(1));
  mainMenuBtn.addEventListener("click", goToMainMenu);
  restartBtn.addEventListener("click", () => startGame(1));
  ventBtn.addEventListener("click", ventSteam);

  function update(dt) {
    bgGears.forEach((g) => {
      g.angle += g.speed * dt;
    });
    hazardGears.forEach((hg) => {
      hg.angle += hg.speed * dt;
    });
    gearBridges.forEach((gb) => {
      gb.angle += gb.speed * dt;
    });
    movingPlatforms.forEach((mp) => {
      const prevX = mp.x;
      const prevY = mp.y;
      const offset = Math.sin(elapsed * mp.speed + mp.phase) * mp.range;
      // Respond to current gravity: horizontal when Down/Up, vertical when Left/Right
      if (gravityDir === 0 || gravityDir === 2) {
        mp.x = mp.baseX - mp.w / 2 + offset;
        mp.y = mp.baseY;
      } else {
        mp.x = mp.baseX - mp.w / 2;
        mp.y = mp.baseY + offset * 0.65;
      }
      mp.dx = mp.x - prevX;
      mp.dy = mp.y - prevY;
    });

    if (state !== "playing") return;

    elapsed += dt;
    if (currentLevel === 2) {
      emergencyTimer -= dt;
      if (timerDisplay) timerDisplay.textContent = `${Math.max(0, emergencyTimer).toFixed(1)}s`;
      if (emergencyTimer <= 0) {
        endGame();
        return;
      }
    }
    if (ventCooldown > 0) ventCooldown = Math.max(0, ventCooldown - dt);
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    // Handle gravity warning countdown & smooth visual rotation
    if (pendingGravityShift) {
      gravityWarningTimer -= dt;
      if (gravityWarningTimer <= 0) {
        pendingGravityShift = false;
        gravityDir = (gravityDir + 1) % 4;
        shakeTime = Math.max(shakeTime, 0.14);
        addPopup(player.x, player.y - 26, "GRAVITY 90° ↻", "#ffd166");
        playTone(240, "triangle", 0.12, 0.07);
      }
    }
    const targetAngle = gravityDir * (Math.PI / 2);
    visualGravityAngle += (targetAngle - visualGravityAngle) * Math.min(1, dt * 9);

    // Passive cooling
    heat = Math.max(0, heat - 3.5 * dt);

    // Explorer movement with 90° clockwise gravity rotation
    const g = GRAVITY_VECTORS[gravityDir];
    const rightVec = { x: g.y, y: -g.x }; // perpendicular to gravity

    let dir = 0;
    if (keys.left) dir -= 1;
    if (keys.right) dir += 1;

    if (dir !== 0) player.facing = dir;

    if (keys.up && player.coyoteTimer > 0) {
      player.vx = -g.x * player.jumpForce + dir * player.maxSpeed * 0.5;
      player.vy = -g.y * player.jumpForce + dir * player.maxSpeed * 0.5;
      player.onGround = false;
      player.coyoteTimer = 0;
      spawnParticles(player.x, player.y, "rgba(220, 235, 240, 0.7)", 6, 80);
      playTone(320, "triangle", 0.08, 0.06);
      rotateGravity();
    }

    // Apply perpendicular movement & gravity
    const perpSpeed = player.vx * rightVec.x + player.vy * rightVec.y;
    let newPerp = perpSpeed;
    if (dir !== 0) {
      newPerp += dir * player.accel * dt;
      newPerp = Math.max(-player.maxSpeed, Math.min(player.maxSpeed, newPerp));
    } else {
      const decel = player.friction * dt;
      if (Math.abs(newPerp) <= decel) newPerp = 0;
      else newPerp -= Math.sign(newPerp) * decel;
    }

    const gravSpeed = Math.min(900, (player.vx * g.x + player.vy * g.y) + player.gravity * dt);
    player.vx = rightVec.x * newPerp + g.x * gravSpeed;
    player.vy = rightVec.y * newPerp + g.y * gravSpeed;

    if (player.onGround) player.coyoteTimer = 0.09;
    else player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);

    const prevBottom = player.y + player.h / 2;
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Boundary & ground detection for all 4 gravity orientations
    player.onGround = false;
    const padX = player.w / 2 + 16;
    const padTop = 12 + player.h / 2;
    const floorY = H - 18 - player.h / 2;

    if (player.x <= padX) {
      player.x = padX;
      if (player.vx < 0) player.vx = 0;
      if (gravityDir === 1) player.onGround = true;
    } else if (player.x >= W - padX) {
      player.x = W - padX;
      if (player.vx > 0) player.vx = 0;
      if (gravityDir === 3) player.onGround = true;
    }

    if (player.y <= padTop) {
      player.y = padTop;
      if (player.vy < 0) player.vy = 0;
      if (gravityDir === 2) player.onGround = true;
    } else if (player.y >= floorY) {
      player.y = floorY;
      if (player.vy > 0) player.vy = 0;
      if (gravityDir === 0) player.onGround = true;
    }

    // Platform landing for all platforms (static, moving, and gear bridges) across gravity directions
    const allPlatforms = [
      ...platforms,
      ...movingPlatforms,
      ...gearBridges.map((gb) => ({ x: gb.x - gb.w / 2, y: gb.y - gb.h / 2, w: gb.w, h: gb.h, dx: 0, dy: 0 }))
    ];
    const newBottom = player.y + player.h / 2;
    const newTop = player.y - player.h / 2;
    for (const plat of allPlatforms) {
      const inX = player.x + player.w * 0.3 > plat.x && player.x - player.w * 0.3 < plat.x + plat.w;
      const inY = player.y + player.h * 0.3 > plat.y && player.y - player.h * 0.3 < plat.y + plat.h;
      if (gravityDir === 0 && player.vy >= 0 && inX && prevBottom <= plat.y + 6 && newBottom >= plat.y) {
        player.y = plat.y - player.h / 2;
        player.vy = 0;
        player.onGround = true;
        if (plat.dx) player.x += plat.dx;
        break;
      } else if (gravityDir === 2 && player.vy <= 0 && inX && newTop <= plat.y + plat.h && newTop >= plat.y) {
        player.y = plat.y + plat.h + player.h / 2;
        player.vy = 0;
        player.onGround = true;
        if (plat.dx) player.x += plat.dx;
        break;
      } else if (gravityDir === 1 && player.vx <= 0 && inY && player.x - player.w / 2 <= plat.x + plat.w && player.x - player.w / 2 >= plat.x) {
        player.x = plat.x + plat.w + player.w / 2;
        player.vx = 0;
        player.onGround = true;
        if (plat.dy) player.y += plat.dy;
        break;
      } else if (gravityDir === 3 && player.vx >= 0 && inY && player.x + player.w / 2 >= plat.x && player.x + player.w / 2 <= plat.x + plat.w) {
        player.x = plat.x - player.w / 2;
        player.vx = 0;
        player.onGround = true;
        if (plat.dy) player.y += plat.dy;
        break;
      }
    }

    // Stationary mechanical obstacle collisions
    for (const obs of mechanicalObstacles) {
      const overlapX = Math.min(player.x + player.w / 2, obs.x + obs.w) - Math.max(player.x - player.w / 2, obs.x);
      const overlapY = Math.min(player.y + player.h / 2, obs.y + obs.h) - Math.max(player.y - player.h / 2, obs.y);
      if (overlapX > 0 && overlapY > 0) {
        if (overlapX < overlapY) {
          if (player.x < obs.x + obs.w / 2) player.x -= overlapX;
          else player.x += overlapX;
          player.vx = 0;
        } else {
          if (player.y < obs.y + obs.h / 2) {
            player.y -= overlapY;
            player.vy = 0;
            player.onGround = true;
          } else {
            player.y += overlapY;
            player.vy = 0;
          }
        }
      }
    }

    // Level 2 multiple checkpoints: activate & save progress
    if (currentLevel === 2) {
      for (const cp of level2Checkpoints) {
        if (!cp.activated && Math.hypot(player.x - cp.x, player.y - cp.y) < 32) {
          cp.activated = true;
          checkpoint = { x: cp.x, y: cp.y };
          spawnParticles(cp.x, cp.y, "#4fd8eb", 14, 130);
          addPopup(cp.x, cp.y - 24, "CHECKPOINT SAVED!", "#4fd8eb");
          playTone(720, "sine", 0.12, 0.07);
        }
      }
    }

    // Rotating hazard gear collisions -> reset to safe checkpoint
    for (const hg of hazardGears) {
      if (Math.hypot(player.x - hg.x, player.y - hg.y) < hg.r + 16) {
        spawnParticles(player.x, player.y, "#e04638", 16, 160);
        player.x = checkpoint.x;
        player.y = checkpoint.y;
        player.vx = 0;
        player.vy = 0;
        shakeTime = 0.25;
        addPopup(checkpoint.x + 20, checkpoint.y - 28, "CHECKPOINT RESET!", "#e04638");
        playTone(170, "sawtooth", 0.2, 0.09);
        break;
      }
    }

    // Level 2 moving mainspring coils
    if (currentLevel === 2) {
      for (const coil of mainspringCoils) {
        coil.x = coil.baseX + Math.sin(elapsed * coil.speed + coil.phase) * coil.rangeX;
        if (Math.hypot(player.x - coil.x, player.y - coil.y) < coil.r + 14) {
          spawnParticles(player.x, player.y, "#ff8c2b", 16, 160);
          player.x = checkpoint.x;
          player.y = checkpoint.y;
          player.vx = 0;
          player.vy = 0;
          shakeTime = 0.25;
          addPopup(checkpoint.x + 20, checkpoint.y - 28, "COIL HIT!", "#ff8c2b");
          playTone(160, "sawtooth", 0.2, 0.09);
          break;
        }
      }
    }

    // Animation state
    player.animTime += dt;
    if (!player.onGround) player.animState = "jump";
    else if (Math.abs(player.vx) > 10) player.animState = "walk";
    else player.animState = "idle";

    // Sequential Multi-Node Thermopile collection
    const targetNode = heatNodes[activeNodeIndex];
    if (Math.hypot(player.x - targetNode.x, player.y - targetNode.y) < targetNode.r + 24) {
      const gained = 35 * multiplier;
      targetNode.energy = Math.min(targetNode.maxEnergy, targetNode.energy + 25);
      thermalEnergy += gained;
      score += gained;

      if (targetNode.type === "hot") heat = Math.min(100, heat + 10);
      else if (targetNode.type === "cold") heat = Math.max(0, heat - 18);

      triggerEnergyCollectEffect(targetNode.x, targetNode.y, targetNode.color);
      spawnParticles(targetNode.x, targetNode.y, targetNode.color, 16, 160);
      addPopup(targetNode.x, targetNode.y - 24, `+${gained} J (STEP ${activeNodeIndex + 1})`, targetNode.color);
      playTone(540 + activeNodeIndex * 110, "triangle", 0.14, 0.08);

      activeNodeIndex = (activeNodeIndex + 1) % heatNodes.length;
      rotateGravity();
      updateHUD();
    }

    // Unlock & animate Advanced Auxiliary Door only after multi-step node puzzle is complete
    const allNodesCharged = heatNodes.every((n) => n.energy >= n.maxEnergy);
    if (!auxDoor.unlocked && allNodesCharged && thermalEnergy >= auxDoor.cost) {
      const doorCenterY = auxDoor.y + auxDoor.h / 2;
      if (Math.hypot(player.x - auxDoor.x, player.y - doorCenterY) < 52) {
        auxDoor.unlocked = true;
        thermalEnergy -= auxDoor.cost;
        score += 250 * multiplier;
        triggerEnergyCollectEffect(auxDoor.x, doorCenterY, "#e7c275");
        spawnParticles(auxDoor.x, doorCenterY, "#e7c275", 22, 180);
        addPopup(auxDoor.x, auxDoor.y - 16, "AUX DOOR OPENED!", "#e7c275");
        // Impressive mechanical clank + rising harmonic chord + steam hiss
        shakeTime = 0.4;
        playSteamHiss();
        playTone(130, "square", 0.18, 0.11);
        setTimeout(() => playTone(220, "sawtooth", 0.35, 0.08), 80);
        setTimeout(() => playTone(440, "triangle", 0.3, 0.08), 180);
        setTimeout(() => playTone(660, "sine", 0.35, 0.07), 280);
        updateHUD();
      }
    }
    if (auxDoor.unlocked && auxDoor.openProgress < 1) {
      auxDoor.openProgress = Math.min(1, auxDoor.openProgress + dt * 0.9);
    }

    // Enter open Auxiliary Door to complete Level 1
    if (auxDoor.unlocked && auxDoor.openProgress >= 0.8) {
      const doorCenterY = auxDoor.y + auxDoor.h / 2;
      if (Math.hypot(player.x - auxDoor.x, player.y - doorCenterY) < 34) {
        score += 500;
        addPopup(auxDoor.x, auxDoor.y - 30, "LEVEL 1 COMPLETE! +500V", "#4fd8eb");
        updateHUD();
        showVictory();
        return;
      }
    }
    const TRANSFER_COST = 30;
    coolingEmbers.forEach((ce) => {
      if (!ce.activated && thermalEnergy >= TRANSFER_COST) {
        if (Math.hypot(player.x - ce.x, player.y - ce.y) < ce.r + 26) {
          ce.activated = true;
          thermalEnergy -= TRANSFER_COST;
          score += 100 * multiplier;
          triggerEnergyCollectEffect(ce.x, ce.y, "#ff8c2b");
          spawnParticles(ce.x, ce.y, "#ff8c2b", 18, 170);
          addPopup(ce.x, ce.y - 22, "EMBER ACTIVATED!", "#ffd166");
          playTone(620, "triangle", 0.16, 0.09);
          setTimeout(() => playTone(880, "sine", 0.14, 0.06), 45);
          updateHUD();
        }
      }
    });

    // Spawning
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnItem();
      const minInterval = Math.max(0.28, 0.85 - elapsed * 0.01);
      spawnTimer = minInterval + Math.random() * 0.25;
    }

    // Update items (aligned with current gravity vector)
    const itemG = GRAVITY_VECTORS[gravityDir];
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.x += itemG.x * it.vy * dt;
      it.y += itemG.y * it.vy * dt;
      it.rot += it.vrot * dt;

      // Collision with player collector
      const hitX = Math.abs(it.x - player.x) < player.w / 2 + it.r * 0.7;
      const hitY = it.y + it.r >= player.y - player.h / 2 && it.y - it.r <= player.y + player.h / 2;

      if (hitX && hitY) {
        if (it.type === "ember") {
          const pts = 25 * multiplier;
          score += pts;
          thermalEnergy += pts;
          heat += 14;
          spawnParticles(it.x, it.y, "#ff8c2b", 16, 170);
          triggerEnergyCollectEffect(it.x, it.y, "#ff8c2b");
          addPopup(it.x, it.y - 10, `+${pts} J`, "#ff8c2b");
          playTone(520, "sine", 0.12, 0.08);
          setTimeout(() => playTone(780, "triangle", 0.1, 0.05), 35);
        } else if (it.type === "cog") {
          multiplier = Math.min(5, multiplier + 1);
          const pts = 40 * multiplier;
          score += pts;
          spawnParticles(it.x, it.y, "#e7c275", 12);
          addPopup(it.x, it.y - 10, `+${pts}V x${multiplier}`, "#e7c275");
          playTone(660, "triangle", 0.12, 0.08);
        } else if (it.type === "coolant") {
          heat = Math.max(0, heat - 26);
          score += 15;
          spawnParticles(it.x, it.y, "#4fd8eb", 12);
          addPopup(it.x, it.y - 10, "COOLED", "#4fd8eb");
          playTone(780, "sine", 0.14, 0.06);
        } else if (it.type === "hazard") {
          lives -= 1;
          multiplier = 1;
          shakeTime = 0.3;
          spawnParticles(it.x, it.y, "#e04638", 16);
          addPopup(it.x, it.y - 10, "DAMAGE!", "#e04638");
          playTone(160, "sawtooth", 0.22, 0.1);
        }

        items.splice(i, 1);

        if (heat >= 100) {
          heat = 45;
          lives -= 1;
          multiplier = 1;
          shakeTime = 0.35;
          addPopup(player.x, player.y - 30, "OVERHEAT!", "#e04638");
          playTone(140, "square", 0.25, 0.1);
        }

        updateHUD();
        if (lives <= 0) {
          endGame();
          return;
        }
        continue;
      }

      if (it.y > H + 30) {
        items.splice(i, 1);
      }
    }

    // Update particles (responding to current gravity)
    const pGrav = GRAVITY_VECTORS[gravityDir];
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vx += pGrav.x * 160 * dt;
      p.vy += pGrav.y * 160 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y -= 38 * dt;
      pop.life -= dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }

    // Update energy rings
    for (let i = energyRings.length - 1; i >= 0; i--) {
      const ring = energyRings[i];
      ring.life -= dt;
      const progress = 1 - ring.life / ring.maxLife;
      ring.r = 10 + (ring.maxR - 10) * progress;
      if (ring.life <= 0) energyRings.splice(i, 1);
    }

    updateHUD();
  }

  function drawGear(x, y, radius, teeth, angle, fill, stroke, spokes = 5) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    const inner = radius * 0.82;
    for (let i = 0; i < teeth * 2; i++) {
      const r = i % 2 === 0 ? radius : inner;
      const a = (i * Math.PI) / teeth;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = stroke;
    ctx.stroke();

    // Inner rim
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Spokes
    ctx.lineWidth = Math.max(3, radius * 0.09);
    for (let s = 0; s < spokes; s++) {
      const sa = (s * Math.PI * 2) / spokes;
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * radius * 0.22, Math.sin(sa) * radius * 0.22);
      ctx.lineTo(Math.cos(sa) * radius * 0.66, Math.sin(sa) * radius * 0.66);
      ctx.stroke();
    }

    // Center hub & rivet
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = "#1a1009";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.09, 0, Math.PI * 2);
    ctx.fillStyle = "#ff8c2b";
    ctx.fill();
    ctx.restore();
  }

  function drawPipe(x1, y1, x2, y2, width) {
    ctx.save();
    ctx.lineCap = "butt";
    ctx.lineWidth = width;
    ctx.strokeStyle = "#3a2214";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Golden highlight along pipe
    ctx.lineWidth = Math.max(2, width * 0.28);
    ctx.strokeStyle = "rgba(231, 194, 117, 0.35)";
    ctx.beginPath();
    ctx.moveTo(x1, y1 - width * 0.2);
    ctx.lineTo(x2, y2 - width * 0.2);
    ctx.stroke();

    // Flanged joints at ends
    const drawFlange = (fx, fy) => {
      ctx.fillStyle = "#8a5f20";
      ctx.strokeStyle = "#e7c275";
      ctx.lineWidth = 1.5;
      ctx.fillRect(fx - width * 0.65, fy - width * 0.65, width * 1.3, width * 1.3);
      ctx.strokeRect(fx - width * 0.65, fy - width * 0.65, width * 1.3, width * 1.3);
    };
    drawFlange(x1, y1);
    drawFlange(x2, y2);
    ctx.restore();
  }

  function drawMetallicPlatform(x, y, w, h) {
    ctx.save();
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, "#6e4b18");
    grad.addColorStop(0.35, "#3a2312");
    grad.addColorStop(1, "#1a0f08");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "#b88635";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.stroke();

    // Warm orange rim highlight
    ctx.strokeStyle = "rgba(255, 140, 43, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 2);
    ctx.lineTo(x + w - 4, y + 2);
    ctx.stroke();

    // Rivets
    ctx.fillStyle = "#e7c275";
    for (let rx = x + 12; rx < x + w - 8; rx += 22) {
      ctx.beginPath();
      ctx.arc(rx, y + h / 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPocketwatchInterior() {
    const cx = W / 2;
    const cy = H / 2;

    // Deep dark-brown / obsidian watch plate (darker in Level 2)
    const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, W * 0.65);
    if (currentLevel === 2) {
      bgGrad.addColorStop(0, "#1d0e07");
      bgGrad.addColorStop(0.55, "#0d0603");
      bgGrad.addColorStop(1, "#040201");
    } else {
      bgGrad.addColorStop(0, "#2b190e");
      bgGrad.addColorStop(0.55, "#190f08");
      bgGrad.addColorStop(1, "#0b0604");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Level 2: dual interlocking pocketwatch dial interiors + glowing orange energy conduits
    if (currentLevel === 2) {
      [250, 650].forEach((dx) => {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 140, 43, 0.22)";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(dx, cy, 175, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 140, 43, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(dx, cy, 165, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
    }

    // Outer pocketwatch bezel ring
    ctx.save();
    ctx.strokeStyle = "rgba(184, 134, 53, 0.22)";
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(cx, cy, 268, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(231, 194, 117, 0.3)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 258, 0, Math.PI * 2);
    ctx.stroke();

    // Dial tick marks
    for (let i = 0; i < 60; i++) {
      const a = (i * Math.PI * 2) / 60;
      const isHour = i % 5 === 0;
      const r1 = isHour ? 236 : 244;
      const r2 = 252;
      ctx.strokeStyle = isHour ? "rgba(255, 140, 43, 0.45)" : "rgba(231, 194, 117, 0.2)";
      ctx.lineWidth = isHour ? 2.5 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();

    // Copper & brass pipes
    drawPipe(40, 55, 220, 55, 14);
    drawPipe(40, 55, 40, 260, 14);
    drawPipe(680, 55, 860, 55, 14);
    drawPipe(860, 55, 860, 260, 14);
    drawPipe(55, 470, 230, 470, 12);
    drawPipe(670, 470, 845, 470, 12);

    // Background clockwork gears
    bgGears.forEach((g) => {
      drawGear(
        g.x,
        g.y,
        g.r,
        g.teeth,
        g.angle,
        "rgba(138, 95, 32, 0.24)",
        "rgba(231, 194, 117, 0.38)",
        g.spokes
      );
    });

    // Oscillating balance wheel & hairspring (top-center)
    const swing = Math.sin(elapsed * 3.2) * 0.45;
    drawGear(cx, 108, 34, 12, swing, "rgba(255, 140, 43, 0.2)", "rgba(255, 140, 43, 0.55)", 3);

    // Metallic platforms / catwalks
    platforms.forEach((p) => drawMetallicPlatform(p.x, p.y, p.w, p.h));

    // Moving mechanical platforms
    movingPlatforms.forEach((mp) => drawMetallicPlatform(mp.x, mp.y, mp.w, mp.h));

    // Rotating gear bridges
    gearBridges.forEach((gb) => {
      drawGear(gb.x, gb.y, gb.r, 10, gb.angle, "rgba(138, 95, 32, 0.55)", "#e7c275", 4);
      drawMetallicPlatform(gb.x - gb.w / 2, gb.y - gb.h / 2, gb.w, gb.h);
    });
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(gravityDir * (Math.PI / 2));
    ctx.scale(player.facing, 1);

    const t = player.animTime;
    const isWalk = player.animState === "walk";
    const isJump = player.animState === "jump";

    const bob = isWalk ? Math.abs(Math.sin(t * 12)) * -3 : isJump ? -2 : Math.sin(t * 3) * 1.5;
    const legSwing = isWalk ? Math.sin(t * 12) * 0.55 : isJump ? 0.35 : 0;
    const armSwing = isWalk ? -Math.sin(t * 12) * 0.45 : isJump ? -0.6 : Math.sin(t * 3) * 0.08;

    // Warm thermopile aura
    const heatRatio = Math.min(1, heat / 100);
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 52);
    glow.addColorStop(0, `rgba(255, ${Math.round(160 - heatRatio * 100)}, 40, ${0.22 + heatRatio * 0.3})`);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, bob);

    // Back leg
    ctx.save();
    ctx.translate(-4, 10);
    ctx.rotate(-legSwing);
    ctx.fillStyle = "#4a2e1a";
    ctx.fillRect(-3, 0, 6, 13);
    ctx.fillStyle = "#b88635";
    ctx.fillRect(-4, 10, 8, 4);
    ctx.restore();

    // Copper steam backpack
    ctx.fillStyle = "#8a5f20";
    ctx.strokeStyle = "#e7c275";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-14, -8, 9, 18, 3);
    ctx.fill();
    ctx.stroke();

    // Glowing core in backpack
    ctx.fillStyle = heat > 75 ? "#e04638" : "#ff8c2b";
    ctx.beginPath();
    ctx.arc(-9.5, 1, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Torso (leather steampunk coat)
    ctx.fillStyle = "#5c3419";
    ctx.strokeStyle = "#b88635";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-8, -9, 16, 21, 4);
    ctx.fill();
    ctx.stroke();

    // Brass belt buckle
    ctx.fillStyle = "#e7c275";
    ctx.fillRect(-8, 4, 16, 3);

    // Front leg
    ctx.save();
    ctx.translate(4, 10);
    ctx.rotate(legSwing);
    ctx.fillStyle = "#6e4427";
    ctx.fillRect(-3, 0, 6, 13);
    ctx.fillStyle = "#e7c275";
    ctx.fillRect(-3, 10, 8, 4);
    ctx.restore();

    // Head
    ctx.fillStyle = "#e0b68b";
    ctx.beginPath();
    ctx.arc(1, -15, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Explorer cap & brass goggles
    ctx.fillStyle = "#3a2214";
    ctx.beginPath();
    ctx.arc(1, -17, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#b88635";
    ctx.fillRect(-8, -18, 18, 3);

    // Goggle lens
    ctx.fillStyle = "#4fd8eb";
    ctx.strokeStyle = "#e7c275";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(5, -16, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Front arm
    ctx.save();
    ctx.translate(2, -4);
    ctx.rotate(armSwing);
    ctx.fillStyle = "#6e4427";
    ctx.fillRect(-2.5, 0, 5, 12);
    ctx.fillStyle = "#e7c275";
    ctx.beginPath();
    ctx.arc(0, 12, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawHazardsAndCheckpoint() {
    // Safe Checkpoint pads
    const cps = currentLevel === 2 ? level2Checkpoints : [{ ...checkpoint, activated: true }];
    cps.forEach((cp) => {
      ctx.save();
      ctx.fillStyle = cp.activated ? "rgba(79, 216, 235, 0.25)" : "rgba(180, 180, 180, 0.12)";
      ctx.strokeStyle = cp.activated ? "#4fd8eb" : "#8b775c";
      ctx.lineWidth = 2;
      ctx.fillRect(cp.x - 24, cp.y + 20, 48, 6);
      ctx.strokeRect(cp.x - 24, cp.y + 20, 48, 6);
      ctx.font = "bold 9px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = cp.activated ? "#4fd8eb" : "#8b775c";
      ctx.fillText(cp.activated ? "SAVED" : "CHECKPOINT", cp.x, cp.y + 14);
      ctx.restore();
    });

    // Stationary mechanical obstacles with hazard stripes
    mechanicalObstacles.forEach((obs) => {
      ctx.save();
      ctx.fillStyle = "#2d1d12";
      ctx.strokeStyle = "#b88635";
      ctx.lineWidth = 2;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Warning stripe cap
      ctx.fillStyle = "#e04638";
      ctx.fillRect(obs.x + 2, obs.y + 2, obs.w - 4, 6);
      ctx.restore();
    });

    // Rotating hazard gears with danger aura
    hazardGears.forEach((hg) => {
      ctx.save();
      const aura = ctx.createRadialGradient(hg.x, hg.y, hg.r * 0.5, hg.x, hg.y, hg.r * 1.8);
      aura.addColorStop(0, "rgba(224, 70, 56, 0.35)");
      aura.addColorStop(1, "rgba(224, 70, 56, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(hg.x, hg.y, hg.r * 1.8, 0, Math.PI * 2);
      ctx.fill();

      drawGear(hg.x, hg.y, hg.r, hg.teeth, hg.angle, "#7a1f18", "#ff6b57", 4);
      ctx.restore();
    });

    // Level 2 moving mainspring coils with travel track & warning aura
    if (currentLevel === 2) {
      mainspringCoils.forEach((coil) => {
        ctx.save();
        // Dashed travel path indicator
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = "rgba(255, 140, 43, 0.35)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(coil.baseX - coil.rangeX, coil.baseY);
        ctx.lineTo(coil.baseX + coil.rangeX, coil.baseY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Danger aura
        const aura = ctx.createRadialGradient(coil.x, coil.y, 4, coil.x, coil.y, coil.r * 1.9);
        aura.addColorStop(0, "rgba(255, 100, 30, 0.45)");
        aura.addColorStop(1, "rgba(255, 100, 30, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(coil.x, coil.y, coil.r * 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Spiral mainspring coil
        ctx.translate(coil.x, coil.y);
        ctx.rotate(elapsed * 5);
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 6; a += 0.3) {
          const sr = (a / (Math.PI * 6)) * coil.r;
          const sx = Math.cos(a) * sr;
          const sy = Math.sin(a) * sr;
          if (a === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();
      });
    }
  }

  function drawAuxDoor() {
    const { x, y, w, h, unlocked, openProgress, cost } = auxDoor;
    const left = x - w / 2;
    const slide = openProgress * (w * 0.48);
    const gearSpeed = unlocked ? 3.5 : 0.4;

    ctx.save();
    // Animated flanking mechanical gears on the emergency exit frame
    drawGear(left - 10, y + 14, 16, 8, elapsed * gearSpeed, "#6e4b18", "#e7c275", 4);
    drawGear(left + w + 10, y + 14, 16, 8, -elapsed * gearSpeed, "#6e4b18", "#e7c275", 4);

    // Door frame
    ctx.fillStyle = "#160e09";
    ctx.strokeStyle = "#b88635";
    ctx.lineWidth = 3;
    ctx.fillRect(left - 4, y - 4, w + 8, h + 4);
    ctx.strokeRect(left - 4, y - 4, w + 8, h + 4);

    // Inner glowing chamber revealed as door opens
    if (openProgress > 0) {
      const innerGrad = ctx.createRadialGradient(x, y + h / 2, 4, x, y + h / 2, w * 0.7);
      innerGrad.addColorStop(0, "rgba(255, 190, 75, 0.9)");
      innerGrad.addColorStop(1, "rgba(60, 28, 10, 0.95)");
      ctx.fillStyle = innerGrad;
      ctx.fillRect(left, y, w, h);
    }

    // Left & right sliding brass/iron panels
    const panelW = w / 2;
    const drawPanel = (px) => {
      const pGrad = ctx.createLinearGradient(px, y, px + panelW, y + h);
      pGrad.addColorStop(0, "#6e4b18");
      pGrad.addColorStop(0.5, "#3a2312");
      pGrad.addColorStop(1, "#1e120a");
      ctx.fillStyle = pGrad;
      ctx.strokeStyle = "#e7c275";
      ctx.lineWidth = 1.5;
      ctx.fillRect(px, y, panelW, h);
      ctx.strokeRect(px, y, panelW, h);
    };

    drawPanel(left - slide);
    drawPanel(x + slide);

    // Lock / Status indicator
    if (!unlocked) {
      ctx.fillStyle = "#e04638";
      ctx.shadowColor = "#e04638";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, y + h / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.font = "bold 10px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#f3e5c8";
      ctx.fillText(`AUX DOOR (${cost}J)`, x, y - 10);
    } else if (openProgress < 1) {
      ctx.font = "bold 10px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#e7c275";
      ctx.fillText("OPENING...", x, y - 10);
    } else {
      ctx.font = "bold 10px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#4fd8eb";
      ctx.fillText("OPEN", x, y - 10);
    }

    ctx.restore();
  }

  function drawCoolingEmbers() {
    coolingEmbers.forEach((ce) => {
      ctx.save();
      ctx.translate(ce.x, ce.y);

      if (ce.activated) {
        const pulse = 1 + Math.sin(elapsed * 6) * 0.1;
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, ce.r * 2.8);
        aura.addColorStop(0, "rgba(255, 165, 45, 0.85)");
        aura.addColorStop(1, "rgba(255, 100, 20, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, ce.r * 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, ce.r * pulse, 0, Math.PI * 2);
        ctx.fillStyle = "#ff9d2b";
        ctx.shadowColor = "#ff8c2b";
        ctx.shadowBlur = 18;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#ffe29a";
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.font = "bold 10px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffe29a";
        ctx.fillText("ACTIVATED", 0, -ce.r - 8);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, ce.r, 0, Math.PI * 2);
        ctx.fillStyle = "#333d45";
        ctx.strokeStyle = "#6c7a89";
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();

        ctx.font = "bold 10px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#9aa8b6";
        ctx.fillText("COOLING (30J)", 0, -ce.r - 8);
      }

      ctx.restore();
    });
  }

  function drawThermalNodes() {
    heatNodes.forEach((node, idx) => {
      const isActive = idx === activeNodeIndex;
      const pulse = 1 + Math.sin(elapsed * 5) * 0.12;
      const r = node.r * (isActive ? pulse : 0.85);

      ctx.save();
      ctx.translate(node.x, node.y);

      // Outer glowing aura
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 2.6);
      aura.addColorStop(0, isActive ? node.color : "rgba(180,180,180,0.15)");
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Core orb
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? node.color : "#3b2c22";
      ctx.shadowColor = node.color;
      ctx.shadowBlur = isActive ? 18 : 4;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isActive ? "#fff3d1" : "#7c674f";
      ctx.stroke();

      // Label
      ctx.shadowBlur = 0;
      ctx.font = "bold 10px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isActive ? "#f3e5c8" : "#8b775c";
      ctx.fillText(node.label, 0, -r - 10);

      // Individual node energy bar
      const barW = 46;
      const barH = 5;
      const fillRatio = node.energy / node.maxEnergy;
      ctx.fillStyle = "#120c08";
      ctx.fillRect(-barW / 2, r + 6, barW, barH);
      ctx.fillStyle = node.color;
      ctx.fillRect(-barW / 2, r + 6, barW * fillRatio, barH);
      ctx.strokeStyle = "#b88635";
      ctx.lineWidth = 1;
      ctx.strokeRect(-barW / 2, r + 6, barW, barH);

      ctx.font = "9px Courier New, monospace";
      ctx.fillStyle = "#f3e5c8";
      ctx.fillText(`${node.energy}/${node.maxEnergy}J`, 0, r + 21);
      ctx.restore();
    });
  }

  function drawLevelGuidance() {
    ctx.save();
    // Objective banner at top-center
    const chargedCount = heatNodes.filter((n) => n.energy >= n.maxEnergy).length;
    const allCharged = chargedCount === heatNodes.length;
    const objectiveText = auxDoor.unlocked
      ? `LEVEL ${currentLevel}: Enter the Open AUX DOOR!`
      : !allCharged
        ? `PUZZLE: Charge All 3 Nodes in Sequence (${chargedCount}/3 Charged)`
        : thermalEnergy >= auxDoor.cost
          ? `PUZZLE COMPLETE! Approach AUX DOOR (${auxDoor.cost}J)`
          : `Collect ${auxDoor.cost}J to Unlock AUX DOOR (${thermalEnergy}/${auxDoor.cost}J)`;

    ctx.fillStyle = "rgba(18, 12, 8, 0.78)";
    ctx.strokeStyle = "#b88635";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 230, 12, 460, 26, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = auxDoor.unlocked ? "#4fd8eb" : "#e7c275";
    ctx.fillText(objectiveText, W / 2, 29);

    // Animated directional chevron guiding player to next target
    const target = auxDoor.unlocked || thermalEnergy >= auxDoor.cost
      ? { x: auxDoor.x, y: auxDoor.y - 28, color: "#4fd8eb" }
      : { x: heatNodes[activeNodeIndex].x, y: heatNodes[activeNodeIndex].y - 34, color: heatNodes[activeNodeIndex].color };

    const bounce = Math.sin(elapsed * 6) * 5;
    ctx.translate(target.x, target.y + bounce);
    ctx.fillStyle = target.color;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-8, -4);
    ctx.lineTo(8, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (shakeTime > 0) {
      const mag = 6 * (shakeTime / 0.35);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Smooth screen rotation around center during gravity changes
    ctx.translate(W / 2, H / 2);
    ctx.rotate(visualGravityAngle * 0.12);
    ctx.translate(-W / 2, -H / 2);

    // Pocketwatch interior background
    drawPocketwatchInterior();

    // Hot & Cold Thermopile Nodes
    drawThermalNodes();

    // Cooling embers near mechanical platforms
    drawCoolingEmbers();

    // Mechanical Auxiliary Door
    drawAuxDoor();

    // Rotating hazard gears, stationary obstacles, and safe checkpoint
    drawHazardsAndCheckpoint();

    // Level 1 visual guidance & objective banner
    if (state === "playing") drawLevelGuidance();

    // Gravity shift warning banner
    if (pendingGravityShift) {
      ctx.save();
      ctx.fillStyle = "rgba(224, 70, 56, 0.85)";
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 140, 48, 280, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.font = "bold 12px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff3d1";
      ctx.fillText("⚠ GRAVITY SHIFTING 90° ↻", W / 2, 65);
      ctx.restore();
    }

    // Items
    items.forEach((it) => {
      if (it.type === "cog") {
        drawGear(it.x, it.y, it.r, 8, it.rot, "#e7c275", "#6e4b18");
      } else if (it.type === "ember") {
        ctx.save();
        ctx.beginPath();
        ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
        ctx.fillStyle = "#ff8c2b";
        ctx.shadowColor = "#ff8c2b";
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.restore();
      } else if (it.type === "coolant") {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot * 0.3);
        ctx.fillStyle = "#4fd8eb";
        ctx.strokeStyle = "#d9fbff";
        ctx.lineWidth = 2;
        ctx.shadowColor = "#4fd8eb";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.roundRect(-8, -12, 16, 24, 5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (it.type === "hazard") {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot);
        ctx.fillStyle = "#e04638";
        ctx.strokeStyle = "#ff9b8f";
        ctx.lineWidth = 2;
        ctx.shadowColor = "#e04638";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          const px = Math.cos(a) * it.r;
          const py = Math.sin(a) * it.r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    });

    // Player
    drawPlayer();

    // Particles
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Energy rings
    energyRings.forEach((ring) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // Floating popups
    popups.forEach((pop) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / 0.85);
      ctx.font = "bold 15px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    });

    ctx.restore();
  }

  function loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0);
    lastTime = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  updateHUD();
  requestAnimationFrame(loop);
})();

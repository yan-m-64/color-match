(function () {
  "use strict";

  var canvas = document.getElementById("game-canvas");
  var ctx = canvas.getContext("2d");
  var scoreDisplay = document.getElementById("score-display");
  var startBtn = document.getElementById("start-btn");
  var gameOverScreen = document.getElementById("game-over-screen");
  var gameOverTitle = document.getElementById("game-over-title");
  var finalScoreEl = document.getElementById("final-score");
  var restartBtn = document.getElementById("restart-btn");

  var TOTAL_ROUNDS = 10;
  var MAX_MISTAKES = 3;

  var COLORS = [
    { name: "red", dim: "#7f1d1d", bright: "#ff6b6b" },
    { name: "green", dim: "#14532d", bright: "#4ade80" },
    { name: "blue", dim: "#1e3a8a", bright: "#60a5fa" },
    { name: "yellow", dim: "#713f12", bright: "#fde047" }
  ];

  var gameState = "idle"; // 'idle' | 'playing' | 'gameover'
  var sequence = [];
  var playerIndex = 0;
  var round = 0;
  var score = 0;
  var mistakes = 0;
  var acceptingInput = false;
  var showingSequence = false;

  var brightness = [0, 0, 0, 0];
  var target = [0, 0, 0, 0];
  var flashState = null; // 'correct' | 'wrong' | null on whole board
  var flashTimer = 0;

  var particles = [];
  var sequenceTimeouts = [];

  var lastTime = 0;

  function resizeCanvasForDPR() {
    var dpr = window.devicePixelRatio || 1;
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(rect.width, 1);
    var h = Math.max(rect.height, 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvas._cssW = w;
    canvas._cssH = h;
  }

  window.addEventListener("resize", resizeCanvasForDPR);

  function quadrantAt(px, py) {
    var w = canvas._cssW || canvas.width;
    var h = canvas._cssH || canvas.height;
    var col = px < w / 2 ? 0 : 1;
    var row = py < h / 2 ? 0 : 1;
    return row * 2 + col; // 0 TL, 1 TR, 2 BL, 3 BR
  }

  function quadrantRect(i) {
    var w = canvas._cssW || canvas.width;
    var h = canvas._cssH || canvas.height;
    var col = i % 2;
    var row = i < 2 ? 0 : 1;
    var pad = 6;
    var cw = w / 2 - pad * 1.5;
    var ch = h / 2 - pad * 1.5;
    var x = col === 0 ? pad : w / 2 + pad / 2;
    var y = row === 0 ? pad : h / 2 + pad / 2;
    return { x: x, y: y, w: cw, h: ch };
  }

  function updateScoreDisplay() {
    scoreDisplay.textContent =
      "Score: " + score + " | Round: " + round + "/" + TOTAL_ROUNDS + " | Mistakes: " + mistakes + "/" + MAX_MISTAKES;
  }

  function clearSequenceTimeouts() {
    for (var i = 0; i < sequenceTimeouts.length; i++) {
      clearTimeout(sequenceTimeouts[i]);
    }
    sequenceTimeouts = [];
  }

  function randomColorIndex() {
    return Math.floor(Math.random() * COLORS.length);
  }

  function startGame() {
    gameState = "playing";
    sequence = [];
    playerIndex = 0;
    round = 0;
    score = 0;
    mistakes = 0;
    particles = [];
    flashState = null;
    startBtn.classList.add("hidden-btn");
    startBtn.style.display = "none";
    gameOverScreen.classList.add("hidden");
    updateScoreDisplay();
    nextRound();
  }

  function nextRound() {
    round += 1;
    sequence.push(randomColorIndex());
    playerIndex = 0;
    updateScoreDisplay();
    playSequence();
  }

  function playSequence() {
    acceptingInput = false;
    showingSequence = true;
    clearSequenceTimeouts();
    var stepDelay = 650;
    var litDuration = 380;

    sequence.forEach(function (colorIdx, i) {
      var t1 = setTimeout(function () {
        target[colorIdx] = 1;
      }, i * stepDelay);
      var t2 = setTimeout(function () {
        target[colorIdx] = 0;
      }, i * stepDelay + litDuration);
      sequenceTimeouts.push(t1, t2);
    });

    var totalTime = sequence.length * stepDelay + 200;
    var t3 = setTimeout(function () {
      showingSequence = false;
      acceptingInput = true;
    }, totalTime);
    sequenceTimeouts.push(t3);
  }

  function spawnParticles(quadIdx, colorHex) {
    var rect = quadrantRect(quadIdx);
    var cx = rect.x + rect.w / 2;
    var cy = rect.y + rect.h / 2;
    for (var i = 0; i < 10; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = 60 + Math.random() * 120;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        color: colorHex
      });
    }
  }

  function updateParticles(dt) {
    var w = canvas._cssW || canvas.width;
    var h = canvas._cssH || canvas.height;
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.vy += 260 * dt; // gravity
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // collision with stage bounds - bounce with damping
      if (p.x < 0) {
        p.x = 0;
        p.vx *= -0.5;
      } else if (p.x > w) {
        p.x = w;
        p.vx *= -0.5;
      }
      if (p.y < 0) {
        p.y = 0;
        p.vy *= -0.5;
      } else if (p.y > h) {
        p.y = h;
        p.vy *= -0.5;
      }

      p.life -= dt * 1.1;
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }
  }

  function handlePress(quadIdx) {
    if (gameState !== "playing" || !acceptingInput) return;

    var expected = sequence[playerIndex];
    if (quadIdx === expected) {
      target[quadIdx] = 1;
      setTimeout(function () {
        target[quadIdx] = 0;
      }, 200);
      spawnParticles(quadIdx, COLORS[quadIdx].bright);
      playerIndex += 1;

      if (playerIndex >= sequence.length) {
        acceptingInput = false;
        score += sequence.length * 10;
        updateScoreDisplay();
        if (round >= TOTAL_ROUNDS) {
          endGame(true);
        } else {
          setTimeout(nextRound, 700);
        }
      }
    } else {
      mistakes += 1;
      updateScoreDisplay();
      flashState = "wrong";
      flashTimer = 0.4;
      acceptingInput = false;

      if (mistakes >= MAX_MISTAKES) {
        setTimeout(function () {
          endGame(false);
        }, 500);
      } else {
        playerIndex = 0;
        setTimeout(playSequence, 700);
      }
    }
  }

  function endGame(won) {
    gameState = "gameover";
    acceptingInput = false;
    clearSequenceTimeouts();
    gameOverTitle.textContent = won ? "You Win!" : "Game Over";
    finalScoreEl.textContent = "Score: " + score;
    gameOverScreen.classList.remove("hidden");
  }

  function resetToIdle() {
    gameState = "idle";
    gameOverScreen.classList.add("hidden");
    startBtn.style.display = "";
    startBtn.classList.remove("hidden-btn");
    score = 0;
    round = 0;
    mistakes = 0;
    sequence = [];
    playerIndex = 0;
    particles = [];
    target = [0, 0, 0, 0];
    updateScoreDisplay();
  }

  function pointerToCanvasCoords(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  }

  function onPointerDown(e) {
    if (gameState !== "playing") return;
    var point;
    if (e.touches && e.touches.length > 0) {
      point = pointerToCanvasCoords(e.touches[0].clientX, e.touches[0].clientY);
    } else {
      point = pointerToCanvasCoords(e.clientX, e.clientY);
    }
    var quad = quadrantAt(point.x, point.y);
    handlePress(quad);
  }

  canvas.addEventListener("mousedown", onPointerDown);
  canvas.addEventListener(
    "touchstart",
    function (e) {
      e.preventDefault();
      onPointerDown(e);
    },
    { passive: false }
  );

  startBtn.addEventListener("click", startGame);
  restartBtn.addEventListener("click", function () {
    resetToIdle();
    startGame();
  });

  function draw() {
    var w = canvas._cssW || canvas.width;
    var h = canvas._cssH || canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "#14161f";
    ctx.fillRect(0, 0, w, h);

    for (var i = 0; i < 4; i++) {
      var rect = quadrantRect(i);
      var t = brightness[i];
      var c = COLORS[i];
      var color = lerpColor(c.dim, c.bright, t);

      ctx.save();
      ctx.beginPath();
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
      ctx.fillStyle = color;
      ctx.shadowColor = c.bright;
      ctx.shadowBlur = 8 + t * 28;
      ctx.fill();
      ctx.restore();
    }

    if (flashState === "wrong" && flashTimer > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 80, 80, " + Math.min(1, flashTimer * 2) + ")";
      ctx.lineWidth = 8;
      roundRect(ctx, 4, 4, w - 8, h - 8, 18);
      ctx.stroke();
      ctx.restore();
    }

    for (var j = 0; j < particles.length; j++) {
      var p = particles[j];
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (gameState === "idle") {
      ctx.save();
      ctx.fillStyle = "rgba(13, 15, 22, 0.55)";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  function roundRect(context, x, y, w, h, r) {
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function lerpColor(hexA, hexB, t) {
    var a = hexToRgb(hexA);
    var b = hexToRgb(hexB);
    var r = Math.round(a.r + (b.r - a.r) * t);
    var g = Math.round(a.g + (b.g - a.g) * t);
    var bl = Math.round(a.b + (b.b - a.b) * t);
    return "rgb(" + r + "," + g + "," + bl + ")";
  }

  function hexToRgb(hex) {
    var v = hex.replace("#", "");
    return {
      r: parseInt(v.substring(0, 2), 16),
      g: parseInt(v.substring(2, 4), 16),
      b: parseInt(v.substring(4, 6), 16)
    };
  }

  function tick(now) {
    if (!lastTime) lastTime = now;
    var dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    for (var i = 0; i < 4; i++) {
      brightness[i] += (target[i] - brightness[i]) * Math.min(1, dt * 10);
    }

    if (flashTimer > 0) {
      flashTimer -= dt;
      if (flashTimer <= 0) flashState = null;
    }

    updateParticles(dt);
    draw();
    requestAnimationFrame(tick);
  }

  resizeCanvasForDPR();
  updateScoreDisplay();
  requestAnimationFrame(tick);
})();
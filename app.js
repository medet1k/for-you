(() => {
  "use strict";

  const CFG = window.CARD_CONFIG;
  if (!CFG) {
    console.error("CARD_CONFIG not found. Check config.js");
    return;
  }

  const formatText = (str) =>
    String(str || "").replace(/\{name\}/g, CFG.herName || "");

  /* ========================================================================
     1. SOFT WEB AUDIO SYNTHESIZER (No external audio files required)
     ======================================================================== */
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.unlocked = false;
      this.lastScratchTime = 0;
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      if (!this.unlocked && this.ctx) {
        // Silent 1-sample buffer unlock for iOS Safari Web Audio
        try {
          const buf = this.ctx.createBuffer(1, 1, 22050);
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.connect(this.ctx.destination);
          src.start(0);
          this.unlocked = true;
        } catch (_) {}
      }
      return this.ctx;
    }

    tone(freq, { duration = 0.45, gain = 0.06, type = "sine", delay = 0 } = {}) {
      const ctx = this.ensure();
      if (!ctx) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(gain, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    }

    playOpenEnvelope() {
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
      notes.forEach((n, i) => {
        this.tone(n, { duration: 0.75, gain: 0.045, type: "triangle", delay: i * 0.075 });
      });
    }

    playScratchTick() {
      const now = performance.now();
      if (now - this.lastScratchTime < 75) return;
      this.lastScratchTime = now;
      const freq = 1400 + Math.random() * 900;
      this.tone(freq, { duration: 0.05, gain: 0.014, type: "sine" });
    }

    playStar(index) {
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
      const f = scale[index % scale.length];
      this.tone(f, { duration: 0.7, gain: 0.055, type: "triangle" });
      this.tone(f * 2, { duration: 0.45, gain: 0.018, type: "sine", delay: 0.03 });
    }

    playHeartbeat(intensity = 0.3) {
      const g = 0.055 + intensity * 0.06;
      this.tone(72, { duration: 0.14, gain: g, type: "sine", delay: 0 });
      this.tone(62, { duration: 0.18, gain: g * 0.85, type: "sine", delay: 0.15 });
      this.tone(440 + intensity * 380, {
        duration: 0.32,
        gain: 0.018 + intensity * 0.02,
        type: "triangle",
        delay: 0.04
      });
    }

    playBurst() {
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      chord.forEach((n, i) => {
        this.tone(n, { duration: 0.9, gain: 0.05, type: "triangle", delay: i * 0.055 });
      });
    }

    playSwipe() {
      this.tone(420, { duration: 0.18, gain: 0.035, type: "sine" });
      this.tone(630, { duration: 0.22, gain: 0.03, type: "triangle", delay: 0.05 });
    }

    playStamp() {
      this.tone(240, { duration: 0.12, gain: 0.06, type: "triangle" });
      this.tone(880, { duration: 0.35, gain: 0.04, type: "sine", delay: 0.04 });
    }
  }

  /* ========================================================================
     2. AMBIENT & CELEBRATION PARTICLE CANVAS
     ======================================================================== */
  class FXCanvas {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.ambient = [];
      this.particles = [];
      this.w = 0;
      this.h = 0;
      this.dpr = 1;
      this.resize();
      this.seedAmbient();
      window.addEventListener("resize", () => this.resize());
      this.loop();
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    seedAmbient() {
      this.ambient = [];
      for (let i = 0; i < 30; i++) {
        this.ambient.push({
          x: Math.random() * this.w,
          y: Math.random() * this.h,
          r: 1.2 + Math.random() * 2.4,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -0.12 - Math.random() * 0.26,
          phase: Math.random() * Math.PI * 2,
          speed: 0.012 + Math.random() * 0.02
        });
      }
    }

    burst(x, y, count = 26, palette = ["#e87b92", "#f4ca83", "#fff0d6", "#d85673"]) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const speed = 1.6 + Math.random() * 4.2;
        this.particles.push({
          kind: "burst",
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.9,
          r: 2 + Math.random() * 3.2,
          color: palette[i % palette.length],
          alpha: 1,
          decay: 0.014 + Math.random() * 0.012,
          gravity: 0.05
        });
      }
    }

    emitScratchDust(x, y) {
      const colors = ["#e9c68a", "#d2a05e", "#f7e2b8", "#b9864c"];
      for (let i = 0; i < 2; i++) {
        this.particles.push({
          kind: "burst",
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 0.6 + Math.random() * 1.6,
          r: 1.4 + Math.random() * 2.1,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 0.95,
          decay: 0.028 + Math.random() * 0.018,
          gravity: 0.08
        });
      }
    }

    emitAttractParticle(tx, ty) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 105 + Math.random() * 85;
      const sx = tx + Math.cos(angle) * dist;
      const sy = ty + Math.sin(angle) * dist;
      this.particles.push({
        kind: "attract",
        x: sx,
        y: sy,
        tx,
        ty,
        r: 1.8 + Math.random() * 2.4,
        color: Math.random() > 0.45 ? "#ffd79c" : "#f48ba1",
        alpha: 0.95,
        life: 0,
        maxLife: 34 + Math.random() * 18
      });
    }

    loop() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);

      const isNight = document.body.dataset.theme === "night";

      // Ambient motes
      for (const m of this.ambient) {
        m.x += m.vx;
        m.y += m.vy;
        m.phase += m.speed;
        if (m.y < -12) {
          m.y = this.h + 12;
          m.x = Math.random() * this.w;
        }
        if (m.x < -12) m.x = this.w + 12;
        if (m.x > this.w + 12) m.x = -12;

        const alpha = (0.18 + 0.34 * (0.5 + 0.5 * Math.sin(m.phase))) * (isNight ? 1.15 : 0.72);
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = isNight
          ? `rgba(255, 228, 186, ${alpha})`
          : `rgba(205, 146, 128, ${alpha})`;
        ctx.fill();
      }

      // Active FX particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        if (p.kind === "burst") {
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.97;
          p.vy = p.vy * 0.97 + p.gravity;
          p.alpha -= p.decay;

          if (p.alpha <= 0) {
            this.particles.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
        } else if (p.kind === "attract") {
          p.life++;
          p.x += (p.tx - p.x) * 0.085;
          p.y += (p.ty - p.y) * 0.085;
          const progress = p.life / p.maxLife;
          if (progress >= 1) {
            this.particles.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = Math.sin(progress * Math.PI);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1 - progress * 0.4), 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      requestAnimationFrame(() => this.loop());
    }
  }

  /* ========================================================================
     3. GLOBAL STATE & SCENE NAVIGATION
     ======================================================================== */
  const sound = new SoundFX();
  const fx = new FXCanvas(document.getElementById("fx-canvas"));

  // Unlock iOS Safari Web Audio on the very first touch anywhere
  const unlockOnce = () => {
    sound.ensure();
    window.removeEventListener("touchstart", unlockOnce);
    window.removeEventListener("pointerdown", unlockOnce);
  };
  window.addEventListener("touchstart", unlockOnce, { passive: true });
  window.addEventListener("pointerdown", unlockOnce, { passive: true });

  const scenes = Array.from(document.querySelectorAll(".scene"));
  const dots = Array.from(document.querySelectorAll(".step-dot"));
  let currentScene = 0;
  let maxUnlocked = 0;

  function goToScene(index) {
    if (index < 0 || index >= scenes.length) return;
    currentScene = index;
    if (index > maxUnlocked) maxUnlocked = index;

    scenes.forEach((sc, i) => {
      sc.classList.toggle("is-active", i === index);
      if (i === index) sc.scrollTop = 0;
    });

    const theme = scenes[index].dataset.theme || "warm";
    document.body.dataset.theme = theme;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", theme === "night" ? "#18111f" : "#fcf7f1");
    }

    dots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === index);
      dot.classList.toggle("is-unlocked", i <= maxUnlocked && i !== index);
      dot.disabled = i > maxUnlocked;
    });

    if (index === 1) {
      requestAnimationFrame(() => scratchController.ensureInitialized());
    }
    if (index === 4) {
      letterController.triggerReveal();
    }
  }

  dots.forEach((dot, i) => {
    dot.addEventListener("click", () => {
      if (i <= maxUnlocked) {
        sound.playSwipe();
        goToScene(i);
      }
    });
  });

  const soundBtn = document.getElementById("sound-toggle");
  soundBtn.addEventListener("click", () => {
    sound.muted = !sound.muted;
    soundBtn.classList.toggle("is-muted", sound.muted);
    soundBtn.setAttribute("aria-pressed", String(!sound.muted));
    if (!sound.muted) sound.playStar(2);
  });

  /* ========================================================================
     4. POPULATE TEXT CONTENT FROM config.js
     ======================================================================== */
  function hydrateContent() {
    document.title = CFG.pageTitle || "Для тебя";

    // Scene 1
    document.getElementById("env-eyebrow").textContent = CFG.envelope.eyebrow;
    document.getElementById("env-title").textContent = CFG.envelope.title;
    document.getElementById("env-hint").textContent = CFG.envelope.hint;
    document.getElementById("env-badge").textContent = CFG.envelope.revealedBadge;
    document.getElementById("env-revealed-title").textContent = formatText(CFG.envelope.revealedTitle);
    document.getElementById("env-revealed-text").textContent = formatText(CFG.envelope.revealedText);
    document.getElementById("env-btn-text").textContent = CFG.envelope.buttonText;
    document.getElementById("env-stamp").textContent = CFG.envelopeStamp || "";

    // Scene 2
    document.getElementById("scratch-eyebrow").textContent = CFG.scratch.eyebrow;
    document.getElementById("scratch-title").textContent = CFG.scratch.title;
    document.getElementById("scratch-subtitle").textContent = CFG.scratch.subtitle;
    document.getElementById("scratch-badge").textContent = CFG.scratch.secretBadge;
    document.getElementById("scratch-headline").textContent = formatText(CFG.scratch.secretHeadline);
    document.getElementById("scratch-text").textContent = formatText(CFG.scratch.secretText);
    document.getElementById("scratch-btn-text").textContent = CFG.scratch.buttonText;

    // Scene 3
    document.getElementById("const-eyebrow").textContent = CFG.constellation.eyebrow;
    document.getElementById("const-title").textContent = CFG.constellation.title;
    document.getElementById("const-subtitle").textContent = CFG.constellation.subtitle;
    document.getElementById("const-btn-text").textContent = CFG.constellation.buttonText;

    // Scene 4
    document.getElementById("heart-eyebrow").textContent = CFG.heartbeat.eyebrow;
    document.getElementById("heart-title").textContent = CFG.heartbeat.title;
    document.getElementById("heart-subtitle").textContent = CFG.heartbeat.subtitle;

    // Scene 5
    document.getElementById("letter-eyebrow").textContent = CFG.letter.eyebrow;
    document.getElementById("letter-greeting").textContent = formatText(CFG.letter.greeting);
    document.getElementById("letter-signature").textContent = CFG.signature;
    document.getElementById("coupons-title").textContent = CFG.letter.couponsTitle;
    document.getElementById("coupons-subtitle").textContent = CFG.letter.couponsSubtitle;
    document.getElementById("btn-replay").textContent = CFG.letter.replayText;
  }

  /* ========================================================================
     5. SCENE 1: PULL-TO-OPEN ENVELOPE
     ======================================================================== */
  const envelopeController = (() => {
    const stage = document.getElementById("envelope-stage");
    const header = document.getElementById("envelope-header");
    const card = document.getElementById("envelope-card");
    const flap = document.getElementById("envelope-flap");
    const waxSeal = document.getElementById("wax-seal");
    const cardBody = card.querySelector(".envelope__card-body");
    const caption = document.getElementById("env-gesture-caption");

    let opened = false;
    let dragging = false;
    let startY = 0;
    let startTime = 0;
    let lastDy = 0;
    let lastSparkleAt = 0;

    function applyPull(dy) {
      const clamped = Math.max(0, Math.min(185, dy));
      const p = Math.min(1, clamped / 135);

      card.style.transform = `translateY(${-16 - clamped * 0.92}px)`;
      flap.style.transform = `translateZ(1px) rotateX(${p * 172}deg)`;
      waxSeal.style.opacity = String(Math.max(0, 1 - p * 2.4));
      waxSeal.style.transform = `translateX(-50%) scale(${1 - p * 0.35})`;
      cardBody.style.opacity = String(0.22 + p * 0.78);
      cardBody.style.filter = `blur(${((1 - p) * 2.5).toFixed(2)}px)`;

      if (p > 0.25 && performance.now() - lastSparkleAt > 110) {
        lastSparkleAt = performance.now();
        const rect = card.getBoundingClientRect();
        fx.emitScratchDust(
          rect.left + rect.width * (0.25 + Math.random() * 0.5),
          rect.top + 20
        );
      }
      return p;
    }

    function openEnvelope() {
      if (opened) return;
      opened = true;
      dragging = false;
      card.classList.remove("is-dragging");
      card.style.transform = "";
      cardBody.style.opacity = "";
      cardBody.style.filter = "";
      flap.style.transform = "";
      waxSeal.style.opacity = "";
      waxSeal.style.transform = "";

      stage.classList.add("is-opened");
      header.classList.add("is-dimmed");

      const rect = card.getBoundingClientRect();
      fx.burst(rect.left + rect.width / 2, rect.top + rect.height * 0.35, 34);
      sound.playOpenEnvelope();
    }

    function snapBack(wasTap) {
      card.classList.remove("is-dragging");
      card.style.transform = "translateY(-16px)";
      flap.style.transform = "translateZ(1px) rotateX(0deg)";
      waxSeal.style.opacity = "1";
      waxSeal.style.transform = "translateX(-50%) scale(1)";
      cardBody.style.opacity = "0.22";
      cardBody.style.filter = "blur(2.5px)";

      if (wasTap) {
        // Gentle bounce hint showing upward pull motion
        card.style.transform = "translateY(-42px)";
        caption.lastChild.textContent = " Потяни карточку вверх ↑";
        setTimeout(() => {
          if (!opened && !dragging) {
            card.style.transform = "translateY(-16px)";
          }
        }, 280);
      }
    }

    card.addEventListener("pointerdown", (e) => {
      if (opened) return;
      sound.ensure();
      dragging = true;
      startY = e.clientY;
      startTime = performance.now();
      lastDy = 0;
      card.classList.add("is-dragging");
      card.setPointerCapture(e.pointerId);
    });

    card.addEventListener("pointermove", (e) => {
      if (!dragging || opened) return;
      lastDy = startY - e.clientY;
      applyPull(lastDy);
    });

    const endDrag = () => {
      if (!dragging || opened) return;
      dragging = false;
      const elapsed = performance.now() - startTime;
      const progress = Math.min(1, Math.max(0, lastDy) / 135);
      const isQuickFlick = lastDy > 48 && elapsed < 280;

      if (progress >= 0.56 || isQuickFlick) {
        openEnvelope();
      } else {
        snapBack(Math.abs(lastDy) < 12);
      }
    };

    card.addEventListener("pointerup", endDrag);
    card.addEventListener("pointercancel", endDrag);
    card.addEventListener("touchmove", (e) => {
      if (!opened) e.preventDefault();
    }, { passive: false });
    card.addEventListener("contextmenu", (e) => {
      if (!opened) e.preventDefault();
    });

    card.addEventListener("keydown", (e) => {
      if (!opened && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        openEnvelope();
      }
    });

    document.getElementById("btn-to-scratch").addEventListener("click", () => {
      sound.playSwipe();
      goToScene(1);
    });

    return {
      reset() {
        opened = false;
        dragging = false;
        stage.classList.remove("is-opened");
        header.classList.remove("is-dimmed");
        caption.lastChild.textContent = " Захвати и потяни карточку вверх";
        snapBack(false);
      }
    };
  })();

  /* ========================================================================
     6. SCENE 2: SCRATCH-OFF SECRET TICKET
     ======================================================================== */
  const scratchController = (() => {
    const canvas = document.getElementById("scratch-canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const fillBar = document.getElementById("scratch-progress-fill");
    const label = document.getElementById("scratch-progress-label");
    const footer = document.getElementById("scratch-footer");

    let initialized = false;
    let cleared = false;
    let scratching = false;
    let lastPt = null;
    let lastMeasure = 0;

    function paintFoil() {
      const rect = canvas.parentElement.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return false;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const w = rect.width;
      const h = rect.height;

      ctx.globalCompositeOperation = "source-over";

      // Champagne rose-gold metallic foil gradient
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#e5c38b");
      grad.addColorStop(0.28, "#c79458");
      grad.addColorStop(0.54, "#f0d7a7");
      grad.addColorStop(0.78, "#bc864c");
      grad.addColorStop(1, "#e2be84");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle diagonal shimmer ribbons
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = "#fff8e8";
      for (let x = -h; x < w + h; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 14, 0);
        ctx.lineTo(x + 14 - h * 0.45, h);
        ctx.lineTo(x - h * 0.45, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Fine metallic speckle grain
      ctx.save();
      for (let i = 0; i < 420; i++) {
        const sx = Math.random() * w;
        const sy = Math.random() * h;
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,250,235,0.22)" : "rgba(115,72,30,0.12)";
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }
      ctx.restore();

      // Decorative inner border
      ctx.strokeStyle = "rgba(255, 248, 230, 0.42)";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(14, 14, w - 28, h - 28);

      // Centered watermark prompt
      ctx.fillStyle = "rgba(92, 54, 24, 0.72)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '600 22px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("✦  " + (CFG.scratch.foilLabel || "Сотри меня") + "  ✦", w / 2, h / 2 - 8);
      ctx.font = '500 12px "Manrope", sans-serif';
      ctx.fillStyle = "rgba(92, 54, 24, 0.56)";
      ctx.fillText("проведи здесь пальцем или мышкой", w / 2, h / 2 + 18);

      initialized = true;
      return true;
    }

    function getLocalPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }

    function scratchSegment(from, to, isTouch = false) {
      const radius = isTouch ? 30 : 25;
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.ceil(dist / 6));

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = from.x + dx * t;
        const y = from.y + dy * t;
        const brush = ctx.createRadialGradient(x, y, radius * 0.45, x, y, radius);
        brush.addColorStop(0, "rgba(0,0,0,1)");
        brush.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = brush;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function measureProgress(force = false) {
      if (cleared) return;
      const now = performance.now();
      if (!force && now - lastMeasure < 120) return;
      lastMeasure = now;

      const { width, height } = canvas;
      if (!width || !height) return;
      const data = ctx.getImageData(0, 0, width, height).data;
      let transparent = 0;
      let total = 0;
      const stride = 32; // Sample every 8th pixel (8 * 4 bytes)

      for (let i = 3; i < data.length; i += stride) {
        total++;
        if (data[i] < 90) transparent++;
      }

      const ratio = transparent / Math.max(1, total);
      const target = 0.52;
      const pct = Math.min(100, Math.round((ratio / target) * 100));
      fillBar.style.width = `${pct}%`;

      if (ratio >= target) {
        completeScratch();
      } else if (pct > 10) {
        label.textContent = `Открыто ${pct}%`;
      }
    }

    function completeScratch() {
      if (cleared) return;
      cleared = true;
      scratching = false;
      canvas.classList.add("is-cleared");
      fillBar.style.width = "100%";
      label.textContent = "Секрет полностью открыт ♥";
      footer.classList.remove("is-hidden");

      const rect = canvas.getBoundingClientRect();
      fx.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, 42);
      sound.playBurst();
    }

    canvas.addEventListener("pointerdown", (e) => {
      if (cleared) return;
      sound.ensure();
      scratching = true;
      canvas.setPointerCapture(e.pointerId);
      const pt = getLocalPoint(e);
      lastPt = pt;
      scratchSegment(pt, pt, e.pointerType === "touch");
      fx.emitScratchDust(e.clientX, e.clientY);
      sound.playScratchTick();
      measureProgress();
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!scratching || cleared) return;
      const pt = getLocalPoint(e);
      scratchSegment(lastPt || pt, pt, e.pointerType === "touch");
      lastPt = pt;
      fx.emitScratchDust(e.clientX, e.clientY);
      sound.playScratchTick();
      measureProgress();
    });

    const endScratch = () => {
      if (!scratching) return;
      scratching = false;
      lastPt = null;
      measureProgress(true);
    };

    canvas.addEventListener("pointerup", endScratch);
    canvas.addEventListener("pointercancel", endScratch);
    canvas.addEventListener("touchmove", (e) => {
      if (!cleared) e.preventDefault();
    }, { passive: false });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    document.getElementById("btn-to-constellation").addEventListener("click", () => {
      sound.playSwipe();
      goToScene(2);
    });

    window.addEventListener("resize", () => {
      if (!cleared && currentScene === 1) {
        paintFoil();
      }
    });

    return {
      ensureInitialized() {
        if (!initialized && !cleared) paintFoil();
      },
      reset() {
        cleared = false;
        initialized = false;
        scratching = false;
        canvas.classList.remove("is-cleared");
        fillBar.style.width = "0%";
        label.textContent = "Сотри золотой слой";
        footer.classList.add("is-hidden");
        if (currentScene === 1) paintFoil();
      }
    };
  })();

  /* ========================================================================
     7. SCENE 3: HEART CONSTELLATION
     ======================================================================== */
  const constellationController = (() => {
    const sky = document.getElementById("constellation-sky");
    const linesSvg = document.getElementById("constellation-lines");
    const nodesWrap = document.getElementById("constellation-nodes");
    const counterEl = document.getElementById("constellation-counter");
    const reasonCard = document.getElementById("reason-card");
    const reasonLabel = document.getElementById("reason-label");
    const reasonText = document.getElementById("reason-text");
    const titleEl = document.getElementById("const-title");
    const footer = document.getElementById("const-footer");

    const reasons = CFG.constellation.reasons || [];
    let litSet = new Set();
    let starEls = [];
    let edgeEls = [];

    function computeHeartPoints(count) {
      if (count === 7) {
        return {
          points: [
            { x: 50, y: 34 }, // 0: top dip
            { x: 69, y: 19 }, // 1: top right peak
            { x: 85, y: 49 }, // 2: right curve
            { x: 50, y: 85 }, // 3: bottom tip
            { x: 15, y: 49 }, // 4: left curve
            { x: 31, y: 19 }, // 5: top left peak
            { x: 50, y: 52 }  // 6: glowing center core
          ],
          edges: [
            [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0],
            [6, 0], [6, 2], [6, 3], [6, 4]
          ]
        };
      }

      // Parametric heart curve fallback for any custom number of reasons
      const points = [];
      const edges = [];
      for (let i = 0; i < count; i++) {
        const t = (Math.PI * 2 * i) / count;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        points.push({
          x: 50 + hx * 2.25,
          y: 47 + hy * 2.15
        });
        edges.push([i, (i + 1) % count]);
      }
      return { points, edges };
    }

    function build() {
      nodesWrap.innerHTML = "";
      linesSvg.innerHTML = "";
      starEls = [];
      edgeEls = [];
      litSet = new Set();

      const { points, edges } = computeHeartPoints(reasons.length);

      edges.forEach(([a, b]) => {
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", points[a].x);
        line.setAttribute("y1", points[a].y);
        line.setAttribute("x2", points[b].x);
        line.setAttribute("y2", points[b].y);
        line.classList.add("constellation-line");
        linesSvg.appendChild(line);
        edgeEls.push({ a, b, el: line });
      });

      reasons.forEach((reason, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "star-node";
        btn.style.left = `${points[i].x}%`;
        btn.style.top = `${points[i].y}%`;
        btn.setAttribute("aria-label", `Звезда ${i + 1}: ${reason.label}`);
        btn.innerHTML = `<span class="star-node__ring"></span><span class="star-node__core"></span>`;

        btn.addEventListener("click", () => handleStarClick(i, btn));
        nodesWrap.appendChild(btn);
        starEls.push(btn);
      });

      counterEl.textContent = `0 / ${reasons.length}`;
      titleEl.textContent = CFG.constellation.title;
      reasonLabel.textContent = "Коснись любого огонька";
      reasonText.textContent = "Каждая звёздочка хранит маленькое признание.";
      sky.classList.remove("is-complete");
      footer.classList.add("is-hidden");
    }

    function handleStarClick(index, btn) {
      sound.ensure();
      const wasLit = litSet.has(index);
      litSet.add(index);

      starEls.forEach((el, i) => el.classList.toggle("is-selected", i === index));
      btn.classList.add("is-lit");

      // Show reason card with gentle bump animation
      const item = reasons[index];
      reasonLabel.textContent = item.label;
      reasonText.textContent = formatText(item.text);
      reasonCard.classList.remove("is-bump");
      void reasonCard.offsetWidth;
      reasonCard.classList.add("is-bump");

      // Particle burst & musical chime
      const rect = btn.getBoundingClientRect();
      fx.burst(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
        wasLit ? 10 : 20,
        ["#ffe0a3", "#f698ad", "#fff7e5"]
      );
      sound.playStar(wasLit ? index : litSet.size - 1);

      // Connect lit edges
      edgeEls.forEach(({ a, b, el }) => {
        if (litSet.has(a) && litSet.has(b)) {
          el.classList.add("is-visible");
        }
      });

      counterEl.textContent = `${litSet.size} / ${reasons.length}`;

      if (!wasLit && litSet.size === reasons.length) {
        sky.classList.add("is-complete");
        titleEl.textContent = CFG.constellation.completedTitle;
        footer.classList.remove("is-hidden");

        const skyRect = sky.getBoundingClientRect();
        setTimeout(() => {
          fx.burst(
            skyRect.left + skyRect.width / 2,
            skyRect.top + skyRect.height / 2,
            45,
            ["#ffd89b", "#f48ba1", "#fff6e5"]
          );
          sound.playBurst();
        }, 280);
      }
    }

    document.getElementById("btn-to-heartbeat").addEventListener("click", () => {
      sound.playSwipe();
      goToScene(3);
    });

    build();

    return {
      reset() {
        build();
      }
    };
  })();

  /* ========================================================================
     8. SCENE 4: PRESS & HOLD TO FILL THE HEART
     ======================================================================== */
  const heartbeatController = (() => {
    const btn = document.getElementById("heart-hold-btn");
    const ring = document.getElementById("heart-ring-progress");
    const core = document.getElementById("heart-core");
    const aura = document.getElementById("heart-aura");
    const percentEl = document.getElementById("heart-percent");
    const statusEl = document.getElementById("heart-status");

    const CIRCUMFERENCE = 2 * Math.PI * 96; // 603.19
    let progress = 0;
    let holding = false;
    let completed = false;
    let lastFrame = performance.now();
    let beatTimer = 0;
    let sparkTimer = 0;

    function startHold(e) {
      if (completed) return;
      if (e && e.pointerId !== undefined) {
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
      sound.ensure();
      holding = true;
      btn.classList.add("is-holding");
    }

    function stopHold() {
      if (!holding || completed) return;
      holding = false;
      btn.classList.remove("is-holding");
      if (progress > 0.06 && progress < 1) {
        statusEl.textContent = CFG.heartbeat.releasedEarly;
      }
    }

    btn.addEventListener("pointerdown", startHold);
    btn.addEventListener("pointerup", stopHold);
    btn.addEventListener("pointercancel", stopHold);
    btn.addEventListener("lostpointercapture", stopHold);
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
    btn.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });

    btn.addEventListener("keydown", (e) => {
      if ((e.key === " " || e.key === "Enter") && !e.repeat) {
        e.preventDefault();
        startHold();
      }
    });
    btn.addEventListener("keyup", (e) => {
      if (e.key === " " || e.key === "Enter") {
        stopHold();
      }
    });

    function tick(now) {
      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;

      if (currentScene === 3 && !completed) {
        if (holding) {
          progress = Math.min(1, progress + dt / 3.0);

          const msgs = CFG.heartbeat.holdingMessages || [];
          if (msgs.length) {
            const idx = Math.min(msgs.length - 1, Math.floor(progress * msgs.length));
            statusEl.textContent = msgs[idx];
          }

          // Rhythmic heartbeat sound & inward sparks
          const interval = 0.62 - progress * 0.28;
          beatTimer += dt;
          if (beatTimer >= interval) {
            beatTimer = 0;
            sound.playHeartbeat(progress);
          }

          sparkTimer += dt;
          if (sparkTimer >= 0.055) {
            sparkTimer = 0;
            const rect = btn.getBoundingClientRect();
            fx.emitAttractParticle(rect.left + rect.width / 2, rect.top + rect.height / 2);
          }

          if (progress >= 1) {
            finishHeart();
          }
        } else if (progress > 0) {
          progress = Math.max(0, progress - dt * 0.58);
          if (progress === 0 && statusEl.textContent === "") {
            statusEl.textContent = "Нажми и удерживай";
          }
        }

        // Update visual telemetry
        ring.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - progress));
        percentEl.textContent = `${Math.round(progress * 100)}%`;

        const beatPulse = holding
          ? Math.pow(0.5 + 0.5 * Math.sin(now * (0.008 + progress * 0.01)), 3) * (0.08 + progress * 0.1)
          : 0.025 * Math.sin(now * 0.003);
        const coreScale = 1 + progress * 0.24 + beatPulse;
        core.style.transform = `scale(${coreScale.toFixed(3)})`;

        aura.style.opacity = String((0.26 + progress * 0.68).toFixed(2));
        aura.style.transform = `translate(-50%, -56%) scale(${(0.8 + progress * 0.72).toFixed(3)})`;
      }

      requestAnimationFrame(tick);
    }

    function finishHeart() {
      completed = true;
      holding = false;
      btn.classList.remove("is-holding");
      ring.style.strokeDashoffset = "0";
      percentEl.textContent = "100%";
      core.style.transform = "scale(1.26)";
      statusEl.textContent = CFG.heartbeat.completedText;
      statusEl.classList.add("is-complete");

      const rect = btn.getBoundingClientRect();
      fx.burst(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
        56,
        ["#ffcf87", "#f2819b", "#fff4df", "#e65c7b"]
      );
      sound.playBurst();

      setTimeout(() => {
        if (currentScene === 3) {
          goToScene(4);
        }
      }, 1500);
    }

    requestAnimationFrame(tick);

    return {
      reset() {
        progress = 0;
        holding = false;
        completed = false;
        beatTimer = 0;
        ring.style.strokeDashoffset = String(CIRCUMFERENCE);
        percentEl.textContent = "0%";
        core.style.transform = "scale(1)";
        aura.style.opacity = "0.28";
        statusEl.classList.remove("is-complete");
        statusEl.textContent = "Нажми и удерживай";
      }
    };
  })();

  /* ========================================================================
     9. SCENE 5: FINAL LETTER + PULLABLE COUPON DECK
     ======================================================================== */
  const letterController = (() => {
    const paragraphsEl = document.getElementById("letter-paragraphs");
    const deckEl = document.getElementById("coupon-deck");
    const counterEl = document.getElementById("coupon-counter");
    const stampBtn = document.getElementById("btn-stamp-coupon");
    const nextBtn = document.getElementById("btn-next-coupon");

    const coupons = CFG.letter.coupons || [];
    let order = coupons.map((_, i) => i);
    let stamped = new Set();
    let animatingSwipe = false;

    function renderParagraphs() {
      paragraphsEl.innerHTML = "";
      (CFG.letter.paragraphs || []).forEach((text, i) => {
        const p = document.createElement("p");
        p.textContent = formatText(text);
        p.style.animationDelay = `${0.18 + i * 0.28}s`;
        paragraphsEl.appendChild(p);
      });
    }

    function updateCounter() {
      if (!coupons.length) return;
      const topIdx = order[0];
      counterEl.textContent = `Купон ${topIdx + 1} из ${coupons.length} · Забрано: ${stamped.size}`;
      stampBtn.textContent = stamped.has(topIdx) ? "Уже твой ♥" : "Забрать этот ♥";
    }

    function renderDeck() {
      deckEl.innerHTML = "";
      if (!coupons.length) return;

      // Render back-to-front up to 3 cards
      const visibleCount = Math.min(3, order.length);
      for (let pos = visibleCount - 1; pos >= 0; pos--) {
        const idx = order[pos];
        const data = coupons[idx];
        const card = document.createElement("div");
        card.className = "coupon-card";
        if (stamped.has(idx)) card.classList.add("is-stamped");

        const scale = 1 - pos * 0.045;
        const offsetY = pos * 10;
        const opacity = 1 - pos * 0.16;
        card.style.transform = `translateY(${offsetY}px) scale(${scale})`;
        card.style.opacity = String(opacity);
        card.style.zIndex = String(10 - pos);

        card.innerHTML = `
          <span class="coupon-card__stamp">Принято ♥</span>
          <span class="coupon-card__tag"></span>
          <h4 class="coupon-card__title"></h4>
          <p class="coupon-card__text"></p>
        `;
        card.querySelector(".coupon-card__tag").textContent = data.tag;
        card.querySelector(".coupon-card__title").textContent = data.title;
        card.querySelector(".coupon-card__text").textContent = formatText(data.text);

        if (pos === 0) {
          attachCardDrag(card);
        }

        deckEl.appendChild(card);
      }

      updateCounter();
    }

    function attachCardDrag(card) {
      let tracking = false;
      let horizontalLocked = false;
      let startX = 0;
      let startY = 0;
      let dx = 0;

      card.addEventListener("pointerdown", (e) => {
        if (animatingSwipe) return;
        sound.ensure();
        tracking = true;
        horizontalLocked = false;
        startX = e.clientX;
        startY = e.clientY;
        dx = 0;
      });

      card.addEventListener("pointermove", (e) => {
        if (!tracking) return;
        const moveX = e.clientX - startX;
        const moveY = e.clientY - startY;

        if (!horizontalLocked) {
          // Let vertical scroll pass through naturally on iPhone
          if (Math.abs(moveY) > 12 && Math.abs(moveY) > Math.abs(moveX)) {
            tracking = false;
            return;
          }
          if (Math.abs(moveX) > 8 && Math.abs(moveX) > Math.abs(moveY)) {
            horizontalLocked = true;
            card.classList.add("is-dragging");
            try {
              card.setPointerCapture(e.pointerId);
            } catch (_) {}
          } else {
            return;
          }
        }

        dx = moveX;
        const dy = moveY * 0.2;
        const rot = dx * 0.06;
        card.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg)`;
      });

      const end = () => {
        if (!tracking && !horizontalLocked) return;
        const wasLocked = horizontalLocked;
        tracking = false;
        horizontalLocked = false;
        card.classList.remove("is-dragging");
        if (wasLocked && Math.abs(dx) > 72) {
          flingTopCard(dx > 0 ? 1 : -1);
        } else if (wasLocked) {
          card.style.transform = "translateY(0) scale(1)";
        }
      };

      card.addEventListener("pointerup", end);
      card.addEventListener("pointercancel", end);
    }

    function flingTopCard(dir = 1) {
      if (animatingSwipe || coupons.length <= 1) return;
      animatingSwipe = true;
      const topCard = deckEl.lastElementChild;
      if (topCard) {
        topCard.style.transform = `translate(${dir * 380}px, -24px) rotate(${dir * 18}deg)`;
        topCard.style.opacity = "0";
      }
      sound.playSwipe();

      const rect = deckEl.getBoundingClientRect();
      fx.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, 12);

      setTimeout(() => {
        const first = order.shift();
        order.push(first);
        animatingSwipe = false;
        renderDeck();
      }, 280);
    }

    nextBtn.addEventListener("click", () => flingTopCard(1));

    stampBtn.addEventListener("click", () => {
      if (!coupons.length) return;
      const topIdx = order[0];
      if (!stamped.has(topIdx)) {
        stamped.add(topIdx);
        sound.playStamp();
        const rect = deckEl.getBoundingClientRect();
        fx.burst(rect.left + rect.width * 0.72, rect.top + 36, 18);
      } else {
        stamped.delete(topIdx);
      }
      const topCard = deckEl.lastElementChild;
      if (topCard) {
        topCard.classList.toggle("is-stamped", stamped.has(topIdx));
      }
      updateCounter();
    });

    document.getElementById("btn-replay").addEventListener("click", () => {
      sound.playOpenEnvelope();
      maxUnlocked = 0;
      envelopeController.reset();
      scratchController.reset();
      constellationController.reset();
      heartbeatController.reset();
      stamped.clear();
      order = coupons.map((_, i) => i);
      renderDeck();
      goToScene(0);
    });

    renderParagraphs();
    renderDeck();

    return {
      triggerReveal() {
        renderParagraphs();
      }
    };
  })();

  /* ========================================================================
     10. BOOTSTRAP
     ======================================================================== */
  hydrateContent();
  goToScene(0);
})();

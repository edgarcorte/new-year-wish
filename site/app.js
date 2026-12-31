(function () {
  const { decodeWish, SENDER_NAME } = window.WishCodec;

  // ==================== URL Token Resolution & Base Path ====================
  // Capture site root BEFORE history.replaceState rewrites the URL to /w/<token>!
  const SITE_ROOT = window.location.href
    .split("#")[0]
    .split("?")[0]
    .replace(/\/w\/[A-Za-z0-9_-]+\/?$/, "/")
    .replace(/\/index\.html$/, "/");

  function resolveToken() {
    const url = new URL(window.location.href);
    const qToken = url.searchParams.get("w");
    if (qToken) {
      if (url.protocol !== "file:") {
        const base = url.pathname.replace(/\/index\.html$/, "").replace(/\/+$/, "");
        window.history.replaceState(null, "", `${base}/w/${encodeURIComponent(qToken)}`);
      }
      return qToken;
    }
    const m = url.pathname.match(/\/w\/([A-Za-z0-9_-]+)/);
    if (m) return m[1];
    if (url.hash && url.hash.length > 5) {
      return url.hash.replace(/^#\/?w?\/?/, "");
    }
    return null;
  }

  // ==================== Lightweight Audio Controller ====================
  class AudioEngine {
    constructor() {
      this.muted = false;
      this.el = new Audio(SITE_ROOT + "media/newyear.mp3");
      this.el.loop = true;
      this.el.preload = "auto";
      this.el.volume = 0.76;
      this.hasFile = true;
      this.el.addEventListener("error", () => { this.hasFile = false; });
      this.ctx = null;
      this.padTimer = null;
    }
    unlock() {
      if (this.hasFile) {
        this.el.currentTime = 0;
        this.el.play().catch(() => {
          this.hasFile = false;
          this.startChimeAmbient();
        });
      } else {
        this.startChimeAmbient();
      }
    }
    startChimeAmbient() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const notes = [261.63, 329.63, 392.0, 493.88, 523.25, 659.25];
      let step = 0;
      const playTone = (freq, dur, vol) => {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = "sine";
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(vol, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        o.connect(g).connect(this.ctx.destination);
        o.start(now);
        o.stop(now + dur + 0.05);
      };
      this.padTimer = setInterval(() => {
        if (this.muted) return;
        playTone(notes[step % notes.length], 2.2, 0.032);
        step++;
      }, 1150);
    }
    boom() {
      if (this.muted) return;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      const now = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(112, now);
      o.frequency.exponentialRampToValueAtTime(34, now + 0.28);
      g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      o.connect(g).connect(this.ctx.destination);
      o.start(now);
      o.stop(now + 0.34);
    }
    setMuted(m) {
      this.muted = m;
      this.el.muted = m;
      if (this.ctx) {
        if (m) this.ctx.suspend().catch(() => {});
        else this.ctx.resume().catch(() => {});
      }
    }
    restart() {
      if (this.hasFile) {
        this.el.currentTime = 0;
        if (!this.muted) this.el.play().catch(() => {});
      }
    }
  }

  // ==================== Fort Kochi Midnight 60fps Canvas Overlay ====================
  const FW_PALETTES = [
    ["#fff6cc", "#ffd46a", "#f0a030"],
    ["#ffe4d8", "#ff8260", "#e64848"],
    ["#e0f8ff", "#6cd4ff", "#ffd46a"],
    ["#fff0f8", "#ff8cc8", "#ffe08a"],
    ["#e6ffec", "#68e29b", "#ffd86b"],
  ];

  class FortKochiOverlay {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.audio = audio;
      this.hasVideoBg = true;
      this.t = 0;
      this.rockets = [];
      this.sparks = [];
      this.stars = [];
      this.embers = [];
      this.resize();
      this.seed();
      window.addEventListener("resize", () => this.resize());
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.horizonY = this.h * 0.72;
    }

    seed() {
      this.stars = Array.from({ length: 65 }, (_, i) => ({
        x: Math.random(),
        y: Math.random() * 0.56,
        r: 0.55 + Math.random() * 1.15,
        tw: Math.random() * Math.PI * 2,
        sp: 1.4 + Math.random() * 2.5,
        warm: i % 3 === 0,
      }));
      this.embers = Array.from({ length: 18 }, () => ({
        x: 0.08 + Math.random() * 0.14,
        y: 0.52 + Math.random() * 0.22,
        vy: 0.025 + Math.random() * 0.04,
        sway: Math.random() * Math.PI * 2,
        r: 0.9 + Math.random() * 1.4,
      }));
    }

    launchFirework(targetXNorm, targetYNorm, loud) {
      const startX = targetXNorm * this.w + (Math.random() - 0.5) * 36;
      const tx = targetXNorm * this.w;
      const ty = targetYNorm * this.h;
      const pal = FW_PALETTES[Math.floor(Math.random() * FW_PALETTES.length)];
      this.rockets.push({
        x: startX,
        y: this.horizonY - 2,
        tx,
        ty,
        age: 0,
        dur: 0.56 + Math.random() * 0.22,
        pal,
        loud: loud !== false,
      });
    }

    explode(x, y, pal, loud) {
      if (loud) this.audio.boom();
      const count = 48 + Math.floor(Math.random() * 24);
      const ring = Math.random() < 0.35;
      for (let i = 0; i < count; i++) {
        const a = ring ? (i / count) * Math.PI * 2 : Math.random() * Math.PI * 2;
        const spd = ring ? 115 + (Math.random() - 0.5) * 26 : 38 + Math.random() * 150;
        this.sparks.push({
          x, y, px: x, py: y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 12,
          age: 0,
          life: 0.95 + Math.random() * 0.85,
          r: 1.5 + Math.random() * 1.8,
          col: pal[i % pal.length],
        });
      }
      this.sparks.push({
        x, y, px: x, py: y, vx: 0, vy: 0, age: 0, life: 0.28, r: 52, col: pal[0], flash: true,
      });
    }

    tick(dt) {
      this.t += dt;
      const ctx = this.ctx;
      const W = this.w;
      const H = this.h;
      const hy = this.horizonY;

      if (this.hasVideoBg) {
        ctx.clearRect(0, 0, W, H);
      } else {
        // Fallback sky + sea if video is ever unavailable
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, "#020616");
        g.addColorStop(0.55, "#0b1f48");
        g.addColorStop(0.72, "#192d5a");
        g.addColorStop(0.73, "#061530");
        g.addColorStop(1, "#020714");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      // 1. Subtle micro-twinkling stars in upper dark sky
      for (const s of this.stars) {
        const a = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(this.t * s.sp + s.tw), 2);
        ctx.fillStyle = s.warm
          ? `rgba(255, 240, 198, ${(a * 0.65).toFixed(3)})`
          : `rgba(220, 238, 255, ${(a * 0.55).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Warm rising embers from the Fort Kochi shoreline bonfire (left side)
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const e of this.embers) {
        e.y -= e.vy * dt;
        if (e.y < 0.34) {
          e.y = 0.73;
          e.x = 0.08 + Math.random() * 0.12;
        }
        const ex = e.x * W + Math.sin(this.t * 1.4 + e.sway) * 14;
        const ey = e.y * H;
        const fade = Math.max(0, Math.min(1, (e.y - 0.34) / 0.18));
        ctx.fillStyle = `rgba(255, 190, 92, ${(fade * 0.72).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, e.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Ascending Firework Rockets
      const nextRockets = [];
      for (const r of this.rockets) {
        r.age += dt;
        const u = Math.min(1, r.age / r.dur);
        const ease = 1 - Math.pow(1 - u, 2.2);
        const rx = r.x + (r.tx - r.x) * ease;
        const ry = (hy - 2) + (r.ty - (hy - 2)) * ease;
        ctx.fillStyle = r.pal[0];
        ctx.beginPath();
        ctx.arc(rx, ry, 2.4, 0, Math.PI * 2);
        ctx.fill();
        if (u >= 1) this.explode(r.tx, r.ty, r.pal, r.loud);
        else nextRockets.push(r);
      }
      this.rockets = nextRockets;

      // 4. Firework Sparks + shimmering Arabian Sea water reflections!
      const keepSparks = [];
      for (const sp of this.sparks) {
        sp.age += dt;
        if (sp.age >= sp.life) continue;
        keepSparks.push(sp);
        const u = sp.age / sp.life;
        const alpha = Math.pow(1 - u, 1.4);
        if (sp.flash) {
          const fg = ctx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, sp.r * (0.7 + u));
          fg.addColorStop(0, `rgba(255, 248, 220, ${(alpha * 0.55).toFixed(3)})`);
          fg.addColorStop(1, "rgba(255, 185, 76, 0)");
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r * (0.7 + u), 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        sp.px = sp.x;
        sp.py = sp.y;
        sp.vx *= 0.972;
        sp.vy = sp.vy * 0.972 + 54 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;

        ctx.strokeStyle = sp.col;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = sp.r * (1 - u * 0.45);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sp.px, sp.py);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();

        // Mirror spark shimmer onto the dark sea below
        const ry = hy + (hy - sp.y) * 0.36 + Math.sin(this.t * 4.2 + sp.x * 0.04) * 2.5;
        if (ry > hy + 4 && ry < H - 8) {
          ctx.globalAlpha = alpha * 0.30;
          ctx.fillStyle = sp.col;
          ctx.fillRect(sp.x - 2, ry, 6 + Math.random() * 6, 2);
        }
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      this.sparks = keepSparks;
    }
  }

  // ==================== Main Experience Orchestrator ====================
  function init() {
    const token = resolveToken();
    const wish = token ? decodeWish(token) : null;
    const recipient = wish ? wish.name : "";
    const personalMsg = wish ? wish.message : "";

    const introBackdrop = document.getElementById("introBackdrop");
    const introHeading = document.getElementById("introHeading");
    const openBtn = document.getElementById("openBtn");
    const bgPlate = document.getElementById("bgPlate");
    const canvas = document.getElementById("sceneCanvas");
    const skyScrim = document.getElementById("skyScrim");

    const beatLine = document.getElementById("beatLine");
    const countdownNum = document.getElementById("countdownNum");
    const yearFlip = document.getElementById("yearFlip");
    const yearOld = document.getElementById("yearOld");
    const yearNew = document.getElementById("yearNew");

    const dearLine = document.getElementById("dearLine");
    const mainWish = document.getElementById("mainWish");
    const messageCard = document.getElementById("messageCard");
    const messageText = document.getElementById("messageText");
    const fromLine = document.getElementById("fromLine");
    const tapHint = document.getElementById("tapHint");

    const muteBtn = document.getElementById("muteBtn");
    const muteIcon = document.getElementById("muteIcon");
    const skipBtn = document.getElementById("skipBtn");
    const bottomActions = document.getElementById("bottomActions");
    const replayBtn = document.getElementById("replayBtn");
    const songCredit = document.getElementById("songCredit");

    // Populate personalized copy safely (XSS-proof)
    if (recipient) {
      introHeading.textContent = "";
      const hi = document.createElement("span");
      hi.className = "recipient-highlight";
      hi.textContent = recipient;
      introHeading.appendChild(hi);
      introHeading.appendChild(document.createTextNode(`, ${SENDER_NAME} sent you a New Year wish ✨`));
      dearLine.textContent = `Dear ${recipient},`;
      document.title = `For ${recipient} · Happy New Year 2027 from ${SENDER_NAME}`;
    } else {
      introHeading.textContent = `${SENDER_NAME} sent you a New Year wish ✨`;
      dearLine.textContent = "";
    }
    if (personalMsg) {
      messageText.textContent = personalMsg;
      messageCard.classList.remove("hidden");
    }
    fromLine.textContent = `— from ${SENDER_NAME}`;

    const audio = new AudioEngine();
    const scene = new FortKochiOverlay(canvas, audio);

    bgPlate.addEventListener("error", () => {
      bgPlate.classList.remove("ready");
      scene.hasVideoBg = false;
    });

    let started = false;
    let elapsed = 0;
    let inFinale = false;
    let autoFwTimer = 0;
    let lastCountShown = -1;
    let beatIdx = -1;
    let flipped = false;
    let finaleTriggered = false;
    let lastNow = performance.now();

    const BEATS = [
      { s: 0.4, e: 4.5, text: "As the sea cools over Fort Kochi tonight…" },
      { s: 4.9, e: 9.0, text: "We leave 2026 glowing behind us." },
      { s: 9.4, e: 12.8, text: "Here’s to brighter mornings & bolder dreams…" },
    ];

    function updateMuteIcon(m) {
      muteIcon.innerHTML = m
        ? '<path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
        : '<path d="M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    }
    updateMuteIcon(false);

    function showFinale() {
      if (finaleTriggered) return;
      finaleTriggered = true;
      inFinale = true;
      beatLine.classList.remove("visible");
      countdownNum.classList.remove("pop", "fade");
      yearFlip.classList.remove("active");
      skipBtn.classList.remove("visible");
      skyScrim.classList.add("visible");

      scene.launchFirework(0.24, 0.25, true);
      setTimeout(() => scene.launchFirework(0.76, 0.22, true), 260);
      setTimeout(() => scene.launchFirework(0.50, 0.17, true), 520);

      if (recipient) dearLine.classList.add("visible");
      mainWish.classList.add("visible");
      setTimeout(() => {
        if (personalMsg) messageCard.classList.add("visible");
        fromLine.classList.add("visible");
      }, 680);
      setTimeout(() => {
        bottomActions.classList.add("visible");
        tapHint.classList.add("visible");
      }, 1450);
    }

    function resetExperience() {
      elapsed = 0;
      inFinale = false;
      finaleTriggered = false;
      flipped = false;
      lastCountShown = -1;
      beatIdx = -1;
      autoFwTimer = 0;

      beatLine.classList.remove("visible");
      countdownNum.classList.remove("pop", "fade");
      yearFlip.classList.remove("active");
      yearOld.classList.remove("out");
      yearNew.classList.remove("in");
      skyScrim.classList.remove("visible");
      dearLine.classList.remove("visible");
      mainWish.classList.remove("visible");
      messageCard.classList.remove("visible");
      fromLine.classList.remove("visible");
      bottomActions.classList.remove("visible");
      tapHint.classList.remove("visible");
      audio.restart();
    }

    function loop(now) {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      scene.tick(dt);

      if (started) {
        elapsed += dt;

        if (!inFinale) {
          if (elapsed > 2.0 && elapsed < 15.8) skipBtn.classList.add("visible");
          else skipBtn.classList.remove("visible");

          let activeBeat = -1;
          for (let i = 0; i < BEATS.length; i++) {
            if (elapsed >= BEATS[i].s && elapsed < BEATS[i].e) {
              activeBeat = i;
              break;
            }
          }
          if (activeBeat !== beatIdx) {
            beatIdx = activeBeat;
            if (activeBeat >= 0) {
              beatLine.textContent = BEATS[activeBeat].text;
              beatLine.classList.add("visible");
            } else {
              beatLine.classList.remove("visible");
            }
          }

          if (elapsed >= 13.0 && elapsed < 16.0) {
            const n = 3 - Math.floor(elapsed - 13.0);
            if (n !== lastCountShown && n >= 1) {
              lastCountShown = n;
              countdownNum.textContent = String(n);
              countdownNum.classList.remove("fade");
              void countdownNum.offsetWidth;
              countdownNum.classList.add("pop");
              scene.launchFirework(0.2 + Math.random() * 0.6, 0.24 + Math.random() * 0.22, false);
            }
          } else if (elapsed >= 16.0 && lastCountShown !== 0) {
            lastCountShown = 0;
            countdownNum.classList.remove("pop");
            countdownNum.classList.add("fade");
          }

          if (elapsed >= 16.1 && elapsed < 18.9) {
            yearFlip.classList.add("active");
            if (elapsed >= 16.85 && !flipped) {
              flipped = true;
              yearOld.classList.add("out");
              yearNew.classList.add("in");
              scene.launchFirework(0.50, 0.22, true);
            }
          }

          if (elapsed >= 18.9) showFinale();
        } else {
          autoFwTimer += dt;
          if (autoFwTimer > 1.85) {
            autoFwTimer = 0;
            scene.launchFirework(0.14 + Math.random() * 0.72, 0.14 + Math.random() * 0.30, Math.random() < 0.5);
          }
        }
      }

      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    openBtn.addEventListener("click", () => {
      if (started) return;
      started = true;
      audio.unlock();
      bgPlate.play().catch(() => {});
      introBackdrop.classList.add("hidden");
      muteBtn.classList.add("visible");
      songCredit.classList.add("visible");
      scene.launchFirework(0.74, 0.26, false);
    });

    canvas.addEventListener("pointerdown", (e) => {
      if (!started) return;
      const nx = Math.max(0.08, Math.min(0.92, e.clientX / window.innerWidth));
      const ny = Math.max(0.10, Math.min(0.58, e.clientY / window.innerHeight));
      scene.launchFirework(nx, ny, true);
    });

    muteBtn.addEventListener("click", () => {
      const m = !audio.muted;
      audio.setMuted(m);
      updateMuteIcon(m);
    });

    skipBtn.addEventListener("click", () => showFinale());
    replayBtn.addEventListener("click", () => resetExperience());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

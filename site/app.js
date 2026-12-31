(function () {
  const { decodeWish, SENDER_NAME } = window.WishCodec;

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

  // ==================== Audio Controller (Sync Clock Source!) ====================
  class AudioEngine {
    constructor() {
      this.muted = false;
      this.el = new Audio(SITE_ROOT + "media/newyear.mp3");
      this.el.loop = true;
      this.el.preload = "auto";
      this.el.volume = 0.80;
      this.hasFile = true;
      this.playing = false;
      this.el.addEventListener("error", () => { this.hasFile = false; });
      this.ctx = null;
    }
    unlock() {
      this.playing = true;
      if (this.hasFile) {
        this.el.currentTime = 0;
        this.el.play().catch(() => { this.hasFile = false; });
      }
    }
    /** Returns the EXACT song playback time in seconds when MP3 is active! */
    getSongTime(fallbackElapsed) {
      if (this.hasFile && this.playing && !isNaN(this.el.currentTime) && this.el.currentTime > 0.01) {
        return this.el.currentTime;
      }
      return fallbackElapsed;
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
      g.gain.setValueAtTime(0.045, now);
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

  // ==================== Rich 2D Animated Fort Kochi Layer (60fps!) ====================
  const FW_PALETTES = [
    ["#fff6cc", "#ffd46a", "#f0a030"],
    ["#ffe4d8", "#ff8260", "#e64848"],
    ["#e0f8ff", "#6cd4ff", "#ffd46a"],
    ["#fff0f8", "#ff8cc8", "#ffe08a"],
    ["#e6ffec", "#68e29b", "#ffd86b"],
  ];
  const CONFETTI_COLS = ["#ffd46a", "#fff3c2", "#ff7b5c", "#74d8ff", "#ff9cd2", "#7de6a6"];
  const BPM = 108.2;

  class FortKochi2DLayer {
    constructor(canvas, audio) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.audio = audio;
      this.hasVideoBg = true;
      this.t = 0;
      this.rockets = [];
      this.sparks = [];
      this.confetti = [];
      this.glints = [];
      this.shootingStars = [];
      this.lanterns = [];
      this.stars = [];
      this.embers = [];
      this.shockwaves = [];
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
      this.stars = Array.from({ length: 72 }, (_, i) => ({
        x: Math.random(),
        y: Math.random() * 0.56,
        r: 0.55 + Math.random() * 1.25,
        tw: Math.random() * Math.PI * 2,
        sp: 1.4 + Math.random() * 2.5,
        warm: i % 3 === 0,
      }));
      this.embers = Array.from({ length: 20 }, () => ({
        x: 0.08 + Math.random() * 0.14,
        y: 0.50 + Math.random() * 0.24,
        vy: 0.025 + Math.random() * 0.04,
        sway: Math.random() * Math.PI * 2,
        r: 0.9 + Math.random() * 1.5,
      }));
      // Animated 2D paper sky lanterns drifting upward in layered parallax depth!
      this.lanterns = Array.from({ length: 12 }, (_, i) => ({
        x: 0.06 + Math.random() * 0.88,
        y: 0.08 + Math.random() * 0.65,
        vy: 0.015 + Math.random() * 0.022,
        sway: Math.random() * Math.PI * 2,
        s: i < 4 ? 11 + Math.random() * 5 : 5.5 + Math.random() * 4.5, // foreground + midground
        alpha: i < 4 ? 0.90 : 0.68,
      }));
    }

    spawnShootingStar() {
      this.shootingStars.push({
        x: this.w * (0.12 + Math.random() * 0.45),
        y: this.h * (0.06 + Math.random() * 0.18),
        vx: this.w * 0.36,
        vy: this.h * 0.16,
        age: 0,
        life: 0.95,
      });
    }

    spawnShockwave(nx, ny, col) {
      this.shockwaves.push({ x: nx * this.w, y: ny * this.h, age: 0, life: 0.65, col: col || "#ffd86b" });
    }

    spawnConfettiBurst(count) {
      for (let i = 0; i < count; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
        const spd = 160 + Math.random() * 340;
        this.confetti.push({
          x: this.w * (0.28 + Math.random() * 0.44),
          y: this.h * 0.42,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          w: 6 + Math.random() * 6,
          h: 3 + Math.random() * 3,
          col: CONFETTI_COLS[i % CONFETTI_COLS.length],
          age: 0,
          life: 2.6 + Math.random() * 1.8,
        });
      }
    }

    spawnGlints(nx, ny, count) {
      for (let i = 0; i < count; i++) {
        this.glints.push({
          x: this.w * (nx + (Math.random() - 0.5) * 0.46),
          y: this.h * (ny + (Math.random() - 0.5) * 0.12),
          r: 2.5 + Math.random() * 4.2,
          age: 0,
          life: 0.65 + Math.random() * 0.85,
          gold: Math.random() < 0.8,
        });
      }
    }

    launchFirework(targetXNorm, targetYNorm, loud) {
      const startX = targetXNorm * this.w + (Math.random() - 0.5) * 34;
      const tx = targetXNorm * this.w;
      const ty = targetYNorm * this.h;
      const pal = FW_PALETTES[Math.floor(Math.random() * FW_PALETTES.length)];
      this.rockets.push({
        x: startX, y: this.horizonY - 2, tx, ty, age: 0, dur: 0.52 + Math.random() * 0.2, pal, loud: loud !== false,
      });
    }

    explode(x, y, pal, loud) {
      if (loud) this.audio.boom();
      const count = 48 + Math.floor(Math.random() * 24);
      const ring = Math.random() < 0.38;
      for (let i = 0; i < count; i++) {
        const a = ring ? (i / count) * Math.PI * 2 : Math.random() * Math.PI * 2;
        const spd = ring ? 115 + (Math.random() - 0.5) * 26 : 40 + Math.random() * 150;
        this.sparks.push({
          x, y, px: x, py: y,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 12,
          age: 0, life: 0.95 + Math.random() * 0.85, r: 1.6 + Math.random() * 1.9, col: pal[i % pal.length],
        });
      }
      this.sparks.push({ x, y, px: x, py: y, vx: 0, vy: 0, age: 0, life: 0.28, r: 54, col: pal[0], flash: true });
    }

    drawBunting(ctx, W, beatPulse) {
      // Animated warm fairy-light festoon draping across top-left and top-right edges!
      const drawArc = (x0, y0, cx, cy, x1, y1, bulbs) => {
        ctx.save();
        ctx.strokeStyle = "rgba(18, 22, 42, 0.82)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.stroke();
        for (let i = 1; i < bulbs; i++) {
          const u = i / bulbs;
          const s = 1 - u;
          const bx = s * s * x0 + 2 * s * u * cx + u * u * x1;
          const by = s * s * y0 + 2 * s * u * cy + u * u * y1 + 3;
          const warm = i % 2 === 0;
          const g = ctx.createRadialGradient(bx, by, 1, bx, by, 12 + beatPulse * 5);
          g.addColorStop(0, warm ? "rgba(255, 232, 148, 0.9)" : "rgba(255, 142, 102, 0.85)");
          g.addColorStop(1, "rgba(255, 180, 60, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(bx, by, 12 + beatPulse * 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = warm ? "#fff4c6" : "#ffc0a2";
          ctx.beginPath();
          ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };
      const sway = Math.sin(this.t * 1.1) * 4;
      drawArc(-10, 12, W * 0.14, 58 + sway, W * 0.30, -8, 9);
      drawArc(W * 0.70, -8, W * 0.86, 58 - sway, W + 10, 12, 9);
    }

    drawPalmCorner(ctx, x, y, len, side) {
      const sway = Math.sin(this.t * 0.85 + side) * 5;
      ctx.save();
      ctx.fillStyle = "#030712";
      const fronds = [-0.2, 0.25, 0.65, 1.05];
      for (const ang of fronds) {
        const a = side < 0 ? ang : Math.PI - ang;
        const ex = x + Math.cos(a) * len + sway;
        const ey = y + Math.sin(a) * len * 0.52 + 24;
        const mx = x + Math.cos(a) * len * 0.55;
        const my = y + Math.sin(a) * len * 0.48 - 18;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.quadraticCurveTo(mx, my + 18, x, y + 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    tick(dt, ambientGlints) {
      this.t += dt;
      const beatPulse = Math.pow(0.5 + 0.5 * Math.sin(this.t * (BPM / 60) * Math.PI * 2), 4);
      const ctx = this.ctx;
      const W = this.w;
      const H = this.h;
      const hy = this.horizonY;

      if (this.hasVideoBg) {
        ctx.clearRect(0, 0, W, H);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, "#020616"); g.addColorStop(0.55, "#0b1f48");
        g.addColorStop(0.72, "#192d5a"); g.addColorStop(1, "#020714");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      // 1. Twinkling sky stars
      for (const s of this.stars) {
        const a = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(this.t * s.sp + s.tw), 2);
        ctx.fillStyle = s.warm
          ? `rgba(255, 240, 198, ${(a * 0.65).toFixed(3)})`
          : `rgba(220, 238, 255, ${(a * 0.55).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Shooting stars
      this.shootingStars = this.shootingStars.filter((st) => {
        st.age += dt;
        if (st.age >= st.life) return false;
        const u = st.age / st.life;
        const px = st.x + st.vx * st.age;
        const py = st.y + st.vy * st.age;
        const tail = ctx.createLinearGradient(px, py, px - st.vx * 0.26, py - st.vy * 0.26);
        tail.addColorStop(0, `rgba(255, 248, 214, ${(1 - u).toFixed(3)})`);
        tail.addColorStop(1, "rgba(255, 224, 150, 0)");
        ctx.strokeStyle = tail;
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - st.vx * 0.26, py - st.vy * 0.26);
        ctx.stroke();
        return true;
      });

      // 3. Animated 2D Sky Lanterns with warm flickering inner flame!
      for (const l of this.lanterns) {
        l.y -= l.vy * dt;
        if (l.y < -0.06) {
          l.y = 0.72;
          l.x = 0.06 + Math.random() * 0.88;
        }
        const lx = l.x * W + Math.sin(this.t * 0.85 + l.sway) * 16;
        const ly = l.y * H;
        const fl = 0.86 + 0.14 * Math.sin(this.t * 4.2 + l.sway);
        ctx.save();
        ctx.globalAlpha = l.alpha;
        const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, l.s * 3.1 * fl);
        lg.addColorStop(0, "rgba(255, 224, 130, 0.78)");
        lg.addColorStop(0.4, "rgba(255, 138, 52, 0.24)");
        lg.addColorStop(1, "rgba(255, 110, 35, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, l.s * 3.1 * fl, 0, Math.PI * 2);
        ctx.fill();
        // Paper lantern body + dark base rim
        ctx.fillStyle = "#ffbc5e";
        ctx.strokeStyle = "#33190b";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(lx - l.s * 0.45, ly - l.s * 0.58, l.s * 0.90, l.s * 1.10, l.s * 0.24);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fff4bd";
        ctx.beginPath();
        ctx.arc(lx, ly + l.s * 0.26, l.s * 0.20 * fl, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Warm rising embers + shockwaves + rockets + fireworks + sea reflections
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const e of this.embers) {
        e.y -= e.vy * dt;
        if (e.y < 0.34) { e.y = 0.73; e.x = 0.08 + Math.random() * 0.12; }
        const ex = e.x * W + Math.sin(this.t * 1.4 + e.sway) * 14;
        const ey = e.y * H;
        const fade = Math.max(0, Math.min(1, (e.y - 0.34) / 0.18));
        ctx.fillStyle = `rgba(255, 190, 92, ${(fade * 0.72).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, e.r, 0, Math.PI * 2);
        ctx.fill();
      }

      this.shockwaves = this.shockwaves.filter((sw) => {
        sw.age += dt;
        if (sw.age >= sw.life) return false;
        const u = sw.age / sw.life;
        ctx.strokeStyle = sw.col;
        ctx.globalAlpha = (1 - u) * 0.75;
        ctx.lineWidth = 4 * (1 - u) + 1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, 40 + u * Math.min(W, H) * 0.30, 0, Math.PI * 2);
        ctx.stroke();
        return true;
      });
      ctx.globalAlpha = 1;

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

      const keepSparks = [];
      for (const sp of this.sparks) {
        sp.age += dt;
        if (sp.age >= sp.life) continue;
        keepSparks.push(sp);
        const u = sp.age / sp.life;
        const alpha = Math.pow(1 - u, 1.4);
        if (sp.flash) {
          const fg = ctx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, sp.r * (0.7 + u));
          fg.addColorStop(0, `rgba(255, 248, 220, ${(alpha * 0.52).toFixed(3)})`);
          fg.addColorStop(1, "rgba(255, 185, 76, 0)");
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r * (0.7 + u), 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        sp.px = sp.x; sp.py = sp.y;
        sp.vx *= 0.972; sp.vy = sp.vy * 0.972 + 54 * dt;
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        ctx.strokeStyle = sp.col;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = sp.r * (1 - u * 0.45);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sp.px, sp.py); ctx.lineTo(sp.x, sp.y);
        ctx.stroke();

        const ry = hy + (hy - sp.y) * 0.36 + Math.sin(this.t * 4.2 + sp.x * 0.04) * 2.5;
        if (ry > hy + 4 && ry < H - 8) {
          ctx.globalAlpha = alpha * 0.30;
          ctx.fillStyle = sp.col;
          ctx.fillRect(sp.x - 2, ry, 6 + Math.random() * 6, 2);
        }
      }

      // 4-point star glints over the Grand Wish title!
      if (ambientGlints && Math.random() < 0.22) {
        this.glints.push({
          x: W * (0.20 + Math.random() * 0.60),
          y: H * (0.08 + Math.random() * 0.28),
          r: 2.2 + Math.random() * 3.0, age: 0, life: 0.75 + Math.random() * 0.85, gold: Math.random() < 0.82,
        });
      }
      this.glints = this.glints.filter((gl) => {
        gl.age += dt;
        if (gl.age >= gl.life) return false;
        const s = gl.r * Math.sin(Math.PI * (gl.age / gl.life));
        ctx.globalAlpha = Math.sin(Math.PI * (gl.age / gl.life));
        ctx.fillStyle = gl.gold ? "#fff1b8" : "#ffffff";
        ctx.beginPath();
        ctx.moveTo(gl.x, gl.y - s * 2);
        ctx.quadraticCurveTo(gl.x, gl.y, gl.x + s * 2, gl.y);
        ctx.quadraticCurveTo(gl.x, gl.y, gl.x, gl.y + s * 2);
        ctx.quadraticCurveTo(gl.x, gl.y, gl.x - s * 2, gl.y);
        ctx.quadraticCurveTo(gl.x, gl.y, gl.x, gl.y - s * 2);
        ctx.fill();
        return true;
      });
      ctx.globalAlpha = 1;
      ctx.restore();
      this.sparks = keepSparks;

      // 5. Animated 2D celebration confetti ribbons
      this.confetti = this.confetti.filter((cf) => {
        cf.age += dt;
        if (cf.age >= cf.life || cf.y > H + 30) return false;
        cf.vx *= 0.985;
        cf.vy = cf.vy * 0.98 + 210 * dt;
        cf.x += cf.vx * dt + Math.sin(this.t * 4 + cf.rot) * 18 * dt;
        cf.y += cf.vy * dt;
        cf.rot += cf.vrot * dt;
        ctx.save();
        ctx.translate(cf.x, cf.y);
        ctx.rotate(cf.rot);
        ctx.globalAlpha = Math.max(0, 1 - cf.age / cf.life);
        ctx.fillStyle = cf.col;
        ctx.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
        ctx.restore();
        return true;
      });

      // 6. Swaying 2D foreground palm fronds & top-corner fairy-light bunting!
      this.drawPalmCorner(ctx, -6, H * 0.28, Math.min(W, H) * 0.17, -1);
      this.drawPalmCorner(ctx, W + 6, H * 0.22, Math.min(W, H) * 0.15, 1);
      this.drawBunting(ctx, W, beatPulse);
    }
  }

  // ==================== Song-Synced Timeline Orchestrator ====================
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
    const beatSub = document.getElementById("beatSub");
    const clockWrap = document.getElementById("clockWrap");
    const clockArc = document.getElementById("clockArc");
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
    const scene = new FortKochi2DLayer(canvas, audio);

    bgPlate.addEventListener("error", () => {
      bgPlate.classList.remove("ready");
      scene.hasVideoBg = false;
    });

    // EXACT vocal & beat timestamps verified directly from site/media/newyear.mp3!
    const BEATS = [
      { s: 0.4,  e: 4.3,  text: "Tonight, under Fort Kochi’s midnight sky…", sub: "" },
      { s: 4.5,  e: 12.6, text: "A brand new year begins to glow ✨", sub: "" },
      { s: 13.0, e: 21.4, text: "രാത്രി തിളങ്ങി തീരങ്ങളിൽ…", sub: "The night shines along the shores · A new year is arriving" },
      { s: 21.7, e: 29.6, text: "കഴിഞ്ഞ നാളുകൾക്ക് നന്ദി…", sub: "Thank you for 2026 · New dreams are waking up" },
      { s: 32.1, e: 34.4, text: "Hear the midnight chime…", sub: "" },
      { s: 34.5, e: 37.1, text: "Light up the sky…", sub: "" },
      { s: 37.2, e: 39.6, text: "It’s our time! ✨", sub: "" },
    ];
    const T_COUNT_START = 29.95; // "Three…"
    const T_COUNT_END   = 32.05; // "…One!"
    const T_CHORUS_DROP = 39.80; // "HAPPY NEW YEAR!"
    const T_YEAR_FLIP   = 44.10; // "2027 is here with light!"
    const T_NOTE_REVEAL = 48.60; // 2nd chorus hook -> Dear <Name>, note & Anto!

    let started = false;
    let fallbackElapsed = 0;
    let inFinale = false;
    let noteShown = false;
    let flipFired = false;
    let autoFwTimer = 0;
    let shootTimer = 0;
    let lastCountShown = -1;
    let beatIdx = -1;
    let lastNow = performance.now();

    function updateMuteIcon(m) {
      muteIcon.innerHTML = m
        ? '<path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
        : '<path d="M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    }
    updateMuteIcon(false);

    function revealNoteAndCredits() {
      if (noteShown) return;
      noteShown = true;
      if (personalMsg) messageCard.classList.add("visible");
      fromLine.classList.add("visible");
      bottomActions.classList.add("visible");
      tapHint.classList.add("visible");
    }

    function showFinale(jumpAudio) {
      if (inFinale) return;
      inFinale = true;
      if (jumpAudio && audio.hasFile) {
        audio.el.currentTime = T_CHORUS_DROP;
      }
      beatLine.classList.remove("visible");
      beatSub.classList.remove("visible");
      clockWrap.classList.remove("active");
      countdownNum.classList.remove("pop", "fade");
      yearFlip.classList.remove("active");
      skipBtn.classList.remove("visible");
      skyScrim.classList.add("visible");

      // Huge celebratory chorus drop volley + 2D confetti + shockwave + star glints!
      scene.spawnShockwave(0.50, 0.24, "#ffd46a");
      scene.spawnConfettiBurst(64);
      scene.spawnGlints(0.50, 0.22, 24);
      scene.launchFirework(0.20, 0.24, true);
      setTimeout(() => scene.launchFirework(0.80, 0.21, true), 220);
      setTimeout(() => scene.launchFirework(0.50, 0.16, true), 460);

      if (recipient) dearLine.classList.add("visible");
      mainWish.classList.add("visible");
      if (jumpAudio) setTimeout(revealNoteAndCredits, 950);
    }

    function resetExperience() {
      fallbackElapsed = 0;
      inFinale = false;
      noteShown = false;
      flipFired = false;
      lastCountShown = -1;
      beatIdx = -1;
      autoFwTimer = 0;

      beatLine.classList.remove("visible");
      beatSub.classList.remove("visible");
      clockWrap.classList.remove("active");
      clockArc.style.strokeDashoffset = "465";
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
      scene.tick(dt, inFinale);

      if (started) {
        fallbackElapsed += dt;
        const t = audio.getSongTime(fallbackElapsed);

        // Occasional 2D shooting stars during verses
        shootTimer += dt;
        if (!inFinale && shootTimer > 4.6) {
          shootTimer = 0;
          scene.spawnShootingStar();
        }

        if (!inFinale) {
          if (t > 2.2 && t < T_CHORUS_DROP - 1.0) skipBtn.classList.add("visible");
          else skipBtn.classList.remove("visible");

          // Lyric beats
          let activeBeat = -1;
          for (let i = 0; i < BEATS.length; i++) {
            if (t >= BEATS[i].s && t < BEATS[i].e) { activeBeat = i; break; }
          }
          if (activeBeat !== beatIdx) {
            beatIdx = activeBeat;
            if (activeBeat >= 0) {
              beatLine.textContent = BEATS[activeBeat].text;
              beatLine.classList.add("visible");
              if (BEATS[activeBeat].sub) {
                beatSub.textContent = BEATS[activeBeat].sub;
                beatSub.classList.add("visible");
              } else {
                beatSub.classList.remove("visible");
              }
            } else {
              beatLine.classList.remove("visible");
              beatSub.classList.remove("visible");
            }
          }

          // EXACT SONG-SYNCED 3… 2… 1… MIDNIGHT CLOCK COUNTDOWN (29.95s -> 32.05s)!
          if (t >= T_COUNT_START && t < T_COUNT_END) {
            clockWrap.classList.add("active");
            const prog = (t - T_COUNT_START) / (T_COUNT_END - T_COUNT_START);
            clockArc.style.strokeDashoffset = String(Math.round(465 * (1 - prog)));
            const n = 3 - Math.min(2, Math.floor(prog * 3));
            if (n !== lastCountShown) {
              lastCountShown = n;
              countdownNum.textContent = String(n);
              countdownNum.classList.remove("fade");
              void countdownNum.offsetWidth;
              countdownNum.classList.add("pop");
              scene.spawnShockwave(0.50, 0.36, n === 1 ? "#ff9260" : "#ffd46a");
              scene.launchFirework(0.22 + (3 - n) * 0.28, 0.25, false);
            }
          } else if (t >= T_COUNT_END && lastCountShown !== 0) {
            lastCountShown = 0;
            clockArc.style.strokeDashoffset = "0";
            countdownNum.classList.remove("pop");
            countdownNum.classList.add("fade");
            setTimeout(() => clockWrap.classList.remove("active"), 380);
          }

          // Subtle beat-fireworks rising through "Light up the sky / It's our time!" (34.5s -> 39.5s)
          if (t >= 34.5 && t < T_CHORUS_DROP) {
            autoFwTimer += dt;
            if (autoFwTimer > 1.15) {
              autoFwTimer = 0;
              scene.launchFirework(0.18 + Math.random() * 0.64, 0.16 + Math.random() * 0.24, false);
            }
          }

          // EXACT CHORUS DROP ("HAPPY NEW YEAR!" at 39.80s!)
          if (t >= T_CHORUS_DROP) {
            showFinale(false);
          }
        } else {
          // On "2027 is here with light!" (44.10s) trigger a second golden shockwave + confetti!
          if (!flipFired && t >= T_YEAR_FLIP) {
            flipFired = true;
            scene.spawnShockwave(0.50, 0.28, "#fff2b2");
            scene.spawnConfettiBurst(42);
            scene.launchFirework(0.32, 0.18, true);
            scene.launchFirework(0.68, 0.18, true);
          }
          // Reveal personal message card & "— from Anto" right on 2nd chorus hook (48.6s)!
          if (!noteShown && t >= T_NOTE_REVEAL) {
            revealNoteAndCredits();
          }
          // Lively celebratory fireworks cadence through finale loop
          autoFwTimer += dt;
          if (autoFwTimer > 1.65) {
            autoFwTimer = 0;
            scene.launchFirework(0.12 + Math.random() * 0.76, 0.14 + Math.random() * 0.30, Math.random() < 0.55);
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
      scene.spawnShootingStar();
      scene.launchFirework(0.76, 0.28, false);
    });

    canvas.addEventListener("pointerdown", (e) => {
      if (!started) return;
      const nx = Math.max(0.08, Math.min(0.92, e.clientX / window.innerWidth));
      const ny = Math.max(0.10, Math.min(0.58, e.clientY / window.innerHeight));
      scene.launchFirework(nx, ny, true);
      scene.spawnGlints(nx, ny, 8);
    });

    muteBtn.addEventListener("click", () => {
      const m = !audio.muted;
      audio.setMuted(m);
      updateMuteIcon(m);
    });

    skipBtn.addEventListener("click", () => showFinale(true));
    replayBtn.addEventListener("click", () => resetExperience());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

(function () {
  "use strict";

  // Capture site root BEFORE any URL manipulation so relative paths never break under /w/<token>
  const SITE_ROOT = window.location.href.split(/[?#]/)[0].replace(/\/w\/[^/]*\/?$/, "/").replace(/\/[^/]*\.html?$/i, "/");

  const COUNTDOWN_START = 29.95;
  const COUNTDOWN_END = 32.05;
  const CHORUS_DROP = 39.8;
  const PERSONAL_REVEAL = 44.6;
  const RING_CIRCUMFERENCE = 2 * Math.PI * 56; // 351.86

  const video = document.getElementById("storyVideo");
  const startOverlay = document.getElementById("startOverlay");
  const startFor = document.getElementById("startFor");
  const playBtn = document.getElementById("playBtn");
  const hudBar = document.getElementById("hudBar");
  const replayBtn = document.getElementById("replayBtn");
  const muteBtn = document.getElementById("muteBtn");
  const muteLabel = document.getElementById("muteLabel");
  const iconSoundOn = document.getElementById("iconSoundOn");
  const iconSoundOff = document.getElementById("iconSoundOff");

  const countdownWrap = document.getElementById("countdownWrap");
  const cdRing = document.getElementById("cdRing");
  const cdNum = document.getElementById("cdNum");
  const finaleScrim = document.getElementById("finaleScrim");
  const wishOverlay = document.getElementById("wishOverlay");
  const personalBlock = document.getElementById("personalBlock");
  const wishRecipient = document.getElementById("wishRecipient");
  const wishMessage = document.getElementById("wishMessage");
  const photoGallery = document.getElementById("photoGallery");

  let rafId = null;
  let started = false;
  let resetting = false;

  // Decode personalized link token from ?w= or /w/<token>
  function readToken() {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("w");
    if (q) return q;
    const m = window.location.pathname.match(/\/w\/([A-Za-z0-9_-]+)/);
    return m ? m[1] : "";
  }

  function applyPersonalization() {
    const token = readToken();
    const codec = window.WishCodec;
    const wish = token && codec ? codec.decodeWish(token) : null;

    if (wish && wish.name) {
      startFor.textContent = `For ${wish.name}`;
      startFor.classList.remove("hidden");
      wishRecipient.textContent = `Dearest ${wish.name},`;
    } else {
      wishRecipient.textContent = "Wishing you & yours";
    }

    if (wish && wish.message) {
      wishMessage.textContent = wish.message;
    } else {
      wishMessage.textContent = "May 2027 bring bright mornings, warm laughter, and gentle new beginnings.";
    }

    // Phase 2: Optional single or multi personal keepsake Polaroids
    photoGallery.innerHTML = "";
    photoGallery.classList.add("hidden");
    photoGallery.classList.remove("multi");

    if (wish && wish.photo) {
      const slugs = wish.photo.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3);
      let loadedCount = 0;
      if (slugs.length > 1) photoGallery.classList.add("multi");

      slugs.forEach(function (slug) {
        const fig = document.createElement("figure");
        fig.className = "photo-card";
        const tape = document.createElement("span");
        tape.className = "photo-tape";
        tape.setAttribute("aria-hidden", "true");
        const img = document.createElement("img");
        img.alt = "Personal keepsake photo";
        img.onload = function () {
          loadedCount += 1;
          photoGallery.classList.remove("hidden");
          if (loadedCount > 1) photoGallery.classList.add("multi");
        };
        img.onerror = function () {
          fig.remove();
          if (!photoGallery.children.length) photoGallery.classList.add("hidden");
        };
        img.src = new URL(`photos/${slug}.jpg`, SITE_ROOT).href;
        fig.append(tape, img);
        photoGallery.appendChild(fig);
      });
    }
  }

  function updateMuteUI() {
    const muted = video.muted;
    iconSoundOn.classList.toggle("hidden", muted);
    iconSoundOff.classList.toggle("hidden", !muted);
    muteLabel.textContent = muted ? "Muted" : "Sound";
  }

  function syncOverlays() {
    // Guard against async currentTime reset on Replay
    if (resetting) {
      if (video.currentTime < 1.0) {
        resetting = false;
      } else {
        return;
      }
    }

    const t = video.currentTime || 0;

    // 1. Minimal countdown clock (29.95 -> 32.05s)
    if (t >= COUNTDOWN_START && t < COUNTDOWN_END) {
      const span = COUNTDOWN_END - COUNTDOWN_START;
      const local = t - COUNTDOWN_START;
      const progress = Math.max(0, Math.min(1, local / span));
      const num = progress < 0.34 ? "3" : progress < 0.67 ? "2" : "1";
      cdNum.textContent = num;
      cdRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * progress);
      countdownWrap.classList.add("visible");
    } else {
      countdownWrap.classList.remove("visible");
    }

    // 2. Final Greeting (39.80s+)
    const showWish = t >= CHORUS_DROP;
    wishOverlay.classList.toggle("visible", showWish);
    finaleScrim.classList.toggle("visible", showWish);

    // 3. Personalized note & Phase 2 photo (44.6s+)
    personalBlock.classList.toggle("visible", t >= PERSONAL_REVEAL);
  }

  function loop() {
    syncOverlays();
    rafId = window.requestAnimationFrame(loop);
  }

  function startExperience() {
    started = true;
    startOverlay.classList.add("hidden-fade");
    hudBar.classList.remove("hidden");
    video.muted = false;
    updateMuteUI();
    video.play().catch(function () {
      // Fallback if autoplay policy blocks unmuted playback
      video.muted = true;
      updateMuteUI();
      video.play().catch(function () {});
    });
    if (!rafId) loop();
  }

  function replayExperience() {
    resetting = true;
    countdownWrap.classList.remove("visible");
    wishOverlay.classList.remove("visible");
    finaleScrim.classList.remove("visible");
    personalBlock.classList.remove("visible");
    video.currentTime = 0;
    video.play().catch(function () {});
    if (!started) {
      started = true;
      startOverlay.classList.add("hidden-fade");
      hudBar.classList.remove("hidden");
    }
    if (!rafId) loop();
  }

  playBtn.addEventListener("click", startExperience);
  replayBtn.addEventListener("click", replayExperience);
  muteBtn.addEventListener("click", function () {
    video.muted = !video.muted;
    updateMuteUI();
  });

  video.addEventListener("ended", function () {
    // Hold final wish + personalized card visible cleanly
    wishOverlay.classList.add("visible");
    finaleScrim.classList.add("visible");
    personalBlock.classList.add("visible");
    countdownWrap.classList.remove("visible");
  });

  applyPersonalization();
  updateMuteUI();
})();

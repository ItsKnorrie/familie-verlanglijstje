import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, onSnapshot, doc, getDoc, setDoc, updateDoc, deleteDoc, query, orderBy, getDocs } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { mountAllDecor } from "./decor.js?v=14";

const firebaseConfig = {
  apiKey: "AIzaSyDz6Fd42QHT6dTX1vEmz32JJ7swB4VckRU",
  authDomain: "family-wishlist-3b8da.firebaseapp.com",
  projectId: "family-wishlist-3b8da",
  storageBucket: "family-wishlist-3b8da.firebasestorage.app",
  messagingSenderId: "309777941891",
  appId: "1:309777941891:web:08498ab2dd4bd9479322b6"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const wishesCollection = collection(db, "wishes");
const membersCollection = collection(db, "members");
const globalSettingsDoc = doc(db, "settings", "global");

const STANDAARD_LEDEN = ["mama", "atse", "jorre", "fenne"];
const VALID_THEMES = ["kerst", "sinterklaas", "algemeen"];
const LOCAL_STORAGE_KEY = "familie_verlanglijstje_items_v1";
const MIGRATED_FLAG_KEY = "familie_verlanglijstje_migrated_v1";
const MUSIC_MUTE_KEY = "familie_verlanglijstje_music_muted_v1";
const MUSIC_VOLUME_KEY = "familie_verlanglijstje_music_volume_v1";
const DEFAULT_MUSIC_FILE = "./kerstmuziek.mp3";
const FALLBACK_IMG = "https://placehold.co/400x300/222/fff?text=Cadeau";
const DEFAULT_FIRE_FILE = "./vuur.mp3";
const FIRE_VOLUME = 0.35;
const FIREPLACE_MUSIC_CAP = 0.03;

let gezinsleden = [...STANDAARD_LEDEN];
let currentUser = null, activeEditor = null, activeTheme = "kerst";
let secretSantaEnabled = false, mySecretSantaMatch = null, isMatchHidden = false, isAdminPageOpen = false;
let sortMode = "stars_desc", hideClaimedFilter = false;
let isBusy = false, editingWishId = null, editStarsValue = 3, isSigningIn = false;
let selectedStars = 3, uploadedImageDataUrl = "", allWishes = [];
let listeners = [];

// Kerst Namenrad, confetti, openhaard, knettergeluid & achtergrondmuziek state
let audioCtx = null;
let bgAudio = null;
let fireAudio = null;
let fireplaceActive = false;
let musicMuted = localStorage.getItem(MUSIC_MUTE_KEY) === "1";
let musicVolume = Math.max(0, Math.min(1, Number(localStorage.getItem(MUSIC_VOLUME_KEY) ?? 0.25) || 0.25));
let menuOpen = false;
let wheelAngle = 0;
let wheelSpinning = false;
let drawnNames = new Set();
let confettiParticles = [];
let confettiFrameId = null;

const $ = (id) => document.getElementById(id);
const esc = (t) => { const d = document.createElement("div"); d.textContent = t || ""; return d.innerHTML; };
const memberEmail = (m) => `${m}@wishlist.local`;
const clampStars = (v) => Math.max(1, Math.min(5, Number(v) || 3));
const normalizeUrl = (u) => {
  const c = (u || "").trim().replace(/^["']+|["']+$/g, "");
  return !c ? "" : /^(https?:\/\/|data:image\/)/i.test(c) ? c : `https://${c}`;
};

function resolveMemberFromUser(user) {
  if (!user?.email) return null;
  const e = user.email.toLowerCase().trim();
  return e.endsWith("@wishlist.local") ? e.split("@")[0].replace(/[^a-z0-9_-]/g, "") || null : null;
}

function updateStarPicker(containerSelector, val) {
  document.querySelectorAll(`${containerSelector} span`).forEach((s) => {
    s.classList.toggle("active", Number(s.dataset.val) <= val);
  });
}

function setMenuOpen(open) {
  menuOpen = Boolean(open);
  $("menuDropdown").classList.toggle("open", menuOpen);
  $("menuToggleBtn").classList.toggle("open", menuOpen);
  $("menuToggleBtn").setAttribute("aria-expanded", menuOpen ? "true" : "false");
}

function getAudioCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx?.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function playTickSound() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(840, ctx.currentTime);
  gain.gain.setValueAtTime(0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.055);
}

function playWinSound() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime + i * 0.095;
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.38);
  });
}

function ensureBgAudio() {
  if (!bgAudio) {
    bgAudio = new Audio(new URL(DEFAULT_MUSIC_FILE, import.meta.url).href);
    bgAudio.loop = true;
  }
  const targetVol = musicMuted ? 0 : (fireplaceActive ? Math.min(musicVolume, FIREPLACE_MUSIC_CAP) : musicVolume);
  bgAudio.volume = targetVol;
  return bgAudio;
}

function stopChristmasMusic() {
  if (bgAudio) {
    bgAudio.pause();
  }
}

function ensureFireAudio() {
  if (!fireAudio) {
    fireAudio = new Audio(new URL(DEFAULT_FIRE_FILE, import.meta.url).href);
    fireAudio.loop = true;
  }
  fireAudio.volume = FIRE_VOLUME;
  return fireAudio;
}

function startFireCrackle() {
  const audio = ensureFireAudio();
  audio.volume = FIRE_VOLUME;
  audio.play().catch(() => {});
}

function stopFireCrackle() {
  if (fireAudio) {
    fireAudio.pause();
    fireAudio.currentTime = 0;
  }
}

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.value = 950;
  bandpass.Q.value = 0.7;

  const highpass = ctx.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = 220;

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.22;

  source.connect(bandpass);
  bandpass.connect(highpass);
  highpass.connect(masterGain);
  masterGain.connect(ctx.destination);
  source.start();

  fireAudio = { source, masterGain };
}

function stopFireCrackle() {
  if (!fireAudio) return;
  try {
    fireAudio.source.stop();
    fireAudio.source.disconnect();
    fireAudio.masterGain.disconnect();
  } catch {}
  fireAudio = null;
}

function scheduleNextCarolNote() {
  if (musicMuted || activeTheme !== "kerst" || !currentUser) {
    stopChristmasMusic();
    return;
  }
  const audio = ensureBgAudio();
  audio.volume = fireplaceActive ? Math.min(musicVolume, 0.08) : musicVolume;
  audio.play().catch(() => {});
}

function syncMusicUI() {
  const show = Boolean(currentUser && activeTheme === "kerst");
  $("christmasMenuWrap").style.display = show ? "inline-flex" : "none";
  if (!show) setMenuOpen(false);
  const pct = Math.round(musicVolume * 100);
  $("musicVolumeSlider").value = String(pct);
  $("musicVolumeValue").textContent = musicMuted ? "0%" : `${pct}%`;
  $("musicMuteBtn").classList.toggle("muted", musicMuted);
  $("musicMuteBtn").textContent = musicMuted ? "🔇 Kerstmuziek uit" : "🔊 Kerstmuziek aan";

  const targetVol = musicMuted ? 0 : (fireplaceActive ? Math.min(musicVolume, 0.08) : musicVolume);
  if (bgAudio) bgAudio.volume = targetVol;
  if (show && !musicMuted) scheduleNextCarolNote();
  else stopChristmasMusic();
}

function initFireplaceEmbers() {
  $("embersLayer").innerHTML = Array.from({ length: 30 }, (_, i) =>
    `<span class="ember" style="left:${16 + ((i * 19) % 68)}%;width:${3 + (i % 4)}px;height:${3 + (i % 4)}px;animation-duration:${(3.0 + (i % 5) * 0.85).toFixed(1)}s;animation-delay:${(-(i % 7) * 0.55).toFixed(1)}s;"></span>`
  ).join("");
}

function openFireplace() {
  if (!currentUser || activeTheme !== "kerst") return;
  setMenuOpen(false);
  fireplaceActive = true;
  $("fireplaceModal").classList.add("open");
  startFireCrackle();
  syncMusicUI();
  if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}

function closeFireplace() {
  fireplaceActive = false;
  $("fireplaceModal").classList.remove("open");
  stopFireCrackle();
  syncMusicUI();
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

function launchConfetti() {
  const canvas = $("confettiCanvas");
  if (!canvas) return;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const colors = ["#ff4d4d", "#ffd166", "#06d6a0", "#4cc9f0", "#ffffff", "#f77f00"];
  confettiParticles = Array.from({ length: 160 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * canvas.height * 0.45,
    w: 8 + Math.random() * 10,
    h: 5 + Math.random() * 7,
    vx: (Math.random() - 0.5) * 4.2,
    vy: 2.6 + Math.random() * 4.8,
    rot: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.22,
    color: colors[Math.floor(Math.random() * colors.length)]
  }));
  canvas.classList.add("active");

  if (confettiFrameId) cancelAnimationFrame(confettiFrameId);
  const ctx = canvas.getContext("2d");

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    confettiParticles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vRot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    confettiParticles = confettiParticles.filter((p) => p.y < canvas.height + 30);
    if (confettiParticles.length) confettiFrameId = requestAnimationFrame(tick);
    else canvas.classList.remove("active");
  }
  confettiFrameId = requestAnimationFrame(tick);
}

function getListNames() {
  const fromLists = allWishes.map((w) => String(w.person || "").toLowerCase().trim()).filter(Boolean);
  return [...new Set([...gezinsleden, ...fromLists])];
}

function getRemainingNames() {
  const names = getListNames();
  drawnNames = new Set([...drawnNames].filter((n) => names.includes(n)));
  return names.filter((n) => !drawnNames.has(n));
}

function drawWheel() {
  const canvas = $("wheelCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const names = getListNames();
  const active = names.filter((n) => !drawnNames.has(n));
  const cx = canvas.width / 2, cy = canvas.height / 2, r = cx - 12;
  const palette = ["#d62828", "#1e6f50", "#c88a04", "#2b5b84", "#8c2d53", "#2d6a4f"];

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!active.length) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const slice = (Math.PI * 2) / active.length;
    const fontSize = active.length > 8 ? 22 : active.length > 5 ? 28 : 34;
    active.forEach((name, i) => {
      const start = wheelAngle + i * slice;
      const end = start + slice;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = palette[i % palette.length];
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + slice / 2);
      ctx.fillStyle = "#fff";
      ctx.font = `900 ${fontSize}px 'Segoe UI', sans-serif`;
      ctx.textAlign = "right";
      ctx.shadowColor = "rgba(0,0,0,0.6)";
      ctx.shadowBlur = 6;
      ctx.fillText(name, r - 24, fontSize * 0.35);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = "#fcbf49";
    ctx.fill();
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  $("wheelPool").innerHTML = names
    .map((n) => `<span class="wheel-chip${drawnNames.has(n) ? " done" : ""}">${esc(n)}</span>`)
    .join("");
}

function spinWheel() {
  if (wheelSpinning || activeTheme !== "kerst") return;
  let remaining = getRemainingNames();
  if (!remaining.length) {
    drawnNames.clear();
    remaining = getListNames();
  }
  if (!remaining.length) return;

  wheelSpinning = true;
  $("spinWheelBtn").disabled = true;
  $("wheelWinner").textContent = "";
  if (!musicMuted) scheduleNextCarolNote();

  const slice = (Math.PI * 2) / remaining.length;
  const winnerIdx = Math.floor(Math.random() * remaining.length);
  const pointerAngle = -Math.PI / 2;
  const targetCenter = pointerAngle - (winnerIdx + 0.5) * slice;
  const startAngle = wheelAngle;
  const normalizedDelta = ((targetCenter - startAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const totalDelta = Math.PI * 2 * 7 + normalizedDelta;
  const duration = 4000;
  const startTime = performance.now();
  let lastTickIdx = -1;

  function frame(now) {
    const p = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    wheelAngle = startAngle + totalDelta * eased;
    drawWheel();

    const tickIdx = Math.floor(((wheelAngle % (Math.PI * 2)) + Math.PI * 2) / slice);
    if (tickIdx !== lastTickIdx) {
      lastTickIdx = tickIdx;
      playTickSound();
    }

    if (p < 1) {
      requestAnimationFrame(frame);
      return;
    }

    const winner = remaining[winnerIdx];
    drawnNames.add(winner);
    playWinSound();
    launchConfetti();
    $("wheelWinner").textContent = `🎄 ${winner}!`;
    $("wheelStatus").textContent = getRemainingNames().length
      ? `${getRemainingNames().length} naam/namen over in deze ronde.`
      : "Iedereen is geweest — volgende draai start een nieuwe ronde!";
    drawWheel();
    wheelSpinning = false;
    $("spinWheelBtn").disabled = false;
  }

  requestAnimationFrame(frame);
}

function syncWheelButton() {
  const show = Boolean(currentUser && activeEditor && activeTheme === "kerst" && !isAdminPageOpen);
  $("openWheelBtn").style.display = show ? "flex" : "none";
  if (!show && !wheelSpinning) $("wheelModal").classList.remove("open");
}

function setAdminPage(open) {
  const canOpenAdmin = Boolean(currentUser && activeEditor === "jorre");
  isAdminPageOpen = Boolean(open && canOpenAdmin);
  $("adminPage").classList.toggle("open", isAdminPageOpen);
  $("openAdminPageBtn").classList.toggle("active-view", isAdminPageOpen);
  $("toolbarBox").classList.toggle("open", Boolean(currentUser && activeEditor) && !isAdminPageOpen);
  $("formBox").classList.toggle("open", Boolean(currentUser && activeEditor) && !isAdminPageOpen);
  syncSecretSantaUI();
  syncWheelButton();
  renderColumns();
}

function initEffects() {
  mountAllDecor();
  initFireplaceEmbers();
  const colors = ["red", "gold", "green", "blue"];
  $("lightsBar").innerHTML = Array.from({ length: Math.max(20, Math.floor(window.innerWidth / 45)) }, (_, i) =>
    `<span class="bulb ${colors[i % colors.length]}"></span>`).join("");

  $("snowContainer").innerHTML = Array.from({ length: 55 }, (_, i) =>
    `<span class="snowflake" style="left:${((i * 19) % 100 + (i % 7) * 0.4).toFixed(2)}%;width:${(i % 4) + 3}px;height:${(i % 4) + 3}px;animation-duration:${(7 + (i % 6) * 1.5).toFixed(1)}s;animation-delay:${(-(i % 10) * 1.2).toFixed(1)}s;opacity:${(0.45 + (i % 5) * 0.1).toFixed(2)};"></span>`).join("");

  $("pepernotenContainer").innerHTML = Array.from({ length: 45 }, (_, i) => {
    const sz = 10 + (i % 6) * 1.5;
    return `<span class="pepernoot" style="left:${((i * 23) % 100 + (i % 5) * 0.5).toFixed(2)}%;width:${sz.toFixed(1)}px;height:${(sz * 0.88).toFixed(1)}px;animation-duration:${(5.5 + (i % 6) * 1.1).toFixed(1)}s;animation-delay:${(-(i % 9) * 0.9).toFixed(1)}s;"></span>`;
  }).join("");

  const glyphs = ["✦", "✧", "★", "✨"];
  $("sparklesContainer").innerHTML = Array.from({ length: 36 }, (_, i) =>
    `<span class="sparkle-item" style="left:${(i * 29) % 98 + 1}%;top:${(i * 17) % 90 + 4}%;font-size:${11 + (i % 4) * 4}px;animation-duration:${(2.6 + (i % 5) * 0.7).toFixed(1)}s;animation-delay:${(-(i % 7) * 0.5).toFixed(1)}s;">${glyphs[i % glyphs.length]}</span>`).join("");

  const fly = () => {
    if (!document.body.classList.contains("theme-kerst")) return;
    const sleigh = $("sleighScene");
    sleigh.classList.remove("fly-now");
    void sleigh.offsetWidth;
    sleigh.classList.add("fly-now");
  };
  fly();
  setInterval(fly, 60000);
}

function applyTheme(theme) {
  activeTheme = VALID_THEMES.includes(theme) ? theme : "kerst";
  document.body.classList.remove("theme-kerst", "theme-sinterklaas", "theme-algemeen");
  document.body.classList.add(`theme-${activeTheme}`);
  $("pageTitle").textContent =
    activeTheme === "sinterklaas" ? "🎁 Familie Sinterklaas Verlanglijstje" :
    activeTheme === "algemeen" ? "✨ Familie Verlanglijstje" : "🎄 Familie Verlanglijstje";
  document.title = $("pageTitle").textContent.replace(/^[^\s]+\s/, "");

  const canEdit = Boolean(currentUser && activeEditor === "jorre" && !isBusy);
  document.querySelectorAll(".theme-option-btn").forEach((btn) => {
    const isAct = btn.dataset.theme === activeTheme;
    btn.classList.toggle("active", isAct);
    btn.querySelector(".theme-badge").style.display = isAct ? "inline-block" : "none";
    btn.disabled = !canEdit;
  });
  if (activeTheme !== "kerst") closeFireplace();
  syncWheelButton();
  syncMusicUI();
}

function renderAdminMembers() {
  $("adminMembersList").innerHTML = gezinsleden.map((m) =>
    `<span class="member-chip">${esc(m)}${!STANDAARD_LEDEN.includes(m) ? `<button type="button" data-rm="${esc(m)}">✕</button>` : ""}</span>`
  ).join("");

  $("adminMembersList").querySelectorAll("[data-rm]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!currentUser || activeEditor !== "jorre" || !confirm(`"${btn.dataset.rm}" verwijderen?`)) return;
      try { await deleteDoc(doc(db, "members", btn.dataset.rm)); }
      catch { alert("Kon lid niet verwijderen."); }
    });
  });

  const sel = $("deleteClaimedScopeSelect");
  const prev = sel.value;
  sel.innerHTML = '<option value="__all__">Iedereen (alle gezinsleden)</option>' +
    gezinsleden.map((m) => `<option value="${esc(m)}">Alleen ${esc(m)}</option>`).join("");
  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
}

function syncSecretSantaUI() {
  const showBanner = Boolean(currentUser && activeEditor && secretSantaEnabled && !isAdminPageOpen);
  $("santaBanner").classList.toggle("open", showBanner);

  const isJorre = Boolean(currentUser && activeEditor === "jorre");
  const canAdmin = isJorre && !isBusy;
  $("santaToggleBtn").disabled = !canAdmin;
  $("santaToggleBtn").classList.toggle("on", secretSantaEnabled);
  $("santaToggleBtn").textContent = secretSantaEnabled ? "Aan" : "Uit";
  $("santaToggleHint").textContent = secretSantaEnabled ? "Secret Santa is actief voor het hele gezin." : "Momenteel uitgeschakeld.";
  $("generateRoundBtn").disabled = !canAdmin;
  $("testSimBtn").disabled = !isJorre;
  $("resetSantaBtn").disabled = !canAdmin;

  if (!showBanner) return;
  if (mySecretSantaMatch) {
    $("santaMatchPill").style.display = "inline-flex";
    $("toggleHideMatchBtn").style.display = "inline-block";
    $("santaMatchPillText").textContent = isMatchHidden ? "Verborgen" : mySecretSantaMatch;
    $("toggleHideMatchBtn").textContent = isMatchHidden ? "👁️ Toon" : "🙈 Verberg";
    $("santaStatusText").textContent = "Alleen jij ziet wie jij hebt getrokken. De rest blijft geheim.";
    $("claimSantaBtn").textContent = "👀 Bekijk in animatie";
  } else {
    $("santaMatchPill").style.display = "none";
    $("toggleHideMatchBtn").style.display = "none";
    isMatchHidden = false;
    $("santaStatusText").textContent = "Wacht op de loting of klik om je toegewezen match te bekijken.";
    $("claimSantaBtn").textContent = "🎁 Ontvang mijn Secret Santa";
  }
  $("claimSantaBtn").disabled = isBusy;
}

async function updateGlobalSettings(patch) {
  if (!currentUser || activeEditor !== "jorre" || isBusy) return;
  isBusy = true;
  applyTheme(activeTheme);
  syncSecretSantaUI();
  try { await setDoc(globalSettingsDoc, patch, { merge: true }); }
  catch { alert("Kon instelling niet opslaan."); }
  finally { isBusy = false; applyTheme(activeTheme); syncSecretSantaUI(); }
}

function buildDerangement(participants) {
  if (participants.length < 2) throw new Error("Minimaal 2 gezinsleden nodig voor een loting.");
  const list = [...participants];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return Object.fromEntries(list.map((giver, i) => [giver, list[(i + 1) % list.length]]));
}

function openSantaDrawModal(matchName, instant) {
  $("santaDrawCloseBtn").disabled = true;
  $("santaDrawDesc").textContent = instant
    ? "Dit is jouw geheime Secret Santa match. Niemand anders kan dit zien."
    : "Jouw geheime match is zojuist getrokken.";
  $("santaDrawModal").classList.add("open");

  if (instant) {
    $("santaSlotName").textContent = matchName;
    $("santaSlotSub").textContent = "Jouw geheime match";
    $("santaDrawCloseBtn").disabled = false;
    return;
  }

  const pool = gezinsleden.filter((m) => m !== activeEditor);
  let ticks = 0;
  const timer = setInterval(() => {
    $("santaSlotName").textContent = pool[ticks % pool.length] || matchName;
    $("santaSlotName").classList.toggle("pulse");
    if (++ticks >= 22) {
      clearInterval(timer);
      $("santaSlotName").textContent = matchName;
      $("santaSlotName").classList.remove("pulse");
      $("santaSlotSub").textContent = "Dit is jouw geheime match!";
      $("santaDrawCloseBtn").disabled = false;
    }
  }, 85);
}

function syncEditorUI() {
  $("nameBar").innerHTML = gezinsleden.map((m) =>
    `<button type="button" class="name-btn${activeEditor === m ? " active" : ""}" data-member="${esc(m)}">${esc(m)}</button>`
  ).join("");
  $("nameBar").querySelectorAll(".name-btn").forEach((b) =>
    b.addEventListener("click", () => { if (activeEditor !== b.dataset.member) openLoginModal(b.dataset.member); })
  );

  const loggedIn = Boolean(currentUser && activeEditor);
  const canOpenAdmin = Boolean(loggedIn && activeEditor === "jorre");
  $("lockBtn").style.display = currentUser ? "inline-block" : "none";
  $("openAdminPageBtn").style.display = canOpenAdmin ? "inline-block" : "none";
  if (!canOpenAdmin) isAdminPageOpen = false;
  $("adminPage").classList.toggle("open", isAdminPageOpen);
  $("openAdminPageBtn").classList.toggle("active-view", isAdminPageOpen);
  $("toolbarBox").classList.toggle("open", loggedIn && !isAdminPageOpen);
  $("formBox").classList.toggle("open", loggedIn && !isAdminPageOpen);
  $("formInfo").textContent = loggedIn ? `Ingelogd als ${activeEditor} (${currentUser.email}).` : "";
  $("personInput").value = loggedIn ? activeEditor : "";

  applyTheme(activeTheme);
  syncSecretSantaUI();
  syncWheelButton();
  syncMusicUI();
  renderAdminMembers();
}

function updateLoginBtn() {
  $("passSubmitBtn").disabled = isSigningIn || !$("emailInput").value.trim() || !$("passInput").value;
}

function openLoginModal(member) {
  isSigningIn = false;
  $("passTitle").textContent = `Inloggen als ${member}`;
  $("passDesc").textContent = `Vul het wachtwoord in voor ${memberEmail(member)}.`;
  $("emailInput").value = memberEmail(member);
  $("passInput").value = "";
  $("passError").textContent = "";
  updateLoginBtn();
  $("passModal").classList.add("open");
  setTimeout(() => $("passInput").focus(), 40);
}

function closeLoginModal() {
  isSigningIn = false;
  $("passInput").value = "";
  $("passError").textContent = "";
  updateLoginBtn();
  $("passModal").classList.remove("open");
}

async function submitLoginModal() {
  if (isSigningIn) return;
  const email = $("emailInput").value.trim(), pass = $("passInput").value;
  if (!email || !pass) return;
  isSigningIn = true;
  $("passError").textContent = "Bezig met inloggen...";
  updateLoginBtn();
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    closeLoginModal();
  } catch (err) {
    $("passError").textContent = ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"].includes(err?.code)
      ? "Onjuist e-mailadres of wachtwoord." : "Inloggen mislukt.";
    $("passInput").select();
  } finally {
    isSigningIn = false;
    updateLoginBtn();
  }
}

function openEditWishModal(w) {
  editingWishId = w.id;
  $("editNameInput").value = w.name || "";
  $("editImgInput").value = w.image && w.image !== FALLBACK_IMG ? w.image : "";
  $("editLinkInput").value = w.link || "";
  $("editHintInput").value = w.hint || "";
  editStarsValue = clampStars(w.stars);
  updateStarPicker("#editStarPicker", editStarsValue);
  $("editWishModal").classList.add("open");
  setTimeout(() => $("editNameInput").focus(), 40);
}

function openLightbox(src, caption) {
  $("lightboxImg").src = src;
  $("lightboxImg").alt = caption || "Cadeau";
  $("lightboxCaption").textContent = caption || "";
  $("lightbox").classList.add("open");
}

function resetUpload() {
  uploadedImageDataUrl = "";
  $("imgFileInput").value = "";
  $("imgInput").disabled = false;
  $("uploadStatus").textContent = "Geen bestand gekozen";
  $("clearUploadBtn").style.display = "none";
}

function sortAndFilter(list, isMine) {
  return list
    .filter((w) => !(hideClaimedFilter && !isMine && w.claimed))
    .sort((a, b) => {
      const sA = clampStars(a.stars), sB = clampStars(b.stars);
      const tA = Number(a.createdAt) || 0, tB = Number(b.createdAt) || 0;
      if (sortMode === "stars_asc") return sA - sB || tB - tA;
      if (sortMode === "newest") return tB - tA;
      if (sortMode === "oldest") return tA - tB;
      return sB - sA || tB - tA;
    });
}

function renderColumns() {
  if (isAdminPageOpen) return void ($("columnsContainer").style.display = "none");
  $("columnsContainer").style.display = "grid";

  $("columnsContainer").innerHTML = gezinsleden.map((member) => {
    const isMine = activeEditor === member;
    const items = sortAndFilter(allWishes.filter((w) => (w.person || "").toLowerCase() === member), isMine);
    let body = !currentUser
      ? '<div class="empty-msg">Log in via je naam om de lijstjes te bekijken.</div>'
      : '<div class="empty-msg">Nog geen cadeaus op dit lijstje.</div>';

    if (currentUser && items.length) {
      body = `<div class="card-list">${items.map((w) => {
        const claimedClass = !isMine && w.claimed ? " claimed-other" : "";
        const sc = clampStars(w.stars);
        const safeName = esc(w.name);
        const shopUrl = normalizeUrl(w.link);
        return `<div class="card${claimedClass}">
          <img class="wish-img" src="${normalizeUrl(w.image) || FALLBACK_IMG}" alt="${safeName}" data-caption="${safeName}" />
          <div class="card-body">
            <strong>${safeName}</strong>
            <div class="stars">${"★".repeat(sc)}${"☆".repeat(5 - sc)}</div>
            ${w.hint ? `<div class="hint-box">💡 Notitie: ${esc(w.hint)}</div>` : ""}
            <div class="card-actions">
              ${shopUrl ? `<a class="shop-link" href="${shopUrl}" target="_blank" rel="noopener noreferrer">Bekijk winkel ↗</a>` : "<span></span>"}
              <div class="btn-group">
                ${!isMine ? `<button class="claim-btn" data-id="${w.id}" data-claimed="${w.claimed ? "1" : "0"}">${w.claimed ? "✅ Gekocht" : "🎁 Claim cadeau"}</button>` : ""}
                ${isMine ? `<button class="edit-btn" data-id="${w.id}">Bewerk</button><button class="del-btn" data-id="${w.id}">Verwijder</button>` : ""}
              </div>
            </div>
          </div>
        </div>`;
      }).join("")}</div>`;
    }

    return `<section class="person-col${isMine ? " is-mine" : ""}">
      <div class="col-header"><h2 class="col-title">${esc(member)}</h2><div>${isMine ? '<span class="mine-tag">Jouw lijst</span>' : ""}</div></div>
      ${body}
    </section>`;
  }).join("");

  $("columnsContainer").querySelectorAll("img.wish-img").forEach((el) => el.addEventListener("click", () => openLightbox(el.src, el.dataset.caption)));
  $("columnsContainer").querySelectorAll(".claim-btn").forEach((btn) => btn.addEventListener("click", async () => {
    if (!currentUser) return;
    try { await updateDoc(doc(db, "wishes", btn.dataset.id), { claimed: btn.dataset.claimed !== "1" }); }
    catch { alert("Kon status niet aanpassen."); }
  }));
  $("columnsContainer").querySelectorAll(".edit-btn").forEach((btn) => btn.addEventListener("click", () => {
    const w = allWishes.find((x) => x.id === btn.dataset.id);
    if (w) openEditWishModal(w);
  }));
  $("columnsContainer").querySelectorAll(".del-btn").forEach((btn) => btn.addEventListener("click", async () => {
    if (!currentUser || !activeEditor) return;
    try { await deleteDoc(doc(db, "wishes", btn.dataset.id)); }
    catch { alert("Kon cadeau niet verwijderen."); }
  }));
}

async function syncLocalStorage() {
  if (!currentUser || localStorage.getItem(MIGRATED_FLAG_KEY) === "1") return;
  let localWishes;
  try { localWishes = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || "[]"); } catch { return; }
  if (!Array.isArray(localWishes) || !localWishes.length) return localStorage.setItem(MIGRATED_FLAG_KEY, "1");

  try {
    const snap = await getDocs(wishesCollection);
    const seen = new Set(snap.docs.map((d) => `${String(d.data()?.person || "").toLowerCase()}::${String(d.data()?.name || "").trim().toLowerCase()}`));
    for (let i = 0; i < localWishes.length; i++) {
      const item = localWishes[i] || {};
      const person = String(item.person || "").toLowerCase().trim(), name = String(item.name || "").trim();
      const key = `${person}::${name.toLowerCase()}`;
      if (person !== activeEditor || !name || seen.has(key)) continue;
      await addDoc(wishesCollection, {
        person, name, image: normalizeUrl(item.image) || FALLBACK_IMG, link: normalizeUrl(item.link),
        hint: String(item.hint || "").trim().slice(0, 240), stars: clampStars(item.stars),
        claimed: Boolean(item.claimed), createdAt: Number(item.createdAt) || Date.now() - i * 1000
      });
      seen.add(key);
    }
    localStorage.setItem(MIGRATED_FLAG_KEY, "1");
    localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch (err) { console.error("Migratie mislukt:", err); }
}

function startListeners() {
  listeners.forEach((fn) => fn());
  listeners = [
    onSnapshot(membersCollection, (snap) => {
      const extra = snap.docs.map((d) => String(d.data()?.name || d.id || "").toLowerCase().trim()).filter((n) => n && !STANDAARD_LEDEN.includes(n));
      gezinsleden = [...STANDAARD_LEDEN, ...extra];
      syncEditorUI();
      renderColumns();
      if ($("wheelModal").classList.contains("open")) drawWheel();
    }),
    onSnapshot(query(wishesCollection, orderBy("createdAt", "desc")), (snap) => {
      allWishes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderColumns();
      if ($("wheelModal").classList.contains("open")) drawWheel();
    }),
    onSnapshot(globalSettingsDoc, (snap) => {
      const data = snap.exists() ? snap.data() || {} : {};
      applyTheme(data.theme || "kerst");
      secretSantaEnabled = Boolean(data.secretSantaEnabled);
      syncSecretSantaUI();
    })
  ];
  if (activeEditor) {
    listeners.push(onSnapshot(doc(db, "secretSanta", activeEditor), (snap) => {
      mySecretSantaMatch = snap.exists() && snap.data()?.target ? String(snap.data().target).toLowerCase() : null;
      if (!mySecretSantaMatch) isMatchHidden = false;
      syncSecretSantaUI();
    }));
  }
}

// Event-koppelingen
$("menuToggleBtn").addEventListener("click", (e) => {
  e.stopPropagation();
  setMenuOpen(!menuOpen);
});
document.addEventListener("click", (e) => {
  if (menuOpen && !$("christmasMenuWrap").contains(e.target)) setMenuOpen(false);
});

$("musicMuteBtn").addEventListener("click", () => {
  musicMuted = !musicMuted;
  localStorage.setItem(MUSIC_MUTE_KEY, musicMuted ? "1" : "0");
  syncMusicUI();
  setMenuOpen(false);
});

$("musicVolumeSlider").addEventListener("input", () => {
  const pct = Number($("musicVolumeSlider").value) || 0;
  musicVolume = pct / 100;
  localStorage.setItem(MUSIC_VOLUME_KEY, String(musicVolume));
  if (pct > 0 && musicMuted) {
    musicMuted = false;
    localStorage.setItem(MUSIC_MUTE_KEY, "0");
  }
  syncMusicUI();
});

$("openWheelBtn").addEventListener("click", () => {
  setMenuOpen(false);
  $("wheelWinner").textContent = "";
  $("wheelStatus").textContent = "Druk op Spatie (of klik Draai) om te rollen.";
  drawWheel();
  $("wheelModal").classList.add("open");
  if (!musicMuted) scheduleNextCarolNote();
});
$("closeWheelBtn").addEventListener("click", () => { if (!wheelSpinning) $("wheelModal").classList.remove("open"); });
$("wheelModal").addEventListener("click", (e) => { if (e.target === $("wheelModal") && !wheelSpinning) $("wheelModal").classList.remove("open"); });
$("spinWheelBtn").addEventListener("click", spinWheel);
$("resetWheelBtn").addEventListener("click", () => {
  if (wheelSpinning) return;
  drawnNames.clear();
  $("wheelWinner").textContent = "";
  $("wheelStatus").textContent = "Ronde gereset. Druk op Spatie om te draaien.";
  drawWheel();
});

$("openFireplaceBtn").addEventListener("click", openFireplace);
$("closeFireplaceBtn").addEventListener("click", closeFireplace);

$("openAdminPageBtn").addEventListener("click", () => { setMenuOpen(false); setAdminPage(!isAdminPageOpen); });
$("closeAdminPageBtn").addEventListener("click", () => setAdminPage(false));
document.querySelectorAll(".theme-option-btn").forEach((b) => b.addEventListener("click", () => { applyTheme(b.dataset.theme); updateGlobalSettings({ theme: b.dataset.theme }); }));
$("santaToggleBtn").addEventListener("click", () => { secretSantaEnabled = !secretSantaEnabled; syncSecretSantaUI(); updateGlobalSettings({ secretSantaEnabled }); });

$("generateRoundBtn").addEventListener("click", async () => {
  if (!currentUser || activeEditor !== "jorre" || isBusy || !confirm("Nieuwe 1-op-1 Secret Santa loting genereren voor iedereen?")) return;
  isBusy = true; syncSecretSantaUI();
  try {
    const map = buildDerangement(gezinsleden);
    for (const [giver, target] of Object.entries(map)) await setDoc(doc(db, "secretSanta", giver), { giver, target, createdAt: Date.now() });
    $("santaResetHint").textContent = `Nieuwe 1-op-1 loting opgeslagen voor ${gezinsleden.length} gezinsleden.`;
  } catch (err) { alert(err.message || "Loting genereren mislukt."); }
  finally { isBusy = false; syncSecretSantaUI(); }
});

$("testSimBtn").addEventListener("click", () => {
  try {
    const sim = buildDerangement(gezinsleden);
    $("adminSimOutput").style.display = "flex";
    $("adminSimOutput").innerHTML = "<strong>Testloting (alleen lokaal zichtbaar):</strong>" +
      Object.entries(sim).map(([g, t]) => `<div class="sim-row"><span>${esc(g)}</span><span>→ ${esc(t)}</span></div>`).join("");
  } catch (err) { alert(err.message); }
});

$("resetSantaBtn").addEventListener("click", async () => {
  if (!currentUser || activeEditor !== "jorre" || isBusy || !confirm("Alle Secret Santa-matches resetten?")) return;
  isBusy = true; syncSecretSantaUI();
  try {
    for (const m of gezinsleden) await deleteDoc(doc(db, "secretSanta", m));
    mySecretSantaMatch = null; isMatchHidden = false;
    $("santaResetHint").textContent = "Alle Secret Santa-matches zijn gereset.";
  } catch { alert("Resetten mislukt."); }
  finally { isBusy = false; syncSecretSantaUI(); }
});

$("claimSantaBtn").addEventListener("click", async () => {
  if (!currentUser || !activeEditor || !secretSantaEnabled || isBusy) return;
  if (mySecretSantaMatch) return openSantaDrawModal(mySecretSantaMatch, true);
  isBusy = true; syncSecretSantaUI();
  try {
    const snap = await getDoc(doc(db, "secretSanta", activeEditor));
    const t = snap.exists() && snap.data()?.target ? String(snap.data().target).toLowerCase() : null;
    if (t) { mySecretSantaMatch = t; syncSecretSantaUI(); openSantaDrawModal(t, true); }
    else alert("Er is nog geen actieve loting. Vraag Jorre om deze te genereren.");
  } catch { alert("Kon match niet ophalen."); }
  finally { isBusy = false; syncSecretSantaUI(); }
});

$("toggleHideMatchBtn").addEventListener("click", () => { isMatchHidden = !isMatchHidden; syncSecretSantaUI(); });
$("santaDrawCloseBtn").addEventListener("click", () => $("santaDrawModal").classList.remove("open"));
$("santaDrawModal").addEventListener("click", (e) => { if (e.target === $("santaDrawModal")) $("santaDrawModal").classList.remove("open"); });

$("addMemberBtn").addEventListener("click", async () => {
  if (!currentUser || activeEditor !== "jorre") return;
  const name = ($("newMemberInput").value || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
  if (name.length < 2 || name.length > 24) return alert("Vul een geldige korte naam in (minimaal 2 tekens).");
  if (gezinsleden.includes(name)) return alert("Dit gezinslid staat al in de lijst.");
  try { await setDoc(doc(db, "members", name), { name, createdAt: Date.now() }); $("newMemberInput").value = ""; }
  catch { alert("Kon lid niet toevoegen."); }
});

$("deleteClaimedBtn").addEventListener("click", async () => {
  if (!currentUser || activeEditor !== "jorre") return;
  const scope = $("deleteClaimedScopeSelect").value;
  const targets = allWishes.filter((w) => w.claimed && (scope === "__all__" || String(w.person || "").toLowerCase() === scope));
  if (!targets.length) return void ($("deleteClaimedStatus").textContent = "Geen gekochte cadeaus gevonden voor deze selectie.");
  const label = scope === "__all__" ? "alle gezinsleden" : `alleen ${scope}`;
  if (!confirm(`${targets.length} gekocht(e) cadeau(s) voor ${label} verwijderen?`)) return;
  $("deleteClaimedBtn").disabled = true;
  $("deleteClaimedStatus").textContent = "Bezig met verwijderen...";
  try {
    for (const w of targets) await deleteDoc(doc(db, "wishes", w.id));
    $("deleteClaimedStatus").textContent = `${targets.length} gekocht(e) cadeau(s) verwijderd voor ${label}.`;
  } catch { $("deleteClaimedStatus").textContent = "Verwijderen mislukt."; }
  finally { $("deleteClaimedBtn").disabled = false; }
});

$("lockBtn").addEventListener("click", () => { stopFireCrackle(); stopChristmasMusic(); closeFireplace(); setMenuOpen(false); setAdminPage(false); $("santaDrawModal").classList.remove("open"); signOut(auth); });
$("passCancelBtn").addEventListener("click", closeLoginModal);
$("passSubmitBtn").addEventListener("click", submitLoginModal);
["emailInput", "passInput"].forEach((id) => {
  $(id).addEventListener("input", updateLoginBtn);
  $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") submitLoginModal(); if (e.key === "Escape") closeLoginModal(); });
});
$("passModal").addEventListener("click", (e) => { if (e.target === $("passModal")) closeLoginModal(); });

document.querySelectorAll("#editStarPicker span").forEach((s) => s.addEventListener("click", () => { editStarsValue = Number(s.dataset.val); updateStarPicker("#editStarPicker", editStarsValue); }));
$("editCancelBtn").addEventListener("click", () => { editingWishId = null; $("editWishModal").classList.remove("open"); });
$("editWishModal").addEventListener("click", (e) => { if (e.target === $("editWishModal")) { editingWishId = null; $("editWishModal").classList.remove("open"); } });
$("editSaveBtn").addEventListener("click", async () => {
  if (!editingWishId || !currentUser || !activeEditor) return;
  const name = ($("editNameInput").value || "").trim();
  if (!name) return alert("Vul een naam in voor het cadeau.");
  $("editSaveBtn").disabled = true;
  try {
    await updateDoc(doc(db, "wishes", editingWishId), {
      name, image: normalizeUrl($("editImgInput").value) || FALLBACK_IMG,
      link: normalizeUrl($("editLinkInput").value), hint: ($("editHintInput").value || "").trim().slice(0, 240), stars: editStarsValue
    });
    editingWishId = null; $("editWishModal").classList.remove("open");
  } catch { alert("Kon cadeau niet opslaan."); }
  finally { $("editSaveBtn").disabled = false; }
});

$("lightboxClose").addEventListener("click", (e) => { e.stopPropagation(); $("lightbox").classList.remove("open"); $("lightboxImg").src = ""; });
$("lightbox").addEventListener("click", (e) => { if (e.target === $("lightbox")) { $("lightbox").classList.remove("open"); $("lightboxImg").src = ""; } });
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && $("wheelModal").classList.contains("open")) {
    e.preventDefault();
    spinWheel();
    return;
  }
  if (e.key === "Escape") {
    setMenuOpen(false);
    closeFireplace();
    $("lightbox").classList.remove("open");
    $("santaDrawModal").classList.remove("open");
    $("editWishModal").classList.remove("open");
    if (!wheelSpinning) $("wheelModal").classList.remove("open");
  }
});

window.addEventListener("resize", () => {
  const canvas = $("confettiCanvas");
  if (canvas?.classList.contains("active")) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
});

$("imgFileInput").addEventListener("change", async () => {
  const file = $("imgFileInput").files?.[0];
  if (!file) return;
  $("uploadStatus").textContent = "Foto verwerken...";
  try {
    const dataUrl = await new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = img.width > 800 ? 800 / img.width : 1;
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL("image/jpeg", 0.75));
        };
        img.onerror = rej; img.src = r.result;
      };
      r.onerror = rej; r.readAsDataURL(file);
    });
    if (dataUrl.length > 750000) { resetUpload(); return alert("Foto is te groot na verkleinen."); }
    uploadedImageDataUrl = dataUrl; $("imgInput").value = ""; $("imgInput").disabled = true;
    $("uploadStatus").textContent = `Foto klaar: ${file.name}`; $("clearUploadBtn").style.display = "inline-block";
  } catch { resetUpload(); alert("Kon afbeelding niet laden."); }
});
$("clearUploadBtn").addEventListener("click", resetUpload);

document.querySelectorAll("#starPicker span").forEach((s) => s.addEventListener("click", () => { selectedStars = Number(s.dataset.val); updateStarPicker("#starPicker", selectedStars); }));
$("sortSelect").addEventListener("change", () => { sortMode = $("sortSelect").value; renderColumns(); });
$("hideClaimedCheckbox").addEventListener("change", () => { hideClaimedFilter = $("hideClaimedCheckbox").checked; renderColumns(); });

$("addBtn").addEventListener("click", async () => {
  if (!currentUser || !activeEditor) return alert("Log eerst in via je naam.");
  const name = $("itemInput").value.trim();
  if (!name) return alert("Vul een naam in voor het cadeau.");
  $("addBtn").disabled = true; $("addBtn").textContent = "Bezig met opslaan...";
  try {
    await addDoc(wishesCollection, {
      person: activeEditor, name, image: uploadedImageDataUrl || normalizeUrl($("imgInput").value) || FALLBACK_IMG,
      link: normalizeUrl($("linkInput").value), hint: ($("hintInput").value || "").trim().slice(0, 240),
      stars: selectedStars, claimed: false, createdAt: Date.now()
    });
    $("itemInput").value = ""; $("imgInput").value = ""; $("linkInput").value = ""; $("hintInput").value = "";
    resetUpload();
  } catch { alert("Opslaan mislukt."); }
  finally { $("addBtn").disabled = false; $("addBtn").textContent = "+ Toevoegen aan mijn lijst"; }
});

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  activeEditor = resolveMemberFromUser(user);
  mySecretSantaMatch = null; isMatchHidden = false;
  drawnNames.clear();
  syncEditorUI();
  if (user) { startListeners(); syncLocalStorage(); }
  else {
    stopFireCrackle();
    stopChristmasMusic();
    closeFireplace();
    listeners.forEach((fn) => fn()); listeners = []; gezinsleden = [...STANDAARD_LEDEN]; allWishes = []; secretSantaEnabled = false; applyTheme("kerst"); renderColumns();
  }
});

initEffects();
syncEditorUI();
renderColumns();

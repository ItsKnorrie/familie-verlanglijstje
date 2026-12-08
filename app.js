import { initializeApp } from "[https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js](https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js)";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "[https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js](https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js)";
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  getDocs
} from "[https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js](https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js)";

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
const FALLBACK_IMG = "[https://placehold.co/400x300/222/fff?text=Cadeau](https://placehold.co/400x300/222/fff?text=Cadeau)";
const SLEIGH_INTERVAL_MS = 60000;

let gezinsleden = [...STANDAARD_LEDEN];

function memberEmail(member) {
  return `${member}@wishlist.local`;
}

function resolveMemberFromUser(user) {
  if (!user || !user.email) return null;
  const emailLower = user.email.toLowerCase().trim();
  if (!emailLower.endsWith("@wishlist.local")) return null;
  const prefix = emailLower.split("@")[0].replace(/[^a-z0-9_-]/g, "");
  return prefix || null;
}

function triggerSleighFlyby() {
  if (!document.body.classList.contains("theme-kerst")) return;
  const sleigh = document.getElementById("sleighScene");
  if (!sleigh) return;

  sleigh.classList.remove("fly-now");
  void sleigh.offsetWidth;
  sleigh.classList.add("fly-now");
}

function initPepernoten() {
  const pepernotenContainer = document.getElementById("pepernotenContainer");
  if (!pepernotenContainer) return;

  let html = "";
  for (let i = 0; i < 45; i++) {
    const left = ((i * 23) % 100) + ((i % 5) * 0.5);
    const size = 10 + (i % 6) * 1.5;
    const duration = 5.5 + (i % 6) * 1.1;
    const delay = -(i % 9) * 0.9;

    html +=
      '<span class="pepernoot" style="left:' +
      left.toFixed(2) +
      "%;width:" +
      size.toFixed(1) +
      "px;height:" +
      (size * 0.88).toFixed(1) +
      "px;animation-duration:" +
      duration.toFixed(1) +
      "s;animation-delay:" +
      delay.toFixed(1) +
      's;"></span>';
  }
  pepernotenContainer.innerHTML = html;
}

function initSparkles() {
  const sparklesContainer = document.getElementById("sparklesContainer");
  if (!sparklesContainer) return;

  const glyphs = ["✦", "✧", "★", "✨"];
  let html = "";
  for (let i = 0; i < 36; i++) {
    const left = ((i * 29) % 98) + 1;
    const top = ((i * 17) % 90) + 4;
    const size = 11 + (i % 4) * 4;
    const duration = 2.6 + (i % 5) * 0.7;
    const delay = -(i % 7) * 0.5;
    const glyph = glyphs[i % glyphs.length];

    html +=
      '<span class="sparkle-item" style="left:' +
      left +
      "%;top:" +
      top +
      "%;font-size:" +
      size +
      "px;animation-duration:" +
      duration.toFixed(1) +
      "s;animation-delay:" +
      delay.toFixed(1) +
      's;">' +
      glyph +
      "</span>";
  }
  sparklesContainer.innerHTML = html;
}

function initHolidayDecor() {
  const lightsBar = document.getElementById("lightsBar");
  if (lightsBar) {
    const colors = ["red", "gold", "green", "blue"];
    const bulbCount = Math.max(20, Math.floor(window.innerWidth / 45));
    let bulbsHtml = "";

    for (let i = 0; i < bulbCount; i++) {
      const color = colors[i % colors.length];
      bulbsHtml += '<span class="bulb ' + color + '"></span>';
    }
    lightsBar.innerHTML = bulbsHtml;
  }

  const snowContainer = document.getElementById("snowContainer");
  if (snowContainer) {
    let flakesHtml = "";
    for (let i = 0; i < 55; i++) {
      const left = ((i * 19) % 100) + ((i % 7) * 0.4);
      const size = (i % 4) + 3;
      const duration = 7 + (i % 6) * 1.5;
      const delay = -(i % 10) * 1.2;
      const opacity = 0.45 + (i % 5) * 0.1;

      flakesHtml +=
        '<span class="snowflake" style="left:' +
        left.toFixed(2) +
        "%;width:" +
        size +
        "px;height:" +
        size +
        "px;animation-duration:" +
        duration +
        "s;animation-delay:" +
        delay +
        "s;opacity:" +
        opacity.toFixed(2) +
        ';"></span>';
    }
    snowContainer.innerHTML = flakesHtml;
  }

  initPepernoten();
  initSparkles();
  triggerSleighFlyby();
  setInterval(triggerSleighFlyby, SLEIGH_INTERVAL_MS);
}

function normalizeUrl(rawUrl) {
  const cleaned = (rawUrl || "").trim().replace(/^["']+|["']+$/g, "");
  if (!cleaned) return "";
  if (/^(https?:\/\/|data:image\/)/i.test(cleaned)) {
    return cleaned;
  }
  return "https://" + cleaned;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text || "";
  return div.innerHTML;
}

let currentUser = null;
let activeEditor = null;
let activeTheme = "kerst";
let secretSantaEnabled = false;
let mySecretSantaMatch = null;
let isMatchHidden = false;
let isAdminPageOpen = false;
let sortMode = "stars_desc";
let hideClaimedFilter = false;
let isUpdatingSettings = false;
let isResettingSanta = false;
let isDrawingSanta = false;
let editingWishId = null;
let editStarsValue = 3;
let pendingMemberForLogin = null;
let isSigningIn = false;
let selectedStars = 3;
let uploadedImageDataUrl = "";
let allWishes = [];
let unsubscribeWishes = null;
let unsubscribeSettings = null;
let unsubscribeMySanta = null;
let unsubscribeMembers = null;

const pageTitle = document.getElementById("pageTitle");
const nameBar = document.getElementById("nameBar");
const openAdminPageBtn = document.getElementById("openAdminPageBtn");
const closeAdminPageBtn = document.getElementById("closeAdminPageBtn");
const adminPage = document.getElementById("adminPage");
const lockBtn = document.getElementById("lockBtn");
const toolbarBox = document.getElementById("toolbarBox");
const sortSelect = document.getElementById("sortSelect");
const hideClaimedCheckbox = document.getElementById("hideClaimedCheckbox");
const formBox = document.getElementById("formBox");
const formInfo = document.getElementById("formInfo");
const personInput = document.getElementById("personInput");
const imgInput = document.getElementById("imgInput");
const imgFileInput = document.getElementById("imgFileInput");
const uploadStatus = document.getElementById("uploadStatus");
const clearUploadBtn = document.getElementById("clearUploadBtn");
const hintInput = document.getElementById("hintInput");
const columnsContainer = document.getElementById("columnsContainer");

const santaBanner = document.getElementById("santaBanner");
const santaStatusText = document.getElementById("santaStatusText");
const santaMatchPill = document.getElementById("santaMatchPill");
const santaMatchPillText = document.getElementById("santaMatchPillText");
const toggleHideMatchBtn = document.getElementById("toggleHideMatchBtn");
const claimSantaBtn = document.getElementById("claimSantaBtn");

const passModal = document.getElementById("passModal");
const passTitle = document.getElementById("passTitle");
const passDesc = document.getElementById("passDesc");
const emailInput = document.getElementById("emailInput");
const passInput = document.getElementById("passInput");
const passError = document.getElementById("passError");
const passCancelBtn = document.getElementById("passCancelBtn");
const passSubmitBtn = document.getElementById("passSubmitBtn");

const editWishModal = document.getElementById("editWishModal");
const editNameInput = document.getElementById("editNameInput");
const editImgInput = document.getElementById("editImgInput");
const editLinkInput = document.getElementById("editLinkInput");
const editHintInput = document.getElementById("editHintInput");
const editCancelBtn = document.getElementById("editCancelBtn");
const editSaveBtn = document.getElementById("editSaveBtn");

const themeKerstBtn = document.getElementById("themeKerstBtn");
const themeSinterklaasBtn = document.getElementById("themeSinterklaasBtn");
const themeAlgemeenBtn = document.getElementById("themeAlgemeenBtn");
const themeKerstBadge = document.getElementById("themeKerstBadge");
const themeSinterklaasBadge = document.getElementById("themeSinterklaasBadge");
const themeAlgemeenBadge = document.getElementById("themeAlgemeenBadge");
const santaToggleBtn = document.getElementById("santaToggleBtn");
const santaToggleHint = document.getElementById("santaToggleHint");
const generateRoundBtn = document.getElementById("generateRoundBtn");
const testSimBtn = document.getElementById("testSimBtn");
const resetSantaBtn = document.getElementById("resetSantaBtn");
const santaResetHint = document.getElementById("santaResetHint");
const adminSimOutput = document.getElementById("adminSimOutput");
const adminMembersList = document.getElementById("adminMembersList");
const newMemberInput = document.getElementById("newMemberInput");
const addMemberBtn = document.getElementById("addMemberBtn");
const deleteClaimedScopeSelect = document.getElementById("deleteClaimedScopeSelect");
const deleteClaimedBtn = document.getElementById("deleteClaimedBtn");
const deleteClaimedStatus = document.getElementById("deleteClaimedStatus");

const santaDrawModal = document.getElementById("santaDrawModal");
const santaDrawDesc = document.getElementById("santaDrawDesc");
const santaSlotName = document.getElementById("santaSlotName");
const santaSlotSub = document.getElementById("santaSlotSub");
const santaDrawCloseBtn = document.getElementById("santaDrawCloseBtn");

const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightboxImg");
const lightboxCaption = document.getElementById("lightboxCaption");
const lightboxClose = document.getElementById("lightboxClose");

function applyTheme(themeName) {
  activeTheme = VALID_THEMES.includes(themeName) ? themeName : "kerst";
  document.body.classList.remove("theme-kerst", "theme-sinterklaas", "theme-algemeen");
  document.body.classList.add(`theme-${activeTheme}`);

  if (activeTheme === "sinterklaas") {
    document.title = "Familie Sinterklaas Verlanglijstje";
    pageTitle.textContent = "🎁 Familie Sinterklaas Verlanglijstje";
  } else if (activeTheme === "algemeen") {
    document.title = "Familie Verlanglijstje";
    pageTitle.textContent = "✨ Familie Verlanglijstje";
  } else {
    document.title = "Familie Kerst Verlanglijstje";
    pageTitle.textContent = "🎄 Familie Verlanglijstje";
  }

  themeKerstBtn.classList.toggle("active", activeTheme === "kerst");
  themeSinterklaasBtn.classList.toggle("active", activeTheme === "sinterklaas");
  themeAlgemeenBtn.classList.toggle("active", activeTheme === "algemeen");

  themeKerstBadge.style.display = activeTheme === "kerst" ? "inline-block" : "none";
  themeSinterklaasBadge.style.display = activeTheme === "sinterklaas" ? "inline-block" : "none";
  themeAlgemeenBadge.style.display = activeTheme === "algemeen" ? "inline-block" : "none";

  const canEdit = Boolean(currentUser && activeEditor === "jorre" && !isUpdatingSettings);
  themeKerstBtn.disabled = !canEdit;
  themeSinterklaasBtn.disabled = !canEdit;
  themeAlgemeenBtn.disabled = !canEdit;
}

function renderAdminMembers() {
  adminMembersList.innerHTML = gezinsleden
    .map((member) => {
      const canRemove = !STANDAARD_LEDEN.includes(member);
      const removeBtn = canRemove
        ? `<button type="button" data-remove-member="${escapeHtml(member)}" title="Verwijder ${escapeHtml(member)}">✕</button>`
        : "";
      return `<span class="member-chip">${escapeHtml(member)}${removeBtn}</span>`;
    })
    .join("");

  adminMembersList.querySelectorAll("[data-remove-member]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const memberToRemove = btn.dataset.removeMember;
      if (!currentUser || activeEditor !== "jorre" || !memberToRemove) return;
      if (!confirm(`Wil je "${memberToRemove}" verwijderen uit de gezinsleden?`)) return;
      try {
        await deleteDoc(doc(db, "members", memberToRemove));
      } catch (err) {
        console.error("Lid verwijderen mislukt:", err);
        alert("Kon lid niet verwijderen. Controleer je Firestore rules voor /members.");
      }
    });
  });

  const currentScope = deleteClaimedScopeSelect.value;
  deleteClaimedScopeSelect.innerHTML =
    '<option value="__all__">Iedereen (alle gezinsleden)</option>' +
    gezinsleden
      .map((m) => `<option value="${escapeHtml(m)}">Alleen ${escapeHtml(m)}</option>`)
      .join("");
  if ([...deleteClaimedScopeSelect.options].some((o) => o.value === currentScope)) {
    deleteClaimedScopeSelect.value = currentScope;
  }
}

function syncSecretSantaUI() {
  const showBanner = Boolean(currentUser && activeEditor && secretSantaEnabled && !isAdminPageOpen);
  santaBanner.classList.toggle("open", showBanner);

  const isJorre = Boolean(currentUser && activeEditor === "jorre");
  const canToggle = isJorre && !isUpdatingSettings && !isResettingSanta && !isDrawingSanta;
  santaToggleBtn.disabled = !canToggle;
  santaToggleBtn.classList.toggle("on", secretSantaEnabled);
  santaToggleBtn.textContent = secretSantaEnabled ? "Aan" : "Uit";
  santaToggleHint.textContent = secretSantaEnabled
    ? "Secret Santa is actief voor het hele gezin."
    : "Momenteel uitgeschakeld.";

  generateRoundBtn.disabled = !canToggle;
  testSimBtn.disabled = !isJorre;
  resetSantaBtn.disabled = !canToggle;

  if (!showBanner) return;

  if (mySecretSantaMatch) {
    santaMatchPill.style.display = "inline-flex";
    toggleHideMatchBtn.style.display = "inline-block";
    if (isMatchHidden) {
      santaMatchPillText.textContent = "Verborgen";
      toggleHideMatchBtn.textContent = "👁️ Toon";
    } else {
      santaMatchPillText.innerHTML = `<span id="santaMatchName">${escapeHtml(mySecretSantaMatch)}</span>`;
      toggleHideMatchBtn.textContent = "🙈 Verberg";
    }
    santaStatusText.textContent = "Alleen jij ziet wie jij hebt getrokken. De rest blijft geheim.";
    claimSantaBtn.textContent = "👀 Bekijk in animatie";
    claimSantaBtn.disabled = isDrawingSanta;
  } else {
    santaMatchPill.style.display = "none";
    toggleHideMatchBtn.style.display = "none";
    isMatchHidden = false;
    santaStatusText.textContent = "Wacht op de loting of klik om je toegewezen match te bekijken.";
    claimSantaBtn.textContent = "🎁 Ontvang mijn Secret Santa";
    claimSantaBtn.disabled = isDrawingSanta;
  }
}

async function saveGlobalSettings(partialData) {
  if (!currentUser || activeEditor !== "jorre" || isUpdatingSettings) return;
  isUpdatingSettings = true;
  applyTheme(activeTheme);
  syncSecretSantaUI();

  try {
    await setDoc(globalSettingsDoc, partialData, { merge: true });
  } catch (err) {
    console.error("Instellingen opslaan mislukt:", err);
    alert("Kon instelling niet opslaan voor iedereen. Controleer je Firestore Security Rules voor settings/global.");
  } finally {
    isUpdatingSettings = false;
    applyTheme(activeTheme);
    syncSecretSantaUI();
  }
}

function buildDerangementAssignment(participants) {
  const list = [...participants];
  if (list.length < 2) {
    throw new Error("Minimaal 2 gezinsleden nodig voor een loting.");
  }

  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }

  const assignment = {};
  for (let i = 0; i < list.length; i++) {
    const giver = list[i];
    const target = list[(i + 1) % list.length];
    assignment[giver] = target;
  }
  return assignment;
}

async function generateSecretSantaRound() {
  if (!currentUser || activeEditor !== "jorre" || isDrawingSanta) return;
  if (!confirm("Nieuwe 1-op-1 Secret Santa loting genereren voor iedereen? Bestaande matches worden overschreven.")) {
    return;
  }

  isDrawingSanta = true;
  syncSecretSantaUI();

  try {
    const assignment = buildDerangementAssignment(gezinsleden);
    for (const giver of Object.keys(assignment)) {
      await setDoc(doc(db, "secretSanta", giver), {
        giver,
        target: assignment[giver],
        createdAt: Date.now()
      });
    }
    santaResetHint.textContent = `Nieuwe 1-op-1 loting opgeslagen voor ${gezinsleden.length} gezinsleden.`;
  } catch (err) {
    console.error("1-op-1 loting genereren mislukt:", err);
    alert("Loting genereren mislukt. Controleer of Jorre in Firestore rules mag schrijven naar /secretSanta/{memberId}.");
  } finally {
    isDrawingSanta = false;
    syncSecretSantaUI();
  }
}

function runSoloSimulation() {
  try {
    const sim = buildDerangementAssignment(gezinsleden);
    adminSimOutput.style.display = "flex";
    adminSimOutput.innerHTML =
      `<strong>Testloting (alleen lokaal zichtbaar voor jou):</strong>` +
      Object.entries(sim)
        .map(
          ([giver, target]) =>
            `<div class="sim-row"><span>${escapeHtml(giver)}</span><span>→ ${escapeHtml(target)}</span></div>`
        )
        .join("");
  } catch (err) {
    alert(err.message);
  }
}

async function resetSecretSantaMatches() {
  if (!currentUser || activeEditor !== "jorre" || isResettingSanta) return;
  const confirmed = confirm(
    "Weet je zeker dat je alle Secret Santa-matches wilt resetten?"
  );
  if (!confirmed) return;

  isResettingSanta = true;
  syncSecretSantaUI();

  try {
    for (const member of gezinsleden) {
      await deleteDoc(doc(db, "secretSanta", member));
    }
    mySecretSantaMatch = null;
    isMatchHidden = false;
    santaResetHint.textContent = "Alle Secret Santa-matches zijn gereset.";
    syncSecretSantaUI();
  } catch (err) {
    console.error("Secret Santa resetten mislukt:", err);
    alert("Resetten mislukt. Controleer of delete op secretSanta/{memberId} voor jorre is gepubliceerd in Firestore Rules.");
  } finally {
    isResettingSanta = false;
    syncSecretSantaUI();
  }
}

function openSantaDrawModal(matchName, alreadyDrawn) {
  santaDrawCloseBtn.disabled = true;
  santaDrawDesc.textContent = alreadyDrawn
    ? "Dit is jouw geheime Secret Santa match. Niemand anders kan dit zien."
    : "Jouw geheime match is zojuist getrokken.";

  if (alreadyDrawn) {
    santaSlotName.textContent = matchName;
    santaSlotSub.textContent = "Jouw geheime match";
    santaDrawCloseBtn.disabled = false;
    santaDrawModal.classList.add("open");
    return;
  }

  santaSlotName.textContent = "...";
  santaSlotSub.textContent = "Namen schudden...";
  santaDrawModal.classList.add("open");

  const pool = gezinsleden.filter((m) => m !== activeEditor);
  let ticks = 0;
  const maxTicks = 22;

  const interval = setInterval(() => {
    const candidate = pool[ticks % pool.length] || pool[Math.floor(Math.random() * pool.length)];
    santaSlotName.textContent = candidate;
    santaSlotName.classList.remove("pulse");
    void santaSlotName.offsetWidth;
    santaSlotName.classList.add("pulse");
    ticks++;

    if (ticks >= maxTicks) {
      clearInterval(interval);
      santaSlotName.textContent = matchName;
      santaSlotName.classList.remove("pulse");
      void santaSlotName.offsetWidth;
      santaSlotName.classList.add("pulse");
      santaSlotSub.textContent = "Dit is jouw geheime match!";
      santaDrawCloseBtn.disabled = false;
    }
  }, 85);
}

function closeSantaDrawModal() {
  santaDrawModal.classList.remove("open");
}

async function handleClaimSecretSanta() {
  if (!currentUser || !activeEditor || !secretSantaEnabled || isDrawingSanta) return;

  if (mySecretSantaMatch) {
    openSantaDrawModal(mySecretSantaMatch, true);
    return;
  }

  isDrawingSanta = true;
  syncSecretSantaUI();

  try {
    const mySantaRef = doc(db, "secretSanta", activeEditor);
    const existingSnap = await getDoc(mySantaRef);
    if (existingSnap.exists() && existingSnap.data() && existingSnap.data().target) {
      const existingTarget = String(existingSnap.data().target).toLowerCase();
      mySecretSantaMatch = existingTarget;
      syncSecretSantaUI();
      openSantaDrawModal(existingTarget, true);
      return;
    }

    alert("Er is nog geen actieve loting voor jouw account. Vraag Jorre om de 1-op-1 loting te genereren op de beheerderspagina.");
  } catch (err) {
    console.error("Secret Santa ophalen mislukt:", err);
    alert("Kon je Secret Santa niet ophalen. Controleer je Firestore Security Rules voor secretSanta.");
  } finally {
    isDrawingSanta = false;
    syncSecretSantaUI();
  }
}

toggleHideMatchBtn.addEventListener("click", () => {
  isMatchHidden = !isMatchHidden;
  syncSecretSantaUI();
});

function setAdminPage(open) {
  isAdminPageOpen = Boolean(open && currentUser && activeEditor === "jorre");
  adminPage.classList.toggle("open", isAdminPageOpen);
  openAdminPageBtn.classList.toggle("active-view", isAdminPageOpen);
  syncEditorUI();
  renderColumns();
}

openAdminPageBtn.addEventListener("click", () => setAdminPage(!isAdminPageOpen));
closeAdminPageBtn.addEventListener("click", () => setAdminPage(false));

themeKerstBtn.addEventListener("click", () => {
  applyTheme("kerst");
  saveGlobalSettings({ theme: "kerst" });
});
themeSinterklaasBtn.addEventListener("click", () => {
  applyTheme("sinterklaas");
  saveGlobalSettings({ theme: "sinterklaas" });
});
themeAlgemeenBtn.addEventListener("click", () => {
  applyTheme("algemeen");
  saveGlobalSettings({ theme: "algemeen" });
});

santaToggleBtn.addEventListener("click", () => {
  const nextState = !secretSantaEnabled;
  secretSantaEnabled = nextState;
  syncSecretSantaUI();
  saveGlobalSettings({ secretSantaEnabled: nextState });
});

generateRoundBtn.addEventListener("click", generateSecretSantaRound);
testSimBtn.addEventListener("click", runSoloSimulation);
resetSantaBtn.addEventListener("click", resetSecretSantaMatches);
claimSantaBtn.addEventListener("click", handleClaimSecretSanta);
santaDrawCloseBtn.addEventListener("click", closeSantaDrawModal);
santaDrawModal.addEventListener("click", (e) => {
  if (e.target === santaDrawModal) closeSantaDrawModal();
});

addMemberBtn.addEventListener("click", async () => {
  if (!currentUser || activeEditor !== "jorre") return;
  const rawName = (newMemberInput.value || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
  if (!rawName || rawName.length < 2 || rawName.length > 24) {
    return alert("Vul een geldige korte naam in (minimaal 2 letters/cijfers).");
  }
  if (gezinsleden.includes(rawName)) {
    return alert("Dit gezinslid staat al in de lijst.");
  }

  try {
    await setDoc(doc(db, "members", rawName), {
      name: rawName,
      createdAt: Date.now()
    });
    newMemberInput.value = "";
  } catch (err) {
    console.error("Lid toevoegen mislukt:", err);
    alert("Kon lid niet toevoegen. Controleer je Firestore rules voor /members.");
  }
});

deleteClaimedBtn.addEventListener("click", async () => {
  if (!currentUser || activeEditor !== "jorre") return;
  const scope = deleteClaimedScopeSelect.value;
  const targets = allWishes.filter((w) => {
    if (!w.claimed) return false;
    if (scope === "__all__") return true;
    return String(w.person || "").toLowerCase() === scope;
  });

  if (targets.length === 0) {
    deleteClaimedStatus.textContent = "Geen gekochte cadeaus gevonden voor deze selectie.";
    return;
  }

  const label = scope === "__all__" ? "alle gezinsleden" : `alleen ${scope}`;
  if (!confirm(`Weet je zeker dat je ${targets.length} gekocht(e) cadeau(s) voor ${label} wilt verwijderen?`)) {
    return;
  }

  deleteClaimedBtn.disabled = true;
  deleteClaimedStatus.textContent = "Bezig met verwijderen...";

  try {
    for (const wish of targets) {
      await deleteDoc(doc(db, "wishes", wish.id));
    }
    deleteClaimedStatus.textContent = `${targets.length} gekocht(e) cadeau(s) verwijderd voor ${label}.`;
  } catch (err) {
    console.error("Gekochte cadeaus verwijderen mislukt:", err);
    deleteClaimedStatus.textContent = "Verwijderen mislukt. Controleer je Firestore rules.";
  } finally {
    deleteClaimedBtn.disabled = false;
  }
});

function updateLoginSubmitState() {
  passSubmitBtn.disabled =
    isSigningIn ||
    emailInput.value.trim().length === 0 ||
    passInput.value.length === 0;
}

function openLoginModal(member) {
  pendingMemberForLogin = member;
  isSigningIn = false;
  passTitle.textContent = "Inloggen als " + member;
  passDesc.textContent = "Vul het wachtwoord in voor " + memberEmail(member) + ".";
  emailInput.value = memberEmail(member);
  passInput.value = "";
  passError.textContent = "";
  updateLoginSubmitState();
  passModal.classList.add("open");
  setTimeout(() => passInput.focus(), 40);
}

function closeLoginModal() {
  pendingMemberForLogin = null;
  isSigningIn = false;
  passInput.value = "";
  passError.textContent = "";
  updateLoginSubmitState();
  passModal.classList.remove("open");
}

function formatAuthError(err) {
  const code = err && err.code ? err.code : "";
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found" ||
    code === "auth/invalid-email"
  ) {
    return "Onjuist e-mailadres of wachtwoord (zorg dat dit account ook in Firebase Authentication staat).";
  }
  if (code === "auth/too-many-requests") {
    return "Te veel pogingen. Wacht even en probeer opnieuw.";
  }
  return "Inloggen mislukt. Controleer je verbinding of Firebase Authentication.";
}

async function submitLoginModal() {
  if (isSigningIn) return;
  const email = emailInput.value.trim();
  const password = passInput.value;
  if (!email || !password) return;

  isSigningIn = true;
  passError.textContent = "Bezig met inloggen...";
  updateLoginSubmitState();

  try {
    await signInWithEmailAndPassword(auth, email, password);
    closeLoginModal();
  } catch (err) {
    console.error("Login fout:", err);
    passError.textContent = formatAuthError(err);
    passInput.select();
  } finally {
    isSigningIn = false;
    updateLoginSubmitState();
  }
}

function renderNameButtons() {
  nameBar.innerHTML = gezinsleden
    .map((member) => {
      const isActive = activeEditor === member;
      return `<button type="button" class="name-btn${isActive ? " active" : ""}" data-member="${escapeHtml(member)}">${escapeHtml(member)}</button>`;
    })
    .join("");

  nameBar.querySelectorAll(".name-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const member = btn.dataset.member;
      if (activeEditor === member) return;
      openLoginModal(member);
    });
  });
}

function syncEditorUI() {
  renderNameButtons();
  applyTheme(activeTheme);
  syncSecretSantaUI();
  renderAdminMembers();

  const loggedIn = Boolean(currentUser && activeEditor);
  lockBtn.style.display = currentUser ? "inline-block" : "none";
  openAdminPageBtn.style.display = loggedIn && activeEditor === "jorre" ? "inline-block" : "none";
  toolbarBox.classList.toggle("open", loggedIn && !isAdminPageOpen);
  formBox.classList.toggle("open", loggedIn && !isAdminPageOpen);

  if (!loggedIn || activeEditor !== "jorre") {
    isAdminPageOpen = false;
    adminPage.classList.remove("open");
    openAdminPageBtn.classList.remove("active-view");
  }

  if (loggedIn) {
    formInfo.textContent = `Ingelogd als ${activeEditor} (${currentUser.email}).`;
    personInput.value = activeEditor;
  } else {
    formInfo.textContent = "";
    personInput.value = "";
  }
}

lockBtn.addEventListener("click", async () => {
  setAdminPage(false);
  closeSantaDrawModal();
  try {
    await signOut(auth);
  } catch (err) {
    console.error("Uitloggen mislukt:", err);
  }
});

passCancelBtn.addEventListener("click", closeLoginModal);
passSubmitBtn.addEventListener("click", submitLoginModal);
emailInput.addEventListener("input", updateLoginSubmitState);
passInput.addEventListener("input", updateLoginSubmitState);
emailInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") submitLoginModal();
  if (e.key === "Escape") closeLoginModal();
});
passInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") submitLoginModal();
  if (e.key === "Escape") closeLoginModal();
});
passModal.addEventListener("click", (e) => {
  if (e.target === passModal) closeLoginModal();
});

// Cadeau bewerken
function renderEditStars(val) {
  editStarsValue = Math.max(1, Math.min(5, Number(val) || 3));
  document.querySelectorAll("#editStarPicker span").forEach((s) => {
    s.classList.toggle("active", Number(s.dataset.val) <= editStarsValue);
  });
}

document.querySelectorAll("#editStarPicker span").forEach((star) => {
  star.addEventListener("click", () => renderEditStars(Number(star.dataset.val)));
});

function openEditWishModal(wish) {
  editingWishId = wish.id;
  editNameInput.value = wish.name || "";
  editImgInput.value = wish.image && wish.image !== FALLBACK_IMG ? wish.image : "";
  editLinkInput.value = wish.link || "";
  editHintInput.value = wish.hint || "";
  renderEditStars(wish.stars || 3);
  editWishModal.classList.add("open");
  setTimeout(() => editNameInput.focus(), 40);
}

function closeEditWishModal() {
  editingWishId = null;
  editWishModal.classList.remove("open");
}

editCancelBtn.addEventListener("click", closeEditWishModal);
editWishModal.addEventListener("click", (e) => {
  if (e.target === editWishModal) closeEditWishModal();
});

editSaveBtn.addEventListener("click", async () => {
  if (!editingWishId || !currentUser || !activeEditor) return;
  const name = (editNameInput.value || "").trim();
  if (!name) return alert("Vul een naam in voor het cadeau.");

  editSaveBtn.disabled = true;
  try {
    await updateDoc(doc(db, "wishes", editingWishId), {
      name,
      image: normalizeUrl(editImgInput.value) || FALLBACK_IMG,
      link: normalizeUrl(editLinkInput.value),
      hint: (editHintInput.value || "").trim().slice(0, 240),
      stars: editStarsValue
    });
    closeEditWishModal();
  } catch (err) {
    console.error("Bewerken mislukt:", err);
    alert("Kon cadeau niet opslaan.");
  } finally {
    editSaveBtn.disabled = false;
  }
});

// Lightbox
function openLightbox(src, caption) {
  lightboxImg.src = src;
  lightboxImg.alt = caption || "Cadeau";
  lightboxCaption.textContent = caption || "";
  lightbox.classList.add("open");
}

function closeLightbox() {
  lightbox.classList.remove("open");
  lightboxImg.src = "";
}

lightboxClose.addEventListener("click", (e) => {
  e.stopPropagation();
  closeLightbox();
});
lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox) closeLightbox();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (lightbox.classList.contains("open")) closeLightbox();
    if (santaDrawModal.classList.contains("open")) closeSantaDrawModal();
    if (editWishModal.classList.contains("open")) closeEditWishModal();
  }
});

// Resize uploaded image to keep Firestore document size small & fast
function compressImageFile(file, maxWidth = 800, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(dataUrl);
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function resetUploadedImage() {
  uploadedImageDataUrl = "";
  imgFileInput.value = "";
  imgInput.disabled = false;
  uploadStatus.textContent = "Geen bestand gekozen";
  clearUploadBtn.style.display = "none";
}

imgFileInput.addEventListener("change", async () => {
  const file = imgFileInput.files && imgFileInput.files[0];
  if (!file) return;

  uploadStatus.textContent = "Foto verwerken...";
  try {
    const compressed = await compressImageFile(file);
    if (compressed.length > 750000) {
      resetUploadedImage();
      alert("Deze foto is te groot na verkleinen. Kies een kleinere afbeelding.");
      return;
    }
    uploadedImageDataUrl = compressed;
    imgInput.value = "";
    imgInput.disabled = true;
    uploadStatus.textContent = "Foto klaar: " + file.name;
    clearUploadBtn.style.display = "inline-block";
  } catch (err) {
    console.error(err);
    resetUploadedImage();
    alert("Kon deze afbeelding niet laden.");
  }
});

clearUploadBtn.addEventListener("click", resetUploadedImage);

document.querySelectorAll("#starPicker span").forEach((star) => {
  star.addEventListener("click", () => {
    selectedStars = Number(star.dataset.val);
    document.querySelectorAll("#starPicker span").forEach((s) => {
      s.classList.toggle("active", Number(s.dataset.val) <= selectedStars);
    });
  });
});

sortSelect.addEventListener("change", () => {
  sortMode = sortSelect.value;
  renderColumns();
});

hideClaimedCheckbox.addEventListener("change", () => {
  hideClaimedFilter = hideClaimedCheckbox.checked;
  renderColumns();
});

function sortAndFilterWishes(wishesList, isMine) {
  const filtered = wishesList.filter((w) => {
    if (hideClaimedFilter && !isMine && w.claimed) return false;
    return true;
  });

  return filtered.sort((a, b) => {
    const starsA = Math.max(1, Math.min(5, Number(a.stars) || 3));
    const starsB = Math.max(1, Math.min(5, Number(b.stars) || 3));
    const timeA = Number(a.createdAt) || 0;
    const timeB = Number(b.createdAt) || 0;

    if (sortMode === "stars_asc") {
      return starsA !== starsB ? starsA - starsB : timeB - timeA;
    }
    if (sortMode === "newest") {
      return timeB - timeA;
    }
    if (sortMode === "oldest") {
      return timeA - timeB;
    }
    return starsB !== starsA ? starsB - starsA : timeB - timeA;
  });
}

function renderColumns() {
  if (isAdminPageOpen) {
    columnsContainer.style.display = "none";
    return;
  }
  columnsContainer.style.display = "grid";

  columnsContainer.innerHTML = gezinsleden
    .map((member) => {
      const isMine = activeEditor === member;
      const memberWishes = sortAndFilterWishes(
        allWishes.filter((w) => (w.person || "").toLowerCase() === member),
        isMine
      );

      let bodyHtml = !currentUser
        ? '<div class="empty-msg">Log in via je naam om de lijstjes te bekijken.</div>'
        : '<div class="empty-msg">Nog geen cadeaus op dit lijstje.</div>';

      if (currentUser && memberWishes.length > 0) {
        const cards = memberWishes
          .map((w) => {
            const showClaimForViewer = !isMine;
            const claimedClass = showClaimForViewer && w.claimed ? " claimed-other" : "";
            const starsCount = Math.max(1, Math.min(5, Number(w.stars) || 3));
            const starText = "★".repeat(starsCount) + "☆".repeat(5 - starsCount);
            const safeShopUrl = normalizeUrl(w.link);
            const safeImgUrl = normalizeUrl(w.image) || FALLBACK_IMG;
            const safeName = escapeHtml(w.name);

            const hintHtml = w.hint
              ? `<div class="hint-box">💡 Notitie: ${escapeHtml(w.hint)}</div>`
              : "";

            const shopHtml = safeShopUrl
              ? `<a class="shop-link" href="${safeShopUrl}" target="_blank" rel="noopener noreferrer">Bekijk winkel ↗</a>`
              : "<span></span>";
            const claimHtml = showClaimForViewer
              ? `<button class="claim-btn" data-id="${w.id}" data-claimed="${w.claimed ? "1" : "0"}">${w.claimed ? "✅ Gekocht" : "🎁 Claim cadeau"}</button>`
              : "";
            const editHtml = isMine
              ? `<button class="edit-btn" data-id="${w.id}">Bewerk</button>`
              : "";
            const delHtml = isMine
              ? `<button class="del-btn" data-id="${w.id}">Verwijder</button>`
              : "";

            return (
              `<div class="card${claimedClass}">` +
                `<img class="wish-img" src="${safeImgUrl}" alt="${safeName}" data-caption="${safeName}" />` +
                `<div class="card-body">` +
                  `<strong>${safeName}</strong>` +
                  `<div class="stars">${starText}</div>` +
                  hintHtml +
                  `<div class="card-actions">` +
                    shopHtml +
                    `<div class="btn-group">${claimHtml}${editHtml}${delHtml}</div>` +
                  `</div>` +
                `</div>` +
              `</div>`
            );
          })
          .join("");

        bodyHtml = `<div class="card-list">${cards}</div>`;
      }

      const mineClass = isMine ? " is-mine" : "";
      const mineBadge = isMine ? '<span class="mine-tag">Jouw lijst</span>' : "";

      return (
        `<section class="person-col${mineClass}">` +
          `<div class="col-header">` +
            `<h2 class="col-title">${escapeHtml(member)}</h2>` +
            `<div class="col-header-right">${mineBadge}</div>` +
          `</div>` +
          bodyHtml +
        `</section>`
      );
    })
    .join("");

  columnsContainer.querySelectorAll("img.wish-img").forEach((imgEl) => {
    imgEl.addEventListener("click", () => {
      openLightbox(imgEl.src, imgEl.dataset.caption);
    });
  });

  columnsContainer.querySelectorAll(".claim-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!currentUser) return;
      const id = btn.dataset.id;
      const currentlyClaimed = btn.dataset.claimed === "1";
      try {
        await updateDoc(doc(db, "wishes", id), {
          claimed: !currentlyClaimed
        });
      } catch (err) {
        console.error(err);
        alert("Kon status niet aanpassen. Controleer je Firestore-regels.");
      }
    });
  });

  columnsContainer.querySelectorAll(".edit-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const wish = allWishes.find((w) => w.id === btn.dataset.id);
      if (wish) openEditWishModal(wish);
    });
  });

  columnsContainer.querySelectorAll(".del-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!currentUser || !activeEditor) return;
      const id = btn.dataset.id;
      try {
        await deleteDoc(doc(db, "wishes", id));
      } catch (err) {
        console.error(err);
        alert("Kon cadeau niet verwijderen.");
      }
    });
  });
}

document.getElementById("addBtn").addEventListener("click", async function () {
  if (!currentUser || !activeEditor) {
    return alert("Log eerst in via je naam.");
  }

  const addBtn = this;
  const name = document.getElementById("itemInput").value.trim();
  const image = uploadedImageDataUrl || normalizeUrl(imgInput.value);
  const link = normalizeUrl(document.getElementById("linkInput").value);
  const hint = (hintInput.value || "").trim().slice(0, 240);

  if (!name) {
    return alert("Vul een naam in voor het cadeau.");
  }

  addBtn.disabled = true;
  addBtn.textContent = "Bezig met opslaan...";

  try {
    await addDoc(wishesCollection, {
      person: activeEditor,
      name,
      image: image || FALLBACK_IMG,
      link,
      hint,
      stars: selectedStars,
      claimed: false,
      createdAt: Date.now()
    });

    document.getElementById("itemInput").value = "";
    imgInput.value = "";
    document.getElementById("linkInput").value = "";
    hintInput.value = "";
    resetUploadedImage();
  } catch (err) {
    console.error(err);
    alert("Opslaan mislukt! Controleer of je bent ingelogd en je Firestore Security Rules kloppen.");
  } finally {
    addBtn.disabled = false;
    addBtn.textContent = "+ Toevoegen aan mijn lijst";
  }
});

async function syncLocalStorageToFirestore() {
  if (!currentUser) return;
  if (localStorage.getItem(MIGRATED_FLAG_KEY) === "1") return;

  let localWishes = [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(MIGRATED_FLAG_KEY, "1");
      return;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(MIGRATED_FLAG_KEY, "1");
      return;
    }
    localWishes = parsed;
  } catch (e) {
    return;
  }

  try {
    const existingSnap = await getDocs(wishesCollection);
    const existingKeys = new Set(
      existingSnap.docs.map((d) => {
        const data = d.data() || {};
        return String(data.person || "").toLowerCase() + "::" + String(data.name || "").trim().toLowerCase();
      })
    );

    for (let i = 0; i < localWishes.length; i++) {
      const item = localWishes[i] || {};
      const person = String(item.person || "").toLowerCase().trim();
      const name = String(item.name || "").trim();
      if (person !== activeEditor || !name) continue;

      const key = person + "::" + name.toLowerCase();
      if (existingKeys.has(key)) continue;

      await addDoc(wishesCollection, {
        person,
        name,
        image: normalizeUrl(item.image) || FALLBACK_IMG,
        link: normalizeUrl(item.link),
        hint: String(item.hint || "").trim().slice(0, 240),
        stars: Math.max(1, Math.min(5, Number(item.stars) || 3)),
        claimed: Boolean(item.claimed),
        createdAt: Number(item.createdAt) || Date.now() - i * 1000
      });
      existingKeys.add(key);
    }

    localStorage.setItem(MIGRATED_FLAG_KEY, "1");
    localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch (err) {
    console.error("Migratie naar Firestore mislukt:", err);
  }
}

function stopListeners() {
  if (unsubscribeWishes) {
    unsubscribeWishes();
    unsubscribeWishes = null;
  }
  if (unsubscribeSettings) {
    unsubscribeSettings();
    unsubscribeSettings = null;
  }
  if (unsubscribeMySanta) {
    unsubscribeMySanta();
    unsubscribeMySanta = null;
  }
  if (unsubscribeMembers) {
    unsubscribeMembers();
    unsubscribeMembers = null;
  }
}

function startListeners() {
  stopListeners();

  unsubscribeMembers = onSnapshot(
    membersCollection,
    (snapshot) => {
      const extraMembers = snapshot.docs
        .map((d) => String((d.data() && d.data().name) || d.id || "").toLowerCase().trim())
        .filter((name) => Boolean(name) && !STANDAARD_LEDEN.includes(name));

      gezinsleden = [...STANDAARD_LEDEN, ...extraMembers];
      syncEditorUI();
      renderColumns();
    },
    (err) => {
      console.error("Members-listener fout:", err);
      gezinsleden = [...STANDAARD_LEDEN];
      syncEditorUI();
      renderColumns();
    }
  );

  const wishesQuery = query(wishesCollection, orderBy("createdAt", "desc"));
  unsubscribeWishes = onSnapshot(
    wishesQuery,
    (snapshot) => {
      allWishes = snapshot.docs.map((docSnap) => Object.assign({ id: docSnap.id }, docSnap.data()));
      renderColumns();
    },
    (err) => {
      console.error("Firestore fout:", err);
      allWishes = [];
      renderColumns();
    }
  );

  unsubscribeSettings = onSnapshot(
    globalSettingsDoc,
    (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() || {};
        applyTheme(data.theme || "kerst");
        secretSantaEnabled = Boolean(data.secretSantaEnabled);
      } else {
        applyTheme("kerst");
        secretSantaEnabled = false;
      }
      syncSecretSantaUI();
    },
    (err) => {
      console.error("Instellingen-listener fout:", err);
    }
  );

  if (activeEditor) {
    const mySantaDoc = doc(db, "secretSanta", activeEditor);
    unsubscribeMySanta = onSnapshot(
      mySantaDoc,
      (docSnap) => {
        if (docSnap.exists() && docSnap.data() && docSnap.data().target) {
          mySecretSantaMatch = String(docSnap.data().target).toLowerCase();
        } else {
          mySecretSantaMatch = null;
          isMatchHidden = false;
        }
        syncSecretSantaUI();
      },
      (err) => {
        console.error("Secret Santa-listener fout:", err);
      }
    );
  }
}

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  activeEditor = resolveMemberFromUser(user);
  mySecretSantaMatch = null;
  isMatchHidden = false;
  syncEditorUI();

  if (user) {
    startListeners();
    syncLocalStorageToFirestore();
  } else {
    stopListeners();
    gezinsleden = [...STANDAARD_LEDEN];
    allWishes = [];
    secretSantaEnabled = false;
    applyTheme("kerst");
    renderColumns();
  }
});

initHolidayDecor();
syncEditorUI();
renderColumns();

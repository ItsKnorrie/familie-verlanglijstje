import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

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
const globalSettingsDoc = doc(db, "settings", "global");

const GEZINSLEDEN = ["mama", "atse", "jorre", "fenne"];
const MEMBER_EMAILS = {
  mama: "mama@wishlist.local",
  atse: "atse@wishlist.local",
  jorre: "jorre@wishlist.local",
  fenne: "fenne@wishlist.local"
};
const EMAIL_TO_MEMBER = Object.fromEntries(
  Object.entries(MEMBER_EMAILS).map(([member, email]) => [email.toLowerCase(), member])
);

const LOCAL_STORAGE_KEY = "familie_verlanglijstje_items_v1";
const MIGRATED_FLAG_KEY = "familie_verlanglijstje_migrated_v1";
const FALLBACK_IMG = "https://placehold.co/400x300/222/fff?text=Cadeau";
const SLEIGH_INTERVAL_MS = 60000;

function triggerSleighFlyby() {
  if (document.body.classList.contains("theme-sinterklaas")) return;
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

function resolveMemberFromUser(user) {
  if (!user || !user.email) return null;
  const emailLower = user.email.toLowerCase().trim();
  if (EMAIL_TO_MEMBER[emailLower]) return EMAIL_TO_MEMBER[emailLower];
  const prefix = emailLower.split("@")[0];
  return GEZINSLEDEN.includes(prefix) ? prefix : null;
}

let currentUser = null;
let activeEditor = null;
let activeTheme = "kerst";
let isUpdatingTheme = false;
let pendingMemberForLogin = null;
let isSigningIn = false;
let selectedStars = 3;
let uploadedImageDataUrl = "";
let allWishes = [];
let unsubscribeWishes = null;
let unsubscribeSettings = null;

const pageTitle = document.getElementById("pageTitle");
const nameBar = document.getElementById("nameBar");
const lockBtn = document.getElementById("lockBtn");
const formBox = document.getElementById("formBox");
const formInfo = document.getElementById("formInfo");
const personInput = document.getElementById("personInput");
const imgInput = document.getElementById("imgInput");
const imgFileInput = document.getElementById("imgFileInput");
const uploadStatus = document.getElementById("uploadStatus");
const clearUploadBtn = document.getElementById("clearUploadBtn");

const passModal = document.getElementById("passModal");
const passTitle = document.getElementById("passTitle");
const passDesc = document.getElementById("passDesc");
const emailInput = document.getElementById("emailInput");
const passInput = document.getElementById("passInput");
const passError = document.getElementById("passError");
const passCancelBtn = document.getElementById("passCancelBtn");
const passSubmitBtn = document.getElementById("passSubmitBtn");

const settingsModal = document.getElementById("settingsModal");
const settingsCloseBtn = document.getElementById("settingsCloseBtn");
const tabThemesBtn = document.getElementById("tabThemesBtn");
const tabThemesPanel = document.getElementById("tabThemesPanel");
const themeKerstBtn = document.getElementById("themeKerstBtn");
const themeSinterklaasBtn = document.getElementById("themeSinterklaasBtn");
const themeKerstBadge = document.getElementById("themeKerstBadge");
const themeSinterklaasBadge = document.getElementById("themeSinterklaasBadge");

const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightboxImg");
const lightboxCaption = document.getElementById("lightboxCaption");
const lightboxClose = document.getElementById("lightboxClose");

function applyTheme(themeName) {
  activeTheme = themeName === "sinterklaas" ? "sinterklaas" : "kerst";
  const isSint = activeTheme === "sinterklaas";

  document.body.classList.toggle("theme-sinterklaas", isSint);
  document.title = isSint ? "Familie Sinterklaas Verlanglijstje" : "Familie Kerst Verlanglijstje";
  pageTitle.textContent = isSint ? "🎁 Familie Sinterklaas Verlanglijstje" : "🎄 Familie Verlanglijstje";

  themeKerstBtn.classList.toggle("active", !isSint);
  themeSinterklaasBtn.classList.toggle("active", isSint);
  themeKerstBadge.style.display = isSint ? "none" : "inline-block";
  themeSinterklaasBadge.style.display = isSint ? "inline-block" : "none";

  const canEditTheme = Boolean(currentUser && activeEditor === "jorre" && !isUpdatingTheme);
  themeKerstBtn.disabled = !canEditTheme;
  themeSinterklaasBtn.disabled = !canEditTheme;
}

async function selectGlobalTheme(themeName) {
  if (!currentUser || activeEditor !== "jorre" || isUpdatingTheme) return;
  const chosenTheme = themeName === "sinterklaas" ? "sinterklaas" : "kerst";

  isUpdatingTheme = true;
  applyTheme(chosenTheme);

  try {
    await setDoc(globalSettingsDoc, { theme: chosenTheme }, { merge: true });
  } catch (err) {
    console.error("Thema opslaan mislukt:", err);
    alert("Kon thema niet opslaan voor iedereen. Controleer je Firestore Security Rules voor settings/global.");
  } finally {
    isUpdatingTheme = false;
    applyTheme(activeTheme);
  }
}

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
  passDesc.textContent = "Vul het wachtwoord in voor " + (MEMBER_EMAILS[member] || member) + ".";
  emailInput.value = MEMBER_EMAILS[member] || "";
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
    return "Onjuist e-mailadres of wachtwoord.";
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

function openSettingsModal() {
  tabThemesBtn.classList.add("active");
  tabThemesPanel.style.display = "block";
  applyTheme(activeTheme);
  settingsModal.classList.add("open");
}

function closeSettingsModal() {
  settingsModal.classList.remove("open");
}

tabThemesBtn.addEventListener("click", () => {
  tabThemesBtn.classList.add("active");
  tabThemesPanel.style.display = "block";
});
themeKerstBtn.addEventListener("click", () => selectGlobalTheme("kerst"));
themeSinterklaasBtn.addEventListener("click", () => selectGlobalTheme("sinterklaas"));
settingsCloseBtn.addEventListener("click", closeSettingsModal);
settingsModal.addEventListener("click", (e) => {
  if (e.target === settingsModal) closeSettingsModal();
});

function renderNameButtons() {
  nameBar.innerHTML = GEZINSLEDEN.map((member) => {
    const isActive = activeEditor === member;
    return (
      '<button type="button" class="name-btn' +
      (isActive ? " active" : "") +
      '" data-member="' +
      member +
      '">' +
      member +
      "</button>"
    );
  }).join("");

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

  if (currentUser && activeEditor) {
    lockBtn.style.display = "inline-block";
    formBox.style.display = "grid";
    formInfo.textContent = "Ingelogd als " + activeEditor + " (" + currentUser.email + ").";
    personInput.value = activeEditor;
  } else if (currentUser) {
    lockBtn.style.display = "inline-block";
    formBox.style.display = "none";
    personInput.value = "";
  } else {
    lockBtn.style.display = "none";
    formBox.style.display = "none";
    personInput.value = "";
  }
}

lockBtn.addEventListener("click", async () => {
  closeSettingsModal();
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
    if (settingsModal.classList.contains("open")) closeSettingsModal();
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

function sortByStarsDesc(wishesList) {
  return wishesList.slice().sort((a, b) => {
    const starsA = Math.max(1, Math.min(5, Number(a.stars) || 3));
    const starsB = Math.max(1, Math.min(5, Number(b.stars) || 3));
    if (starsB !== starsA) return starsB - starsA;
    return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
  });
}

function renderColumns() {
  const container = document.getElementById("columnsContainer");

  container.innerHTML = GEZINSLEDEN.map((member) => {
    const isMine = activeEditor === member;
    const memberWishes = sortByStarsDesc(
      allWishes.filter((w) => (w.person || "").toLowerCase() === member)
    );

    let bodyHtml = !currentUser
      ? '<div class="empty-msg">Log in via je naam om de lijstjes te bekijken.</div>'
      : '<div class="empty-msg">Nog geen cadeaus op dit lijstje.</div>';

    if (currentUser && memberWishes.length > 0) {
      const cards = memberWishes.map((w) => {
        const showClaimForViewer = !isMine;
        const claimedClass = showClaimForViewer && w.claimed ? " claimed-other" : "";
        const starsCount = Math.max(1, Math.min(5, Number(w.stars) || 3));
        const starText = "★".repeat(starsCount) + "☆".repeat(5 - starsCount);
        const safeShopUrl = normalizeUrl(w.link);
        const safeImgUrl = normalizeUrl(w.image) || FALLBACK_IMG;
        const safeName = escapeHtml(w.name);

        const shopHtml = safeShopUrl
          ? '<a class="shop-link" href="' + safeShopUrl + '" target="_blank" rel="noopener noreferrer">Bekijk winkel ↗</a>'
          : "<span></span>";
        const claimHtml = showClaimForViewer
          ? '<button class="claim-btn" data-id="' + w.id + '" data-claimed="' + (w.claimed ? "1" : "0") + '">' + (w.claimed ? "✅ Gekocht" : "🎁 Claim cadeau") + "</button>"
          : "";
        const delHtml = isMine
          ? '<button class="del-btn" data-id="' + w.id + '">Verwijder</button>'
          : "";

        return (
          '<div class="card' + claimedClass + '">' +
            '<img class="wish-img" src="' + safeImgUrl + '" alt="' + safeName + '" data-caption="' + safeName + '" />' +
            '<div class="card-body">' +
              "<strong>" + safeName + "</strong>" +
              '<div class="stars">' + starText + "</div>" +
              '<div class="card-actions">' +
                shopHtml +
                '<div class="btn-group">' + claimHtml + delHtml + "</div>" +
              "</div>" +
            "</div>" +
          "</div>"
        );
      }).join("");

      bodyHtml = '<div class="card-list">' + cards + "</div>";
    }

    const mineClass = isMine ? " is-mine" : "";
    const mineBadge = isMine ? '<span class="mine-tag">Jouw lijst</span>' : "";
    const jorreGearBtn = member === "jorre" && isMine
      ? '<button type="button" class="gear-btn" id="jorreSettingsBtn" title="Instellingen" aria-label="Instellingen voor Jorre">⚙️</button>'
      : "";

    return (
      '<section class="person-col' + mineClass + '">' +
        '<div class="col-header">' +
          '<h2 class="col-title">' + member + "</h2>" +
          '<div class="col-header-right">' + mineBadge + jorreGearBtn + "</div>" +
        "</div>" +
        bodyHtml +
      "</section>"
    );
  }).join("");

  const jorreSettingsBtn = document.getElementById("jorreSettingsBtn");
  if (jorreSettingsBtn) {
    jorreSettingsBtn.addEventListener("click", openSettingsModal);
  }

  container.querySelectorAll("img.wish-img").forEach((imgEl) => {
    imgEl.addEventListener("click", () => {
      openLightbox(imgEl.src, imgEl.dataset.caption);
    });
  });

  container.querySelectorAll(".claim-btn").forEach((btn) => {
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

  container.querySelectorAll(".del-btn").forEach((btn) => {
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

  if (!name) {
    return alert("Vul een naam in voor het cadeau.");
  }

  addBtn.disabled = true;
  addBtn.textContent = "Bezig met opslaan...";

  try {
    await addDoc(wishesCollection, {
      person: activeEditor,
      name: name,
      image: image || FALLBACK_IMG,
      link: link,
      stars: selectedStars,
      claimed: false,
      createdAt: Date.now()
    });

    document.getElementById("itemInput").value = "";
    imgInput.value = "";
    document.getElementById("linkInput").value = "";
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
        person: person,
        name: name,
        image: normalizeUrl(item.image) || FALLBACK_IMG,
        link: normalizeUrl(item.link),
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

function startListeners() {
  if (unsubscribeWishes) {
    unsubscribeWishes();
    unsubscribeWishes = null;
  }
  if (unsubscribeSettings) {
    unsubscribeSettings();
    unsubscribeSettings = null;
  }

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
      } else {
        applyTheme("kerst");
      }
    },
    (err) => {
      console.error("Instellingen-listener fout:", err);
    }
  );
}

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  activeEditor = resolveMemberFromUser(user);
  syncEditorUI();

  if (user) {
    startListeners();
    syncLocalStorageToFirestore();
  } else {
    if (unsubscribeWishes) {
      unsubscribeWishes();
      unsubscribeWishes = null;
    }
    if (unsubscribeSettings) {
      unsubscribeSettings();
      unsubscribeSettings = null;
    }
    allWishes = [];
    applyTheme("kerst");
    renderColumns();
  }
});

initHolidayDecor();
syncEditorUI();
renderColumns();

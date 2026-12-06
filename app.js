import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  doc,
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
const db = getFirestore(app);
const wishesCollection = collection(db, "wishes");

const GEZINSLEDEN = ["mama", "atse", "jorre", "fenne"];
const LOCAL_STORAGE_KEY = "familie_verlanglijstje_items_v1";
const MIGRATED_FLAG_KEY = "familie_verlanglijstje_migrated_v1";
const FALLBACK_IMG = "https://placehold.co/400x300/222/fff?text=Cadeau";
const SLEIGH_INTERVAL_MS = 60000;

function triggerSleighFlyby() {
  const sleigh = document.getElementById("sleighScene");
  if (!sleigh) return;

  sleigh.classList.remove("fly-now");
  void sleigh.offsetWidth;
  sleigh.classList.add("fly-now");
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

  triggerSleighFlyby();
  setInterval(triggerSleighFlyby, SLEIGH_INTERVAL_MS);
}

function normalizeUrl(rawUrl) {
  const cleaned = (rawUrl || "").trim().replace(/^["']+|["']+$/g, "");
  if (!cleaned) return "";
  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned;
  }
  return "https://" + cleaned;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text || "";
  return div.innerHTML;
}

function detectEditorFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = (params.get("persoon") || "").toLowerCase().trim();
  const fromHash = window.location.hash.replace(/^#/, "").toLowerCase().trim();
  const pathParts = window.location.pathname.split("/").filter(Boolean);
  const fromPath = (pathParts[pathParts.length - 1] || "").toLowerCase().trim();

  for (const candidate of [fromQuery, fromHash, fromPath]) {
    if (GEZINSLEDEN.includes(candidate)) {
      return candidate;
    }
  }
  return null;
}

const activeEditor = detectEditorFromUrl();
let selectedStars = 3;
let allWishes = [];

const statusEl = document.getElementById("editorStatus");
const formBox = document.getElementById("formBox");
const formInfo = document.getElementById("formInfo");
const personInput = document.getElementById("personInput");

if (activeEditor) {
  statusEl.textContent = "Bewerken als: " + activeEditor;
  formBox.style.display = "grid";
  formInfo.textContent = "Je bewerkt nu het lijstje van " + activeEditor + ".";
  personInput.value = activeEditor;
} else {
  statusEl.textContent = "Alleen bekijken (gebruik ?persoon=naam in de link om te bewerken)";
}

document.querySelectorAll("#starPicker span").forEach(function (star) {
  star.addEventListener("click", function () {
    selectedStars = Number(star.dataset.val);
    document.querySelectorAll("#starPicker span").forEach(function (s) {
      s.classList.toggle("active", Number(s.dataset.val) <= selectedStars);
    });
  });
});

function renderColumns() {
  const container = document.getElementById("columnsContainer");

  container.innerHTML = GEZINSLEDEN.map(function (member) {
    const isMine = activeEditor === member;
    const memberWishes = allWishes.filter(function (w) {
      return (w.person || "").toLowerCase() === member;
    });

    let bodyHtml = '<div class="empty-msg">Nog geen cadeaus op dit lijstje.</div>';
    if (memberWishes.length > 0) {
      const cards = memberWishes.map(function (w) {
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
            '<img src="' + safeImgUrl + '" alt="' + safeName + '" />' +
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

    return (
      '<section class="person-col' + mineClass + '">' +
        '<div class="col-header">' +
          '<h2 class="col-title">' + member + "</h2>" +
          mineBadge +
        "</div>" +
        bodyHtml +
      "</section>"
    );
  }).join("");

  container.querySelectorAll(".claim-btn").forEach(function (btn) {
    btn.addEventListener("click", async function () {
      const id = btn.dataset.id;
      const currentlyClaimed = btn.dataset.claimed === "1";
      try {
        await updateDoc(doc(db, "wishes", id), {
          claimed: !currentlyClaimed
        });
      } catch (err) {
        console.error(err);
        alert("Kon status niet aanpassen. Controleer je internetverbinding of Firestore-regels.");
      }
    });
  });

  container.querySelectorAll(".del-btn").forEach(function (btn) {
    btn.addEventListener("click", async function () {
      if (!activeEditor) return;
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
  if (!activeEditor) {
    return alert("Je kunt enkel toevoegen via jouw persoonlijke link.");
  }

  const addBtn = this;
  const name = document.getElementById("itemInput").value.trim();
  const image = normalizeUrl(document.getElementById("imgInput").value);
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
    document.getElementById("imgInput").value = "";
    document.getElementById("linkInput").value = "";
  } catch (err) {
    console.error(err);
    alert("Opslaan mislukt! Controleer of Firestore in Firebase is aangemaakt in 'test mode'.");
  } finally {
    addBtn.disabled = false;
    addBtn.textContent = "+ Toevoegen aan mijn lijst";
  }
});

async function syncLocalStorageToFirestore() {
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
      existingSnap.docs.map(function (d) {
        const data = d.data() || {};
        return String(data.person || "").toLowerCase() + "::" + String(data.name || "").trim().toLowerCase();
      })
    );

    for (let i = 0; i < localWishes.length; i++) {
      const item = localWishes[i] || {};
      const person = String(item.person || "").toLowerCase().trim();
      const name = String(item.name || "").trim();
      if (!GEZINSLEDEN.includes(person) || !name) continue;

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

// Live luisteren naar alle wijzigingen in Firestore
const wishesQuery = query(wishesCollection, orderBy("createdAt", "desc"));
onSnapshot(
  wishesQuery,
  function (snapshot) {
    allWishes = snapshot.docs.map(function (docSnap) {
      return Object.assign({ id: docSnap.id }, docSnap.data());
    });
    renderColumns();
  },
  function (err) {
    console.error("Firestore fout:", err);
    renderColumns();
  }
);

initHolidayDecor();
renderColumns();
syncLocalStorageToFirestore();

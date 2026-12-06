const GEZINSLEDEN = ["mama", "atse", "jorre", "fenne"];
const STORAGE_KEY = "familie_verlanglijstje_items_v1";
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

try {
  allWishes = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  if (!Array.isArray(allWishes)) {
    allWishes = [];
  }
} catch (e) {
  allWishes = [];
}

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

document.getElementById("themeToggle").addEventListener("click", function () {
  document.body.classList.toggle("sinterklaas");
  const isSint = document.body.classList.contains("sinterklaas");
  document.getElementById("pageTitle").textContent = isSint
    ? "🚢 Familie Sinterklaas Verlanglijstje"
    : "🎄 Familie Kerst Verlanglijstje";
  this.textContent = isSint ? "Naar Kerst 🎄" : "Naar Sinterklaas 🎁";
});

document.querySelectorAll("#starPicker span").forEach(function (star) {
  star.addEventListener("click", function () {
    selectedStars = Number(star.dataset.val);
    document.querySelectorAll("#starPicker span").forEach(function (s) {
      s.classList.toggle("active", Number(s.dataset.val) <= selectedStars);
    });
  });
});

function saveWishes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(allWishes));
}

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

        const shopHtml = safeShopUrl
          ? '<a class="shop-link" href="' + safeShopUrl + '" target="_blank" rel="noopener noreferrer">Bekijk winkel ↗</a>'
          : "<span></span>";
        const claimHtml = showClaimForViewer
          ? '<button class="claim-btn" data-id="' + w.id + '">' + (w.claimed ? "✅ Gekocht" : "🎁 Claim cadeau") + "</button>"
          : "";
        const delHtml = isMine
          ? '<button class="del-btn" data-id="' + w.id + '">Verwijder</button>'
          : "";

        return (
          '<div class="card' + claimedClass + '">' +
            '<img src="' + safeImgUrl + '" alt="' + w.name + '" />' +
            '<div class="card-body">' +
              "<strong>" + w.name + "</strong>" +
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
    btn.addEventListener("click", function () {
      const id = btn.dataset.id;
      allWishes = allWishes.map(function (w) {
        return w.id === id ? Object.assign({}, w, { claimed: !w.claimed }) : w;
      });
      saveWishes();
      renderColumns();
    });
  });

  container.querySelectorAll(".del-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (!activeEditor) return;
      const id = btn.dataset.id;
      allWishes = allWishes.filter(function (w) {
        return w.id !== id;
      });
      saveWishes();
      renderColumns();
    });
  });
}

document.getElementById("addBtn").addEventListener("click", function () {
  if (!activeEditor) {
    return alert("Je kunt enkel toevoegen via jouw persoonlijke link.");
  }

  const name = document.getElementById("itemInput").value.trim();
  const image = normalizeUrl(document.getElementById("imgInput").value);
  const link = normalizeUrl(document.getElementById("linkInput").value);

  if (!name) {
    return alert("Vul een naam in voor het cadeau.");
  }

  allWishes.unshift({
    id: String(Date.now()) + "_" + Math.random().toString(36).slice(2, 7),
    person: activeEditor,
    name: name,
    image: image || FALLBACK_IMG,
    link: link,
    stars: selectedStars,
    claimed: false
  });

  saveWishes();
  renderColumns();

  document.getElementById("itemInput").value = "";
  document.getElementById("imgInput").value = "";
  document.getElementById("linkInput").value = "";
});

initHolidayDecor();
renderColumns();
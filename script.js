// YOUR LIVE FIREBASE CLOUD CONFIGURATION:
const firebaseConfig = {
  apiKey: "AIzaSyD8RxwR9STf23myvLgJpqtLYePbgS6Zg7E",
  authDomain: "shangrila-tech.firebaseapp.com",
  projectId: "shangrila-tech",
  storageBucket: "shangrila-tech.firebasestorage.app",
  messagingSenderId: "916509808554",
  appId: "1:916509808554:web:7a56d3868a7d8236f0fdd3"
};

// Initialize Firebase Cloud Database
let db = null;
if (typeof firebase !== "undefined") {
  firebase.initializeApp(firebaseConfig);
  db = firebase.firestore();
}

// SET YOUR SECRET OWNER PIN HERE:
const OWNER_PIN = "1234";
const SHOP_WHATSAPP = "264817222106";
let isOwnerUnlocked = false;
let editingProductId = null;
let currentSpecialImage = "";
let currentSpecialData = null;

// Automatically ensure price starts with "N$ " when a number is typed
function formatNamibianDollar(val) {
  const cleaned = String(val || "").trim();
  if (!cleaned) return "";
  // Strip any existing N$, NAD, or $ prefix so we never double-prefix (e.g., "N$ N$ 150")
  const withoutPrefix = cleaned.replace(/^(n\$|nad|\$)\s*/i, "").trim();
  return withoutPrefix ? `N$ ${withoutPrefix}` : "";
}

// Mobile Navigation Toggle
const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

if (menuToggle && navLinks) {
  menuToggle.addEventListener("click", () => {
    navLinks.classList.toggle("show");
  });
}

// Category Display Names
const categoryTitles = {
  "screen-protectors": "💎 Screen Protectors",
  "phone-cases": "📱 Phone Cases",
  "chargers": "🔌 Chargers & Cables",
  "power-banks": "🔋 Power Banks",
  "audio": "🎧 Earbuds & Speakers",
  "gadgets": "⌚ Phones, Laptops & Gadgets"
};

let products = [];
let currentCategory = "screen-protectors";

// ==========================================
// TAP-TO-ZOOM PRODUCT & SPECIAL LIGHTBOX MODAL
// ==========================================
function ensureImageLightbox() {
  if (document.getElementById("productLightboxModal")) return;

  const modal = document.createElement("div");
  modal.id = "productLightboxModal";
  modal.style.cssText = "display:none; position:fixed; inset:0; z-index:9999; background:rgba(6, 17, 26, 0.88); backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px); align-items:center; justify-content:center; padding:20px; cursor:zoom-out;";
  modal.innerHTML = `
    <div onclick="event.stopPropagation()" style="position:relative; max-width:92vw; max-height:88vh; background:#ffffff; border-radius:18px; padding:16px; box-shadow:0 25px 60px rgba(0,0,0,0.65); border:2px solid #10b981; display:flex; flex-direction:column; align-items:center; cursor:default;">
      <button type="button" onclick="closeImageLightbox()" aria-label="Close zoomed image" style="position:absolute; top:-14px; right:-14px; width:36px; height:36px; border-radius:50%; background:#0f172a; color:#ffffff; border:2px solid #34d399; font-size:1rem; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 12px rgba(0,0,0,0.4);">✖</button>
      <img id="lightboxImg" src="" alt="Zoomed Product" style="max-width:85vw; max-height:68vh; object-fit:contain; border-radius:10px;">
      <div style="width:100%; margin-top:12px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; border-top:1px solid #e2e8f0; padding-top:10px;">
        <div>
          <div id="lightboxTitle" style="font-weight:800; color:#0f172a; font-size:1.05rem;"></div>
          <div id="lightboxPrice" style="font-weight:800; color:#059669; font-size:0.95rem;"></div>
        </div>
        <a id="lightboxWaBtn" href="#" target="_blank" class="btn btn-small" style="text-decoration:none;">💬 Order on WhatsApp</a>
      </div>
    </div>
  `;

  modal.addEventListener("click", closeImageLightbox);
  document.body.appendChild(modal);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeImageLightbox();
  });
}

function showLightboxContent(imageSrc, title, price, waText, buttonLabel) {
  if (!imageSrc) return;
  ensureImageLightbox();

  const modal = document.getElementById("productLightboxModal");
  document.getElementById("lightboxImg").src = imageSrc;
  document.getElementById("lightboxTitle").textContent = title || "";
  document.getElementById("lightboxPrice").textContent = price || "";

  const waBtn = document.getElementById("lightboxWaBtn");
  waBtn.textContent = buttonLabel || "💬 Order on WhatsApp";
  waBtn.href = `https://wa.me/${SHOP_WHATSAPP}?text=${encodeURIComponent(waText)}`;

  modal.style.display = "flex";
}

function openImageLightbox(productId) {
  const item = products.find((p) => p.id === productId);
  if (!item || !item.image) return;

  const displayPrice = formatNamibianDollar(item.price);
  showLightboxContent(
    item.image,
    item.name,
    displayPrice,
    `Hi Shangrila Tech! I'm interested in: ${item.name} (${displayPrice})`,
    "💬 Order on WhatsApp"
  );
}

function openSpecialLightbox() {
  if (!currentSpecialData || !currentSpecialData.image) return;

  const displayPrice = formatNamibianDollar(currentSpecialData.price);
  showLightboxContent(
    currentSpecialData.image,
    currentSpecialData.title,
    displayPrice,
    `Hi Shangrila Tech! I'd like to claim the special: ${currentSpecialData.title} (${displayPrice})`,
    "💬 Claim Special on WhatsApp"
  );
}

function closeImageLightbox() {
  const modal = document.getElementById("productLightboxModal");
  if (modal) modal.style.display = "none";
}

// Load products live from Firebase Cloud for ALL visitors
function listenToCloudProducts() {
  if (!db) {
    openCategory(currentCategory);
    return;
  }

  db.collection("products")
    .orderBy("createdAt", "desc")
    .onSnapshot((snapshot) => {
      products = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
      }));
      renderOwnerManageList();
      openCategory(currentCategory);
    });
}

// Secret Owner Unlock (via corner gear icon or Alt+A)
function unlockOwnerMode() {
  if (document.getElementById("specialAdminPanel") && !document.getElementById("adminPanel")) {
    unlockSpecialEditor();
    return;
  }

  if (isOwnerUnlocked) {
    const panel = document.getElementById("adminPanel");
    if (panel) {
      panel.style.display = "block";
      panel.scrollIntoView({ behavior: "smooth" });
    }
    return;
  }

  const enteredPin = prompt("Enter Owner PIN:");
  if (enteredPin === OWNER_PIN) {
    isOwnerUnlocked = true;
    const panel = document.getElementById("adminPanel");
    if (panel) {
      panel.style.display = "block";
      panel.scrollIntoView({ behavior: "smooth" });
    }
    renderOwnerManageList();
    openCategory(currentCategory);
  } else if (enteredPin !== null) {
    alert("Incorrect PIN.");
  }
}

// Lock Owner Mode again
function lockOwnerMode() {
  isOwnerUnlocked = false;
  cancelEdit();
  const panel = document.getElementById("adminPanel");
  if (panel) panel.style.display = "none";
  openCategory(currentCategory);
}

// Keyboard shortcut (Alt + A)
document.addEventListener("keydown", (e) => {
  if (e.altKey && e.key.toLowerCase() === "a") {
    unlockOwnerMode();
  }
});

// Switch to a single separate category view
function openCategory(category) {
  currentCategory = category;

  document.querySelectorAll(".pill").forEach((pill) => pill.classList.remove("active"));
  const activeTab = document.getElementById(`tab-${category}`);
  if (activeTab) activeTab.classList.add("active");

  const titleEl = document.getElementById("active-category-title");
  const grid = document.getElementById("active-category-grid");
  if (!titleEl || !grid) return;

  titleEl.textContent = categoryTitles[category] || "Products";
  grid.innerHTML = "";

  const categoryItems = products.filter((item) => item.category === category);

  if (categoryItems.length === 0) {
    grid.innerHTML = `<p style="color:#64748b; font-style:italic;">No products added to ${categoryTitles[category]} yet.</p>`;
    return;
  }

  categoryItems.forEach((item) => {
    const card = document.createElement("div");
    card.className = "card";
    const displayPrice = formatNamibianDollar(item.price);

    const imageHTML = item.image
      ? `<div onclick="openImageLightbox('${item.id}')" title="Tap to zoom" style="position:relative; width:100%; height:155px; background:#f8fafc; border-radius:8px; margin-bottom:10px; display:flex; align-items:center; justify-content:center; overflow:hidden; padding:6px; border:1px solid #e2e8f0; cursor:zoom-in;">
           <img src="${item.image}" alt="${item.name}" style="max-width:100%; max-height:100%; object-fit:contain; border-radius:4px;">
           <span style="position:absolute; bottom:6px; right:6px; background:rgba(15,23,42,0.72); color:#ffffff; font-size:0.7rem; font-weight:700; padding:2px 7px; border-radius:20px; pointer-events:none;">🔍 Tap</span>
         </div>`
      : `<div class="card-icon" style="font-size:1.6rem; margin-bottom:8px;">📦</div>`;

    const waMessage = encodeURIComponent(`Hi Shangrila Tech! I'm interested in: ${item.name} (${displayPrice})`);

    const ownerActionsHTML = isOwnerUnlocked
      ? `<button onclick="startEditProduct('${item.id}')" style="background:#dbeafe; color:#1d4ed8; border:1px solid #93c5fd; padding:7px 12px; border-radius:50px; cursor:pointer; font-weight:700; font-size:0.8rem;">✏️ Edit</button>
         <button onclick="deleteProduct('${item.id}')" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:7px 12px; border-radius:50px; cursor:pointer; font-weight:700; font-size:0.8rem;">🗑️ Remove</button>`
      : "";

    card.innerHTML = `
      ${imageHTML}
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
        <h3 style="margin:0;">${item.name}</h3>
        <span style="background:#d1fae5; color:#065f46; font-weight:800; padding:3px 9px; border-radius:20px; font-size:0.8rem; white-space:nowrap;">${displayPrice}</span>
      </div>
      <p>${item.desc}</p>
      <div style="display:flex; gap:8px; align-items:center; margin-top:10px; flex-wrap:wrap;">
        <a href="https://wa.me/${SHOP_WHATSAPP}?text=${waMessage}" target="_blank" class="btn btn-small">Order on WhatsApp</a>
        ${ownerActionsHTML}
      </div>
    `;

    grid.appendChild(card);
  });
}

// Automatically shrink & compress uploaded phone photos so they upload fast to Firestore
function compressImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSide = 900;
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxSide) {
          height *= maxSide / width;
          width = maxSide;
        } else if (height > maxSide) {
          width *= maxSide / height;
          height = maxSide;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// Load an existing product into the form for editing
function startEditProduct(id) {
  const item = products.find((p) => p.id === id);
  if (!item) return;

  editingProductId = id;

  const panel = document.getElementById("adminPanel");
  if (panel) {
    panel.style.display = "block";
    panel.scrollIntoView({ behavior: "smooth" });
  }

  document.getElementById("prodCategory").value = item.category;
  document.getElementById("prodName").value = item.name;
  document.getElementById("prodPrice").value = formatNamibianDollar(item.price);
  document.getElementById("prodDesc").value = item.desc;
  document.getElementById("prodImage").value = "";

  const form = document.querySelector("#adminPanel form");
  form.querySelector('button[type="submit"]').textContent = "💾 Save Changes";

  if (!document.getElementById("cancelEditBtn")) {
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.id = "cancelEditBtn";
    cancelBtn.textContent = "Cancel Edit";
    cancelBtn.style.cssText = "width:100%; margin-top:10px; padding:10px; border-radius:50px; border:1px solid #cbd5e1; background:#f1f5f9; color:#334155; font-weight:700; cursor:pointer;";
    cancelBtn.onclick = cancelEdit;
    form.appendChild(cancelBtn);
  }
}

function cancelEdit() {
  editingProductId = null;
  const form = document.querySelector("#adminPanel form");
  if (form) {
    form.reset();
    form.querySelector('button[type="submit"]').textContent = "✅ Publish Product";
  }
  const cancelBtn = document.getElementById("cancelEditBtn");
  if (cancelBtn) cancelBtn.remove();
}

// Save new or edited product directly to Firebase Cloud
async function addNewProduct(event) {
  event.preventDefault();
  if (!db) return;

  const category = document.getElementById("prodCategory").value;
  const name = document.getElementById("prodName").value;
  const price = formatNamibianDollar(document.getElementById("prodPrice").value);
  const desc = document.getElementById("prodDesc").value;
  const fileInput = document.getElementById("prodImage");

  const submitBtn = event.target.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = "⏳ Saving to Cloud...";

  try {
    let imageData = "";
    const hasNewFile = fileInput.files && fileInput.files[0];

    if (hasNewFile) {
      imageData = await compressImage(fileInput.files[0]);
    }

    if (editingProductId !== null) {
      const existing = products.find((p) => p.id === editingProductId);
      await db.collection("products").doc(editingProductId).update({
        name,
        price,
        category,
        desc,
        image: hasNewFile ? imageData : (existing ? existing.image : "")
      });
      cancelEdit();
      openCategory(category);
      alert("✅ Product updated for all visitors!");
    } else {
      await db.collection("products").add({
        name,
        price,
        category,
        desc,
        image: imageData,
        createdAt: Date.now()
      });
      event.target.reset();
      openCategory(category);
      alert("✅ Product published live for all visitors!");
    }
  } catch (err) {
    alert("Error saving to cloud: " + err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = editingProductId !== null ? "💾 Save Changes" : "✅ Publish Product";
  }
}

// Delete product from Firebase Cloud
async function deleteProduct(id) {
  if (!confirm("Remove this item for all visitors?")) return;
  if (editingProductId === id) cancelEdit();
  await db.collection("products").doc(id).delete();
}

// Owner Edit/Remove quick list
function renderOwnerManageList() {
  const adminCard = document.querySelector("#adminPanel .form-card");
  if (!adminCard) return;

  let managerBox = document.getElementById("ownerRemoveBox");
  if (!managerBox) {
    managerBox = document.createElement("div");
    managerBox.id = "ownerRemoveBox";
    managerBox.style.cssText = "margin-top: 24px; padding-top: 18px; border-top: 1px solid #cbd5e1;";
    adminCard.appendChild(managerBox);
  }

  if (products.length === 0) {
    managerBox.innerHTML = `<p style="color:#64748b; font-size:0.9rem;">No products currently in cloud.</p>`;
    return;
  }

  const listItems = products
    .map(
      (item) => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; margin-bottom:8px; gap:8px;">
        <span style="font-size:0.88rem; font-weight:600; color:#0f172a;">${item.name} <small style="color:#64748b;">(${formatNamibianDollar(item.price)})</small></span>
        <div style="display:flex; gap:6px;">
          <button type="button" onclick="startEditProduct('${item.id}')" style="background:#dbeafe; color:#1d4ed8; border:1px solid #93c5fd; padding:5px 9px; border-radius:6px; cursor:pointer; font-weight:700; font-size:0.78rem;">✏️ Edit</button>
          <button type="button" onclick="deleteProduct('${item.id}')" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:5px 9px; border-radius:6px; cursor:pointer; font-weight:700; font-size:0.78rem;">🗑️ Remove</button>
        </div>
      </div>`
    )
    .join("");

  managerBox.innerHTML = `
    <h3 style="font-size:1.05rem; margin-bottom:10px; color:#0f172a;">🛠️ Edit or Remove Cloud Products</h3>
    <div style="max-height: 220px; overflow-y: auto;">${listItems}</div>`;
}

// ==========================================
// HOME PAGE SPECIAL BANNER & OWNER MANAGER
// ==========================================
function listenToHomeSpecial() {
  const banner = document.getElementById("homeSpecialBanner");
  if (!db || !banner) return;

  db.collection("settings").doc("homeSpecial").onSnapshot((doc) => {
    if (!doc.exists) {
      banner.style.display = "none";
      currentSpecialImage = "";
      currentSpecialData = null;
      const form = document.querySelector("#specialAdminPanel form");
      if (form) form.reset();
      return;
    }

    const data = doc.data();
    currentSpecialData = data;
    currentSpecialImage = data.image || "";
    const formattedPrice = formatNamibianDollar(data.price);
    const formattedOldPrice = formatNamibianDollar(data.oldPrice);

    if (document.getElementById("specTitle")) {
      document.getElementById("specActive").checked = !!data.active;
      document.getElementById("specBadge").value = data.badge || "🔥 Limited Special";
      document.getElementById("specTitle").value = data.title || "";
      document.getElementById("specPrice").value = formattedPrice;
      document.getElementById("specOldPrice").value = formattedOldPrice;
      document.getElementById("specDesc").value = data.desc || "";
    }

    if (!data.active) {
      banner.style.display = "none";
      return;
    }

    document.getElementById("specialBadge").textContent = data.badge || "🔥 Special Offer";
    document.getElementById("specialTitle").textContent = data.title || "";
    document.getElementById("specialDesc").textContent = data.desc || "";
    document.getElementById("specialPrice").textContent = formattedPrice;
    document.getElementById("specialOldPrice").textContent = formattedOldPrice;

    const imgWrap = document.getElementById("specialImageWrap");
    const imgEl = document.getElementById("specialImage");
    if (data.image && imgWrap && imgEl) {
      imgEl.src = data.image;
      imgWrap.style.display = "flex";
      imgWrap.style.cursor = "zoom-in";
      imgWrap.title = "Tap to zoom";
      imgWrap.onclick = openSpecialLightbox;

      let zoomPill = document.getElementById("specialZoomPill");
      if (!zoomPill) {
        zoomPill = document.createElement("span");
        zoomPill.id = "specialZoomPill";
        zoomPill.textContent = "🔍 Tap";
        zoomPill.style.cssText = "position:absolute; bottom:5px; right:5px; background:rgba(15,23,42,0.78); color:#ffffff; font-size:0.68rem; font-weight:700; padding:2px 6px; border-radius:20px; pointer-events:none;";
        imgWrap.appendChild(zoomPill);
      }
    } else if (imgWrap) {
      imgWrap.style.display = "none";
    }

    const msg = encodeURIComponent(`Hi Shangrila Tech! I'd like to claim the special: ${data.title} (${formattedPrice})`);
    document.getElementById("specialWaBtn").href = `https://wa.me/${SHOP_WHATSAPP}?text=${msg}`;

    banner.style.display = "block";
  });
}

function unlockSpecialEditor() {
  const panel = document.getElementById("specialAdminPanel");
  if (!panel) return;

  if (isOwnerUnlocked) {
    panel.style.display = "block";
    panel.scrollIntoView({ behavior: "smooth" });
    return;
  }

  const enteredPin = prompt("Enter Owner PIN:");
  if (enteredPin === OWNER_PIN) {
    isOwnerUnlocked = true;
    panel.style.display = "block";
    panel.scrollIntoView({ behavior: "smooth" });
  } else if (enteredPin !== null) {
    alert("Incorrect PIN.");
  }
}

function lockSpecialEditor() {
  isOwnerUnlocked = false;
  const panel = document.getElementById("specialAdminPanel");
  if (panel) panel.style.display = "none";
}

async function saveHomeSpecial(event) {
  event.preventDefault();
  if (!db) return;

  const active = document.getElementById("specActive").checked;
  const badge = document.getElementById("specBadge").value;
  const title = document.getElementById("specTitle").value;
  const price = formatNamibianDollar(document.getElementById("specPrice").value);
  const oldPrice = formatNamibianDollar(document.getElementById("specOldPrice").value);
  const desc = document.getElementById("specDesc").value;
  const fileInput = document.getElementById("specImage");

  const submitBtn = event.target.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = "⏳ Updating Special...";

  try {
    let imageData = currentSpecialImage;
    if (fileInput && fileInput.files && fileInput.files[0]) {
      imageData = await compressImage(fileInput.files[0]);
    }

    await db.collection("settings").doc("homeSpecial").set({
      active,
      badge,
      title,
      price,
      oldPrice,
      desc,
      image: imageData,
      updatedAt: Date.now()
    });

    if (fileInput) fileInput.value = "";
    alert(active ? "✅ Special is now live on your Home Page!" : "✅ Special hidden from Home Page.");
  } catch (err) {
    alert("Error saving special: " + err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "💾 Publish / Update Special";
  }
}

async function removeHomeSpecial() {
  if (!db) return;
  if (!confirm("Remove the current special from your Home Page for all visitors?")) return;

  try {
    await db.collection("settings").doc("homeSpecial").delete();
    currentSpecialImage = "";
    currentSpecialData = null;
    const form = document.querySelector("#specialAdminPanel form");
    if (form) form.reset();
    alert("🗑️ Special removed from Home Page!");
  } catch (err) {
    alert("Error removing special: " + err.message);
  }
}

// Auto-attach "N$ " prefix live as you type in any price input box
function bindAutoNamibianDollarInputs() {
  const priceFieldIds = ["prodPrice", "specPrice", "specOldPrice"];
  priceFieldIds.forEach((id) => {
    const input = document.getElementById(id);
    if (!input) return;

    input.addEventListener("input", () => {
      const val = input.value;
      if (!val.trim()) return;
      // If user starts typing digits directly (e.g., "150"), automatically prepend "N$ "
      if (!/^n\$/i.test(val.trim())) {
        input.value = formatNamibianDollar(val);
      }
    });

    input.addEventListener("blur", () => {
      input.value = formatNamibianDollar(input.value);
    });
  });
}

// Instant WhatsApp Quote Form (contact.html)
function sendWhatsAppQuote(event) {
  event.preventDefault();
  const device = document.getElementById("device").value;
  const issue = document.getElementById("issue").value;
  const notes = document.getElementById("notes").value;

  const text = `Hi Shangrila Tech Solution! I'd like a quote:%0A• Device: ${encodeURIComponent(device)}%0A• Issue: ${encodeURIComponent(issue)}%0A• Notes: ${encodeURIComponent(notes || "None")}`;
  window.open(`https://wa.me/${SHOP_WHATSAPP}?text=${text}`, "_blank");
}

// Automatic Open / Closed Status for Windhoek Shop Hours
function updateShopStatus() {
  const statusEl = document.getElementById("shopStatus");
  if (!statusEl) return;

  const now = new Date();
  const windhoekTime = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Windhoek" }));
  const day = windhoekTime.getDay();
  const hour = windhoekTime.getHours();

  let isOpen = false;
  if (day >= 1 && day <= 5) {
    isOpen = hour >= 9 && hour < 19;
  } else if (day === 6) {
    isOpen = hour >= 9 && hour < 17;
  } else if (day === 0) {
    isOpen = hour >= 9 && hour < 15;
  }

  if (isOpen) {
    statusEl.textContent = "● Open Now in Windhoek";
    statusEl.style.background = "rgba(16, 185, 129, 0.2)";
    statusEl.style.color = "#6ee7b7";
  } else {
    statusEl.textContent = "● Closed Now • Opens at 9:00 AM";
    statusEl.style.background = "rgba(239, 68, 68, 0.2)";
    statusEl.style.color = "#fca5a5";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  updateShopStatus();
  bindAutoNamibianDollarInputs();

  if (document.getElementById("homeSpecialBanner")) {
    listenToHomeSpecial();
  }

  if (document.getElementById("active-category-grid")) {
    const urlParams = new URLSearchParams(window.location.search);
    const startCat = urlParams.get("cat") || "screen-protectors";
    currentCategory = startCat;
    listenToCloudProducts();
  }
});

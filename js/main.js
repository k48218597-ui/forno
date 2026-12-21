// FORNO — Supabase + Edge Functions integration
const SUPABASE_URL = "https://owcnkiukgqxrmxbdshjx.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_UHbOczgOWQQRnFAIF2LAYw_8yKPi1Xt";
const TURNSTILE_SITE_KEY = "0x4AAAAAAGoGrG0-SWbvIZkt";
const FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1`;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const fmt = (n) => Number(n).toLocaleString("uk-UA", { maximumFractionDigits: 2 }) + " ₴";
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

const SVG_TOPPINGS = {
  margherita: ["basil", "mozz"],
  pepperoni: ["pep"],
  "quattro-formaggi": ["cheese"],
  prosciutto: ["ham", "rucola"],
  diavola: ["pep", "chili"],
  "forno-signature": ["burr", "basil"],
};

function seededRandom(seed) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}
// Фото меню: локальні WebP-файли в assets/images/menu/ (адаптивні розміри за slug).
// Якщо для товару немає фото або файл не завантажився — показується SVG-піца pizza().
const PHOTO_DIR = "assets/images/menu/";
const PHOTO_WIDTHS = {
  margherita: [480, 960, 1200],
  diavola: [480, 960],
  "quattro-formaggi": [480, 960],
  prosciutto: [480, 722],
  pepperoni: [480, 960],
  "forno-signature": [480],
};
const PHOTO_SIZES = {
  card: "(max-width:560px) 92vw, (max-width:900px) 46vw, (max-width:1200px) 30vw, 380px",
  big: "(max-width:900px) 92vw, 560px",
  hero: "(max-width:560px) 80vw, (max-width:820px) 400px, 560px",
};
function pizzaPhoto(product, kind = "card") {
  const widths = PHOTO_WIDTHS[product.slug];
  if (!widths) return pizza(product);
  const file = (w) => `${PHOTO_DIR}${product.slug}-${w}.webp`;
  const src = Math.max(...widths.filter((w) => w <= 960));
  const hero = kind === "hero";
  return `<img class="photo" src="${file(src)}" srcset="${widths.map((w) => `${file(w)} ${w}w`).join(", ")}" sizes="${PHOTO_SIZES[kind]}" width="${src}" height="${src}" alt="${hero ? "" : escapeHtml(`Піца ${product.name}`)}" data-slug="${escapeHtml(product.slug)}" decoding="async" ${hero ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'}>`;
}
// Помилка завантаження фото → повертаємо SVG-піцу, щоб картка не лишилась порожньою.
document.addEventListener("error", (event) => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement) || !img.classList.contains("photo")) return;
  const product = products.find((item) => item.slug === img.dataset.slug);
  if (product) img.outerHTML = pizza(product);
}, true);

function pizza(product) {
  const toppings = SVG_TOPPINGS[product.slug] || [];
  const random = seededRandom((product.slug || "").length * 37 + (product.name || "").charCodeAt(0));
  const parts = [];
  const base = toppings.includes("cheese") ? "#f2d27a" : "#c2452b";
  parts.push(`<circle cx="100" cy="100" r="96" fill="#d9a05b"/><circle cx="100" cy="100" r="86" fill="#e9bd7c" opacity=".6"/><circle cx="100" cy="100" r="80" fill="${base}"/><circle cx="100" cy="100" r="76" fill="#f7e3a8" opacity="${toppings.includes("cheese") ? .9 : .78}"/>`);
  const spot = (count, draw) => {
    for (let i = 0; i < count; i++) {
      const angle = random() * 6.28, distance = Math.sqrt(random()) * 66;
      parts.push(draw(100 + Math.cos(angle) * distance, 100 + Math.sin(angle) * distance, random()));
    }
  };
  if (toppings.includes("mozz")) spot(9, (x,y) => `<circle cx="${x}" cy="${y}" r="9" fill="#fffaf0" opacity=".9"/>`);
  if (toppings.includes("cheese")) spot(10, (x,y,k) => `<circle cx="${x}" cy="${y}" r="7" fill="${k > .5 ? "#fff3c9" : "#9fb2c9"}" opacity=".85"/>`);
  if (toppings.includes("pep")) spot(14, (x,y) => `<circle cx="${x}" cy="${y}" r="8" fill="#a8261c"/><circle cx="${x-2}" cy="${y-2}" r="2" fill="#d4513d"/>`);
  if (toppings.includes("ham")) spot(6, (x,y,k) => `<path d="M${x-10} ${y}q10-12 20 0q-4 12-20 0z" fill="#e8a0a0" transform="rotate(${k*180} ${x} ${y})"/>`);
  if (toppings.includes("chili")) spot(8, (x,y) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="2" fill="#e0301e" transform="rotate(${x*3} ${x} ${y})"/>`);
  if (toppings.includes("burr")) parts.push('<circle cx="100" cy="100" r="19" fill="#fffdf6"/><circle cx="96" cy="95" r="6" fill="#fff" opacity=".8"/>');
  if (toppings.includes("basil") || toppings.includes("rucola")) spot(10, (x,y,k) => `<path d="M${x} ${y}q10-14 18 0q-8 12-18 0z" fill="#3f7d37" transform="rotate(${k*360} ${x} ${y})"/>`);
  return `<svg viewBox="0 0 200 200" aria-hidden="true">${parts.join("")}</svg>`;
}

let products = [];
let storeSettings = { delivery_fee: 0, min_order_amount: 0, is_accepting_orders: true };
let cart = [];
try { cart = JSON.parse(localStorage.getItem("forno-cart") || "[]"); } catch { cart = []; }
let selectedSize = {};
let category = "Усі";
let turnstileWidget = null;
let turnstileToken = "";
let turnstileReady = false;
let lastOrder = null;

const saveCart = () => {
  try { localStorage.setItem("forno-cart", JSON.stringify(cart)); } catch {}
};
const productByLegacyId = (id) => products.find((p) => p.legacy_id === id);
const sizeFor = (product, index) => product?.sizes?.[index] || product?.sizes?.[0];
const cartItemsTotal = () => cart.reduce((sum, item) => {
  const p = productByLegacyId(item.id), s = sizeFor(p, item.s);
  return sum + (s ? Number(s.price) * item.q : 0);
}, 0);
const cartCount = () => cart.reduce((sum, item) => sum + item.q, 0);

async function supabaseGet(path) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY }
  });
  if (!response.ok) throw new Error(`Supabase read failed (${response.status})`);
  return response.json();
}

async function loadCatalog() {
  const query = "products?select=id,legacy_id,slug,name,description,category,image_url,is_available,sort_order,product_sizes(id,legacy_key,label,price,is_available,sort_order)&is_available=eq.true&product_sizes.is_available=eq.true&order=sort_order.asc&product_sizes.order=sort_order.asc";
  const [productRows, settingsRows] = await Promise.all([
    supabaseGet(query),
    supabaseGet("store_settings?select=delivery_fee,min_order_amount,is_accepting_orders&id=eq.1")
  ]);
  products = (productRows || []).map((p) => ({
    ...p,
    sizes: (p.product_sizes || []).filter((s) => s.is_available).sort((a,b) => a.sort_order - b.sort_order)
  })).filter((p) => p.sizes.length);
  if (settingsRows?.[0]) storeSettings = settingsRows[0];
  if (!products.length) throw new Error("В Supabase пока нет доступных товаров.");
  cart = cart.filter((item) => productByLegacyId(item.id) && sizeFor(productByLegacyId(item.id), item.s));
  saveCart();
  $("#heroPizza").innerHTML = pizzaPhoto(products[0], "hero");
  renderPopular();
  renderMenu();
  draw();
}

function productCard(product, big = false) {
  const selected = selectedSize[product.legacy_id] ?? 0;
  const sizes = product.sizes;
  const chosen = sizeFor(product, selected);
  return `<article class="card${big ? " big" : ""}" data-id="${escapeHtml(product.legacy_id)}">
    ${pizzaPhoto(product, big ? "big" : "card")}
    <span class="tag">${escapeHtml(product.category)}</span>
    <h3>${escapeHtml(product.name)}</h3>
    <p>${escapeHtml(product.description || "")}</p>
    <div class="sz">${sizes.map((s, i) => `<button data-sz="${i}" class="${i === selected ? "on" : ""}">${escapeHtml(s.label)}</button>`).join("")}</div>
        <div class="price"><b>${fmt(chosen?.price || 0)}</b><button class="add" data-add aria-label="Додати ${escapeHtml(product.name)} до кошика">+</button></div>
  </article>`;
}
function renderPopular() {
  $("#popular").innerHTML = products.slice(0, 6).map((p, i) => productCard(p, i === 5)).join("");
}
function renderMenu() {
  const categories = ["Усі", ...new Set(products.map((p) => p.category))];
  if (!categories.includes(category)) category = "Усі";
  $("#tabs").innerHTML = categories.map((c) => `<button class="${c === category ? "on" : ""}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join("");
  $("#mgrid").innerHTML = products.filter((p) => category === "Усі" || p.category === category).map((p) => productCard(p)).join("");
}

function showError(message) {
  const error = $("#err");
  if (error) error.textContent = message;
}
function statusLabel(status) {
  return ({
    new: "Прийнято",
    confirmed: "Підтверджено",
    preparing: "Готується",
    ready: "Готове",
    out_for_delivery: "У дорозі",
    completed: "Виконано",
    cancelled: "Скасовано"
  })[status] || status;
}

function draw() {
  $("#cnt").textContent = cartCount();
  const items = $("#items"), foot = $("#foot");
  if (lastOrder) {
    items.innerHTML = `<div class="success-order">
      <h3>Дякуємо, ${escapeHtml(lastOrder.name)}!</h3>
      <p>Замовлення створено.</p>
      <div class="order-number">Номер: <strong>${escapeHtml(lastOrder.orderNumber)}</strong></div>
      <p class="token-warning">Збережіть код відстеження. Він показується лише один раз і потрібен, щоб перевірити статус замовлення.</p>
      <label for="newOrderToken">Код відстеження</label>
      <div class="token-row"><input id="newOrderToken" readonly value="${escapeHtml(lastOrder.trackingToken)}"><button class="btn" id="copyToken" type="button">Копіювати</button></div>
      <div class="order-result" id="orderResult"></div>
    </div>`;
    foot.innerHTML = `<button class="btn p" style="width:100%;justify-content:center" id="trackCreated" type="button">Перевірити статус</button>
      <button class="rm" id="finishOrder" type="button">Закрити</button>`;
    $("#copyToken").onclick = async () => {
      try { await navigator.clipboard.writeText(lastOrder.trackingToken); $("#copyToken").textContent = "Скопійовано"; }
      catch { $("#newOrderToken").select(); showError("Скопіюйте код вручну."); }
    };
    $("#trackCreated").onclick = () => trackOrder(lastOrder.orderNumber, lastOrder.trackingToken, "#orderResult");
    $("#finishOrder").onclick = () => { lastOrder = null; closeCart(); draw(); };
    return;
  }
  if (!cart.length) {
    items.innerHTML = '<div class="empty">Кошик порожній.<br>Додайте піцу з меню.</div>';
    foot.innerHTML = `<button class="rm" id="showTrack" type="button">Відстежити існуюче замовлення</button>`;
    $("#showTrack").onclick = showTrackForm;
    return;
  }

  items.innerHTML = cart.map((item, index) => {
    const p = productByLegacyId(item.id), size = sizeFor(p, item.s);
    if (!p || !size) return "";
    return `<div class="it">${pizza(p)}<div><b>${escapeHtml(p.name)}</b> <small>${escapeHtml(size.label)}</small>
      <div class="q"><button data-q="${index}" data-d="-1" aria-label="Менше">−</button>${item.q}<button data-q="${index}" data-d="1" aria-label="Більше">+</button><button class="rm" data-rm="${index}">видалити</button></div>
    </div><b>${fmt(Number(size.price) * item.q)}</b></div>`;
  }).join("");

  foot.innerHTML = `<div class="tot"><span>Разом</span><span>${fmt(cartItemsTotal())}</span></div>
    <div class="store-note">${storeSettings.is_accepting_orders ? `Доставка: ${fmt(storeSettings.delivery_fee)}${Number(storeSettings.min_order_amount) ? ` · Мінімальне замовлення: ${fmt(storeSettings.min_order_amount)}` : ""}` : "Зараз замовлення тимчасово не приймаються."}</div>
    <form id="f" novalidate>
      <input name="name" maxlength="100" placeholder="Ім’я" autocomplete="name" required>
      <input name="phone" maxlength="24" placeholder="Телефон, +380…" inputmode="tel" autocomplete="tel" required>
      <div class="seg"><label><input type="radio" name="fulfillment" value="delivery" checked>Доставка</label><label><input type="radio" name="fulfillment" value="pickup">Самовивіз</label></div>
      <input name="address" maxlength="300" placeholder="Адреса доставки" autocomplete="street-address" required>
      <textarea name="comment" maxlength="500" rows="2" placeholder="Коментар до замовлення"></textarea>
      <div class="honeypot" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
      <div class="captcha-wrap"><div id="turnstile-box"></div><small id="captchaHint">Підтвердіть, що ви не робот.</small></div>
      <div class="err" id="err" role="alert"></div>
      <button class="btn p" style="justify-content:center" type="submit" ${storeSettings.is_accepting_orders ? "" : "disabled"}>Оформити замовлення</button>
      <button class="rm" type="button" id="clr">Очистити кошик</button>
      <button class="rm" type="button" id="showTrack">Відстежити існуюче замовлення</button>
    </form>`;
  const form = $("#f");
  const syncFulfillment = () => {
    const delivery = form.fulfillment.value === "delivery";
    form.address.style.display = delivery ? "" : "none";
    form.address.required = delivery;
  };
  form.addEventListener("change", syncFulfillment);
  syncFulfillment();
  $("#clr").onclick = () => { cart = []; saveCart(); draw(); };
  $("#showTrack").onclick = showTrackForm;
  setupTurnstile();
  form.onsubmit = submitOrder;
}

function loadTurnstileScript() {
  if (window.turnstile) return Promise.resolve();
  if (window.__turnstileLoading) return window.__turnstileLoading;
  window.__turnstileLoading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Не вдалося завантажити перевірку Cloudflare Turnstile."));
    document.head.appendChild(script);
  });
  return window.__turnstileLoading;
}
async function setupTurnstile() {
  turnstileToken = "";
  turnstileReady = false;
  const box = $("#turnstile-box");
  if (!box) return;
  box.innerHTML = "";
  try {
    await loadTurnstileScript();
    if (!$("#turnstile-box")) return;
    if (turnstileWidget !== null) {
      try { window.turnstile.remove(turnstileWidget); } catch {}
      turnstileWidget = null;
    }
    turnstileWidget = window.turnstile.render("#turnstile-box", {
      sitekey: TURNSTILE_SITE_KEY,
      action: "create-order",
      callback: (token) => { turnstileToken = token; turnstileReady = true; $("#captchaHint").textContent = "Перевірку пройдено."; },
      "expired-callback": () => { turnstileToken = ""; turnstileReady = false; $("#captchaHint").textContent = "Перевірка застаріла. Підтвердіть ще раз."; },
      "error-callback": () => { turnstileToken = ""; turnstileReady = false; $("#captchaHint").textContent = "Помилка перевірки. Оновіть сторінку або спробуйте пізніше."; }
    });
  } catch (error) {
    $("#captchaHint").textContent = error.message;
  }
}

async function submitOrder(event) {
  event.preventDefault();
  showError("");
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  const name = String(values.name || "").trim();
  const phone = String(values.phone || "").trim();
  const fulfillment = values.fulfillment;
  const address = String(values.address || "").trim();
  const comment = String(values.comment || "").trim();

  if (name.length < 2) return showError("Вкажіть ім’я (не менше 2 символів).");
  if (phone.replace(/\D/g, "").length < 10) return showError("Вкажіть коректний телефон.");
  if (fulfillment === "delivery" && address.length < 5) return showError("Вкажіть адресу доставки.");
  if (comment.length > 500) return showError("Коментар задовгий.");
  if (!cart.length) return showError("Кошик порожній.");
  if (!turnstileReady || !turnstileToken) return showError("Спочатку пройдіть перевірку Cloudflare.");
  const orderItems = [];
  for (const item of cart) {
    const p = productByLegacyId(item.id), size = sizeFor(p, item.s);
    if (!size?.id) return showError("Оновіть сторінку: одна з позицій меню змінилася.");
    orderItems.push({ sizeId: size.id, quantity: item.q });
  }

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Надсилаємо замовлення…";
  try {
    const response = await fetch(`${FUNCTIONS_URL}/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({
        customer: { name, phone },
        fulfillment,
        address: fulfillment === "delivery" ? address : null,
        comment: comment || null,
        items: orderItems,
        turnstileToken,
        website: String(values.website || "")
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const messages = {
        bad_request: "Перевірте дані замовлення.",
        forbidden_origin: "Цей сайт не дозволений для оформлення замовлень.",
        captcha_failed: "Перевірка не пройдена. Спробуйте ще раз.",
        rate_limited: "Забагато спроб. Зачекайте трохи й повторіть.",
        items_unavailable: "Одна з позицій щойно стала недоступною. Оновіть меню.",
        min_order_not_reached: "Сума замовлення менша за мінімальну.",
        store_closed: "Зараз піцерія не приймає замовлення.",
        invalid_name: "Перевірте ім’я.",
        invalid_phone: "Перевірте номер телефону.",
        invalid_address: "Перевірте адресу доставки.",
        invalid_comment: "Коментар задовгий.",
        service_unavailable: "Сервіс тимчасово недоступний. Спробуйте пізніше."
      };
      throw new Error(messages[result.error] || "Не вдалося оформити замовлення. Спробуйте пізніше.");
    }
    if (!result.orderNumber || !result.trackingToken) throw new Error("Сервер повернув неповну відповідь.");
    lastOrder = { name, orderNumber: result.orderNumber, trackingToken: result.trackingToken, total: result.total };
    cart = [];
    saveCart();
    turnstileToken = "";
    turnstileReady = false;
    draw();
  } catch (error) {
    showError(error.message || "Помилка мережі. Перевірте з’єднання.");
    button.disabled = false;
    button.textContent = "Оформити замовлення";
    try { if (window.turnstile && turnstileWidget !== null) window.turnstile.reset(turnstileWidget); } catch {}
    turnstileToken = "";
    turnstileReady = false;
  }
}

function showTrackForm() {
  $("#items").innerHTML = `<div class="track-form">
    <h3>Відстеження замовлення</h3>
    <p>Введіть номер замовлення та секретний код, який отримали після оформлення.</p>
    <form id="trackForm">
      <input name="orderNumber" placeholder="Номер, наприклад FN-ABC234" maxlength="20" required>
      <input name="token" placeholder="Код відстеження" maxlength="60" required>
      <div class="err" id="trackError" role="alert"></div>
      <button class="btn p" type="submit" style="justify-content:center">Перевірити</button>
            <button class="rm" type="button" id="backToCart">Назад до кошика</button>
    </form>
    <div id="trackResult"></div>
  </div>`;
  $("#foot").innerHTML = "";
  $("#backToCart").onclick = draw;
  $("#trackForm").onsubmit = async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    await trackOrder(String(data.orderNumber).trim(), String(data.token).trim(), "#trackResult", "#trackError");
  };
}

async function trackOrder(orderNumber, token, resultSelector, errorSelector = resultSelector) {
  const resultEl = $(resultSelector);
  const errorEl = $(errorSelector);
  if (errorEl) errorEl.textContent = "";
  if (resultEl) resultEl.innerHTML = '<p>Перевіряємо замовлення…</p>';
  try {
    const response = await fetch(`${FUNCTIONS_URL}/track-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ orderNumber, token })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.order) {
      const messages = { not_found: "Замовлення не знайдено. Перевірте номер і код.", rate_limited: "Забагато спроб. Зачекайте трохи.", service_unavailable: "Сервіс тимчасово недоступний." };
      throw new Error(messages[payload.error] || "Не вдалося знайти замовлення.");
    }
    const order = payload.order;
    const rows = (order.items || []).map((item) => `<li>${escapeHtml(item.name)} · ${escapeHtml(item.size)} × ${Number(item.quantity)} — ${fmt(item.line_total)}</li>`).join("");
    resultEl.innerHTML = `<div class="track-card">
      <strong>${escapeHtml(order.order_number)}</strong>
      <p>Статус: <b>${escapeHtml(statusLabel(order.status))}</b></p>
      <ul>${rows}</ul>
      <div class="track-total">Разом: ${fmt(order.total)}</div>
    </div>`;
  } catch (error) {
    if (resultEl) resultEl.innerHTML = "";
    if (errorEl) errorEl.textContent = error.message;
    else if (resultEl) resultEl.textContent = error.message;
  }
}

const drawer = $("#drawer"), shade = $("#shade");
function openCart() { drawer.classList.add("on"); shade.classList.add("on"); draw(); }
function closeCart() { drawer.classList.remove("on"); shade.classList.remove("on"); }
function addToCart(id, sizeIndex) {
  const product = productByLegacyId(id), size = sizeFor(product, sizeIndex);
  if (!product || !size) return;
  const existing = cart.find((item) => item.id === id && item.s === sizeIndex);
  if (existing) existing.q++;
  else cart.push({ id, s: sizeIndex, q: 1 });
  saveCart(); draw(); openCart();
}

document.addEventListener("click", (event) => {
  const target = event.target;
  const card = target.closest(".card");
  if (target.dataset.cat) { category = target.dataset.cat; renderMenu(); }
  if (card && target.dataset.sz !== undefined) {
    const id = card.dataset.id;
    selectedSize[id] = Number(target.dataset.sz);
    renderPopular(); renderMenu();
  }
  if (card && target.dataset.add !== undefined) addToCart(card.dataset.id, selectedSize[card.dataset.id] ?? 0);
  if (target.closest("[data-open]") || target.closest("#openCart")) openCart();
  if (target.id === "closeCart" || target.id === "shade") closeCart();
});
$("#items").addEventListener("click", (event) => {
  const target = event.target;
  if (target.dataset.q !== undefined) {
    const index = Number(target.dataset.q), item = cart[index];
    if (!item) return;
    item.q += Number(target.dataset.d);
    if (item.q < 1) cart.splice(index, 1);
    saveCart(); draw();
  }
  if (target.dataset.rm !== undefined) { cart.splice(Number(target.dataset.rm), 1); saveCart(); draw(); }
});
document.addEventListener("keydown", (event) => { if (event.key === "Escape") { closeCart(); setNav(false); } });

function route() {
  const hash = location.hash.slice(1) || "home", isMenu = hash === "menu";
  $("#menu-page").hidden = !isMenu;
  $("#home-page").hidden = isMenu;
  $$("nav a[data-r]").forEach((a) => a.classList.toggle("on", a.dataset.r === (isMenu ? "menu" : "home")));
  if (isMenu) scrollTo(0, 0);
  else { const element = document.getElementById(hash); element && hash !== "home" ? element.scrollIntoView() : scrollTo(0, 0); }
}
const nav = $("#nav"), burger = $("#burger");
function setNav(open) { nav.classList.toggle("open", open); burger.setAttribute("aria-expanded", String(open)); }
burger.onclick = () => setNav(!nav.classList.contains("open"));
nav.addEventListener("click", (event) => { if (event.target.closest("a")) setNav(false); });
document.addEventListener("click", (event) => { if (!event.target.closest("#burger,#nav")) setNav(false); });
if (window.matchMedia) window.matchMedia("(min-width:821px)").addEventListener("change", () => setNav(false));
addEventListener("hashchange", route);
route();

$("#heroPizza").innerHTML = "";
loadCatalog().catch((error) => {
  console.error("FORNO catalog load failed:", error);
  $("#popular").innerHTML = `<p class="load-error">Не вдалося завантажити меню. Перевірте з’єднання та налаштування Supabase й оновіть сторінку.</p>`;
  $("#mgrid").innerHTML = `<p class="load-error">Меню тимчасово недоступне.</p>`;
  $("#tabs").innerHTML = "";
  draw();
});

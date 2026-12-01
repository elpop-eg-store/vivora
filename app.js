/* VIVORA storefront logic — plain JS, no dependencies. */
(function () {
  "use strict";

  var LS = {
    products: "vivora_products_v1",
    cart: "vivora_cart_v1",
    fav: "vivora_fav_v1",
    orders: "vivora_orders_v1",
    settings: "vivora_settings_v1"
  };

  var DEFAULT_SETTINGS = {
    storeName: "VIVORA",
    whatsapp: "201111465578",
    topline: "كتالوج تجريبي — الأسعار والتوفر بنأكدهم معاك على واتساب قبل الشحن",
    notice: "كتالوج تجريبي: الصور والبيانات للعرض، والسعر النهائي والتوفر بنأكدهم على واتساب قبل الشحن."
  };

  var GOVERNORATES = ["القاهرة","الجيزة","الإسكندرية","الدقهلية","الشرقية","المنوفية","القليوبية","البحيرة","الغربية","بورسعيد","دمياط","الإسماعيلية","السويس","كفر الشيخ","الفيوم","بني سويف","المنيا","أسيوط","سوهاج","قنا","الأقصر","أسوان","البحر الأحمر","الوادي الجديد","مطروح","شمال سيناء","جنوب سيناء"];

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  var settings = Object.assign({}, DEFAULT_SETTINGS, read(LS.settings, {}));
  var products = read(LS.products, null) || (window.VIVORA_SEED || []).slice();
  var cart = read(LS.cart, []);
  var favs = read(LS.fav, []);

  function money(n) { return Number(n || 0).toLocaleString("en-US") + " ج.م"; }
  function byId(id) { return products.filter(function (p) { return String(p.id) === String(id); })[0]; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }

  /* ---------------- toast ---------------- */
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }

  /* ---------------- render products ---------------- */
  function filtered() {
    var q = (document.getElementById("searchInput").value || "").trim();
    var cat = document.getElementById("categoryFilter").value;
    var sort = document.getElementById("sortFilter").value;
    var list = products.filter(function (p) {
      var okQ = !q || (p.name + " " + (p.cat || "")).indexOf(q) > -1;
      var okC = !cat || p.cat === cat;
      var okF = !window.__favOnly || favs.indexOf(String(p.id)) > -1;
      return okQ && okC && okF;
    });
    if (sort === "low") list.sort(function (a, b) { return a.price - b.price; });
    if (sort === "high") list.sort(function (a, b) { return b.price - a.price; });
    return list;
  }

  window.renderProducts = function () {
    var grid = document.getElementById("productGrid");
    if (!grid) return;
    var list = filtered();
    if (!list.length) {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1">مفيش منتجات مطابقة. جرب كلمة تانية أو غيّر القسم.</div>';
      return;
    }
    grid.innerHTML = list.map(function (p) {
      var isFav = favs.indexOf(String(p.id)) > -1;
      return '' +
        '<article class="product">' +
          '<div class="photo">' +
            '<img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy" onerror="this.style.opacity=.15">' +
            (p.tag ? '<span class="pill">' + esc(p.tag) + '</span>' : '') +
            '<button class="heart ' + (isFav ? "active" : "") + '" onclick="toggleFav(\'' + p.id + '\')" aria-label="المفضلة">' + (isFav ? "♥" : "♡") + '</button>' +
            '<button class="quick" onclick="openView(\'' + p.id + '\')">نظرة سريعة</button>' +
          '</div>' +
          '<div class="productInfo">' +
            '<small>' + esc(p.cat) + '</small>' +
            '<h3>' + esc(p.name) + '</h3>' +
            '<div class="priceRow">' +
              '<span class="price">' + money(p.price) + '</span>' +
              '<button class="add" onclick="addToCart(\'' + p.id + '\')">أضف للسلة</button>' +
            '</div>' +
          '</div>' +
        '</article>';
    }).join("");
  };

  window.setCategory = function (cat) {
    var sel = document.getElementById("categoryFilter");
    if (sel) sel.value = cat || "";
    window.__favOnly = false;
    renderProducts();
  };

  window.openSearch = function () {
    var el = document.getElementById("searchInput");
    document.getElementById("products").scrollIntoView({ behavior: "smooth" });
    if (el) setTimeout(function () { el.focus(); }, 350);
  };

  window.showFavorites = function () {
    window.__favOnly = !window.__favOnly;
    document.getElementById("products").scrollIntoView({ behavior: "smooth" });
    renderProducts();
    toast(window.__favOnly ? "بتعرض المفضلة بس" : "رجعت لكل المنتجات");
  };

  window.toggleFav = function (id) {
    var i = favs.indexOf(String(id));
    if (i > -1) favs.splice(i, 1); else favs.push(String(id));
    write(LS.fav, favs);
    renderProducts();
  };

  /* ---------------- quick view ---------------- */
  window.openView = function (id) {
    var p = byId(id);
    if (!p) return;
    document.getElementById("viewBody").innerHTML = '' +
      '<div class="view">' +
        '<div class="viewImg"><img src="' + esc(p.img) + '" alt="' + esc(p.name) + '"></div>' +
        '<div class="viewInfo">' +
          '<small>' + esc(p.cat) + '</small>' +
          '<h3>' + esc(p.name) + '</h3>' +
          '<div class="viewPrice">' + money(p.price) + '</div>' +
          '<p>' + esc(p.desc || "منتج من تشكيلة VIVORA. السعر النهائي والتوفر بنأكدهم على واتساب قبل الشحن.") + '</p>' +
          '<button class="primary" style="width:100%;justify-content:center" onclick="addToCart(\'' + p.id + '\');closeModal(\'viewModal\')">أضف للسلة ←</button>' +
          '<button class="ghost" style="width:100%;margin-top:8px" onclick="waProduct(\'' + p.id + '\')">اسأل عنه على واتساب</button>' +
        '</div>' +
      '</div>';
    openModal("viewModal");
  };

  /* ---------------- cart ---------------- */
  function saveCart() { write(LS.cart, cart); paintCount(); }
  function cartTotal() {
    return cart.reduce(function (s, l) {
      var p = byId(l.id);
      return s + (p ? p.price * l.qty : 0);
    }, 0);
  }
  function paintCount() {
    var n = cart.reduce(function (s, l) { return s + l.qty; }, 0);
    var c = document.getElementById("cartCount");
    if (c) c.textContent = n;
  }

  window.addToCart = function (id) {
    var p = byId(id);
    if (!p) return;
    var line = cart.filter(function (l) { return String(l.id) === String(id); })[0];
    if (line) line.qty += 1; else cart.push({ id: String(id), qty: 1 });
    saveCart();
    toast("تمت الإضافة: " + p.name);
  };

  window.changeQty = function (id, d) {
    cart = cart.map(function (l) {
      if (String(l.id) === String(id)) l.qty = Math.max(0, l.qty + d);
      return l;
    }).filter(function (l) { return l.qty > 0; });
    saveCart();
    paintCart();
    renderProducts();
  };

  function paintCart() {
    var box = document.getElementById("cartItems");
    if (!box) return;
    if (!cart.length) {
      box.innerHTML = '<div class="empty">السلة فاضية — اختار حاجة تعجبك.</div>';
    } else {
      box.innerHTML = cart.map(function (l) {
        var p = byId(l.id);
        if (!p) return "";
        return '' +
          '<div class="cartline">' +
            '<img src="' + esc(p.img) + '" alt="">' +
            '<div><b>' + esc(p.name) + '</b><small>' + money(p.price) + '</small></div>' +
            '<div class="qty"><button onclick="changeQty(\'' + l.id + '\',-1)">−</button><b>' + l.qty + '</b><button onclick="changeQty(\'' + l.id + '\',1)">+</button></div>' +
          '</div>';
      }).join("");
    }
    document.getElementById("cartTotal").textContent = money(cartTotal());
    var t2 = document.getElementById("coTotal");
    if (t2) t2.textContent = money(cartTotal());
  }

  window.openCart = function () { paintCart(); openModal("cartModal"); };

  /* ---------------- modals ---------------- */
  window.openModal = function (id) {
    var m = document.getElementById(id);
    if (m) m.classList.add("show");
    document.body.style.overflow = "hidden";
  };
  window.closeModal = function (id) {
    var m = document.getElementById(id);
    if (m) m.classList.remove("show");
    document.body.style.overflow = "";
  };
  window.backdrop = function (e, id) {
    if (e.target && e.target.id === id) closeModal(id);
  };
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") ["cartModal", "checkoutModal", "viewModal", "doneModal"].forEach(closeModal);
  });

  /* ---------------- checkout ---------------- */
  window.startCheckout = function () {
    if (!cart.length) { toast("السلة فاضية"); return; }
    closeModal("cartModal");
    var gov = document.getElementById("coGov");
    if (gov && !gov.options.length) {
      gov.innerHTML = '<option value="">اختار المحافظة</option>' + GOVERNORATES.map(function (g) { return '<option>' + g + '</option>'; }).join("");
    }
    var last = read("vivora_last_customer_v1", null);
    if (last) {
      document.getElementById("coName").value = last.name || "";
      document.getElementById("coPhone").value = last.phone || "";
      document.getElementById("coGov").value = last.gov || "";
      document.getElementById("coCity").value = last.city || "";
      document.getElementById("coAddr").value = last.addr || "";
    }
    paintCart();
    openModal("checkoutModal");
  };

  function orderText(order) {
    var lines = [];
    lines.push("طلب جديد من VIVORA — رقم " + order.id);
    lines.push("");
    order.items.forEach(function (it) {
      lines.push("• " + it.name + " × " + it.qty + " = " + money(it.price * it.qty));
    });
    lines.push("");
    lines.push("الإجمالي: " + money(order.total));
    lines.push("طريقة الدفع: " + order.payment);
    lines.push("");
    lines.push("الاسم: " + order.customer.name);
    lines.push("الموبايل: " + order.customer.phone);
    lines.push("المحافظة: " + order.customer.gov + " — " + order.customer.city);
    lines.push("العنوان: " + order.customer.addr);
    if (order.customer.note) lines.push("ملاحظات: " + order.customer.note);
    return lines.join("\n");
  }

  function waUrl(text) {
    return "https://wa.me/" + settings.whatsapp + "?text=" + encodeURIComponent(text);
  }
  window.waGeneral = function () {
    window.open(waUrl("مرحبًا VIVORA 👋 عايز أستفسر عن منتجاتكم."), "_blank");
  };
  window.waProduct = function (id) {
    var p = byId(id);
    if (!p) return;
    window.open(waUrl("مرحبًا VIVORA 👋 عايز أعرف تفاصيل: " + p.name + " (" + money(p.price) + ")"), "_blank");
  };

  document.addEventListener("submit", function (e) {
    if (e.target && e.target.id === "checkoutForm") {
      e.preventDefault();
      var name = document.getElementById("coName").value.trim();
      var phone = document.getElementById("coPhone").value.trim();
      var gov = document.getElementById("coGov").value;
      var city = document.getElementById("coCity").value.trim();
      var addr = document.getElementById("coAddr").value.trim();
      var note = document.getElementById("coNote").value.trim();
      var err = document.getElementById("coErr");
      var problems = [];
      if (name.length < 3) problems.push("الاسم");
      if (!/^01[0-9]{9}$/.test(phone.replace(/\s/g, ""))) problems.push("رقم موبايل صحيح (01XXXXXXXXX)");
      if (!gov) problems.push("المحافظة");
      if (city.length < 2) problems.push("المدينة/المنطقة");
      if (addr.length < 8) problems.push("العنوان بالتفصيل");
      if (problems.length) {
        err.textContent = "محتاجين: " + problems.join("، ");
        err.style.display = "block";
        return;
      }
      err.style.display = "none";
      var payment = (document.querySelector('input[name="pay"]:checked') || {}).value || "الدفع عند الاستلام";
      var order = {
        id: "V" + Date.now().toString().slice(-8),
        date: new Date().toISOString(),
        items: cart.map(function (l) {
          var p = byId(l.id) || { name: "منتج", price: 0 };
          return { id: l.id, name: p.name, price: p.price, qty: l.qty };
        }),
        total: cartTotal(),
        payment: payment,
        customer: { name: name, phone: phone, gov: gov, city: city, addr: addr, note: note },
        status: "جديد"
      };
      var orders = read(LS.orders, []);
      orders.unshift(order);
      write(LS.orders, orders);
      write("vivora_last_customer_v1", { name: name, phone: phone, gov: gov, city: city, addr: addr });
      var text = orderText(order);
      document.getElementById("doneId").textContent = order.id;
      document.getElementById("doneSummary").innerHTML =
        '<div class="sumline"><span>الإجمالي</span><b>' + money(order.total) + '</b></div>' +
        '<div class="sumline"><span>الدفع</span><b>' + esc(payment) + '</b></div>' +
        '<div class="sumline"><span>التوصيل</span><b>' + esc(gov + " — " + city) + '</b></div>';
      document.getElementById("doneWa").href = waUrl(text);
      cart = [];
      saveCart();
      paintCart();
      renderProducts();
      closeModal("checkoutModal");
      openModal("doneModal");
      setTimeout(function () { window.open(waUrl(text), "_blank"); }, 400);
    }
  });

  /* ---------------- boot ---------------- */
  function paintStatic() {
    var tl = document.getElementById("topline");
    if (tl && settings.topline) tl.innerHTML = settings.topline.replace(/(الأسعار والتوفر[^<]*)/, "<b>$1</b>");
    var wa2 = document.getElementById("waLink2");
    if (wa2) wa2.href = waUrl("مرحبًا VIVORA 👋");
    var fm = document.getElementById("footMail");
    if (fm && settings.email) fm.textContent = settings.email;
  }

  function boot() {
    paintStatic();
    paintCount();
    paintCart();
    renderProducts();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

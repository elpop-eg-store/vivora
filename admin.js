/* VIVORA admin — client-side only. Password gate is a SHA-256 check. */
(function () {
  "use strict";
  var PASSWORD_SHA256 = "646710ba697f1433d93310aef413a7dc0184940556fef01821ac31133f7f93bd";
  var LS = {
    products: "vivora_products_v1",
    orders: "vivora_orders_v1",
    settings: "vivora_settings_v1",
    session: "vivora_admin_session"
  };
  var DEFAULT_SETTINGS = { whatsapp: "201111465578", topline: "كتالوج تجريبي — الأسعار والتوفر بنأكدهم معاك على واتساب قبل الشحن", email: "hello@vivora.store" };

  function read(k, f) { try { var r = localStorage.getItem(k); return r ? JSON.parse(r) : f; } catch (e) { return f; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function money(n) { return Number(n || 0).toLocaleString("en-US") + " ج.م"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }

  var products = read(LS.products, null) || (window.VIVORA_SEED || []).slice();
  var settings = Object.assign({}, DEFAULT_SETTINGS, read(LS.settings, {}));
  var editId = null;

  var toastTimer;
  function toast(m) {
    var t = document.getElementById("toast");
    t.textContent = m; t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2000);
  }

  async function sha256(text) {
    var buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  window.logout = function () { sessionStorage.removeItem(LS.session); location.reload(); };

  function unlock() {
    document.getElementById("gate").style.display = "none";
    document.getElementById("app").style.display = "block";
    renderAll();
  }

  document.getElementById("gateForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var v = document.getElementById("pw").value;
    var h = await sha256(v);
    if (h === PASSWORD_SHA256) {
      sessionStorage.setItem(LS.session, "1");
      unlock();
    } else {
      document.getElementById("gateErr").style.display = "block";
    }
  });

  window.showTab = function (p) {
    ["products", "orders", "settings"].forEach(function (x) {
      document.getElementById("panel-" + x).classList.toggle("on", x === p);
      document.querySelector('.tab[data-p="' + x + '"]').classList.toggle("on", x === p);
    });
  };

  function saveProducts() { write(LS.products, products); }

  window.resetForm = function () {
    editId = null;
    document.getElementById("prodForm").reset();
    document.getElementById("formTitle").textContent = "إضافة منتج";
  };

  document.getElementById("prodForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = document.getElementById("pName").value.trim();
    var cat = document.getElementById("pCat").value;
    var price = Number(document.getElementById("pPrice").value);
    var desc = document.getElementById("pDesc").value.trim();
    var img = document.getElementById("pImg").value.trim();
    var file = document.getElementById("pFile").files[0];

    function commit(imgSrc) {
      if (editId) {
        products = products.map(function (p) {
          if (String(p.id) !== String(editId)) return p;
          return Object.assign({}, p, { name: name, cat: cat, price: price, desc: desc, img: imgSrc || p.img });
        });
      } else {
        products.unshift({ id: String(Date.now()), name: name, cat: cat, price: price, desc: desc, img: imgSrc || "img/hero.jpg" });
      }
      saveProducts();
      resetForm();
      renderAll();
      toast("تم الحفظ");
    }

    if (file) {
      var r = new FileReader();
      r.onload = function () { commit(r.result); };
      r.readAsDataURL(file);
    } else {
      commit(img);
    }
  });

  window.editProduct = function (id) {
    var p = products.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!p) return;
    editId = id;
    document.getElementById("formTitle").textContent = "تعديل منتج";
    document.getElementById("pName").value = p.name;
    document.getElementById("pCat").value = p.cat;
    document.getElementById("pPrice").value = p.price;
    document.getElementById("pDesc").value = p.desc || "";
    document.getElementById("pImg").value = /^data:/.test(p.img) ? "" : p.img;
    showTab("products");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.deleteProduct = function (id) {
    if (!confirm("تحذف المنتج ده؟")) return;
    products = products.filter(function (p) { return String(p.id) !== String(id); });
    saveProducts();
    renderAll();
    toast("تم الحذف");
  };

  function renderProducts() {
    var box = document.getElementById("prodList");
    if (!products.length) { box.innerHTML = '<div class="card">مفيش منتجات. أضف أول منتج.</div>'; return; }
    box.innerHTML = products.map(function (p) {
      return '' +
        '<div class="admItem">' +
          '<img src="' + esc(p.img) + '" alt="">' +
          '<div class="grow"><b>' + esc(p.name) + '</b><small>' + esc(p.cat) + ' · ' + money(p.price) + '</small></div>' +
          '<button class="mini" onclick="editProduct(\'' + p.id + '\')">تعديل</button>' +
          '<button class="mini danger" onclick="deleteProduct(\'' + p.id + '\')">حذف</button>' +
        '</div>';
    }).join("");
  }

  function renderOrders() {
    var orders = read(LS.orders, []);
    var box = document.getElementById("orderList");
    document.getElementById("stOrders").textContent = orders.length;
    document.getElementById("stValue").textContent = orders.reduce(function (s, o) { return s + (o.total || 0); }, 0).toLocaleString("en-US");
    if (!orders.length) { box.innerHTML = '<div class="card">مفيش طلبات متسجلة على الجهاز ده لحد الآن.</div>'; return; }
    box.innerHTML = orders.map(function (o, i) {
      var items = (o.items || []).map(function (it) { return esc(it.name) + " × " + it.qty; }).join(" — ");
      return '' +
        '<div class="admItem" style="align-items:flex-start">' +
          '<div class="grow">' +
            '<b>#' + esc(o.id) + ' · ' + money(o.total) + '</b>' +
            '<small>' + esc(new Date(o.date).toLocaleString("ar-EG")) + ' · ' + esc(o.payment) + '</small>' +
            '<small>' + esc(o.customer.name) + ' · ' + esc(o.customer.phone) + ' · ' + esc(o.customer.gov) + ' — ' + esc(o.customer.city) + '</small>' +
            '<small>' + esc(o.customer.addr) + '</small>' +
            '<small style="color:#444">' + items + '</small>' +
          '</div>' +
          '<select class="mini" onchange="setStatus(' + i + ',this.value)">' +
            ["جديد", "تم التأكيد", "تم الشحن", "تم التسليم", "ملغي"].map(function (s) {
              return '<option ' + (o.status === s ? "selected" : "") + '>' + s + '</option>';
            }).join("") +
          '</select>' +
        '</div>';
    }).join("");
  }

  window.setStatus = function (i, v) {
    var orders = read(LS.orders, []);
    if (orders[i]) { orders[i].status = v; write(LS.orders, orders); toast("تم تحديث الحالة"); }
  };

  window.exportCsv = function () {
    var orders = read(LS.orders, []);
    var rows = [["رقم الطلب", "التاريخ", "الاسم", "الموبايل", "المحافظة", "المدينة", "العنوان", "الدفع", "الإجمالي", "الحالة", "المنتجات"]];
    orders.forEach(function (o) {
      rows.push([o.id, new Date(o.date).toLocaleString("ar-EG"), o.customer.name, o.customer.phone, o.customer.gov, o.customer.city, o.customer.addr, o.payment, o.total, o.status,
        (o.items || []).map(function (it) { return it.name + " x" + it.qty; }).join(" | ")]);
    });
    var csv = "\ufeff" + rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(","); }).join("\n");
    download("vivora-orders.csv", csv, "text/csv");
  };

  function download(name, content, type) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: type || "application/json" }));
    a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  window.exportJson = function () { download("products.js", "window.VIVORA_SEED = " + JSON.stringify(products, null, 1) + ";\n", "application/javascript"); };
  window.importJson = function (input) {
    var f = input.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var txt = String(r.result).replace(/^\s*window\.VIVORA_SEED\s*=\s*/, "").replace(/;\s*$/, "");
        var arr = JSON.parse(txt);
        if (!Array.isArray(arr)) throw new Error("bad");
        products = arr; saveProducts(); renderAll(); toast("تم استيراد " + arr.length + " منتج");
      } catch (e) { toast("الملف مش صالح"); }
    };
    r.readAsText(f);
  };
  window.resetCatalog = function () {
    if (!confirm("ترجع للكتالوج الأصلي؟")) return;
    localStorage.removeItem(LS.products);
    products = (window.VIVORA_SEED || []).slice();
    renderAll(); toast("تم الرجوع للكتالوج الأصلي");
  };

  function renderSettings() {
    document.getElementById("sWa").value = settings.whatsapp || "";
    document.getElementById("sTop").value = settings.topline || "";
    document.getElementById("sMail").value = settings.email || "";
  }
  window.saveSettings = function () {
    settings.whatsapp = document.getElementById("sWa").value.trim().replace(/[^0-9]/g, "");
    settings.topline = document.getElementById("sTop").value.trim();
    settings.email = document.getElementById("sMail").value.trim();
    write(LS.settings, settings);
    toast("تم حفظ الإعدادات");
  };

  function renderAll() {
    document.getElementById("stProducts").textContent = products.length;
    renderProducts(); renderOrders(); renderSettings();
  }

  if (sessionStorage.getItem(LS.session) === "1") unlock();
})();

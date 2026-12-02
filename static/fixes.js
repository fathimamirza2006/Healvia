/* Healvia small fixes: (1) full-page translation, (2) speak symptoms, (3) maps without the Flask server */
(function () {
  "use strict";

  /* ---------- 1. TRANSLATE THE WHOLE WEBSITE (Google Website Translator, free) ---------- */
  var CODE = { English: "en", Hindi: "hi", Kannada: "kn", Marathi: "mr", Tamil: "ta", Telugu: "te" };
  var EMOJI_PATTERN = new RegExp("(\\p{Regional_Indicator}{2}|[#*0-9]\\uFE0F?\\u20E3|\\p{Extended_Pictographic}(?:\\uFE0F|\\uFE0E)?(?:\\p{Emoji_Modifier})?(?:\\u200D\\p{Extended_Pictographic}(?:\\uFE0F|\\uFE0E)?(?:\\p{Emoji_Modifier})?)*)", "gu");
  var TRANSLATION_SKIP = ".notranslate,[translate='no'],script,style,textarea,input,select,option,svg";
  function protectEmojiText(node) {
    if (!node || !node.parentElement || node.parentElement.closest(TRANSLATION_SKIP)) return;
    var parts = node.nodeValue.split(EMOJI_PATTERN);
    if (parts.length < 3) return;
    var fragment = document.createDocumentFragment();
    parts.forEach(function (part, index) {
      if (!part) return;
      if (index % 2) {
        var emoji = document.createElement("span");
        emoji.className = "notranslate hv-emoji";
        emoji.setAttribute("translate", "no");
        emoji.textContent = part;
        fragment.appendChild(emoji);
      } else fragment.appendChild(document.createTextNode(part));
    });
    node.parentNode.replaceChild(fragment, node);
  }
  function protectEmojis(root) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) { protectEmojiText(root); return; }
    if (root.nodeType === Node.ELEMENT_NODE && root.matches(TRANSLATION_SKIP)) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        return node.parentElement && node.parentElement.closest(TRANSLATION_SKIP)
          ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    var textNodes = [], current;
    while ((current = walker.nextNode())) textNodes.push(current);
    textNodes.forEach(protectEmojiText);
  }
  protectEmojis(document.body);
  var emojiObserver = new MutationObserver(function (records) {
    records.forEach(function (record) {
      if (record.type === "characterData") protectEmojiText(record.target);
      else record.addedNodes.forEach(protectEmojis);
    });
  });
  emojiObserver.observe(document.body, { subtree: true, childList: true, characterData: true });
  var css = document.createElement("style");
  css.textContent = "#google_translate_element{display:none}.goog-te-banner-frame,.goog-te-gadget-icon,#goog-gt-tt,.goog-tooltip,.skiptranslate iframe{display:none!important}body{top:0!important}.goog-text-highlight{background:none!important;box-shadow:none!important}.hv-emoji{display:inline-block;white-space:nowrap;vertical-align:baseline}body.hv-lang-kn .account-choices .role{display:flex;flex-direction:column;justify-content:flex-start;min-height:196px;height:auto;padding:16px 12px;line-height:1.6;overflow-wrap:anywhere}body.hv-lang-kn .account-choices .role b{font-size:14px;line-height:1.55;margin:0 0 8px;overflow-wrap:anywhere}body.hv-lang-kn .account-choices .role p{font-size:12px;line-height:1.65;overflow-wrap:anywhere}body.hv-lang-kn .account-choices h3,body.hv-lang-kn .account-choices .welcome-or{line-height:1.6;overflow-wrap:anywhere}";
  document.head.appendChild(css);
  var holder = document.createElement("div"); holder.id = "google_translate_element"; document.body.appendChild(holder);
  var requestedLanguage = localStorage.getItem("healviaLang") ||
    (document.getElementById("navLanguage") || document.getElementById("language") || {}).value || "English";
  var translateWaitTimer = null;
  function syncLanguageControls(name) {
    ["navLanguage", "language"].forEach(function (id) {
      var control = document.getElementById(id);
      if (control && control.value !== name) control.value = name;
    });
    document.querySelectorAll("#chips span").forEach(function (chip) {
      chip.classList.toggle("on", chip.dataset.l === name);
    });
  }
  function waitForTranslateControl() {
    if (translateWaitTimer) return;
    var tries = 0;
    translateWaitTimer = setInterval(function () {
      var combo = document.querySelector("select.goog-te-combo");
      var optionReady = combo && Array.prototype.some.call(combo.options, function (option) {
        return option.value === CODE[requestedLanguage];
      });
      if (optionReady) {
        clearInterval(translateWaitTimer); translateWaitTimer = null;
        applyLang(requestedLanguage);
      } else if (++tries >= 120) {
        clearInterval(translateWaitTimer); translateWaitTimer = null;
      }
    }, 250);
  }
  function applyLang(name) {
    requestedLanguage = CODE[name] ? name : "English";
    var code = CODE[requestedLanguage], combo = document.querySelector("select.goog-te-combo");
    document.body.classList.toggle("hv-lang-kn", requestedLanguage === "Kannada");
    var optionReady = combo && Array.prototype.some.call(combo.options, function (option) { return option.value === code; });
    if (!optionReady) { waitForTranslateControl(); return; }
    if (combo.value !== code) { combo.value = code; combo.dispatchEvent(new Event("change")); }
  }
  window.hvTranslateInit = function () {
    new google.translate.TranslateElement({ pageLanguage: "en", includedLanguages: "hi,kn,mr,ta,te,en", autoDisplay: false }, "google_translate_element");
    applyLang(requestedLanguage);
  };
  var gs = document.createElement("script"); gs.async = true; gs.src = "https://translate.google.com/translate_a/element.js?cb=hvTranslateInit"; document.head.appendChild(gs);
  ["navLanguage", "language"].forEach(function (id) {
    var el = document.getElementById(id); if (!el) return;
    el.addEventListener("change", function () {
      requestedLanguage = CODE[el.value] ? el.value : "English";
      localStorage.setItem("healviaLang", requestedLanguage);
      syncLanguageControls(requestedLanguage);
      applyLang(requestedLanguage);
    });
  });
  syncLanguageControls(requestedLanguage);
  applyLang(requestedLanguage);
  window.applyPageLanguage = function () { if (window.renderSymptomOptions) window.renderSymptomOptions(); }; /* the old partial translator is replaced */

  /* ---------- 2. MAPS WITHOUT THE SERVER (falls back to OpenStreetMap directly) ---------- */
  var MIR = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
  function isClosed(tags) {
    var k = {}; Object.keys(tags || {}).forEach(function (x) { k[x.toLowerCase()] = String(tags[x]).toLowerCase(); });
    if (["disused", "abandoned", "demolished", "razed"].some(function (x) { return k[x] && k[x] !== "no"; })) return true;
    if (["disused:amenity", "abandoned:amenity", "was:amenity", "end_date", "closed_date"].some(function (x) { return x in k; })) return true;
    if (k.opening_hours === "off" || k.opening_hours === "closed") return true;
    return /\(closed|closed\)|permanently closed|closed down|defunct|shut down|\(demolished/.test(k.name || "");
  }
  function jsonRes(o, st) { return new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } }); }
  async function direct(u) {
    var q = new URL(u, location.href).searchParams;
    if (/\/api\/geocode/.test(u)) {
      var r = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=" + encodeURIComponent(q.get("q") || ""), { headers: { Accept: "application/json" } });
      var d = await r.json();
      return d.length ? jsonRes({ success: true, lat: +d[0].lat, lng: +d[0].lon, name: d[0].display_name }, 200) : jsonRes({ success: false, message: "Place not found. Try a bigger town name." }, 404);
    }
    var rad = Math.min(+q.get("radius") || 5000, 50000), qs = "[out:json][timeout:25];(" + ["hospital", "clinic", "pharmacy"].map(function (a) { return "nwr(around:" + rad + "," + q.get("lat") + "," + q.get("lng") + ")[amenity=" + a + "];"; }).join("") + ");out center tags;";
    for (var i = 0; i < MIR.length; i++) {
      try {
        var r2 = await fetch(MIR[i], { method: "POST", body: "data=" + encodeURIComponent(qs) }); if (!r2.ok) continue;
        var el = ((await r2.json()).elements || []).filter(function (e) { return !isClosed(e.tags); });
        return jsonRes({ success: true, elements: el, count: el.length }, 200);
      } catch (e) { /* try the next mirror */ }
    }
    return jsonRes({ success: false, message: "Map data is busy. Please try again." }, 502);
  }
  var prev = window.fetch;
  window.fetch = async function (u) {
    var s = typeof u === "string" ? u : (u && u.url) || "";
    if (!/\/api\/(nearby|geocode)/.test(s)) return prev.apply(this, arguments);
    try { var r = await prev.apply(this, arguments); if (r.ok) return r; } catch (e) { /* server not reachable */ }
    return direct(s);
  };
})();

/* Healvia small fixes: (1) full-page translation, (2) speak symptoms, (3) maps without the Flask server */
(function () {
  "use strict";

  /* ---------- 1. TRANSLATE THE WHOLE WEBSITE (Google Website Translator, free) ---------- */
  var CODE = { English: "en", Hindi: "hi", Kannada: "kn", Marathi: "mr", Tamil: "ta", Telugu: "te" };
  var css = document.createElement("style");
  css.textContent = "#google_translate_element{display:none}.goog-te-banner-frame,.goog-te-gadget-icon,#goog-gt-tt,.goog-tooltip,.skiptranslate iframe{display:none!important}body{top:0!important}.goog-text-highlight{background:none!important;box-shadow:none!important}";
  document.head.appendChild(css);
  var holder = document.createElement("div"); holder.id = "google_translate_element"; document.body.appendChild(holder);
  function applyLang(name) {
    var code = CODE[name] || "en", combo = document.querySelector("select.goog-te-combo");
    if (combo && combo.value !== code) { combo.value = code; combo.dispatchEvent(new Event("change")); }
  }
  window.hvTranslateInit = function () {
    new google.translate.TranslateElement({ pageLanguage: "en", includedLanguages: "hi,kn,mr,ta,te,en", autoDisplay: false }, "google_translate_element");
    var tries = 0, t = setInterval(function () { var saved = localStorage.getItem("healviaLang"); if (document.querySelector("select.goog-te-combo") || ++tries > 20) { clearInterval(t); if (saved) applyLang(saved); } }, 300);
  };
  var gs = document.createElement("script"); gs.async = true; gs.src = "https://translate.google.com/translate_a/element.js?cb=hvTranslateInit"; document.head.appendChild(gs);
  ["navLanguage", "language"].forEach(function (id) {
    var el = document.getElementById(id); if (!el) return;
    el.addEventListener("change", function () {
      localStorage.setItem("healviaLang", el.value);
      ["navLanguage", "language"].forEach(function (o) { var x = document.getElementById(o); if (x && x !== el) x.value = el.value; });
      applyLang(el.value);
    });
  });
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

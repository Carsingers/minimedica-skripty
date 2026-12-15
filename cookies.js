/* MiniMedica · cookie lišta a Google Analytics 4 až po souhlasu (podklady/cookies-plan-2026-12-14.md, rozhodnutí Vaška 14. 12. 2026).
   Režim A: dokud návštěvník nepřijme měření, od Googlu se nenačte nic (ani gtag.js). Reklamní úložiště je vždy odmítnuté.

   Markup (komponenta ve Webflow, texty upravitelné v Designeru; v předloze _includes/components/cookies.njk):
     [data-mm-cookies-lista]                 kořen lišty, role="dialog", aria-labelledby; bez třídy is-open je skrytý (global-styles)
     [data-mm-cookies-volba="prijmout"]      tlačítko Přijmout
     [data-mm-cookies-volba="odmitnout"]     tlačítko Odmítnout (stejně velké a stejné barvy)
     [data-mm-cookies-stav]                  řádek se stavem volby, vyplní skript při opětovném otevření (jinak skrytý)
     [data-mm-cookies-otevrit]               odkaz kdekoli (patička „Nastavení cookies“), otevře lištu znovu
   Volitelně na kořeni data-mm-cookies-evidence="URL Apps Scriptu" přebije konstantu EVIDENCE níže.

   Volba je v localStorage pod klíčem mm-souhlas: {v, id, ts, analytika}. Souhlas platí 12 měsíců, odmítnutí 6 měsíců,
   jiná verze textu lišty (VERZE) = zeptat se znovu. Do evidence (Google tabulka MiniMedica přes Apps Script) jde sendBeacon
   s id, časem, volbou, verzí a cestou stránky; bez IP a bez údajů o prohlížeči. Dokud není URL, neposílá se nic.

   Ostrý web: dokud není OSTRE true, na minimedica.cz skript nedělá nic (lišta zůstane skrytá, GA se nenačte), protože panel
   /sprava publikuje i ostrou doménu. Na testu (minimedica.webflow.io, localhost) lišta běží celá, ale GA se místo načtení
   jen vypíše do konzole, ať testy nekazí data; ?mm-ga=test načte GA i na testu (s debug_mode, pro audit cookies).
   Inline blok v Head (web/webflow/cookies-head.html) načte GA hned při uloženém souhlasu; tady se pak nic nenačítá podruhé. */
(function () {
  "use strict";
  var VERZE = "2026-12-14";
  var GA_ID = "G-3NE6Y7GC0S";
  var EVIDENCE = "https://script.google.com/a/macros/minimedica.cz/s/AKfycbxZM7KRvOygeQALcdZywELjFnzEj-q_naqSv_LDk9NdaRxUrLj_125V-8QA-0u3uwxD4A/exec"; /* webová aplikace Apps Scriptu MiniMedica (Hanka, 15. 12. 2026) */
  var OSTRE = true; /* ostré spuštění 15. 12. 2026 (Vašek) */
  var KLIC = "mm-souhlas";
  var DEN = 864e5, PLATNOST_ANO = 365 * DEN, PLATNOST_NE = 182 * DEN;

  var host = location.hostname;
  var ostraDomena = /(^|\.)minimedica\.cz$/.test(host);
  if (ostraDomena && !OSTRE) return;
  var gaTest = !ostraDomena && /[?&]mm-ga=test\b/.test(location.search);

  var lista = document.querySelector("[data-mm-cookies-lista]");
  /* Ve Webflow žije lišta v komponentě patičky (je na každé stránce), patička je ale sticky s vlastní vrstvou (z-index 0)
     a fixní lišta by zůstala pod obsahem. Proto ji přesuneme přímo do body. */
  if (lista && lista.parentNode !== document.body) document.body.appendChild(lista);

  function nacti() {
    try {
      var s = JSON.parse(localStorage.getItem(KLIC) || "null");
      if (!s || s.v !== VERZE || typeof s.analytika !== "boolean" || !s.id || !s.ts) return null;
      var stari = Date.now() - Date.parse(s.ts);
      if (!(stari >= 0) || stari > (s.analytika ? PLATNOST_ANO : PLATNOST_NE)) return null;
      return s;
    } catch (e) { return null; }
  }

  function noveId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }

  /* GA4 přes gtag.js, až po souhlasu. Stejná logika je v inline bloku v Head (window.__mmGa hlídá dvojí načtení). */
  function spustGa() {
    if (window.__mmGa) return;
    window.__mmGa = 1;
    if (!ostraDomena && !gaTest) { console.info("[mm-cookies] test: GA4 " + GA_ID + " by se teď načetlo (souhlas). Na testu se nenačítá, ?mm-ga=test ho načte."); return; }
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.appendChild(s);
    gtag("js", new Date());
    gtag("config", GA_ID, gaTest ? { debug_mode: true } : {});
  }

  function smazGaCookies() {
    var jmena = ["_ga", "_ga_" + GA_ID.replace(/^G-/, "")];
    var domeny = ["", host];
    var casti = host.split(".");
    for (var i = 1; i < casti.length - 1; i++) domeny.push("." + casti.slice(i).join("."));
    domeny.push("." + host);
    jmena.forEach(function (j) {
      domeny.forEach(function (d) {
        document.cookie = j + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + (d ? "; domain=" + d : "");
      });
    });
  }

  function zapisEvidenci(s, akce) {
    var url = (lista && lista.getAttribute("data-mm-cookies-evidence")) || EVIDENCE;
    if (!url || !navigator.sendBeacon) { if (!ostraDomena) console.info("[mm-cookies] evidence: " + (url ? "bez sendBeacon" : "URL zatím není, nic se neposílá"), s, akce); return; }
    try {
      var data = JSON.stringify({ id: s.id, cas: s.ts, analytika: s.analytika, verze: s.v, akce: akce, stranka: location.pathname, test: ostraDomena ? 0 : 1 });
      navigator.sendBeacon(url, new Blob([data], { type: "text/plain;charset=utf-8" }));
    } catch (e) { /* evidence nesmí rozbít stránku */ }
  }

  function formatDatum(iso) {
    var d = new Date(iso);
    return isNaN(d) ? "" : d.getDate() + ". " + (d.getMonth() + 1) + ". " + d.getFullYear();
  }

  var predchoziFokus = null;

  function otevri(rucne) {
    if (!lista) return;
    var s = nacti(), stav = lista.querySelector("[data-mm-cookies-stav]");
    if (stav) {
      if (s && rucne) {
        stav.textContent = (s.analytika ? "Teď: měření návštěvnosti povoleno" : "Teď: měření návštěvnosti odmítnuto") + " od " + formatDatum(s.ts) + ". Kód vaší volby: " + s.id.slice(0, 8) + ".";
        stav.hidden = false;
      } else stav.hidden = true;
    }
    lista.querySelectorAll("[data-mm-cookies-volba]").forEach(function (b) {
      b.setAttribute("aria-pressed", s && rucne ? String((b.getAttribute("data-mm-cookies-volba") === "prijmout") === s.analytika) : "false");
    });
    lista.hidden = false;
    lista.classList.add("is-open");
    document.documentElement.classList.add("mm-cookies-open");
    vyska();
    if (rucne) {
      predchoziFokus = document.activeElement;
      lista.setAttribute("tabindex", "-1");
      lista.focus({ preventScroll: true });
    }
  }

  function zavri() {
    if (!lista) return;
    lista.classList.remove("is-open");
    lista.hidden = true;
    document.documentElement.classList.remove("mm-cookies-open");
    document.documentElement.style.removeProperty("--mm-cookies-h");
    if (predchoziFokus && predchoziFokus.focus) { try { predchoziFokus.focus({ preventScroll: true }); } catch (e) {} }
    predchoziFokus = null;
  }

  /* Výška lišty do CSS proměnné: stránka dostane dole stejně místa, ať lišta na mobilu nezakryje konec obsahu. */
  function vyska() {
    if (lista && lista.classList.contains("is-open")) document.documentElement.style.setProperty("--mm-cookies-h", lista.offsetHeight + "px");
  }

  function zvol(analytika) {
    var puvodni = nacti();
    var s = { v: VERZE, id: (puvodni && puvodni.id) || noveId(), ts: new Date().toISOString(), analytika: analytika };
    try { localStorage.setItem(KLIC, JSON.stringify(s)); } catch (e) {}
    zapisEvidenci(s, puvodni ? (puvodni.analytika === analytika ? "potvrzeni" : "zmena") : "prvni");
    zavri();
    if (analytika) spustGa();
    else {
      smazGaCookies();
      /* GA už na stránce běží (souhlas byl dřív): odvolání platí až po novém načtení bez gtag.js */
      if (window.__mmGa && (ostraDomena || gaTest)) location.reload();
      else window.__mmGa = 0;
    }
  }

  window.mmCookies = { otevri: function () { otevri(true); }, stav: nacti, verze: VERZE };

  var s = nacti();
  if (s && s.analytika) spustGa();
  if (!s) { smazGaCookies(); otevri(false); }

  if (lista) {
    lista.addEventListener("click", function (e) {
      var b = e.target.closest("[data-mm-cookies-volba]");
      if (!b) return;
      e.preventDefault();
      zvol(b.getAttribute("data-mm-cookies-volba") === "prijmout");
    });
    /* Escape zavře jen lištu otevřenou znovu z patičky (volba už existuje); při první návštěvě je potřeba vybrat. */
    lista.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nacti()) { e.preventDefault(); zavri(); }
    });
    window.addEventListener("resize", vyska);
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-mm-cookies-otevrit]");
    if (!a) return;
    e.preventDefault();
    otevri(true);
  });
})();

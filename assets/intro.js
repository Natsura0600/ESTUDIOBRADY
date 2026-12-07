/* Pantalla de entrada con el trébol de la marca: solo la primera vez de cada visita; se va cuando la página avisa que terminó ("ready"). */
(function () {
  var el = document.getElementById("page-loader"), t0 = Date.now(), MIN = 900, MAX = 10000;
  // Solo al entrar al sitio: si en esta visita ya se mostró (por ejemplo, al volver desde Noticias), no se repite.
  var seen = false;
  try { seen = sessionStorage.getItem("eb-intro") === "1"; sessionStorage.setItem("eb-intro", "1"); } catch (e) {}
  if (seen) { el.remove(); return; }
  document.documentElement.classList.add("is-loading");
  function done() {
    var wait = Math.max(0, MIN - (Date.now() - t0));
    setTimeout(function () {
      el.classList.add("pl-out");
      document.documentElement.classList.remove("is-loading");
      setTimeout(function () { el.remove(); }, 700);
    }, wait);
  }
  var mo = new MutationObserver(function () { if (document.body.classList.contains("ready")) { mo.disconnect(); done(); } });
  mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  setTimeout(function () { mo.disconnect(); done(); }, MAX);
})();

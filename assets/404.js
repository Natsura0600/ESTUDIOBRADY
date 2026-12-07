// Página 404: si la dirección es del sitio anterior (WordPress), lleva a la página equivalente
// del sitio nuevo. Así no se pierden visitas que llegan desde Google, correos o redes.
(function () {
  var path = decodeURIComponent(location.pathname).toLowerCase().replace(/\/+$/, "") || "/";
  var go = function (to) { location.replace(to); };
  var rules = [
    [/^\/(novedades|noticias|blog|foro)(\/page\/\d+)?$/, "/foro"],
    [/^\/(category|categoria|tag|etiqueta|author|autor)\//, "/foro"],
    [/^\/(contacto|contact|turnos?)$/, "/#contacto"],
    [/^\/(nosotros|el-estudio|estudio|quienes-somos|historia)$/, "/#estudio"],
    [/^\/(servicios?)(\/.*)?$/, "/#servicios"],
    [/^\/(trabaja-con-nosotros|trabaje-con-nosotros|rrhh|recursos-humanos|empleo|cv)$/, "/#rrhh"],
    [/^\/(ubicacion|donde-estamos)$/, "/#ubicacion"],
    [/^\/(inicio|home|index\.(php|html))$/, "/"],
  ];
  for (var i = 0; i < rules.length; i++) if (rules[i][0].test(path)) return go(rules[i][1]);

  // ¿Era una nota del sitio viejo? (/slug o /2024/05/10/slug): se busca por su dirección.
  var slug = path.split("/").filter(Boolean).pop() || "";
  if (!/^[a-z0-9-]{3,120}$/.test(slug) || /^wp-/.test(slug)) return;
  var wait = document.getElementById("nf-wait"), box = document.getElementById("nf-box");
  wait.hidden = false; box.style.opacity = ".35";
  fetch("/api/posts?slug=" + encodeURIComponent(slug))
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) { if (d && d.post && d.post.slug) go("/post?s=" + encodeURIComponent(d.post.slug)); else throw 0; })
    .catch(function () { wait.hidden = true; box.style.opacity = ""; });
})();

// Correcciones de contenido (noviembre 2026).
//
// El contenido del sitio vive en R2 (site.json) y se edita desde el panel. Para
// que las correcciones lleguen a producción sin pisar lo que el estudio haya
// cambiado a mano, cada texto viejo se reemplaza SOLO si sigue exactamente igual
// al texto original. Si alguien ya lo editó desde el panel, se respeta.

const OLD_SERVICES = [
  { icon: "ledger", title: "Contabilidad", text: "Registración contable, estados contables y balances para empresas y particulares.", items: ["Registración contable", "Estados contables y balances", "Libros obligatorios", "Certificaciones"] },
  { icon: "scale", title: "Asesoramiento impositivo", text: "Planificación y liquidación de impuestos nacionales, provinciales y municipales.", items: ["IVA y Ganancias", "Bienes Personales", "Ingresos Brutos", "Monotributo"] },
  { icon: "users", title: "Laboral y previsional", text: "Liquidación de sueldos, cargas sociales y asesoramiento en temas laborales y previsionales.", items: ["Liquidación de sueldos", "Cargas sociales", "Altas y bajas de personal", "Trámites previsionales"] },
  { icon: "building", title: "Societario", text: "Constitución y funcionamiento de sociedades, con el respaldo de profesionales del derecho y escribanía.", items: ["Constitución de sociedades", "Inscripciones y reformas", "Actas y asambleas", "Asesoramiento legal y notarial"] },
  { icon: "chart", title: "Asesoramiento financiero y administrativo", text: "Herramientas de gestión y análisis para tomar decisiones con información clara.", items: ["Análisis financiero", "Organización administrativa", "Costos y presupuestos", "Proyecciones"] },
  { icon: "shield", title: "Auditoría", text: "Revisión independiente de estados contables y procesos para dar confianza a socios, bancos y terceros.", items: ["Auditoría de estados contables", "Revisión de procesos", "Informes especiales", "Control interno"] },
];

// [ruta, valor viejo]: si el valor guardado es idéntico al viejo, se usa el nuevo.
const LEGACY = [
  ["seo.title", "Estudio Brady · Contadores Públicos en Luján"],
  ["seo.description", "Estudio contable en Luján desde 1971. Asesoramiento contable, impositivo, laboral y previsional, societario, financiero y auditoría para empresas y particulares."],
  ["hero.eyebrow", "Contadores Públicos · Luján, Buenos Aires"],
  ["hero.title", "Contadores en Luján\ndesde 1971."],
  ["hero.subtitle", "Desde 1971 asesoramos a empresas y particulares en materia contable, impositiva, laboral, societaria y financiera, con un equipo de profesionales que se adapta a los requerimientos de cada cliente."],
  ["about.text", "Estudio Brady nació en Luján en 1971, fundado por Edmundo Brady, y hoy lo conduce una nueva generación de socios. A lo largo de los años desarrollamos una alta capacidad de respuesta para acompañar a empresas y personas en cada etapa.\n\nNos esforzamos por adaptarnos a los requerimientos únicos de cada cliente: trabajamos con un equipo de contadores y profesionales del derecho que aborda cada caso de manera integral."],
  ["about.points", ["Desde 1971 en Lavalle 316, Luján", "Equipo interdisciplinario: contadores, abogados y escribanos", "Atención a empresas y particulares"]],
  ["services", OLD_SERVICES],
  ["location.howToGet", "En el centro de Luján, a pocas cuadras de la Basílica. Llamanos para coordinar tu turno."],
];

const get = (o, p) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
const set = (o, p, v) => { const ks = p.split("."); const last = ks.pop(); ks.reduce((a, k) => (a[k] ??= {}), o)[last] = v; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function applyContentFixes(site, defaults) {
  for (const [path, old] of LEGACY) {
    if (same(get(site, path), old)) set(site, path, structuredClone(get(defaults, path)));
  }
  return site;
}

// Categorías renombradas del portal de noticias.
const CATEGORY_RENAMES = { Laboral: "Laboral y sueldos" };
export const normalizeCategory = (c) => CATEGORY_RENAMES[c] || c;

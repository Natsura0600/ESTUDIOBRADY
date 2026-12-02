// Contenido inicial. Se usa solo mientras R2 está vacío; apenas el estudio
// guarda algo desde /admin, manda lo que está en el bucket.

export const CATEGORIES = [
  "Impuestos",
  "Laboral y sueldos",
  "Monotributo",
  "Sociedades",
  "Vencimientos",
  "Actualidad",
  "Novedades del estudio",
];

export const defaultSite = () => ({
  brand: {
    name: "Estudio Brady",
    descriptor: "Contadores Públicos",
    since: 1971,
  },
  seo: {
    title: "Estudio Brady · Contadores Públicos desde 1971",
    description:
      "Estudio contable desde 1971. Auditoría, due diligence, contabilidad, impuestos, sueldos y sociedades para empresas y particulares.",
  },
  hero: {
    eyebrow: "Auditoría · Contabilidad · Impuestos",
    title: "Contadores Públicos\ndesde 1971.",
    subtitle:
      "Desde 1971 asesoramos a empresas y particulares en materia contable y auditoría, impositiva, laboral, societaria y financiera, con un equipo de profesionales que se adapta a los requerimientos de cada cliente.",
    image: "",
    ctaPrimary: "Pedir un turno",
    ctaSecondary: "Ver servicios",
  },
  about: {
    title: "Un estudio con trayectoria familiar",
    text:
      "Estudio Brady nació en Luján en 1971, fundado por Edmundo Brady, y hoy lo conduce una nueva generación de socios. A lo largo de los años desarrollamos una alta capacidad de respuesta para acompañar a empresas y personas en cada etapa.\n\nNos esforzamos por adaptarnos a los requerimientos únicos de cada cliente: trabajamos con un equipo de profesionales que aborda cada caso de manera integral.",
    image: "",
    points: [
      "Más de cinco décadas de trayectoria",
      "Equipo de contadores públicos",
      "Atención a empresas y particulares, en el estudio o a distancia",
    ],
  },
  services: [
    {
      icon: "shield",
      title: "Auditoría",
      text: "Revisión independiente de estados contables y procesos para dar confianza a socios, bancos y terceros. Due diligence en la compra o venta de empresas.",
      items: ["Auditoría de estados contables", "Due diligence", "Control interno y revisión de procesos", "Informes especiales"],
    },
    {
      icon: "ledger",
      title: "Contabilidad",
      text: "Registración contable, estados contables y balances para empresas y particulares.",
      items: ["Registración contable", "Estados contables y balances", "Libros obligatorios", "Certificaciones"],
    },
    {
      icon: "scale",
      title: "Asesoramiento impositivo",
      text: "Planificación y liquidación de impuestos nacionales, provinciales y municipales, y defensa ante el fisco.",
      items: ["IVA y Ganancias", "Bienes Personales e Ingresos Brutos", "Monotributo", "Defensa ante el fisco en sede administrativa y judicial", "Descargos, infracciones y multas"],
    },
    {
      icon: "users",
      title: "Laboral y previsional",
      text: "Liquidación de sueldos, cargas sociales y asesoramiento en temas laborales y previsionales.",
      items: ["Liquidación de sueldos", "Cargas sociales", "Altas y bajas de personal", "Trámites previsionales"],
    },
    {
      icon: "building",
      title: "Societario",
      text: "Constitución y funcionamiento de sociedades: inscripciones, reformas y documentación societaria.",
      items: ["Constitución de sociedades", "Inscripciones y reformas", "Actas y asambleas", "Libros societarios"],
    },
    {
      icon: "briefcase",
      title: "Outsourcing administrativo",
      text: "Nos ocupamos de la administración del día a día de tu empresa para que puedas enfocarte en el negocio.",
      items: ["Gestión administrativa integral", "Facturación y pagos", "Conciliaciones bancarias", "Reportes de gestión"],
    },
    {
      icon: "chart",
      title: "Asesoramiento financiero",
      text: "Acompañamiento en las decisiones financieras y de gestión, con información clara.",
      items: ["Análisis financiero", "Costos y presupuestos", "Proyecciones"],
    },
  ],
  team: [
    { name: "Federico Brady", role: "Socio director", bio: "", photo: "" },
    { name: "Francisco Brady", role: "Socio director", bio: "", photo: "" },
  ],
  careers: {
    enabled: true,
    title: "Sumate a nuestro equipo.",
    text: "Si estás interesado en ser parte de Estudio Brady, te invitamos a dejarnos tu Curriculum Vitae para futuras búsquedas profesionales.",
    areas: ["Contador/a público/a", "Estudiante / pasantía", "Auditoría", "Impuestos", "Liquidación de sueldos", "Administración"],
  },
  location: {
    address: "Lavalle 316",
    city: "B6700 · Luján, Provincia de Buenos Aires",
    mapQuery: "Estudio Brady Contadores Públicos, Lavalle 316, Luján, Buenos Aires",
    hours: [{ days: "Atención", time: "Con turno previo" }],
    howToGet: "Nuestras oficinas están en el centro de Luján, a pocas cuadras de la Basílica. También acompañamos a distancia a clientes de distintos puntos del país.",
  },
  contact: {
    phone: "2323 422969",
    phone2: "",
    whatsapp: "541122476775",
    email: "",
    instagram: "https://www.instagram.com/estudio_brady/",
    facebook: "https://www.facebook.com/estudiobrady/",
    linkedin: "https://ar.linkedin.com/company/estudio-brady",
  },
});

export const defaultNotices = () => {
  const d = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
  return [
    {
      id: "n1",
      type: "info",
      title: "Atención con turno previo",
      text: "Para ser atendido en el estudio, coordiná tu turno llamando al 2323 422969.",
      link: "",
      date: d(0),
      until: "",
      pinned: true,
      active: true,
    },
  ];
};

// Sin notas de ejemplo: el portal de Noticias muestra solo lo que publica el estudio.
export const defaultPosts = () => [];

// Índice liviano para listar el foro sin bajar cada publicación.
export function postMeta(p) {
  const comments = p.comments || [];
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    category: p.category,
    author: p.author,
    date: p.date,
    cover: p.cover || "",
    pinned: Boolean(p.pinned),
    published: p.published !== false,
    excerpt: p.excerpt || "",
    commentCount: comments.filter((c) => c.status === "approved").length,
    pendingCount: comments.filter((c) => c.status === "pending").length,
    ...(p.hasOldImages ? { hasOldImages: true } : {}),
  };
}

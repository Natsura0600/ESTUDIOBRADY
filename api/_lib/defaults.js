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

export const defaultPosts = () => {
  const now = Date.now();
  const iso = (days) => new Date(now - days * 864e5).toISOString();
  return [
    {
      id: "p1",
      slug: "como-prepararte-para-la-recategorizacion",
      title: "Cómo prepararte para la próxima recategorización del Monotributo",
      category: "Monotributo",
      author: "Estudio Brady",
      date: iso(1),
      cover: "",
      pinned: true,
      published: true,
      excerpt:
        "Qué parámetros se miran, cómo calcular tu facturación de los últimos doce meses y qué hacer si estás cerca del tope.",
      body:
        "Cada semestre los monotributistas tienen que revisar si siguen en la categoría correcta. No es un trámite opcional: si superás los parámetros y no te recategorizás, ARCA puede hacerlo de oficio y cobrar la diferencia con intereses.\n\n## Qué se tiene en cuenta\n\n- **Ingresos brutos** de los últimos doce meses.\n- **Superficie afectada** a la actividad.\n- **Energía eléctrica** consumida.\n- **Alquileres** devengados.\n\nBasta con superar uno solo de esos parámetros para subir de categoría.\n\n## Cómo calcular tu facturación\n\nSumá todas las facturas emitidas en los últimos doce meses, incluidas las notas de débito, y restá las notas de crédito. Ese número es el que se compara con la tabla vigente.\n\n## Si estás cerca del tope\n\nConviene revisarlo con tiempo. A veces alcanza con reorganizar la facturación de fin de año; otras veces es momento de evaluar el pase a Responsable Inscripto antes de quedar excluido.\n\n¿Tenés dudas con tu caso? Dejá tu consulta abajo y te respondemos.",
      comments: [],
    },
    {
      id: "p3",
      slug: "checklist-para-contratar-tu-primer-empleado",
      title: "Checklist para contratar a tu primer empleado",
      category: "Laboral y sueldos",
      author: "Estudio Brady",
      date: iso(9),
      cover: "",
      pinned: false,
      published: true,
      excerpt:
        "Alta temprana, convenio aplicable, ART y todo lo que tenés que resolver antes del primer día de trabajo.",
      body:
        "Contratar a alguien es una gran noticia para tu negocio, pero hay que hacerlo en regla desde el primer día.\n\n## Antes del ingreso\n\n1. Inscribirte como empleador en ARCA.\n2. Contratar una ART.\n3. Definir el convenio colectivo aplicable.\n4. Hacer el alta temprana en Simplificación Registral.\n\n## Todos los meses\n\n- Liquidar el recibo de sueldo.\n- Presentar el F.931 y pagar las cargas sociales.\n- Registrar el Libro de Sueldos Digital.\n\nUn error en la registración puede salir muy caro en un reclamo laboral. Si tenés dudas, consultanos antes de firmar.",
      comments: [],
    },
  ];
};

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

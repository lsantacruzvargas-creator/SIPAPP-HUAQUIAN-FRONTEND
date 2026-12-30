import { formatearFecha } from "./fecha";

// Informes "por bloques": el informe guarda en `InformeTecnico.bloques` una
// copia completa de cada bloque (estructura + etiquetas + valores), no solo
// los valores. Así el técnico puede editar las etiquetas predefinidas y
// quitar/restaurar bloques sin que un cambio posterior de este catálogo
// altere informes ya guardados. Este archivo solo arma el estado INICIAL.
//
// Bloque: { id, titulo, oculto, fijo?, partes[] } (fijo = no se puede quitar) — cada parte ocupa `span` de 12
// columnas (12 por defecto). Tipos de parte:
//   pares  — filas etiqueta | valor            { filas: [{ l, v, u?, ops?, x? }], libre? } (x = fila agregada por el técnico)
//   tabla  — encabezados + filas de celdas     { anchos, heads, sobre?, filas: [[celda]], libre? }
//   fotos  — recuadros de foto de tamaño fijo  { slots: [{ l, img }] }
//   texto  — texto largo con predeterminados   { l, v, ops? }
//   imagen — ilustración fija de la plantilla  { src }
// Celda de tabla: { t, v, u?, ops?, o? } con t = "n" texto fijo, "e" etiqueta
// editable (o: 1 = fondo azul de la plantilla), "v" valor (u = unidad,
// ops = textos predeterminados, sigue siendo editable), "s" selector cerrado.

// fetchUpload manda el token a la ruta que reciba: una foto solo se pide si es
// de la carpeta de informes (misma regla que sanearBloquesInforme.js en el backend).
export const esFotoInforme = (ruta) => typeof ruta === "string" && /^\/uploads\/informes\/[\w.-]+$/.test(ruta);

const OKNOK = ["OK", "NOK", "NO APLICA"];
const ESTADO = ["BUENO", "REGULAR", "MALO"];
const RANGO = ["EN RANGO", "FUERA DE RANGO"];
const SIN_OBS = ["Sin observaciones"];

const n = (v) => ({ t: "n", v: String(v) });
const e = (v, o) => ({ t: "e", v, ...(o && { o: 1 }) });
const val = (v = "", extra) => ({ t: "v", v, ...extra });
const sel = (ops = OKNOK) => ({ t: "s", v: "", ops });
const par = (l, v = "", extra) => ({ l, v, ...extra });

// Regla del cliente: todo valor sin unidad de medida ofrece OK / NOK / NO APLICA
// (y sigue siendo editable).
const conOkNok = (filas) => filas.map((f) => (f.u ? f : { ...f, ops: OKNOK }));
const med = (u) => (u ? val("", { u }) : val("", { ops: OKNOK }));

const texto = (l, v = "", ops = SIN_OBS, span) => ({ tipo: "texto", l, v, ops, ...(span && { span }) });
const fotos = (labels, extra) => ({ tipo: "fotos", slots: labels.map((l) => ({ l, img: "" })), ...extra });

const checklist = (items) => ({
  tipo: "tabla", anchos: [56, null, 170],
  heads: ["ÍTEM", "DESCRIPCIÓN", "OK / NOK / NO APLICA"],
  filas: items.map((d, i) => [n(i + 1), e(d), sel()]),
});
const checklistDoble = (items) => ({
  tipo: "tabla", anchos: [56, null, 120, 120],
  heads: ["ÍTEM", "DESCRIPCIÓN", "INICIAL", "FINAL"],
  sobre: { texto: "OK / NOK / NO APLICA", desde: 2, span: 2 },
  filas: items.map((d, i) => [n(i + 1), e(d), sel(), sel()]),
});

const protocolo = (id, variante, filas, extra = []) => ({
  id, titulo: `PROTOCOLO DE PRUEBA ${variante}`, partes: [
    { tipo: "pares", span: 7, filas: conOkNok(filas) },
    fotos([`PRUEBA DE EQUIPO ${variante}`], { span: 5 }),
    ...extra,
    texto(`OBSERVACIÓN ${variante}`, "Sin observaciones"),
  ],
});

const PROTOCOLO_SERVOMOTOR = [
  par("Encendido"),
  par("Temperatura", "", { u: "°C" }),
  par("Megado Ventilador"),
  par("Tiempo de prueba", "", { u: "min" }),
  par("Vibración"),
  par("Megado de bobina"),
  par("Termistor de temperatura"),
  par("Freno medición de bobina"),
  par("Velocidad RPM"),
  par("Corriente LU="), par("Corriente LV="), par("Corriente LW="),
  par("ESTADO DE ENCODER"),
  par("ESTADO DE RESOLVER"),
  par("Sincronización"),
];
const protocoloServomotor = (id, variante) => protocolo(id, variante, PROTOCOLO_SERVOMOTOR, [{
  tipo: "tabla", anchos: [null, null, null], heads: ["BOBINA", "RESISTENCIA", "INDUCTANCIA"],
  filas: ["LU=", "LV=", "LW="].map((l) => [e(l, 1), val("", { u: "Ω" }), val("", { u: "mH" })]),
}]);

const bloqueGenerales = (ot) => ({
  id: "generales", titulo: "INFORME TÉCNICO", partes: [{
    tipo: "pares", libre: true, filas: [
      par("EMPRESA / CLIENTE", ot.empresa?.razonSocial || ""),
      par("CONTACTO", [ot.contactoNombre, ot.contactoTelefono].filter(Boolean).join(" — ")),
      par("ORDEN DE COMPRA"),
      par("COT"),
      par("DESCRIPCIÓN", ot.titulo || ""),
      par("CANTIDAD", String(ot.cantidad ?? "")),
      par("FECHA", formatearFecha(new Date())),
    ],
  }],
});

const nomenclatura = () => ({
  id: "nomenclatura", titulo: "SIGNIFICADO NOMENCLATURA", partes: [{
    tipo: "tabla", anchos: [110, null, 110, null, 110, null], heads: [],
    filas: [[
      e("NOK", 1), e("NO CONFORME DEFECTUOSO"),
      e("OK", 1), e("CONFORME OPERATIVO"),
      e("NO APLICA", 1), e("NO TIENE"),
    ]],
  }],
});

const bloquePiezas = () => ({
  id: "piezas", titulo: "PIEZAS A REEMPLAZAR", partes: [{
    tipo: "tabla", clave: "piezas", libre: true, anchos: [110, null], heads: ["CANTIDAD", "DESCRIPCIÓN"],
    filas: Array.from({ length: 5 }, () => [val(), val()]),
  }],
});

const cierre = () => [
  bloquePiezas(),
  { id: "observaciones", titulo: "OBSERVACIONES", partes: [texto("OBSERVACIONES")] },
  { id: "conclusiones", titulo: "CONCLUSIONES", partes: [texto("CONCLUSIONES", "", [])] },
  { id: "recomendaciones", titulo: "RECOMENDACIONES", partes: [texto("RECOMENDACIONES", "", [])] },
];

const medicionAlojamientos = (titulo) => ({
  tipo: "tabla", titulo, span: 5, anchos: [null, 90, 130], heads: ["SECCIÓN", "Diámetro", "Estado"],
  filas: [
    [e("Alojamiento en eje", 1), val("", { u: "mm" }), val("EN RANGO", { ops: RANGO })],
    [e("Alojamiento en tapa", 1), val("", { u: "mm" }), val("EN RANGO", { ops: RANGO })],
    [e("CÓDIGO DE RODAMIENTO", 1), val(), val()],
  ],
});

function servomotorCompleto(ot) {
  return [
    bloqueGenerales(ot),
    {
      id: "equipo", titulo: "DATOS DEL EQUIPO", fijo: true, partes: [{
        tipo: "pares", filas: [
          par("MARCA", ot.equipoMarca || ""),
          par("MODELO", ot.equipoModelo || ""),
          par("POTENCIA", ot.equipoPotencia || ""),
          par("RPM"),
          par("SERIE", ot.equipoSerie || ""),
          par("TAG", ot.equipoTag || ""),
        ],
      }],
    },
    protocoloServomotor("protoInicial", "INICIAL"),
    protocoloServomotor("protoFinal", "FINAL"),
    nomenclatura(),
    {
      id: "checkIngreso", titulo: "CHECKLIST ESTADO FÍSICO DE INGRESO A TALLER", partes: [
        checklist([
          "REVISIÓN DE PERNOS DAÑADOS / BARRIDOS",
          "ESTADO DEL SERVOMOTOR RUPTURAS EN EL METAL",
          "ESTADO DEL SERVOMOTOR SOPORTE EN MAL ESTADO",
          "ESTADO DEL SERVOMOTOR OXIDACIÓN",
          "ESTADO DEL CONECTOR DE ALIMENTACIÓN",
          "ESTADO DEL CONECTOR DE ENCODER",
          "ESTADO DEL CONECTOR DE RESOLVER",
          "ESTADO DE CHAVETA",
          "ESTADO DE CANAL CHAVETERO",
          "ESTADO DEL ACOPLE DEL SERVOMOTOR",
        ]),
        texto("OBSERVACIONES", "SIN OBSERVACIONES"),
      ],
    },
    {
      id: "evidenciaIngreso", titulo: "EVIDENCIA DE INGRESO A TALLER",
      partes: [fotos(["VISTA FRONTAL", "PLACA", "ADICIONAL"])],
    },
    {
      id: "checkProcedimiento", titulo: "CHECKLIST DE PROCEDIMIENTO", partes: [
        checklist([
          "MARCAS DE REFERENCIAS PARA EL DESARMADO",
          "ESTADO DEL ALOJAMIENTO DE RODAMIENTO DELANTERO INTERIOR",
          "ESTADO DEL ALOJAMIENTO DE RODAMIENTO DELANTERO EXTERIOR",
          "ESTADO DEL ALOJAMIENTO DE RODAMIENTO TRASERO INTERIOR",
          "ESTADO DEL ALOJAMIENTO DE RODAMIENTO TRASERO EXTERIOR",
          "ESTADO DE LOS IMANES DEL ROTOR SERVOMOTOR",
          "ESTADO DE RETÉN",
          "ESTADO FÍSICO DE LA BOBINA",
          "VERIFICACIÓN DEL ESTADO DE TORNILLOS O ELEMENTOS DE SUJECIÓN",
          "INSPECCIÓN DE CONTAMINACIÓN INTERNA POR POLVO, GRASA U OTROS AGENTES",
          "INSPECCIÓN DE EJE POR DESGASTE",
          "INSPECCIÓN DE EJE POR RAYADURAS O DEFORMACIONES",
        ]),
        texto("OBSERVACIONES", "SIN OBSERVACIONES"),
      ],
    },
    {
      id: "pruebasElectricas", titulo: "PRUEBAS ELÉCTRICAS ESTÁTICAS (EQUIPO DESENERGIZADO)", partes: [
        {
          tipo: "pares", titulo: "MEDICIÓN DE SENSOR DEL ESTATOR", span: 3, filas: [
            par("TIPO", "TERMISTOR"),
            par("VALOR", "", { u: "Ω" }),
            par("SITUACIÓN", "OPERATIVO", { ops: ["OPERATIVO", "INOPERATIVO"] }),
            par("ESTADO", "BUENO", { ops: ESTADO }),
          ],
        },
        {
          tipo: "pares", titulo: "RESISTENCIA DE AISLAMIENTO", span: 4, filas: [
            par("Temperatura ambiente", "", { u: "°C" }),
            par("Tensión de prueba", "", { u: "VDC" }),
            par("Tiempo de prueba", "", { u: "min" }),
            par("Resultado", ">550 MΩ"),
            par("ESTADO", "BUENO", { ops: ESTADO }),
          ],
        },
        {
          tipo: "tabla", titulo: "MEDICIÓN DE RESISTENCIA DE LA BOBINA DEL ESTATOR", span: 5,
          anchos: [null, null, null], heads: ["BOBINAS", "RESISTENCIA", "INDUCTANCIA"],
          filas: [
            ...["FASE U-V", "FASE V-W", "FASE U-W"].map((l) => [e(l, 1), val("", { u: "Ω" }), val("", { u: "mH" })]),
            [e("ESTADO", 1), val("BUENO", { ops: ESTADO }), val()],
          ],
        },
      ],
    },
    {
      id: "medicionesMecanicas", titulo: "MEDICIONES MECÁNICAS", partes: [
        medicionAlojamientos("MEDICIONES DELANTERAS"),
        { tipo: "imagen", span: 2, src: "/informes-templates/servomotor-eje.png" },
        {
          tipo: "tabla", titulo: "DEFLEXIÓN DEL EJE DE ACOPLE", span: 5,
          anchos: [null, 80, 80, 120], heads: ["SECCIÓN", "Diámetro", "Deflexión", "ESTADO"],
          filas: [[e("EJE DE ACOPLE", 1), val("", { u: "mm" }), val("", { u: "mm" }), val("EN RANGO", { ops: RANGO })]],
        },
        medicionAlojamientos("MEDICIONES TRASERAS"),
      ],
    },
    {
      id: "herramientas", titulo: "HERRAMIENTAS Y MATERIALES", partes: [{
        tipo: "tabla", anchos: [70, null], heads: ["USADO", "DESCRIPCIÓN"],
        filas: [
          "Juego de top tul",
          "Instrumento Fluke (Multímetro)",
          "Instrumento Fluke (Megóhmetro)",
          "Juego de destornilladores",
          "Trapos industriales",
          "Brocha de limpieza de 1”",
          "Extractor de rodamiento",
          "Herramientas de mediciones mecánicas",
        ].map((d) => [{ t: "s", v: "X", ops: ["X"] }, e(d)]),
      }],
    },
    {
      id: "fotosProcedimiento", titulo: "FOTOS DE PROCEDIMIENTO DE EQUIPO",
      partes: [fotos(["ESTADO INICIAL INTERNO", "ESTADO FINAL INTERNO", "CAMBIO DE RODAMIENTOS"])],
    },
    {
      id: "fotosAdicionales", titulo: "FOTOS ADICIONALES",
      partes: [fotos(["ARMADO FINAL", "ADICIONAL", "ADICIONAL"])],
    },
    {
      id: "checkArmado", titulo: "CHECKLIST ARMADO", partes: [
        checklist([
          "TORQUE DE PERNOS DE LA TAPA",
          "AJUSTE DE PERNOS DE ENCODER",
          "AJUSTE DE PERNOS DE RESOLVER",
          "ESTADO FINAL DE CHAVETA",
          "ESTADO FINAL DE CHAVETERO",
          "VERIFICACIÓN DE CAMBIO DE RODAMIENTOS",
          "VERIFICACIÓN DE TAPAS DESPUÉS DEL ENSAMBLAJE",
          "ESTADO FIJACIÓN DE RETÉN",
          "VERIFICACIÓN DE LUBRICANTE O GRASA",
          "ESTADO FINAL DE LA PINTURA DEL EQUIPO",
        ]),
        texto("OBSERVACIÓN", "SIN OBSERVACIONES"),
      ],
    },
    {
      id: "checkFreno", titulo: "CHECKLIST DE BRAKE O FRENO", partes: [
        checklistDoble([
          "Estado físico del brake o freno",
          "Estado físico de resortes",
          "Estado físico de zapata",
          "Estado físico de platos",
          "Estado de bobina",
        ]),
        texto("OBSERVACIONES", "SIN OBSERVACIONES"),
        fotos(["VISTA INICIAL", "PROCEDIMIENTO", "VISTA FINAL"]),
      ],
    },
    {
      id: "checkCajaReductora", titulo: "CHECKLIST CAJA REDUCTORA", partes: [
        checklistDoble([
          "Inspección visual del estado general de la caja reductora",
          "Verificación de carcasa por fisuras",
          "Verificación de carcasa por golpes o deformaciones",
          "Inspección de corrosión o contaminación externa",
          "Inspección de sulfatación",
          "Verificación de tornillos y elementos de fijación",
          "Inspección de fugas de lubricante en juntas",
          "Inspección de fugas de lubricante en retenes",
          "Verificación de estado de alojamientos de rodajes",
          "Verificación de estado de piñones",
          "Inspección de eje de entrada",
          "Inspección de eje de salida",
          "Verificación de acoplamientos y chaveteros",
        ]),
        texto("OBSERVACIÓN", "SIN OBSERVACIONES"),
        fotos(["ESTADO INICIAL INTERNO", "ESTADO FINAL INTERNO", "CAMBIO DE RODAMIENTOS"]),
      ],
    },
    {
      id: "checkVentilador", titulo: "CHECKLIST VENTILADOR", partes: [
        checklistDoble([
          "Estado general del ventilador (carcasa, aspas, rejilla)",
          "Presencia de polvo, suciedad o contaminación",
          "Fijaciones mecánicas firmes (tornillos, soportes)",
          "Integridad de los rodamientos",
          "Estado físico de conectores (firmes y sin falsos contactos)",
          "Giro libre del ventilador (sin fricción o trabas)",
          "Ruido anormal (rodamientos dañados o desgaste)",
          "Vibraciones excesivas durante operación",
        ]),
        texto("OBSERVACIÓN", "SIN OBSERVACIONES"),
        fotos(["ESTADO INICIAL", "PLACA", "ESTADO FINAL"]),
      ],
    },
    ...cierre(),
  ];
}

// ─── Plantillas de taller (arrancador, variador, UPS, panel, PC, PLC…) ───

const bloqueEquipo = (ot) => ({
  id: "equipo", titulo: "DATOS DEL EQUIPO", fijo: true, partes: [{
    tipo: "pares", filas: [
      par("MARCA", ot.equipoMarca || ""),
      par("MODELO", ot.equipoModelo || ""),
      par("POTENCIA", ot.equipoPotencia || ""),
      par("CÓDIGO", ot.equipoCodigo || ""),
      par("SERIE", ot.equipoSerie || ""),
      par("TAG", ot.equipoTag || ""),
    ],
  }],
});

const protoBasico = (minutos) => [
  par("Encendido"),
  par("Backup"),
  par("Temperatura", "", { u: "°C" }),
  par("Ventilador"),
  par("Tiempo de prueba", minutos, { u: "min" }),
];
const protoPotencia = (minutos) => [
  ...protoBasico(minutos),
  par("Corriente de salida"),
  par("Corriente de software"),
  par("Voltaje de salida"),
  par("Voltaje de software"),
  par("Medición de BUS DC"),
  par("Medición línea tierra"),
  par("Protocolo de comunicación"),
  par("ID de protocolo"),
];
// La plantilla trae 30 min en la prueba inicial y 60 en la final.
const protocolos = (filas) => [
  protocolo("protoInicial", "INICIAL", filas("30")),
  protocolo("protoFinal", "FINAL", filas("60")),
];

const bloqueChecklist = (id, titulo, items, { obs = "OBSERVACIONES", fotosDe } = {}) => ({
  id, titulo, partes: [
    checklistDoble(items),
    texto(obs, "SIN OBSERVACIONES"),
    ...(fotosDe ? [fotos(fotosDe)] : []),
  ],
});
const bloqueFotos = (id, titulo, rotulos) => ({ id, titulo, partes: [fotos(rotulos)] });

const INGRESO_TALLER = [
  "Estado general de carcasa.",
  "Estado de protección superficial (Pintura).",
  "Estado de rejilla de ventilador.",
  "Estado de conexiones, cables, terminales de Potencia.",
  "Estado de pernos completos",
  "Estado de borneras y portafusibles",
];
const checkIngreso = (items = INGRESO_TALLER) =>
  bloqueChecklist("checkIngreso", "CHECKLIST ESTADO FÍSICO DE INGRESO A TALLER", items);
const evidenciaIngreso = () => bloqueFotos("evidenciaIngreso", "EVIDENCIA DE INGRESO A TALLER", ["VISTA FRONTAL", "PLACA", "ADICIONAL"]);

const TARJETA_ELECTRONICA = [
  "Estado de componentes de tarjeta electrónica (Mosfet, Chips integrados).",
  "Estado de componentes pasivos de tarjeta electrónica (resistencias, Diodos, Optoacopladores).",
  "Estado mecánico interno del equipo (Piezas de soporte, o base de tarjetas).",
  "Estado de ajuste interno de torque de bornes, barras y pernería.",
];
// `propios` son los ítems de cada equipo, entre los comunes del inicio y los de tarjeta electrónica.
const procedimiento = (propios) => bloqueChecklist("procedimiento", "PROCEDIMIENTO E INTERVENCIÓN", [
  "Equipo presenta contaminación interna.",
  "Equipo presenta posibles cortocircuitos de tarjeta electrónica.",
  ...propios,
  ...TARJETA_ELECTRONICA,
]);
const fotosProcedimiento = (tercera) =>
  bloqueFotos("fotosProcedimiento", "FOTOS DE PROCEDIMIENTO DE EQUIPO", ["ESTADO INICIAL INTERNO", "ESTADO FINAL INTERNO", tercera]);
const VENTILADOR_O_DISIPADOR = "Cambio de ventilador o limpieza de módulo metálico de disipación";

const checkVentilador = () => bloqueChecklist("checkVentilador", "CHECKLIST VENTILADOR", [
  "Estado general del ventilador (carcasa, aspas, rejilla)",
  "Presencia de polvo, suciedad o contaminación",
  "Fijaciones mecánicas firmes (tornillos, soportes)",
  "Integridad del cableado (sin cortes, sulfatación o recalentamiento)",
  "Estado de conectores (firmes y sin falsos contactos)",
  "Giro libre del ventilador (sin fricción o trabas)",
  "Ruido anormal (rodamientos dañados o desgaste)",
  "Vibraciones excesivas durante operación",
], { obs: "OBSERVACIÓN", fotosDe: ["FOTO DE VENTILADOR", "PLACA", "LIMPIEZA"] });

const BANCO = [
  "sin deformaciones o hinchazón",
  "Sin decoloración por sobrecalentamiento",
  "Estado de Fijación mecánica",
  "Sin sulfatación u oxidación",
  "Etiquetas legibles (datos técnicos visibles)",
];
const checkBanco = (id, de, primero) => bloqueChecklist(id, `CHECKLIST BANCO DE ${de}`, [`${primero} ${BANCO[0]}`, ...BANCO.slice(1)], {
  obs: "OBSERVACIÓN",
  fotosDe: [`FOTO INICIAL DE BANCO DE ${de}`, "FOTO DE INTERVENCIÓN", `FOTO DE ESTADO FINAL DE BANCO DE ${de}`],
});
const medicionBanco = ({ id, titulo, cabecera, etiqueta, desde, hasta, u }) => ({
  id, titulo, partes: [
    {
      tipo: "tabla", anchos: [null, 150, 150, 200],
      heads: [cabecera, u ? `Valor teórico ${u}` : "Valor teórico", "Valor real", "Tolerancia 20% (OK, NOK)"],
      filas: Array.from({ length: hasta - desde + 1 }, (_, i) => [e(`${etiqueta}${desde + i}`, 1), med(u), med(u), med()]),
    },
    texto("OBSERVACIÓN", "SIN OBSERVACIONES"),
  ],
});

const medicionFases = (fase) => ({
  tipo: "tabla", span: 4, anchos: [null, null, null], heads: ["#NÚMERO", "DC-", "DC+"],
  sobre: { texto: `FASE ${fase}`, desde: 1, span: 2 },
  filas: [1, 2, 3].map((i) => [e(`FASE ${fase}-${i}`, 1), med(), med()]),
});

function arrancador(ot) {
  return [
    bloqueGenerales(ot),
    bloqueEquipo(ot),
    ...protocolos(protoPotencia),
    nomenclatura(),
    checkIngreso(),
    evidenciaIngreso(),
    procedimiento([
      "Estado de ventilador interno del equipo.",
      "Estado y medición de capacitores de control y potencia.",
      "Estado de IGBT.",
      "Estado de rectificador.",
    ]),
    fotosProcedimiento(VENTILADOR_O_DISIPADOR),
    bloqueFotos("fotosAdicionales", "FOTOS ADICIONALES", ["ADICIONAL", "ADICIONAL"]),
    {
      id: "medicionScr", titulo: "MEDICIÓN DE SCR", partes: [
        {
          tipo: "tabla", anchos: [null, null, null], heads: ["INGRESO", "GATE-ANODE", "GATE-CATHODE"],
          filas: ["SCR 1", "SCR 2", "SCR 3"].map((l) => [e(l, 1), med("Ω"), med("Ω")]),
        },
        texto("DETALLE", "SIN OBSERVACIONES"),
      ],
    },
    checkVentilador(),
    ...cierre(),
  ];
}

function variadorCompleto(ot) {
  return [
    bloqueGenerales(ot),
    bloqueEquipo(ot),
    ...protocolos(protoPotencia),
    nomenclatura(),
    checkIngreso(),
    evidenciaIngreso(),
    procedimiento([
      "Estado de ventilador interno del equipo.",
      "Estado y medición de capacitores de control y potencia.",
      "Estado de IGBT.",
      "Estado de rectificador.",
    ]),
    fotosProcedimiento(VENTILADOR_O_DISIPADOR),
    bloqueFotos("fotosAdicionales", "FOTOS ADICIONALES", ["ADICIONAL", "ADICIONAL"]),
    {
      id: "medicionDiodosIgbt", titulo: "MEDICIÓN DE DIODOS DE IGBT", partes: [
        {
          tipo: "tabla", anchos: [null, null, null], heads: ["INGRESO", "DC-", "DC+"],
          filas: [
            ...["L1", "L2", "L3"].map((l) => [e(l, 1), med(), med()]),
            [e("SALIDA", 1), e("DC-", 1), e("DC+", 1)],
            ...["U", "V", "W"].map((l) => [e(l, 1), med(), med()]),
          ],
        },
        texto("OBSERVACIONES", "SIN OBSERVACIONES"),
      ],
    },
    checkBanco("checkCapacitores", "CAPACITORES", "Capacitores estado físico"),
    medicionBanco({
      id: "medicionCapacitores", titulo: "MEDICIÓN DE BANCO DE CAPACITORES",
      cabecera: "N° DE CAPACITOR", etiqueta: "Capacitor N°", desde: 1, hasta: 12, u: "uF",
    }),
    {
      id: "checkIgbt", titulo: "CHECKLIST MÓDULO DE IGBT", partes: [
        checklistDoble([
          "Estado de pistas electrónicas (sin deformaciones o dañadas)",
          "Inspección por presencia de polvo, contaminación o residuos.",
          "Verificación de presencia de humedad, corrosión u oxidación.",
          "Inspección de componentes con signos de quemaduras o sobrecalentamiento.",
          "Estado de componentes electrónicos (Capacitores, Chips integrados)",
          "Estado de componentes electrónicos pasivos (resistencias, optoacopladores)",
          "Verificación del estado de diodos, transistores e IGBT.",
        ]),
        texto("OBSERVACIÓN", "SIN OBSERVACIONES"),
        fotos(["ESTADO INICIAL", "INTERVENCIÓN", "ESTADO FINAL"]),
        ...["U", "V", "W"].map(medicionFases),
        ...["U", "V", "W"].map(() => texto("OBSERVACIONES", "SIN OBSERVACIONES", SIN_OBS, 4)),
      ],
    },
    checkVentilador(),
    ...cierre(),
  ];
}

function ups(ot) {
  return [
    bloqueGenerales(ot),
    bloqueEquipo(ot),
    ...protocolos((minutos) => protoBasico(minutos).filter((f) => f.l !== "Backup")),
    nomenclatura(),
    checkIngreso(),
    evidenciaIngreso(),
    procedimiento([
      "Estado de ventilador interno del equipo.",
      "Estado y medición de capacitores.",
      "Estado de baterías.",
      "Estado de conexión de baterías o cableado.",
    ]),
    fotosProcedimiento(VENTILADOR_O_DISIPADOR),
    checkBanco("checkBaterias", "BATERÍAS", "Estado físico"),
    // Tres tablas de 10 en la plantilla: cada una es un bloque para quitar las que sobren.
    ...[1, 11, 21].map((desde) => medicionBanco({
      id: `medicionBaterias${desde}`, titulo: `MEDICIÓN DE BANCO DE BATERÍAS (N°${desde} AL N°${desde + 9})`,
      cabecera: "N° DE BATERÍA", etiqueta: "BATERÍA N°", desde, hasta: desde + 9,
    })),
    ...cierre(),
  ];
}

function panel(ot) {
  return [
    bloqueGenerales(ot),
    bloqueEquipo(ot),
    ...protocolos(protoBasico),
    nomenclatura(),
    checkIngreso([
      "Estado general de carcasa.",
      "Estado de protección superficial (Pintura).",
      "Estado de rejilla de disipación.",
      "Estado de conexiones, cables, terminales de entradas HMI o VGA.",
      "Estado de pernos completos",
    ]),
    evidenciaIngreso(),
    procedimiento([
      "Estado y medición de capacitores de control y potencia.",
      "Estado de LCD",
      "Estado de TOUCH",
      "Estado de MEMBRANA",
    ]),
    fotosProcedimiento("ESTADO DE LCD"),
    bloqueFotos("fotosAdicionales", "FOTOS ADICIONALES", ["ADICIONAL", "ADICIONAL", "ADICIONAL"]),
    ...cierre(),
  ];
}

function pc(ot) {
  return [
    bloqueGenerales(ot),
    bloqueEquipo(ot),
    ...protocolos(protoBasico),
    nomenclatura(),
    checkIngreso(),
    evidenciaIngreso(),
    procedimiento([
      "Estado de ventilador interno del equipo.",
      "Estado y medición de capacitores de control y potencia.",
      "Estado de Procesador",
      "Estado de Memoria RAM",
    ]),
    fotosProcedimiento(VENTILADOR_O_DISIPADOR),
    bloqueFotos("fotosAdicionales", "FOTOS ADICIONALES", ["ADICIONAL", "ADICIONAL", "ADICIONAL"]),
    ...cierre(),
  ];
}

function plc(ot) {
  return [
    bloqueGenerales(ot),
    bloqueEquipo(ot),
    ...protocolos(protoBasico),
    nomenclatura(),
    checkIngreso(),
    evidenciaIngreso(),
    procedimiento([
      "Estado de ventilador interno del equipo.",
      "Estado y medición de capacitores de control y potencia.",
    ]),
    fotosProcedimiento("ADICIONAL"),
    ...cierre(),
  ];
}

function reformado(ot) {
  return [
    bloqueGenerales(ot),
    bloqueEquipo(ot),
    nomenclatura(),
    checkIngreso(),
    evidenciaIngreso(),
    bloqueChecklist("procedimiento", "PROCEDIMIENTO E INTERVENCIÓN", [
      "Nivel de polución previo.",
      "Estado de Transistores IGBT",
      "Estado de Placa IGD.",
      "Estado de Resistencias Ecualizadoras.",
      "Estado de Sensor de Temperatura.",
      "Estado del Banco de Capacitores.",
      "Estado de Cables de control.",
    ]),
    bloqueFotos("fotosProcedimiento", "FOTOS DE PROCEDIMIENTO DE EQUIPO", ["VISTA DEL EQUIPO", "PROCEDIMIENTO", "PROCEDIMIENTO"]),
    {
      id: "fasesUvw", titulo: "FASE U-V-W", partes: [
        {
          tipo: "tabla", anchos: [null, null, null], heads: ["FASE", "DC-", "DC+"],
          filas: ["FASE U1", "FASE U1", "FASE U2", "FASE U2", "FASE U3", "FASE U3"].map((l) => [e(l, 1), med(), med()]),
        },
        texto("OBSERVACIONES", "Sin observaciones"),
      ],
    },
    {
      id: "voltajeCorriente", titulo: "PRUEBA DE VOLTAJE Y CORRIENTE", partes: [
        {
          tipo: "tabla", anchos: [null, null, null], heads: ["FASE", "VOLTAJE", "CORRIENTE"],
          filas: ["LÍNEA 1", "LÍNEA 2", "LÍNEA 3", "FASE 1", "FASE 2", "FASE 3"].map((l) => [e(l, 1), med(), med()]),
        },
        texto("OBSERVACIONES", "Sin observaciones"),
        fotos(["VISTA DEL EQUIPO", "CORRIENTE", "VOLTAJE"], { titulo: "FOTOS DE PRUEBA DE VOLTAJE Y CORRIENTE" }),
      ],
    },
    ...cierre(),
  ];
}

function tarjeta(ot) {
  return [
    bloqueGenerales(ot),
    bloqueEquipo(ot),
    nomenclatura(),
    checkIngreso([
      "Estado de conectores",
      "Estado de cortocircuitos",
      "Estado de Medición de salida de voltaje",
      "Estado y medición de capacitores",
      "Estado de componentes de tarjeta electrónica (Mosfet, Chips integrados)",
      "Estado de componentes pasivos de tarjeta electrónica (resistencias, Diodos, Optoacopladores)",
      "Estado mecánico del equipo (Piezas de soporte, o base de tarjetas)",
    ]),
    bloqueFotos("evidenciaProceso", "EVIDENCIA FOTOGRÁFICA DE PROCESO", ["ESTADO INICIAL", "PROCEDIMIENTO", "ESTADO FINAL"]),
    ...cierre(),
  ];
}

function evaluacion(ot) {
  return [
    bloqueGenerales(ot),
    bloqueEquipo(ot),
    bloqueFotos("evidencia", "EVIDENCIA FOTOGRÁFICA", ["FOTO DE PARTE DAÑADA", "ADICIONAL", "ADICIONAL"]),
    { id: "actividades", titulo: "ACTIVIDADES A REALIZAR", partes: [texto("ACTIVIDADES A REALIZAR", "", [])] },
    bloquePiezas(),
    { id: "conclusionTecnica", titulo: "CONCLUSIÓN TÉCNICA", partes: [texto("CONCLUSIÓN TÉCNICA", "", [])] },
  ];
}

function soportePlanta(ot) {
  const equipo = bloqueEquipo(ot);
  return [
    bloqueGenerales(ot),
    {
      ...equipo, titulo: "DATOS DE LOS EQUIPOS A REVISAR", partes: [
        { tipo: "pares", filas: [par("TABLERO")] },
        { ...equipo.partes[0], titulo: "EQUIPOS" },
      ],
    },
    nomenclatura(),
    bloqueChecklist("checkSoporte", "CHECKLIST DE SOPORTE", [
      ...INGRESO_TALLER,
      "Estado de Etapa rectificadora y bus DC",
      "Estado de comunicación a otros dispositivos",
      "Estado prueba en vacío",
      "Estado prueba con carga",
      "",
    ]),
    bloqueFotos("evidenciaVisual", "EVIDENCIA VISUAL", ["VISTA FRONTAL", "PLACA", "ADICIONAL"]),
    bloqueFotos("fotosSoporte", "FOTOS DE SOPORTE", ["ADICIONAL", "ADICIONAL", "ADICIONAL"]),
    ...cierre(),
  ];
}

const CATALOGOS = {
  servomotor_completo: servomotorCompleto,
  arrancador_bloques: arrancador,
  variador_completo: variadorCompleto,
  ups_bloques: ups,
  panel_bloques: panel,
  pc_bloques: pc,
  plc_bloques: plc,
  reformado,
  tarjeta_bloques: tarjeta,
  evaluacion,
  soporte_planta: soportePlanta,
};

export const bloquesIniciales = (tipo, ordenTrabajo) =>
  (CATALOGOS[tipo]?.(ordenTrabajo) || []).map((b) => ({ ...b, oculto: false }));

// "Informe técnico" dejó de ser fijo y su tabla admite filas extra: los informes
// guardados antes de esos cambios traen el bloque copiado tal como era entonces.
export const bloquesGuardados = (bloques) =>
  bloques.map((b) => (b.id !== "generales" ? b : {
    ...b,
    fijo: false,
    partes: b.partes.map((p) => (p.tipo === "pares" ? { ...p, libre: true } : p)),
  }));


// Copia de unos bloques sin ningún resultado, foto ni dato del equipo o cliente de donde salieron: solo su
// estructura, con las etiquetas y filas que se le agregaron. Lo único que trae son los datos de la OT nueva.
export function bloquesEnBlanco(bloques, tipo, ordenTrabajo) {
  // De la OT es todo valor que cambia entre un informe con ella y uno sin ella; lo demás viene puesto de antemano.
  const deLaOT = new Map();
  const sinOT = bloquesIniciales(tipo, {});
  bloquesIniciales(tipo, ordenTrabajo).forEach((b, i) => b.partes.forEach((p, j) => p.filas?.forEach((f, k) => {
    if (p.tipo === "pares" && (f.v !== sinOT[i].partes[j].filas[k].v || (b.id === "generales" && f.l === "FECHA"))) deLaOT.set(`${b.id}/${f.l}`, f.v);
  })));
  const vaciar = {
    pares: (p, b) => ({ filas: p.filas.map((f) => ({ ...f, v: deLaOT.get(`${b.id}/${f.l}`) || "" })) }),
    tabla: (p) => ({ filas: p.filas.map((fila) => fila.map((c) => (["v", "s"].includes(c.t) ? { ...c, v: "" } : c))) }),
    fotos: (p) => ({ slots: p.slots.map((s) => ({ ...s, img: "" })) }),
    texto: () => ({ v: "" }),
  };
  return bloquesGuardados(bloques).map((b) => ({ ...b, partes: b.partes.map((p) => ({ ...p, ...vaciar[p.tipo]?.(p, b) })) }));
}

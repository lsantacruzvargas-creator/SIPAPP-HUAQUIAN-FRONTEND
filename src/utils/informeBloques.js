import { formatearFecha } from "./fecha";

// Informes "por bloques": el informe guarda en `InformeTecnico.bloques` una
// copia completa de cada bloque (estructura + etiquetas + valores), no solo
// los valores. Así el técnico puede editar las etiquetas predefinidas y
// quitar/restaurar bloques sin que un cambio posterior de este catálogo
// altere informes ya guardados. Este archivo solo arma el estado INICIAL.
//
// Bloque: { id, titulo, oculto, fijo?, partes[] } (fijo = no se puede quitar) — cada parte ocupa `span` de 12
// columnas (12 por defecto). Tipos de parte:
//   pares  — filas etiqueta | valor            { filas: [{ l, v, u?, ops? }] }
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

const protocolo = (id, variante) => ({
  id, titulo: `PROTOCOLO DE PRUEBA ${variante}`, partes: [
    {
      tipo: "pares", span: 7, filas: [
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
      // Pedido del usuario: todo campo sin unidad ofrece OK / NOK / NO APLICA (y sigue siendo editable).
      ].map((f) => (f.u ? f : { ...f, ops: OKNOK })),
    },
    fotos([`PRUEBA DE EQUIPO ${variante}`], { span: 5 }),
    {
      tipo: "tabla", anchos: [null, null, null], heads: ["BOBINA", "RESISTENCIA", "INDUCTANCIA"],
      filas: ["LU=", "LV=", "LW="].map((l) => [e(l, 1), val("", { u: "Ω" }), val("", { u: "mH" })]),
    },
    texto(`OBSERVACIÓN ${variante}`, "Sin observaciones"),
  ],
});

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
    {
      id: "generales", titulo: "INFORME TÉCNICO", fijo: true, partes: [{
        tipo: "pares", filas: [
          par("EMPRESA / CLIENTE", ot.empresa?.razonSocial || ""),
          par("CONTACTO", [ot.contactoNombre, ot.contactoTelefono].filter(Boolean).join(" — ")),
          par("ORDEN DE COMPRA"),
          par("COT"),
          par("DESCRIPCIÓN", ot.titulo || ""),
          par("CANTIDAD", ot.cantidad ?? ""),
          par("FECHA", formatearFecha(new Date())),
        ],
      }],
    },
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
    protocolo("protoInicial", "INICIAL"),
    protocolo("protoFinal", "FINAL"),
    {
      id: "nomenclatura", titulo: "SIGNIFICADO NOMENCLATURA", partes: [{
        tipo: "tabla", anchos: [110, null, 110, null, 110, null], heads: [],
        filas: [[
          e("NOK", 1), e("NO CONFORME DEFECTUOSO"),
          e("OK", 1), e("CONFORME OPERATIVO"),
          e("NO APLICA", 1), e("NO TIENE"),
        ]],
      }],
    },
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
    {
      id: "piezas", titulo: "PIEZAS A REEMPLAZAR", partes: [{
        tipo: "tabla", clave: "piezas", libre: true, anchos: [110, null], heads: ["CANTIDAD", "DESCRIPCIÓN"],
        filas: Array.from({ length: 5 }, () => [val(), val()]),
      }],
    },
    { id: "observaciones", titulo: "OBSERVACIONES", partes: [texto("OBSERVACIONES")] },
    { id: "conclusiones", titulo: "CONCLUSIONES", partes: [texto("CONCLUSIONES", "", [])] },
    { id: "recomendaciones", titulo: "RECOMENDACIONES", partes: [texto("RECOMENDACIONES", "", [])] },
  ].map((b) => ({ ...b, oculto: false }));
}

const CATALOGOS = { servomotor_completo: servomotorCompleto };

export const bloquesIniciales = (tipo, ordenTrabajo) => CATALOGOS[tipo]?.(ordenTrabajo) || [];

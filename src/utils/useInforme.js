import { useEffect, useState } from "react";
import { fetchAuth, getUsuario } from "./fetchAuth";
import { aInputFecha, fechaHoyLima, formatearFecha } from "./fecha";
import { bloquesGuardados, bloquesIniciales } from "./informeBloques";
import { tipoInformePorValor } from "./informesTecnicos";

// Tipos cuya plantilla ya no trae bloque de encabezado propio (ver
// MAPEOS.<tipo> en informeTecnicoExcel.js) — la celda de descripción se
// autocompleta con el TÍTULO de la OT/sub-OT en vez de su descripción
// general (pedido explícito del usuario, tipo por tipo, 2026-09-03).
const TIPOS_SIN_ENCABEZADO = ["adicional", "arrancador", "plc", "diagnostico_servomotor", "panel", "pc", "ups", "diagnostico_equipo", "servomotor", "suministro", "tarjetas", "variador_reparacion", "equipo_general", "mantenimiento_variador"];
// Tipos cuyo "Datos del equipo" (Equipo/Marca, Modelo, Código, Tag,
// Potencia, S/N) comparte los mismos nombres de campo que la OT/sub-OT y se
// autocompleta desde ahí.
const TIPOS_DATOS_EQUIPO_DESDE_OT = ["arrancador", "plc", "diagnostico_servomotor", "panel", "pc", "ups", "diagnostico_equipo", "tarjetas", "variador_reparacion"];

// Lo que se escribe en un informe técnico; sus campos los dibuja CamposInforme.jsx.
// `informe`: uno ya guardado. `bloquesDePartida`: reemplaza a los de la plantilla en uno nuevo por bloques.
export function useInforme({ ordenTrabajo, tipo, informe, bloquesDePartida }) {
  const def = tipoInformePorValor(tipo);
  // Cabecera "Datos generales" (CAMPOS_HEADER_SERVICIO/CAMPOS_HEADER_SOPORTE
  // en informesTecnicos.js) se repite igual en las 13 plantillas — se
  // autocompleta desde la OT para no volver a escribirla en cada informe.
  // Sigue siendo editable por si el informe puntual necesita un valor
  // distinto (ej. otro contacto para ese servicio específico).
  const hoy = formatearFecha(new Date());
  // Ver TIPOS_SIN_ENCABEZADO/TIPOS_DATOS_EQUIPO_DESDE_OT arriba: sus
  // plantillas ya no traen bloque de encabezado propio (ver MAPEOS.<tipo> en
  // informeTecnicoExcel.js), así que la celda de descripción se autocompleta
  // con el TÍTULO de la OT/sub-OT en vez de su descripción general. En
  // Adicional también se autocompletan Equipo/Marca, Modelo y Potencia de
  // "Datos del componente / equipo" desde los mismos campos de la OT/sub-OT
  // (mismo nombre de clave en ambos lados) — "Componente" y "Cantidad"
  // quedan vacíos porque no tienen equivalente en la OT.
  const esAdicional = tipo === "adicional";
  const porBloques = def?.formato === "bloques";
  const [bloques, setBloques] = useState(() =>
    !porBloques ? [] : informe?.bloques?.length ? bloquesGuardados(informe.bloques) : bloquesDePartida || bloquesIniciales(tipo, ordenTrabajo)
  );
  const [campos, setCampos] = useState(() => informe?.campos ?? {
    empresa: ordenTrabajo.empresa?.razonSocial || "",
    contacto: [ordenTrabajo.contactoNombre, ordenTrabajo.contactoTelefono].filter(Boolean).join(" — "),
    lineaArea: ordenTrabajo.micLinea || "",
    descripcion: (TIPOS_SIN_ENCABEZADO.includes(tipo) ? ordenTrabajo.titulo : ordenTrabajo.descripcion) || "",
    categoria: ordenTrabajo.categorizacionTaller || "",
    fecha: hoy,
    fechaInicio: hoy,
    fechaTermino: hoy,
    ...(esAdicional && {
      equipoMarca: ordenTrabajo.equipoMarca || "",
      equipoModelo: ordenTrabajo.equipoModelo || "",
      equipoPotencia: ordenTrabajo.equipoPotencia || "",
    }),
    ...(TIPOS_DATOS_EQUIPO_DESDE_OT.includes(tipo) && {
      equipoMarca: ordenTrabajo.equipoMarca || "",
      modelo: ordenTrabajo.equipoModelo || "",
      codigo: ordenTrabajo.equipoCodigo || "",
      tag: ordenTrabajo.equipoTag || "",
      potencia: ordenTrabajo.equipoPotencia || "",
      serie: ordenTrabajo.equipoSerie || "",
    }),
    // Servomotor tiene su propio set de "Datos del equipo" (sin "Código",
    // con Voltaje/RPM que no existen en la OT) — no comparte el objeto
    // genérico de arriba.
    ...(tipo === "servomotor" && {
      equipoMarca: ordenTrabajo.equipoMarca || "",
      modelo: ordenTrabajo.equipoModelo || "",
      tag: ordenTrabajo.equipoTag || "",
      potencia: ordenTrabajo.equipoPotencia || "",
      serie: ordenTrabajo.equipoSerie || "",
    }),
    // Suministro: "Datos del componente" es un set reducido (sin Tag/Código/
    // S-N) — "Cantidad" queda vacía, no tiene equivalente en la OT.
    ...(tipo === "suministro" && {
      equipoMarca: ordenTrabajo.equipoMarca || "",
      modelo: ordenTrabajo.equipoModelo || "",
      potenciaComponente: ordenTrabajo.equipoPotencia || "",
    }),
  });
  const [hechoPor, setHechoPor] = useState(informe?.hechoPor ?? getUsuario()?.nombre ?? "");
  const [vB, setVB] = useState(informe?.vB ?? "");
  const [fecha, setFecha] = useState(
    informe?.fecha ? aInputFecha(informe.fecha) : fechaHoyLima()
  );
  // Ítems "atendidos" (ver Requerimiento.js, enum de estado) de los
  // requerimientos de material de esta OT/sub-OT — usados por el botón
  // "Traer de requerimientos" de la sección "Piezas a reemplazar" (ver
  // SeccionFilas). Mismo formato de descripción que la tabla de
  // Requerimientos en DetalleOrdenTrabajo.jsx/DetalleSubOT.jsx.
  const [itemsAtendidos, setItemsAtendidos] = useState([]);
  useEffect(() => {
    fetchAuth(`/requerimientos?ordenTrabajo=${ordenTrabajo._id}`)
      .then((r) => r.ok && r.json())
      .then((reqs) => {
        const items = (reqs || [])
          .flatMap((r) => r.items || [])
          .filter((it) => it.estado === "atendido")
          .map((it) => ({
            cantidad: it.cantidad,
            descripcion: it.esSolicitudCompra ? `${it.categoriaNombre} (compra)` : (it.material?.nombre || ""),
          }));
        setItemsAtendidos(items);
      });
  }, [ordenTrabajo._id]);

  // `valor` puede ser una función del valor actual, para lo que termina después (subir fotos).
  const setCampo = (clave, valor) => setCampos((prev) => ({ ...prev, [clave]: typeof valor === "function" ? valor(prev[clave]) : valor }));
  return {
    def, porBloques, bloques, setBloques, campos, setCampo, hechoPor, setHechoPor, vB, setVB, fecha, setFecha, itemsAtendidos,
    contenido: { campos, hechoPor, vB, fecha: fecha || null, ...(porBloques && { bloques }) },
  };
}

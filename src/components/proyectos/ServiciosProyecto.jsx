import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ConfirmacionAccion from "../ConfirmacionAccion";
import ErrorCarga from "../ErrorCarga";
import ModalNuevaCotizacion from "../ModalNuevaCotizacion";
import ModalNuevaOT from "../ModalNuevaOT";
import { badgeGeneral, badgePago, Chip, money } from "../detalleShared";
import { avisar } from "../../utils/avisar";
import { formatearFecha } from "../../utils/fecha";
import { getUsuario } from "../../utils/fetchAuth";
import { tipoInformePorValor } from "../../utils/informesTecnicos";
import { api } from "../../utils/mantenimiento";
import { cuantos, DOCUMENTOS } from "../../utils/proyectos";
import ModalEnlazar from "./ModalEnlazar";

const BADGE = {
  Enviada: "bg-green-50 text-green-700", Aprobada: "bg-blue-50 text-blue-700", Aprobado: "bg-green-50 text-green-700",
};
// Quién abre cada lista (App.jsx). A los demás se les muestra el número sin enlace.
const ABREN = {
  cotizacion: ["admin", "asistente", "jefatura", "planner", "coordinadora"],
  oc: ["admin", "asistente", "facturacion", "jefatura", "coordinadora"],
};

function Fila({ d, enlace, badge, detalle, hija, onSoltar }) {
  const numero = d.numero || "Sin número";
  return (
    <li className={`py-3 flex items-start gap-3 ${hija ? "pl-6" : ""}`}>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-gray-800 break-words">
          {enlace ? <Link to={enlace} className="font-medium text-blue-600 hover:underline">{numero}</Link> : <span className="font-medium">{numero}</span>} {d.titulo}
        </p>
        <p className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          {d.anulado ? <Chip className="bg-red-50 text-red-600">Anulada</Chip> : d.estado && <Chip className={badge || BADGE[d.estado] || "bg-gray-100 text-gray-600"}>{d.estado}</Chip>}
          {[formatearFecha(d.fecha), ...detalle].filter(Boolean).map((t) => <span key={t}>{t}</span>)}
        </p>
      </div>
      {d.monto != null && <p className="text-sm text-gray-800 tabular-nums whitespace-nowrap">{money(d.monto, d.moneda)}</p>}
      {d.soltable && <button type="button" onClick={() => onSoltar(d)} aria-label={`Soltar ${numero}`} className="text-sm text-red-600 hover:underline shrink-0">Soltar</button>}
    </li>
  );
}

function Grupo({ titulo, lista, vacio, acciones, children }) {
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-800">{titulo}{lista.length > 0 && ` ${lista.length}`}</h3>
        {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
      </div>
      {lista.length ? <ul className="divide-y divide-gray-100">{children}</ul> : <p className="text-sm text-gray-500 mt-1">{vacio}</p>}
    </section>
  );
}

// Cotizaciones y OT del proyecto, y lo que sale de ellas. Las OC, facturas e informes no se enlazan: aparecen solos.
export default function ServiciosProyecto({ proyecto, cambiar, recargar }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState(""); // enlazar-cotizacion | enlazar-ot | nueva-cotizacion | nueva-ot
  const [porSoltar, setPorSoltar] = useState(null); // { tipo, ...documento }
  const [soltando, setSoltando] = useState(false);
  const [errorSoltar, setErrorSoltar] = useState("");
  const { _id: id, puede } = proyecto;
  const rol = getUsuario()?.rol;
  const creaCotizacion = puede.enlazarCotizacion && rol !== "proyectos"; // ese rol no maneja cotizaciones

  const cargar = useCallback(() => api(`/proyectos/${id}/servicios`).then((d) => { setDatos(d); setError(""); }).catch((e) => setError(e.message)), [id]);
  useEffect(() => { cargar(); }, [cargar]);

  const creado = () => { setAbierto(""); cargar(); recargar(); };
  const otsDe = (cot) => datos.ots.filter((o) => o.cotizacion === cot.numero && !o.ordenPadre).length;
  const soltar = async () => {
    setSoltando(true);
    setErrorSoltar("");
    try {
      await cambiar(`/documentos/${porSoltar.tipo}/${porSoltar._id}`, "DELETE", undefined, { avisa: false });
      avisar(`La ${DOCUMENTOS[porSoltar.tipo].uno} ${porSoltar.numero} ya no está en el proyecto.`);
      setPorSoltar(null);
    } catch (e) {
      setErrorSoltar(e.message);
    }
    cargar();
    setSoltando(false);
  };
  const pedirSoltar = (tipo) => (d) => { setErrorSoltar(""); setPorSoltar({ tipo, ots: tipo === "cotizacion" ? otsDe(d) : 0, ...d }); };

  if (!datos) return error ? <ErrorCarga mensaje={error} onReintentar={cargar} className="" /> : <p className="text-sm text-gray-500">Cargando…</p>;

  const acciones = (tipo, enlaza, crea) => (enlaza || crea) && (
    <>
      {enlaza && <button type="button" onClick={() => setAbierto(`enlazar-${tipo}`)} className="btn-secondary">Enlazar existente</button>}
      {crea && <button type="button" onClick={() => setAbierto(`nueva-${tipo}`)} className="btn-secondary">{tipo === "ot" ? "Nueva OT" : "Nueva cotización"}</button>}
    </>
  );
  // Cada sub-OT debajo de su OT.
  const ots = datos.ots.filter((o) => !o.ordenPadre).flatMap((o) => [o, ...datos.ots.filter((h) => h.ordenPadre === o._id)]);
  const inicial = { proyecto: id, codigo: proyecto.codigo, empresa: proyecto.empresa, planta: proyecto.plantaNombre, titulo: proyecto.titulo, equipos: proyecto.activos.filter((a) => a.activo !== false) };

  return (
    <div className="space-y-6">
      {error && <ErrorCarga mensaje={`La lista puede no estar al día. ${error}`} onReintentar={cargar} className="" />}
      {datos.cotizaciones && (
        <Grupo titulo="Cotizaciones" lista={datos.cotizaciones} acciones={acciones("cotizacion", puede.enlazarCotizacion, creaCotizacion)}
          vacio="Todavía no hay ninguna. Al enlazar una, entran también sus OT, órdenes de compra y facturas.">
          {datos.cotizaciones.map((c) => (
            <Fila key={c._id} d={c} enlace={ABREN.cotizacion.includes(rol) && `/cotizaciones?cot=${c._id}`} detalle={[]} onSoltar={pedirSoltar("cotizacion")} />
          ))}
        </Grupo>
      )}
      <Grupo titulo="Órdenes de trabajo" lista={ots} acciones={acciones("ot", puede.enlazarOT, puede.enlazarOT)}
        vacio={datos.cotizaciones ? "Todavía no hay ninguna. Las que se generen desde una cotización del proyecto entran solas." : "Todavía no hay ninguna."}>
        {ots.map((o) => (
          <Fila key={o._id} d={o} hija={!!o.ordenPadre} enlace={!["facturacion"].includes(rol) && `/ordenes-trabajo?ot=${o._id}`} badge={badgeGeneral(o.estado)}
            detalle={[o.tecnicos.join(", "), o.cotizacion && `De la cotización ${o.cotizacion}`]} onSoltar={pedirSoltar("ot")} />
        ))}
      </Grupo>
      {datos.ordenesCompra && (
        <Grupo titulo="Órdenes de compra" lista={datos.ordenesCompra} vacio="Aparecen solas al registrar la OC en una cotización del proyecto.">
          {datos.ordenesCompra.map((o) => (
            <Fila key={o._id} d={o} enlace={ABREN.oc.includes(rol) && `/ordenes-compra?oc=${o._id}`}
              detalle={[o.compartida && (o.monto != null ? "Compartida con otros trabajos: el monto es solo la parte de este proyecto" : "Compartida con otros trabajos")]} />
          ))}
        </Grupo>
      )}
      {datos.facturas?.length > 0 && (
        <Grupo titulo="Facturas" lista={datos.facturas}>
          {datos.facturas.map((f) => (
            <Fila key={f._id} d={f} badge={badgePago(f.estado)}
              detalle={[f.compartida && (f.monto != null ? "Compartida: el monto es solo la parte de este proyecto" : "Compartida con otros trabajos")]} />
          ))}
        </Grupo>
      )}
      <Grupo titulo="Informes técnicos" lista={datos.informes} vacio="Aparecen solos al crearlos en una OT del proyecto.">
        {datos.informes.map((i) => (
          <Fila key={i._id} d={{ ...i, titulo: tipoInformePorValor(i.tipo)?.label || i.tipo }} enlace={!["facturacion"].includes(rol) && `/ordenes-trabajo?ot=${i.ot}`} detalle={[`De la OT ${i.numeroOT}`]} />
        ))}
      </Grupo>
      {datos.cotizaciones?.some((c) => c.monto != null) && <p className="text-xs text-gray-500">Montos sin IGV.</p>}

      {abierto.startsWith("enlazar-") && <ModalEnlazar tipo={abierto.slice(8)} proyecto={proyecto} cambiar={cambiar} onClose={() => setAbierto("")} onListo={cargar} />}
      {abierto === "nueva-ot" && <ModalNuevaOT inicial={inicial} onClose={() => setAbierto("")} onCreada={creado} />}
      {abierto === "nueva-cotizacion" && <ModalNuevaCotizacion inicial={inicial} onClose={() => setAbierto("")} onCreada={creado} />}
      {porSoltar && (
        <ConfirmacionAccion textoConfirmar="Soltar" procesando={soltando} error={errorSoltar} onCancelar={() => setPorSoltar(null)} onConfirmar={soltar}
          mensaje={`La ${DOCUMENTOS[porSoltar.tipo].uno} ${porSoltar.numero} saldrá del proyecto${porSoltar.ots ? `, y con ella ${cuantos(porSoltar.ots, "OT", "OT")}` : ""}. No se borra ni se anula: se puede volver a enlazar${proyecto.estado === "activo" ? "" : " cuando el proyecto esté activo"}.`} />
      )}
    </div>
  );
}

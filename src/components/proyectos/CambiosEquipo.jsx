import { useState } from "react";
import { Link } from "react-router-dom";
import ConfirmacionAccion from "../ConfirmacionAccion";
import { avisar } from "../../utils/avisar";
import { fechaYMD } from "../../utils/mantenimiento";
import { tituloCambio } from "../../utils/proyectos";
import ModalCambio from "./ModalCambio";
import ModalPuesta from "./ModalPuesta";

const ESTADO = { previsto: ["Previsto", "bg-gray-100 text-gray-700"], en_proceso: ["A medias", "bg-red-50 text-red-700"], registrado: ["Registrado", "bg-green-50 text-green-700"] };

function Cambio({ cambio, proyecto, cambiar, abrir }) {
  const [reintentando, setReintentando] = useState(false);
  const { accion, nuevo, estado } = cambio;
  const puede = proyecto.puede.cambiarEquipos;
  const reintentar = async () => {
    setReintentando(true);
    try {
      await cambiar(`/cambios/${cambio._id}/reintentar`, "POST", undefined, { avisa: false });
      avisar("Puesta en marcha registrada.");
    } catch (e) {
      avisar(e.message, { error: true });
    }
    setReintentando(false);
  };
  const enlace = (a) => <Link to={`/activos?empresa=${proyecto.empresa._id}&nodo=${a._id}`} className="text-blue-600 hover:underline">{a.nombre} ({a.codigo})</Link>;
  return (
    <li className="rounded-lg border border-gray-200 p-4 space-y-2">
      <p className="text-sm font-medium text-gray-800 break-words">{tituloCambio(cambio)} <span className={`ml-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${ESTADO[estado][1]}`}>{ESTADO[estado][0]}</span></p>
      {estado === "previsto" && nuevo && (
        <p className="text-sm text-gray-600 break-words">
          {[accion === "instalar" && `En ${nuevo.padre?.nombre || proyecto.plantaNombre}`, nuevo.marca, nuevo.modelo, nuevo.potencia, nuevo.serie && `serie ${nuevo.serie}`, nuevo.codigo && `código ${nuevo.codigo}`].filter(Boolean).join(", ") || "Faltan los datos del equipo nuevo."}
        </p>
      )}
      {estado === "registrado" && <p className="text-sm text-gray-600">{accion === "retirar" ? "Retirado" : "Puesto en marcha"} el {fechaYMD(cambio.fecha)}, lo registró {cambio.usuario}.{cambio.activoNuevo && <> Ver {enlace(cambio.activoNuevo)}</>}</p>}
      {estado === "en_proceso" && <p role="alert" className="text-sm text-red-600">La puesta en marcha quedó a medias. Reintentar completa solo lo que falta.</p>}
      {puede && estado === "en_proceso" && <button type="button" onClick={reintentar} disabled={reintentando} className="btn-primary">{reintentando ? "Completando…" : "Reintentar"}</button>}
      {puede && estado === "previsto" && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={() => abrir({ que: "puesta", cambio })} className="btn-secondary">{accion === "retirar" ? "Registrar retiro" : "Registrar puesta en marcha"}</button>
          {accion !== "retirar" && <button type="button" onClick={() => abrir({ que: "editar", cambio })} className="text-sm text-blue-600 hover:underline py-1">Editar datos</button>}
          <button type="button" onClick={() => abrir({ que: "quitar", cambio })} className="text-sm text-blue-600 hover:underline py-1">Quitar</button>
        </div>
      )}
    </li>
  );
}

// Equipos que entran o salen del árbol con este proyecto: se prevén en cualquier etapa y se registran al ponerlos en marcha.
export default function CambiosEquipo({ proyecto, cambiar }) {
  const [abierto, setAbierto] = useState(null); // { que: nuevo | editar | puesta | quitar, accion?, cambio? }
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const cerrar = () => setAbierto(null);
  const { cambios, puede, sinPlan } = proyecto;
  const quitar = async () => {
    setProcesando(true);
    setError("");
    try {
      await cambiar(`/cambios/${abierto.cambio._id}`, "DELETE");
      avisar("Cambio quitado del plan.");
      cerrar();
    } catch (e) {
      setError(e.message);
    }
    setProcesando(false);
  };
  const comun = { proyecto, cambiar, onClose: cerrar };
  if (!cambios.length && !puede.cambiarEquipos) return null;
  return (
    <section aria-label="Equipos que cambian" className="space-y-3 border-t border-gray-200 pt-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-800">Equipos que cambian</h2>
        <p className="text-sm text-gray-500">Anota aquí lo que se instala, se reemplaza o se retira. El árbol de activos cambia recién cuando registras la puesta en marcha.</p>
      </div>
      {!cambios.length && <p className="text-sm text-gray-600">Ninguno por ahora. Si el proyecto solo ajusta un equipo que se queda, no hace falta.</p>}
      <ul className="space-y-3">{cambios.map((c) => <Cambio key={c._id} cambio={c} proyecto={proyecto} cambiar={cambiar} abrir={(x) => { setError(""); setAbierto(x); }} />)}</ul>
      {sinPlan.length > 0 && <p className="rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 text-sm">Sin plan preventivo: {sinPlan.join(", ")}. Si se le hará mantenimiento, agrégalo a un plan en Mantenimiento.</p>}
      {puede.cambiarEquipos && (
        <div className="flex flex-wrap gap-3">
          {[["reemplazar", "Reemplazar un equipo"], ["instalar", "Instalar uno nuevo"], ["retirar", "Retirar un equipo"]].map(([accion, texto]) => (
            <button key={accion} type="button" onClick={() => setAbierto({ que: "nuevo", accion })} className="btn-secondary">{texto}</button>
          ))}
        </div>
      )}
      {["nuevo", "editar"].includes(abierto?.que) && <ModalCambio accion={abierto.accion || abierto.cambio.accion} cambio={abierto.cambio} {...comun} />}
      {abierto?.que === "puesta" && <ModalPuesta cambio={abierto.cambio} {...comun} />}
      {abierto?.que === "quitar" && (
        <ConfirmacionAccion mensaje={`¿Quitar "${tituloCambio(abierto.cambio)}" del plan? El árbol de activos no cambia.`} textoConfirmar="Quitar" procesando={procesando} error={error} onCancelar={cerrar} onConfirmar={quitar} />
      )}
    </section>
  );
}

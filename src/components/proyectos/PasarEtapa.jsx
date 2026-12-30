import { useState } from "react";
import ConfirmacionAccion from "../ConfirmacionAccion";
import { avisar } from "../../utils/avisar";
import { cuantos, ETAPAS, etapaDe, numeroEtapa } from "../../utils/proyectos";
import ModalMotivo from "./ModalMotivo";

// Dónde se resuelve cada condición; "comercial" es lo que ve un técnico, que no puede hacer nada con ella.
const TAB_DE = { equipos: "equipos", conformidad: "archivos", cotizacion: "servicios", oc: "servicios", ots: "servicios", acta: "pruebas", cambios: "equipos" };
const irATarea = (id) => {
  const casilla = document.getElementById(`tarea-${id}`);
  casilla?.scrollIntoView({ behavior: "smooth", block: "center" });
  casilla?.focus({ preventScroll: true });
};

export default function PasarEtapa({ proyecto, cambiar, onVer, onTab }) {
  const [abierto, setAbierto] = useState(""); // pasar | volver
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const { puede, pendientes, etapaActual: desde } = proyecto;
  const n = numeroEtapa(desde);
  const siguiente = ETAPAS[n + 1];
  const anterior = ETAPAS[n - 1];
  const verbo = siguiente ? `Pasar a ${siguiente.nombre}` : "Terminar el proyecto";
  const etapaActualSinPlan = !siguiente && proyecto.sinPlan.length > 0; // al terminar se avisa, no se impide
  const tareaDe = (id) => proyecto.etapas[n].tareas.find((t) => t._id === id);
  const opcionales = proyecto.etapas[n].tareas.filter((t) => t.estado === "pendiente" && !t.obligatoria).length;

  const mover = async (ruta, body, aviso) => {
    await cambiar(ruta, "POST", { desde, ...body });
    avisar(aviso);
    onVer(""); // la etapa que se mira pasa a ser la nueva actual
  };
  const pasar = (motivo) => mover("/pasar", { motivo }, siguiente ? `El proyecto pasó a ${siguiente.nombre}.` : "Proyecto terminado.");
  const confirmar = async () => {
    setProcesando(true);
    setError("");
    try {
      await pasar();
    } catch (e) {
      setError(e.message);
      setProcesando(false);
    }
  };

  return (
    <div className="border-t border-gray-200 pt-5 space-y-3">
      {pendientes.length > 0 ? (
        <>
          <p className="text-sm font-semibold text-gray-800">{siguiente ? `Para pasar a ${siguiente.nombre}` : "Para terminar el proyecto"} falta:</p>
          <ul className="list-disc pl-5 text-sm space-y-1 text-gray-500">
            {pendientes.map((p) => (
              <li key={p.tarea || p.clave}>
                {p.tarea || TAB_DE[p.clave]
                  ? <button type="button" onClick={() => (!p.tarea ? onTab(TAB_DE[p.clave]) : tareaDe(p.tarea)?.prueba ? onTab("pruebas") : irATarea(p.tarea))} className="text-blue-600 hover:underline text-left">{p.texto}</button>
                  : p.texto}
              </li>
            ))}
          </ul>
        </>
      ) : <p className="text-sm font-semibold text-gray-800">No falta nada obligatorio en esta etapa.</p>}

      <div className="flex flex-wrap items-center gap-3">
        {puede.pasar && (
          <button type="button" disabled={pendientes.length > 0 && !puede.pasarConPendientes} onClick={() => { setError(""); setAbierto("pasar"); }}
            className={pendientes.length ? "btn-secondary disabled:opacity-50 disabled:cursor-not-allowed" : "btn-primary"}>
            {verbo}{pendientes.length > 0 && puede.pasarConPendientes && " con pendientes"}
          </button>
        )}
        {puede.volver && anterior && <button type="button" onClick={() => setAbierto("volver")} className="text-sm text-blue-600 hover:underline">Volver a {anterior.nombre}</button>}
        {puede.pasar && pendientes.length > 0 && !puede.pasarConPendientes && <p className="text-sm text-gray-600">Si hay que avanzar igual, Jefatura puede autorizarlo.</p>}
        {!puede.pasar && <p className="text-sm text-gray-600">El paso de etapa lo hace {proyecto.responsable?.nombre || "el responsable del proyecto"} o Jefatura.</p>}
      </div>

      {abierto === "pasar" && pendientes.length > 0 && (
        <ModalMotivo titulo={`${verbo} con pendientes`} detalle="Quedará registrado en la bitácora con tu nombre." label="Por qué se pasa igual" textoGuardar={siguiente ? "Pasar de etapa" : "Terminar"}
          onClose={() => setAbierto("")} onGuardar={pasar}>
          <div className="text-sm text-gray-700"><p>Queda sin hacer:</p><ul className="list-disc pl-5">{pendientes.map((p) => <li key={p.tarea || p.clave}>{p.texto}</li>)}</ul></div>
        </ModalMotivo>
      )}
      {abierto === "pasar" && !pendientes.length && (
        <ConfirmacionAccion textoConfirmar={siguiente ? "Pasar de etapa" : "Terminar"} procesando={procesando} error={error} onCancelar={() => setAbierto("")} onConfirmar={confirmar}
          mensaje={[
            siguiente ? `El proyecto pasará de ${etapaDe(desde).nombre} a ${siguiente.nombre}.` : "El proyecto quedará terminado y ya no se podrá modificar.",
            etapaActualSinPlan ? `Sin plan preventivo: ${proyecto.sinPlan.join(", ")}.` : "",
            opcionales ? `${opcionales === 1 ? "Queda" : "Quedan"} ${cuantos(opcionales, "tarea opcional", "tareas opcionales")} sin marcar.` : "",
          ].filter(Boolean).join(" ")} />
      )}
      {abierto === "volver" && (
        <ModalMotivo titulo={`Volver a ${anterior.nombre}`} detalle="No se borra nada: tareas y archivos quedan como están." textoGuardar="Volver de etapa" onClose={() => setAbierto("")}
          onGuardar={(motivo) => mover("/volver", { motivo }, `El proyecto volvió a ${anterior.nombre}.`)} />
      )}
    </div>
  );
}

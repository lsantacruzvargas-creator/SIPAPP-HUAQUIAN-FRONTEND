import { useState } from "react";
import ConfirmacionAccion from "../ConfirmacionAccion";
import { avisar } from "../../utils/avisar";
import { formatearFecha } from "../../utils/fecha";
import { fechaYMD } from "../../utils/mantenimiento";
import { cuantos, PRUEBAS, pruebasDe, RESULTADO_PRUEBA } from "../../utils/proyectos";
import { AbrirArchivo, SubirArchivos } from "./ArchivosProyecto";
import BorradorPrueba from "./BorradorPrueba";
import InformeCierre from "./InformeCierre";
import ModalMotivo from "./ModalMotivo";
import ResultadoPunto from "./ResultadoPunto";

const CHIP = { conforme: "bg-green-50 text-green-700", observada: "bg-amber-50 text-amber-700" };

// `hacer` corre una acción con su texto de espera y avisa si falla.
function BotonEspera({ texto, espera, hacer, className = "btn-secondary" }) {
  const [ocupado, setOcupado] = useState(false);
  const pulsar = async () => {
    setOcupado(true);
    try { await hacer(); } catch (e) { avisar(e.message, { error: true }); }
    setOcupado(false);
  };
  return <button type="button" onClick={pulsar} disabled={ocupado} className={className}>{ocupado ? espera : texto}</button>;
}

function PruebaCerrada({ prueba, proyecto, abierta, cambiar, recargar }) {
  const [reabriendo, setReabriendo] = useState(false);
  const { puede } = proyecto;
  const actas = proyecto.archivos.filter((a) => a.prueba === prueba._id);
  const { etapa } = PRUEBAS[prueba.clase];
  const mal = prueba.puntos.filter((p) => p.resultado === "no_conforme").length;
  return (
    <details open={abierta} className="rounded-lg border border-gray-200">
      <summary className="cursor-pointer px-4 py-3 text-sm text-gray-800">
        <span className="font-semibold">Prueba {prueba.numero}</span>, {fechaYMD(prueba.fecha)}
        <span className={`ml-2 px-2.5 py-0.5 rounded-full text-xs font-medium ${CHIP[prueba.resultado]}`}>{RESULTADO_PRUEBA[prueba.resultado]}{mal > 0 && ` en ${cuantos(mal, "punto", "puntos")}`}</span>
      </summary>
      <div className="px-4 pb-4 space-y-4">
        <p className="text-sm text-gray-600">
          Cerrada por {prueba.cerradaPor} el {formatearFecha(prueba.cerradaEn)}.
          {prueba.participantes && ` Participaron: ${prueba.participantes}.`}{prueba.representanteCliente && ` Por el cliente: ${prueba.representanteCliente}.`}
        </p>
        <ul className="divide-y divide-gray-100">
          {prueba.puntos.map((p) => (
            <li key={p._id} className="py-2 text-sm flex flex-wrap justify-between gap-x-4">
              <span className="text-gray-800 break-words min-w-0">{p.texto}</span><ResultadoPunto resultado={p.resultado} />
              {p.observacion && <span className="basis-full text-gray-600 whitespace-pre-line break-words">{p.observacion}</span>}
            </li>
          ))}
        </ul>
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-gray-800">Acta firmada</h4>
          <p className="text-sm text-gray-600">
            {prueba.conActa ? "Ya está subida." : actas.length ? "La que está subida es de antes de reabrir la prueba: descarga el acta, hazla firmar otra vez y súbela." : "Descarga el acta, hazla firmar y sube la foto o el PDF."}
          </p>
          {actas.length > 0 && <p className="text-sm flex flex-wrap gap-x-3">{actas.map((a) => <AbrirArchivo key={a._id} proyectoId={proyecto._id} archivo={a} />)}</p>}
          <div className="flex flex-wrap gap-3">
            <BotonEspera texto="Descargar acta" espera="Preparando…" hacer={async () => (await import("../../utils/proyectoPdf")).descargarActa(proyecto, prueba)} />
            {puede.reabrirPrueba && prueba.reabrible && <button type="button" onClick={() => setReabriendo(true)} className="btn-secondary">Reabrir prueba</button>}
          </div>
          {puede.archivos && <SubirArchivos proyectoId={proyecto._id} etapa={etapa} prueba={prueba._id} recargar={recargar} />}
        </div>
      </div>
      {reabriendo && (
        <ModalMotivo titulo={`Reabrir la prueba ${prueba.numero}`} detalle="Vuelve a ser un borrador que se puede corregir. Al cerrarla de nuevo hará falta otra acta firmada." textoGuardar="Reabrir" onClose={() => setReabriendo(false)}
          onGuardar={async (motivo) => {
            await cambiar(`/pruebas/${prueba._id}/reabrir`, "POST", { motivo });
            avisar("Prueba reabierta.");
            setReabriendo(false);
          }} />
      )}
    </details>
  );
}

function ClasePrueba({ clase, proyecto, cambiar, recargar }) {
  const [descartando, setDescartando] = useState(null);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const { nombre, sigla, detalle } = PRUEBAS[clase];
  const pruebas = pruebasDe(proyecto, clase);
  const borrador = pruebas.find((p) => p.estado === "borrador");
  const cerradas = pruebas.filter((p) => p.estado === "cerrada").sort((a, b) => new Date(b.cerradaEn) - new Date(a.cerradaEn));
  const ultima = cerradas[0];
  const tareas = proyecto.etapas.flatMap((e) => e.tareas).filter((t) => t.prueba === clase);
  const noAplica = tareas.length > 0 && tareas.every((t) => t.estado === "no_aplica");
  const repite = ultima?.resultado === "observada";

  const descartar = async () => {
    setProcesando(true);
    setError("");
    try {
      await cambiar(`/pruebas/${descartando._id}`, "DELETE");
      avisar("Borrador descartado.");
      setDescartando(null);
    } catch (e) {
      setError(e.message);
    }
    setProcesando(false);
  };

  return (
    <section aria-label={nombre} className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-gray-800">{nombre} <span className="text-sm font-normal text-gray-500">({sigla})</span></h2>
        <p className="text-sm text-gray-500">{detalle}</p>
      </div>
      {noAplica && <p className="text-sm text-gray-600">Este proyecto no la lleva: {tareas[0].motivoNoAplica}</p>}
      {!pruebas.length && !noAplica && <p className="text-sm text-gray-600">Aún no hay pruebas.{proyecto.puede.probar && " Empieza la primera cuando el equipo esté listo para probarse."}</p>}
      {borrador && <BorradorPrueba key={borrador._id} prueba={borrador} proyecto={proyecto} cambiar={cambiar} onDescartar={() => { setError(""); setDescartando(borrador); }} />}
      {!borrador && !noAplica && proyecto.puede.probar && (
        <div className="space-y-1">
          <BotonEspera texto={ultima ? "Hacer otra prueba" : "Empezar prueba"} espera="Preparando…" className={ultima?.resultado === "conforme" ? "btn-secondary" : "btn-primary"} hacer={() => cambiar("/pruebas", "POST", { clase }, { avisa: false })} />
          {repite && <p className="text-xs text-gray-500">Trae solo los puntos no conformes de la anterior. Después puedes agregar los demás.</p>}
        </div>
      )}
      {cerradas.map((p) => <PruebaCerrada key={p._id} prueba={p} proyecto={proyecto} abierta={!borrador && p === ultima} cambiar={cambiar} recargar={recargar} />)}
      {descartando && (
        <ConfirmacionAccion mensaje={`¿Descartar el borrador de la prueba ${descartando.numero}? Se pierde lo que ya se llenó.`} textoConfirmar="Descartar" procesando={procesando} error={error}
          onCancelar={() => setDescartando(null)} onConfirmar={descartar} />
      )}
    </section>
  );
}

export default function PruebasProyecto({ proyecto, cambiar, recargar }) {
  return (
    <div className="space-y-10 max-w-3xl">
      {Object.keys(PRUEBAS).map((c) => <ClasePrueba key={c} clase={c} proyecto={proyecto} cambiar={cambiar} recargar={recargar} />)}
      <InformeCierre proyecto={proyecto} cambiar={cambiar} />
    </div>
  );
}

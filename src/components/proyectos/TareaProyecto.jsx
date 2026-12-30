import { useState } from "react";
import ConfirmacionAccion from "../ConfirmacionAccion";
import Modal, { Campo } from "../mantenimiento/Modal";
import { avisar } from "../../utils/avisar";
import { formatearFecha } from "../../utils/fecha";
import { vencimiento } from "../../utils/proyectos";
import { useBorrador } from "../../utils/useBorrador";
import { AbrirArchivo, SubirArchivos } from "./ArchivosProyecto";
import ModalMotivo from "./ModalMotivo";
import { ListaNotas, NuevaNota } from "./NotasTarea";
import SelectPersona from "./SelectPersona";

function ModalTarea({ tarea, personas, cambiar, onClose }) {
  const [inicial] = useState({ texto: tarea.texto, responsable: tarea.responsable, fechaLimite: tarea.fechaLimite || "" });
  const [f, setF] = useState(inicial);
  const poner = (c) => setF((prev) => ({ ...prev, ...c }));
  return (
    <Modal titulo="Editar tarea" ancho="max-w-md" valores={f} onClose={onClose} onGuardar={async () => {
      // Solo lo que se tocó: lo que otra persona cambió mientras tanto se respeta.
      const cambios = {
        ...(f.texto !== inicial.texto ? { texto: f.texto } : {}),
        ...(f.responsable?._id !== inicial.responsable?._id ? { responsable: f.responsable?._id || null } : {}),
        ...(f.fechaLimite !== inicial.fechaLimite ? { fechaLimite: f.fechaLimite || null } : {}),
      };
      if (Object.keys(cambios).length) await cambiar(`/tareas/${tarea._id}`, "PATCH", cambios);
      avisar("Tarea actualizada.");
      onClose();
    }}>
      <Campo label="Tarea"><textarea required rows={3} maxLength={300} value={f.texto} onChange={(e) => poner({ texto: e.target.value })} className="input-field" /></Campo>
      <Campo label="A cargo de"><SelectPersona personas={personas} valor={f.responsable} onCambio={(responsable) => poner({ responsable })} /></Campo>
      <Campo label="Fecha límite"><input type="date" value={f.fechaLimite} onChange={(e) => poner({ fechaLimite: e.target.value })} className="input-field" /></Campo>
    </Modal>
  );
}

export default function TareaProyecto({ tarea, proyecto, clave, personas, cambiar, recargar, onTab }) {
  const [marcando, setMarcando] = useState(null); // lo que se ve mientras el servidor confirma
  const [nota, setNota] = useBorrador(`nota-tarea:${tarea._id}`);
  const [abierto, setAbierto] = useState(nota ? "adjuntar" : ""); // editar | no_aplica | quitar | adjuntar
  const [quitando, setQuitando] = useState(false);
  const [error, setError] = useState("");
  const { puede } = proyecto;
  const cerrar = () => setAbierto("");
  const estado = marcando || tarea.estado;
  const noAplica = estado === "no_aplica";
  const archivos = proyecto.archivos.filter((a) => a.tarea === tarea._id);
  const limite = tarea.fechaLimite && estado === "pendiente" ? vencimiento(tarea.fechaLimite) : null;
  const id = `tarea-${tarea._id}`;

  const marcar = async (nuevo) => {
    setMarcando(nuevo);
    try {
      await cambiar(`/tareas/${tarea._id}`, "PATCH", { estado: nuevo });
    } catch (e) {
      avisar(`No se guardó la marca en "${tarea.texto}". ${e.message}`, { error: true });
    }
    setMarcando(null);
  };
  const quitar = async () => {
    setQuitando(true);
    setError("");
    try {
      await cambiar(`/tareas/${tarea._id}`, "DELETE");
      avisar("Tarea quitada.");
    } catch (e) {
      setError(e.message);
      setQuitando(false);
    }
  };
  const accion = (texto, hacer) => <button type="button" onClick={hacer} aria-label={`${texto}: ${tarea.texto}`} className="text-sm text-blue-600 hover:underline py-1">{texto}</button>;

  return (
    <li className="py-3 flex gap-3">
      <input id={id} type="checkbox" checked={estado === "hecha"} disabled={!tarea.marcable || noAplica || !!marcando} onChange={(e) => marcar(e.target.checked ? "hecha" : "pendiente")}
        aria-describedby={`${id}-datos`} className="w-5 h-5 mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="md:flex md:justify-between md:gap-6">
        <div className="min-w-0">
        <label htmlFor={id} className={`text-sm break-words ${noAplica ? "text-gray-500 line-through" : "text-gray-800"}`}>{tarea.texto}</label>
        {tarea.ayuda && <p className="text-xs text-gray-500">{tarea.ayuda}</p>}
        <p id={`${id}-datos`} className="text-xs text-gray-500 flex flex-wrap gap-x-3">
          {tarea.prueba && estado === "pendiente" && <span>Se marca sola al cerrar la prueba conforme.</span>}
          {tarea.obligatoria && <span className="font-semibold text-gray-700">Obligatoria</span>}
          {estado === "hecha" && tarea.hechaEn && <span>Hecha por {tarea.hechaPor} el {formatearFecha(tarea.hechaEn)}</span>}
          {noAplica && <span>No aplica: {tarea.motivoNoAplica}</span>}
          {tarea.responsable && estado !== "hecha" && <span>A cargo de {tarea.responsable.nombre}</span>}
          {limite && <span className={limite.atrasada ? "font-semibold text-red-600" : ""}>{limite.texto}</span>}
        </p>
        {archivos.length > 0 && <p className="text-xs flex flex-wrap gap-x-3 mt-1">{archivos.map((a) => <AbrirArchivo key={a._id} proyectoId={proyecto._id} archivo={a} />)}</p>}
        </div>
        <div className="flex flex-wrap gap-x-4 md:flex-nowrap md:shrink-0 md:self-start">
          {tarea.prueba && !noAplica && accion("Ver prueba", () => onTab("pruebas"))}
          {puede.tareas && accion("Editar", () => setAbierto("editar"))}
          {puede.anotar && !noAplica && accion(abierto === "adjuntar" ? "Cerrar" : "Adjuntar", () => setAbierto(abierto === "adjuntar" ? "" : "adjuntar"))}
          {puede.tareas && estado === "pendiente" && (!tarea.obligatoria || puede.noAplicaObligatoria) && accion("No aplica", () => setAbierto("no_aplica"))}
          {puede.tareas && noAplica && accion("Sí aplica", () => marcar("pendiente"))}
          {puede.tareas && !tarea.obligatoria && !tarea.notas.length && accion("Quitar", () => { setError(""); setAbierto("quitar"); })}
        </div>
        </div>
        <ListaNotas tarea={tarea} cambiar={cambiar} />
        {abierto === "adjuntar" && puede.anotar && !noAplica && <NuevaNota tarea={tarea} texto={nota} setTexto={setNota} cambiar={cambiar} />}
        {abierto === "adjuntar" && puede.archivos && !noAplica && <SubirArchivos proyectoId={proyecto._id} etapa={clave} tarea={tarea._id} recargar={recargar} />}
      </div>
      {abierto === "editar" && <ModalTarea tarea={tarea} personas={personas} cambiar={cambiar} onClose={cerrar} />}
      {abierto === "no_aplica" && (
        <ModalMotivo titulo="Esta tarea no aplica" detalle={tarea.texto} label="Por qué no aplica" max={500} textoGuardar="Marcar como no aplica" onClose={cerrar}
          onGuardar={async (motivoNoAplica) => {
            await cambiar(`/tareas/${tarea._id}`, "PATCH", { estado: "no_aplica", motivoNoAplica });
            cerrar();
          }} />
      )}
      {abierto === "quitar" && (
        <ConfirmacionAccion mensaje={`¿Quitar "${tarea.texto}" de este proyecto? Si solo no corresponde, puedes marcarla como no aplica.`} textoConfirmar="Quitar"
          procesando={quitando} error={error} onCancelar={cerrar} onConfirmar={quitar} />
      )}
    </li>
  );
}

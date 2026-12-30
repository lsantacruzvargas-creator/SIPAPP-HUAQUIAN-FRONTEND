import { useState } from "react";
import { esImagen } from "../../utils/archivos";
import { avisar } from "../../utils/avisar";
import { CLASES, cuantos, etapaDe } from "../../utils/proyectos";
import Modal, { Campo } from "../mantenimiento/Modal";

const VACIO = { conclusiones: "", recomendaciones: "", archivos: [], version: 0 };

function Elegir({ titulo, lista, elegidos, onCambio }) {
  if (!lista.length) return null;
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-gray-800 mb-1">{titulo}</legend>
      <ul className="max-h-56 overflow-y-auto divide-y divide-gray-100 border-y border-gray-100">
        {lista.map((a) => (
          <li key={a._id}>
            <label className="flex items-start gap-3 py-2 text-sm text-gray-800 cursor-pointer">
              <input type="checkbox" className="mt-0.5 shrink-0" checked={elegidos.includes(a._id)} onChange={(e) => onCambio(e.target.checked ? [...elegidos, a._id] : elegidos.filter((x) => x !== a._id))} />
              <span className="min-w-0 break-words">{a.nombre}<span className="block text-xs text-gray-500">{[CLASES[a.clase], etapaDe(a.etapa).nombre, a.version && `versión ${a.version}`].filter(Boolean).join(" · ")}</span></span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

function ModalInforme({ proyecto, cambiar, onClose }) {
  const [f, setF] = useState({ ...VACIO, ...proyecto.informe });
  const poner = (c) => setF((prev) => ({ ...prev, ...c }));
  const elegibles = proyecto.archivos.filter((a) => !a.conPrecios);
  return (
    <Modal titulo="Informe de cierre" detalle="Lo lee el cliente: no escribas montos ni asuntos internos." valores={f} onClose={onClose} onGuardar={async () => {
      await cambiar("/informe", "PUT", f, { avisa: false });
      avisar("Informe guardado.");
      onClose();
    }}>
      <Campo label="Conclusiones"><textarea autoFocus rows={5} maxLength={6000} value={f.conclusiones} onChange={(e) => poner({ conclusiones: e.target.value })} placeholder="Qué se hizo y cómo quedó funcionando" className="input-field" /></Campo>
      <Campo label="Recomendaciones"><textarea rows={4} maxLength={6000} value={f.recomendaciones} onChange={(e) => poner({ recomendaciones: e.target.value })} placeholder="Mantenimiento, repuestos, cuidados de uso" className="input-field" /></Campo>
      <Elegir titulo="Fotos que se muestran" lista={elegibles.filter((a) => a.clase === "foto" && esImagen(a.nombre))} elegidos={f.archivos} onCambio={(archivos) => poner({ archivos })} />
      <Elegir titulo="Documentos entregados al cliente" lista={elegibles.filter((a) => !(a.clase === "foto" && esImagen(a.nombre)))} elegidos={f.archivos} onCambio={(archivos) => poner({ archivos })} />
      {!elegibles.length && <p className="text-sm text-gray-500">Para mostrar fotos o listar documentos, súbelos antes en Archivos.</p>}
    </Modal>
  );
}

export default function InformeCierre({ proyecto, cambiar }) {
  const [editando, setEditando] = useState(false);
  const [bajando, setBajando] = useState(false);
  const informe = { ...VACIO, ...proyecto.informe };
  const elegidos = proyecto.archivos.filter((a) => informe.archivos.includes(a._id)).length;
  const descargar = async () => {
    setBajando(true);
    try {
      const { sinFoto } = await (await import("../../utils/proyectoPdf")).descargarInforme(proyecto);
      if (sinFoto.length) avisar(`El informe salió sin estas fotos, que no se pudieron abrir: ${sinFoto.join(", ")}.`, { error: true });
    } catch (e) {
      avisar(e.message, { error: true });
    }
    setBajando(false);
  };
  return (
    <section aria-label="Informe de cierre" className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-gray-800">Informe de cierre</h2>
        <p className="text-sm text-gray-500">Se arma con los datos, equipos, etapas y pruebas del proyecto. Tú escribes las conclusiones y eliges qué fotos y documentos lleva. No incluye montos, notas ni motivos.</p>
      </div>
      {[["Conclusiones", informe.conclusiones], ["Recomendaciones", informe.recomendaciones]].map(([n, v]) => (
        <div key={n}><p className="text-xs text-gray-500">{n}</p><p className={`text-sm whitespace-pre-line break-words ${v ? "text-gray-800" : "text-gray-500"}`}>{v || "Sin escribir"}</p></div>
      ))}
      <p className="text-sm text-gray-600">{elegidos ? `Lleva ${cuantos(elegidos, "archivo elegido", "archivos elegidos")}.` : "Sin fotos ni documentos elegidos."}</p>
      <div className="flex flex-wrap gap-3">
        {proyecto.puede.editar && <button type="button" onClick={() => setEditando(true)} className={informe.version ? "btn-secondary" : "btn-primary"}>{informe.version ? "Editar informe" : "Preparar informe"}</button>}
        <button type="button" onClick={descargar} disabled={bajando} className="btn-secondary">{bajando ? "Preparando…" : "Descargar PDF"}</button>
      </div>
      {editando && <ModalInforme proyecto={proyecto} cambiar={cambiar} onClose={() => setEditando(false)} />}
    </section>
  );
}

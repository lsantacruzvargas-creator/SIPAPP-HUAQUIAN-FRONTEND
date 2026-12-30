import { useState } from "react";
import { avisar } from "../../utils/avisar";
import { aInputFecha, fechaHoyLima } from "../../utils/fecha";
import { AREAS, subirArchivos } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import Modal, { Campo } from "../mantenimiento/Modal";
import { ElegirArchivos } from "./ArchivosKnowHow";

// Un trabajo anterior al sistema: datos escritos y su PDF o fotos.
export default function ModalAntecedente({ equipoId, antecedente, onClose, onGuardado }) {
  const [form, setForm] = useState({
    titulo: antecedente?.titulo || "", area: antecedente?.area || "", fecha: antecedente?.fecha ? aInputFecha(antecedente.fecha) : "",
    numeroOT: antecedente?.numeroOT || "", descripcion: antecedente?.descripcion || "",
  });
  const [archivos, setArchivos] = useState([]);
  const [progreso, setProgreso] = useState("");
  const cambiar = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const guardar = async () => {
    if (!form.titulo.trim()) throw new Error("Escribe qué se hizo.");
    if (!form.area) throw new Error("Elige el área.");
    const doc = antecedente ? await api(`/know-how/antecedentes/${antecedente._id}`, "PUT", form) : await api(`/know-how/equipos/${equipoId}/antecedentes`, "POST", form);
    const mal = await subirArchivos(`/know-how/antecedentes/${doc._id}/archivos`, archivos, setProgreso);
    // El antecedente ya quedó guardado: lo que falta se agrega desde su fila.
    if (mal.length) avisar(`Se guardó, pero no subió: ${mal.map((m) => m.archivo.name).join(", ")}. ${mal[0].causa} Agrégalo desde el antecedente.`, { error: true });
    else avisar("Se guardó el antecedente.");
    onGuardado();
  };
  return (
    <Modal titulo={antecedente ? "Editar antecedente" : "Agregar antecedente"} detalle="Un trabajo anterior al sistema. No crea una OT ni un informe en Servicios."
      valores={[form, archivos.map((a) => a.name)]} onClose={onClose} onGuardar={guardar}>
      <Campo label="Qué se hizo"><input name="titulo" maxLength={200} value={form.titulo} onChange={cambiar} className="input-field" /></Campo>
      <div className="grid sm:grid-cols-3 gap-4">
        <Campo label="Área">
          <select name="area" value={form.area} onChange={cambiar} className="input-field"><option value="">Elegir</option>{Object.entries(AREAS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
        </Campo>
        <Campo label="Fecha (opcional)"><input type="date" name="fecha" max={fechaHoyLima()} value={form.fecha} onChange={cambiar} className="input-field" /></Campo>
        <Campo label="N.° de OT (opcional)"><input name="numeroOT" maxLength={60} value={form.numeroOT} onChange={cambiar} className="input-field" /></Campo>
      </div>
      <Campo label="Descripción (opcional)"><textarea name="descripcion" rows={4} maxLength={5000} value={form.descripcion} onChange={cambiar} className="input-field" /></Campo>
      {!antecedente && (
        <div className="space-y-2">
          <p className="text-xs text-gray-500">Informe en PDF o fotos (opcional)</p>
          <ul className="space-y-1">{archivos.map((a, i) => (
            <li key={i} className="text-sm text-gray-700 break-all">{a.name} <button type="button" onClick={() => setArchivos(archivos.filter((_, j) => j !== i))} aria-label={`Quitar ${a.name}`} className="text-red-600 hover:underline">Quitar</button></li>
          ))}</ul>
          <ElegirArchivos onElegir={(lista) => setArchivos((prev) => [...prev, ...lista])} ocupado={!!progreso} />
          {progreso && <p role="status" className="text-sm text-gray-700 break-words">{progreso}</p>}
        </div>
      )}
    </Modal>
  );
}

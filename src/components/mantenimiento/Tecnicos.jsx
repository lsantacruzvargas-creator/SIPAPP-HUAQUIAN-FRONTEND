import { useState } from "react";
import { getUsuario } from "../../utils/fetchAuth";
import { avisar } from "../../utils/avisar";
import { api, numero, veCostos } from "../../utils/mantenimiento";
import Modal, { Campo } from "./Modal";
import Listado from "./Listado";

function ModalTecnico({ tecnico, especialidades, onClose, onListo }) {
  const costos = veCostos(getUsuario()?.rol);
  const [f, setF] = useState({ cargo: tecnico.cargo || "", especialidad: tecnico.especialidad || "", costoHora: tecnico.costoHora ?? 0 });
  const guardar = async () => {
    await api(`/mantenimiento/tecnicos/${tecnico._id}`, "PUT", { cargo: f.cargo, especialidad: f.especialidad, ...(costos ? { costoHora: Number(f.costoHora) } : {}) });
    onListo();
  };
  return (
    <Modal valores={f} ancho="max-w-md" titulo={tecnico.nombre} onClose={onClose} onGuardar={guardar}>
      <Campo label="Puesto"><input autoFocus value={f.cargo} onChange={(e) => setF({ ...f, cargo: e.target.value })} className="input-field" /></Campo>
      <Campo label="Especialidad">
        <input list="especialidades-tec" value={f.especialidad} onChange={(e) => setF({ ...f, especialidad: e.target.value })} className="input-field" />
        <datalist id="especialidades-tec">{especialidades.map((e) => <option key={e} value={e} />)}</datalist>
      </Campo>
      {costos && <Campo label="Costo por hora (S/)" ayuda="Solo lo ven administración del sistema y jefatura."><input type="number" min={0} step="0.01" value={f.costoHora} onChange={(e) => setF({ ...f, costoHora: e.target.value })} className="input-field" /></Campo>}
    </Modal>
  );
}

export default function Tecnicos({ datos, especialidades, error, recargar }) {
  const [abierto, setAbierto] = useState(null);
  const costos = veCostos(getUsuario()?.rol);
  return (
    <>
      <Listado error={error} recargar={recargar} buscarPor="nombre, puesto o especialidad" explicacion="Es el mismo personal asignable de SIPAPP. Las altas y bajas se hacen en Usuarios." filas={datos} texto={(t) => `${t.nombre} ${t.cargo} ${t.especialidad}`}
        onAbrir={setAbierto} vacio="No hay personal registrado. Un administrador puede agregarlo en Usuarios."
        columnas={[
          ["Nombre", (t) => t.nombre], ["Puesto", (t) => t.cargo || "Sin definir"], ["Especialidad", (t) => t.especialidad || "Sin definir"],
          ["OT preventivas abiertas", (t) => t.ordenesAbiertas], ["Horas este mes", (t) => numero(t.horasMes)],
          ...(costos ? [["Costo por hora", (t) => (t.costoHora ? `S/ ${numero(t.costoHora)}` : "Sin definir")]] : []),
        ]} />
      {abierto && <ModalTecnico tecnico={abierto} especialidades={especialidades} onClose={() => setAbierto(null)} onListo={() => { setAbierto(null); avisar(`Se guardaron los datos de ${abierto.nombre}.`); recargar(); }} />}
    </>
  );
}

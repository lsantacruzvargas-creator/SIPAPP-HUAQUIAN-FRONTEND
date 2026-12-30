import { useState } from "react";
import { avisar } from "../../utils/avisar";
import { api } from "../../utils/mantenimiento";
import BuscadorEmpresa from "../BuscadorEmpresa";
import Modal, { Campo } from "../mantenimiento/Modal";

export default function ModalDatosEquipo({ equipo, catalogo, empresas, onClose, onGuardado }) {
  const [form, setForm] = useState({ modelo: equipo.modelo._id, serie: equipo.serie, empresa: equipo.empresa?._id || "", observaciones: equipo.observaciones });
  const poner = (cambio) => setForm((prev) => ({ ...prev, ...cambio }));
  const guardar = async () => {
    await api(`/know-how/equipos/${equipo._id}`, "PUT", { ...form, empresa: form.empresa || null });
    avisar("Se guardaron los datos del equipo.");
    onGuardado();
  };
  return (
    <Modal titulo="Editar equipo" detalle={equipo.activo ? "Modelo y serie cambian también en su ficha de Activos." : undefined} valores={form} onClose={onClose} onGuardar={guardar}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Campo label="Modelo">
          <select value={form.modelo} onChange={(e) => poner({ modelo: e.target.value })} className="input-field">
            {catalogo.marcas.map((m) => [m, catalogo.modelos.filter((x) => x.marca === m._id)]).filter(([, l]) => l.length).map(([m, lista]) => (
              <optgroup key={m._id} label={m.nombre}>{lista.map((x) => <option key={x._id} value={x._id}>{x.nombre}</option>)}</optgroup>
            ))}
          </select>
        </Campo>
        <Campo label="Número de serie" ayuda="Vacío si la placa no se puede leer."><input maxLength={80} value={form.serie} onChange={(e) => poner({ serie: e.target.value })} className="input-field" /></Campo>
      </div>
      {!equipo.activo && <BuscadorEmpresa empresas={empresas} valor={form.empresa} onElegir={(empresa) => poner({ empresa })} />}
      <Campo label="Observaciones"><textarea rows={3} maxLength={2000} value={form.observaciones} onChange={(e) => poner({ observaciones: e.target.value })} className="input-field" /></Campo>
    </Modal>
  );
}

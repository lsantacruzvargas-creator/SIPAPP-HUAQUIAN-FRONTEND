import { useState } from "react";
import { avisar } from "../../utils/avisar";
import { familiasEnOrden } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import Modal, { Campo } from "../mantenimiento/Modal";

export const OpcionesFamilia = ({ familias }) => familiasEnOrden(familias).map((f) => <option key={f._id} value={f._id}>{f.ruta}</option>);

// Alta o edición de un modelo del catálogo. `marca`: la que ya se eligió, en un alta.
export default function ModalModelo({ modelo, marca = "", catalogo, ordena, onClose, onGuardado }) {
  const [form, setForm] = useState({ marca: modelo?.marca || marca, familia: modelo?.familia || "", nombre: modelo?.nombre || "" });
  const cambiar = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const guardar = async () => {
    if (!form.marca) throw new Error("Elige la marca.");
    if (!form.familia) throw new Error("Elige la familia.");
    if (!form.nombre.trim()) throw new Error("Escribe el modelo.");
    const m = await api(modelo ? `/know-how/modelos/${modelo._id}` : "/know-how/modelos", modelo ? "PUT" : "POST", form);
    avisar(m.porRevisar ? `Se agregó ${m.nombre}. Un responsable lo revisará.` : `Se guardó ${m.nombre}.`);
    onGuardado(m);
  };
  return (
    <Modal titulo={modelo ? "Editar modelo" : "Agregar modelo"} ancho="max-w-lg" valores={form} onClose={onClose} onGuardar={guardar}
      detalle={modelo ? "El nombre nuevo se escribe también en las fichas de sus activos." : ordena ? undefined : "Quedará por revisar, pero ya se puede usar."}>
      <Campo label="Marca">
        <select name="marca" value={form.marca} onChange={cambiar} className="input-field">
          <option value="">Elegir</option>
          {catalogo.marcas.map((m) => <option key={m._id} value={m._id}>{m.nombre}</option>)}
        </select>
      </Campo>
      <Campo label="Familia" ayuda="La más específica que le corresponda.">
        <select name="familia" value={form.familia} onChange={cambiar} className="input-field"><option value="">Elegir</option><OpcionesFamilia familias={catalogo.familias} /></select>
      </Campo>
      <Campo label="Modelo" ayuda="Como figura en la placa, sin la serie."><input name="nombre" maxLength={120} value={form.nombre} onChange={cambiar} className="input-field" /></Campo>
    </Modal>
  );
}

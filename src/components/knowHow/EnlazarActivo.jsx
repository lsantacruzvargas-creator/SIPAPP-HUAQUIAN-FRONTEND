import { useState } from "react";
import { avisar } from "../../utils/avisar";
import { resuelto } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import BuscadorEmpresa from "../BuscadorEmpresa";
import Modal from "../mantenimiento/Modal";
import SelectorActivos from "../SelectorActivos";
import Diferencias from "./Diferencias";

// Ubica un equipo en el árbol de activos: se elige uno que ya está o se crea ahí mismo, con marca, modelo y serie puestos.
// `equipo`: { _id, serie, empresa, marca, modelo } (los dos últimos, escritos). `elegido`: el activo, si ya se sabe cuál es.
export default function EnlazarActivo({ equipo, empresas, elegido, onClose, onListo }) {
  const [empresaId, setEmpresaId] = useState(equipo.empresa?._id || equipo.empresa || "");
  const [confirmada, setConfirmada] = useState(!!empresaId);
  const [activo, setActivo] = useState(elegido || null);
  const [diferencias, setDiferencias] = useState(null);
  const [eleccion, setEleccion] = useState({});
  const empresa = empresas.find((e) => e._id === empresaId);

  const enlazar = async () => {
    if (diferencias && !resuelto(diferencias, eleccion)) throw new Error("Elige qué dato queda.");
    try {
      await api(`/know-how/equipos/${equipo._id}/activo`, "POST", { activo: activo._id, ...eleccion });
    } catch (e) {
      if (!e.datos?.diferencias) throw e;
      setDiferencias(e.datos.diferencias);
      throw new Error("Revisa los datos que no coinciden.", { cause: e });
    }
    avisar(`Se enlazó con ${activo.nombre} del árbol de activos.`);
    onListo();
  };

  if (!activo && confirmada && empresa) {
    return (
      <SelectorActivos empresa={empresa} uno inicial={{ marca: equipo.marca, modelo: equipo.modelo, serie: equipo.serie }} onClose={onClose}
        onListo={([a]) => setActivo(a)} />
    );
  }
  if (!activo) {
    return (
      <Modal titulo="Ubicar en el árbol de activos" detalle="Elige de qué empresa es el equipo." ancho="max-w-md" textoGuardar="Continuar" onClose={onClose}
        onGuardar={async () => { if (!empresa) throw new Error("Elige la empresa."); setConfirmada(true); }}>
        <div className="min-h-64"><BuscadorEmpresa empresas={empresas} valor={empresaId} onElegir={setEmpresaId} /></div>
      </Modal>
    );
  }
  return (
    <Modal titulo="Enlazar con el árbol de activos" ancho="max-w-lg" textoGuardar="Enlazar" onClose={onClose} onGuardar={enlazar}>
      <p className="text-sm text-gray-700"><strong>{activo.nombre}</strong> ({activo.codigo}){activo.serie ? `, serie ${activo.serie}` : ", sin serie en su ficha"}</p>
      <p className="text-sm text-gray-600">El historial de los dos se verá junto, aquí y en Activos. Marca, modelo y serie quedarán iguales en ambos lados. El enlace se puede quitar después.</p>
      {diferencias && <Diferencias diferencias={diferencias} valor={eleccion} onCambio={setEleccion} />}
    </Modal>
  );
}

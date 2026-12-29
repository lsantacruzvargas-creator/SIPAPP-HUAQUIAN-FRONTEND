import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { nombreEmpresa } from "../../utils/activos";
import { avisar } from "../../utils/avisar";
import { cuandoToca, frecuencia } from "../../utils/mantenimiento";
import DetallePlan from "./DetallePlan";
import Listado, { EstadoActivo } from "./Listado";
import ModalPlan from "./ModalPlan";

export default function Planes({ datos, hojas, estrategias, empresas, error, recargar }) {
  const [params, setParams] = useSearchParams(); // ?plan=id: se puede compartir y volver atrás
  const abierto = params.get("plan");
  const [modal, setModal] = useState(null); // { plan, alGuardar }
  const [empresa, setEmpresa] = useState("");
  const conPlan = empresas.filter((e) => datos?.some((p) => p.empresa?._id === e._id));

  return (
    <>
      {abierto && (
        <DetallePlan key={abierto} id={abierto} onVolver={() => { setParams({}); recargar(); }} onEditar={(plan, alGuardar) => setModal({ plan, alGuardar })} />
      )}
      {/* Queda montado: al volver de un plan siguen la búsqueda, el filtro y la página. */}
      <div hidden={!!abierto}>
        <Listado error={error} recargar={recargar} buscarPor="código, nombre o empresa" explicacion="Unen equipos, hoja de ruta y frecuencia. De aquí salen las OT preventivas." nuevo="+ Nuevo plan" onNuevo={() => setModal({})}
          filas={datos?.filter((p) => !empresa || p.empresa?._id === empresa)} texto={(p) => `${p.codigo} ${p.nombre} ${p.empresa?.razonSocial} ${p.empresa?.alias}`} onAbrir={(p) => setParams({ plan: p._id })}
          vacio={hojas?.length ? "Todavía no hay planes." : "Todavía no hay planes. Primero crea una hoja de ruta."}
          filtros={conPlan.length > 1 && <select value={empresa} onChange={(e) => setEmpresa(e.target.value)} aria-label="Empresa" className="input-field sm:max-w-xs"><option value="">Todas las empresas</option>{conPlan.map((e) => <option key={e._id} value={e._id}>{nombreEmpresa(e)}</option>)}</select>}
          columnas={[
            ["Código", (p) => p.codigo], ["Nombre", (p) => p.nombre], ["Empresa", (p) => nombreEmpresa(p.empresa || {})], ["Equipos", (p) => p.posiciones.length],
            ["Frecuencia", (p) => p.estrategia?.nombre || frecuencia(p.paquetes[0])], ["Próximo", (p) => (p.activo ? cuandoToca(p.proximo, p.paquetes[0].unidad) : "Ninguno")],
            ["OT abiertas", (p) => p.abiertas], ["Estado", (p) => <EstadoActivo activo={p.activo} />],
          ]} />
      </div>
      {modal && (
        <ModalPlan plan={modal.plan} empresas={empresas} hojas={hojas || []} estrategias={estrategias || []} onClose={() => setModal(null)}
          onListo={(plan) => { setModal(null); avisar(`Se guardó el plan ${plan.codigo}.`); modal.alGuardar?.(plan); recargar(); if (!modal.plan) setParams({ plan: plan._id }); }} />
      )}
    </>
  );
}

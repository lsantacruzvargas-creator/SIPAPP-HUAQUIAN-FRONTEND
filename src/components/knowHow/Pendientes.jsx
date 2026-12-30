import { useState } from "react";
import { Link } from "react-router-dom";
import { nombreEmpresa } from "../../utils/activos";
import { avisar } from "../../utils/avisar";
import { cuantos, nombreEquipo } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import { useCarga } from "../../utils/useCarga";
import ErrorCarga from "../ErrorCarga";
import Listado from "../mantenimiento/Listado";
import EnlazarActivo from "./EnlazarActivo";
import ModalClasificar from "./ModalClasificar";
import ModalUnir from "./ModalUnir";

// Un equipo de Know-How con algo por confirmar: su activo, sus OT, su lugar en el árbol o un repetido.
function PorEnlazar({ fila, empresas, onListo }) {
  const [modal, setModal] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const enlazarOT = async () => {
    setOcupado(true);
    try {
      for (const o of fila.ordenes) await api(`/know-how/equipos/${fila._id}/ordenes`, "POST", { orden: o._id });
      avisar(`Se ${fila.ordenes.length === 1 ? "enlazó la OT" : `enlazaron ${fila.ordenes.length} OT`}.`);
    } catch (e) { avisar(e.message, { error: true }); }
    onListo();
  };
  const equipo = { _id: fila._id, serie: fila.serie, marca: fila.marca, modelo: fila.modelo };
  return (
    <li className="px-4 py-3 space-y-2">
      <p className="text-sm text-gray-800"><Link to={`/know-how/equipos?ver=${fila._id}`} className="text-blue-600 hover:underline">{fila.marca} {fila.modelo}, {nombreEquipo(fila)}</Link></p>
      {fila.activos.map((a) => (
        <div key={a._id} className="flex flex-wrap items-center gap-3 text-sm text-gray-700">
          <span>Activo {a.codigo}, {a.nombre} ({a.motivo.toLowerCase()}{a.empresa && `, ${nombreEmpresa(a.empresa)}`})</span>
          <button type="button" onClick={() => setModal({ tipo: "activo", elegido: a })} className="btn-secondary">Enlazar activo</button>
        </div>
      ))}
      {fila.ordenes.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700">
          <span>{fila.ordenes.map((o) => `OT ${o.numero}, ${o.titulo}`).join(" · ")}</span>
          <button type="button" onClick={enlazarOT} disabled={ocupado} className="btn-secondary">{ocupado ? "Enlazando…" : `Enlazar ${cuantos(fila.ordenes.length, "OT", "OT")}`}</button>
        </div>
      )}
      {fila.porUbicar && !fila.activos.length && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700"><span>Falta ubicarlo en el árbol de activos.</span><button type="button" onClick={() => setModal({ tipo: "activo" })} className="btn-secondary">Ubicar</button></div>
      )}
      {fila.repetido && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700"><span>Tiene la misma serie que {fila.repetido.codigo}.</span><button type="button" onClick={() => setModal({ tipo: "unir" })} className="btn-secondary">Unir</button></div>
      )}
      {modal?.tipo === "activo" && <EnlazarActivo equipo={equipo} empresas={empresas} elegido={modal.elegido} onClose={() => setModal(null)} onListo={onListo} />}
      {modal?.tipo === "unir" && <ModalUnir que="equipos" repetido={{ _id: fila._id, nombre: fila.codigo }} opciones={[{ _id: fila.repetido._id, nombre: fila.repetido.codigo }]} onClose={() => setModal(null)} onListo={onListo} />}
    </li>
  );
}

export default function Pendientes({ catalogo, empresas, recargar }) {
  const grupos = useCarga("/know-how/por-clasificar");
  const enlaces = useCarga("/know-how/por-enlazar");
  const [abierto, setAbierto] = useState(null);
  const alCambiar = () => { setAbierto(null); grupos.reintentar(); enlaces.reintentar(); recargar(); };
  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
      {enlaces.error && <ErrorCarga mensaje={enlaces.error} onReintentar={enlaces.reintentar} />}
      {enlaces.datos?.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-gray-800">{cuantos(enlaces.datos.length, "equipo por confirmar", "equipos por confirmar")}</h2>
          <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {enlaces.datos.map((f) => <PorEnlazar key={f._id} fila={f} empresas={empresas} onListo={alCambiar} />)}
          </ul>
        </section>
      )}
      <Listado explicacion="Equipos que ya están en las OT o en Activos y todavía no entran a Know-How, agrupados por marca y modelo como se escribieron. Ábrelos para darles su lugar y traer sus informes."
        filas={grupos.datos?.map((g) => ({ ...g, _id: g.clave }))} error={grupos.error} recargar={grupos.reintentar} buscarPor="marca, modelo, serie o cliente"
        texto={(g) => [g.marca, g.modelo, ...g.candidatos.flatMap((c) => [c.serie, c.empresa])].join(" ")} onAbrir={setAbierto} vacio="No queda nada por clasificar."
        columnas={[
          ["Modelo", (g) => g.modelo], ["Marca", (g) => g.marca || "Sin marca"], ["Equipos", (g) => g.candidatos.length],
          ["OT", (g) => g.candidatos.reduce((n, c) => n + c.ordenes.length, 0)], ["En el catálogo", (g) => (g.modeloId ? "Sí" : "Todavía no")],
        ]} />
      {abierto && <ModalClasificar key={abierto.clave} grupo={abierto} catalogo={catalogo} onClose={() => setAbierto(null)} onListo={alCambiar} />}
    </div>
  );
}

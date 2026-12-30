import { useEffect, useState } from "react";
import ErrorCarga from "../ErrorCarga";
import Modal from "../mantenimiento/Modal";
import { avisar } from "../../utils/avisar";
import { formatearFecha } from "../../utils/fecha";
import { api } from "../../utils/mantenimiento";
import { cuantos, DOCUMENTOS, resumenEnlace } from "../../utils/proyectos";

// Elige cotizaciones u OT que ya existen, de la misma empresa y sin proyecto, y las enlaza.
export default function ModalEnlazar({ tipo, proyecto, cambiar, onClose, onListo }) {
  const { varios, uno } = DOCUMENTOS[tipo];
  const [q, setQ] = useState("");
  const [lista, setLista] = useState(null); // { documentos, total }
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0); // sube con Reintentar y cuando un enlace falla
  const [elegidos, setElegidos] = useState([]);

  useEffect(() => {
    let vigente = true;
    const espera = setTimeout(() => {
      api(`/proyectos/${proyecto._id}/enlazables/${tipo}?q=${encodeURIComponent(q)}`)
        .then((d) => { if (vigente) { setLista(d); setError(""); } })
        .catch((e) => { if (vigente) setError(e.message); });
    }, q ? 300 : 0);
    return () => { vigente = false; clearTimeout(espera); };
  }, [proyecto._id, tipo, q, intento]);

  const alternar = (d) => setElegidos((p) => (p.some((x) => x._id === d._id) ? p.filter((x) => x._id !== d._id) : [...p, d]));
  const guardar = async () => {
    if (!elegidos.length) throw new Error(`Marca al menos una ${uno}.`);
    const suma = { ots: 0, equiposSumados: 0, equiposOtraPlanta: 0 };
    let hechos = 0;
    try {
      for (const d of elegidos) {
        const { enlace } = await cambiar("/documentos", "POST", { tipo, documento: d._id }, { avisa: false });
        Object.keys(suma).forEach((k) => { suma[k] += enlace[k]; });
        hechos += 1;
      }
    } catch (e) {
      // Las que sí entraron no se vuelven a pedir.
      const cual = elegidos[hechos];
      setElegidos(elegidos.slice(hechos));
      setIntento((n) => n + 1);
      if (hechos) onListo();
      throw new Error(`${cual.numero}: ${e.message}${hechos ? ` Antes se enlazó ${cuantos(hechos, uno, varios)}.` : ""}`, { cause: e });
    }
    avisar(`Se enlazó ${elegidos.length === 1 ? `la ${uno} ${elegidos[0].numero}` : cuantos(elegidos.length, uno, varios)}. ${resumenEnlace(suma)}`.trim());
    onListo();
    onClose();
  };

  // Las marcadas siguen a la vista aunque la búsqueda ya no las traiga.
  const filas = lista && [...elegidos.filter((e) => !lista.documentos.some((d) => d._id === e._id)), ...lista.documentos];
  const oculto = lista ? lista.total - lista.documentos.length : 0;
  return (
    <Modal titulo={`Enlazar ${varios} a ${proyecto.codigo}`} valores={elegidos.map((d) => d._id)} onClose={onClose} onGuardar={guardar}
      detalle={tipo === "cotizacion" ? "Con cada cotización entran también sus OT." : "Las OT que tienen cotización entran al enlazar la cotización."}
      textoGuardar={elegidos.length > 1 ? `Enlazar ${elegidos.length}` : "Enlazar"}>
      <input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
        maxLength={80} placeholder="Buscar por número o título" aria-label={`Buscar ${varios}`} className="input-field" />
      {error && <ErrorCarga mensaje={error} onReintentar={() => setIntento((n) => n + 1)} className="" />}
      {!lista && !error && <p className="text-sm text-gray-500">Cargando…</p>}
      {filas?.length === 0 && (
        <p className="text-sm text-gray-600">{q ? `Ninguna ${uno} sin proyecto coincide con "${q}".` : `Este cliente no tiene ${varios} sin proyecto.`}</p>
      )}
      {filas?.length > 0 && (
        <ul className="divide-y divide-gray-100">
          {filas.map((d) => (
            <li key={d._id}>
              <label className={`flex items-start gap-3 py-2.5 ${d.motivo ? "" : "cursor-pointer"}`}>
                <input type="checkbox" className="mt-1" disabled={!!d.motivo} checked={elegidos.some((e) => e._id === d._id)} onChange={() => alternar(d)} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-gray-800 break-words"><span className="font-medium">{d.numero}</span> {d.titulo}</span>
                  <span className="block text-xs text-gray-500">{[d.planta, formatearFecha(d.fecha), d.comparte && "con un equipo de este proyecto"].filter(Boolean).join(" · ")}</span>
                  {d.motivo && <span className="block text-xs text-amber-700">{d.motivo}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {oculto > 0 && <p className="text-xs text-gray-500">Hay {oculto} más. Escribe el número o el título para encontrarlas.</p>}
    </Modal>
  );
}

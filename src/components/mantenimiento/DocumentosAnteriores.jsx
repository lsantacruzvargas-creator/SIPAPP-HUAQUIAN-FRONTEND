import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { nombreEmpresa } from "../../utils/activos";
import { avisar, olvidarLocal } from "../../utils/avisar";
import { formatearFecha } from "../../utils/fecha";
import { getUsuario } from "../../utils/fetchAuth";
import { api } from "../../utils/mantenimiento";
import ErrorCarga from "../ErrorCarga";
import SelectorActivos from "../SelectorActivos";

// Los mismos roles que Backend/src/routes/vinculos.js deja cambiar equipos en cada documento.
const TIPOS = {
  ot: { nombre: "Órdenes de trabajo", ruta: "/ordenes-trabajo?ot=", roles: null },
  cotizacion: { nombre: "Cotizaciones", ruta: "/cotizaciones?cot=", roles: ["admin", "jefatura", "coordinadora", "planner", "asistente"] },
  oc: { nombre: "Órdenes de compra", ruta: "/ordenes-compra?oc=", roles: ["admin", "jefatura", "coordinadora", "asistente"] },
};

// Documentos sin equipos de una empresa. El sistema sugiere por serie, TAG y código; el enlace lo confirma una persona.
export default function DocumentosAnteriores({ empresas }) {
  const [params, setParams] = useSearchParams(); // en la dirección, para volver aquí después de abrir un documento
  const rol = getUsuario()?.rol;
  const tipos = Object.keys(TIPOS).filter((t) => !TIPOS[t].roles || TIPOS[t].roles.includes(rol));
  const empresaId = params.get("empresa") || "";
  const tipo = tipos.includes(params.get("tipo")) ? params.get("tipo") : tipos[0];
  const empresa = empresas.find((e) => e._id === empresaId);
  const clave = `${tipo}/${empresaId}`;

  const [datos, setDatos] = useState(null); // { clave, total, conSugerencia, filas }
  const [eligiendo, setEligiendo] = useState(null); // { fila, equipos ya elegidos, tipo y empresa de la fila }
  const [guardando, setGuardando] = useState("");
  const [error, setError] = useState("");

  const cargar = useCallback(() => {
    if (!empresaId) return;
    api(`/vinculos/pendientes/${tipo}?empresa=${empresaId}`).then((d) => { setDatos({ ...d, clave }); setError(""); }).catch((e) => setError(e.message));
  }, [tipo, empresaId, clave]);
  useEffect(cargar, [cargar]);
  useEffect(() => olvidarLocal, []);
  const actual = datos?.clave === clave ? datos : null;

  const cambiar = (nuevo) => { olvidarLocal(); setError(""); setParams({ empresa: empresaId, tipo, ...nuevo }, { replace: true }); };
  // `de`: { tipo, empresa } de la fila. El aviso puede llegar cuando ya se está mirando otra lista.
  const vincular = async (fila, equipos, de) => {
    const cambia = !!eligiendo?.enlazado;
    setEligiendo(null);
    if (!equipos.length && !cambia) return avisar(`No elegiste equipos: ${fila.numero} sigue sin enlazar.`);
    setGuardando(fila._id);
    try {
      await api(`/vinculos/${de.tipo}/${fila._id}`, "PUT", { activos: equipos.map((a) => a._id) });
      avisar(equipos.length ? `${fila.numero} quedó en el historial de ${equipos.map((a) => a.nombre).join(", ")}.` : `${fila.numero} quedó sin equipos.`,
        { accion: { local: true, texto: "Cambiar", hacer: () => setEligiendo({ fila, equipos, enlazado: true, tipo: de.tipo, empresa: de.empresa }) } });
      cargar();
    } catch (e) {
      avisar(e.message, { error: true });
    }
    setGuardando("");
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600 max-w-2xl">Documentos que todavía no tienen equipos. Al enlazarlos aparecen en el historial de cada equipo. No cambia montos ni estados.</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="block w-full sm:w-72"><span className="text-xs text-gray-500 block mb-1">Empresa</span>
          <select value={empresaId} onChange={(e) => cambiar({ empresa: e.target.value })} className="input-field">
            <option value="">Elige una empresa</option>
            {empresas.map((e) => <option key={e._id} value={e._id}>{nombreEmpresa(e)}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de documento">
          {tipos.map((t) => (
            <button key={t} type="button" aria-pressed={t === tipo} onClick={() => cambiar({ tipo: t })}
              className={`text-sm px-3 py-2 rounded-lg border ${t === tipo ? "bg-blue-50 border-blue-300 text-blue-700 font-medium" : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}>{TIPOS[t].nombre}</button>
          ))}
        </div>
      </div>
      {error && <ErrorCarga mensaje={error} onReintentar={cargar} className="" />}
      {empresaId && !actual && !error && <p className="text-sm text-gray-500">Cargando…</p>}
      {actual?.total === 0 && <p className="text-sm text-gray-500">No queda ninguno por enlazar.</p>}
      {actual?.total > 0 && (
        <>
          <p className="text-sm text-gray-600">
            {actual.total === 1 ? "1 documento sin equipo" : `${actual.total} documentos sin equipo`}, {actual.conSugerencia} con sugerencia.
            {actual.total > actual.filas.length && ` Se muestran los primeros ${actual.filas.length}.`}
          </p>
          <ul className="bg-white rounded-xl border border-gray-100 shadow-sm divide-y divide-gray-100">
            {actual.filas.map((f) => (
              <li key={f._id} className="p-4 grid gap-3 md:grid-cols-[1fr_minmax(16rem,22rem)]">
                <div className="min-w-0">
                  <p className="text-sm text-gray-800 break-words"><Link to={`${TIPOS[tipo].ruta}${f._id}`} className="font-semibold text-blue-700 hover:underline mr-2">{f.numero}</Link>{f.titulo}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{[formatearFecha(f.fecha), f.planta, f.ficha].filter(Boolean).join(", ")}</p>
                </div>
                <div className="flex flex-col items-start md:items-end gap-1.5">
                  {f.sugerencias.map((s) => (
                    <button key={s._id} type="button" disabled={!!guardando} onClick={() => vincular(f, [s], { tipo, empresa })}
                      className="text-sm text-left md:text-right bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-100 disabled:opacity-50">
                      Enlazar con {s.nombre} ({s.codigo})<span className="block text-xs">{s.motivo}</span>
                    </button>
                  ))}
                  <button type="button" disabled={!!guardando} onClick={() => setEligiendo({ fila: f, equipos: f.sugerencias, tipo, empresa })} className="text-sm text-blue-600 hover:underline disabled:opacity-50">
                    {guardando === f._id ? "Guardando…" : f.sugerencias.length ? "Elegir otros" : "Elegir del árbol"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {eligiendo && (
        <SelectorActivos empresa={eligiendo.empresa} planta={eligiendo.fila.planta} elegidos={eligiendo.equipos.map((s) => s._id)}
          onClose={() => setEligiendo(null)} onListo={(lista) => vincular(eligiendo.fila, lista, eligiendo)} />
      )}
    </div>
  );
}

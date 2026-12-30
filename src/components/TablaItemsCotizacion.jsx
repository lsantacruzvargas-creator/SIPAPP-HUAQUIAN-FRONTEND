import { useState } from "react";
import SelectorCatalogoServicios from "./SelectorCatalogoServicios";
import ListaSubItems from "./ListaSubItems";
import ConfirmacionAccion from "./ConfirmacionAccion";
import TablaScroll from "./TablaScroll";
import { CeldaOCItem, BotonGenerarOC } from "./detalleShared";
import {
  calcSubtotal, itemVacioServicio, UNIDADES,
  descripcionInvalida, cantidadInvalida, precioInvalido, itemInvalido, equiposDeItem,
} from "../utils/cotizacionItems";

const INP = "border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-300 w-full transition";

// Qué equipos de la cotización cubre un ítem. Sin marcar ninguno, cubre todos.
function EquiposItem({ item, equipos, editable, onCambio }) {
  const propios = equiposDeItem(item, equipos);
  if (!editable) return <p className="mt-1.5 text-xs text-gray-500">Equipos: {propios.length ? equipos.filter((e) => propios.includes(e._id)).map((e) => e.nombre).join(", ") : "todos"}</p>;
  const chip = (activo) => `text-xs rounded-full border px-2 py-0.5 ${activo ? "bg-teal-50 border-teal-300 text-teal-800 font-medium" : "border-gray-200 text-gray-500 hover:bg-gray-50"}`;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label={`Equipos del ítem ${item.descripcion}`}>
      <span className="text-xs text-gray-500">Equipos:</span>
      <button type="button" aria-pressed={!propios.length} onClick={() => onCambio([])} className={chip(!propios.length)}>Todos</button>
      {equipos.map((e) => {
        const marcado = propios.includes(e._id);
        return (
          <button key={e._id} type="button" aria-pressed={marcado} className={chip(marcado)} title={e.codigo}
            onClick={() => onCambio(marcado ? propios.filter((id) => id !== e._id) : [...propios, e._id])}>{e.nombre}</button>
        );
      })}
    </div>
  );
}

// Tabla de Ítems de una Cotización — usada tanto en el modal de detalle
// (DetalleCotizacion.jsx) como en el de creación standalone
// (ModalNuevaCotizacion.jsx). Misma tabla para tipo "venta" y "servicio":
// descripción editable + sub-ítems anidados + catálogo de servicios, y
// (opcionalmente) selección múltiple para "Generar OT".
export default function TablaItemsCotizacion({
  items, onItemsChange,
  tipo, puedeEditar, disabled, intentoGuardar, totalesMostrados,
  seleccionables = false, seleccionados = new Set(), onToggleSeleccion, onGenerarOT, generando = false, onVerOT, onQuitarOT, puedeQuitarOT = false,
  seleccionablesOC = false, seleccionadosOC = new Set(), onToggleSeleccionOC, onGenerarOC, onVerOC,
  puedeVerPrecios = true,
  esFacturado = () => false, ocBloqueada = false, sinAgregar = false, equipos = [],
}) {
  const [catalogoOpen, setCatalogoOpen] = useState(false);
  const [catalogoTarget, setCatalogoTarget] = useState(null); // null = "+ Agregar ítem de plantilla" (fusiona/crea fila); _key = agregar descripción a esa fila puntual
  const [confirmandoQuitarOT, setConfirmandoQuitarOT] = useState(null);

  // `puedeEditar` es el permiso de rol (admin/asistente); `disabled` es un
  // bloqueo por estado del documento (anulado o enviado) que aplica incluso
  // a quien sí tiene el rol. Los campos/acciones de cada fila deben respetar
  // ambos — antes solo revisaban `puedeEditar`, así que una cotización
  // "enviada" seguía siendo editable ítem por ítem pese al `disabled`.
  const editable = puedeEditar && !disabled;
  const puedeAgregar = editable && !sinAgregar;
  // Lo facturado no cambia de monto ni de descripción, ni para Jefatura (el backend responde 400).
  const editableItem = (item) => editable && !esFacturado(item);

  const handleItem = (key, campo, valor) =>
    onItemsChange(items.map(i => (i._key === key ? { ...i, [campo]: valor } : i)));

  const eliminarItem = (key) => onItemsChange(items.filter(i => i._key !== key));

  const agregarSubItem = (key) =>
    onItemsChange(items.map(i =>
      i._key === key
        ? { ...i, subItems: [...(i.subItems || []), { _subKey: Date.now() + Math.random(), texto: "" }] }
        : i
    ));

  const setSubItems = (key, subItems) =>
    onItemsChange(items.map((i) => (i._key === key ? { ...i, subItems } : i)));

  // Si hay una fila puntual como destino (catalogoTarget), el ítem elegido se
  // agrega como descripción de esa fila sin importar su grupo. Si no, se
  // fusiona con la última fila cuando comparte grupo padre, o crea fila nueva.
  const agregarDesdeCatalogo = (grupo, texto) => agregarTextosDesdeCatalogo(grupo, [texto]);

  // Click en el título del grupo (no en un ítem puntual): carga la fila con
  // TODOS los sub-ítems del grupo de una vez, en vez de tener que clickear
  // uno por uno. Misma lógica de fusión/fila nueva/fila destino que un ítem
  // individual — "+ agregar sub ítem" sigue disponible después para sumar
  // más manualmente.
  const agregarGrupoCompleto = (grupo, textos) => agregarTextosDesdeCatalogo(grupo, textos);

  const agregarTextosDesdeCatalogo = (grupo, textos) => {
    const nuevosSubItems = textos.map((texto) => ({ _subKey: Date.now() + Math.random(), texto }));
    if (catalogoTarget) {
      onItemsChange(items.map(it =>
        it._key === catalogoTarget
          ? { ...it, subItems: [...(it.subItems || []), ...nuevosSubItems] }
          : it
      ));
      return;
    }
    const ultimo = items[items.length - 1];
    if (ultimo && ultimo.descripcion === grupo) {
      onItemsChange(items.map((it, i) => (
        i === items.length - 1
          ? { ...it, subItems: [...(it.subItems || []), ...nuevosSubItems] }
          : it
      )));
      return;
    }
    onItemsChange([...items, { ...itemVacioServicio(), descripcion: grupo, subItems: nuevosSubItems }]);
  };

  const abrirCatalogo = (targetKey = null) => {
    setCatalogoTarget(targetKey);
    setCatalogoOpen(true);
  };

  const cerrarCatalogo = () => {
    setCatalogoOpen(false);
    setCatalogoTarget(null);
  };

  const agregarItemManual = () => onItemsChange([...items, itemVacioServicio()]);

  const colsIzquierda = (puedeEditar ? 5 : 4) + (seleccionables ? 1 : 0) + (seleccionablesOC ? 1 : 0);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-5 rounded-full bg-sky-500" />
          <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">
            {tipo === "servicio" ? "Ítems / Servicios" : "Ítems"}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {seleccionablesOC && !ocBloqueada && <BotonGenerarOC cantidad={seleccionadosOC.size} onClick={onGenerarOC} />}
          {seleccionables && seleccionados.size > 0 && (
            <button type="button" onClick={onGenerarOT} disabled={generando}
              className="bg-emerald-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-emerald-700 disabled:opacity-60 transition font-medium">
              {generando ? "Generando…" : `Generar OT de ${seleccionados.size} ítem${seleccionados.size !== 1 ? "s" : ""}`}
            </button>
          )}
          {puedeAgregar && (
            <button type="button" onClick={agregarItemManual}
              className="border border-sky-200 text-sky-700 text-sm px-4 py-2 rounded-lg hover:bg-sky-50 transition font-medium">
              + Agregar ítem manual
            </button>
          )}
          {puedeAgregar && tipo === "servicio" && (
            <button type="button" onClick={() => abrirCatalogo()}
              className="bg-sky-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-sky-700 transition font-medium">
              + Agregar ítem de plantilla
            </button>
          )}
        </div>
      </div>

      {intentoGuardar && items.some(itemInvalido) && (
        <p className="px-6 pt-3 text-xs text-red-500">
          Hay ítems con campos obligatorios sin completar (descripción, cantidad o precio). Corrígelos antes de guardar — resaltados en rojo.
        </p>
      )}

      <TablaScroll className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
            <tr>
              {seleccionables && <th className="px-3 py-3 w-12 text-center">OT</th>}
              {seleccionablesOC && <th className="px-3 py-3 w-12 text-center">OC</th>}
              <th className="px-3 py-3 text-center w-12">Item</th>
              <th className="px-3 py-3 text-left">Descripción *</th>
              <th className="px-3 py-3 text-center w-20">Unidad</th>
              <th className="px-3 py-3 text-center w-24">Cantidad *</th>
              {puedeVerPrecios && <th className="px-3 py-3 text-right w-32">Precio unitario *</th>}
              {puedeVerPrecios && <th className="px-3 py-3 text-right w-32">Precio total</th>}
              {puedeEditar && <th className="px-3 py-3 w-10"><span className="sr-only">Quitar</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={(puedeEditar ? 7 : 6) + (seleccionables ? 1 : 0) + (seleccionablesOC ? 1 : 0) - (puedeVerPrecios ? 0 : 2)} className="px-4 py-8 text-center text-gray-400">
                  Sin ítems agregados{puedeAgregar
                    ? (tipo === "servicio"
                      ? " — usa “+ Agregar ítem manual” para escribir uno o “+ Agregar ítem de plantilla” para elegir del catálogo de servicios."
                      : " — usa “+ Agregar ítem manual” para escribir uno.")
                    : "."}
                </td>
              </tr>
            ) : (
              items.map((item, idx) => (
                <tr key={item._key} className="align-top">
                  {seleccionables && (
                    <td className="px-3 py-3 text-center">
                      {item.otGenerada ? (
                        <div className="flex items-center justify-center gap-1">
                          <button type="button" onClick={() => onVerOT?.(item.otGenerada)}
                            className="text-[11px] font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 hover:bg-emerald-100 transition whitespace-nowrap">
                            {item.otGenerada.numeroOT || item.otGenerada.codigo}
                          </button>
                          {puedeQuitarOT && onQuitarOT && (
                            <button type="button" title="Quitar OT (no se anula, queda sin cotización)"
                              onClick={() => setConfirmandoQuitarOT(idx)}
                              className="text-gray-300 hover:text-red-500 text-sm leading-none transition">
                              ✕
                            </button>
                          )}
                        </div>
                      ) : (
                        <input type="checkbox" checked={seleccionados.has(idx)}
                          onChange={() => onToggleSeleccion?.(idx)} disabled={generando}
                          className="w-4 h-4 rounded border-gray-300 text-sky-600 focus:ring-sky-400" />
                      )}
                    </td>
                  )}
                  {seleccionablesOC && (
                    <CeldaOCItem item={item} idx={idx} seleccionados={seleccionadosOC}
                      onToggle={onToggleSeleccionOC} onVerOC={onVerOC} deshabilitado={ocBloqueada} />
                  )}
                  <td className="px-3 py-3 text-center text-gray-400">{idx + 1}</td>
                  <td className="px-3 py-3">
                    {editableItem(item) ? (
                      <input value={item.descripcion}
                        onChange={(e) => handleItem(item._key, "descripcion", e.target.value)}
                        placeholder="Descripción del ítem"
                        className={`w-full font-semibold text-gray-800 text-xs uppercase tracking-wide border border-transparent rounded px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-sky-300 focus:border-sky-300 ${intentoGuardar && descripcionInvalida(item) ? "border-red-400 ring-1 ring-red-300" : ""}`} />
                    ) : (
                      <p className="font-semibold text-gray-800 text-xs uppercase tracking-wide">
                        {item.descripcion}
                        {esFacturado(item) && <span title="Ítem en una partida facturada: su descripción y montos no se pueden cambiar"
                        className="ml-2 text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-full px-1.5 py-0.5 normal-case tracking-normal">Facturado</span>}
                      </p>
                    )}
                    <ListaSubItems subItems={item.subItems} editable={editable}
                      onChange={(subs) => setSubItems(item._key, subs)} />
                    {editable && (
                      <div className="mt-1.5 flex items-center gap-3">
                        <button type="button" onClick={() => agregarSubItem(item._key)}
                          className="text-xs text-gray-400 hover:text-sky-600 transition">
                          + agregar sub ítem
                        </button>
                        {tipo === "servicio" && (
                          <button type="button" onClick={() => abrirCatalogo(item._key)}
                            className="text-xs text-gray-400 hover:text-sky-600 transition">
                            + elegir del catálogo
                          </button>
                        )}
                      </div>
                    )}
                    {equipos.length > 1 && (
                      <EquiposItem item={item} equipos={equipos} editable={editable} onCambio={(ids) => handleItem(item._key, "activos", ids)} />
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <select value={item.unidad || "und"} disabled={!editable}
                      onChange={(e) => handleItem(item._key, "unidad", e.target.value)}
                      className={`w-full text-center ${editable ? INP : "bg-transparent border-transparent text-sm px-2 py-1"}`}>
                      {UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-3">
                    <input type="number" min="0" step="1" value={item.cantidad} disabled={!editableItem(item)}
                      onChange={(e) => handleItem(item._key, "cantidad", parseFloat(e.target.value) || 0)}
                      className={`w-full text-center ${editableItem(item) ? INP : "bg-transparent border-transparent text-sm px-2 py-1"} ${intentoGuardar && cantidadInvalida(item) ? "border-red-400 ring-1 ring-red-300" : ""}`} />
                  </td>
                  {puedeVerPrecios && (
                    <td className="px-3 py-3">
                      <input type="number" min="0" step="0.01" value={item.precio} disabled={!editableItem(item)}
                        onChange={(e) => handleItem(item._key, "precio", parseFloat(e.target.value) || 0)}
                        className={`w-full text-right ${editableItem(item) ? INP : "bg-transparent border-transparent text-sm px-2 py-1"} ${intentoGuardar && precioInvalido(item) ? "border-red-400 ring-1 ring-red-300" : ""}`} />
                    </td>
                  )}
                  {puedeVerPrecios && (
                    <td className="px-3 py-3 text-right font-medium text-gray-700 tabular-nums">
                      {calcSubtotal(item).toFixed(2)}
                    </td>
                  )}
                  {puedeEditar && (
                    <td className="px-3 py-3 text-center">
                      {editable && (esFacturado(item) ? (
                        <span title="Ítem facturado: no se puede quitar" className="text-gray-300 cursor-not-allowed">🔒</span>
                      ) : item.otGenerada || item.ocGenerada ? (
                        <span title="Tiene OT u OC generada: desvincúlala antes de quitar el ítem"
                          className="text-gray-300 cursor-not-allowed">🔒</span>
                      ) : (
                        <button type="button" onClick={() => eliminarItem(item._key)} aria-label="Quitar ítem"
                          className="text-red-400 hover:text-red-600">✕</button>
                      ))}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
          {items.length > 0 && puedeVerPrecios && (
            <tfoot className="border-t-2 border-gray-200 bg-gray-50">
              <tr>
                <td colSpan={colsIzquierda} className="px-4 py-2 text-right text-xs text-gray-500">Subtotal</td>
                <td className="px-3 py-2 text-right font-medium tabular-nums">{totalesMostrados.subtotal.toFixed(2)}</td>
                {puedeEditar && <td />}
              </tr>
              <tr>
                <td colSpan={colsIzquierda} className="px-4 py-2 text-right text-xs text-gray-500">{totalesMostrados.afectoIgv === false ? "IGV (no afecto)" : "IGV 18%"}</td>
                <td className="px-3 py-2 text-right font-medium tabular-nums">{totalesMostrados.igv.toFixed(2)}</td>
                {puedeEditar && <td />}
              </tr>
              <tr>
                <td colSpan={colsIzquierda} className="px-4 py-2 text-right text-sm font-semibold text-gray-800">Total</td>
                <td className="px-3 py-2 text-right font-bold text-gray-900 text-base tabular-nums">{totalesMostrados.total.toFixed(2)}</td>
                {puedeEditar && <td />}
              </tr>
            </tfoot>
          )}
        </table>
      </TablaScroll>

      {catalogoOpen && (
        <SelectorCatalogoServicios
          onSeleccionar={agregarDesdeCatalogo}
          onSeleccionarGrupo={agregarGrupoCompleto}
          onClose={cerrarCatalogo}
        />
      )}

      {confirmandoQuitarOT != null && (
        <ConfirmacionAccion
          mensaje="¿Quitar el vínculo con esta OT? La OT no se anula, solo queda sin cotización asociada."
          onCancelar={() => setConfirmandoQuitarOT(null)}
          onConfirmar={() => { onQuitarOT(confirmandoQuitarOT); setConfirmandoQuitarOT(null); }}
          textoConfirmar="Quitar vínculo"
        />
      )}
    </div>
  );
}

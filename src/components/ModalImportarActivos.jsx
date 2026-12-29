import { useState } from "react";
import * as XLSX from "xlsx";
import { fetchAuth } from "../utils/fetchAuth";
import { nombreEmpresa } from "../utils/activos";

const COLUMNAS = [
  ["tipo", "Tipo"], ["codigo", "Código"], ["nombre", "Nombre"], ["padre", "Código del padre"], ["planta", "Planta"],
  ["tag", "TAG"], ["marca", "Marca"], ["modelo", "Modelo"], ["serie", "Serie"], ["potencia", "Potencia"], ["criticidad", "Criticidad"],
];

// Todo o nada: el servidor revisa el archivo completo y, con un solo error, no guarda ninguna fila.
export default function ModalImportarActivos({ empresa, onClose, onImportado }) {
  const [archivo, setArchivo] = useState("");
  const [filas, setFilas] = useState([]);
  const [errores, setErrores] = useState([]);
  const [error, setError] = useState("");
  const [importando, setImportando] = useState(false);

  const descargarPlantilla = () => {
    const planta = empresa.plantas[0]?.nombre || "";
    const ws = XLSX.utils.aoa_to_sheet([
      COLUMNAS.map(([, label]) => label),
      ["Nave", "NAV-01", "Nave de envasado", "", planta],
      ["Máquina", "EV-01", "Envasadora 1", "NAV-01", ""],
      ["Equipo", "EV01-VAR", "Variador de faja", "EV-01", "", "", "", "", "", "5.5 kW", "A"],
    ]);
    ws["!cols"] = COLUMNAS.map(() => ({ wch: 18 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Activos");
    XLSX.writeFile(wb, "plantilla-activos.xlsx");
  };

  const leer = async (file) => {
    setError(""); setErrores([]); setFilas([]); setArchivo(file.name);
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
      // blankrows: el número de fila que devuelve el servidor debe coincidir con el del Excel.
      const datos = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "", raw: false, blankrows: true });
      const encabezado = (datos[0] || []).map((h) => String(h).trim().toLowerCase());
      const posicion = COLUMNAS.map(([key, label]) => [key, encabezado.indexOf(label.toLowerCase())]);
      const faltan = COLUMNAS.slice(0, 5).filter((_, i) => posicion[i][1] < 0).map(([, label]) => label);
      if (faltan.length) return setError(`Faltan columnas: ${faltan.join(", ")}. Usa la plantilla.`);
      const cuerpo = datos.slice(1);
      while (cuerpo.length && cuerpo.at(-1).every((c) => !String(c).trim())) cuerpo.pop();
      if (!cuerpo.length) return setError("El archivo no tiene filas de datos.");
      setFilas(cuerpo.map((f) => Object.fromEntries(posicion.map(([key, i]) => [key, i < 0 ? "" : String(f[i] ?? "").trim()]))));
    } catch {
      setError("No se pudo leer el archivo. Verifica que sea un Excel válido.");
    }
  };

  const importar = async () => {
    setImportando(true); setError(""); setErrores([]);
    try {
      const res = await fetchAuth("/activos/importar", { method: "POST", body: JSON.stringify({ empresa: empresa._id, filas }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return onImportado(data.creados);
      setError(data.mensaje || "No se pudo importar.");
      setErrores(data.errores || []);
    } catch {
      setError("Error de conexión con el servidor.");
    }
    setImportando(false);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true"
      aria-label="Importar activos" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-800">Importar activos desde Excel</h3>
          <p className="text-xs text-gray-500 mt-0.5">Se agregan a {nombreEmpresa(empresa)}</p>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <p className="text-sm text-gray-600">
            Cada fila es un activo. En <strong>Código del padre</strong> va el código de donde cuelga. Si va directo en la planta,
            déjalo vacío y escribe la <strong>Planta</strong>.
          </p>
          <button type="button" onClick={descargarPlantilla} className="btn-secondary">Descargar plantilla</button>
          <label className="block border-2 border-dashed border-gray-200 rounded-xl p-6 text-center text-sm text-gray-500 cursor-pointer hover:border-gray-300">
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => { if (e.target.files[0]) leer(e.target.files[0]); e.target.value = ""; }} />
            {archivo ? <><strong className="text-gray-700">{archivo}</strong>{filas.length > 0 && `: ${filas.length} ${filas.length === 1 ? "fila" : "filas"}`}</> : "Haz clic para elegir tu archivo Excel"}
          </label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {errores.length > 0 && (
            <ul className="rounded-xl bg-red-50 border border-red-100 p-3 max-h-48 overflow-y-auto text-xs text-red-700 space-y-1">
              {errores.map((e, i) => <li key={i}><strong>Fila {e.fila}:</strong> {e.motivo}</li>)}
            </ul>
          )}
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="button" onClick={importar} disabled={!filas.length || importando} className="btn-primary disabled:opacity-50">
            {importando ? "Importando…" : "Importar"}
          </button>
        </div>
      </div>
    </div>
  );
}

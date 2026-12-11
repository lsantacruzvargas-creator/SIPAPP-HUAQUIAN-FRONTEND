import { useState } from "react";

const CUADROS_MINIMOS = 2;

const esPdf = (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export default function ModalUnirPdf({ nombre, onClose }) {
  const [archivos, setArchivos] = useState(Array(CUADROS_MINIMOS).fill(null));
  const [uniendo, setUniendo] = useState(false);
  const [error, setError] = useState("");

  const total = archivos.filter(Boolean).length;

  const elegir = (idx, lista) => {
    if (lista.length > 1) return setError("Solo se puede subir 1 PDF por cuadro.");
    const f = lista[0];
    if (!f) return;
    if (!esPdf(f)) return setError("Solo se aceptan archivos PDF.");
    setError("");
    setArchivos((prev) => prev.map((a, i) => (i === idx ? f : a)));
  };

  const eliminar = (idx) => setArchivos((prev) => prev.map((a, i) => (i === idx ? null : a)));
  const agregarCuadro = () => setArchivos((prev) => [...prev, null]);
  const quitarCuadro = (idx) => setArchivos((prev) => prev.filter((_, i) => i !== idx));

  const unirYDescargar = async () => {
    setUniendo(true);
    setError("");
    try {
      const { PDFDocument } = await import("pdf-lib");
      const salida = await PDFDocument.create();
      for (const f of archivos.filter(Boolean)) {
        let doc;
        try {
          doc = await PDFDocument.load(await f.arrayBuffer());
        } catch {
          throw new Error(`No se pudo leer «${f.name}»: está protegido con contraseña o dañado.`);
        }
        const paginas = await salida.copyPages(doc, doc.getPageIndices());
        paginas.forEach((p) => salida.addPage(p));
      }
      const url = URL.createObjectURL(new Blob([await salida.save()], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${nombre}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      onClose();
    } catch (err) {
      setError(err.message);
      setUniendo(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl flex flex-col max-w-full max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <div>
            <h3 className="font-semibold text-gray-800">Unir archivos PDF</h3>
            <p className="text-xs text-gray-400 mt-0.5">Se unen en un solo PDF, en el orden de los cuadros, y se descarga.</p>
          </div>
          <button onClick={onClose} disabled={uniendo} aria-label="Cerrar"
            className="text-gray-400 hover:text-gray-700 text-xl leading-none disabled:opacity-50">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex flex-wrap justify-center gap-4" style={{ maxWidth: 932 }}>
            {archivos.map((archivo, i) => (
              <div key={i}
                style={{ width: 300, height: 200 }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); if (!uniendo) elegir(i, e.dataTransfer.files); }}
                className={`shrink-0 flex flex-col border-2 border-dashed rounded-xl p-3 transition-colors ${archivo ? "border-blue-400 bg-blue-50/40" : "border-gray-300 hover:border-blue-400"}`}>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                  <span className="text-sm font-semibold text-gray-700">Archivo {i + 1}</span>
                  {archivos.length > CUADROS_MINIMOS && (
                    <button type="button" onClick={() => quitarCuadro(i)} disabled={uniendo}
                      aria-label={`Quitar el cuadro Archivo ${i + 1}`} title="Quitar este cuadro"
                      className="ml-auto text-gray-400 hover:text-gray-700 leading-none disabled:opacity-50">✕</button>
                  )}
                </div>
                <div className="flex-1 min-h-0 flex items-center justify-center my-2 text-xs text-center overflow-hidden">
                  {archivo
                    ? <span className="text-gray-700 break-all" title={archivo.name}>{archivo.name}</span>
                    : <span className="text-gray-400">Elige o arrastra aquí el PDF</span>}
                </div>
                <div className="shrink-0 flex items-center justify-between">
                  <label className={`text-xs font-medium text-blue-600 hover:text-blue-800 underline ${uniendo ? "opacity-50 pointer-events-none" : "cursor-pointer"}`}>
                    <input type="file" accept="application/pdf" className="hidden" disabled={uniendo}
                      onChange={(e) => { elegir(i, e.target.files); e.target.value = ""; }} />
                    {archivo ? "Cambiar PDF" : "Elegir PDF"}
                  </label>
                  <button type="button" onClick={() => eliminar(i)} disabled={uniendo || !archivo}
                    className="text-xs font-medium border border-red-200 text-red-600 px-3 py-1 rounded-lg hover:bg-red-50 transition disabled:border-gray-200 disabled:text-gray-300 disabled:hover:bg-transparent disabled:cursor-not-allowed">
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
            <button type="button" onClick={agregarCuadro} disabled={uniendo}
              style={{ width: 300, height: 200 }}
              className="shrink-0 flex flex-col items-center justify-center gap-1 border-2 border-dashed border-gray-200 rounded-xl text-gray-400 hover:border-blue-400 hover:text-blue-600 transition-colors disabled:opacity-50">
              <span className="text-3xl leading-none">+</span>
              <span className="text-sm font-medium">Agregar archivo {archivos.length + 1}</span>
            </button>
          </div>

          {error && <p className="text-sm text-red-600 mt-4">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
          <button type="button" onClick={onClose} disabled={uniendo}
            className="text-sm text-gray-500 hover:text-gray-800 transition disabled:opacity-50">
            Cancelar
          </button>
          <button type="button" onClick={unirYDescargar} disabled={uniendo || total < 2}
            className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium">
            {uniendo ? "Uniendo…" : `Unir y descargar (${total})`}
          </button>
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect, useCallback, useRef } from "react";
import { fetchAuth, mensajeError } from "../utils/fetchAuth";
import { useIa } from "../context/IaContext";
import ConsultaManuales from "../components/ConsultaManuales";
import BibliotecaManuales from "../components/BibliotecaManuales";

const PESTANAS = [
  { id: "consultar", etiqueta: "Consultar" },
  { id: "biblioteca", etiqueta: "Biblioteca" },
];

export default function Manuales() {
  const { disponible, cargando: cargandoIa } = useIa();
  const [pestana, setPestana] = useState("consultar");
  const [biblioteca, setBiblioteca] = useState({ manuales: [], cargando: true, error: "" });
  const peticion = useRef(0);

  // Devuelve la promesa para que una pestaña pueda esperar a la lista nueva; una respuesta vieja no pisa a una más reciente.
  const recargar = useCallback(async () => {
    const mia = ++peticion.current;
    let siguiente;
    try {
      const res = await fetchAuth("/ia/manuales");
      siguiente = res.ok
        ? { manuales: (await res.json()).manuales ?? [], cargando: false, error: "" }
        : { manuales: [], cargando: false, error: await mensajeError(res, "No se pudo cargar la biblioteca.") };
    } catch {
      siguiente = { manuales: [], cargando: false, error: "No se pudo cargar la biblioteca." };
    }
    if (mia !== peticion.current) return;
    setBiblioteca((previo) => (siguiente.error ? { ...siguiente, manuales: previo.manuales } : siguiente));
  }, []);

  useEffect(() => {
    if (disponible) recargar();
  }, [disponible, recargar]);

  if (!disponible) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        {!cargandoIa && (
          <p className="text-sm text-gray-500">La consulta de manuales no está disponible en este momento.</p>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-800">Manuales</h1>
        <p className="text-sm text-gray-400 mt-0.5">Consulta la documentación técnica y administra la biblioteca de PDF</p>
      </div>

      <div className="flex border-b border-gray-200 gap-1">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={pestana === p.id}
            onClick={() => setPestana(p.id)}
            className={`px-5 py-2.5 text-sm font-medium transition border-b-2 -mb-px ${
              pestana === p.id
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {p.etiqueta}
          </button>
        ))}
      </div>

      {/* Ocultas en vez de desmontadas: cambiar de pestaña no corta una respuesta que se está redactando, y la
          Biblioteca sigue sondeando un documento en proceso, así Consultar lo ofrece en cuanto queda listo. */}
      <div hidden={pestana !== "consultar"}>
        <ConsultaManuales manuales={biblioteca.manuales} cargando={biblioteca.cargando} error={biblioteca.error} />
      </div>
      <div hidden={pestana !== "biblioteca"}>
        <BibliotecaManuales manuales={biblioteca.manuales} cargando={biblioteca.cargando} error={biblioteca.error}
          recargar={recargar} />
      </div>
    </div>
  );
}

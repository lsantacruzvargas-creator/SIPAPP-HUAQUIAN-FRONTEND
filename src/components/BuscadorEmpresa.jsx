import { useId, useState } from "react";
import { nombreEmpresa, sinTildes } from "../utils/activos";

// Campo para elegir una empresa escribiendo parte de su nombre, razón social o RUC.
// Salir sin elegir deja la que estaba.
export default function BuscadorEmpresa({ empresas, valor, onElegir }) {
  const id = useId();
  const [texto, setTexto] = useState(null); // null: cerrado
  const [indice, setIndice] = useState(0);

  const abierto = texto !== null;
  const nombre = nombreEmpresa(empresas.find((e) => e._id === valor));
  const q = sinTildes(texto).trim();
  const opciones = empresas.filter((e) => [e.alias, e.razonSocial, e.ruc].some((v) => sinTildes(v).includes(q)));

  const mover = (i) => {
    setIndice(i);
    document.getElementById(`${id}-${i}`)?.scrollIntoView({ block: "nearest" });
  };
  const elegir = (e) => { setTexto(null); if (e._id !== valor) onElegir(e._id); };
  const abrir = () => { if (!abierto) { setTexto(""); setIndice(0); } };
  const tecla = (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      if (!abierto) abrir();
      else if (opciones.length) mover((indice + (ev.key === "ArrowDown" ? 1 : -1) + opciones.length) % opciones.length);
    } else if (ev.key === "Enter" && abierto) {
      ev.preventDefault();
      if (opciones[indice]) elegir(opciones[indice]);
    } else if (ev.key === "Escape" && abierto) {
      ev.stopPropagation();
      setTexto(null);
    }
  };

  return (
    <div className="relative">
      <label htmlFor={id} className="text-xs text-gray-500 block mb-1">Empresa</label>
      <input id={id} role="combobox" aria-expanded={abierto} aria-controls={`${id}-lista`} aria-autocomplete="list" autoComplete="off"
        aria-activedescendant={abierto && opciones[indice] ? `${id}-${indice}` : undefined}
        value={abierto ? texto : nombre} placeholder={abierto && nombre ? nombre : "Escribe el nombre o RUC"}
        onFocus={abrir} onClick={abrir} onBlur={() => setTexto(null)} onKeyDown={tecla}
        onChange={(e) => { setTexto(e.target.value); setIndice(0); }}
        className="input-field pr-9" />
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2"
        className="pointer-events-none absolute right-3 bottom-3 w-4 h-4 text-gray-500"><path d="M5 8l5 5 5-5" /></svg>
      {abierto && (
        <ul id={`${id}-lista`} role="listbox" aria-label="Empresas" onMouseDown={(e) => e.preventDefault()}
          className="absolute z-20 left-0 right-0 top-full mt-1 max-h-72 overflow-y-auto bg-white border border-gray-200 rounded-lg shadow-lg py-1">
          {opciones.map((e, i) => (
            <li key={e._id} id={`${id}-${i}`} role="option" aria-selected={e._id === valor} onClick={() => elegir(e)}
              className={`px-3 py-2 text-sm text-gray-800 cursor-pointer ${i === indice ? "bg-gray-100" : "hover:bg-gray-50"} ${e._id === valor ? "font-semibold" : ""}`}>
              {nombreEmpresa(e)}
            </li>
          ))}
          {opciones.length === 0 && <li role="presentation" className="px-3 py-2 text-sm text-gray-500">{q ? "Ninguna empresa coincide." : "No hay empresas para mostrar."}</li>}
        </ul>
      )}
    </div>
  );
}

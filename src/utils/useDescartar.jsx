import { useEffect, useRef, useState } from "react";
import ConfirmacionAccion from "../components/ConfirmacionAccion";

// Si los valores de un formulario difieren de los que tenía al abrirse.
export function useCambios(valores) {
  const actual = JSON.stringify(valores);
  const [inicial] = useState(actual);
  return actual !== inicial;
}

// Pregunta antes de cerrar un formulario con cambios. `cerrar` reemplaza a `onClose` en Esc, ✕ y
// Cancelar; `dialogo` se pone dentro de la ventana, fuera de su <form>. `ventana`: ref del role="dialog".
export function useDescartar(sucio, onClose) {
  const [preguntando, setPreguntando] = useState(false);
  const ventana = useRef(null);
  const cerrar = () => (sucio ? setPreguntando(true) : onClose());

  // Al desaparecer o deshabilitarse el botón enfocado, el foco cae en <body> y el Esc no pasa por la
  // ventana: lo atiende la que está encima de todas.
  useEffect(() => {
    const alPulsar = (e) => {
      if (e.key !== "Escape" || e.target !== document.body) return;
      if ([...document.querySelectorAll("[role=dialog], [role=alertdialog]")].at(-1) === ventana.current) cerrar();
    };
    document.addEventListener("keydown", alPulsar);
    return () => document.removeEventListener("keydown", alPulsar);
  });
  return {
    cerrar,
    ventana,
    dialogo: preguntando && (
      <ConfirmacionAccion mensaje="Hay cambios sin guardar. Si sales, se pierden." textoConfirmar="Descartar" textoCancelar="Seguir editando"
        onCancelar={() => setPreguntando(false)} onConfirmar={onClose} />
    ),
  };
}

import { useState } from "react";
import ConfirmacionAccion from "../components/ConfirmacionAccion";
import { useEscapeSuelto } from "./useEscapeSuelto";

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
  const cerrar = () => (sucio ? setPreguntando(true) : onClose());
  const ventana = useEscapeSuelto(cerrar);
  return {
    cerrar,
    ventana,
    dialogo: preguntando && (
      <ConfirmacionAccion mensaje="Hay cambios sin guardar. Si sales, se pierden." textoConfirmar="Descartar" textoCancelar="Seguir editando"
        onCancelar={() => setPreguntando(false)} onConfirmar={onClose} />
    ),
  };
}

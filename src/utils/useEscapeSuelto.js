import { useEffect, useRef } from "react";

// Al desaparecer o deshabilitarse el botón enfocado, o al hacer clic en un texto, el foco cae en <body> y
// Esc no pasa por la ventana. Lo atiende la que está encima de todas. Devuelve la ref de su role="dialog".
export function useEscapeSuelto(alEscapar) {
  const ventana = useRef(null);
  useEffect(() => {
    const alPulsar = (e) => {
      if (e.key !== "Escape" || e.target !== document.body) return;
      if ([...document.querySelectorAll("[role=dialog], [role=alertdialog]")].at(-1) === ventana.current) alEscapar();
    };
    document.addEventListener("keydown", alPulsar);
    return () => document.removeEventListener("keydown", alPulsar);
  });
  return ventana;
}

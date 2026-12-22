import { useEffect, useEffectEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// El panel del asistente navega con `state: { abrirDocumento: id }`. Se consume una sola vez y se quita
// del historial para que recargar o volver atrás no reabra el detalle; el resto del state se conserva.
// Depende del id y no del montaje: si el usuario ya está en la lista, solo cambia el state.
export function useAbrirDocumento(cargado, abrir) {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const id = state?.abrirDocumento;

  const consumir = useEffectEvent(() => {
    const resto = { ...state };
    delete resto.abrirDocumento;
    navigate(pathname, { replace: true, state: resto });
    abrir(id);
  });

  useEffect(() => {
    if (cargado && id) consumir();
  }, [cargado, id]);
}

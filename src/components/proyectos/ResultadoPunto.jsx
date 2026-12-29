import { RESULTADOS } from "../../utils/proyectos";

const COLOR = { conforme: "bg-green-50 text-green-700", no_conforme: "bg-red-50 text-red-700", no_aplica: "bg-gray-100 text-gray-600" };

export default function ResultadoPunto({ resultado }) {
  return <span className={`self-start shrink-0 px-2.5 py-0.5 rounded-full text-xs font-medium ${COLOR[resultado] || "bg-gray-100 text-gray-600"}`}>{RESULTADOS[resultado] || "Sin resultado"}</span>;
}

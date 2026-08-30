import { Link } from "react-router-dom";
import {
  ArrowRight,
  FileSpreadsheet,
  Lightbulb,
  Settings2,
  Sparkles,
} from "lucide-react";
import { useSesion } from "../../contexto/SesionContexto";

// Resumen del negocio. Vacio hasta que se carguen datos (Semana 5 del Mes 2).
// Cuando haya datos, mostrara pocos indicadores y, sobre todo, "hallazgos":
// frases accionables, no cifras de adorno.
export function Panel() {
  const { negocioActivo, negocios, elegirNegocio } = useSesion();

  if (negocios.length === 0) {
    return (
      <div className="tarjeta-guia mx-auto max-w-md p-8 text-center">
        <h1 className="titulo-pagina">Crea tu primer negocio</h1>
        <p className="sub-pagina mx-auto max-w-[34ch]">
          Necesitas un negocio para empezar a cargar datos y ver su resumen.
        </p>
        <Link to="/negocios" className="boton boton-primario mt-5">
          Ir a negocios
        </Link>
      </div>
    );
  }

  // Hay negocios pero ninguno elegido: la persona debe escoger uno.
  if (!negocioActivo) {
    return (
      <section className="flex flex-col gap-4">
        <div>
          <h1 className="titulo-pagina">Elige un negocio</h1>
          <p className="sub-pagina">
            Selecciona cual quieres ver. Podras cambiar desde la barra superior.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {negocios.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => elegirNegocio(n.id)}
              className="tarjeta-accion flex items-center gap-3 p-4 text-left"
            >
              <span className="min-w-0 flex-1 truncate font-semibold">
                {n.nombre}
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-[var(--texto-debil)]"
                strokeWidth={1.75}
              />
            </button>
          ))}
        </div>
      </section>
    );
  }

  const ejemplos = [
    "El 70 % de tu ganancia viene de 4 productos.",
    "Las tardes de martes venden un 40 % menos.",
    "Dos promociones se estan vendiendo a perdida.",
  ];

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo-pagina">Resumen de {negocioActivo.nombre}</h1>
        <Link
          to={`/negocios/${negocioActivo.id}`}
          className="inline-flex items-center gap-1.5 text-[0.83rem] font-medium text-[var(--texto-tenue)] transition-colors hover:text-[var(--texto)]"
        >
          <Settings2 className="size-4" strokeWidth={1.75} />
          Editar negocio
        </Link>
      </div>

      {/* estado vacio, unico mensaje */}
      <div className="tarjeta flex flex-col items-center gap-4 px-6 py-12 text-center">
        <span className="insignia">
          <FileSpreadsheet className="size-5" strokeWidth={1.75} />
        </span>
        <div>
          <h2 className="text-[1.15rem] font-semibold">Todavia no hay datos</h2>
          <p className="mx-auto mt-1.5 max-w-[46ch] text-[0.92rem] text-[var(--texto-tenue)]">
            Cuando puedas subir un archivo de ventas en Excel o CSV, aqui veras
            tus ingresos, tu margen y en que productos ganas o pierdes.
          </p>
        </div>
        <span className="chip chip-acento">
          La carga de archivos llega en la Semana 5
        </span>
      </div>

      {/* que vas a ver: hallazgos, no cifras obvias */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Lightbulb className="size-4 text-[var(--acento)]" strokeWidth={1.75} />
          <span className="text-sm font-semibold">
            Ejemplos de hallazgos que veras aqui
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {ejemplos.map((t) => (
            <div
              key={t}
              className="tarjeta flex flex-col gap-2 p-4 text-[0.9rem] text-[var(--texto-tenue)]"
            >
              <Sparkles
                className="size-4 text-[var(--texto-debil)]"
                strokeWidth={1.75}
              />
              {t}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

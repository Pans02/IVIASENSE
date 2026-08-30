import { Link } from "react-router-dom";
import { FileSpreadsheet, Lightbulb, Plus, Sparkles } from "lucide-react";
import { useSesion } from "../../contexto/SesionContexto";

// Resumen del negocio. Vacio hasta que se carguen datos (Semana 5 del Mes 2).
// Cuando haya datos, mostrara pocos indicadores y, sobre todo, "hallazgos":
// frases accionables, no cifras de adorno.
export function Panel() {
  const { negocioActivo, negocios } = useSesion();

  if (negocios.length === 0) {
    return (
      <div className="tarjeta-guia mx-auto max-w-md p-8 text-center">
        <span className="insignia mx-auto">
          <Plus className="size-5" strokeWidth={1.75} />
        </span>
        <h1 className="titulo-pagina mt-4">Crea tu primer negocio</h1>
        <p className="sub-pagina mx-auto max-w-[34ch]">
          Necesitas un negocio para empezar a cargar datos y ver su resumen.
        </p>
        <Link to="/negocios" className="boton boton-primario mt-5">
          Crear negocio
        </Link>
      </div>
    );
  }

  const ejemplos = [
    "El 70 % de tu ganancia viene de 4 productos.",
    "Las tardes de martes venden un 40 % menos.",
    "Dos promociones se estan vendiendo a perdida.",
  ];

  return (
    <section className="flex flex-col gap-7">
      <div>
        <h1 className="titulo-pagina">
          Resumen{negocioActivo ? ` · ${negocioActivo.nombre}` : ""}
        </h1>
        <p className="sub-pagina">
          Aqui veras lo esencial de tu negocio en cuanto cargues tus ventas.
        </p>
      </div>

      {/* estado vacio, sin repeticiones */}
      <div className="tarjeta flex flex-col items-center gap-4 px-6 py-12 text-center">
        <span className="insignia">
          <FileSpreadsheet className="size-5" strokeWidth={1.75} />
        </span>
        <div>
          <h2 className="text-[1.15rem] font-semibold">Todavia no hay datos</h2>
          <p className="mx-auto mt-1.5 max-w-[46ch] text-[0.92rem] text-[var(--texto-tenue)]">
            Sube un archivo de ventas en Excel o CSV. En segundos tendras tus
            ingresos, tu margen y en que productos ganas o pierdes.
          </p>
        </div>
        <button
          type="button"
          disabled
          className="boton boton-primario"
          title="Disponible en la Semana 5"
        >
          <Plus className="size-4" strokeWidth={2} />
          Subir datos
        </button>
        <span className="chip chip-acento">Carga de archivos · Semana 5</span>
      </div>

      {/* que vas a ver: hallazgos, no cifras obvias */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Lightbulb
            className="size-4 text-[var(--acento)]"
            strokeWidth={1.75}
          />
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

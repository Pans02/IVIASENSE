import { Link } from "react-router-dom";
import { useSesion } from "../../contexto/SesionContexto";

// Panel vacio. En el Mes 2 se llena con indicadores reales (ingresos, margenes,
// productos, tendencias) a partir de los datos que cargue el negocio.
export function Panel() {
  const { negocioActivo, negocios } = useSesion();

  if (negocios.length === 0) {
    return (
      <div className="tarjeta-guia flex flex-col items-center gap-2 px-6 py-14 text-center">
        <p className="text-[0.9rem] text-[var(--texto-tenue)]">
          Primero crea un negocio.
        </p>
        <Link to="/negocios" className="eyebrow hover:text-[var(--acento)]">
          Ir a mis negocios
        </Link>
      </div>
    );
  }

  const indicadores = [
    { label: "Ingresos", nota: "sin datos" },
    { label: "Margen bruto", nota: "sin datos" },
    { label: "Unidades", nota: "sin datos" },
    { label: "Ticket medio", nota: "sin datos" },
  ];

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="titulo-pagina">Panel</h1>
        {negocioActivo && <span className="chip">{negocioActivo.nombre}</span>}
      </div>
      <p className="sub-pagina -mt-4">
        Sin datos cargados. Sube tus ventas para ver los indicadores y las
        tendencias.
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {indicadores.map((k) => (
          <div key={k.label} className="tarjeta stat">
            <span className="stat-label">{k.label}</span>
            <span className="stat-valor vacio">—</span>
            <span className="stat-nota">{k.nota}</span>
          </div>
        ))}
      </div>

      <div className="tarjeta flex flex-col gap-4 p-5">
        <div className="eyebrow">Ventas por mes</div>
        <div className="relative flex h-40 flex-col items-center justify-center">
          <svg
            className="absolute inset-x-0 bottom-6 w-full opacity-40"
            height="88"
            viewBox="0 0 400 88"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0 74 L57 60 L114 66 L171 42 L228 50 L285 28 L342 36 L400 18"
              fill="none"
              stroke="var(--borde-fuerte)"
              strokeWidth="1.25"
              strokeDasharray="2 6"
              strokeLinecap="round"
            />
          </svg>
          <span className="eyebrow relative">Sin datos</span>
          <span className="relative mt-1.5 text-[0.78rem] text-[var(--texto-debil)]">
            Disponible cuando cargues un archivo (Mes 2)
          </span>
        </div>
      </div>
    </section>
  );
}

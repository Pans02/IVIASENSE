import { Link } from "react-router-dom";
import { BarChart3, TrendingUp, Package, AlertCircle } from "lucide-react";
import { useSesion } from "../../contexto/SesionContexto";

// Panel vacio. En el Mes 2 se llena con indicadores reales (ingresos, gastos,
// productos, tendencias) a partir de los datos que cargue el negocio.
export function Panel() {
  const { negocioActivo, negocios } = useSesion();

  if (negocios.length === 0) {
    return (
      <div className="rounded-[var(--radius-tarjeta)] border border-dashed border-[var(--borde)] p-10 text-center opacity-70">
        <p>Primero crea un negocio.</p>
        <Link to="/negocios" className="text-sm font-medium text-marca-500">
          Ir a mis negocios
        </Link>
      </div>
    );
  }

  const tarjetas = [
    { icono: TrendingUp, titulo: "Ingresos", nota: "Disponible en el Mes 2" },
    { icono: BarChart3, titulo: "Ganancia / perdida", nota: "Disponible en el Mes 2" },
    { icono: Package, titulo: "Productos", nota: "Disponible en el Mes 2" },
    { icono: AlertCircle, titulo: "Alertas", nota: "Disponible en el Mes 2" },
  ];

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">
          Panel {negocioActivo ? `— ${negocioActivo.nombre}` : ""}
        </h1>
        <p className="text-sm opacity-70">
          Aun no hay datos cargados. Cuando subas tus ventas veras aqui los
          indicadores.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tarjetas.map((t) => (
          <div
            key={t.titulo}
            className="rounded-[var(--radius-tarjeta)] border border-[var(--borde)] bg-[var(--superficie)] p-5 shadow-sm"
          >
            <t.icono className="size-5 text-marca-500" />
            <h3 className="mt-3 font-semibold">{t.titulo}</h3>
            <p className="mt-1 text-sm opacity-50">{t.nota}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// Politica de privacidad. Pagina publica, enlazada desde el registro.
// Redactada segun la Ley 19.628 y la Ley 21.719 de Chile. Requiere revision
// legal antes de un uso real en produccion.

import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useT } from "../../i18n/contexto";
import { SelectorIdioma } from "../../componentes/SelectorIdioma";

function Apartado({
  titulo,
  parrafos,
  lista,
}: {
  titulo: string;
  parrafos?: readonly string[];
  lista?: readonly string[];
}) {
  return (
    <section className="mt-8">
      <h2 className="text-[1.05rem] font-semibold">{titulo}</h2>
      <div className="mt-2 space-y-2 text-[0.92rem] text-[var(--texto-tenue)]">
        {lista && (
          <ul className="list-disc space-y-1 pl-5">
            {lista.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
        {parrafos?.map((p) => <p key={p}>{p}</p>)}
      </div>
    </section>
  );
}

export function Privacidad() {
  const t = useT();

  return (
    <main className="mx-auto max-w-[46rem] px-6 py-14">
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-[var(--texto-debil)] hover:text-[var(--texto)]"
        >
          <ArrowLeft className="size-3.5" strokeWidth={2} />
          {t.acceso.volverInicio}
        </Link>
        <SelectorIdioma />
      </div>

      <h1 className="titulo-pagina mt-5 text-[1.6rem]">{t.privacidad.titulo}</h1>
      <p className="sub-pagina">{t.privacidad.subtitulo}</p>

      {t.privacidad.apartados.map((a) => (
        <Apartado key={a.titulo} titulo={a.titulo} parrafos={a.parrafos} lista={a.lista} />
      ))}

      <p className="mt-10 text-[0.8rem] text-[var(--texto-debil)]">
        {t.privacidad.piePagina}
      </p>
    </main>
  );
}

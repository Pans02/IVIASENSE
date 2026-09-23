// Glosario de palabras basicas de negocio y finanzas, en lenguaje simple.
// Pagina de referencia: la idea es que el usuario nunca necesite usarla (el
// resto de la app -panel, hallazgos, chat- ya evita jerga a proposito), pero
// esta disponible por si alguna palabra puntual no se entiende.

import { useT } from "../../i18n/contexto";

export function Glosario() {
  const t = useT();

  return (
    <section className="mx-auto flex max-w-[46rem] flex-col gap-7">
      <div>
        <h1 className="titulo-pagina">{t.glosario.titulo}</h1>
        <p className="sub-pagina">{t.glosario.subtitulo}</p>
      </div>

      {t.glosario.categorias.map((categoria) => (
        <div key={categoria.titulo} className="flex flex-col gap-3">
          <h2 className="text-[0.8rem] font-semibold uppercase tracking-wide text-[var(--texto-debil)]">
            {categoria.titulo}
          </h2>
          <div className="tarjeta divide-y divide-[var(--borde)] overflow-hidden p-0">
            {categoria.terminos.map((termino) => (
              <div
                key={termino.palabra}
                className="flex flex-col gap-1 p-4 sm:flex-row sm:items-baseline sm:gap-5"
              >
                <span className="w-full shrink-0 font-semibold sm:w-44">
                  {termino.palabra}
                </span>
                <span className="text-[0.9rem] text-[var(--texto-tenue)]">
                  {termino.definicion}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

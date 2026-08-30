// Ver, editar o eliminar un negocio.

import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2 } from "lucide-react";
import type { DatosNegocio, NegocioResumen } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { FormularioNegocio } from "../../componentes/FormularioNegocio";
import { Cargando } from "../../componentes/Cargando";
import { Aviso } from "../../componentes/Formulario";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

export function ConfigNegocio() {
  const { idNegocio = "" } = useParams();
  const { recargarNegocios, elegirNegocio, negocioActivo } = useSesion();
  const navegar = useNavigate();

  const [negocio, setNegocio] = useState<NegocioResumen | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setNegocio(await pedir<NegocioResumen>(`/negocios/${idNegocio}`));
    } catch (err) {
      setError(err instanceof ErrorPeticion ? err.message : "No se pudo cargar");
    }
  }, [idNegocio]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function guardar(datos: DatosNegocio) {
    setOk(null);
    const actualizado = await pedir<NegocioResumen>(`/negocios/${idNegocio}`, {
      method: "PATCH",
      body: JSON.stringify(datos),
    });
    setNegocio(actualizado);
    await recargarNegocios();
    setOk("Cambios guardados");
  }

  async function eliminar() {
    setError(null);
    try {
      await pedir<void>(`/negocios/${idNegocio}`, { method: "DELETE" });
      if (negocioActivo?.id === idNegocio) elegirNegocio("");
      await recargarNegocios();
      navegar("/negocios", { replace: true });
    } catch (err) {
      setError(err instanceof ErrorPeticion ? err.message : "No se pudo eliminar");
    }
  }

  if (!negocio && !error) return <Cargando texto="Cargando negocio..." />;

  return (
    <section className="mx-auto flex max-w-[42rem] flex-col gap-5">
      <div>
        <Link
          to="/negocios"
          className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-[var(--texto-debil)] transition-colors hover:text-[var(--texto)]"
        >
          <ArrowLeft className="size-3.5" strokeWidth={2} />
          Negocios
        </Link>
        <h1 className="titulo-pagina mt-3">{negocio?.nombre ?? "Negocio"}</h1>
        <p className="sub-pagina">Edita la informacion o elimina el negocio.</p>
      </div>

      <Aviso texto={error} />

      {negocio && (
        <>
          <div className="tarjeta p-5">
            {ok && (
              <p className="mb-4 rounded-lg border border-[color-mix(in_srgb,var(--positivo)_30%,var(--borde))] bg-[color-mix(in_srgb,var(--positivo)_8%,var(--superficie))] px-3 py-2 text-[0.83rem] text-[var(--positivo)]">
                {ok}
              </p>
            )}
            <FormularioNegocio
              inicial={negocio}
              textoBoton="Guardar cambios"
              onGuardar={guardar}
            />
          </div>

          <div className="tarjeta border-[color-mix(in_srgb,var(--negativo)_35%,var(--borde))] p-5">
            <h2 className="text-[1rem] font-semibold">Eliminar este negocio</h2>
            <p className="mt-1 text-[0.85rem] text-[var(--texto-tenue)]">
              Se borran el negocio, sus datos y su historial. No se puede
              deshacer.
            </p>
            <label className="mt-3 flex items-center gap-2.5 text-[0.85rem] text-[var(--texto-tenue)]">
              <input
                type="checkbox"
                className="size-4 accent-[var(--negativo)]"
                checked={confirmar}
                onChange={(e) => setConfirmar(e.target.checked)}
              />
              Entiendo que esta accion es permanente.
            </label>
            <button
              type="button"
              disabled={!confirmar}
              onClick={eliminar}
              className="boton mt-3 border-[var(--negativo)] text-[var(--negativo)] transition-colors hover:bg-[color-mix(in_srgb,var(--negativo)_10%,#fff)] disabled:opacity-50"
            >
              <Trash2 className="size-4" strokeWidth={1.75} />
              Eliminar negocio
            </button>
          </div>
        </>
      )}
    </section>
  );
}

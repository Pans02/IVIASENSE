// Ver, editar o eliminar un negocio.

import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Trash2 } from "lucide-react";
import type { DatosNegocio, NegocioResumen } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { useT } from "../../i18n/contexto";
import { FormularioNegocio } from "../../componentes/FormularioNegocio";
import { Cargando } from "../../componentes/Cargando";
import { Aviso, Boton } from "../../componentes/Formulario";
import { useNotificaciones } from "../../componentes/Notificaciones";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

export function ConfigNegocio() {
  const { idNegocio = "" } = useParams();
  const { recargarNegocios, elegirNegocio, negocioActivo } = useSesion();
  const navegar = useNavigate();
  const { notificar } = useNotificaciones();
  const t = useT();

  const [negocio, setNegocio] = useState<NegocioResumen | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setNegocio(await pedir<NegocioResumen>(`/negocios/${idNegocio}`));
    } catch (err) {
      setError(err instanceof ErrorPeticion ? err.message : t.negocios.noSePudoCargar);
    }
  }, [idNegocio]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function guardar(datos: DatosNegocio) {
    const actualizado = await pedir<NegocioResumen>(`/negocios/${idNegocio}`, {
      method: "PATCH",
      body: JSON.stringify(datos),
    });
    setNegocio(actualizado);
    await recargarNegocios();
    notificar("exito", t.negocios.cambiosGuardados);
  }

  async function eliminar() {
    setError(null);
    setEliminando(true);
    try {
      await pedir<void>(`/negocios/${idNegocio}`, { method: "DELETE" });
      if (negocioActivo?.id === idNegocio) elegirNegocio("");
      await recargarNegocios();
      notificar("info", t.negocios.eliminadoInfo(negocio?.nombre ?? ""));
      navegar("/negocios", { replace: true });
    } catch (err) {
      setEliminando(false);
      setError(err instanceof ErrorPeticion ? err.message : t.negocios.noSePudoEliminar);
    }
  }

  if (!negocio && !error) return <Cargando texto={t.comun.cargando} />;

  return (
    <section className="mx-auto flex max-w-[42rem] flex-col gap-5">
      <div>
        <Link
          to="/negocios"
          className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-[var(--texto-debil)] transition-colors hover:text-[var(--texto)]"
        >
          <ArrowLeft className="size-3.5" strokeWidth={2} />
          {t.nav.negocios}
        </Link>
        <h1 className="titulo-pagina mt-3">{negocio?.nombre ?? t.negocios.tituloLista}</h1>
        <p className="sub-pagina">{t.negocios.editaOElimina}</p>
      </div>

      <Aviso texto={error} />

      {negocio && (
        <>
          <div className="tarjeta p-5">
            <FormularioNegocio
              inicial={negocio}
              textoBoton={t.cuenta.guardarCambios}
              onGuardar={guardar}
            />
          </div>

          <div className="tarjeta border-[color-mix(in_srgb,var(--negativo)_35%,var(--borde))] p-5">
            <h2 className="text-[1rem] font-semibold">{t.negocios.eliminarEsteNegocio}</h2>
            <p className="mt-1 text-[0.85rem] text-[var(--texto-tenue)]">
              {t.negocios.seBorraNegocio}
            </p>
            <label className="mt-3 flex items-center gap-2.5 text-[0.85rem] text-[var(--texto-tenue)]">
              <input
                type="checkbox"
                className="size-4 accent-[var(--negativo)]"
                checked={confirmar}
                onChange={(e) => setConfirmar(e.target.checked)}
              />
              {t.comun.accionPermanente}
            </label>
            <Boton
              type="button"
              disabled={!confirmar}
              onClick={eliminar}
              cargando={eliminando}
              textoCargando={t.negocios.eliminando}
              className="mt-3 border-[var(--negativo)] text-[var(--negativo)] hover:bg-[color-mix(in_srgb,var(--negativo)_10%,#fff)]"
              variante="secundario"
            >
              <Trash2 className="size-4" strokeWidth={1.75} />
              {t.negocios.eliminarNegocioBoton}
            </Boton>
          </div>
        </>
      )}
    </section>
  );
}

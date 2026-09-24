import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { useSesion } from "../../contexto/SesionContexto";
import { useT } from "../../i18n/contexto";
import { SelectorIdioma } from "../../componentes/SelectorIdioma";
import { Aviso, Boton, Campo } from "../../componentes/Formulario";
import { ErrorPeticion } from "../../utilidades/cliente-api";

export function IniciarSesion() {
  const { iniciarSesion } = useSesion();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const t = useT();
  const destino =
    (ubicacion.state as { desde?: string } | null)?.desde ?? "/negocios";

  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [codigo, setCodigo] = useState("");
  const [pide2fa, setPide2fa] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      await iniciarSesion(correo, clave, pide2fa ? codigo : undefined);
      navegar(destino, { replace: true });
    } catch (err) {
      if (err instanceof ErrorPeticion && err.codigo === "requiere_2fa") {
        setPide2fa(true);
        setError(null);
      } else {
        setError(
          err instanceof ErrorPeticion ? err.message : t.acceso.noSePudoIniciar,
        );
      }
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 py-16">
      <div className="malla" aria-hidden="true" />
      <div className="absolute right-4 top-4 z-10">
        <SelectorIdioma />
      </div>
      <div className="relative w-full max-w-[22rem]">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-[var(--texto-debil)] hover:text-[var(--texto)]"
        >
          <ArrowLeft className="size-3.5" strokeWidth={2} />
          {t.acceso.volverInicio}
        </Link>

        <div className="mt-5">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo-iviasense.png"
              alt=""
              className="size-10 rounded-xl shadow-[var(--sombra-1)]"
            />
            <span className="marca text-[0.9rem]">IVIASENSE</span>
          </div>
          <h1 className="titulo-pagina mt-4">
            {pide2fa ? t.acceso.tituloVerificacion : t.acceso.bienvenido}
          </h1>
          <p className="sub-pagina">
            {pide2fa ? t.acceso.subtituloVerificacion : t.acceso.entrarParaVer}
          </p>
        </div>

        <form onSubmit={enviar} className="tarjeta mt-5 flex flex-col gap-4 p-5">
          {!pide2fa ? (
            <>
              <Campo
                etiqueta={t.comun.campoCorreo}
                type="email"
                autoComplete="email"
                required
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
              />
              <Campo
                etiqueta={t.comun.campoClave}
                type="password"
                autoComplete="current-password"
                required
                value={clave}
                onChange={(e) => setClave(e.target.value)}
              />
            </>
          ) : (
            <label className="campo-label">
              <span>{t.acceso.codigoVerificacion}</span>
              <input
                className="campo text-center text-lg tracking-[0.4em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                required
                value={codigo}
                onChange={(e) =>
                  setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
              />
            </label>
          )}

          <Aviso texto={error} />
          <Boton type="submit" cargando={cargando} className="w-full">
            {pide2fa ? (
              <>
                <ShieldCheck className="size-4" strokeWidth={2} />
                {t.acceso.verificar}
              </>
            ) : (
              t.acceso.entrar
            )}
          </Boton>
        </form>

        {!pide2fa && (
          <p className="mt-4 text-[0.8rem] text-[var(--texto-tenue)]">
            {t.acceso.primeraVez}{" "}
            <Link
              to="/acceso/registro"
              className="font-semibold text-[var(--acento-fuerte)]"
            >
              {t.acceso.creaTuCuenta}
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}

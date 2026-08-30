import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { useSesion } from "../../contexto/SesionContexto";
import { Aviso, Boton, Campo } from "../../componentes/Formulario";
import { ErrorPeticion } from "../../utilidades/cliente-api";

export function IniciarSesion() {
  const { iniciarSesion } = useSesion();
  const navegar = useNavigate();
  const ubicacion = useLocation();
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
          err instanceof ErrorPeticion
            ? err.message
            : "No se pudo iniciar sesion",
        );
      }
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 py-16">
      <div className="malla" aria-hidden="true" />
      <div className="relative w-full max-w-[22rem]">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-[var(--texto-debil)] hover:text-[var(--texto)]"
        >
          <ArrowLeft className="size-3.5" strokeWidth={2} />
          Inicio
        </Link>

        <div className="mt-5">
          <span className="marca text-[0.9rem]">
            <span className="marca-glifo" aria-hidden="true" />
            IVIASENSE
          </span>
          <h1 className="titulo-pagina mt-4">
            {pide2fa ? "Verificacion en dos pasos" : "Bienvenido de nuevo"}
          </h1>
          <p className="sub-pagina">
            {pide2fa
              ? "Escribe el codigo de 6 digitos de tu app de autenticacion."
              : "Entra para ver el resumen de tus negocios."}
          </p>
        </div>

        <form onSubmit={enviar} className="tarjeta mt-5 flex flex-col gap-4 p-5">
          {!pide2fa ? (
            <>
              <Campo
                etiqueta="Correo"
                type="email"
                autoComplete="email"
                required
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
              />
              <Campo
                etiqueta="Clave"
                type="password"
                autoComplete="current-password"
                required
                value={clave}
                onChange={(e) => setClave(e.target.value)}
              />
            </>
          ) : (
            <label className="campo-label">
              <span>Codigo de verificacion</span>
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
                Verificar
              </>
            ) : (
              "Entrar"
            )}
          </Boton>
        </form>

        {!pide2fa && (
          <p className="mt-4 text-[0.8rem] text-[var(--texto-tenue)]">
            ¿Primera vez aqui?{" "}
            <Link
              to="/acceso/registro"
              className="font-semibold text-[var(--acento-fuerte)]"
            >
              Crea tu cuenta
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}

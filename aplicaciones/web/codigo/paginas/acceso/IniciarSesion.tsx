import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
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
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      await iniciarSesion(correo, clave);
      navegar(destino, { replace: true });
    } catch (err) {
      setError(
        err instanceof ErrorPeticion ? err.message : "No se pudo iniciar sesion",
      );
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="trama flex min-h-screen flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-[22rem]">
        <Link
          to="/"
          className="eyebrow inline-flex items-center gap-1.5 hover:text-[var(--texto)]"
        >
          <ArrowLeft className="size-3.5" strokeWidth={2} />
          Inicio
        </Link>

        <div className="mt-5">
          <span className="marca text-[0.9rem]">
            <span className="marca-glifo" aria-hidden="true" />
            IVIASENSE
          </span>
          <h1 className="titulo-pagina mt-4">Iniciar sesion</h1>
          <p className="sub-pagina">Entra para ver tus negocios y tu panel.</p>
        </div>

        <form onSubmit={enviar} className="tarjeta mt-5 flex flex-col gap-4 p-5">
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
          <Aviso texto={error} />
          <Boton type="submit" cargando={cargando} className="w-full">
            Entrar
          </Boton>
        </form>

        <p className="mt-4 text-[0.8rem] text-[var(--texto-tenue)]">
          No tienes cuenta?{" "}
          <Link to="/acceso/registro" className="text-[var(--acento)]">
            Crear una
          </Link>
        </p>
      </div>
    </main>
  );
}

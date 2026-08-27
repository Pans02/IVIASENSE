import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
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
        err instanceof ErrorPeticion
          ? err.message
          : "No se pudo iniciar sesion",
      );
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-16">
      <div className="space-y-2">
        <Link to="/" className="text-sm text-marca-500">
          &larr; Volver al inicio
        </Link>
        <h1 className="text-3xl font-bold">Iniciar sesion</h1>
        <p className="opacity-70">Entra para ver tus negocios y tu panel.</p>
      </div>

      <form onSubmit={enviar} className="space-y-4">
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
        <Boton type="submit" cargando={cargando}>
          Entrar
        </Boton>
      </form>

      <p className="text-sm opacity-70">
        No tienes cuenta?{" "}
        <Link to="/acceso/registro" className="font-medium text-marca-500">
          Crear una
        </Link>
      </p>
    </main>
  );
}

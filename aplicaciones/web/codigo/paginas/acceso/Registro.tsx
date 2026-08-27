import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSesion } from "../../contexto/SesionContexto";
import { Aviso, Boton, Campo } from "../../componentes/Formulario";
import { ErrorPeticion } from "../../utilidades/cliente-api";

export function Registro() {
  const { registrarse } = useSesion();
  const navegar = useNavigate();

  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (clave.length < 8) {
      setError("La clave debe tener al menos 8 caracteres");
      return;
    }

    setCargando(true);
    try {
      await registrarse(nombre, correo, clave);
      navegar("/negocios", { replace: true });
    } catch (err) {
      setError(
        err instanceof ErrorPeticion ? err.message : "No se pudo crear la cuenta",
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
        <h1 className="text-3xl font-bold">Crear cuenta</h1>
        <p className="opacity-70">
          Con una cuenta puedes crear negocios e invitar a tu equipo.
        </p>
      </div>

      <form onSubmit={enviar} className="space-y-4">
        <Campo
          etiqueta="Nombre"
          autoComplete="name"
          required
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
        <Campo
          etiqueta="Correo"
          type="email"
          autoComplete="email"
          required
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
        />
        <Campo
          etiqueta="Clave (minimo 8 caracteres)"
          type="password"
          autoComplete="new-password"
          required
          value={clave}
          onChange={(e) => setClave(e.target.value)}
        />
        <Aviso texto={error} />
        <Boton type="submit" cargando={cargando}>
          Crear cuenta
        </Boton>
      </form>

      <p className="text-sm opacity-70">
        Ya tienes cuenta?{" "}
        <Link to="/acceso" className="font-medium text-marca-500">
          Iniciar sesion
        </Link>
      </p>
    </main>
  );
}

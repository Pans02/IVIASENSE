import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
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
          <h1 className="titulo-pagina mt-4">Crear cuenta</h1>
          <p className="sub-pagina">
            Una cuenta por persona. Cada quien administra sus propios negocios.
          </p>
        </div>

        <form onSubmit={enviar} className="tarjeta mt-5 flex flex-col gap-4 p-5">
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
            etiqueta="Clave — minimo 8 caracteres"
            type="password"
            autoComplete="new-password"
            required
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
          <Aviso texto={error} />
          <Boton type="submit" cargando={cargando} className="w-full">
            Crear cuenta
          </Boton>
        </form>

        <p className="mt-4 text-[0.8rem] text-[var(--texto-tenue)]">
          Ya tienes cuenta?{" "}
          <Link to="/acceso" className="text-[var(--acento)]">
            Iniciar sesion
          </Link>
        </p>
      </div>
    </main>
  );
}

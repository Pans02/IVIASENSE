import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useSesion } from "../../contexto/SesionContexto";
import { useT } from "../../i18n/contexto";
import { SelectorIdioma } from "../../componentes/SelectorIdioma";
import { Aviso, Boton, Campo } from "../../componentes/Formulario";
import { ErrorPeticion } from "../../utilidades/cliente-api";
import { RequisitosClave } from "../../componentes/RequisitosClave";
import { reglasQueFaltan } from "@iviasense/tipos/clave";

export function Registro() {
  const { registrarse } = useSesion();
  const navegar = useNavigate();
  const t = useT();

  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (reglasQueFaltan(clave).length > 0) {
      setError(t.acceso.claveCorta);
      return;
    }
    if (!acepta) {
      setError(t.acceso.debesAceptarPrivacidad);
      return;
    }

    setCargando(true);
    try {
      await registrarse(nombre, correo, clave);
      navegar("/negocios", { replace: true });
    } catch (err) {
      setError(
        err instanceof ErrorPeticion ? err.message : t.acceso.noSePudoCrearCuenta,
      );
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
          <h1 className="titulo-pagina mt-4">{t.acceso.registroTitulo}</h1>
          <p className="sub-pagina">{t.acceso.registroSubtitulo}</p>
        </div>

        <form onSubmit={enviar} className="tarjeta mt-5 flex flex-col gap-4 p-5">
          <Campo
            etiqueta={t.comun.campoNombre}
            autoComplete="name"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
          <Campo
            etiqueta={t.comun.campoCorreo}
            type="email"
            autoComplete="email"
            required
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
          <Campo
            etiqueta={t.acceso.claveMinimo}
            type="password"
            autoComplete="new-password"
            required
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
          <RequisitosClave clave={clave} />
          <label className="flex items-start gap-2.5 text-[0.82rem] text-[var(--texto-tenue)]">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-[var(--acento)]"
              checked={acepta}
              onChange={(e) => setAcepta(e.target.checked)}
            />
            <span>
              {t.acceso.aceptoParte1}{" "}
              <Link
                to="/privacidad"
                target="_blank"
                className="font-semibold text-[var(--acento-fuerte)]"
              >
                {t.acceso.aceptoPoliticaLink}
              </Link>{" "}
              {t.acceso.aceptoParte2}{" "}
              <Link
                to="/terminos"
                target="_blank"
                className="font-semibold text-[var(--acento-fuerte)]"
              >
                {t.acceso.aceptoTerminosLink}
              </Link>
              {t.acceso.aceptoParte3}
            </span>
          </label>
          <Aviso texto={error} />
          <Boton type="submit" cargando={cargando} className="w-full">
            {t.acceso.crearCuenta}
          </Boton>
        </form>

        <p className="mt-4 text-[0.8rem] text-[var(--texto-tenue)]">
          {t.acceso.yaTienesCuenta}{" "}
          <Link
            to="/acceso"
            className="font-semibold text-[var(--acento-fuerte)]"
          >
            {t.acceso.iniciarSesion}
          </Link>
        </p>
      </div>
    </main>
  );
}

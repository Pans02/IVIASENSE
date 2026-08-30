// Mi cuenta: datos del perfil, contrasena y verificacion en dos pasos.

import { useState } from "react";
import { KeyRound, ShieldCheck, UserRound } from "lucide-react";
import type { UsuarioPublico } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { Aviso, Boton, Campo } from "../../componentes/Formulario";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

function Nota({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p className="rounded-lg border border-[color-mix(in_srgb,var(--positivo)_30%,var(--borde))] bg-[color-mix(in_srgb,var(--positivo)_8%,var(--superficie))] px-3 py-2 text-[0.83rem] text-[var(--positivo)]">
      {texto}
    </p>
  );
}

function Bloque({
  icono: Icono,
  titulo,
  descripcion,
  children,
}: {
  icono: typeof UserRound;
  titulo: string;
  descripcion: string;
  children: React.ReactNode;
}) {
  return (
    <div className="tarjeta p-5">
      <div className="flex items-start gap-3">
        <span className="insignia">
          <Icono className="size-5" strokeWidth={1.75} />
        </span>
        <div>
          <h2 className="text-[1.05rem] font-semibold">{titulo}</h2>
          <p className="text-[0.85rem] text-[var(--texto-tenue)]">
            {descripcion}
          </p>
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

export function Cuenta() {
  const { usuario, actualizarUsuario } = useSesion();

  const [nombre, setNombre] = useState(usuario?.nombre ?? "");
  const [correo, setCorreo] = useState(usuario?.correo ?? "");
  const [ePerfil, setEPerfil] = useState<string | null>(null);
  const [okPerfil, setOkPerfil] = useState<string | null>(null);
  const [cargPerfil, setCargPerfil] = useState(false);

  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [eClave, setEClave] = useState<string | null>(null);
  const [okClave, setOkClave] = useState<string | null>(null);
  const [cargClave, setCargClave] = useState(false);

  async function guardarPerfil(e: React.FormEvent) {
    e.preventDefault();
    setEPerfil(null);
    setOkPerfil(null);
    setCargPerfil(true);
    try {
      const u = await pedir<UsuarioPublico>("/acceso/perfil", {
        method: "PATCH",
        body: JSON.stringify({ nombre, correo }),
      });
      actualizarUsuario(u);
      setOkPerfil("Perfil actualizado");
    } catch (err) {
      setEPerfil(
        err instanceof ErrorPeticion ? err.message : "No se pudo guardar",
      );
    } finally {
      setCargPerfil(false);
    }
  }

  async function cambiarClave(e: React.FormEvent) {
    e.preventDefault();
    setEClave(null);
    setOkClave(null);
    if (nueva.length < 8) {
      setEClave("La nueva clave debe tener al menos 8 caracteres");
      return;
    }
    setCargClave(true);
    try {
      await pedir<void>("/acceso/clave", {
        method: "POST",
        body: JSON.stringify({ claveActual: actual, claveNueva: nueva }),
      });
      setActual("");
      setNueva("");
      setOkClave("Contrasena cambiada. Se cerraron las otras sesiones.");
    } catch (err) {
      setEClave(
        err instanceof ErrorPeticion ? err.message : "No se pudo cambiar",
      );
    } finally {
      setCargClave(false);
    }
  }

  return (
    <section className="mx-auto flex max-w-[42rem] flex-col gap-5">
      <div>
        <h1 className="titulo-pagina">Mi cuenta</h1>
        <p className="sub-pagina">Tus datos, tu contrasena y tu seguridad.</p>
      </div>

      <Bloque
        icono={UserRound}
        titulo="Perfil"
        descripcion="Como apareces en la plataforma."
      >
        <form onSubmit={guardarPerfil} className="flex flex-col gap-4">
          <Campo
            etiqueta="Nombre"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
          <Campo
            etiqueta="Correo"
            type="email"
            required
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
          <Aviso texto={ePerfil} />
          <Nota texto={okPerfil} />
          <div>
            <Boton type="submit" cargando={cargPerfil}>
              Guardar cambios
            </Boton>
          </div>
        </form>
      </Bloque>

      <Bloque
        icono={KeyRound}
        titulo="Contrasena"
        descripcion="Cambiala cuando quieras. Al hacerlo se cierran tus otras sesiones."
      >
        <form onSubmit={cambiarClave} className="flex flex-col gap-4">
          <Campo
            etiqueta="Contrasena actual"
            type="password"
            autoComplete="current-password"
            required
            value={actual}
            onChange={(e) => setActual(e.target.value)}
          />
          <Campo
            etiqueta="Nueva contrasena (minimo 8)"
            type="password"
            autoComplete="new-password"
            required
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
          />
          <Aviso texto={eClave} />
          <Nota texto={okClave} />
          <div>
            <Boton type="submit" cargando={cargClave}>
              Cambiar contrasena
            </Boton>
          </div>
        </form>
      </Bloque>

      <Bloque
        icono={ShieldCheck}
        titulo="Verificacion en dos pasos"
        descripcion="Un codigo extra al iniciar sesion, para mas seguridad."
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="chip">Desactivada</span>
          <Boton type="button" variante="secundario" disabled>
            Activar
          </Boton>
        </div>
        <p className="mt-3 text-[0.82rem] text-[var(--texto-debil)]">
          Disponible mas adelante (app de autenticacion o codigo por correo).
        </p>
      </Bloque>
    </section>
  );
}

// Mi cuenta: perfil, contrasena, verificacion en dos pasos y derechos sobre
// los datos (descargar / eliminar).

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Download,
  KeyRound,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import type { Datos2FA, UsuarioPublico } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { Aviso, Boton, Campo } from "../../componentes/Formulario";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";

function Ok({ texto }: { texto: string | null }) {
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
  peligro = false,
}: {
  icono: typeof UserRound;
  titulo: string;
  descripcion: string;
  children: React.ReactNode;
  peligro?: boolean;
}) {
  return (
    <div
      className={`tarjeta p-5 ${peligro ? "border-[color-mix(in_srgb,var(--negativo)_35%,var(--borde))]" : ""}`}
    >
      <div className="flex items-start gap-3">
        <span
          className="insignia"
          style={
            peligro
              ? {
                  background: "color-mix(in srgb, var(--negativo) 12%, #fff)",
                  color: "var(--negativo)",
                }
              : undefined
          }
        >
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
  const { usuario, actualizarUsuario, cerrarSesion } = useSesion();
  const navegar = useNavigate();

  // --- perfil ---
  const [nombre, setNombre] = useState(usuario?.nombre ?? "");
  const [correo, setCorreo] = useState(usuario?.correo ?? "");
  const [telefono, setTelefono] = useState(usuario?.telefono ?? "");
  const [direccion, setDireccion] = useState(usuario?.direccion ?? "");
  const [ePerfil, setEPerfil] = useState<string | null>(null);
  const [okPerfil, setOkPerfil] = useState<string | null>(null);
  const [cargPerfil, setCargPerfil] = useState(false);

  // --- clave ---
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [eClave, setEClave] = useState<string | null>(null);
  const [okClave, setOkClave] = useState<string | null>(null);
  const [cargClave, setCargClave] = useState(false);

  // --- 2FA ---
  const [config2fa, setConfig2fa] = useState<Datos2FA | null>(null);
  const [codigo2fa, setCodigo2fa] = useState("");
  const [e2fa, setE2fa] = useState<string | null>(null);
  const [carg2fa, setCarg2fa] = useState(false);
  const [desactivando, setDesactivando] = useState(false);

  // --- datos ---
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [eDatos, setEDatos] = useState<string | null>(null);

  async function guardarPerfil(e: React.FormEvent) {
    e.preventDefault();
    setEPerfil(null);
    setOkPerfil(null);
    setCargPerfil(true);
    try {
      const u = await pedir<UsuarioPublico>("/acceso/perfil", {
        method: "PATCH",
        body: JSON.stringify({
          nombre,
          correo,
          telefono: telefono.trim() || null,
          direccion: direccion.trim() || null,
        }),
      });
      actualizarUsuario(u);
      setOkPerfil("Perfil actualizado");
    } catch (err) {
      setEPerfil(err instanceof ErrorPeticion ? err.message : "No se pudo guardar");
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
      setEClave(err instanceof ErrorPeticion ? err.message : "No se pudo cambiar");
    } finally {
      setCargClave(false);
    }
  }

  async function empezar2fa() {
    setE2fa(null);
    setCarg2fa(true);
    try {
      setConfig2fa(await pedir<Datos2FA>("/acceso/2fa/iniciar", { method: "POST" }));
    } catch (err) {
      setE2fa(err instanceof ErrorPeticion ? err.message : "No se pudo iniciar");
    } finally {
      setCarg2fa(false);
    }
  }

  async function confirmar2fa(e: React.FormEvent) {
    e.preventDefault();
    setE2fa(null);
    setCarg2fa(true);
    try {
      const ruta = desactivando ? "/acceso/2fa/desactivar" : "/acceso/2fa/activar";
      await pedir<void>(ruta, {
        method: "POST",
        body: JSON.stringify({ codigo: codigo2fa }),
      });
      if (usuario) actualizarUsuario({ ...usuario, mfaActivo: !desactivando });
      setConfig2fa(null);
      setCodigo2fa("");
      setDesactivando(false);
    } catch (err) {
      setE2fa(err instanceof ErrorPeticion ? err.message : "Codigo incorrecto");
    } finally {
      setCarg2fa(false);
    }
  }

  async function descargarDatos() {
    setEDatos(null);
    try {
      const datos = await pedir<unknown>("/acceso/exportar");
      const blob = new Blob([JSON.stringify(datos, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mis-datos-iviasense.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setEDatos(err instanceof ErrorPeticion ? err.message : "No se pudo descargar");
    }
  }

  async function eliminarCuenta() {
    setEDatos(null);
    try {
      await pedir<void>("/acceso/cuenta", { method: "DELETE" });
      await cerrarSesion();
      navegar("/", { replace: true });
    } catch (err) {
      setEDatos(err instanceof ErrorPeticion ? err.message : "No se pudo eliminar");
    }
  }

  const codigoInput = (
    <input
      className="campo text-center text-lg tracking-[0.35em]"
      inputMode="numeric"
      maxLength={6}
      autoFocus
      value={codigo2fa}
      onChange={(e) =>
        setCodigo2fa(e.target.value.replace(/\D/g, "").slice(0, 6))
      }
    />
  );

  return (
    <section className="mx-auto flex max-w-[42rem] flex-col gap-5">
      <div>
        <h1 className="titulo-pagina">Mi cuenta</h1>
        <p className="sub-pagina">Tus datos, tu seguridad y tu privacidad.</p>
      </div>

      <Bloque
        icono={UserRound}
        titulo="Perfil"
        descripcion="Como apareces en la plataforma. El telefono y la direccion son opcionales."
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
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              etiqueta="Telefono (opcional)"
              type="tel"
              placeholder="+56 9 ..."
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
            />
            <Campo
              etiqueta="Direccion (opcional)"
              placeholder="Calle, numero, comuna"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
            />
          </div>
          <Aviso texto={ePerfil} />
          <Ok texto={okPerfil} />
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
        descripcion="Al cambiarla se cierran tus otras sesiones."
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
          <Ok texto={okClave} />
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
        descripcion="Un codigo de tu app de autenticacion, ademas de la contrasena."
      >
        {usuario?.mfaActivo && !desactivando && !config2fa && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="chip chip-acento">Activada</span>
            <Boton
              type="button"
              variante="secundario"
              onClick={() => setDesactivando(true)}
            >
              Desactivar
            </Boton>
          </div>
        )}

        {!usuario?.mfaActivo && !config2fa && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="chip">Desactivada</span>
            <Boton type="button" onClick={empezar2fa} cargando={carg2fa}>
              Activar
            </Boton>
          </div>
        )}

        {config2fa && (
          <form onSubmit={confirmar2fa} className="flex flex-col gap-3">
            <p className="text-[0.88rem] text-[var(--texto-tenue)]">
              1. Escanea este codigo con Google Authenticator, Authy o similar.
            </p>
            <img
              src={config2fa.qr}
              alt="Codigo QR para la app de autenticacion"
              className="rounded-lg border border-[var(--borde)]"
              width={180}
              height={180}
            />
            <p className="text-[0.8rem] text-[var(--texto-debil)]">
              O introduce esta clave a mano:{" "}
              <code className="rounded bg-[var(--superficie-2)] px-1.5 py-0.5 font-mono text-[var(--texto)]">
                {config2fa.secreto}
              </code>
            </p>
            <p className="mt-1 text-[0.88rem] text-[var(--texto-tenue)]">
              2. Escribe el codigo de 6 digitos que muestra la app.
            </p>
            {codigoInput}
            <Aviso texto={e2fa} />
            <div className="flex gap-2">
              <Boton type="submit" cargando={carg2fa}>
                Confirmar
              </Boton>
              <Boton
                type="button"
                variante="fantasma"
                onClick={() => {
                  setConfig2fa(null);
                  setCodigo2fa("");
                  setE2fa(null);
                }}
              >
                Cancelar
              </Boton>
            </div>
          </form>
        )}

        {desactivando && (
          <form onSubmit={confirmar2fa} className="flex flex-col gap-3">
            <p className="text-[0.88rem] text-[var(--texto-tenue)]">
              Escribe un codigo actual para confirmar que quieres desactivarla.
            </p>
            {codigoInput}
            <Aviso texto={e2fa} />
            <div className="flex gap-2">
              <Boton type="submit" cargando={carg2fa} variante="secundario">
                Desactivar
              </Boton>
              <Boton
                type="button"
                variante="fantasma"
                onClick={() => {
                  setDesactivando(false);
                  setCodigo2fa("");
                  setE2fa(null);
                }}
              >
                Cancelar
              </Boton>
            </div>
          </form>
        )}
      </Bloque>

      <Bloque
        icono={Download}
        titulo="Tus datos"
        descripcion="Descarga una copia de todo lo que guardamos de ti."
      >
        <Aviso texto={eDatos} />
        <Boton type="button" variante="secundario" onClick={descargarDatos}>
          <Download className="size-4" strokeWidth={1.75} />
          Descargar mis datos (JSON)
        </Boton>
      </Bloque>

      <Bloque
        icono={Trash2}
        titulo="Eliminar mi cuenta"
        descripcion="Se borran tu cuenta, tus negocios y sus datos. No se puede deshacer."
        peligro
      >
        <label className="flex items-center gap-2.5 text-[0.85rem] text-[var(--texto-tenue)]">
          <input
            type="checkbox"
            className="size-4 accent-[var(--negativo)]"
            checked={confirmarBorrado}
            onChange={(e) => setConfirmarBorrado(e.target.checked)}
          />
          Entiendo que esta accion es permanente.
        </label>
        <button
          type="button"
          disabled={!confirmarBorrado}
          onClick={eliminarCuenta}
          className="boton mt-3 border-[var(--negativo)] text-[var(--negativo)] hover:bg-[color-mix(in_srgb,var(--negativo)_10%,#fff)] disabled:opacity-50"
        >
          <Trash2 className="size-4" strokeWidth={1.75} />
          Eliminar mi cuenta
        </button>
      </Bloque>
    </section>
  );
}

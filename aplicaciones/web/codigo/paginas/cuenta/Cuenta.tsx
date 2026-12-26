// Mi cuenta: perfil, contrasena, verificacion en dos pasos y derechos sobre
// los datos (descargar / eliminar).

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Download,
  KeyRound,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  UserRound,
} from "lucide-react";
import type { Datos2FA, UsuarioPublico } from "@iviasense/tipos";
import { useSesion } from "../../contexto/SesionContexto";
import { useTema } from "../../contexto/TemaContexto";
import { useT } from "../../i18n/contexto";
import { Aviso, Boton, Campo } from "../../componentes/Formulario";
import { useNotificaciones } from "../../componentes/Notificaciones";
import { ErrorPeticion, pedir } from "../../utilidades/cliente-api";
import { RequisitosClave } from "../../componentes/RequisitosClave";
import { reglasQueFaltan } from "@iviasense/tipos/clave";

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
  const { tema, cambiarTema } = useTema();
  const navegar = useNavigate();
  const { notificar } = useNotificaciones();
  const t = useT();

  // --- perfil ---
  const [nombre, setNombre] = useState(usuario?.nombre ?? "");
  const [correo, setCorreo] = useState(usuario?.correo ?? "");
  const [telefono, setTelefono] = useState(usuario?.telefono ?? "");
  const [direccion, setDireccion] = useState(usuario?.direccion ?? "");
  const [ePerfil, setEPerfil] = useState<string | null>(null);
  const [cargPerfil, setCargPerfil] = useState(false);

  // --- clave ---
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [eClave, setEClave] = useState<string | null>(null);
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
  const [descargando, setDescargando] = useState(false);
  const [eliminandoCuenta, setEliminandoCuenta] = useState(false);

  async function guardarPerfil(e: React.FormEvent) {
    e.preventDefault();
    setEPerfil(null);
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
      notificar("exito", t.cuenta.perfilActualizado);
    } catch (err) {
      setEPerfil(err instanceof ErrorPeticion ? err.message : t.comun.errorGenerico);
    } finally {
      setCargPerfil(false);
    }
  }

  async function cambiarClave(e: React.FormEvent) {
    e.preventDefault();
    setEClave(null);
    if (reglasQueFaltan(nueva).length > 0) {
      setEClave(t.cuenta.claveNuevaCorta);
      return;
    }
    if (nueva === actual) {
      setEClave(t.cuenta.claveIgualActual);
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
      notificar("exito", t.cuenta.claveCambiada);
    } catch (err) {
      setEClave(err instanceof ErrorPeticion ? err.message : t.cuenta.noSePudoCambiar);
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
      setE2fa(err instanceof ErrorPeticion ? err.message : t.cuenta.noSePudoIniciar);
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
      notificar(
        "exito",
        desactivando ? t.cuenta.dosFactoresDesactivada : t.cuenta.dosFactoresActivada,
      );
      setConfig2fa(null);
      setCodigo2fa("");
      setDesactivando(false);
    } catch (err) {
      setE2fa(err instanceof ErrorPeticion ? err.message : t.cuenta.codigoIncorrecto);
    } finally {
      setCarg2fa(false);
    }
  }

  async function descargarDatos() {
    setEDatos(null);
    setDescargando(true);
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
      notificar("exito", t.cuenta.descargaIniciada);
    } catch (err) {
      setEDatos(err instanceof ErrorPeticion ? err.message : t.cuenta.noSePudoDescargar);
    } finally {
      setDescargando(false);
    }
  }

  async function eliminarCuenta() {
    setEDatos(null);
    setEliminandoCuenta(true);
    try {
      await pedir<void>("/acceso/cuenta", { method: "DELETE" });
      await cerrarSesion();
      navegar("/", { replace: true });
    } catch (err) {
      setEliminandoCuenta(false);
      setEDatos(err instanceof ErrorPeticion ? err.message : t.negocios.noSePudoEliminar);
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
        <div className="flex items-center gap-2.5">
          <img
            src="/logo-iviasense.png"
            alt=""
            className="size-9 rounded-lg shadow-[var(--sombra-1)]"
          />
          <h1 className="titulo-pagina">{t.cuenta.tituloMiCuenta}</h1>
        </div>
        <p className="sub-pagina">{t.cuenta.subtitulo}</p>
      </div>

      <Bloque
        icono={UserRound}
        titulo={t.cuenta.perfilTitulo}
        descripcion={t.cuenta.perfilDescripcion}
      >
        <form onSubmit={guardarPerfil} className="flex flex-col gap-4">
          <Campo
            etiqueta={t.comun.campoNombre}
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
          <Campo
            etiqueta={t.comun.campoCorreo}
            type="email"
            required
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              etiqueta={t.cuenta.campoTelefono}
              type="tel"
              placeholder="+56 9 ..."
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
            />
            <Campo
              etiqueta={t.cuenta.campoDireccion}
              placeholder={t.cuenta.campoDireccionEj}
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
            />
          </div>
          <Aviso texto={ePerfil} />
          <div>
            <Boton type="submit" cargando={cargPerfil}>
              {t.cuenta.guardarCambios}
            </Boton>
          </div>
        </form>
      </Bloque>

      <Bloque
        icono={tema === "oscuro" ? Moon : Sun}
        titulo={t.cuenta.aparienciaTitulo}
        descripcion={t.cuenta.aparienciaDescripcion}
      >
        <div className="inline-flex rounded-lg border border-[var(--borde)] p-1">
          <button
            type="button"
            onClick={() => cambiarTema("claro")}
            className={`flex items-center gap-2 rounded-md px-3.5 py-2 text-[0.85rem] font-semibold transition-colors ${
              tema === "claro"
                ? "bg-[var(--acento-suave)] text-[var(--acento-fuerte)]"
                : "text-[var(--texto-tenue)] hover:bg-[var(--superficie-2)]"
            }`}
          >
            <Sun className="size-4" strokeWidth={1.75} />
            {t.cuenta.temaClaro}
          </button>
          <button
            type="button"
            onClick={() => cambiarTema("oscuro")}
            className={`flex items-center gap-2 rounded-md px-3.5 py-2 text-[0.85rem] font-semibold transition-colors ${
              tema === "oscuro"
                ? "bg-[var(--acento-suave)] text-[var(--acento-fuerte)]"
                : "text-[var(--texto-tenue)] hover:bg-[var(--superficie-2)]"
            }`}
          >
            <Moon className="size-4" strokeWidth={1.75} />
            {t.cuenta.temaOscuro}
          </button>
        </div>
      </Bloque>

      <Bloque
        icono={KeyRound}
        titulo={t.cuenta.claveTitulo}
        descripcion={t.cuenta.claveDescripcion}
      >
        <form onSubmit={cambiarClave} className="flex flex-col gap-4">
          <Campo
            etiqueta={t.cuenta.campoClaveActual}
            type="password"
            autoComplete="current-password"
            required
            value={actual}
            onChange={(e) => setActual(e.target.value)}
          />
          <Campo
            etiqueta={t.cuenta.campoClaveNueva}
            type="password"
            autoComplete="new-password"
            required
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
          />
          <RequisitosClave clave={nueva} />
          <Aviso texto={eClave} />
          <div>
            <Boton type="submit" cargando={cargClave}>
              {t.cuenta.cambiarContrasena}
            </Boton>
          </div>
        </form>
      </Bloque>

      <Bloque
        icono={ShieldCheck}
        titulo={t.cuenta.dosFactoresTitulo}
        descripcion={t.cuenta.dosFactoresDescripcion}
      >
        {usuario?.mfaActivo && !desactivando && !config2fa && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="chip chip-acento">{t.cuenta.activada}</span>
            <Boton
              type="button"
              variante="secundario"
              onClick={() => setDesactivando(true)}
            >
              {t.cuenta.desactivar}
            </Boton>
          </div>
        )}

        {!usuario?.mfaActivo && !config2fa && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="chip">{t.cuenta.desactivada}</span>
            <Boton type="button" onClick={empezar2fa} cargando={carg2fa}>
              {t.cuenta.activar}
            </Boton>
          </div>
        )}

        {config2fa && (
          <form onSubmit={confirmar2fa} className="flex flex-col gap-3">
            <p className="text-[0.88rem] text-[var(--texto-tenue)]">
              {t.cuenta.pasoEscanear}
            </p>
            <img
              src={config2fa.qr}
              alt={t.cuenta.codigoQrAlt}
              className="rounded-lg border border-[var(--borde)]"
              width={180}
              height={180}
            />
            <p className="text-[0.8rem] text-[var(--texto-debil)]">
              {t.cuenta.oIntroduceClave}{" "}
              <code className="rounded bg-[var(--superficie-2)] px-1.5 py-0.5 font-mono text-[var(--texto)]">
                {config2fa.secreto}
              </code>
            </p>
            <p className="mt-1 text-[0.88rem] text-[var(--texto-tenue)]">
              {t.cuenta.pasoEscribirCodigo}
            </p>
            {codigoInput}
            <Aviso texto={e2fa} />
            <div className="flex gap-2">
              <Boton type="submit" cargando={carg2fa}>
                {t.cuenta.confirmar}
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
                {t.comun.cancelar}
              </Boton>
            </div>
          </form>
        )}

        {desactivando && (
          <form onSubmit={confirmar2fa} className="flex flex-col gap-3">
            <p className="text-[0.88rem] text-[var(--texto-tenue)]">
              {t.cuenta.escribeCodigoParaDesactivar}
            </p>
            {codigoInput}
            <Aviso texto={e2fa} />
            <div className="flex gap-2">
              <Boton type="submit" cargando={carg2fa} variante="secundario">
                {t.cuenta.desactivar}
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
                {t.comun.cancelar}
              </Boton>
            </div>
          </form>
        )}
      </Bloque>

      <Bloque
        icono={Download}
        titulo={t.cuenta.datosTitulo}
        descripcion={t.cuenta.datosDescripcion}
      >
        <Aviso texto={eDatos} />
        <Boton
          type="button"
          variante="secundario"
          onClick={descargarDatos}
          cargando={descargando}
          textoCargando={t.cuenta.preparandoDescarga}
        >
          <Download className="size-4" strokeWidth={1.75} />
          {t.cuenta.descargarDatos}
        </Boton>
      </Bloque>

      <Bloque
        icono={Trash2}
        titulo={t.cuenta.eliminarCuentaTitulo}
        descripcion={t.cuenta.eliminarCuentaDescripcion}
        peligro
      >
        <label className="flex items-center gap-2.5 text-[0.85rem] text-[var(--texto-tenue)]">
          <input
            type="checkbox"
            className="size-4 accent-[var(--negativo)]"
            checked={confirmarBorrado}
            onChange={(e) => setConfirmarBorrado(e.target.checked)}
          />
          {t.comun.accionPermanente}
        </label>
        <Boton
          type="button"
          variante="secundario"
          disabled={!confirmarBorrado}
          onClick={eliminarCuenta}
          cargando={eliminandoCuenta}
          textoCargando={t.cuenta.eliminandoCuenta}
          className="mt-3 border-[var(--negativo)] text-[var(--negativo)] hover:bg-[color-mix(in_srgb,var(--negativo)_10%,#fff)]"
        >
          <Trash2 className="size-4" strokeWidth={1.75} />
          {t.cuenta.eliminarMiCuenta}
        </Boton>
      </Bloque>
    </section>
  );
}

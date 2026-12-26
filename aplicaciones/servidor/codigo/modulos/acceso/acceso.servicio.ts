// Logica de registro, inicio, refresco y cierre de sesion.
// Las rutas se encargan de las cookies y del formato HTTP; aqui solo datos.

import type {
  NegocioResumen,
  RespuestaSesion,
  UsuarioPublico,
} from "@iviasense/tipos";
import { prisma } from "../../base-de-datos/cliente.js";
import { config } from "../../configuracion/entorno.js";
import {
  ErrorConflicto,
  ErrorDatosInvalidos,
  ErrorDemasiadosIntentos,
  ErrorNoAutenticado,
  ErrorNoEncontrado,
  ErrorRequiere2FA,
} from "../../comun/errores.js";
import { cifrarContrasena, contrasenaCoincide } from "./contrasenas.js";
import {
  crearSecreto,
  qrDataUri,
  uriOtpauth,
  verificarCodigo,
} from "./dos-factores.js";
import {
  cuentaBloqueada,
  limpiarFallos,
  mensajeBloqueo,
  registrarIntento,
  sumarFallo,
} from "./intentos.js";
import {
  expiracionRefresco,
  firmarTokenAcceso,
  generarTokenRefresco,
  hashTokenRefresco,
} from "./tokens.js";

interface Contexto {
  ip?: string;
  dispositivo?: string;
}

export interface ResultadoAcceso {
  usuario: UsuarioPublico;
  tokenAcceso: string;
  tokenRefresco: string;
}

function aPublico(u: {
  id: string;
  nombre: string;
  correo: string;
  rolGeneral: "normal" | "soporte";
  mfaActivo: boolean;
  telefono: string | null;
  direccion: string | null;
}): UsuarioPublico {
  return {
    id: u.id,
    nombre: u.nombre,
    correo: u.correo,
    rolGeneral: u.rolGeneral,
    mfaActivo: u.mfaActivo,
    telefono: u.telefono,
    direccion: u.direccion,
  };
}

/** Crea la fila de sesion y devuelve los dos tokens. */
async function abrirSesion(
  idUsuario: string,
  ctx: Contexto,
): Promise<{ tokenAcceso: string; tokenRefresco: string }> {
  const refresco = generarTokenRefresco();

  await prisma.sesion.create({
    data: {
      idUsuario,
      hashToken: refresco.hash,
      dispositivo: ctx.dispositivo?.slice(0, 250),
      ip: ctx.ip,
      fechaExpira: expiracionRefresco(),
    },
  });

  return {
    tokenAcceso: await firmarTokenAcceso(idUsuario),
    tokenRefresco: refresco.token,
  };
}

export async function registrar(
  datos: { nombre: string; correo: string; clave: string },
  ctx: Contexto,
): Promise<ResultadoAcceso> {
  const yaExiste = await prisma.usuario.findUnique({
    where: { correo: datos.correo },
    select: { id: true },
  });
  if (yaExiste) {
    throw new ErrorConflicto("Ya hay una cuenta con ese correo");
  }

  const usuario = await prisma.usuario.create({
    data: {
      nombre: datos.nombre,
      correo: datos.correo,
      claveHash: await cifrarContrasena(datos.clave),
      // Consentimiento del tratamiento de datos, con fecha (Ley 19.628/21.719).
      fechaConsentimiento: new Date(),
    },
  });

  const tokens = await abrirSesion(usuario.id, ctx);
  return { usuario: aPublico(usuario), ...tokens };
}

export async function iniciarSesion(
  datos: { correo: string; clave: string; codigo2fa?: string },
  ctx: Contexto,
): Promise<ResultadoAcceso> {
  const usuario = await prisma.usuario.findUnique({
    where: { correo: datos.correo },
  });

  // Mensaje unico para "no existe" y "clave incorrecta": no revela si el
  // correo esta registrado.
  const credencialesInvalidas = new ErrorNoAutenticado(
    "Correo o clave incorrectos",
  );

  if (!usuario) {
    await registrarIntento(datos.correo, false, ctx.ip);
    throw credencialesInvalidas;
  }

  if (cuentaBloqueada(usuario.bloqueadoHasta)) {
    await registrarIntento(datos.correo, false, ctx.ip);
    throw new ErrorDemasiadosIntentos(mensajeBloqueo());
  }

  if (usuario.estado !== "activo") {
    throw new ErrorNoAutenticado("La cuenta no esta activa");
  }

  const claveOk = await contrasenaCoincide(usuario.claveHash, datos.clave);
  if (!claveOk) {
    const { bloqueada } = await sumarFallo(usuario.id);
    await registrarIntento(datos.correo, false, ctx.ip);
    if (bloqueada) throw new ErrorDemasiadosIntentos(mensajeBloqueo());
    throw credencialesInvalidas;
  }

  // Segundo factor: si esta activo, exige el codigo TOTP.
  if (usuario.mfaActivo && usuario.mfaSecreto) {
    if (!datos.codigo2fa) {
      throw new ErrorRequiere2FA();
    }
    if (!verificarCodigo(usuario.mfaSecreto, datos.codigo2fa)) {
      // Un codigo incorrecto cuenta como intento fallido: sin esto se podria
      // probar codigos de 6 digitos sin limite de cuenta.
      const { bloqueada } = await sumarFallo(usuario.id);
      await registrarIntento(datos.correo, false, ctx.ip);
      if (bloqueada) throw new ErrorDemasiadosIntentos(mensajeBloqueo());
      throw new ErrorNoAutenticado("Codigo de verificacion incorrecto");
    }
  }

  await limpiarFallos(usuario.id);
  await registrarIntento(datos.correo, true, ctx.ip);

  const tokens = await abrirSesion(usuario.id, ctx);
  return { usuario: aPublico(usuario), ...tokens };
}

/** Rota el token de refresco: revoca el viejo y entrega uno nuevo. */
export async function refrescar(
  tokenRefrescoActual: string | undefined,
  ctx: Contexto,
): Promise<ResultadoAcceso> {
  if (!tokenRefrescoActual) throw new ErrorNoAutenticado("Falta la sesion");

  const hash = hashTokenRefresco(tokenRefrescoActual);
  const sesion = await prisma.sesion.findUnique({
    where: { hashToken: hash },
    include: { usuario: true },
  });

  if (!sesion || sesion.revocada || sesion.fechaExpira.getTime() < Date.now()) {
    throw new ErrorNoAutenticado("La sesion no es valida, inicia de nuevo");
  }

  const nuevo = generarTokenRefresco();
  await prisma.$transaction([
    prisma.sesion.update({
      where: { id: sesion.id },
      data: { revocada: true },
    }),
    prisma.sesion.create({
      data: {
        idUsuario: sesion.idUsuario,
        hashToken: nuevo.hash,
        dispositivo: ctx.dispositivo?.slice(0, 250),
        ip: ctx.ip,
        fechaExpira: expiracionRefresco(),
      },
    }),
  ]);

  return {
    usuario: aPublico(sesion.usuario),
    tokenAcceso: await firmarTokenAcceso(sesion.idUsuario),
    tokenRefresco: nuevo.token,
  };
}

/** Cierra la sesion asociada a un token de refresco (si existe). */
export async function cerrarSesion(
  tokenRefresco: string | undefined,
): Promise<void> {
  if (!tokenRefresco) return;
  await prisma.sesion.updateMany({
    where: { hashToken: hashTokenRefresco(tokenRefresco) },
    data: { revocada: true },
  });
}

/** La persona y sus negocios. */
export async function sesionActual(idUsuario: string): Promise<RespuestaSesion> {
  const usuario = await prisma.usuario.findUnique({
    where: { id: idUsuario },
    include: {
      negocios: { orderBy: { fechaCreacion: "asc" } },
    },
  });
  if (!usuario) throw new ErrorNoAutenticado();

  const negocios: NegocioResumen[] = usuario.negocios.map((n) => ({
    id: n.id,
    nombre: n.nombre,
    sector: n.sector,
    area: n.area,
    tamano: n.tamano,
    region: n.region,
    comuna: n.comuna,
    anioInicio: n.anioInicio,
    moneda: n.moneda,
    descripcion: n.descripcion,
  }));

  return { usuario: aPublico(usuario), negocios };
}

/** Edita los datos de perfil de la persona (nombre, correo, contacto). */
export async function editarPerfil(
  idUsuario: string,
  cambios: {
    nombre?: string;
    correo?: string;
    telefono?: string | null;
    direccion?: string | null;
  },
): Promise<UsuarioPublico> {
  if (cambios.correo) {
    const otro = await prisma.usuario.findUnique({
      where: { correo: cambios.correo },
      select: { id: true },
    });
    if (otro && otro.id !== idUsuario) {
      throw new ErrorConflicto("Ese correo ya esta en uso");
    }
  }

  const usuario = await prisma.usuario.update({
    where: { id: idUsuario },
    data: {
      nombre: cambios.nombre,
      correo: cambios.correo,
      telefono: cambios.telefono,
      direccion: cambios.direccion,
    },
  });
  return aPublico(usuario);
}

/** Cambia la contrasena tras comprobar la actual. Revoca las demas sesiones. */
export async function cambiarClave(
  idUsuario: string,
  claveActual: string,
  claveNueva: string,
  sesionEnCurso?: string,
): Promise<void> {
  const usuario = await prisma.usuario.findUnique({ where: { id: idUsuario } });
  if (!usuario) throw new ErrorNoEncontrado("Cuenta no encontrada");

  if (cuentaBloqueada(usuario.bloqueadoHasta)) {
    throw new ErrorDemasiadosIntentos(mensajeBloqueo());
  }

  // La contraseña actual incorrecta tambien cuenta como intento fallido: si
  // alguien usa una sesion robada, no puede probar contraseñas sin limite.
  // Al llegar al limite se cierran TODAS las sesiones (tambien la suya).
  const ok = await contrasenaCoincide(usuario.claveHash, claveActual);
  if (!ok) {
    const { restantes, bloqueada } = await sumarFallo(idUsuario);
    if (bloqueada) {
      await prisma.sesion.updateMany({
        where: { idUsuario, revocada: false },
        data: { revocada: true },
      });
      throw new ErrorDemasiadosIntentos(mensajeBloqueo());
    }
    throw new ErrorNoAutenticado(
      `La contraseña actual no es correcta. Te quedan ${restantes} intento${restantes === 1 ? "" : "s"}.`,
    );
  }

  await prisma.usuario.update({
    where: { id: idUsuario },
    data: {
      claveHash: await cifrarContrasena(claveNueva),
      intentosFallidos: 0,
      bloqueadoHasta: null,
    },
  });

  // Cierra el resto de sesiones abiertas (mantiene la actual si se indica).
  await prisma.sesion.updateMany({
    where: {
      idUsuario,
      revocada: false,
      ...(sesionEnCurso ? { hashToken: { not: sesionEnCurso } } : {}),
    },
    data: { revocada: true },
  });
}

// --- Verificacion en dos pasos ----------------------------------------------

/** Genera un secreto pendiente y devuelve los datos para configurarlo. */
export async function iniciar2FA(idUsuario: string) {
  const usuario = await prisma.usuario.findUnique({
    where: { id: idUsuario },
    select: { correo: true, mfaActivo: true },
  });
  if (!usuario) throw new ErrorNoEncontrado("Cuenta no encontrada");
  if (usuario.mfaActivo) {
    throw new ErrorConflicto("La verificacion en dos pasos ya esta activa");
  }

  const secreto = crearSecreto();
  await prisma.usuario.update({
    where: { id: idUsuario },
    data: { mfaSecreto: secreto },
  });

  const uri = uriOtpauth(usuario.correo, secreto);
  return { secreto, uri, qr: await qrDataUri(uri) };
}

/** Confirma el secreto pendiente con un codigo y activa el segundo factor. */
export async function activar2FA(
  idUsuario: string,
  codigo: string,
): Promise<void> {
  const usuario = await prisma.usuario.findUnique({
    where: { id: idUsuario },
    select: { mfaSecreto: true, mfaActivo: true },
  });
  if (!usuario?.mfaSecreto) {
    throw new ErrorDatosInvalidos("Primero genera un codigo QR");
  }
  if (usuario.mfaActivo) return;
  if (!verificarCodigo(usuario.mfaSecreto, codigo)) {
    throw new ErrorNoAutenticado("El codigo no es correcto");
  }
  await prisma.usuario.update({
    where: { id: idUsuario },
    data: { mfaActivo: true },
  });
}

/** Desactiva el segundo factor (exige un codigo valido). */
export async function desactivar2FA(
  idUsuario: string,
  codigo: string,
): Promise<void> {
  const usuario = await prisma.usuario.findUnique({
    where: { id: idUsuario },
    select: { mfaSecreto: true, mfaActivo: true },
  });
  if (!usuario?.mfaActivo || !usuario.mfaSecreto) return;
  // Desactivar el segundo factor es sensible (una sesion robada lo intentaria):
  // un codigo incorrecto suma al mismo contador de intentos fallidos.
  if (!verificarCodigo(usuario.mfaSecreto, codigo)) {
    const { bloqueada } = await sumarFallo(idUsuario);
    if (bloqueada) throw new ErrorDemasiadosIntentos(mensajeBloqueo());
    throw new ErrorNoAutenticado("El codigo no es correcto");
  }
  await prisma.usuario.update({
    where: { id: idUsuario },
    data: { mfaActivo: false, mfaSecreto: null },
  });
}

// --- Derechos sobre los datos (acceso y supresion) ------------------------

/** Todo lo que la plataforma guarda de esta persona, en un objeto. */
export async function exportarDatos(idUsuario: string): Promise<unknown> {
  const usuario = await prisma.usuario.findUnique({
    where: { id: idUsuario },
    select: {
      id: true,
      nombre: true,
      correo: true,
      telefono: true,
      direccion: true,
      rolGeneral: true,
      estado: true,
      fechaCreacion: true,
      fechaConsentimiento: true,
      mfaActivo: true,
      negocios: true,
      sesiones: {
        select: {
          dispositivo: true,
          ip: true,
          fechaCreacion: true,
          fechaExpira: true,
          revocada: true,
        },
      },
      auditorias: {
        select: { accion: true, entidadAfectada: true, fecha: true, ipOrigen: true },
      },
    },
  });
  if (!usuario) throw new ErrorNoEncontrado("Cuenta no encontrada");
  return { exportado: new Date().toISOString(), datos: usuario };
}

/** Borra la cuenta y todo lo que cuelga de ella (derecho de supresion). */
export async function eliminarCuenta(idUsuario: string): Promise<void> {
  const negocios = await prisma.negocio.findMany({
    where: { idPropietario: idUsuario },
    select: { id: true },
  });
  await prisma.$transaction([
    ...negocios.flatMap((n) => [
      prisma.factVenta.deleteMany({ where: { idNegocio: n.id } }),
      prisma.dimProducto.deleteMany({ where: { idNegocio: n.id } }),
      prisma.dimNegocio.deleteMany({ where: { idNegocio: n.id } }),
    ]),
    prisma.usuario.delete({ where: { id: idUsuario } }),
  ]);
}

export const duracionAcceso = config.duracionTokenAccesoSegundos;

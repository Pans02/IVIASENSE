// Chatbot de IA (Mes 3): guarda el cupo diario por usuario, guarda el
// historial de la conversacion, y reenvia la pregunta (con ese historial,
// para que el modelo tenga memoria real) al servicio de analisis (Python),
// que es quien de verdad habla con el modelo de lenguaje. Ver decision
// 0005-agentes-de-ia.md.
//
// El cupo es por PERSONA, no por negocio (si un usuario tiene varios
// negocios, comparten el mismo cupo del dia) - asi tener mas negocios no da
// mas presupuesto gratis.

import type { Hallazgo, ResumenConversacion } from "@iviasense/tipos";
import { prisma } from "../../base-de-datos/cliente.js";
import { config } from "../../configuracion/entorno.js";
import {
  ErrorCupoIaAgotado,
  ErrorDatosInvalidos,
  ErrorNoEncontrado,
} from "../../comun/errores.js";

/** Largo maximo del titulo autogenerado (el inicio de la primera pregunta,
 * sin gastar una llamada aparte a la IA solo para ponerle nombre). */
const LARGO_TITULO = 60;

function tituloDesdePregunta(pregunta: string): string {
  return pregunta.length > LARGO_TITULO
    ? `${pregunta.slice(0, LARGO_TITULO - 1)}…`
    : pregunta;
}

/** Los ultimos hallazgos que el generador automatico escribio para este
 * negocio (Semana 11). Se guardan en `negocios.configuracion` (columna JSON
 * que ya existia) - el servicio de analisis los escribe justo despues de
 * procesar un archivo, nunca a pedido del usuario. Vacio si el negocio
 * todavia no tiene datos suficientes o nunca se proceso un archivo. */
export async function obtenerHallazgos(idNegocio: string): Promise<Hallazgo[]> {
  const negocio = await prisma.negocio.findUnique({
    where: { id: idNegocio },
    select: { configuracion: true },
  });
  const configuracion = negocio?.configuracion as
    | { hallazgosIA?: { items?: Hallazgo[] } }
    | null;
  return configuracion?.hallazgosIA?.items ?? [];
}

/** Piso garantizado de preguntas por dia. El techo dinamico (aprovechar el
 * cupo compartido de Groq cuando sobra) queda para cuando haya consumo real
 * que medir - ver "Limite de uso" en la decision 0005. */
export const CUPO_DIARIO_BASE = 8;

// Cuantos mensajes anteriores se le mandan al modelo como "memoria" de la
// conversacion (2 por intercambio: pregunta + respuesta). Un numero chico a
// proposito: mas historial = mas tokens gastados en cada pregunta nueva del
// mismo cupo diario.
const MENSAJES_DE_CONTEXTO = 10;

function inicioDelDiaUtc(): Date {
  const ahora = new Date();
  return new Date(
    Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate()),
  );
}

export interface EstadoCupo {
  usadas: number;
  cupo: number;
  restantes: number;
}

/** Cuantas preguntas lleva usadas hoy un usuario, y cuantas le quedan. */
export async function consultarCupo(idUsuario: string): Promise<EstadoCupo> {
  const fila = await prisma.usoIaDiario.findUnique({
    where: { idUsuario_fecha: { idUsuario, fecha: inicioDelDiaUtc() } },
    select: { preguntas: true },
  });
  const usadas = fila?.preguntas ?? 0;
  return {
    usadas,
    cupo: CUPO_DIARIO_BASE,
    restantes: Math.max(0, CUPO_DIARIO_BASE - usadas),
  };
}

/** Suma 1 al contador de hoy. Lanza ErrorCupoIaAgotado si ya se alcanzo el
 * limite (y en ese caso no queda contada la pregunta que no se respondio). */
async function consumirCupo(idUsuario: string): Promise<void> {
  const fecha = inicioDelDiaUtc();
  const fila = await prisma.usoIaDiario.upsert({
    where: { idUsuario_fecha: { idUsuario, fecha } },
    create: { idUsuario, fecha, preguntas: 1 },
    update: { preguntas: { increment: 1 } },
    select: { preguntas: true },
  });

  if (fila.preguntas > CUPO_DIARIO_BASE) {
    await prisma.usoIaDiario.update({
      where: { idUsuario_fecha: { idUsuario, fecha } },
      data: { preguntas: { decrement: 1 } },
    });
    throw new ErrorCupoIaAgotado(
      `Ya usaste tus ${CUPO_DIARIO_BASE} preguntas de hoy. Vuelve mañana.`,
    );
  }
}

export interface MensajeChat {
  id: string;
  autor: "usuario" | "ia";
  contenido: string;
  fecha: string;
}

/** Varias conversaciones por negocio+usuario (como distintos chats de
 * Claude/ChatGPT, no un unico hilo de por vida): la persona puede crear una
 * nueva cuando quiere empezar de cero, y elegir a cual volver. */
export async function listarConversaciones(
  idNegocio: string,
  idUsuario: string,
): Promise<ResumenConversacion[]> {
  const conversaciones = await prisma.conversacion.findMany({
    where: { idNegocio, idUsuario },
    select: {
      id: true,
      titulo: true,
      fechaCreacion: true,
      idNegocio: true,
      negocio: { select: { nombre: true } },
      mensajes: {
        orderBy: { fecha: "desc" },
        take: 1,
        select: { fecha: true },
      },
    },
  });
  // Ordenadas por actividad reciente (ultimo mensaje, o la fecha de creacion
  // si todavia no tiene ninguno) - no por fecha de creacion sola, para que
  // retomar un chat viejo lo suba al principio de la lista.
  return conversaciones
    .map((c) => ({
      id: c.id,
      titulo: c.titulo,
      fechaCreacion: c.fechaCreacion.toISOString(),
      fechaUltimoMensaje: c.mensajes[0]?.fecha.toISOString() ?? null,
      idNegocio: c.idNegocio,
      nombreNegocio: c.negocio.nombre,
    }))
    .sort((a, b) =>
      (b.fechaUltimoMensaje ?? b.fechaCreacion).localeCompare(
        a.fechaUltimoMensaje ?? a.fechaCreacion,
      ),
    );
}

/** Todas las conversaciones del usuario, de TODOS sus negocios (Semana 17
 * del rediseno): el asistente ahora se abre con una barra lateral unica,
 * como ChatGPT, en vez de tener que elegir primero un negocio para ver sus
 * chats. Cada conversacion sigue ligada a un solo negocio (el que se eligio
 * al crearla) - esto solo cambia como se LISTAN, no como se responden. */
export async function listarConversacionesDeUsuario(
  idUsuario: string,
): Promise<ResumenConversacion[]> {
  const conversaciones = await prisma.conversacion.findMany({
    where: { idUsuario },
    select: {
      id: true,
      titulo: true,
      fechaCreacion: true,
      idNegocio: true,
      negocio: { select: { nombre: true } },
      mensajes: {
        orderBy: { fecha: "desc" },
        take: 1,
        select: { fecha: true },
      },
    },
  });
  return conversaciones
    .map((c) => ({
      id: c.id,
      titulo: c.titulo,
      fechaCreacion: c.fechaCreacion.toISOString(),
      fechaUltimoMensaje: c.mensajes[0]?.fecha.toISOString() ?? null,
      idNegocio: c.idNegocio,
      nombreNegocio: c.negocio.nombre,
    }))
    .sort((a, b) =>
      (b.fechaUltimoMensaje ?? b.fechaCreacion).localeCompare(
        a.fechaUltimoMensaje ?? a.fechaCreacion,
      ),
    );
}

/** Crea una conversacion nueva y vacia (el boton "Nueva conversacion"). */
export async function crearConversacion(
  idNegocio: string,
  idUsuario: string,
): Promise<ResumenConversacion> {
  const nueva = await prisma.conversacion.create({
    data: { idNegocio, idUsuario },
    select: {
      id: true,
      titulo: true,
      fechaCreacion: true,
      idNegocio: true,
      negocio: { select: { nombre: true } },
    },
  });
  return {
    id: nueva.id,
    titulo: nueva.titulo,
    fechaCreacion: nueva.fechaCreacion.toISOString(),
    fechaUltimoMensaje: null,
    idNegocio: nueva.idNegocio,
    nombreNegocio: nueva.negocio.nombre,
  };
}

/** Borra una conversacion (y sus mensajes, por cascada). Solo si es del
 * negocio+usuario que la pide. */
export async function eliminarConversacion(
  idNegocio: string,
  idUsuario: string,
  idConversacion: string,
): Promise<void> {
  const resultado = await prisma.conversacion.deleteMany({
    where: { id: idConversacion, idNegocio, idUsuario },
  });
  if (resultado.count === 0) {
    throw new ErrorNoEncontrado("Conversacion no encontrada");
  }
}

/** Verifica que la conversacion exista y sea del negocio+usuario, y devuelve
 * su id (para no confiar nunca en un idConversacion ajeno mandado por el
 * cliente). */
async function verificarConversacionPropia(
  idNegocio: string,
  idUsuario: string,
  idConversacion: string,
): Promise<void> {
  const existe = await prisma.conversacion.findFirst({
    where: { id: idConversacion, idNegocio, idUsuario },
    select: { id: true },
  });
  if (!existe) throw new ErrorNoEncontrado("Conversacion no encontrada");
}

/** Historial completo de una conversacion, para mostrarlo al abrirla. */
export async function obtenerHistorial(
  idNegocio: string,
  idUsuario: string,
  idConversacion: string,
): Promise<MensajeChat[]> {
  await verificarConversacionPropia(idNegocio, idUsuario, idConversacion);

  const mensajes = await prisma.mensaje.findMany({
    where: { idConversacion },
    orderBy: { fecha: "asc" },
    select: { id: true, autor: true, contenido: true, fecha: true },
  });
  return mensajes.map((m) => ({
    id: m.id,
    autor: m.autor,
    contenido: m.contenido,
    fecha: m.fecha.toISOString(),
  }));
}

export interface RespuestaChat {
  respuesta: string;
  cupo: EstadoCupo;
  idConversacion: string;
}

/** Le hace una pregunta al chatbot sobre un negocio, dentro de una
 * conversacion puntual (no hay una unica conversacion por negocio: la
 * persona puede tener varias, como distintos chats). Si no se manda
 * `idConversacion`, se crea una nueva (primer mensaje de un chat nuevo).
 * `idNegocio` ya fue validado como propio del usuario por el middleware
 * `negocioPropio` antes de llegar aca. Guarda la pregunta y la respuesta, y
 * le manda al modelo el historial reciente para que tenga memoria real
 * dentro de esa conversacion. */
export async function preguntarChat(
  idUsuario: string,
  idNegocio: string,
  pregunta: string,
  idConversacion?: string,
): Promise<RespuestaChat> {
  await consumirCupo(idUsuario);

  let idConv = idConversacion;
  if (idConv) {
    await verificarConversacionPropia(idNegocio, idUsuario, idConv);
  } else {
    idConv = (await crearConversacion(idNegocio, idUsuario)).id;
  }

  const anteriores = await prisma.mensaje.findMany({
    where: { idConversacion: idConv },
    orderBy: { fecha: "desc" },
    take: MENSAJES_DE_CONTEXTO,
    select: { autor: true, contenido: true },
  });
  // Se pidieron del mas nuevo al mas viejo (para "take" el limite correcto);
  // el modelo necesita el orden cronologico real.
  const historial = anteriores.reverse().map((m) => ({
    role: m.autor === "usuario" ? "user" : "assistant",
    content: m.contenido,
  }));

  // Si esta es la primera pregunta de la conversacion, la usamos como
  // titulo (sin gastar una llamada aparte a la IA solo para nombrarla).
  const esPrimeraPregunta = anteriores.length === 0;

  await prisma.mensaje.create({
    data: { idConversacion: idConv, autor: "usuario", contenido: pregunta },
  });
  if (esPrimeraPregunta) {
    await prisma.conversacion.update({
      where: { id: idConv },
      data: { titulo: tituloDesdePregunta(pregunta) },
    });
  }

  let respuestaHttp: Response;
  try {
    respuestaHttp = await fetch(`${config.analisisUrl}/ia/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Token-Servicios": config.tokenEntreServicios ?? "",
      },
      body: JSON.stringify({ id_negocio: idNegocio, pregunta, historial }),
    });
  } catch {
    throw new ErrorDatosInvalidos(
      "No se pudo contactar con el asistente. ¿Esta arrancado?",
    );
  }

  if (!respuestaHttp.ok) {
    throw new ErrorDatosInvalidos(`El asistente respondio ${respuestaHttp.status}`);
  }

  const datos = (await respuestaHttp.json()) as { respuesta: string };

  await prisma.mensaje.create({
    data: { idConversacion: idConv, autor: "ia", contenido: datos.respuesta },
  });

  return {
    respuesta: datos.respuesta,
    cupo: await consultarCupo(idUsuario),
    idConversacion: idConv,
  };
}

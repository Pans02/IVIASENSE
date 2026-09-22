// Chatbot de IA (Mes 3): guarda el cupo diario por usuario, guarda el
// historial de la conversacion, y reenvia la pregunta (con ese historial,
// para que el modelo tenga memoria real) al servicio de analisis (Python),
// que es quien de verdad habla con el modelo de lenguaje. Ver decision
// 0005-agentes-de-ia.md.
//
// El cupo es por PERSONA, no por negocio (si un usuario tiene varios
// negocios, comparten el mismo cupo del dia) - asi tener mas negocios no da
// mas presupuesto gratis.

import type { Hallazgo } from "@iviasense/tipos";
import { prisma } from "../../base-de-datos/cliente.js";
import { config } from "../../configuracion/entorno.js";
import { ErrorCupoIaAgotado, ErrorDatosInvalidos } from "../../comun/errores.js";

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

/** Una sola conversacion por negocio+usuario (V1 simple: no hay "sesiones"
 * separadas, es un hilo continuo, como un chat de toda la vida con la misma
 * persona). Se crea la primera vez que se pregunta algo. */
async function obtenerOCrearConversacion(
  idNegocio: string,
  idUsuario: string,
): Promise<string> {
  const existente = await prisma.conversacion.findFirst({
    where: { idNegocio, idUsuario },
    orderBy: { fechaCreacion: "desc" },
    select: { id: true },
  });
  if (existente) return existente.id;

  const nueva = await prisma.conversacion.create({
    data: { idNegocio, idUsuario },
    select: { id: true },
  });
  return nueva.id;
}

/** Historial completo de la conversacion de un negocio, para mostrarlo en
 * la pantalla de chat al abrirla. */
export async function obtenerHistorial(
  idNegocio: string,
  idUsuario: string,
): Promise<MensajeChat[]> {
  const conversacion = await prisma.conversacion.findFirst({
    where: { idNegocio, idUsuario },
    orderBy: { fechaCreacion: "desc" },
    select: { id: true },
  });
  if (!conversacion) return [];

  const mensajes = await prisma.mensaje.findMany({
    where: { idConversacion: conversacion.id },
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
}

/** Le hace una pregunta al chatbot sobre un negocio. `idNegocio` ya fue
 * validado como propio del usuario por el middleware `negocioPropio` antes
 * de llegar aca. Guarda la pregunta y la respuesta, y le manda al modelo el
 * historial reciente para que tenga memoria real de la conversacion. */
export async function preguntarChat(
  idUsuario: string,
  idNegocio: string,
  pregunta: string,
): Promise<RespuestaChat> {
  await consumirCupo(idUsuario);

  const idConversacion = await obtenerOCrearConversacion(idNegocio, idUsuario);

  const anteriores = await prisma.mensaje.findMany({
    where: { idConversacion },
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

  await prisma.mensaje.create({
    data: { idConversacion, autor: "usuario", contenido: pregunta },
  });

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
    data: { idConversacion, autor: "ia", contenido: datos.respuesta },
  });

  return { respuesta: datos.respuesta, cupo: await consultarCupo(idUsuario) };
}

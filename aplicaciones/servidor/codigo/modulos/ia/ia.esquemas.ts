// Validacion de la pregunta que le llega al chatbot de IA (Mes 3).

import { z } from "zod";

export const esquemaPreguntaChat = z.object({
  pregunta: z
    .string()
    .trim()
    .min(1, "La pregunta no puede estar vacia")
    .max(500, "La pregunta es demasiado larga (maximo 500 caracteres)"),
  // Si no se manda, el servicio crea una conversacion nueva (Semana 13:
  // varias conversaciones por negocio, no una sola de por vida).
  idConversacion: z.string().cuid().optional(),
});

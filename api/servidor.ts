// Punto de entrada del servidor (Express) como funcion de Vercel.
//
// En local el servidor arranca con app.listen() (codigo/principal.ts). En
// Vercel no hay un proceso siempre encendido: cada peticion a /api/* llega a
// esta funcion (ver "rewrites" en vercel.json, que conserva la ruta original)
// y Express la atiende igual que en local.

import { crearServidor } from "../aplicaciones/servidor/codigo/aplicacion/servidor.js";

export default crearServidor();

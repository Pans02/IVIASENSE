// Punto de entrada: crea el servidor y lo pone a escuchar.

import { config } from "./configuracion/entorno.js";
import { registro } from "./comun/registro.js";
import { crearServidor } from "./aplicacion/servidor.js";

const app = crearServidor();

const servidor = app.listen(config.puerto, () => {
  registro.info(
    `Servidor escuchando en http://localhost:${config.puerto} (entorno: ${config.entorno})`,
  );
});

// Cierre ordenado al recibir la senal de parada (Ctrl+C, Docker).
for (const senal of ["SIGINT", "SIGTERM"] as const) {
  process.on(senal, () => {
    registro.info(`Senal ${senal} recibida, cerrando servidor...`);
    servidor.close(() => process.exit(0));
  });
}

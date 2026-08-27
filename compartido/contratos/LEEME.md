# compartido / contratos

Descripción de las APIs en formato OpenAPI:

- `servidor.yaml` — API que el servidor expone a la web.
- `analisis.yaml` — API interna del servicio de análisis (incluye las rutas
  `/ia/*` reservadas para el Mes 3).

A partir de estos archivos se pueden generar clientes para llamar a las APIs sin
escribir el código a mano.

Se empieza a rellenar cuando el servidor tenga varios endpoints (Mes 1,
Semana 4). En ese momento esta carpeta pasa a ser un paquete del monorepo
(se anade a `workspaces` en el package.json de la raiz).

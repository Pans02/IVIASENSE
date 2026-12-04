"""Punto de entrada del servicio de analisis como proyecto propio de Vercel.

Va en un proyecto de Vercel separado del de la web y el servidor (Root
Directory = aplicaciones/analisis): Vercel no logra compilar funciones de Node
y de Python en el mismo proyecto (el enlace lib64 del entorno de Python rompe
la compilacion de Node, comprobado reproduciendo `vercel build`). Solo lo
llama el servidor Node, con el TOKEN_ENTRE_SERVICIOS.
"""

import sys
from pathlib import Path

# La raiz del servicio (donde esta el paquete "codigo"), un nivel arriba de api/.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from codigo.api.principal import app  # noqa: E402,F401

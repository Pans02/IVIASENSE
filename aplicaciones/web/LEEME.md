# web

Interfaz web de IVIASENSE. React + Vite + TypeScript.

Lo que ve y usa el dueño del negocio: inicio de sesión, lista de negocios, panel
con indicadores y gráficos, carga de archivos y chat.

Diseño: interfaz propia, moderna y con animaciones (ver
[decisión 0006](../../documentacion/decisiones/0006-diseno-visual.md)).
No se usa Metabase.

## Estructura prevista (se crea en la Semana 2 del Mes 1)

```
codigo/
  aplicacion/        Arranque, proveedores, navegación
  paginas/           Una pantalla por ruta
  funcionalidades/   Una carpeta por área: acceso, negocios, importacion, panel, chat
  componentes/       Sistema de diseño (botones, tarjetas, formularios, gráficos)
  estilos/           Tailwind y tokens de diseño (colores, tipografía, espaciado)
  utilidades/        Cliente de la API, ayudas de sesión
  hooks/
  tipos/
```

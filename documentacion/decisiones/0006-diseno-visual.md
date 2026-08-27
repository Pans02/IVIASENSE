# 0006 — Diseño visual (interfaz propia, sin Metabase)

## Contexto

El objetivo es una plataforma con identidad propia, moderna y agradable, en
lenguaje entendible por cualquier usuario, con el chat integrado en el mismo
flujo. El documento mencionaba "Metabase / Chart.js" como opciones.

## Decisión

**Se descarta Metabase.** Se construye una interfaz propia con:

- **React + Vite + TypeScript**.
- **Tailwind CSS** como base de estilos.
- **Componentes propios** partiendo de primitivas accesibles (estilo shadcn/ui,
  que se copian al proyecto y se re-estilizan por completo; no tienen aspecto de
  librería genérica).
- **Animaciones** con Framer Motion: transiciones entre páginas, aparición de
  tarjetas en cascada, contadores animados en los indicadores, estados de carga
  con esqueletos.
- **Gráficos** con Recharts, con la misma paleta que el resto de la interfaz.
- **Iconos** con Lucide.
- **Modo claro y oscuro** desde el inicio.

## Fundamentos de diseño (primera tarea de interfaz)

Antes de construir pantallas se define un documento + tokens en código con:
paleta de marca y acentos (con gradientes), pareja tipográfica con carácter,
escala de espaciado y de radios, sombras/profundidad, y reglas de movimiento.
Eso es lo que evita que se vea "genérico".

## Motivo para descartar Metabase

- Es una aplicación aparte, pesada (máquina virtual de Java + su propia base de
  datos) y con interfaz genérica que no permite el diseño a medida buscado.
- Complica integrar el chatbot en el mismo flujo.
- Es demasiado pesada para el servidor local (Xiaomi).

## Inspiración

Se usan referencias de estilo (herramientas tipo Stitch, Pinterest, galerías de
diseño) solo como guía visual. Se recrean los patrones con tokens y componentes
propios, sin copiar recursos ni código con derechos de autor.

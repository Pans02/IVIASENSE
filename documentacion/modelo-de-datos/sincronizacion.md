# Sincronización entre el modelo operativo y el analítico

## Idea general

- `gestion.negocios` es el **maestro**.
- `analitica.dim_negocio` es una **copia** con la misma clave (`id_negocio`).
  Relación 1 a 1.
- En el MVP la copia es de "sobrescritura" (si el negocio cambia de nombre, se
  actualiza la copia). Más adelante se puede guardar historial de cambios.

## Cuándo se sincroniza

### 1. Al crear o editar un negocio

El servidor, en la **misma transacción** en que guarda el cambio en
`gestion.negocios`, hace un *upsert* en `analitica.dim_negocio`.
Es atómico y no necesita colas.

### 2. Al procesar datos cargados (ETL)

```
Archivo subido
   │  el servidor lo guarda y crea:
   ▼
gestion.archivos → gestion.importaciones → gestion.datos_en_bruto
   │
   │  el servidor llama al servicio de análisis:
   │  POST /etl/ejecutar { id_importacion }
   ▼
Servicio de análisis (Python, Pandas + SQLAlchemy):
   1. Lee datos_en_bruto de esa importación (ya sabe a qué negocio pertenece).
   2. Limpia, valida, normaliza y transforma.
   3. Prepara las dimensiones:
        - dim_negocio  (por si acaso, defensivo)
        - dim_tiempo   (rellena el calendario del rango de fechas cargado)
        - dim_producto / dim_cliente / dim_fuente  (con los valores del archivo)
   4. Inserta las filas en fact_ventas, con las claves a las dimensiones y
      SIEMPRE con id_negocio.
   5. Actualiza gestion.importaciones (totales, válidos, errores) y
      gestion.procesos (estado: en_curso → completado / error).
```

El panel lee **solo** del esquema `analitica`.

## Seguridad de cada lado

| | `gestion` (operativo) | `analitica` (panel) |
|---|---|---|
| Aislamiento | Filtrado por `id_negocio` en la capa de acceso a datos; RLS en el Mes 4 | Todas las tablas llevan `id_negocio`; toda consulta lo filtra |
| Quién escribe | Rol `servidor_app` | Rol `servicio_analisis` |
| Quién lee | `servidor_app` | `servidor_app` (solo lectura) para mostrar el panel |
| IA | No aplica | Solo a través de herramientas parametrizadas y ya filtradas por negocio; nunca SQL libre |

## Reconstrucción

Si el esquema `analitica` se corrompe o se quiere recalcular, se vuelven a
procesar todas las importaciones completadas de cada negocio, en orden de fecha.

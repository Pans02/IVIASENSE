# Modelo analítico (esquema `analitica`)

Modelo **estrella** (OLAP): tablas de *dimensiones* (el contexto: cuándo, qué
producto, qué negocio) rodeando tablas de *hechos* (las medidas: cuánto se
vendió, a qué precio). Está pensado para **consultas rápidas del panel**.

No es fuente de verdad: si se borra, se reconstruye desde el modelo operativo.

## Dimensiones

| Tabla | Descripción | Campos principales |
|---|---|---|
| `dim_tiempo` | Calendario. Es la única dimensión **compartida** entre negocios | id_tiempo, fecha, dia, mes, trimestre, ano, semana, es_fin_de_semana, es_feriado |
| `dim_negocio` | Copia del negocio para el análisis | id_negocio, nombre, sector, region, tamano, fecha_inicio, estado |
| `dim_producto` | Catálogo de productos **de cada negocio** | id_producto, **id_negocio**, nombre, categoria, subcategoria, marca, unidad_medida, descripcion |
| `dim_cliente` | Clientes **de cada negocio** (opcional según los datos cargados) | id_cliente, **id_negocio**, segmento, tipo_cliente, region, ciudad, rango_edad, genero |
| `dim_fuente` | De qué archivo / sistema vino el dato | id_fuente, **id_negocio**, nombre, tipo_fuente, sistema_origen, descripcion |

## Hechos

| Tabla | Descripción | Campos principales |
|---|---|---|
| `fact_ventas` | Hecho principal. Una fila por venta / línea de venta | id_venta, id_tiempo, id_negocio, id_producto, id_cliente, id_fuente, cantidad, precio_unitario, descuento, ingreso, costo, margen, impuesto |
| `fact_costos` | *(opcional)* Costos por período/producto | id_tiempo, id_negocio, id_producto, costo, costo_total |
| `fact_inventario` | *(opcional)* Existencias y movimientos | id_tiempo, id_negocio, id_producto, stock_inicial, stock_final, entradas, salidas |
| `fact_devoluciones` | *(opcional)* Devoluciones | id_tiempo, id_negocio, id_producto, cantidad_devuelta, monto_devuelto |

En el MVP se implementan `dim_tiempo`, `dim_negocio`, `dim_producto` y
`fact_ventas`. El resto se añade cuando los datos cargados lo justifiquen.

## Aislamiento

Todas las dimensiones de negocio y todos los hechos llevan `id_negocio`.
Toda consulta del panel filtra `WHERE id_negocio = negocio_activo`.
Única excepción: `dim_tiempo` (es solo un calendario, no tiene datos de nadie).

## Diferencia respecto al diagrama original de la tesis

En el diagrama, `dim_producto`, `dim_cliente` y `dim_fuente` no tenían
`id_negocio`. Se añade, porque cada negocio tiene su propio catálogo y no deben
mezclarse.

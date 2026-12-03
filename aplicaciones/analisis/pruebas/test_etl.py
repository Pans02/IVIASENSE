"""Pruebas de la parte del ETL que no necesita base de datos:
mapeo de columnas y limpieza de valores.
"""

from datetime import date

import pandas as pd

from codigo.etl.limpieza import a_fecha, a_numero, clave_tiempo
from codigo.etl.mapeo import (
    faltan_obligatorias,
    inferir_por_contenido,
    mapear_columnas,
    normalizar,
    validar_por_contenido,
)
from codigo.etl.proceso import _transformar


def test_normalizar_quita_tildes_y_signos():
    assert normalizar("  Precio Unitario ($) ") == "precio unitario"
    assert normalizar("Año de venta") == "ano de venta"


def test_mapea_nombres_habituales():
    mapa = mapear_columnas(
        ["Fecha venta", "Producto", "Cant.", "Precio unitario", "Costo"]
    )
    assert mapa["fecha"] == "Fecha venta"
    assert mapa["producto"] == "Producto"
    assert mapa["cantidad"] == "Cant."
    assert mapa["precio"] == "Precio unitario"
    assert mapa["costo"] == "Costo"
    assert faltan_obligatorias(mapa) == []


def test_producto_y_cantidad_ya_no_son_obligatorios():
    # Semana 19: un archivo de gastos/finanzas sin "producto" ni "cantidad"
    # (por ejemplo, un libro de caja simple: fecha + a quien + monto) debe
    # poder cargarse igual - "monto" ya es sinonimo de "total".
    mapa = mapear_columnas(["fecha", "cliente", "monto"])
    assert mapa["producto"] is None
    assert mapa["cantidad"] is None
    assert faltan_obligatorias(mapa) == []


def test_solo_fecha_y_precio_o_total_son_obligatorios():
    # Sin fecha, no hay con que armar una tendencia: no se puede evitar.
    mapa = mapear_columnas(["cliente", "monto"])
    assert faltan_obligatorias(mapa) == ["fecha"]

    # Sin ningun dato de dinero, tampoco hay nada que analizar.
    mapa2 = mapear_columnas(["fecha", "cliente"])
    assert faltan_obligatorias(mapa2) == ["precio o total"]


def test_sucursal_y_medio_pago_son_opcionales():
    # Sin esas columnas, el archivo se sigue procesando (no son obligatorias).
    mapa_sin = mapear_columnas(["fecha", "producto", "cantidad", "precio"])
    assert mapa_sin["sucursal"] is None
    assert mapa_sin["medio_pago"] is None
    assert faltan_obligatorias(mapa_sin) == []

    # Con ellas, se detectan igual que cualquier otro concepto.
    mapa_con = mapear_columnas(
        ["fecha", "producto", "cantidad", "precio", "store_id", "payment method"]
    )
    assert mapa_con["sucursal"] == "store_id"
    assert mapa_con["medio_pago"] == "payment method"


def test_mapea_cabeceras_en_ingles():
    # Planillas de sistemas extranjeros (POS, exports de Kaggle) llegan en ingles.
    mapa = mapear_columnas(
        ["date", "product", "quantity", "unit_price", "line_total"]
    )
    assert mapa["fecha"] == "date"
    assert mapa["producto"] == "product"
    assert mapa["cantidad"] == "quantity"
    assert mapa["precio"] == "unit_price"
    assert mapa["total"] == "line_total"
    assert faltan_obligatorias(mapa) == []

    mapa2 = mapear_columnas(
        ["Date", "Product Category", "Quantity", "Price per Unit", "Total Amount"]
    )
    assert faltan_obligatorias(mapa2) == []


def test_numeros_en_varios_formatos():
    assert a_numero("1.234,56") == 1234.56
    assert a_numero("$ 1.500") == 1500.0
    assert a_numero("2,5") == 2.5
    assert a_numero("300") == 300.0
    assert a_numero("") is None
    assert a_numero("  ") is None


def test_fechas_dia_primero_e_iso():
    assert a_fecha("02/01/2025") == date(2025, 1, 2)
    assert a_fecha("2025-03-15") == date(2025, 3, 15)
    assert a_fecha("no es fecha") is None


def test_clave_de_tiempo():
    assert clave_tiempo(date(2025, 1, 2)) == 20250102
    assert clave_tiempo(date(2026, 12, 31)) == 20261231


# --- inferencia por contenido (Semana 19) ----------------------------------


def test_infiere_fecha_por_contenido_si_el_nombre_no_dice_nada():
    # Encabezados sin ninguna palabra reconocible ("Columna1", "Columna2"):
    # por nombre no se identifica nada, pero los valores si son fechas.
    df = pd.DataFrame(
        {
            "Columna1": ["01/03/2025", "02/03/2025", "03/03/2025", "04/03/2025"],
            "Columna2": ["150000", "230000", "80000", "120000"],
        }
    )
    mapa = mapear_columnas(list(df.columns))
    assert mapa["fecha"] is None  # no se encontro por el nombre

    mapa = inferir_por_contenido(df, mapa)
    assert mapa["fecha"] == "Columna1"
    assert mapa["total"] == "Columna2"
    assert faltan_obligatorias(mapa) == []


def test_no_adivina_cantidad_por_contenido():
    # A proposito: adivinar "cantidad" entre columnas numericas sobrantes es
    # demasiado arriesgado (ver el caso real de mas abajo, con un numero de
    # documento) - se prefiere dejarla sin encontrar (y que se asuma 1 en
    # proceso.py) antes que agarrar la columna numerica equivocada.
    df = pd.DataFrame(
        {
            "fecha": ["01/03/2025", "02/03/2025", "03/03/2025"],
            "Col A": ["2", "5", "1"],
            "Col B": ["2500.50", "6250.0", "1200.75"],
        }
    )
    mapa = mapear_columnas(list(df.columns))
    mapa = inferir_por_contenido(df, mapa)
    assert mapa["cantidad"] is None
    assert mapa["total"] == "Col B"


def test_sin_ninguna_pista_de_dinero_sigue_faltando():
    # Si de verdad no hay ninguna columna que parezca dinero, no se debe
    # inventar una - el archivo sigue sin poder procesarse, con un motivo
    # honesto (no es un bug, es que no hay nada que analizar).
    df = pd.DataFrame({"fecha": ["01/03/2025", "02/03/2025", "03/03/2025"]})
    mapa = mapear_columnas(list(df.columns))
    mapa = inferir_por_contenido(df, mapa)
    assert faltan_obligatorias(mapa) == ["precio o total"]


# --- validacion por contenido: red de seguridad contra falsos positivos del
# --- emparejamiento por nombre (Semana 19) ---------------------------------


def test_centro_de_costo_no_se_confunde_con_costo_unitario():
    # Bug real, encontrado con un archivo contable chileno real: "Centro de
    # Costo" son categorias de texto ("Ventas", "Operaciones"), no montos -
    # pero contiene la palabra "costo", asi que el emparejamiento por nombre
    # lo tomaba igual. validar_por_contenido debe descartarlo.
    df = pd.DataFrame(
        {
            "Fecha": ["01/03/2025", "02/03/2025"],
            "Centro de Costo": ["Operaciones", "Ventas"],
            "Total": ["350000", "80000"],
        }
    )
    mapa = mapear_columnas(list(df.columns))
    assert mapa["costo"] == "Centro de Costo"  # se emparejo por el nombre...

    mapa = validar_por_contenido(df, mapa)
    assert mapa["costo"] is None  # ...pero se descarta: no es numerico


def test_descripcion_no_se_confunde_con_descuento():
    df = pd.DataFrame(
        {
            "Fecha": ["01/03/2025", "02/03/2025"],
            "Descripción": ["Arriendo local", "Compra de harina"],
            "Total": ["350000", "80000"],
        }
    )
    mapa = mapear_columnas(list(df.columns))
    mapa = validar_por_contenido(df, mapa)
    assert mapa["descuento"] is None
    assert mapa["producto"] == "Descripción"  # este si es el uso correcto


def test_archivo_contable_real_completo():
    # Las columnas reales del archivo que disparo el bug (nombres tal cual
    # los trae un export contable chileno tipico): "N Documento" es un folio,
    # no una cantidad - debe quedar sin encontrar, no adivinado.
    df = pd.DataFrame(
        {
            "Fecha": ["01-08-2025", "02-08-2025", "03-08-2025"],
            "N Documento": ["1045", "1046", "1047"],
            "Descripción": ["Arriendo local", "Compra de harina", "Pago de luz"],
            "Centro de Costo": ["Operaciones", "Produccion", "Operaciones"],
            "Total": ["350000", "80000", "45000"],
            "Forma de Pago": ["Transferencia", "Efectivo", "Transferencia"],
        }
    )
    columnas = list(df.columns)
    mapa = mapear_columnas(columnas)
    mapa = validar_por_contenido(df, mapa)
    mapa = inferir_por_contenido(df, mapa)

    assert mapa["fecha"] == "Fecha"
    assert mapa["total"] == "Total"
    assert mapa["producto"] == "Descripción"
    assert mapa["medio_pago"] == "Forma de Pago"
    assert mapa["cantidad"] is None  # nunca "N Documento"
    assert mapa["costo"] is None  # nunca "Centro de Costo"
    assert faltan_obligatorias(mapa) == []

    ventas, errores, _ = _transformar(df, mapa, id_negocio="negocio-1")
    assert errores == 0
    assert len(ventas) == 3
    assert all(v["cantidad"] == 1.0 for v in ventas)  # asumida, no el folio
    assert [v["ingreso"] for v in ventas] == [350000.0, 80000.0, 45000.0]


# --- valores por defecto cuando falta producto o cantidad (Semana 19) ------


def test_archivo_de_gastos_sin_producto_ni_cantidad_se_procesa_igual():
    # El caso real que motivo el cambio de la Semana 19: un libro de gastos
    # simple, sin concepto de "producto" ni de "cantidad" - solo fecha +
    # descripcion + monto. Antes, todo el archivo se rechazaba de entrada.
    # Marcado como tipo="gastos" (Semana 21): sin esto, cada gasto quedaria
    # contado como una venta - ver test_tipo_gastos_no_cuenta_como_ingreso.
    df = pd.DataFrame(
        {
            "fecha": ["01/03/2025", "02/03/2025"],
            "descripcion": ["Arriendo local", "Compra de harina"],
            "monto": ["350000", "80000"],
        }
    )
    mapa = mapear_columnas(list(df.columns))
    mapa = inferir_por_contenido(df, mapa)
    assert faltan_obligatorias(mapa) == []  # no se rechaza el archivo

    ventas, errores, _ = _transformar(df, mapa, id_negocio="negocio-1", tipo="gastos")
    assert errores == 0
    assert len(ventas) == 2
    # cantidad asumida en 1, producto agrupado en un solo item generico.
    assert all(v["cantidad"] == 1.0 for v in ventas)
    # Gasto: el monto va a costo (y resta del margen), nunca a ingreso.
    assert ventas[0]["ingreso"] == 0.0
    assert ventas[0]["costo"] == 350000.0
    assert ventas[0]["margen"] == -350000.0
    assert ventas[1]["ingreso"] == 0.0
    assert ventas[1]["costo"] == 80000.0


# --- tipo de importacion: ventas vs. gastos (Semana 21) --------------------


def test_tipo_gastos_no_cuenta_como_ingreso():
    # El bug real que motivo este cambio: un archivo de gastos ("Gasto
    # operacional $690.200") se estaba cargando como si fuera una venta de
    # $690.200, inflando ingresos y margen con dinero que en realidad salio
    # del negocio.
    df = pd.DataFrame(
        {
            "fecha": ["01/03/2025"],
            "descripcion": ["Gasto operacional"],
            "total": ["690200"],
        }
    )
    mapa = mapear_columnas(list(df.columns))
    mapa = inferir_por_contenido(df, mapa)

    ventas_como_gasto, _, _mezcla1 = _transformar(df, mapa, id_negocio="n1", tipo="gastos")
    assert ventas_como_gasto[0]["ingreso"] == 0.0
    assert ventas_como_gasto[0]["costo"] == 690200.0
    assert ventas_como_gasto[0]["margen"] == -690200.0

    # El mismo archivo, marcado como "ventas" (el default), sigue tratando
    # el monto como ingreso - el comportamiento no cambio para el caso normal.
    ventas_normal, _, _mezcla2 = _transformar(df, mapa, id_negocio="n1", tipo="ventas")
    assert ventas_normal[0]["ingreso"] == 690200.0
    assert ventas_normal[0]["margen"] == 690200.0


def test_tipo_por_defecto_es_ventas():
    df = pd.DataFrame(
        {"fecha": ["01/03/2025"], "producto": ["Pan"], "total": ["1000"]}
    )
    mapa = mapear_columnas(list(df.columns))
    # Sin pasar "tipo": debe comportarse igual que antes de la Semana 21.
    ventas, _, _mezcla3 = _transformar(df, mapa, id_negocio="n1")
    assert ventas[0]["ingreso"] == 1000.0


def test_sin_columna_de_cantidad_se_asume_una_unidad_por_fila():
    df = pd.DataFrame(
        {
            "fecha": ["01/03/2025"],
            "producto": ["Servicio de mantencion"],
            "total": ["45000"],
        }
    )
    mapa = mapear_columnas(list(df.columns))
    ventas, errores, _ = _transformar(df, mapa, id_negocio="negocio-1")
    assert errores == 0
    assert ventas[0]["cantidad"] == 1.0
    assert ventas[0]["producto"] == "Servicio de mantencion"


def test_sin_columna_de_producto_se_agrupa_como_general():
    df = pd.DataFrame(
        {
            "fecha": ["01/03/2025", "02/03/2025"],
            "cantidad": ["3", "1"],
            "precio": ["1000", "2000"],
        }
    )
    mapa = mapear_columnas(list(df.columns))
    ventas, errores, _ = _transformar(df, mapa, id_negocio="negocio-1")
    assert errores == 0
    assert all(v["producto"] == "General" for v in ventas)


def test_columna_vacia_puntual_sigue_descartando_solo_esa_fila():
    # A diferencia de "no existe la columna": si la columna de cantidad SI
    # existe pero una fila puntual la trae vacia, esa fila se descarta como
    # antes - no se le asume 1 (podria ser un error de tipeo, no una
    # ausencia deliberada de la columna).
    df = pd.DataFrame(
        {
            "fecha": ["01/03/2025", "02/03/2025"],
            "producto": ["Pan", "Pan"],
            "cantidad": ["3", ""],
            "precio": ["500", "500"],
        }
    )
    mapa = mapear_columnas(list(df.columns))
    ventas, errores, _ = _transformar(df, mapa, id_negocio="negocio-1")
    assert errores == 1
    assert len(ventas) == 1


# --- posible archivo mezclado: ventas y gastos juntos (Semana 22) ----------


def test_detecta_archivo_con_mezcla_real_de_signos():
    # Un libro de caja informal puede mezclar ingresos (positivos) y gastos
    # (negativos) en el mismo archivo, sin pasar por libros separados de
    # Compras/Ventas (a diferencia de un export formal de un sistema
    # contable chileno, donde el SII exige llevarlos aparte).
    filas = 12
    fechas = [f"{d:02d}/03/2025" for d in range(1, filas + 1)]
    montos = ["1000"] * 7 + ["-1000"] * 5  # 7 positivos, 5 negativos: mezcla real
    df = pd.DataFrame({"fecha": fechas, "producto": ["Item"] * filas, "total": montos})
    mapa = mapear_columnas(list(df.columns))
    _, _, posible_mezcla = _transformar(df, mapa, id_negocio="n1", tipo="ventas")
    assert posible_mezcla is True


def test_no_marca_mezcla_por_unas_pocas_devoluciones():
    # Un par de montos negativos en un archivo de ventas son casi siempre
    # devoluciones normales, no un archivo mezclado - no debe dispararse.
    filas = 20
    fechas = [f"{(d % 28) + 1:02d}/03/2025" for d in range(filas)]
    montos = ["1000"] * 18 + ["-500"] * 2  # solo 2 devoluciones de 20 filas
    df = pd.DataFrame({"fecha": fechas, "producto": ["Item"] * filas, "total": montos})
    mapa = mapear_columnas(list(df.columns))
    _, _, posible_mezcla = _transformar(df, mapa, id_negocio="n1", tipo="ventas")
    assert posible_mezcla is False


def test_archivo_todo_positivo_no_marca_mezcla():
    df = pd.DataFrame(
        {
            "fecha": ["01/03/2025", "02/03/2025", "03/03/2025"],
            "producto": ["Pan", "Pan", "Pan"],
            "total": ["1000", "2000", "1500"],
        }
    )
    mapa = mapear_columnas(list(df.columns))
    _, _, posible_mezcla = _transformar(df, mapa, id_negocio="n1")
    assert posible_mezcla is False


def test_archivo_de_dos_filas_con_columnas_bien_nombradas_se_acepta():
    # Antes, la confirmacion por contenido exigia 3 valores y descartaba
    # "fecha" y "precio" en un archivo de 2 ventas, rechazandolo entero.
    from codigo.etl.mapeo import validar_por_contenido

    df = pd.DataFrame(
        {
            "fecha": ["2026-11-02", "2026-11-03"],
            "producto": ["Torta", "Kuchen"],
            "cantidad": ["2", "1"],
            "precio": ["9000", "7000"],
        }
    )
    mapa = validar_por_contenido(df, mapear_columnas(list(df.columns)))
    assert mapa["fecha"] == "fecha"
    assert mapa["precio"] == "precio"
    assert faltan_obligatorias(mapa) == []

"""Pruebas de la parte del ETL que no necesita base de datos:
mapeo de columnas y limpieza de valores.
"""

from datetime import date

from codigo.etl.limpieza import a_fecha, a_numero, clave_tiempo
from codigo.etl.mapeo import faltan_obligatorias, mapear_columnas, normalizar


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


def test_detecta_columnas_que_faltan():
    mapa = mapear_columnas(["fecha", "cliente", "monto"])
    faltan = faltan_obligatorias(mapa)
    assert "producto" in faltan
    assert "cantidad" in faltan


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

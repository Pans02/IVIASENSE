"""Pruebas de la parte de IA que no necesita red ni base de datos:
formato de montos, armado de filtros, y las reglas de seguridad de
`ejecutar_herramienta` (Semana 9, Mes 3).
"""

import pytest

from codigo.ia.herramientas import (
    DEFINICIONES,
    ErrorHerramienta,
    _filtro_fechas,
    _formatear_monto,
    ejecutar_herramienta,
)


def test_formatear_monto_usa_punto_de_miles_y_moneda():
    # Bug real encontrado probando con Groq: el modelo convertia 353 en
    # "353.000" al intentar formatear el numero el mismo. Por eso el
    # formato se calcula aca, no se le confia al modelo.
    assert _formatear_monto(353, "CLP") == "$353 CLP"
    assert _formatear_monto(1200000, "CLP") == "$1.200.000 CLP"
    assert _formatear_monto(0, "CLP") == "$0 CLP"


def test_formatear_monto_redondea_decimales():
    assert _formatear_monto(1234.6, "CLP") == "$1.235 CLP"


def test_filtro_fechas_vacio_sin_parametros():
    filtro, parametros = _filtro_fechas(None, None, None)
    assert filtro == ""
    assert parametros == {}


def test_filtro_fechas_arma_condiciones_parametrizadas():
    filtro, parametros = _filtro_fechas("2026-01-01", "2026-03-31", "imp-1")
    assert "fecha >= :desde" in filtro
    assert "fecha <= :hasta" in filtro
    assert "id_importacion = :id_importacion" in filtro
    assert parametros == {
        "desde": "2026-01-01",
        "hasta": "2026-03-31",
        "id_importacion": "imp-1",
    }


def test_ejecutar_herramienta_rechaza_nombre_desconocido():
    with pytest.raises(ErrorHerramienta):
        ejecutar_herramienta("borrar_todo", "negocio-1", {})


def test_ejecutar_herramienta_descarta_id_negocio_del_modelo():
    # Seguridad (decision 0005): aunque el modelo mande "id_negocio" en sus
    # argumentos, se usa siempre el que vino de la sesion real, nunca ese.
    llamadas: list[dict] = []

    def _falsa(id_negocio: str, **kwargs) -> dict:
        llamadas.append({"id_negocio": id_negocio, **kwargs})
        return {}

    from codigo.ia import herramientas

    original = herramientas._IMPLEMENTACIONES.get("resumen")
    herramientas._IMPLEMENTACIONES["resumen"] = _falsa
    try:
        ejecutar_herramienta(
            "resumen", "negocio-real", {"id_negocio": "negocio-ajeno", "desde": "2026-01-01"}
        )
    finally:
        herramientas._IMPLEMENTACIONES["resumen"] = original

    assert llamadas == [{"id_negocio": "negocio-real", "desde": "2026-01-01"}]


def test_ejecutar_herramienta_descarta_valores_null_del_modelo():
    # El modelo manda explicitamente "null" para campos opcionales que no
    # usa (ver DEFINICIONES); se descartan para que la funcion aplique su
    # propio valor por defecto en vez de recibir None a la fuerza.
    llamadas: list[dict] = []

    def _falsa(id_negocio: str, **kwargs) -> dict:
        llamadas.append(kwargs)
        return {}

    from codigo.ia import herramientas

    original = herramientas._IMPLEMENTACIONES.get("productos")
    herramientas._IMPLEMENTACIONES["productos"] = _falsa
    try:
        ejecutar_herramienta(
            "productos", "negocio-1", {"desde": None, "direccion": "menos", "limite": None}
        )
    finally:
        herramientas._IMPLEMENTACIONES["productos"] = original

    assert llamadas == [{"direccion": "menos"}]


def test_catalogo_tiene_las_9_herramientas():
    # Semana 11 agrego "comparar_sector" (benchmarking) a las 8 de la Semana 9.
    nombres = sorted(d["function"]["name"] for d in DEFINICIONES)
    assert nombres == [
        "comparar_sector",
        "concentracion",
        "dia_semana",
        "estancados",
        "productos",
        "resumen",
        "tendencia",
        "ventas_medio_pago",
        "ventas_sucursal",
    ]


def test_comparar_sector_no_tiene_parametros_libres():
    # A diferencia de las demas, no acepta rango de fechas (compara todo el
    # historial contra el promedio del rubro) - el modelo no puede mandarle
    # nada que no sea vacio.
    definicion = next(d for d in DEFINICIONES if d["function"]["name"] == "comparar_sector")
    assert definicion["function"]["parameters"]["properties"] == {}

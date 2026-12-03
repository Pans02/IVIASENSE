"""Pruebas de la parte de IA que no necesita red ni base de datos:
formato de montos, armado de filtros, las reglas de seguridad de
`ejecutar_herramienta`, y la limpieza de Markdown de las respuestas
(Semana 9 y 14, Mes 3).
"""

import json

import pytest

from codigo.ia.herramientas import (
    DEFINICIONES,
    ErrorHerramienta,
    _filtro_fechas,
    _formatear_monto,
    _margen_unitario,
    ejecutar_herramienta,
)
from codigo.ia.hallazgos import (
    INSTRUCCIONES_HALLAZGOS,
    MAXIMO_HALLAZGOS,
    MINIMO_HALLAZGOS,
    _lenguaje_simple,
)
from codigo.ia.chat import _texto_contexto_negocio
from codigo.ia.proveedor_ia import ErrorProveedorIa, _cliente, _texto_plano
from codigo.nucleo.configuracion import configuracion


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


def test_catalogo_tiene_las_11_herramientas():
    # Semana 11 agrego "comparar_sector" (benchmarking) a las 8 de la Semana 9.
    # Semana 16 agrego "tendencia_semanal" (ver Nueva seccion de indicadores).
    # Despues se agrego "simular_precio" (escenarios calculados por codigo).
    # "investigar_mercado" es opcional: solo existe si hay CLAVE_TAVILY en .env.
    nombres = sorted(
        d["function"]["name"] for d in DEFINICIONES if d["function"]["name"] != "investigar_mercado"
    )
    assert nombres == [
        "comparar_sector",
        "concentracion",
        "dia_semana",
        "estancados",
        "productos",
        "resumen",
        "simular_precio",
        "tendencia",
        "tendencia_semanal",
        "ventas_medio_pago",
        "ventas_sucursal",
    ]


def test_margen_unitario_divide_margen_por_cantidad():
    assert _margen_unitario(141.2, 74) == pytest.approx(1.9081, rel=1e-3)


def test_margen_unitario_sin_ventas_da_cero():
    # Evita division por cero (producto sin ninguna unidad vendida en el rango).
    assert _margen_unitario(0, 0) == 0.0


def test_productos_acepta_margen_unitario_como_criterio():
    definicion = next(d for d in DEFINICIONES if d["function"]["name"] == "productos")
    criterio = definicion["function"]["parameters"]["properties"]["criterio"]
    assert "margen_unitario" in criterio["enum"]


def test_comparar_sector_no_tiene_parametros_libres():
    # A diferencia de las demas, no acepta rango de fechas (compara todo el
    # historial contra el promedio del rubro) - el modelo no puede mandarle
    # nada que no sea vacio.
    definicion = next(d for d in DEFINICIONES if d["function"]["name"] == "comparar_sector")
    assert definicion["function"]["parameters"]["properties"] == {}


def test_texto_plano_quita_negrita():
    # Bug real visto en el navegador: el modelo obedece la instruccion del
    # system prompt casi siempre, pero no siempre - esto lo garantiza sin
    # depender de que obedezca.
    texto = "El producto que más vendiste es **Te verde**, con 74 unidades."
    assert _texto_plano(texto) == "El producto que más vendiste es Te verde, con 74 unidades."


def test_texto_plano_quita_negrita_con_guion_bajo():
    assert _texto_plano("Tu margen es __40%__ del total.") == "Tu margen es 40% del total."


def test_texto_plano_quita_cursiva():
    assert _texto_plano("Ojo con *este* producto.") == "Ojo con este producto."
    assert _texto_plano("Ojo con _este_ producto.") == "Ojo con este producto."


def test_texto_plano_quita_codigo_en_linea():
    assert _texto_plano("Usa el campo `ingresos_formateado`.") == "Usa el campo ingresos_formateado."


def test_texto_plano_quita_encabezados_y_vinetas():
    texto = "## Resumen\n- Ingresos: $100\n* Margen: $40"
    assert _texto_plano(texto) == "Resumen\n• Ingresos: $100\n• Margen: $40"


def test_texto_plano_no_toca_texto_ya_plano():
    texto = "Tus ventas totales suman $794 CLP, con costos de $476 CLP."
    assert _texto_plano(texto) == texto


def test_texto_plano_no_rompe_valores_dentro_de_un_json():
    # forzar_json (hallazgos.py) manda el texto crudo del modelo a
    # json.loads() despues de limpiarlo - la limpieza no debe romper la
    # sintaxis del JSON, solo el Markdown que haya dentro de los valores.
    crudo = json.dumps({"hallazgos": [{"titulo": "Margen alto", "texto": "Tu **margen** es 40%."}]})
    limpio = _texto_plano(crudo)
    analizado = json.loads(limpio)
    assert analizado["hallazgos"][0]["texto"] == "Tu margen es 40%."


def test_texto_plano_ignora_asterisco_suelto():
    # Un solo asterisco sin pareja (no es Markdown real) se deja tal cual,
    # en vez de arriesgarse a comerse texto de mas.
    assert _texto_plano("Precio: $100 * 2 unidades") == "Precio: $100 * 2 unidades"


def test_hallazgos_pide_al_menos_5_y_no_mas_de_8():
    # Pedido explicito: antes eran 2-4 hallazgos, ahora deben ser ideas
    # accionables y en mayor cantidad (Semana 15).
    assert MINIMO_HALLAZGOS == 5
    assert MAXIMO_HALLAZGOS == 8
    assert str(MINIMO_HALLAZGOS) in INSTRUCCIONES_HALLAZGOS
    assert str(MAXIMO_HALLAZGOS) in INSTRUCCIONES_HALLAZGOS


def test_hallazgos_prohibe_jerga_tecnica_y_pide_accionables():
    # No prueba que el modelo obedezca (eso no se puede probar sin llamar a
    # Groq) - solo confirma que la regla esta en el prompt que se le manda.
    minusculas = INSTRUCCIONES_HALLAZGOS.lower()
    assert "jerga tecnica" in minusculas
    assert "accionable" in minusculas
    assert "prohibido" in minusculas


def test_hallazgos_prohibe_devolver_investigacion_al_dueno():
    # Pedido real del usuario (Semana 22): hallazgos tipo "investiga que
    # cambio en agosto" le dan trabajo de vuelta al dueno en vez de una
    # respuesta o accion - el prompt debe prohibirlo explicitamente y dar un
    # ejemplo de como convertir eso en una accion concreta.
    minusculas = INSTRUCCIONES_HALLAZGOS.lower()
    assert "investigar" in minusculas or "investiga" in minusculas
    assert "hipotesis" in minusculas or "accion concreta posible" in minusculas


def test_lenguaje_simple_cambia_ticket_promedio():
    # Bug real visto en el navegador: el modelo prohibio "ticket promedio"
    # en su propio prompt y lo uso igual - esto lo garantiza sin depender
    # de que obedezca (mismo criterio que _texto_plano con el Markdown).
    texto = "Ofrece un combo para subir el ticket promedio de cada cliente."
    assert _lenguaje_simple(texto) == (
        "Ofrece un combo para subir el gasto promedio por venta de cada cliente."
    )


def test_lenguaje_simple_cambia_ticket_suelto():
    # No siempre viene como "ticket promedio" exacto - tambien se vio
    # "aumentar ticket" en vivo. La palabra sola es la red de seguridad.
    assert _lenguaje_simple("Arma un combo para aumentar ticket.") == (
        "Arma un combo para aumentar monto de cada compra."
    )


def test_lenguaje_simple_cambia_anglicismos():
    # Otro visto en vivo: el modelo escribio "Bundle te y galletas" como
    # titulo, pese a que el prompt no lo mencionaba como ejemplo todavia.
    assert _lenguaje_simple("Bundle de té y galletas") == "combo de té y galletas"


def test_lenguaje_simple_no_toca_texto_ya_simple():
    texto = "Los sabados vendes el doble; hazlos tu dia de promociones."
    assert _lenguaje_simple(texto) == texto


# --- contexto del negocio (rubro/ubicacion) para chat y hallazgos (Semana 22) ---


def test_contexto_negocio_menciona_nombre_rubro_y_ubicacion():
    texto = _texto_contexto_negocio(
        {"nombre": "Barberia Don Jose", "rubro": "peluqueria", "comuna": "Nunoa", "region": "Metropolitana"}
    )
    assert "Barberia Don Jose" in texto
    assert "peluqueria" in texto
    assert "Nunoa" in texto


def test_contexto_negocio_vacio_no_inventa_nada():
    # Sin datos cargados, no se debe inventar un rubro - el negocio de
    # ejemplo o uno recien creado puede no tener sector/area aun.
    assert _texto_contexto_negocio({}) == ""


def test_contexto_negocio_usa_sector_si_no_hay_rubro_especifico():
    texto = _texto_contexto_negocio({"nombre": "Tienda X", "sector": "Comercio"})
    assert "Comercio" in texto


@pytest.mark.parametrize(
    ("proveedor", "url", "modelo", "url_esperada", "modelo_esperado"),
    [
        ("groq", None, None, "https://api.groq.com", "openai/gpt-oss-120b"),
        ("xai", None, None, "https://api.x.ai/v1/", "grok-3-mini"),
        ("openrouter", "", "", "https://openrouter.ai/api/v1/", "openai/gpt-oss-120b:free"),
        ("xai", None, "grok-4", "https://api.x.ai/v1/", "grok-4"),
        ("ollama", "http://localhost:11434/v1", "llama3.1", "http://localhost:11434/v1/", "llama3.1"),
    ],
)
def test_cliente_elige_direccion_y_modelo_segun_proveedor(
    monkeypatch, proveedor, url, modelo, url_esperada, modelo_esperado
):
    # Cambiar de proveedor de IA tiene que ser solo editar .env (sin red:
    # crear el cliente no hace ninguna llamada).
    monkeypatch.setattr(configuracion, "proveedor_ia", proveedor)
    monkeypatch.setattr(configuracion, "clave_ia", "clave-de-prueba")
    monkeypatch.setattr(configuracion, "url_ia", url)
    monkeypatch.setattr(configuracion, "modelo_ia", modelo)
    cliente, modelo_elegido = _cliente()
    assert str(cliente.base_url).startswith(url_esperada)
    assert modelo_elegido == modelo_esperado


def test_cliente_sin_clave_o_proveedor_desconocido_da_error_claro(monkeypatch):
    monkeypatch.setattr(configuracion, "url_ia", None)
    monkeypatch.setattr(configuracion, "clave_ia", None)
    with pytest.raises(ErrorProveedorIa, match="CLAVE_IA"):
        _cliente()
    monkeypatch.setattr(configuracion, "clave_ia", "clave-de-prueba")
    monkeypatch.setattr(configuracion, "proveedor_ia", "inventado")
    with pytest.raises(ErrorProveedorIa, match="no soportado"):
        _cliente()


class _FilaFalsa(dict):
    pass


def _motor_falso(filas):
    """Motor de base de datos de mentira que devuelve `filas` a cualquier consulta."""

    class _Resultado:
        def mappings(self):
            return self

        def all(self):
            return filas

    class _Conexion:
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def execute(self, *a, **k):
            return _Resultado()

    class _Motor:
        def connect(self):
            return _Conexion()

    return lambda: _Motor()


def test_simular_precio_toda_la_subida_pasa_a_ganancia(monkeypatch):
    # Caso real del negocio demo: Galletas, 79 unidades, $439 de ingreso,
    # $175,60 de ganancia. Subir 10% suma $43,90 de ingreso y esos mismos
    # $43,90 de ganancia (el costo no cambia): $219,50, no $193 (lo que
    # calculaba el modelo solo, subiendo la ganancia tambien un 10%).
    from codigo.ia import herramientas

    monkeypatch.setattr(herramientas, "moneda_del_negocio", lambda _id: "CLP")
    monkeypatch.setattr(
        herramientas,
        "motor",
        _motor_falso([{"nombre_producto": "Galletas", "cantidad": 79, "ingresos": 439, "costos": 263.4, "margen": 175.6}]),
    )
    r = herramientas._simular_precio("n1", "galletas", 10)
    assert r["si_vende_las_mismas_unidades"]["ganancia_formateado"] == "$220 CLP"
    assert r["si_vende_las_mismas_unidades"]["ingresos_formateado"] == "$483 CLP"
    # Con el precio nuevo cada unidad deja 219,5/79; para ganar 175,6 bastan 63,2 unidades.
    assert r["punto_de_equilibrio"]["unidades_minimas_para_ganar_lo_mismo"] == pytest.approx(63.2, abs=0.1)
    assert r["punto_de_equilibrio"]["ventas_que_se_pueden_perder_porcentaje"] == pytest.approx(20.0, abs=0.1)


def test_simular_precio_bajar_bajo_el_costo_avisa_perdida(monkeypatch):
    from codigo.ia import herramientas

    monkeypatch.setattr(herramientas, "moneda_del_negocio", lambda _id: "CLP")
    monkeypatch.setattr(
        herramientas,
        "motor",
        _motor_falso([{"nombre_producto": "Te", "cantidad": 10, "ingresos": 100, "costos": 60, "margen": 40}]),
    )
    r = herramientas._simular_precio("n1", "te", -50)
    assert "advertencia" in r


def test_fecha_imposible_da_error_de_herramienta_no_de_base_de_datos():
    with pytest.raises(ErrorHerramienta, match="invalida"):
        _filtro_fechas("2025-02-30", None, None)

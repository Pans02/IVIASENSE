"""Pruebas del verificador de cifras y del contexto de la fecha."""
from datetime import date

from codigo.ia.contexto_temporal import (
    contexto_temporal,
    domingo_de_pascua,
    estacion,
    proximas_fechas,
    texto_contexto_temporal,
)
from codigo.ia.herramientas import porcentaje_de
from codigo.ia.verificacion import cifras_no_verificadas, extraer_cifras

RESULTADO_SIMULACION = {
    "unidades_vendidas_en_el_periodo": 174.0,
    "ingresos_actuales_formateado": "$435.000 CLP",
    "ganancia_actual_formateado": "$243.600 CLP",
    "si_vende_las_mismas_unidades": {"diferencia_ganancia_formateado": "$43.500 CLP"},
    "punto_de_equilibrio": {
        "unidades_minimas_para_ganar_lo_mismo": 147.6,
        "ventas_que_se_pueden_perder_porcentaje": 15.2,
    },
}


def test_extrae_montos_porcentajes_y_numeros_con_formato_chileno():
    cifras = extraer_cifras("Vendiste $4.208.850, un 50,5 % de margen, en 1.835 ventas.")
    assert [(v, t) for _, v, t in cifras] == [
        (4208850.0, "monto"),
        (50.5, "porcentaje"),
        (1835.0, "numero"),
    ]


def test_ignora_numeros_chicos_sin_unidad_y_anos():
    assert extraer_cifras("En febrero de 2025, 3 productos vendieron el 18 de marzo.") == []


def test_respuesta_con_cifras_de_la_herramienta_queda_verificada():
    texto = (
        "Si subes el kuchen un 10 %, la ganancia pasa de $243.600 CLP y ganas $43.500 CLP más. "
        "Podrías vender 147,6 unidades, perder hasta un 15,2 % de ventas y ganar lo mismo."
    )
    assert cifras_no_verificadas(texto, ["¿Y si subo el kuchen un 10 %?", RESULTADO_SIMULACION]) == []


def test_tolera_redondeo_de_porcentajes():
    assert cifras_no_verificadas("Podrías perder cerca de un 15 % de ventas.", [RESULTADO_SIMULACION]) == []


def test_detecta_una_cifra_inventada():
    faltan = cifras_no_verificadas("Tu ganancia sería de $310.000 CLP.", [RESULTADO_SIMULACION])
    assert faltan == ["$310.000"]


def test_acepta_porcentajes_expresados_como_fraccion():
    assert cifras_no_verificadas("El margen es de 35 %.", [{"margen_porcentaje": 0.35}]) == []


def test_porcentaje_de_redondea_y_evita_division_por_cero():
    assert porcentaje_de(940250, 4208850) == 22.3
    assert porcentaje_de(10, 0) == 0.0


def test_estacion_en_el_hemisferio_sur():
    assert estacion(date(2026, 12, 26)) == "verano"
    assert estacion(date(2026, 7, 10)) == "invierno"
    assert estacion(date(2026, 4, 1)) == "otoño"
    assert estacion(date(2026, 10, 1)) == "primavera"


def test_domingo_de_pascua_conocido():
    assert domingo_de_pascua(2026) == date(2026, 4, 5)
    assert domingo_de_pascua(2025) == date(2025, 4, 20)


def test_proximas_fechas_cruzan_el_ano():
    nombres = [nombre for _, nombre in proximas_fechas(date(2026, 12, 26))]
    assert nombres == ["Año Nuevo (feriado)"]


def test_proximas_fechas_antes_de_fiestas_patrias():
    nombres = [nombre for _, nombre in proximas_fechas(date(2026, 9, 1))]
    assert "Fiestas Patrias (feriado)" in nombres


def test_contexto_temporal_para_hallazgos_y_chat():
    datos = contexto_temporal(date(2026, 9, 1))
    assert datos["estacion_en_chile"] == "primavera"
    assert datos["fechas_importantes_proximas"]
    texto = texto_contexto_temporal(date(2026, 9, 1))
    assert "primavera" in texto and "Fiestas Patrias" in texto and "nunca para explicar ventas pasadas" in texto


def _chat_simulado(monkeypatch, respuestas):
    """Prepara el chat con un modelo falso que entrega `respuestas` en orden."""
    from codigo.ia import chat
    from codigo.ia.proveedor_ia import LlamadaHerramienta, RespuestaIa

    cola = list(respuestas)
    llamadas = []

    def generar_falso(mensajes, herramientas=None, **_):
        llamadas.append([dict(m) for m in mensajes])
        return cola.pop(0)

    monkeypatch.setattr(chat, "generar_respuesta", generar_falso)
    monkeypatch.setattr(chat, "moneda_del_negocio", lambda _id: "CLP")
    monkeypatch.setattr(chat, "contexto_del_negocio", lambda _id: {})
    monkeypatch.setattr(chat, "rango_de_datos", lambda _id: None)
    monkeypatch.setattr(
        chat, "ejecutar_herramienta", lambda nombre, _id, _args: {"ingresos_formateado": "$1.102 CLP"}
    )
    pedir_resumen = RespuestaIa(texto=None, llamadas_herramientas=[LlamadaHerramienta("1", "resumen", {})])
    return chat, llamadas, pedir_resumen, RespuestaIa


def test_chat_pide_corregir_una_cifra_inventada(monkeypatch):
    chat, llamadas, pedir, R = _chat_simulado(monkeypatch, [])
    llamadas.clear()
    cola = [pedir, R(texto="Vendiste $9.999 CLP."), R(texto="Vendiste $1.102 CLP.")]
    monkeypatch.setattr(chat, "generar_respuesta", lambda m, herramientas=None, **_: (llamadas.append(m), cola.pop(0))[1])
    assert chat.responder("negocio-1", "¿Cuánto vendí?") == "Vendiste $1.102 CLP."
    ultimo_aviso = llamadas[-1][-1]["content"]
    assert "Revision automatica" in ultimo_aviso and "$9.999" in ultimo_aviso


def test_chat_avisa_si_la_cifra_sigue_sin_respaldo(monkeypatch):
    chat, llamadas, pedir, R = _chat_simulado(monkeypatch, [])
    cola = [pedir, R(texto="Vendiste $9.999 CLP."), R(texto="Vendiste $8.888 CLP.")]
    monkeypatch.setattr(chat, "generar_respuesta", lambda m, herramientas=None, **_: cola.pop(0))
    respuesta = chat.responder("negocio-1", "¿Cuánto vendí?")
    assert respuesta.startswith("Vendiste $8.888 CLP.")
    assert "no se pudieron comprobar" in respuesta and "$8.888" in respuesta


def test_chat_entrega_con_aviso_si_la_correccion_falla_por_el_proveedor(monkeypatch):
    from codigo.ia.proveedor_ia import ErrorProveedorIa

    chat, _, pedir, R = _chat_simulado(monkeypatch, [])
    cola = [pedir, R(texto="Vendiste $9.999 CLP.")]

    def generar(m, herramientas=None, **_):
        if not cola:
            raise ErrorProveedorIa("limite de tokens por minuto")
        return cola.pop(0)

    monkeypatch.setattr(chat, "generar_respuesta", generar)
    respuesta = chat.responder("negocio-1", "¿Cuánto vendí?")
    assert respuesta.startswith("Vendiste $9.999 CLP.") and "no se pudieron comprobar" in respuesta


def test_chat_obliga_a_responder_si_se_agotan_las_vueltas(monkeypatch):
    chat, _, pedir, R = _chat_simulado(monkeypatch, [])
    permisos = []

    def generar(m, herramientas=None, permitir_herramientas=True, **_):
        permisos.append(permitir_herramientas)
        return pedir if permitir_herramientas else R(texto="Vendiste $1.102 CLP.")

    monkeypatch.setattr(chat, "generar_respuesta", generar)
    assert chat.responder("negocio-1", "¿Qué me recomiendas?") == "Vendiste $1.102 CLP."
    assert permisos == [True] * chat.MAXIMO_VUELTAS_HERRAMIENTAS + [False]


def test_chat_reintenta_si_el_modelo_inventa_una_herramienta(monkeypatch):
    from codigo.ia.proveedor_ia import ErrorProveedorIa

    chat, _, _, R = _chat_simulado(monkeypatch, [])
    intentos = []

    def generar(m, herramientas=None, **_):
        intentos.append(1)
        if len(intentos) == 1:
            raise ErrorProveedorIa("Error code: 400 - tool_use_failed: 'trend_semanal'")
        return R(texto="No tengo ventas cargadas todavia.")

    monkeypatch.setattr(chat, "generar_respuesta", generar)
    assert chat.responder("negocio-1", "¿Cómo voy?") == "No tengo ventas cargadas todavia."
    assert len(intentos) == 2


def test_entiende_mil_lucas_y_millones():
    cifras = extraer_cifras("Supera $40 mil, tengo 500 lucas y vendió 2 millones.")
    assert [(v, t) for _, v, t in cifras] == [(40000.0, "monto"), (500000.0, "monto"), (2000000.0, "numero")]


def test_presupuesto_del_usuario_en_otra_forma_se_acepta():
    # El usuario escribe "500 lucas" o "500 mil" y el modelo responde "$500.000".
    assert cifras_no_verificadas("Con su presupuesto de $500.000...", ["tengo 500 lucas pa invertir"]) == []
    assert cifras_no_verificadas("Con su presupuesto de $500.000...", ["tengo 500 mil de presupuesto"]) == []


def test_cifra_redondeada_con_mil_se_acepta_pero_no_una_inventada():
    datos = [{"ganancia_extra": 43500}]
    assert cifras_no_verificadas("La ganancia adicional supera $40 mil.", datos) == []
    assert cifras_no_verificadas("La ganancia adicional sería de $90 mil.", datos) == ["$90 mil"]

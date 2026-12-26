"""Generador automatico de hallazgos del panel (Mes 3, Semana 11).

A diferencia del chatbot (que conversa porque alguien le pregunta), esto NO
es una conversacion: se dispara solo, justo despues de que el ETL procesa un
archivo (ver `codigo/etl/proceso.py`), mira los indicadores del negocio
desde varios angulos a la vez, y escribe entre 5 y 8 ideas concretas y
accionables (no solo observaciones) en lenguaje simple para la pestana
"Hallazgos" del Asistente. El "orquestador" que decide activar esto es
codigo normal (el propio ETL llamando a esta funcion al terminar), sin IA
de por medio en esa decision.

Se guarda en `gestion.negocios.configuracion` (columna JSON que ya existia
para esto, sin necesidad de una tabla nueva).
"""

from __future__ import annotations

import json
import re
from datetime import date
from typing import Any

from sqlalchemy import text

from codigo.etl.bd import motor
from codigo.ia.herramientas import (
    _comparar_sector,
    _concentracion,
    _dia_semana,
    _estancados,
    _productos,
    _resumen,
    _tendencia,
    _tendencia_semanal,
    contexto_del_negocio,
    moneda_del_negocio,
    rango_de_datos,
)
from codigo.ia.contexto_temporal import contexto_temporal
from codigo.ia.proveedor_ia import ErrorProveedorIa, generar_respuesta
from codigo.ia.verificacion import cifras_no_verificadas

# Minimo de hallazgos que se le pide al modelo (antes: 2-4). Si los datos de
# verdad no alcanzan para tantas ideas honestas, el prompt le permite
# escribir menos - nunca se le exige inventar uno para completar la cuota.
MINIMO_HALLAZGOS = 5
MAXIMO_HALLAZGOS = 8

INSTRUCCIONES_HALLAZGOS = f"""
Eres un asesor de negocio para el dueño de una PYME - no un analista de
datos, un socio que mira los numeros y le dice que hacer con ellos. Se te
dan los indicadores YA CALCULADOS de su negocio: ventas, margenes,
productos, dias de la semana, y como se compara con negocios parecidos de
su mismo rubro. Tu trabajo es leer esos numeros como patrones y proponer
IDEAS CONCRETAS que el dueño pueda usar hoy mismo, sin ser experto en nada.

Reglas, sin excepcion:
- Escribe entre {MINIMO_HALLAZGOS} y {MAXIMO_HALLAZGOS} hallazgos. Apunta
  siempre a {MINIMO_HALLAZGOS} o mas: hay varios indicadores distintos, casi
  siempre alcanza para eso. Si de verdad un dato no da para una idea
  honesta, sáltalo - nunca inventes un hallazgo solo para completar el
  numero.
- Cada hallazgo tiene un "titulo" corto (3-6 palabras) y un "texto" (1-2
  frases, maximo 35 palabras) con una IDEA CONCRETA Y ACCIONABLE: que
  producto empujar o promocionar, en que dia conviene hacer una oferta, que
  producto comprar mas o dejar de comprar, que combo armar con productos
  que se venden juntos, si conviene revisar un precio o un costo, en que
  producto enfocarse por dejar mejor ganancia por unidad (no solo por
  venderse mucho), si hubo alguna semana floja que valga la pena entender,
  o como reaccionar si el negocio esta por debajo de negocios parecidos.
- El JSON trae una clave "negocio" con su rubro y ubicacion (si estan
  cargados). IVIASENSE sirve a cualquier tipo de PYME - una cafeteria, una
  peluqueria, una ferreteria, un restaurante, una tienda de ropa - y "cada
  fila es una venta de un producto" significa cosas distintas segun cual
  sea: para un restaurante, "producto" es un plato; para una peluqueria, un
  servicio que se agenda, no algo que se compre para revender. Usa ese rubro
  para que tus ideas y tu vocabulario tengan sentido para ESE negocio en
  particular (nunca sugieras "comprar mas stock" de un corte de pelo). Si no
  viene el rubro, no lo inventes ni lo asumas: da consejos generales de
  ventas que sirvan igual sin saberlo.
- PROHIBIDO escribir un hallazgo que solo describa un numero sin decir que
  hacer con el ("tus ventas subieron este mes" no sirve; "aprovecha que
  los sabados vendes el doble: hazlos tu dia de promociones" si sirve).
  Si una idea no ayuda a decidir o a actuar, no la escribas.
- PROHIBIDO devolverle al dueño el trabajo de investigar sus propios datos
  ("investiga que paso en agosto", "revisa que cambio en tus costos",
  "averigua por que bajaron las ventas el martes"). Tu ya tienes todos los
  indicadores calculados - tu trabajo es DAR la conclusion o la accion, no
  pedirle a el que la busque. Si de verdad no se puede saber la causa exacta
  solo con estos numeros, igual da una accion concreta posible en base a lo
  que si se ve: en vez de "investiga que paso en agosto" (no sirve), escribe
  "en agosto vendiste el doble que en julio; si hiciste alguna promocion o
  publicidad esos dias, repitela en fechas parecidas este ano" (si sirve:
  propone una hipotesis razonable Y una accion, no una tarea pendiente).
- Lenguaje: el mas simple posible, como si le hablaras a alguien sin
  ningun conocimiento de negocios ni de numeros - ni un niño necesitaria
  ayuda para entenderlo. Nada de jerga tecnica ni anglicismos ("ticket
  promedio", "elasticidad", "SKU", "concentracion de ingresos",
  "benchmark", "bundle") - dilo con palabras de todos los dias y montos
  concretos. Di "combo" o "paquete", nunca "bundle".
- Si un dato no esta disponible, es irrelevante, o no alcanza para una
  conclusion honesta (ej. muy pocos negocios del rubro para comparar
  todavia), no inventes un hallazgo sobre eso.
- El JSON trae "periodo_con_datos" (primera y ultima fecha con ventas). Si
  la ultima fecha no es fin de mes, ese ultimo mes esta INCOMPLETO: nunca lo
  compares con meses completos ni digas que las ventas "bajaron" por eso
  (ej. datos hasta el 5 de marzo: marzo tiene solo 5 dias, no es una caida).
- El JSON trae "contexto_temporal": la estacion del ano en Chile y las
  fechas importantes de las proximas semanas (feriados, Dia de la Madre,
  Fiestas Patrias, Navidad, vacaciones). Si alguna calza con el negocio, usala
  para una idea oportuna (ej. "antes de Fiestas Patrias, ofrece empanadas en
  paquete"), junto con la region y comuna del negocio. Son fechas futuras:
  nunca las uses para explicar ventas pasadas, y nunca inventes cifras ni
  pronosticos a partir de ese contexto.
- Los porcentajes ya vienen calculados en "porcentaje_de_ingresos": usa esos
  valores tal cual y nunca calcules un porcentaje o una division por tu
  cuenta. Cada cifra de tus hallazgos se revisa automaticamente contra los
  indicadores, y un hallazgo con una cifra que no este ahi se descarta.
- Nunca uses Markdown (nada de asteriscos ni encabezados).
- Responde SOLO con JSON valido, con esta forma exacta:
  {{"hallazgos": [{{"titulo": "...", "texto": "..."}}, ...]}}
""".strip()


# El prompt le prohibe estos terminos, pero eso es una instruccion, no una
# garantia (probado en vivo: igual escribio "ticket promedio" pese a estar
# nombrado como ejemplo prohibido). Mismo criterio que con el Markdown
# (proveedor_ia._texto_plano): se limpia siempre, sin depender de que el
# modelo obedezca.
_REEMPLAZOS_JERGA: dict[str, str] = {
    # Frases completas primero (para que salgan bien armadas), y la palabra
    # sola al final como red de seguridad para cualquier otra combinacion
    # ("subir el ticket", "aumentar ticket", etc.) que no se pueda prever
    # una por una.
    "ticket promedio": "gasto promedio por venta",
    "ticket medio": "gasto promedio por venta",
    "ticket de venta": "monto de cada venta",
    "ticket": "monto de cada compra",
    "bundle": "combo",
    "upselling": "venta extra",
    "upsell": "venta extra",
    "cross-selling": "venta de productos complementarios",
    "stock": "inventario",
    "elasticidad de precio": "sensibilidad al precio",
    "elasticidad": "sensibilidad al precio",
    "sku": "producto",
    "concentracion de ingresos": "dependencia de pocos productos",
    "benchmark": "comparación con otros negocios del rubro",
    "kpi": "indicador",
}


def _lenguaje_simple(texto: str) -> str:
    """Cambia los terminos tecnicos que el prompt ya prohibe por su
    equivalente en lenguaje cotidiano, por si el modelo los usa de todas
    formas."""
    resultado = texto
    for jerga, simple in _REEMPLAZOS_JERGA.items():
        # \b...\b: solo la palabra completa, nunca un pedazo de otra palabra
        # (antes "tickets" quedaba como "monto de cada compras").
        resultado = re.sub(
            rf"\b{re.escape(jerga)}\b", simple, resultado, flags=re.IGNORECASE
        )
    return resultado


def _periodo_con_datos(id_negocio: str) -> dict[str, str] | None:
    rango = rango_de_datos(id_negocio)
    if rango is None:
        return None
    return {"primera_fecha": rango[0].isoformat(), "ultima_fecha": rango[1].isoformat()}


def _reunir_datos(id_negocio: str) -> dict[str, Any]:
    """Junta los indicadores clave ya calculados (nunca los recalcula el
    modelo: solo interpreta numeros que ya vienen resueltos). Mientras mas
    angulos distintos vea (ventas por dia, por semana, productos por
    ganancia total y por unidad, comparacion con el rubro...), mas ideas
    concretas y variadas puede proponer - no solo "tu margen es alto", sino
    "promociona los sabados" o "compra mas de este producto y menos de este
    otro" (Semana 16: se agregaron semanas y ganancia por unidad)."""
    return {
        "negocio": contexto_del_negocio(id_negocio),
        "periodo_con_datos": _periodo_con_datos(id_negocio),
        "resumen": _resumen(id_negocio),
        "concentracion": _concentracion(id_negocio),
        "estancados": _estancados(id_negocio, dias_sin_venta=30, limite=5),
        "tendencia_mensual": _tendencia(id_negocio),
        "tendencia_semanal": _tendencia_semanal(id_negocio),
        "productos_mas_ganancia_total": _productos(id_negocio, direccion="mas", criterio="margen", limite=5),
        "productos_menos_ganancia_total": _productos(id_negocio, direccion="menos", criterio="margen", limite=5),
        "productos_mejor_ganancia_por_unidad": _productos(
            id_negocio, direccion="mas", criterio="margen_unitario", limite=5
        ),
        "ventas_por_dia_de_semana": _dia_semana(id_negocio),
        "comparacion_con_el_rubro": _comparar_sector(id_negocio),
        "contexto_temporal": contexto_temporal(date.today()),
    }


def generar_hallazgos(id_negocio: str) -> list[dict[str, str]]:
    """Genera y guarda los hallazgos de un negocio. No lanza si algo falla
    (es un "best effort" disparado por el ETL: un fallo aca nunca debe
    romper la respuesta de "archivo procesado correctamente")."""
    try:
        datos = _reunir_datos(id_negocio)
        if datos["resumen"]["numero_ventas"] <= 0:
            return []

        moneda = moneda_del_negocio(id_negocio)
        mensajes = [
            {"role": "system", "content": INSTRUCCIONES_HALLAZGOS},
            {
                "role": "user",
                "content": json.dumps(
                    {"moneda": moneda, "indicadores": datos}, ensure_ascii=False
                ),
            },
        ]
        respuesta = generar_respuesta(mensajes, forzar_json=True, temperatura=0.4)
        analizado = json.loads(respuesta.texto or "{}")
        hallazgos = [
            {
                "titulo": _lenguaje_simple(str(h.get("titulo", "")).strip()),
                "texto": _lenguaje_simple(str(h.get("texto", "")).strip()),
            }
            for h in analizado.get("hallazgos", [])
            if h.get("titulo") and h.get("texto")
        ]
        # Verificador de cifras: un hallazgo con un numero que no aparece en
        # los indicadores entregados (por ejemplo, un porcentaje que el modelo
        # calculo por su cuenta) se descarta en vez de mostrarse.
        hallazgos = [
            h for h in hallazgos
            if not cifras_no_verificadas(h["titulo"] + " " + h["texto"], [datos])
        ][:MAXIMO_HALLAZGOS]

        _guardar_hallazgos(id_negocio, hallazgos)
        return hallazgos
    except (ErrorProveedorIa, ValueError, TypeError):
        # Best effort: un fallo generando hallazgos nunca debe romper el ETL
        # ni dejar al usuario sin saber que su archivo si se proceso bien.
        return []


def obtener_hallazgos_guardados(id_negocio: str) -> list[dict[str, str]]:
    """Los ultimos hallazgos generados para un negocio (o vacio si nunca se
    generaron: negocio sin datos aun, o la generacion fallo)."""
    with motor().connect() as cx:
        fila = cx.execute(
            text("SELECT configuracion FROM gestion.negocios WHERE id = :id"),
            {"id": id_negocio},
        ).first()
    if not fila or not fila[0]:
        return []
    return fila[0].get("hallazgosIA", {}).get("items", [])


def _guardar_hallazgos(id_negocio: str, hallazgos: list[dict[str, str]]) -> None:
    with motor().begin() as cx:
        cx.execute(
            text("""
                UPDATE gestion.negocios
                SET configuracion = configuracion || CAST(:valor AS jsonb)
                WHERE id = :id
            """),
            {
                "id": id_negocio,
                "valor": json.dumps({"hallazgosIA": {"items": hallazgos}}),
            },
        )

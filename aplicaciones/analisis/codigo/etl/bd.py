"""Conexion a PostgreSQL para el ETL (SQLAlchemy Core, consultas de texto)."""

from __future__ import annotations

from sqlalchemy import Engine, create_engine

from codigo.nucleo.configuracion import configuracion

_motor: Engine | None = None


def motor() -> Engine:
    """Devuelve el motor de conexion (uno solo para todo el servicio)."""
    global _motor
    if _motor is None:
        if not configuracion.url_sqlalchemy:
            raise RuntimeError("Falta DATABASE_URL para conectar a la base de datos")
        # Con el pooler de Supabase (modo transaccion) psycopg no puede usar
        # sentencias preparadas: cada consulta puede ir a otra conexion real.
        argumentos_conexion = {"prepare_threshold": None} if configuracion.usa_pooler else {}
        _motor = create_engine(
            configuracion.url_sqlalchemy,
            pool_pre_ping=True,
            connect_args=argumentos_conexion,
        )
    return _motor

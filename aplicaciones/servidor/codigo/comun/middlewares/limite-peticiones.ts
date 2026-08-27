// Limite de peticiones por IP, en memoria (ventana fija).
//
// Suficiente para el Mes 1: frena fuerza bruta contra el inicio de sesion sin
// depender de nada externo. En el Mes 4 se movera a Redis con ventana
// deslizante, tal y como dice la decision 0004.
//
// Nota: al reiniciar el servidor el contador se pone a cero, y con varias
// instancias cada una lleva el suyo. Se asume una sola instancia por ahora.

import type { NextFunction, Request, Response } from "express";
import { ErrorDemasiadosIntentos } from "../errores.js";
import { ipDe } from "../auditoria.js";

interface Cubo {
  cuenta: number;
  reinicia: number;
}

export function limitePorIp(opciones: {
  maximo: number;
  ventanaSegundos: number;
}) {
  const ventanaMs = opciones.ventanaSegundos * 1000;
  const cubos = new Map<string, Cubo>();

  // Limpieza periodica para no acumular IPs viejas.
  const limpiador = setInterval(() => {
    const ahora = Date.now();
    for (const [ip, cubo] of cubos) {
      if (cubo.reinicia < ahora) cubos.delete(ip);
    }
  }, ventanaMs);
  limpiador.unref?.();

  return (req: Request, _res: Response, next: NextFunction): void => {
    const ip = ipDe(req) ?? "desconocida";
    const ahora = Date.now();
    const cubo = cubos.get(ip);

    if (!cubo || cubo.reinicia < ahora) {
      cubos.set(ip, { cuenta: 1, reinicia: ahora + ventanaMs });
      next();
      return;
    }

    cubo.cuenta += 1;
    if (cubo.cuenta > opciones.maximo) {
      next(
        new ErrorDemasiadosIntentos(
          "Demasiadas peticiones desde tu conexion, espera un momento",
        ),
      );
      return;
    }
    next();
  };
}

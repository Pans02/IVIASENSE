import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, BarChart3, Bot, ShieldCheck } from "lucide-react";
import type { RespuestaEstado } from "@iviasense/tipos";
import { pedir } from "../utilidades/cliente-api";

type EstadoConexion = "comprobando" | "conectado" | "sin-conexion";

export function Inicio() {
  const [conexion, setConexion] = useState<EstadoConexion>("comprobando");

  useEffect(() => {
    pedir<RespuestaEstado>("/estado")
      .then(() => setConexion("conectado"))
      .catch(() => setConexion("sin-conexion"));
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-10 px-6 py-16">
      <motion.header
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="space-y-4"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-[var(--borde)] bg-[var(--superficie)] px-3 py-1 text-sm">
          <Activity className="size-4 text-marca-500" />
          Base tecnica en construccion — Mes 1
        </span>
        <h1 className="bg-gradient-to-r from-marca-500 to-acento-500 bg-clip-text text-5xl font-bold text-transparent">
          IVIASENSE
        </h1>
        <p className="max-w-2xl text-lg opacity-80">
          Sube los datos de tu negocio y obten un panel claro, con un asistente
          que responde en lenguaje sencillo, predice escenarios y sugiere
          acciones.
        </p>
      </motion.header>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { icono: BarChart3, titulo: "Panel claro", texto: "Ganancias, perdidas y productos, sin tecnicismos." },
          { icono: Bot, titulo: "Asistente IA", texto: "Pregunta con tus palabras y recibe respuestas utiles." },
          { icono: ShieldCheck, titulo: "Datos aislados", texto: "Cada negocio ve solo su propia informacion." },
        ].map((t, i) => (
          <motion.article
            key={t.titulo}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.15 + i * 0.1 }}
            className="rounded-[var(--radius-tarjeta)] border border-[var(--borde)] bg-[var(--superficie)] p-5 shadow-sm"
          >
            <t.icono className="size-6 text-marca-500" />
            <h3 className="mt-3 font-semibold">{t.titulo}</h3>
            <p className="mt-1 text-sm opacity-70">{t.texto}</p>
          </motion.article>
        ))}
      </section>

      <footer className="text-sm opacity-70">
        Conexion con el servidor:{" "}
        <strong>
          {conexion === "comprobando" && "comprobando..."}
          {conexion === "conectado" && "conectado"}
          {conexion === "sin-conexion" && "sin conexion (inicia el servidor)"}
        </strong>
      </footer>
    </main>
  );
}

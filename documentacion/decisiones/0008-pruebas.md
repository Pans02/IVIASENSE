# 0008 — Pruebas

## Decisión

- **Herramientas de prueba instaladas desde el Mes 1**, aunque la cobertura real
  crezca después.
- **Ronda de pruebas formal al cierre de cada mes.**
- **Integración continua (GitHub Actions) mínima desde el Mes 1:** en cada cambio
  se ejecutan revisión de estilo, comprobación de tipos y pruebas unitarias. Se
  amplía cada mes.

## Herramientas

| Parte | Herramienta |
|---|---|
| servidor (Node) | Vitest + Supertest |
| web (React) | Vitest + Testing Library |
| análisis (Python) | Pytest |
| extremo a extremo | Playwright |

## Qué se prueba cada mes

| Mes | Pruebas |
|---|---|
| 1 | Autenticación, comprobación de aislamiento por negocio, ejecución de migraciones. 1 prueba extremo a extremo: registro → inicio de sesión → crear negocio |
| 2 | Validación de archivos y transformaciones de limpieza (con archivos de ejemplo); integración carga → ETL → indicadores; extremo a extremo carga → panel |
| 3 | Evaluación de los modelos de predicción; pruebas de contrato de los agentes |
| 4 | Pruebas de seguridad (permisos, límite de peticiones, inyección); prueba de carga básica |
| 5 | Regresión completa y umbral de cobertura en la integración continua |

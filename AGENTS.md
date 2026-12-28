# Guía de trabajo

- Responde en español y de forma concisa.
- Mantén los cambios pequeños y compatibles con el estilo existente. Divide por responsabilidad.
- La lógica va en `src/domain/`, sin React y con pruebas; la hora siempre llega como argumento.
- Todo texto visible va en `src/i18n/es.ts` y `en.ts` (el tipo `Texts` obliga a tener las mismas claves).
- Los colores y formas siguen el sistema de diseño de EDH-Tournaments; los tokens están en `src/styles/base.css`.
- La app debe funcionar sin cuenta y sin conexión.
- Deshacer nunca toca nombres ni comandantes (`src/domain/game.ts`).
- Validación: `npm run format:check`, `npm run lint`, `npm test` y `npm run build`.
- `src/lib/edh.ts` es la única conexión con EDH-Tournaments y solo lleva claves públicas (con `src/lib/google.ts`). Solo lee, salvo el resultado de una mesa de torneo, que confirma quien organiza.
- Las animaciones van en `src/styles/motion.css`; con JavaScript, respeta `motionOff()` de `src/lib/device.ts`.
- La base de datos vive en EDH-Tournaments; aquí no se crean migraciones.
- No hagas commit ni push salvo que se pida.

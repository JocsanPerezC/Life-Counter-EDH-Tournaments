# Plan: resultado al torneo y QR por asiento

Estado: **pendiente**, sin empezar. Nada de esto existe todavía en la app ni en la base de datos.

La base vive en EDH-Tournaments: la migración, sus pruebas (`tests/db/`) y `docs/base-de-datos.md` van en ese repositorio, en una rama aparte. La migración la aplica el usuario en el SQL Editor de Supabase, antes de publicar la web y la app.

## Etapa 1: jugar la mesa del torneo desde la app

1. Con la sesión iniciada se elige uno de los torneos en los que se está inscrito.
2. La app muestra a los inscritos **con cuenta**, primero los de la mesa que toca en la ronda activa. Se marcan los que van a jugar y entran al contador con su nombre y su mazo.
3. Se acomodan en la mesa con «Cambiar de lugar con». Quien no tiene cuenta se puede escribir a mano, pero no guarda estadísticas.
4. Al terminar se anota lo que el torneo lleve: ganador o empate, puntos, kills, primera sangre y forma de victoria. Solo sale lo que el organizador activó.
5. En Rondas, el organizador ve «La mesa reportó: ganó Ana», con «Usar» y «Descartar». «Usar» rellena la tarjeta de la mesa (`PodCard`); el organizador revisa y guarda como siempre.

Hoy «Cargar mi mesa» ya sienta a los de la mesa si el torneo es público.

Base de datos:

- Una tabla nueva con el reporte de cada mesa (`pods`). No se escribe en `pod_results`: `save_tournament_snapshot` borra y vuelve a crear esas filas, y la clasificación solo debe cambiar cuando guarda el organizador.
- Funciones: ver los inscritos con cuenta y mi mesa (también en torneos privados), enviar el reporte y descartarlo.
- Solo se envía si los jugadores elegidos son los de esa mesa. Reporta alguien sentado en ella, con cuenta vinculada y la ronda activa. Lo ven los jugadores de la mesa y quien administra el torneo.

### Estadísticas del jugador

Solo en partidas de torneo. Con el reporte va un resumen de la partida: vida de cada quien en hasta 60 momentos, duración, vueltas, tiempo por jugador, quién empezó, mulligans y cómo salió cada uno. No va el historial toque por toque.

- Cuenta para las estadísticas solo cuando el organizador guardó el resultado de esa mesa.
- El resumen se borra con su mesa o su torneo.
- Peso medido el 2026-12-28 con una partida simulada: cerca de 1 KB entre 4 jugadores y 1,5 KB entre 6. Contando el doble por lo que agrega la base, 100 MB alcanzan para unas 46 000 partidas de 4. El plan gratis de Supabase incluye 500 MB por organización.
- Da para mostrar en el perfil: promedio de mulligans, victorias empezando primero, tiempo por partida y cómo suele quedar fuera.

## Etapa 2: QR por asiento

1. Quien pone el celular inicia sesión y la app muestra un QR por asiento.
2. Cada persona lo escanea con su cámara, entra a su cuenta en la web y elige mazo; no necesita la app.
3. Su nombre y su comandante aparecen en el asiento.
4. Al terminar, la partida se guarda en la cuenta de quienes escanearon.

Base de datos:

- Cuatro tablas: mesas abiertas, asientos conectados, partidas casuales y quién jugó cada una.
- Funciones para abrir la mesa, sentarse, salir, guardar la partida y ver o borrar las propias.
- El código vence en 12 horas, la mesa solo ve apodo, foto y mazo elegido, y a nadie se le guarda nada sin escanear.
- Las partidas casuales van aparte de las estadísticas de torneos.

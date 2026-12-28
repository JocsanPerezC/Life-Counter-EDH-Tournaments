# Plan: resultado al torneo y QR por asiento

Estado: **etapa 1 hecha** (2026-12-28); la etapa 2 no ha empezado.

La base vive en EDH-Tournaments: la migración, sus pruebas (`tests/db/`) y `docs/base-de-datos.md` van en ese repositorio.

## Etapa 1: jugar la mesa del torneo desde la app

1. Con la sesión iniciada se elige uno de los torneos activos en los que se está inscrito, también si es privado.
2. Salen los de la mesa que toca, ya marcados, y los demás inscritos **con cuenta**. Quien no tiene cuenta solo sale si está en esa mesa.
3. Si los elegidos son los de la mesa y no está guardada, la partida es **oficial**: la mesa muestra «Ronda 2, mesa 1» y los nombres no se cambian. Antes de empezar se puede cambiar de lugar.
4. Al terminar se pide solo lo que registra el torneo: ganador o empate, puntos, kills, primera sangre y forma de victoria.
5. El resultado queda en el celular y se envía. Sin conexión, espera y se intenta de nuevo. Se puede corregir desde el menú, en «Torneo».
6. En Rondas, quien organiza lo ve «Por confirmar» y lo confirma, lo corrige o lo descarta. La clasificación cambia solo cuando guarda.

En la base: `get_my_tournament_table` y `send_table_report` (decisión 0020 de EDH-Tournaments). El código está en `src/domain/tournament.ts`, `src/domain/official.ts` y `src/domain/report.ts`.

### Estadísticas del jugador

Con el resultado va un resumen de la partida: vidas en hasta 60 momentos, duración, vueltas, tiempo por jugador, quién empezó, mulligans y cómo salió cada uno. Pesa cerca de 1 KB entre 4. Cuenta en «En la mesa», en el perfil de la web, cuando el organizador ya guardó la mesa.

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

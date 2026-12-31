<div align="center">

<img src="public/icons/logo.svg" alt="Logo de Life Counter" width="96" height="96" />

# Life Counter EDH Tournaments

**Contador de vidas para Commander, de 2 a 6 jugadores.**

Hermano de [EDH Tournaments](https://edh-tournaments.vercel.app). Funciona sin cuenta y sin conexión, en español e inglés.

</div>

## Qué hace

- **Mesa:** cada asiento mira a su jugador. Un toque suma o resta 1; mantener presionado va de 10 en 10.
- **Ficha de cada jugador:** daño de comandante por rival (también con dos comandantes), veneno, impuesto, energía, experiencia, radiación, monarca e iniciativa. El arte del comandante, desde Scryfall, queda de fondo; su nombre solo sale si no hay arte.
- **Mulligans** por jugador: dice con cuántas cartas se empieza. El primero gratis se puede apagar en los ajustes.
- **Historial:** cada cambio queda anotado por turno; se puede deshacer el último o volver a un momento anterior.
- **Turnos y tiempo**, cada uno con su interruptor: el turno sube al completar la vuelta y salta a quien ya quedó fuera. Cada jugador tiene su cronómetro o temporizador, por partida o por turno, igual para todos.
- **Menú:** restar vida a todos a la vez, dados, moneda, quién empieza (al azar o a mano), vida inicial y acomodo de la mesa.
- **Maná y storm** a un toque desde la mesa; se vacían solos al pasar el turno.
- **Contadores propios** por jugador (tesoros, pistas o lo que haga falta), Bendición de la Ciudad, y día y noche.
- **Buscador de cartas:** texto oficial, texto en español y aclaraciones de reglas (Scryfall, con conexión).
- **Modos de juego**, los mismos formatos de EDH Tournaments: Commander, cEDH, Dual Commander, Archenemy, Oathbreaker, Planechase y Bounty. La mesa de un torneo toma el suyo sola.
  - **Planechase:** el plano a la vista, el dado planar con lo que cuesta cada tirada, y viajar.
  - **Archenemy:** un villano que revela un plan por turno, contra un equipo que comparte vida y turno (o cada quien con la suya).
  - **Bounty:** desde el turno 3 hay una recompensa a la vista, que sube si nadie la cobra.
  - Las cartas se bajan de Scryfall la primera vez que se elige el modo y quedan en el dispositivo; el arte necesita conexión la primera vez que se ve.
- **Partidas guardadas:** quién ganó, cómo, cuánto duró, la gráfica de vidas y quién gana más, por persona y por comandante. Al guardar empieza la revancha.
- **Cuenta opcional** de EDH Tournaments: usar tus mazos y sentar a tus amigos.
- **Mesa de torneo:** desde el menú, entra a tu torneo. El contador espera a que inicie la ronda; entonces cada quien toca su lugar y elige su nombre entre los de tu mesa. Al terminar pide lo que lleva ese torneo (puntos, kills, primera sangre) y lo envía. Cuenta cuando quien organiza lo confirma en Rondas. Después espera la próxima ronda. En un torneo de mesas libres no hay rondas: espera tu próxima mesa, que sale apenas la arman. Sin conexión, el envío espera en el celular.
- Animaciones, que se pueden apagar en los ajustes.
- La partida se guarda en el dispositivo y sigue ahí al volver a abrir.

## Desarrollo

Requiere Node 24.

```bash
npm install
npm run dev
```

| Comando                | Qué hace                                      |
| ---------------------- | --------------------------------------------- |
| `npm test`             | Pruebas de la lógica y de las pantallas       |
| `npm run lint`         | Revisión del código                           |
| `npm run build`        | Compila la web en `dist/`                     |
| `npm run android:sync` | Compila la web y la copia al proyecto Android |

### APK

**[Descargar life-counter.apk](https://github.com/JocsanPerezC/Life-Counter-EDH-Tournaments/releases/download/prueba/life-counter.apk)** (Android 8 o más nuevo).

GitHub lo compila y lo publica en ese mismo enlace con cada subida a `main`. Es una versión de prueba, firmada con `android/app/debug.keystore`. Esa llave es pública a propósito; la de Play Store será otra y no va al repositorio.

## Estructura

- `src/domain/`: reglas del contador, historial, turnos y acomodos. Lógica pura, sin pantalla.
- `src/features/counter/`: la mesa y sus hojas.
- `src/features/modes/`: la franja y las hojas de Planechase, Archenemy y Bounty.
- `src/features/games/`: terminar la partida, enviar el resultado y las partidas guardadas.
- `src/features/account/`: la cuenta y sus torneos.
- `src/features/tournament/`: la espera de la ronda y los lugares de la mesa.
- `src/components/`: piezas compartidas.
- `src/i18n/`: textos en español e inglés.
- `android/`: proyecto de Android (Capacitor).

Lo que falta está en [docs/pendientes.md](docs/pendientes.md).

## Licencia

Todos los derechos reservados. Ver [LICENSE](LICENSE).

Life Counter es contenido no oficial de fans, permitido por la Política de Contenido de Fans. No está aprobado ni respaldado por Wizards. Partes de los materiales usados son propiedad de Wizards of the Coast. © Wizards of the Coast LLC.

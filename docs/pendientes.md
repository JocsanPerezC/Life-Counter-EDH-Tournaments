# Pendientes

- [x] Mesa, ficha del jugador, menú e historial con deshacer.
- [x] APK de prueba compilado en GitHub y publicado con enlace directo.
- [ ] Probar el APK en un celular: pantalla completa, vibración, botón «atrás» y pantalla encendida.
- [x] Partidas guardadas en el celular: ganador, duración, forma de victoria, gráfica de vidas, revancha y quién gana más.
- [x] Animaciones, con un ajuste para apagarlas.
- [x] Cuenta opcional de EDH-Tournaments: mazos, amigos y mesa del torneo.
- [ ] Probar en un celular la entrada con Google. El cliente OAuth «Life Counter Android (prueba)» ya está en el proyecto de EDH-Tournaments; usa la firma de prueba, que es pública: al publicar en Play Store, crear otro con la firma de verdad y borrar ese.
- [x] Turnos por vuelta, tiempo por jugador, dados en 3D, maná y storm.
- [x] Contadores propios, Bendición de la Ciudad, día y noche, y buscador de cartas.
- [x] Modos de juego iguales a los formatos de EDH-Tournaments, con las cartas de Planechase, Archenemy y Bounty. La lista está en `src/domain/formats.ts` de los dos repositorios.
- [ ] Probar los tres modos en un celular. Quedan fuera las cartas que revisan el mazo planar o ponen dos planos a la vez, y los fenómenos que cambian el dado (`isPlayable` en `src/lib/modeCards.ts`).
- [ ] Publicar la versión web y enlazar la descarga desde `/contador` de EDH-Tournaments.
- [x] Elegir a los jugadores del torneo, enviar el resultado para que lo confirme el organizador y guardar la partida en sus estadísticas (etapa 1 del [plan](plan-torneo-y-qr.md)).
- [ ] Probar esa etapa con un torneo de verdad: dos celulares y el organizador en Rondas.
- [ ] Cada jugador conecta su asiento con un QR desde su celular (etapa 2 del mismo plan).
- [ ] Play Store (llave propia) y, después, App Store.

# Prueba de campo GPS · San Miguel de Tucumán · #142

> **[Abrí la guía visual](prueba-de-campo.html) · [Ir directo a Oficina](prueba-de-campo.html#oficina)**
>
> Para compartir, mandá solo el archivo HTML. Abrilo en un navegador; la guía funciona sin conexión, la prueba requiere red. Este anexo técnico queda para Operación, los controles y las planillas imprimibles.

**¿Puede la Oficina seguir los celulares del equipo durante un Recorrido real?** Salí solo con todas las casillas de partida marcadas. Reservá **2 h de observación** (incluye el contraste del Rastro de #158), más preparación y cierre. Medí consumo solo en **la primera hora**, sin cortes provocados.

Imprimí el [guion](#guion-de-salida), una [ficha](#ficha-por-celular) por celular y varias copias de las [planillas de Oficina](#planillas-de-oficina). Usá reloj común y tiempos relativos `+mm:ss` desde la partida. Sin nombres ni ubicaciones en las hojas.

## Autorización de salida

- [ ] Solo equipo voluntario. Aceptaciones escritas: ____ . Todos saben cómo interrumpir la prueba y quién verifica el borrado.
- [ ] Operación confirmó cierre anterior, entorno aislado, versión de `main`, fecha de hoy en Tucumán, tres Recorridos publicados y acceso de Oficina con segundo factor.
- [ ] PC fija con corriente e Internet, sin suspensión ni reinicios. Ambos túneles HTTPS funcionan por datos móviles. Hay comunicación independiente del teléfono en prueba.
- [ ] A = Android, B = iPhone, C = opcional. Cada uno tiene PWA instalada, cuenta y Recorrido propios, ubicación habilitada y batería suficiente. Oficina ve una primera Posición de cada uno.
- [ ] Conductor exclusivo, acompañante y Oficina asignados. Vehículo apto, cinturones, combustible, soportes firmes fuera del campo visual del conductor y carga de reserva.
- [ ] Ida, regreso, dos cruces críticos, tres giros y estacionamientos seguros validados hoy. Hay tiempo, luz y condiciones para volver sin apuro.
- [ ] Planillas, lapicera, cronómetro independiente, punto de reunión y aviso de corte acordados. Lecturas iniciales de consumo listas.

**Corte:** cualquiera puede decir «cortamos». Ante riesgo vial, malestar, retiro del consentimiento, exposición de datos o entorno dudoso, suspendé la prueba. El acompañante oculta la PWA y, si hace falta, retira el permiso de ubicación; el conductor estaciona donde sea seguro. Avisá a Oficina y pasá al [cierre](#cierre-obligatorio), incluso si no se completaron los casos. Nunca sigas registrando para terminar una medición.

## Antes de salir

### Personas, vehículos y materiales

**Mínimo seguro:** un vehículo, tres personas y dos celulares rastreados. El conductor solo maneja; el acompañante custodia A y B, observa los giros y opera un equipo por vez, estacionados. La tercera persona queda en Oficina, observa ambos equipos y puede encargarse del entorno. Si no alcanza a observar algo, repetí la serie; no completes de memoria.

**Preferible:** una camioneta, un acompañante por celular, Oficina fija y otra persona para operación y registro. C puede servir de referencia visible y conectada; después repetí en C todos los casos.

**Variante:** en un solo vehículo pueden superponerse los marcadores; usá las tarjetas. Para comparar unidades separadas, sumá otro vehículo con conductor y acompañante propios, circuito validado y salidas escalonadas. No circulen en caravana ni intenten alcanzarse.

**Consentimiento:** nadie del cliente. Un mensaje por participante alcanza: «Acepto que se guarden las Posiciones de mi celular durante esta prueba y que se borren al finalizar». Guardalo fuera del sistema y del repositorio.

**Privacidad:** solo esas Posiciones pueden ser reales, solo en Prueba de campo. Usá identidades ficticias. No anotes patentes, cuentas, contactos, direcciones, trayectos reales ni coordenadas. Nada de capturas, videos, registros crudos ni accesos en el informe. No compartas ubicación por mensajería ni con servicios externos.

### Operación · antes de habilitar los celulares

> Seguí el [procedimiento oficial de Prueba de campo](../deploy/README.md#prueba-de-campo), no el de staging. **Excepción local:** la salida anterior usó WSL2 `TrasladoCampo-G` en G:, raíz `/opt/traslado`, no Docker Desktop ni D:, E: o F:. No supongas que está activo, actualizado o borrado.

1. Confirmá con el operador distribución, motor Docker, raíz del estado (`DEPLOY_ROOT`), proyecto `traslado-prueba-de-campo` y puerto local `18790`. Si el destino no coincide o falta constancia del cierre y borrado anteriores, frená hasta resolverlo.
2. Verificá Docker con Compose, `cloudflared`, Node compatible, acceso vigente a GHCR con `read:packages`, imágenes publicadas del `main` acordado con los cambios a probar, OSRM real y VROOM. El operador levanta desde la raíz con `sh deploy/prueba-de-campo.sh up` y contrasta la versión **efectiva** con la prevista. No alcanza con tener el código nuevo en la PC.
3. Cargá por API con `DEPLOY_PROJECT=prueba-de-campo sh deploy/seed-demo.sh AAAA-MM-DD` reemplazando la fecha por la de la salida (hoy o futura al preparar). **Sin ese prefijo el destino por defecto es staging.** El seed no reinicia un día publicado. Confirmá tres Recorridos de entrada, cuatro Traslados por cada uno, sin actividad previa. Horario del plan: 07:00–09:30, objetivo 08:30. No confundas ese horario con el cronómetro de prueba.
4. Enrolá el TOTP de Oficina en el autenticador al preparar la demo. Entregá en privado solo los accesos necesarios. Oficina entra con segundo factor por su túnel → **Live map** → **Fecha** de la prueba. Si falta el plan, el mapa no carga o no coincide la versión, no salgan. No cambies de entorno para salir del paso.
5. Mantené PC, red y túneles estables hasta el cierre. Si cambian las URL, interrumpí la serie, verificá el destino y los dos accesos de nuevo; en iOS hay que reinstalar desde la URL nueva. No mezcles resultados de distintos orígenes.

### Circuito · validar detenidos antes de aprobarlo (#157)

Elegí dentro de la cobertura de OSRM en **San Miguel de Tucumán** una base pública con estacionamiento **P0**, dos paradas legales **P1/P2** y un tramo repetible de baja complejidad. Evitá domicilios particulares, horas pico y maniobras forzadas. Acordá localmente el trazado; las letras son referencias, **no calles verificadas**.

| Etapa propuesta | Qué tiene que permitir |
| --- | --- |
| P0 → E1 → P1 | Recta de entrada, giro claro y recta de salida; al menos 15 min en primer plano sin tocar los equipos. |
| P1 → E2 → E3 → P2 | Dos giros conocidos y separados, con buena visibilidad. Estacionar para cotejar el Rastro. |
| P2 → P0 | Regreso independiente por tramos permitidos; llegar con margen para leer contadores detenidos. |
| Segunda vuelta corta desde P0 | Repetir E1–E3 para comparar escalas; tramo entre estacionamientos para probar pérdida de red. Terminar en P0. |

#### Variante exploratoria · Yerba Buena

El plan de demo sigue en **San Miguel de Tucumán**. Esta variante no reemplaza la salida formal de #142. No midas coincidencia con la línea del plan ni tiempos de llegada usando ese plan en otra zona. La zona entra en el rectángulo del mapa local; eso no prueba cobertura del servidor en uso.

Desde **Plaza APUNT** (P0 por confirmar), elegí **una** opción. Las letras de las vueltas no identifican celulares. Son esquemas para preparar la prueba, no indicaciones para conducir.

- [Vuelta A · 553 m](prueba-de-campo.html#acompanante/vuelta-a): John F. Kennedy al sur → izquierda en Papa Francisco → izquierda en Rojas Paz → izquierda en Ramón Carrillo → derecha en Kennedy hasta la plaza.
- [Vuelta B · 1.354 m](prueba-de-campo.html#acompanante/vuelta-b): Kennedy al norte; giros a la derecha en San Juan → Zelaya Ortiz → Papa Francisco → Juan XXIII → San Juan → Kennedy hasta la plaza.

Los primeros tres giros son E1–E3. Buscá estacionamiento legal y seguro después de E1 (P1) y de E3 (P2), lejos de las esquinas. Reservá 5–10 min por pausa para leer el mapa, más si hace falta. No estires una vuelta corta circulando lento ni encadenes vueltas con un giro en U. Volvé a estacionar en P0 antes de decidir si repetís. Si no hay margen, descartá la opción.

Referencia: [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright) · [Plaza APUNT](https://www.openstreetmap.org/way/556854053) · Kennedy figura como «John f. Kenedy». Calles clasificadas residenciales, sin garantía de poco tránsito. Distancias aproximadas del servidor público de OSRM para auto con puntos públicos, **no** del servidor de la prueba.

#### Control de hoy · para cualquier circuito

Marcá dos cruces de control X/Y como mínimo. Revisá cada uno y todos los tramos de enlace:

1. Identificá extremos y sentido. Contrastá señalización vigente, giros, cortes, fuente y versión cartográfica y perfil efectivo de auto. Pedí ida y vuelta **por separado**, sin enviar Posiciones reales a terceros.
2. Verificá orden, extremos ajustados y cada segmento dirigido, incluso desvíos. La ida debe usar el tramo pedido. Contrastá también indicaciones manuales y navegador externo por separado. Ni una respuesta exitosa, ni el orden de Paradas, ni la línea del plan autorizan un giro.
3. ¿Contradicción, corte, falta de ruta, señal dudosa, recálculo o extremo ambiguo? **Descartá el tramo** hasta repetir todo el control estacionados. Nunca pruebes una contramano circulando. Si cambia algo en marcha, obedecé la señalización y buscá dónde detenerte. No improvises un desvío para cumplir el horario.

Opcional: comparar cielo abierto con un tramo arbolado ya validado, sin cambiar a la vez la ubicación del celular en la cabina. Las ETA son aproximadas, sin tráfico en vivo. Fuera de cobertura, «No disponible» no demuestra una falla de GPS.

### Instalación y arranque · en P0, antes de iniciar el reloj

1. Cada participante abre con datos móviles la URL HTTPS **del Chofer**. Android: Chrome → menú → instalar la app. iPhone: Safari → Compartir → Agregar al inicio. Abrí desde el ícono, no desde una pestaña. No uses el celular rastreado para Oficina, navegación, llamadas ni cronómetro.
2. En **Driver sign-in**, usá tu Chofer de demo, `Device name` A, B o C → **Sign in**. Verificá **Today**, fecha, vehículo sintético y versión con Oficina. Si corresponde, **Acknowledge version …** → **Start Recorrido**. Permití ubicación precisa cuando la pida. Oficina confirma **En curso** y fuente **Celular** en cada tarjeta. No inicies el tercer Recorrido si no hay C.
3. Leé los avisos. Cerrá y reabrí la PWA desde el ícono sin cerrar sesión; anotá si vuelve a pedir permiso, si recarga y si retoma sin otro inicio. Esperá otra Posición fresca antes de partir. Si no llega, revisá permiso, visibilidad, red, fecha y cuenta con Oficina.
4. Sincronizá relojes, fijá brillo y dejá anotados ahorro de batería, bloqueo automático y posición en cabina. Wi-Fi apagado, sin carga ni otras apps activas durante la medición. Tomá los contadores del mismo origen al inicio y al final; volvé a dejar la PWA visible.

## Guion de salida

**Tiempos propuestos, no plazos de conducción.** Las duraciones de cada caso sí se respetan por celular. Si falta tiempo, extendé o repetí; nunca aceleres. El acompañante avisa hitos por código; Oficina anota por equipo. Cambios de estado y Marcas solo estacionados. Conservá al menos un celular conectado como control; rotá los roles.

| Desde la partida | Acompañante / conductor | Oficina |
| --- | --- | --- |
| 00–15 min | P0 → E1 → P1. Pantalla encendida y PWA visible, sin tocarla. | Vigilar todas las tarjetas en cada refresco. Hacer la serie sin gestos. |
| 15–45 min | P1 → E2 → E3 → P2. Mantener las mismas condiciones. | Series de cámara y lectura de giros en momentos distintos. |
| 45–60 min | Regreso a P0. Si llegan antes, esperar con la PWA visible. | Anotar intervalos estacionados, cortes y continuidad hasta +60. |
| +60 min | Estacionados: leer batería y datos **antes** de alterar permisos, cargar o cortar red. | Cerrar la ventana de consumo. Mantener abierto el Recorrido. |
| 60–80 min | P0: por turnos, otra app 2 min y bloqueo 2 min, con recuperación completa entre casos. | Medir envejecimiento y retorno de cada equipo por separado. |
| 80–105 min | Segunda vuelta. Repetir giros con red. En tramo aparte, modo avión 3 min por equipo entre paradas seguras. | Comparar Rastro, huecos y recuperación. No mezclar giros de precisión con cortes. |
| 105–120 min | P0: Marcas con permiso y sin él, de a un equipo. Resolver pendientes. | Probar buscador, cotejar estados y completar planillas antes de cerrar. |

Si el tránsito impide leer a +60, registrá duración real y repetí la hora en otra serie. Para modo avión, usá dos paradas que permitan cortar y restablecer detenidos. Si no es viable, hacelo estacionado; anotá que no se pudo evaluar el relleno en movimiento. Reservá más tiempo para las repeticiones pendientes de #157–160.

## Cómo evaluar cada caso

### 1. Pantalla y frescura · 15 min y resto de la hora

En el celular tienen que verse **«Seguimiento activo. Esto no confirma que la Oficina haya recibido tu ubicación.»** y **«Mantené la app visible y la pantalla encendida. Si ocultás la app o bloqueás la pantalla, se pausa el seguimiento GPS.»** El segundo aviso permanece incluso con Wake Lock; si no está disponible se presenta como alerta. Anotá si se apaga sola, cuándo y si hizo falta intervenir. No deduzcas que hay Wake Lock solo por ver la pantalla encendida.

Oficina comprueba si se mantuvo **«en vivo»** en cada refresco observado de los 15 min. Anotá excepciones y lapsos sin observar. La referencia es la **hora de captura** del celular, no la de llegada:

| Tarjeta de un Recorrido en curso | Lectura correcta |
| --- | --- |
| Celular · hasta 60 s inclusive | `en vivo` |
| Más de 60 s y hasta 120 s inclusive | `hace N s` |
| Más de 120 s | `sin posición desde HH:MM`, marcador gris |
| Falló la actualización y la posición tiene hasta 120 s | `Sin actualizar`, marcador gris; no cuentes ese refresco como «en vivo» |
| Última marca o Recorrido cerrado | Sin edad de Seguimiento. No prueba captura GPS nueva. |

Como máximo una muestra cada 15 s; se descartan lecturas con precisión informada peor que 100 m. Intento periódico de envío cada 30 s; Oficina consulta aproximadamente cada 15 s. **No son garantías** de frecuencia, exactitud ni entrega. Si falta frescura, compará con el control, verificá relojes, fuente, permisos, pantalla y conectividad antes de atribuir causa.

### 2. Oficina · cámara, Rastro y precisión (#159 y #158)

- **Cámara:** elegí **Seguir** con Posición. Sin tocar el mapa, observá tres refrescos con cambios de ambas unidades y después redimensioná la ventana. Comprobá por separado «Siguiendo al Recorrido #…», **Dejar de seguir**, movimiento del marcador y centrado al terminar la animación. Sin gestos se espera que siga centrando. Si se pierde, registrá en qué refresco, sin asumir que falló el GPS.
- **Control manual:** desde el mismo tamaño inicial y navegador, hacé una serie con arrastre y otra con zoom manual. Cada gesto debe cortar el centrado, no las actualizaciones. Esperá dos refrescos sin tocar, pulsá **Seguir** y verificá recuperación inmediata y al refrescar. No cuentes ese zoom como pérdida espontánea.
- **Rastro:** seleccioná la tarjeta de cada Recorrido. Compará E1, E2 y E3 a escala de calle y de barrio antes y después de refrescar. Círculos de borde blanco = muestras; línea punteada = plan. Estacionados, cotejen entrada, giro y salida observados contra los puntos. Anotá coincidencia, desplazamiento aparente o falta de evidencia, no metros inventados. Un hueco no demuestra una diagonal ni una falla. Verificá legibilidad sobre el plan y que al cambiar de Recorrido desaparezca el Rastro anterior. Si no hubo superposición o hueco, dejalo pendiente.

### 3. Pausa por visibilidad (#160)

En cada equipo, con permiso, señal y red, partí de **Celular · en vivo**. No fuerces el cierre.

1. Cambiá a otra app durante **2 min**, pantalla encendida. Volvé a la PWA sin reiniciar el Recorrido. Esperá recuperación.
2. Desde la PWA visible, bloqueá y dejá la pantalla apagada **2 min**. Desbloqueá y volvé.

En ambas pausas se espera que cese la captura y envejezca la última Posición. A los 120 s exactos de edad todavía puede decir «hace 120 s». Observá el primer refresco con edad mayor a 120 s; si se recuperó antes, repetí aparte prolongando la pausa hasta observar el umbral. Una muestra demorada conserva su hora original.

En cada vuelta medí por separado el tiempo hasta la primera captura nueva y hasta verla en Oficina. Anotá recarga, permiso, pantalla, recuperación automática, duplicados e intervención. Si la interfaz no permite distinguir tiempos o duplicados, poné **no observable**, no cero. Si no retoma, registrá primero el fallo, revisá permisos y conexión y recién después probá reabrir. No prometas seguimiento en segundo plano.

### 4. Red, GPS y permiso son tres casos distintos

- **Sin red:** activá modo avión **3 min** con Wi-Fi apagado, ubicación habilitada y PWA visible. Confirmá que no haya conexión. Al reconectar, dejala visible y compará varios refrescos con el Rastro anterior. ¿Aparecen puntos del intervalo con su hora original y luego nuevos, sin duplicarse? Si también se perdió GPS, el ensayo no aísla la red. No esperes que se inventen puntos que nunca se capturaron.
- **Sin señal GPS, con permiso y red:** ante pérdida efectiva buscá «Sin señal de GPS: no se puede obtener tu ubicación». Comprobá recuperación al volver la señal. No la provoques conduciendo ni la simules revocando permiso. Si no ocurrió, dejá pendiente la prueba controlada.
- **Sin permiso, con red:** en ajustes del sitio o sistema denegá ubicación a la PWA y volvé. Esperá «Activá la ubicación para que la Oficina vea tu recorrido». No debería haber nuevas capturas de Seguimiento. Hacé las Marcas del caso 5 y rehabilitá el permiso. Verificá recuperación al volver a primer plano.

Si fallan todos los equipos o aparece «Error de conexión», Oficina distingue su propia red de la de los celulares y verifica los túneles con operación. El marcador retenido no prueba recepción. Pausá la serie hasta recuperar visibilidad; si no vuelve, regresá por el trayecto seguro y cerrá como incompleta.

### 5. Marcas y buscador · por cada celular, estacionados

1. Con Seguimiento activo y red, Oficina usa **Buscar Pasajero** y elige un registro sintético del Recorrido todavía planificado. Debe indicar «Lo busca el Recorrido #…» y la parada prevista. No se rastrea ningún dispositivo de Pasajero.
2. En la PWA tocá **Subió** en la subida. Verificá «Confirmed by server» y en Oficina «A bordo del Recorrido #…», unidad correcta y aumento de **Pasajeros a bordo**. En la bajada del mismo Traslado tocá **Entregado at …**. Verificá confirmación, «Entregado» y descenso del contador. Dejá refrescar entre acciones.
3. Repetí **ambas** Marcas con otro Traslado y ubicación denegada. La falta de GPS no debe bloquearlas. «Saved on phone» no es confirmación: con red, esperá o usá **Send now**; si se rechaza, anotá el estado y avisá a Oficina. No dupliques pulsaciones para forzar el resultado.
4. Resolvé los otros dos Traslados sintéticos: **Ausente** si no simulaste subida, **Entregado** si ya figura a bordo. Verificá que no queden pendientes ni a bordo. Una Marca ubicada puede pasar a ser la fuente del marcador; no la cuentes como muestra del Rastro.

### 6. Consumo · calcular por equipo

- **Batería:** % inicial − % final = puntos porcentuales. **Datos móviles:** MB finales − MB iniciales. Usá los mismos 60 min.
- Identificá el contador. Si agrupa el navegador o todo el teléfono, anotá el agregado aparte y **no atribuible a la PWA**; no informes cero.
- Si hubo carga, otras apps, Wi-Fi, cambio de brillo, pausa o sobrecalentamiento, anotá la interferencia y repetí la medición limpia. Ante poca batería o calor, priorizá seguridad, no la medición.

### Contrastes complementarios · aparte, sin Posiciones reales

Con el vehículo detenido, datos y posiciones **simulados**. No manipules la prueba real para fabricar casos. Sin simulación disponible, consigná pendiente.

- [#160](gps-160.md): repetí por plataforma las pausas sin permiso, sin señal GPS y sin red por separado. Guardá una Marca en cada condición y verificá las horas originales al recuperar red. Probá cierre del Recorrido y, en otro ensayo, cierre de sesión: al volver no debe reanudarse la captura.
- [#159](gps-159.md): repetí las series de cámara. Sin gestos, retirá primero la Posición («Sin posición todavía»), después la unidad (puede quedar «Dejar de seguir» sin rótulo); restituí la unidad, simulá desconexión y verificá recuperación.

## Cierre obligatorio

- [ ] Estacionados, todavía con red: Oficina termina las observaciones y cada participante verifica sincronización. **Close Recorrido** → «Recorrido closed.» y Oficina **Cerrado**. Si el cierre se rechaza, Oficina recibe alerta: resolvé los Traslados listados y reintentá. No deben aparecer capturas posteriores al cierre; distinguí pendientes anteriores.
- [ ] En cada celular: **Cerrar sesión**, comprobar regreso a **Driver sign-in** y desinstalar la PWA. Cerrar sesión elimina Posiciones pendientes; no lo uses como prueba de envío. Si no deja salir, recuperá red, revisá Marcas y avisá al operador. No des por limpio ese teléfono. Oficina: **Users → Sign out**. Restituí ajustes de los equipos.
- [ ] **Solo operador autorizado**, mismo destino, motor y raíz verificados al inicio: `sh deploy/prueba-de-campo.sh borrar` muestra el alcance, no borra. Revisá que todo corresponda exclusivamente a esta prueba. Ante cualquier duda, frená y escalá; nunca borres a mano ni sobre otro entorno.
- [ ] Solo tras verificar el alcance, `sh deploy/prueba-de-campo.sh borrar --confirmar`. Verificá que hayan cesado túneles y contenedores, que `docker volume ls` no liste volúmenes `traslado-prueba-de-campo_*` y que ya no exista `$DEPLOY_ROOT/prueba-de-campo`. **`down` conserva la base**; no sirve como cierre. No esperes la purga de producción.
- [ ] Si quedó algo o no se puede verificar, registrá **borrado pendiente**, restringí el acceso y escalá de inmediato al operador para resolver y repetir el control. No postergues el borrado por falta de mediciones. Conservá solo el resumen anónimo; descartá las hojas de trabajo de forma segura.

## Ficha por celular

Equipo ____ · modelo ____ · SO/versión ____ · navegador/versión ____ · instalación ____ · cabina ____ · brillo ____ · ahorro ____ · bloqueo ____ · permiso ____ · Wake Lock observable ____

Usá `OK`, `falló`, `pendiente` o `no observable`. Anotá inicio y fin relativos, qué viste, qué tuvo que hacer el equipo y resultado. Si repetís, agregá una fila; no tapes la primera.

| Caso | Desde / hasta | Celular | Oficina | Resultado / intervención |
| --- | --- | --- | --- | --- |
| Instalar, permiso, reabrir | | | | |
| Inicio y primera Posición | | | | |
| Visible 15 min / pantalla | | | | |
| Otra app 2 min | | | | |
| Bloqueo 2 min | | | | |
| Avión 3 min / relleno | | | | |
| Sin señal GPS | | | | |
| Subió / Entregado activo | | | | |
| Subió / Entregado denegado | | | | |
| Restaurar permiso | | | | |
| Cierre / sesión / desinstalar | | | | |

| Retorno | Edad máxima / aviso | Captura nueva +s | Vista en Oficina +s | Solo / recarga / duplicados |
| --- | --- | --- | --- | --- |
| Otra app | | | | |
| Bloqueo | | | | |
| Red | | | | |

Hora limpia: desde ____ hasta ____ · estacionado ____ min · batería ____ % → ____ % = ____ puntos · datos ____ → ____ MB = ____ MB · contador ____ · interferencias ____ · válida ____

## Planillas de Oficina

**Circuito:** por cruce X / Y ____ · fuente y versión ____ · perfil ____ · orden y tramos por códigos ida ____ vuelta ____ · señales y cortes ____ · indicación manual ____ · navegador / recálculo ____ · apto o descartado y por qué ____

**Continuidad:** equipo ____ · 15 min: refrescos vistos ____ de los cuales en vivo ____ · intervalos sin observar ____ · pérdida de frescura desde ____ hasta ____ · fuente ____ · control ____ · túnel / error ____ · acción y recuperación ____

**Cámara:** equipo ____ · navegador y tamaño inicial ____ · serie sin gesto / redimensionar / arrastrar / zoom / reactivar ____ . Una fila por refresco. Evento y `originalEvent` solo si son observables; si no, «desconocido».

| N.º / +tiempo | Gesto / evento | Rótulo / Dejar de seguir | Edad o error | Marcador visible / cambió | Centrado al final |
| --- | --- | --- | --- | --- | --- |
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

**Rastro:** equipo ____ · escala calle / barrio ____ · antes / después del refresco ____ · al cambiar de unidad desapareció el anterior ____

| Giro | Puntos entrada / giro / salida | Coincide con lo observado | Legible sobre plan | Hueco o desvío aparente |
| --- | --- | --- | --- | --- |
| E1 | | | | |
| E2 | | | | |
| E3 | | | | |

**Buscador:** equipo ____ · planificado ____ → a bordo ____ → entregado ____ · contador ____ · unidad correcta ____ · incidencias ____

## Informe y decisión

Comentá en [#142](https://github.com/GagaismoTuc/traslado-programado-sys/issues/142) solo resultados técnicos anónimos. Repetí el bloque por equipo, sin horarios absolutos, identificadores de personas ni adjuntos. El antecedente de 20 min en un Android no cubre iOS, consumo ni borrado. [#42](https://github.com/GagaismoTuc/traslado-programado-sys/issues/42) es otro protocolo y lleva informe aparte.

```text
Versión probada: ___ | aceptaciones escritas (cantidad): ___ | duración: ___
Equipo A/B/C: modelo, SO y navegador con versiones; instalación: ___
Permiso al reabrir / pantalla / Wake Lock / 15 min en vivo: ___
Otra app / bloqueo / avión: edad, retorno, demora, relleno: ___
Marcas con y sin permiso / buscador / Seguir / cámara: ___
Circuito validado / E1–E3 (coincidencia y legibilidad): ___
60 min: batería (puntos), datos (MB y atribución), interferencias: ___
Túneles: duración observada, cortes y recuperación: ___
Esperado vs. observado / pasos sin datos reales / pendientes: ___
Recorridos cerrados, sesiones cerradas y PWA desinstaladas: ___
Borrado de base, volúmenes y estado verificado o pendiente: ___
Decisión / tickets / acciones por repetir: ___
```

- **Incompleta:** falta una plataforma, un caso obligatorio, evidencia por equipo o limpieza verificada. Indicá qué repetir o resolver.
- **Con fallas:** abrí un ticket por falla o registrá una decisión. No inventes umbrales de aprobación para consumo, precisión, Wake Lock en iOS ni estabilidad de los túneles.
- **Decisión:** si resulta viable, documentá las condiciones de uso en primer plano. Si se necesita continuidad con bloqueo, evaluá Traccar Client o captura nativa con revisión de permisos, privacidad y batería. No prometas que la PWA lo resuelve.

## Referencias técnicas

- [Operación y borrado](../deploy/README.md#prueba-de-campo) · [Entrada aislada](../deploy/prueba-de-campo.sh) · [Seed](../deploy/seed-demo.sh) y [plan de demo](../packages/api/src/demo-seed.ts).
- [ADR 0001: primer plano](adr/0001-live-position-from-the-choferes-phone-in-the-driver-pwa.md) · [ADR 0002: Posiciones](adr/0002-posiciones-in-their-own-table-purged-after-90-days.md) · [ADR 0003: aislamiento y consentimiento](adr/0003-december-demo-on-local-staging-seeded-through-the-api.md).
- [#157: sentidos](gps-157.md) · [#158: giros](gps-158.md) · [#159: cámara](gps-159.md) · [#160: pausa y retorno](gps-160.md).
- [Chofer](../apps/driver/src/Days.tsx) · [Captura](../apps/driver/src/Tracking.ts) · [Pantalla](../apps/driver/src/WakeLock.ts) · [Oficina](../apps/office/src/LiveMapPage.tsx) · [Edad y capas](../apps/office/src/LiveMap.tsx).

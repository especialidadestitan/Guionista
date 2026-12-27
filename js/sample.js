/* Proyecto de ejemplo: solo se crea si la persona lo pide. */
window.Sample = function () {
  const I = {}, put = (id, o) => { I[id] = o; };
  put('s1', { k: 'season', n: 1, title: 'El último rollo', question: '¿Qué pasó con Julián Barrera la noche en que se quemó la cabina?', start: 'Elena vuelve a Veracruz para firmar la venta del cine familiar.', mid: 'El rollo quemado muestra a Julián vivo un día después de su supuesta muerte.', end: 'Elena proyecta la película completa ante todo el barrio y pierde a su madre.', theme: 'Lo que una familia decide no mirar.' });
  const ep = (id, n, title, logline, status) => put(id, { k: 'ep', season: 's1', n, title, logline, status });
  ep('e1', 1, 'Función de despedida', 'Elena regresa para vender el cine y encuentra un rollo que no debería existir.', 'Primer borrador');
  ep('e2', 2, 'Nitrato', 'Tomás intenta restaurar el rollo mientras Marina adelanta la fecha de demolición.', 'Escaleta');
  ep('e3', 3, 'El hombre de la butaca nueve', 'Don Ignacio confunde el presente con 1998 y dice un nombre de más.', 'Idea');
  put('bible', { k: 'bible', logline: 'Una restauradora de cine vuelve a su puerto natal para vender la sala de su familia y descubre un rollo que prueba que su padre no murió como le contaron.', format: 'Serie, 8 capítulos de 45 minutos', genre: 'Drama de misterio', tone: 'Contenido, húmedo, con humor seco de familia.', theme: 'La memoria como montaje: qué se corta y quién sostiene las tijeras.', world: 'Veracruz, temporada de nortes. El Cine Faro lleva once años cerrado. Nadie en el barrio habla del incendio de 1998.', rules: 'Los flashbacks solo existen si alguien los proyecta: siempre vemos la pantalla antes que el recuerdo.' });
  const ch = (id, o) => put(id, { k: 'char', ...o });
  ch('ignacio', { name: 'Ignacio Barrera', cue: 'DON IGNACIO', role: 'Secundario', age: '84', job: 'Fundador del Cine Faro', partners: ['rosa'], line: 'Recuerda todas las películas y casi ninguna conversación.', want: 'Que el cine abra una noche más.', need: 'Confesar.', voice: 'Cita diálogos de películas como si fueran suyos.' });
  ch('rosa', { name: 'Rosa Luján', cue: 'ROSA', role: 'Mencionado', age: 'Fallecida en 2009', job: 'Taquillera', partners: ['ignacio'], line: 'La única que llevaba bien las cuentas.' });
  ch('amparo', { name: 'Amparo Solís', cue: 'AMPARO', role: 'Antagonista', age: '61', job: 'Administradora del cine', partners: ['julian'], line: 'Protege a sus hijos de una verdad que ella misma editó.', want: 'Vender el cine y enterrar 1998.', need: 'Pedir perdón.', flaw: 'Controla con favores.', voice: 'Frases cortas. Nunca responde una pregunta directa.' });
  ch('julian', { name: 'Julián Barrera', cue: 'JULIÁN', role: 'Mencionado', age: '37 en 1998', job: 'Proyeccionista', parents: ['ignacio', 'rosa'], partners: ['amparo'], line: 'El ausente del que todos hablan en pasado demasiado rápido.' });
  ch('elena', { name: 'Elena Barrera', cue: 'ELENA', role: 'Protagonista', age: '34', job: 'Restauradora de película', parents: ['julian', 'amparo'], line: 'Arregla películas ajenas para no mirar la propia.', want: 'Firmar la venta e irse antes del domingo.', need: 'Saber quién fue su padre.', wound: 'Tenía siete años cuando ardió la cabina, y oyó una voz que nadie más admite haber oído.', flaw: 'Confunde precisión con verdad.', arc: 'De conservar a exponer.', voice: 'Técnica, precisa, corta el sentimentalismo con un dato.', rel: [{ to: 'marina', l: 'Amigas de infancia' }] });
  ch('tomas', { name: 'Tomás Barrera', cue: 'TOMÁS', role: 'Principal', age: '29', job: 'Repara motores en el muelle', parents: ['julian', 'amparo'], line: 'Se quedó cuidando un edificio que nadie le agradeció.', want: 'Reabrir el cine.', need: 'Dejar de esperar permiso.', voice: 'Bromea cuando tiene miedo.' });
  ch('marina', { name: 'Marina Cobos', cue: 'MARINA', role: 'Principal', age: '35', job: 'Desarrolladora inmobiliaria', line: 'Compra el pasado de otros a precio de terreno.', want: 'Cerrar la compra antes de fin de mes.' });
  put('l1', { k: 'look', char: 'elena', name: 'Llegada', eps: ['e1'], cols: ['#3d4a5c', '#c9c4b8', '#8a2f2b'], desc: 'Gabardina azul gastada, camisa cruda, guantes de algodón en el bolsillo.', cont: 'La gabardina se mancha de hollín en la cabina (esc. 3). Sigue manchada hasta el cap. 2.' });
  put('l2', { k: 'look', char: 'amparo', name: 'Luto elegido', eps: ['e1', 'e2'], cols: ['#1d1d22', '#5b4a57', '#d8b25a'], desc: 'Negro planchado, prendedor dorado de la inauguración del cine.', cont: 'El prendedor desaparece después de la discusión con Elena.' });
  put('l3', { k: 'look', char: 'tomas', name: 'Muelle', eps: ['e1', 'e2', 'e3'], cols: ['#2f5d62', '#dfd3b8', '#6b4b34'], desc: 'Overol abierto sobre camiseta, botas con grasa.' });
  put('loc1', { k: 'loc', name: 'CINE FARO, VESTÍBULO', ie: 'INT.', real: '', desc: 'Dulcería vacía, carteles sin película, un espejo roto en diagonal.', light: 'Entra luz de calle por los tablones.', sound: 'Goteo constante. Viento norte en las láminas.' });
  put('loc2', { k: 'loc', name: 'CINE FARO, CABINA', ie: 'INT.', desc: 'Dos proyectores de 35 mm. La pared del fondo sigue negra por el incendio.', light: 'Lámpara de trabajo y haz del proyector.' });
  put('loc3', { k: 'loc', name: 'MALECÓN', ie: 'EXT.', desc: 'Olas por encima del muro. Bancas de concreto.', sound: 'Norte fuerte: prever doblaje.' });
  put('p1', { k: 'plot', season: 's1', name: 'El rollo', col: 'amarillo', cells: { e1: 'Elena encuentra la lata sin etiqueta.', e2: 'La primera secuencia restaurada muestra la cabina.', e3: 'Falta un minuto: alguien lo cortó.' } });
  put('p2', { k: 'plot', season: 's1', name: 'La venta', col: 'azul', cells: { e1: 'Marina trae el contrato.', e2: 'La demolición se adelanta.', e3: 'Elena no firma.' } });
  put('p3', { k: 'plot', season: 's1', name: 'Madre e hija', col: 'rosa', cells: { e1: 'Amparo pide que no suba a la cabina.', e2: 'Elena miente por primera vez.', e3: 'Amparo quema una carta.' } });
  const beat = (id, o, act, title, loc, ie, time, desc, chars, plot) => put(id, { k: 'beat', ep: 'e1', act, o, title, loc, ie, time, desc, chars, plot });
  beat('b1', 1, 0, 'La casa abierta', 'CINE FARO, VESTÍBULO', 'INT.', 'DÍA', 'Elena entra al cine cerrado. Tomás ya estaba adentro.', ['elena', 'tomas'], 'p2');
  beat('b2', 2, 1, 'El contrato', 'MALECÓN', 'EXT.', 'ATARDECER', 'Marina le ofrece a Elena cerrar el mismo día.', ['elena', 'marina'], 'p2');
  beat('b3', 3, 1, 'No subas', 'CINE FARO, VESTÍBULO', 'INT.', 'NOCHE', 'Amparo le pide a Elena que no entre a la cabina.', ['elena', 'amparo'], 'p3');
  beat('b4', 4, 2, 'La lata sin nombre', 'CINE FARO, CABINA', 'INT.', 'NOCHE', 'Detrás del proyector dos, una lata. La fecha es posterior al incendio.', ['elena', 'tomas'], 'p1');
  beat('b5', 5, 3, 'Función para uno', 'CINE FARO, SALA', 'INT.', 'NOCHE', 'Don Ignacio reconoce el sonido del proyector y llama a Julián.', ['elena', 'ignacio'], 'p1');
  put('mbd', { k: 'board', name: 'Tono general', o: 1 });
  const m = (id, x, y, w, o) => put(id, { k: 'mb', board: 'mbd', x, y, w, ...o });
  m('m1', 24, 24, 170, { type: 'col', col: '#8a2f2b', txt: 'Terciopelo de butaca' }); m('m2', 210, 24, 170, { type: 'col', col: '#d8b25a', txt: 'Luz de taquilla' }); m('m3', 396, 24, 170, { type: 'col', col: '#2f5d62', txt: 'Mar con norte' }); m('m4', 582, 24, 170, { type: 'col', col: '#1d1d22', txt: 'Hollín' });
  m('m5', 24, 230, 260, { type: 'note', txt: 'La cámara nunca entra a la cabina antes que Elena.', bg: 'amarillo' }); m('m6', 310, 230, 260, { type: 'note', txt: 'Textura: óxido, sal, celuloide. Nada brilla excepto la pantalla.', bg: 'rosa' });
  const S = {}, p = t => Core.pack(Core.parse(t).blocks);
  S.e1 = { b: p(`TEASER

EXT. CINE FARO - DÍA

Viento del norte. Una marquesina sin letras, salvo tres: una F, una R, una O. La O golpea contra la lámina.

ELENA BARRERA (34), gabardina azul, maleta pequeña, mira la fachada como quien revisa un negativo.

La puerta está entreabierta.

INT. CINE FARO, VESTÍBULO - DÍA

Polvo. Una dulcería vacía. Elena cruza el espejo roto y su reflejo se parte en dos.

Un golpe metálico adentro. Elena levanta la maleta como un escudo.

TOMÁS (O.S.)
Si vienes a robar, el cobre ya se lo llevaron.

TOMÁS BARRERA (29), overol abierto, sale de detrás de la dulcería con una llave de tuercas.

ELENA
Me dijeron que estaba cerrado.

TOMÁS
Está cerrado. Yo vivo cerrado.

Se miran. Ninguno sabe si toca abrazo.

ELENA
(por la llave)
¿Estás reparando algo?

TOMÁS
La bomba. Si no la prendo cada seis horas, el mar se mete a la primera fila. Los de la primera fila nunca se quejan.

Elena casi sonríe. Ve, al fondo, la escalera de la cabina. Una cadena nueva en una puerta vieja.

ELENA
¿Quién puso eso?

TOMÁS
Mamá. Ayer. Cuando supo que venías.

FUNDIDO A NEGRO.

FIN DEL TEASER

ACTO UNO

EXT. MALECÓN - ATARDECER

Las olas saltan el muro. MARINA COBOS (35), traje claro imposible para este clima, sostiene una carpeta contra el pecho.

MARINA
Te ves igual.

ELENA
Tú te ves cara.

MARINA
Es el traje. Yo sigo debiendo.

Le extiende la carpeta. Elena no la toma.

MARINA
Firma hoy y el lunes está en tu cuenta. Firma el lunes y tengo que explicarle a gente sin paciencia por qué un cine que no abre desde hace once años necesita un fin de semana más para despedirse de sí mismo.

ELENA
¿Qué van a construir?

MARINA
Vista al mar.

ELENA
Ya tiene vista al mar.

MARINA
Ahora con estacionamiento.

INT. CINE FARO, VESTÍBULO - NOCHE

AMPARO SOLÍS (61), de negro impecable, espera sentada en la taquilla como si vendiera boletos. Un prendedor dorado en la solapa.

AMPARO
Cenaste.

No es una pregunta. Elena deja la carpeta sobre el mostrador.

ELENA
Necesito hacer inventario antes de firmar. Butacas, proyectores, lo que haya en la cabina.

AMPARO
En la cabina no hay nada.

ELENA
¿Entonces por qué la cadena?

Amparo acomoda la carpeta hasta que queda paralela al borde.

AMPARO
Porque el piso está mal. Porque se quemó. Porque te lo estoy pidiendo.

Una gota cae en una cubeta. Otra.

ELENA
Tenía siete años, mamá. Lo oí.

AMPARO
(sin mirarla)
Oíste el fuego.

INT. CINE FARO, CABINA - NOCHE

Oscuridad. La cadena cede. Tomás empuja la puerta con el hombro.

TOMÁS
Yo no estuve aquí.

La linterna de Elena recorre la pared del fondo, negra todavía. Dos proyectores de 35 milímetros, cubiertos con sábanas.

Detrás del segundo, en el hueco donde nadie barrería, una lata redonda. Elena se pone los guantes de algodón. La levanta. No pesa como vacía.

ELENA
No tiene etiqueta.

TOMÁS
Será un corto.

Elena abre la lata. El olor los hace retroceder. Acerca la linterna al borde de la película, a los números diminutos junto a las perforaciones.

ELENA
Esto se reveló el catorce.

TOMÁS
¿Y?

ELENA
El incendio fue el trece.

CORTE A:
`) };
  S.sub = { b: p(`INT. HOSPITAL, PASILLO - NOCHE

Don Ignacio, en bata, vende boletos imaginarios a las enfermeras. Todas le pagan.

DON IGNACIO
Fila nueve no. La fila nueve está ocupada.

EXT. AZOTEA DEL CINE FARO - AMANECER

Elena y Marina, veinte años después, en el mismo borde donde fumaban a escondidas.

MARINA
Yo también oí la voz.
`) };
  S.sub.b.filter(r => r[0] === 's').forEach((r, i) => { r[3] = { to: ['e3', 'e2'][i] }; });
  return { project: { title: 'La última función', author: '', type: 'serie', draft: 'Proyecto de ejemplo' }, items: I, scripts: S };
};

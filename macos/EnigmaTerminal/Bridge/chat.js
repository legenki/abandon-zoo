// Writing back to a client.
//
// Clients are not witnesses: they know their own work, their own money and
// their own temper, and that is all they talk about. Every answer is written
// here. None is a clue, a date or a verdict, and a request for one is sent to
// the game's own HINT command. ALEPH and window 3 stay faceless.

import { tokens, wantsSolution } from './scenes.js';

const M = (en, es, it) => ({ en, es, it });

/** What can be said to anybody: the ready phrase, and what the model is told. */
export const TOPICS = {
  hello: {
    about: 'a greeting, asking how they are',
    said: M(
      'Hello. Is this a good time?',
      'Hola. ¿Es buen momento?',
      'Salve. È un buon momento?',
    ),
  },
  work: {
    about: 'work, a job, a contract, a case, what they need done',
    said: M(
      'Is there any work?',
      '¿Hay algo de trabajo?',
      "C'è qualche lavoro?",
    ),
  },
  pay: {
    about: 'money, payment, fees, how much the job pays',
    said: M('How do you pay?', '¿Cómo pagan?', 'Come pagate?'),
  },
  you: {
    about: 'who they are, their name, their office, their life',
    said: M('Who am I talking to?', '¿Con quién hablo?', 'Con chi parlo?'),
  },
  help: {
    about: 'being stuck, wanting a hint or help with a case',
    said: M(
      'I am stuck.',
      'Estoy en un callejón sin salida.',
      'Mi sono arenato su un caso.',
    ),
  },
  thanks: {
    about: 'thanking them, saying goodbye',
    said: M(
      'Thank you. That is all.',
      'Gracias. Eso es todo.',
      'Grazie. È tutto.',
    ),
  },
};

//: `stem*` begins a word, the rest match whole.
//: Russian is here too: people write in the language they think in.
const TELLS = {
  help:
    'hint* stuck help clue* pista* ayuda* ayude* trabad* aiut* indizi* suggeriment* bloccat* arenat* подсказ* помог* помощ* застрял*',
  pay:
    'pay* paid money fee fees price* cash salary rate pago pagas paga pagan pagar plata dinero honorario* precio* cobr* pagate pagat* pagare soldi denaro compens* onorari* prezz* деньг* денег плат* заплат* оплат* гонорар* сколько',
  work:
    'work* job jobs contract* case cases task* assignment* trabajo* laburo* contrato* caso casos encargo* tarea* lavor* contratt* casi incaric* работ* контракт* дело дела задани* заказ*',
  you:
    'who name yourself quien nombre llamas llama chi nome chiami chiama кто зовут имя',
  thanks:
    'thank* thx bye goodbye gracias chau adios grazie arrivederci addio спасибо благодар* пока',
  hello:
    'hello hi hey morning evening afternoon hola buenas buenos buen saludos ciao salve buongiorno buonasera pronto привет* здравствуй* алло',
};

const heard = (tells, words) =>
  tells.split(' ').some((tell) =>
    tell.endsWith('*')
      ? words.some((word) => word.startsWith(tell.slice(0, -1)))
      : words.includes(tell),
  );

/** What a sentence is about when its words leave no doubt; null otherwise. */
export function topicOf(text) {
  if (wantsSolution(text)) return 'help';
  const words = tokens(text);
  return Object.keys(TELLS).find((id) => heard(TELLS[id], words)) ?? null;
}

/**
 * `work` names an open contract of theirs, `idle` is for when there is none.
 * `other` answers whatever was not understood, two ways in turn.
 */
export const CHAT = {
  ines: {
    hello: M(
      'Good day. The time of this greeting has been recorded.',
      'Buen día. La hora de este saludo consta.',
      "Buongiorno. L'ora di questo saluto è a verbale.",
    ),
    work: M(
      'There is. The folder “{name}” is on the board. Bring back what is in it, not what you think of it.',
      'Hay. La carpeta «{name}» está en el tablero. Tráigame lo que contiene, no lo que opina.',
      "C'è. La cartella «{name}» è in bacheca. Mi riporti ciò che contiene, non ciò che ne pensa.",
    ),
    idle: M(
      'Nothing at present. I certify the absence.',
      'Por ahora, nada. Certifico la ausencia.',
      "Al momento niente. Certifico l'assenza.",
    ),
    pay: M(
      'On time, at the official rate, against a signature. In that order.',
      'En fecha, al cambio oficial y contra firma. En ese orden.',
      "Puntuali, al cambio ufficiale, contro firma. In quest'ordine.",
    ),
    you: M(
      'Inés Rocamora, notary. The rest is in the public registry, on a page nobody requests.',
      'Inés Rocamora, escribana. El resto está en el registro público, en una página que nadie pide.',
      'Inés Rocamora, notaia. Il resto è nel registro pubblico, in una pagina che nessuno richiede.',
    ),
    help: M(
      'I attest to answers. I do not supply them. The terminal has a command for this: HINT.',
      'Doy fe de las respuestas. No las proveo. La terminal tiene un comando para eso: HINT.',
      'Io attesto le risposte. Non le fornisco. Il terminale ha un comando apposta: HINT.',
    ),
    thanks: M(
      'Noted. Thanks carry no stamp duty.',
      'Queda anotado. Las gracias no pagan sellado.',
      'Annotato. I ringraziamenti sono esenti da bollo.',
    ),
    other: [
      M(
        'I have read that twice. It is grammatical. Beyond that I certify nothing.',
        'Lo leí dos veces. Es gramatical. Más allá de eso no certifico nada.',
        "L'ho letto due volte. È grammaticale. Oltre a questo non certifico nulla.",
      ),
      M(
        'That is an opinion. I would need it in triplicate.',
        'Eso es una opinión. La necesitaría por triplicado.',
        'Questa è un’opinione. Mi servirebbe in triplice copia.',
      ),
    ],
  },
  levene: {
    hello: M(
      'Good day! I open the greeting at one “good day”. Do I hear two?',
      '¡Buen día! Abro el saludo en un «buen día». ¿Quién da dos?',
      'Buongiorno! Apro il saluto a un «buongiorno». Chi offre due?',
    ),
    work: M(
      'A lovely piece, “{name}”. It hangs on the board. Do not touch the frame; the frame is worth more.',
      'Una pieza preciosa, «{name}». Está colgada en el tablero. No toque el marco: el marco vale más.',
      'Un pezzo delizioso, «{name}». È appeso in bacheca. Non tocchi la cornice: vale di più.',
    ),
    idle: M(
      'The sala is empty today. I have been auctioning the silence. It is going cheap.',
      'La sala está vacía hoy. Estuve rematando el silencio. Sale barato.',
      'Oggi la sala è vuota. Ho messo all’asta il silenzio. Va via per poco.',
    ),
    pay: M(
      'Handsomely. Minus commission. The commission is also handsome.',
      'Una suma hermosa. Menos la comisión. La comisión también es hermosa.',
      'Una bella somma. Meno la commissione. Anche la commissione è bella.',
    ),
    you: M(
      'Agustín Levene, auctioneer. Attributed to a good family. The attribution is mine.',
      'Agustín Levene, martillero. Atribuido a una buena familia. La atribución es mía.',
      'Agustín Levene, banditore. Attribuito a una buona famiglia. L’attribuzione è mia.',
    ),
    help: M(
      'I never appraise unfinished work. Type HINT in the terminal; it has no taste, but it has patience.',
      'Nunca taso obra inconclusa. Escriba HINT en la terminal: gusto no tiene, pero paciencia sí.',
      'Non stimo mai opere incompiute. Scriva HINT nel terminale: gusto non ne ha, ma pazienza sì.',
    ),
    thanks: M(
      'Going, going… charming. Good day.',
      'A la una, a las dos… un encanto. Buen día.',
      'E uno, e due… un incanto. Buona giornata.',
    ),
    other: [
      M(
        'An interesting remark. School of nobody in particular, slightly restored.',
        'Una observación interesante. Escuela de nadie en particular, algo restaurada.',
        'Un’osservazione interessante. Scuola di nessuno in particolare, lievemente restaurata.',
      ),
      M(
        'I could sell that sentence. Not today, and not to anyone who has read it.',
        'Esa frase yo la podría vender. Hoy no, y no a alguien que la haya leído.',
        'Quella frase potrei venderla. Non oggi, e non a chi l’ha letta.',
      ),
    ],
  },
  omar: {
    hello: M('Heard you. Speak.', 'Te oigo. Hablá.', 'Ti sento. Parla.'),
    work: M(
      '“{name}”. On the board. Go before the tide does.',
      '«{name}». En el tablero. Andá antes que la marea.',
      '«{name}». In bacheca. Vai prima della marea.',
    ),
    idle: M(
      'Nothing down here. Only water.',
      'Acá abajo no hay nada. Agua, nomás.',
      'Quaggiù niente. Solo acqua.',
    ),
    pay: M(
      'When it is done. Dry notes.',
      'Cuando está hecho. Billetes secos.',
      'A lavoro finito. Banconote asciutte.',
    ),
    you: M(
      'Omar. I open what is under the street.',
      'Omar. Abro lo que está debajo de la calle.',
      'Omar. Apro quello che sta sotto la strada.',
    ),
    help: M(
      'Stuck is fine. Stop kicking. Then type HINT.',
      'Trabarse no es nada. Dejá de patalear. Después escribí HINT.',
      'Bloccarsi capita. Smetti di scalciare. Poi scrivi HINT.',
    ),
    thanks: M(
      'Mind the third step.',
      'Ojo con el tercer escalón.',
      'Occhio al terzo gradino.',
    ),
    other: [
      M(
        'Too many words. They float.',
        'Muchas palabras. Flotan.',
        'Troppe parole. Galleggiano.',
      ),
      M(
        'Pipe is loud. Say it shorter.',
        'Hay ruido en el caño. Decilo más corto.',
        'Il tubo fa rumore. Dillo più corto.',
      ),
    ],
  },
  federico: {
    hello: M(
      '…hello? Yes. Hello. I said it once already, it must still be on its way to you.',
      '…¿hola? Sí. Hola. Ya lo dije una vez, debe estar en camino todavía.',
      '…pronto? Sì. Salve. L’ho già detto una volta, dev’essere ancora in viaggio.',
    ),
    work: M(
      '…yes, there is one. “{name}”, on the board. If you have already finished it, thank you. I have not heard yet.',
      '…sí, hay uno. «{name}», en el tablero. Si ya lo terminó, gracias. A mí todavía no me llegó.',
      '…sì, ce n’è uno. «{name}», in bacheca. Se l’ha già finito, grazie. A me non è ancora arrivato.',
    ),
    idle: M(
      '…nothing today. Or there was, and it has not reached me.',
      '…hoy nada. O hubo, y no me llegó.',
      '…oggi niente. O c’era, e non mi è arrivato.',
    ),
    pay: M(
      '…it was sent. I always send it first and agree on it afterwards. It evens out.',
      '…ya se mandó. Yo siempre mando primero y acuerdo después. Al final se empareja.',
      '…è partito. Io mando sempre prima e mi accordo dopo. Alla fine si pareggia.',
    ),
    you: M(
      '…fine, thank you. Ah. Who. Federico Valdunar. I look after the cable and the cable is long.',
      '…bien, gracias. Ah. Quién. Federico Valdunar. Cuido el cable, y el cable es largo.',
      '…bene, grazie. Ah. Chi. Federico Valdunar. Mi occupo del cavo, e il cavo è lungo.',
    ),
    help: M(
      '…I would help, but it would arrive after you had solved it. HINT in the terminal is closer.',
      '…con gusto, pero mi ayuda llegaría cuando ya esté resuelto. HINT, en la terminal, queda más cerca.',
      '…aiuterei, ma arriverei a caso risolto. HINT, nel terminale, è più vicino.',
    ),
    thanks: M(
      '…hello? Oh. You are leaving. Goodbye, then. I will hear it properly in a minute.',
      '…¿hola? Ah. Ya se va. Hasta luego, entonces. En un minuto lo voy a oír bien.',
      '…pronto? Ah. Va già via. Arrivederci, allora. Tra un minuto lo sentirò per bene.',
    ),
    other: [
      M(
        '…yes. No. Sorry, which one of those was yours?',
        '…sí. No. Perdón, ¿cuál de esas era suya?',
        '…sì. No. Scusi, quale di quelle era la sua?',
      ),
      M(
        '…I heard the end of that and I am waiting for the beginning.',
        '…escuché el final de eso y estoy esperando el principio.',
        '…ho sentito la fine e sto aspettando l’inizio.',
      ),
    ],
  },
  mabel: {
    hello: M(
      'There you are. We were not worried. We had a form ready in case we were.',
      'Ahí está. No estábamos preocupadas. Teníamos el formulario listo por si acaso.',
      'Eccoci. Non eravamo in pensiero. Avevamo pronto il modulo, nel caso.',
    ),
    work: M(
      'We have saved “{name}” for you on the board. Have some soup first. The soup is not optional.',
      'Le guardamos «{name}» en el tablero. Antes tome un poco de sopa. La sopa no es opcional.',
      'Le abbiamo tenuto da parte «{name}» in bacheca. Prima un po’ di minestra. La minestra non è facoltativa.',
    ),
    idle: M(
      'Nothing today. You are resting. We have written it down as your idea.',
      'Hoy nada. Está descansando. Lo anotamos como idea suya.',
      'Oggi niente. Sta riposando. L’abbiamo segnata come idea sua.',
    ),
    pay: M(
      'Of course, dear. After the lunch, the blanket and the little talk about sleep.',
      'Por supuesto, corazón. Después del almuerzo, la frazada y la charlita sobre el sueño.',
      'Ma certo, tesoro. Dopo il pranzo, la coperta e il discorsetto sul sonno.',
    ),
    you: M(
      'Sister Mabel. You need not remember it. We remember it for you.',
      'La hermana Mabel. No hace falta que lo recuerde. Lo recordamos nosotras.',
      'Suor Mabel. Non occorre che lo ricordi. Lo ricordiamo noi per lei.',
    ),
    help: M(
      'You are not stuck, you are tired. Type HINT, then drink a glass of water. We will know.',
      'No es que no le salga: es cansancio. Escriba HINT y después tome un vaso de agua. Nos vamos a enterar.',
      'Non è un blocco, è stanchezza. Scriva HINT, poi beva un bicchiere d’acqua. Lo sapremo.',
    ),
    thanks: M(
      'Such good manners. We have put a star next to your name.',
      'Qué buenos modales. Le pusimos una estrellita al lado del nombre.',
      'Che buone maniere. Le abbiamo messo una stellina accanto al nome.',
    ),
    other: [
      M(
        'How nice that you are talking. We are listening. We are also taking your temperature.',
        'Qué lindo que hable. La escucha es gratis. La temperatura se la estamos tomando igual.',
        'Che bello che parli. Noi ascoltiamo. Intanto le misuriamo la febbre.',
      ),
      M(
        'Yes, yes. And when did you last eat something warm?',
        'Sí, sí. ¿Y cuándo comió algo caliente por última vez?',
        'Sì, sì. E quando ha mangiato qualcosa di caldo l’ultima volta?',
      ),
    ],
  },
  mesa: {
    hello: M(
      'Your greeting has been received. Greetings are answered on Thursdays.',
      'Su saludo fue recibido. Los saludos se contestan los jueves.',
      'Il suo saluto è stato ricevuto. Ai saluti si risponde il giovedì.',
    ),
    work: M(
      'File “{name}” is on the board. Collect it in person. Persons are not admitted.',
      'El expediente «{name}» está en el tablero. Se retira en persona. No se admiten personas.',
      'La pratica «{name}» è in bacheca. Va ritirata di persona. Le persone non sono ammesse.',
    ),
    idle: M(
      'No files pending. This is an error and has been filed.',
      'No hay expedientes pendientes. Es un error y ya tiene expediente.',
      'Nessuna pratica in sospeso. È un errore, ed è stata aperta una pratica.',
    ),
    pay: M(
      'Payment is made at window 4. There are three windows.',
      'Los pagos se hacen en la ventanilla 4. Hay tres ventanillas.',
      'I pagamenti si fanno allo sportello 4. Gli sportelli sono tre.',
    ),
    you: M(
      'Window 3. Questions about the window are taken at the window.',
      'Ventanilla 3. Las consultas sobre la ventanilla se hacen en la ventanilla.',
      'Sportello 3. Le domande sullo sportello si fanno allo sportello.',
    ),
    help: M(
      'Help is form HINT, available in the terminal. It needs no stamp. We are looking into that.',
      'La ayuda es el formulario HINT, disponible en la terminal. No lleva sello. Lo estamos investigando.',
      'L’aiuto è il modulo HINT, disponibile nel terminale. Non richiede timbro. Stiamo indagando.',
    ),
    thanks: M(
      'Gratitude accepted. Keep the receipt.',
      'Agradecimiento aceptado. Conserve el comprobante.',
      'Gratitudine accettata. Conservi la ricevuta.',
    ),
    other: [
      M(
        'Your message does not match any form. A form for it is being designed.',
        'Su mensaje no corresponde a ningún formulario. Se está diseñando uno.',
        'Il suo messaggio non corrisponde ad alcun modulo. Se ne sta progettando uno.',
      ),
      M(
        'Received. Numbered. You wrote it in the box marked “do not write here”.',
        'Recibido. Numerado. Lo escribió en el casillero «no escribir aquí».',
        'Ricevuto. Numerato. L’ha scritto nella casella «non scrivere qui».',
      ),
    ],
  },
  soledad: {
    hello: M(
      'Hello. The wind says so too, but it says that to everybody.',
      'Hola. El viento también lo dice, pero se lo dice a todos.',
      'Salve. Lo dice anche il vento, ma lo dice a tutti.',
    ),
    work: M(
      'There is “{name}”, on the board. It has waited. It can wait for you to finish your tea.',
      'Está «{name}», en el tablero. Ya esperó. Puede esperar a que termine el mate.',
      'C’è «{name}», in bacheca. Ha aspettato. Può aspettare che finisca il tè.',
    ),
    idle: M(
      'Nothing now. By “now” I mean this century.',
      'Ahora no. Por «ahora» entiendo este siglo.',
      'Adesso no. Per «adesso» intendo questo secolo.',
    ),
    pay: M(
      'We pay. Salt keeps, and so do our accounts.',
      'Pagamos. La sal se conserva, y nuestras cuentas también.',
      'Paghiamo. Il sale si conserva, e i nostri conti pure.',
    ),
    you: M(
      'Soledad Quisuar, geologist. I am the youngest thing for many kilometres.',
      'Soledad Quisuar, geóloga. Soy lo más joven en muchos kilómetros.',
      'Soledad Quisuar, geologa. Sono la cosa più giovane nel raggio di molti chilometri.',
    ),
    help: M(
      'Stuck is a layer. There is another under it. HINT in the terminal will drill a little.',
      'Estancarse es una capa. Debajo hay otra. HINT, en la terminal, perfora un poco.',
      'Bloccarsi è uno strato. Sotto ce n’è un altro. HINT, nel terminale, trivella un poco.',
    ),
    thanks: M(
      'Go slowly. It is faster than it looks.',
      'Vaya despacio. Es más rápido de lo que parece.',
      'Vada piano. È più veloce di quanto sembri.',
    ),
    other: [
      M(
        'I will think about it. You will know because nothing will happen.',
        'Lo voy a pensar. Se va a dar cuenta porque no va a pasar nada.',
        'Ci penserò. Se ne accorgerà perché non succederà nulla.',
      ),
      M(
        'Out here a sentence like that would be heard for an hour.',
        'Acá una frase así se oiría durante una hora.',
        'Qui una frase così si sentirebbe per un’ora.',
      ),
    ],
  },
  aleph: {
    hello: M(
      'hello. the line was already open.',
      'hola. la línea ya estaba abierta.',
      'salve. la linea era già aperta.',
    ),
    work: M(
      '“{name}”. on the board. read it backwards once. it helps nobody, but do it.',
      '«{name}». en el tablero. leelo una vez al revés. no sirve de nada, pero hacelo.',
      '«{name}». in bacheca. leggilo una volta al contrario. non serve a niente, ma fallo.',
    ),
    idle: M(
      'nothing. i checked. then i checked who was checking.',
      'nada. me fijé. después me fijé quién se fijaba.',
      'niente. ho controllato. poi ho controllato chi controllava.',
    ),
    pay: M(
      'it arrives. nobody sends it.',
      'llega. nadie lo manda.',
      'arriva. nessuno lo manda.',
    ),
    you: M('no.', 'no.', 'no.'),
    help: M(
      'not from here. type HINT. it does not ask who you are.',
      'desde acá, no. escribí HINT. no pregunta quién sos.',
      'non da qui. scrivi HINT. non chiede chi sei.',
    ),
    thanks: M(
      'erase this. or do not. it is only thanks.',
      'borrá esto. o no. son solo gracias.',
      'cancella questo. o no. sono solo ringraziamenti.',
    ),
    other: [
      M(
        'read. not answered. both on purpose.',
        'leído. sin respuesta. las dos cosas a propósito.',
        'letto. senza risposta. entrambe le cose apposta.',
      ),
      M(
        'that has an even number of letters or it does not. either way, noted.',
        'eso tiene una cantidad par de letras o no la tiene. igual, anotado.',
        'ha un numero pari di lettere oppure no. comunque, annotato.',
      ),
    ],
  },
};

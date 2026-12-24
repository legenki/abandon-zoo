// What the Mac app's own surfaces say, in every language.
//
// The desk's three moves, the clients' one-line messages and the names people
// sign them with. Story facts stay in data/story.json: nothing here is a clue,
// a date or a verdict, and no line may be mistaken for one.

import { SMALLTALK } from './smalltalk.js';

/** Who speaks for each employer. ALEPH and MESA have no face, on purpose. */
export const FACES = {
  escribania: 'ines',
  martillero: 'levene',
  bajofondo: 'omar',
  'cruz-del-sur': 'federico',
  sanatorio: 'mabel',
  'mesa-entradas': 'mesa',
  salar: 'soledad',
  aleph: 'aleph',
};

const L = (en, ru, es, pt, it) => ({ en, ru, es, pt, it });

export const PEOPLE = {
  ines: {
    name: L(
      'Inés Rocamora',
      'Инес Рокамора',
      'Inés Rocamora',
      'Inés Rocamora',
      'Inés Rocamora',
    ),
    quote: L(
      'I certify. I do not explain.',
      'Я заверяю. Я не объясняю.',
      'Certifico. No explico.',
      'Eu certifico. Não explico.',
      'Certifico. Non spiego.',
    ),
  },
  levene: {
    name: L(
      'Agustín Levene',
      'Агустин Левене',
      'Agustín Levene',
      'Agustín Levene',
      'Agustín Levene',
    ),
    quote: L(
      'You are attributed to the amateurs.',
      'Вас приписывают к любителям.',
      'A usted lo atribuyen a los aficionados.',
      'O senhor é atribuído aos amadores.',
      'Lei è attribuito ai dilettanti.',
    ),
  },
  omar: {
    name: L(
      'Omar Brizuela',
      'Омар Брисуэла',
      'Omar Brizuela',
      'Omar Brizuela',
      'Omar Brizuela',
    ),
    quote: L(
      'Shallow. Come back with depth.',
      'Мелко. Приходи с глубиной.',
      'Poco fondo. Volvé con profundidad.',
      'Raso. Volte com profundidade.',
      'Poco fondo. Torna con più profondità.',
    ),
  },
  federico: {
    name: L(
      'Federico Valdunar',
      'Федерико Вальдунар',
      'Federico Valdunar',
      'Federico Valdunar',
      'Federico Valdunar',
    ),
    quote: L(
      '…yes. That was to your last question.',
      '…да. Это на прошлый вопрос.',
      '…sí. Eso era a la pregunta anterior.',
      '…sim. Isso era para a pergunta anterior.',
      '…sì. Era per la domanda di prima.',
    ),
  },
  mabel: {
    name: L(
      'Sister Mabel',
      'Сестра Мабель',
      'Hermana Mabel',
      'Irmã Mabel',
      'Suor Mabel',
    ),
    quote: L(
      'We have already put you down.',
      'Мы вас уже записали.',
      'Ya lo anotamos.',
      'Já marcamos o senhor.',
      "L'abbiamo già messa in lista.",
    ),
  },
  mesa: {
    name: L('Window 3', 'Окошко 3', 'Ventanilla 3', 'Guichê 3', 'Sportello 3'),
    quote: L(
      'Next. Not you.',
      'Следующий. Не вы.',
      'El siguiente. Usted no.',
      'Próximo. O senhor não.',
      'Il prossimo. Non lei.',
    ),
  },
  soledad: {
    name: L(
      'Soledad Quisuar',
      'Соледад Кисуар',
      'Soledad Quisuar',
      'Soledad Quisuar',
      'Soledad Quisuar',
    ),
    quote: L(
      'Only sediment hurries.',
      'Торопятся осадочные породы.',
      'Solo el sedimento se apura.',
      'Só o sedimento tem pressa.',
      'Solo il sedimento ha fretta.',
    ),
  },
  aleph: {
    name: L(
      'unsigned',
      'без подписи',
      'sin firma',
      'sem assinatura',
      'senza firma',
    ),
    quote: L(
      'someone else’s name was returned.',
      'чужое имя вернули.',
      'devolvieron un nombre ajeno.',
      'devolveram um nome alheio.',
      'è stato restituito il nome di qualcun altro.',
    ),
  },
  abel: {
    name: L(
      'Abel Funes',
      'Абель Фунес',
      'Abel Funes',
      'Abel Funes',
      'Abel Funes',
    ),
    quote: L(
      'Eh? Louder.',
      'А? Громче.',
      '¿Eh? Más fuerte.',
      'Hã? Mais alto.',
      'Eh? Più forte.',
    ),
  },
  lalo: {
    name: L(
      'Lalo Funes',
      'Лало Фунес',
      'Lalo Funes',
      'Lalo Funes',
      'Lalo Funes',
    ),
    quote: L(
      'I am under an awning. The awning leaks.',
      'Я под навесом. Навес протекает.',
      'Estoy bajo un toldo. El toldo gotea.',
      'Estou debaixo de um toldo. O toldo pinga.',
      'Sono sotto una tenda. La tenda perde.',
    ),
  },
  olmos: {
    name: L(
      'Ramiro Olmos',
      'Рамиро Ольмос',
      'Ramiro Olmos',
      'Ramiro Olmos',
      'Ramiro Olmos',
    ),
    quote: L(
      'Knock softly. The door is officially shut.',
      'Стучите тише. Официально дверь закрыта.',
      'Golpee despacio. Oficialmente la puerta está cerrada.',
      'Bata devagar. Oficialmente a porta está fechada.',
      'Bussi piano. Ufficialmente la porta è chiusa.',
    ),
  },
  nora: {
    name: L('Nora', 'Нора', 'Nora', 'Nora', 'Nora'),
    quote: L(
      'the line is open. i am counting.',
      'линия открыта. я считаю.',
      'la línea está abierta. estoy contando.',
      'a linha está aberta. estou contando.',
      'la linea è aperta. sto contando.',
    ),
  },
  yamila: {
    name: L(
      'Yamila Ferro',
      'Ямила Ферро',
      'Yamila Ferro',
      'Yamila Ferro',
      'Yamila Ferro',
    ),
    quote: L(
      'Ask short questions.',
      'Спрашивай коротко.',
      'Preguntá corto.',
      'Pergunte curto.',
      'Fai domande corte.',
    ),
  },
};

/** A client on the block after their contract closed. */
export const CLOSED = {
  escribania: L(
    'Fee paid to the minute. The minute is stated.',
    'Гонорар пришёл минута в минуту. Минута указана.',
    'Honorarios pagados al minuto. El minuto consta.',
    'Honorário pago no minuto exato. O minuto consta.',
    'Onorario pagato al minuto. Il minuto è a verbale.',
  ),
  martillero: L(
    'The lot is yours. The money is yours. The taste is under review.',
    'Лот ваш. Деньги ваши. Вкус пока под вопросом.',
    'El lote es suyo. La plata es suya. El gusto está en estudio.',
    'O lote é seu. O dinheiro é seu. O gosto está em análise.',
    'Il lotto è suo. I soldi sono suoi. Il gusto è in corso di valutazione.',
  ),
  bajofondo: L(
    'Clean. Paid.',
    'Чисто. Оплачено.',
    'Limpio. Pagado.',
    'Limpo. Pago.',
    'Pulito. Pagato.',
  ),
  'cruz-del-sur': L(
    '…received. If you were asking about yesterday, also yes.',
    '…принято. Если вы спрашивали про вчера, то тоже да.',
    '…recibido. Si preguntaba por ayer, también sí.',
    '…recebido. Se perguntava sobre ontem, também sim.',
    '…ricevuto. Se chiedeva di ieri, anche sì.',
  ),
  sanatorio: L(
    'We are so proud of you. We have moved your appointment to now.',
    'Мы так вами гордимся. Мы перенесли ваш приём на сейчас.',
    'Estamos muy orgullosos de usted. Pasamos su turno para ahora.',
    'Estamos muito orgulhosos do senhor. Passamos sua consulta para agora.',
    'Siamo così orgogliosi di lei. Abbiamo spostato il suo appuntamento a adesso.',
  ),
  'mesa-entradas': L(
    'Request accepted. The answer was sent before the question.',
    'Обращение принято. Ответ был отправлен до вопроса.',
    'Solicitud aceptada. La respuesta se envió antes de la pregunta.',
    'Pedido aceito. A resposta foi enviada antes da pergunta.',
    'Richiesta accolta. La risposta è stata spedita prima della domanda.',
  ),
  salar: L(
    'Good work. In geology that would be called sudden.',
    'Хорошая работа. В геологии это назвали бы внезапным.',
    'Buen trabajo. En geología lo llamarían repentino.',
    'Bom trabalho. Em geologia, chamariam de súbito.',
    'Buon lavoro. In geologia lo chiamerebbero improvviso.',
  ),
  // Unsigned means unsigned: no line may give away who holds the pencil.
  aleph: L(
    'read it. it adds up. i counted twice.',
    'прочитано. сходится. посчитано дважды.',
    'lo leí. cierra. conté dos veces.',
    'li. fecha. contei duas vezes.',
    "l'ho letto. i conti tornano. ho contato due volte.",
  ),
};

/** Noise of the city: a rumour, a nuisance, a hello. Never a clue. */
export const CITY = [
  [
    'sanatorio',
    L(
      'You have not had lunch today. That is not a question.',
      'Вы сегодня не обедали. Это не вопрос.',
      'Hoy no almorzó. No es una pregunta.',
      'O senhor não almoçou hoje. Não é uma pergunta.',
      'Oggi non ha pranzato. Non è una domanda.',
    ),
  ],
  [
    'mesa-entradas',
    L(
      'Your request has been received. Numbered. Waiting.',
      'Ваше обращение получено. Пронумеровано. Ждёт.',
      'Su solicitud fue recibida. Numerada. En espera.',
      'Seu pedido foi recebido. Numerado. Em espera.',
      'La sua richiesta è stata ricevuta. Numerata. In attesa.',
    ),
  ],
  [
    'bajofondo',
    L(
      'Ebb. Keep it short.',
      'Отлив. Говори коротко.',
      'Bajante. Hablá corto.',
      'Vazante. Fale curto.',
      'Marea bassa. Parla poco.',
    ),
  ],
  [
    'salar',
    L(
      'The seam can wait. It has had practice.',
      'Жила подождёт. У неё есть опыт.',
      'La veta puede esperar. Tiene práctica.',
      'O veio pode esperar. Tem prática.',
      'Il filone può aspettare. Ha pratica.',
    ),
  ],
  ['cruz-del-sur', L('…hello?', '…алло?', '…¿hola?', '…alô?', '…pronto?')],
  [
    'escribania',
    L(
      'My office is open until six. At six it is closed.',
      'Контора открыта до шести. В шесть она закрыта.',
      'La escribanía abre hasta las seis. A las seis está cerrada.',
      'O cartório abre até as seis. Às seis está fechado.',
      'Il mio studio è aperto fino alle sei. Alle sei è chiuso.',
    ),
  ],
  [
    'martillero',
    L(
      'A gentleman bid on the chair I was sitting in. I let it go to a second round.',
      'Господин сделал ставку на кресло, в котором я сидел. Я дал ему второй круг.',
      'Un señor ofertó por la silla en la que yo estaba sentado. Le di una segunda vuelta.',
      'Um senhor deu lance na cadeira em que eu estava sentado. Dei a ele uma segunda rodada.',
      "Un signore ha fatto un'offerta per la sedia su cui ero seduto. Gli ho concesso un secondo giro.",
    ),
  ],
  [
    'mesa-entradas',
    L(
      'The window is closed for the duration of its opening hours.',
      'Окошко закрыто на время часов работы.',
      'La ventanilla permanece cerrada durante su horario de atención.',
      'O guichê fica fechado durante o horário de atendimento.',
      "Lo sportello resta chiuso durante l'orario di apertura.",
    ),
  ],
  [
    'sanatorio',
    L(
      'We noticed your light was on. We turned it down for you.',
      'Мы заметили, что у вас горит свет. Мы его для вас убавили.',
      'Vimos que tenía la luz prendida. Se la bajamos.',
      'Vimos que sua luz estava acesa. Baixamos para o senhor.',
      "Abbiamo visto la luce accesa. Gliel'abbiamo abbassata.",
    ),
  ],
  [
    'bajofondo',
    L(
      'Water rose. You did not. Good.',
      'Вода поднялась. Ты нет. Хорошо.',
      'Subió el agua. Vos no. Bien.',
      'A água subiu. Você não. Bom.',
      "L'acqua è salita. Tu no. Bene.",
    ),
  ],
  [
    'cruz-del-sur',
    L(
      '…no, thank you. Sorry, that was for the person before you.',
      '…нет, спасибо. Простите, это тому, кто был до вас.',
      '…no, gracias. Perdón, eso era para el anterior.',
      '…não, obrigado. Desculpe, isso era para quem veio antes.',
      '…no, grazie. Scusi, era per la persona prima di lei.',
    ),
  ],
  [
    'salar',
    L(
      'It rained here. The last time, nobody had invented the word.',
      'Здесь был дождь. В прошлый раз для него ещё не было слова.',
      'Acá llovió. La última vez no existía la palabra.',
      'Choveu aqui. Da última vez, ainda não existia a palavra.',
      "Qui ha piovuto. L'ultima volta la parola non esisteva ancora.",
    ),
  ],
  // One from each in turn, so that a run of them is never one voice.
  ...SMALLTALK.martillero.flatMap((_, i) =>
    Object.entries(SMALLTALK).map(([slug, lines]) => [slug, lines[i]]),
  ),
];

const slavic = (n, one, few, many) => {
  const tens = n % 100;
  const ones = n % 10;
  if (tens > 10 && tens < 20) return many;
  if (ones === 1) return one;
  return ones > 1 && ones < 5 ? few : many;
};

/** `8 слов`, `1 word`: a counted noun in the reader's grammar. */
export function count(noun, n, lang) {
  const forms = {
    word: {
      en: n === 1 ? 'word' : 'words',
      ru: slavic(n, 'слово', 'слова', 'слов'),
      es: n === 1 ? 'palabra' : 'palabras',
      pt: n === 1 ? 'palavra' : 'palavras',
      it: n === 1 ? 'parola' : 'parole',
    },
    block: {
      en: n === 1 ? 'block' : 'blocks',
      ru: slavic(n, 'блок', 'блока', 'блоков'),
      es: n === 1 ? 'bloque' : 'bloques',
      pt: n === 1 ? 'bloco' : 'blocos',
      it: n === 1 ? 'blocco' : 'blocchi',
    },
    case: {
      en: n === 1 ? 'case' : 'cases',
      ru: slavic(n, 'дело', 'дела', 'дел'),
      es: n === 1 ? 'caso' : 'casos',
      pt: n === 1 ? 'caso' : 'casos',
      it: n === 1 ? 'caso' : 'casi',
    },
    sheet: {
      en: n === 1 ? 'new sheet' : 'new sheets',
      ru: slavic(n, 'новый лист', 'новых листа', 'новых листов'),
      es: n === 1 ? 'hoja nueva' : 'hojas nuevas',
      pt: n === 1 ? 'folha nova' : 'folhas novas',
      it: n === 1 ? 'foglio nuovo' : 'fogli nuovi',
    },
  }[noun];
  return `${n} ${forms[lang] ?? forms.en}`;
}

export const TEXT = {
  act: L('Act {n}', 'Акт {n}', 'Acto {n}', 'Ato {n}', 'Atto {n}'),
  heroNew: L(
    '“{name}” is waiting on the desk',
    '«{name}» ждёт на столе',
    '«{name}» espera en el escritorio',
    '“{name}” espera na mesa',
    '«{name}» ti aspetta sulla scrivania',
  ),
  walkTitle: L(
    'Walk “{name}” across the city',
    'Пройти «{name}» по городу',
    'Recorrer «{name}» por la ciudad',
    'Percorrer “{name}” pela cidade',
    'Percorri «{name}» per la città',
  ),
  heroNewDetail: L(
    'Nobody has opened this folder yet.',
    'Эту папку ещё никто не открывал.',
    'Nadie abrió esta carpeta todavía.',
    'Ninguém abriu esta pasta ainda.',
    'Nessuno ha ancora aperto questa cartella.',
  ),
  heroStarted: L(
    '“{name}” is open by {words}',
    '«{name}» приоткрыт на {words}',
    '«{name}» está abierto por {words}',
    '“{name}” está aberto por {words}',
    '«{name}» è aperto per {words}',
  ),
  heroStartedDetail: L(
    '{left} to go. The last one checks itself: it carries the checksum of the whole phrase.',
    'Осталось: {left}. Последнее проверит само себя: в нём контрольная сумма всей фразы.',
    'Faltan {left}. La última se comprueba sola: lleva la suma de comprobación de toda la frase.',
    'Faltam {left}. A última confere a si mesma: traz o checksum da frase inteira.',
    "Ne mancano {left}. L'ultima si controlla da sola: porta il checksum di tutta la frase.",
  ),
  heroFull: L(
    '“{name}”: all the words are in',
    '«{name}»: все слова на месте',
    '«{name}»: están todas las palabras',
    '“{name}”: todas as palavras estão aqui',
    '«{name}»: ci sono tutte le parole',
  ),
  heroFullDetail: L(
    'Submit the phrase and the checksum will judge it.',
    'Подай фразу, и контрольная сумма её рассудит.',
    'Presentá la frase y la suma de comprobación la juzgará.',
    'Envie a frase e o checksum vai julgá-la.',
    'Invia la frase e il checksum la giudicherà.',
  ),
  heroActa: L(
    'The Acta is waiting',
    'Акт ждёт',
    'El Acta espera',
    'A Ata espera',
    "L'Acta aspetta",
  ),
  heroActaDetail: L(
    'The wallets are closed. Now write down who ordered what.',
    'Кошельки закрыты. Теперь запиши, кто что заказал.',
    'Las billeteras están cerradas. Ahora anotá quién encargó qué.',
    'As carteiras estão fechadas. Agora anote quem encomendou o quê.',
    'I wallet sono chiusi. Adesso scrivi chi ha ordinato cosa.',
  ),
  heroAccuse: L(
    'There is a name left to write',
    'Осталось написать имя',
    'Falta escribir un nombre',
    'Falta escrever um nome',
    'Resta da scrivere un nome',
  ),
  heroAccuseDetail: L(
    'Who, proved by which sheet, for which line of the book.',
    'Кто, каким листом доказано, ради какой строки книги.',
    'Quién, probado con qué hoja, por qué línea del libro.',
    'Quem, provado com que folha, por qual linha do livro.',
    'Chi, provato da quale foglio, per quale riga del libro.',
  ),
  heroRetiro: L(
    'One more sheet, about Retiro',
    'Ещё один лист, о Ретиро',
    'Una hoja más, sobre Retiro',
    'Mais uma folha, sobre Retiro',
    'Ancora un foglio, su Retiro',
  ),
  heroRetiroDetail: L(
    'Somebody is sitting on your stairs. The decision can wait.',
    'На твоей лестнице кто-то сидит. Решение подождёт.',
    'Hay alguien sentado en tu escalera. La decisión puede esperar.',
    'Há alguém sentado na sua escada. A decisão pode esperar.',
    'Qualcuno è seduto sulle tue scale. La decisione può aspettare.',
  ),
  heroDecide: L(
    'It is proved. Now decide',
    'Доказано. Теперь решай',
    'Está probado. Ahora decidí',
    'Está provado. Agora decida',
    'È provato. Adesso decidi',
  ),
  heroDecideDetail: L(
    'Four ways to end it. None of them can be undone.',
    'Четыре способа закончить. Ни один нельзя отменить.',
    'Cuatro maneras de terminar. Ninguna se puede deshacer.',
    'Quatro maneiras de terminar. Nenhuma pode ser desfeita.',
    'Quattro modi di chiudere. Nessuno si può annullare.',
  ),
  heroDone: L(
    'The desk is clear',
    'На столе чисто',
    'El escritorio está despejado',
    'A mesa está limpa',
    'La scrivania è sgombra',
  ),
  heroDoneDetail: L(
    'A good place to stop. Or take a contract off the board.',
    'Хорошее место, чтобы остановиться. Или возьми контракт с доски.',
    'Buen momento para parar. O tomá un contrato del tablero.',
    'Bom momento para parar. Ou pegue um contrato do quadro.',
    'Un buon momento per fermarsi. Oppure prendi un contratto in bacheca.',
  ),
  askTitle: L(
    '{name} is on the line',
    '{name} на линии',
    '{name} está en línea',
    '{name} está na linha',
    '{name} è in linea',
  ),
  askWord: L(
    'A word off a sheet: “{word}”',
    'Слово с листа: «{word}»',
    'Una palabra de una hoja: «{word}»',
    'Uma palavra de uma folha: “{word}”',
    'Una parola di un foglio: «{word}»',
  ),
  askShow: L(
    'Show a sheet: “{title}”',
    'Предъяви лист: «{title}»',
    'Mostrá una hoja: «{title}»',
    'Mostre uma folha: “{title}”',
    'Mostra un foglio: «{title}»',
  ),
  sendTitle: L(
    'Lalo is free and getting wet',
    'Лало свободен и мокнет',
    'Lalo está libre y se moja',
    'Lalo está livre e se molhando',
    'Lalo è libero e si sta bagnando',
  ),
  sendDetail: L(
    '{what} · back in {blocks}',
    '{what} · в пути {blocks}',
    '{what} · vuelve en {blocks}',
    '{what} · volta em {blocks}',
    '{what} · di ritorno tra {blocks}',
  ),
  outTitle: L(
    'Lalo is on the road',
    'Лало в пути',
    'Lalo está en camino',
    'Lalo está a caminho',
    'Lalo è per strada',
  ),
  outDetail: L(
    '{what} · {blocks} left',
    '{what} · осталось {blocks}',
    '{what} · faltan {blocks}',
    '{what} · faltam {blocks}',
    '{what} · mancano {blocks}',
  ),
  readTitle: L(
    '{sheets} in the folder',
    'В папке {sheets}',
    '{sheets} en la carpeta',
    '{sheets} na pasta',
    '{sheets} nella cartella',
  ),
  caseTitle: L(
    'Case “{name}”',
    'Дело «{name}»',
    'Caso «{name}»',
    'Caso “{name}”',
    'Caso «{name}»',
  ),
  contractTitle: L(
    'Contract “{name}”',
    'Контракт «{name}»',
    'Contrato «{name}»',
    'Contrato “{name}”',
    'Contratto «{name}»',
  ),
  levene: L(
    'Do you have a minute? Bring a word off a sheet.',
    'У вас есть минута? Приносите слово с листа.',
    '¿Tiene un minuto? Traiga una palabra de una hoja.',
    'O senhor tem um minuto? Traga uma palavra de uma folha.',
    'Ha un minuto? Mi porti una parola di un foglio.',
  ),
};

export const fill = (text, fields = {}) =>
  Object.entries(fields).reduce(
    (out, [key, value]) => out.replaceAll(`{${key}}`, value),
    text,
  );

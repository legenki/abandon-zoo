// What the Mac app's own surfaces say, in all four languages.
//
// The desk's three moves, the clients' one-line messages and the names people
// sign them with. Story facts stay in data/story.json: nothing here is a clue,
// a date or a verdict, and no line may be mistaken for one.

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

const L = (en, ru, es, pt) => ({ en, ru, es, pt });

export const PEOPLE = {
  ines: {
    name: L('Inés Rocamora', 'Инес Рокамора', 'Inés Rocamora', 'Inés Rocamora'),
    quote: L(
      'I certify. I do not explain.',
      'Я заверяю. Я не объясняю.',
      'Certifico. No explico.',
      'Eu certifico. Não explico.',
    ),
  },
  levene: {
    name: L(
      'Agustín Levene',
      'Агустин Левене',
      'Agustín Levene',
      'Agustín Levene',
    ),
    quote: L(
      'You are attributed to the amateurs.',
      'Вас приписывают к любителям.',
      'A usted lo atribuyen a los aficionados.',
      'O senhor é atribuído aos amadores.',
    ),
  },
  omar: {
    name: L('Omar Brizuela', 'Омар Брисуэла', 'Omar Brizuela', 'Omar Brizuela'),
    quote: L(
      'Shallow. Come back with depth.',
      'Мелко. Приходи с глубиной.',
      'Poco fondo. Volvé con profundidad.',
      'Raso. Volte com profundidade.',
    ),
  },
  federico: {
    name: L('Federico Val', 'Федерико Валь', 'Federico Val', 'Federico Val'),
    quote: L(
      '…yes. That was to your last question.',
      '…да. Это на прошлый вопрос.',
      '…sí. Eso era a la pregunta anterior.',
      '…sim. Isso era para a pergunta anterior.',
    ),
  },
  mabel: {
    name: L('Sister Mabel', 'Сестра Мабель', 'Hermana Mabel', 'Irmã Mabel'),
    quote: L(
      'We have already put you down.',
      'Мы вас уже записали.',
      'Ya lo anotamos.',
      'Já marcamos o senhor.',
    ),
  },
  mesa: {
    name: L('Window 3', 'Окошко 3', 'Ventanilla 3', 'Guichê 3'),
    quote: L(
      'Next. Not you.',
      'Следующий. Не вы.',
      'El siguiente. Usted no.',
      'Próximo. O senhor não.',
    ),
  },
  soledad: {
    name: L(
      'Soledad Arancibia',
      'Соледад Арансибия',
      'Soledad Arancibia',
      'Soledad Arancibia',
    ),
    quote: L(
      'Only sediment hurries.',
      'Торопятся осадочные породы.',
      'Solo el sedimento se apura.',
      'Só o sedimento tem pressa.',
    ),
  },
  aleph: {
    name: L('unsigned', 'без подписи', 'sin firma', 'sem assinatura'),
    quote: L(
      'someone else’s name was returned.',
      'чужое имя вернули.',
      'devolvieron un nombre ajeno.',
      'devolveram um nome alheio.',
    ),
  },
  abel: {
    name: L('Abel Funes', 'Абель Фунес', 'Abel Funes', 'Abel Funes'),
    quote: L('Eh? Louder.', 'А? Громче.', '¿Eh? Más fuerte.', 'Hã? Mais alto.'),
  },
  lalo: {
    name: L('Lalo Funes', 'Лало Фунес', 'Lalo Funes', 'Lalo Funes'),
    quote: L(
      'I am under an awning. The awning leaks.',
      'Я под навесом. Навес протекает.',
      'Estoy bajo un toldo. El toldo gotea.',
      'Estou debaixo de um toldo. O toldo pinga.',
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
  ),
  martillero: L(
    'The lot is yours. The money is yours. The taste is under review.',
    'Лот ваш. Деньги ваши. Вкус пока под вопросом.',
    'El lote es suyo. La plata es suya. El gusto está en estudio.',
    'O lote é seu. O dinheiro é seu. O gosto está em análise.',
  ),
  bajofondo: L(
    'Clean. Paid.',
    'Чисто. Оплачено.',
    'Limpio. Pagado.',
    'Limpo. Pago.',
  ),
  'cruz-del-sur': L(
    '…received. If you were asking about yesterday, also yes.',
    '…принято. Если вы спрашивали про вчера, то тоже да.',
    '…recibido. Si preguntaba por ayer, también sí.',
    '…recebido. Se perguntava sobre ontem, também sim.',
  ),
  sanatorio: L(
    'We are so proud of you. We have moved your appointment to now.',
    'Мы так вами гордимся. Мы перенесли ваш приём на сейчас.',
    'Estamos muy orgullosos de usted. Pasamos su turno para ahora.',
    'Estamos muito orgulhosos do senhor. Passamos sua consulta para agora.',
  ),
  'mesa-entradas': L(
    'Request accepted. The answer was sent before the question.',
    'Обращение принято. Ответ был отправлен до вопроса.',
    'Solicitud aceptada. La respuesta se envió antes de la pregunta.',
    'Pedido aceito. A resposta foi enviada antes da pergunta.',
  ),
  salar: L(
    'Good work. In geology that would be called sudden.',
    'Хорошая работа. В геологии это назвали бы внезапным.',
    'Buen trabajo. En geología lo llamarían repentino.',
    'Bom trabalho. Em geologia, chamariam de súbito.',
  ),
  // Unsigned means unsigned: no line may give away who holds the pencil.
  aleph: L(
    'read it. it adds up. i counted twice.',
    'прочитано. сходится. посчитано дважды.',
    'lo leí. cierra. conté dos veces.',
    'li. fecha. contei duas vezes.',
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
    ),
  ],
  [
    'mesa-entradas',
    L(
      'Your request has been received. Numbered. Waiting.',
      'Ваше обращение получено. Пронумеровано. Ждёт.',
      'Su solicitud fue recibida. Numerada. En espera.',
      'Seu pedido foi recebido. Numerado. Em espera.',
    ),
  ],
  [
    'bajofondo',
    L('Ebb. Keep it short.', 'Отлив. Говори коротко.', 'Bajante. Hablá corto.', 'Vazante. Fale curto.'),
  ],
  [
    'salar',
    L(
      'The seam can wait. It has had practice.',
      'Жила подождёт. У неё есть опыт.',
      'La veta puede esperar. Tiene práctica.',
      'O veio pode esperar. Tem prática.',
    ),
  ],
  [
    'cruz-del-sur',
    L('…hello?', '…алло?', '…¿hola?', '…alô?'),
  ],
  [
    'escribania',
    L(
      'My office is open until six. At six it is closed.',
      'Контора открыта до шести. В шесть она закрыта.',
      'La escribanía abre hasta las seis. A las seis está cerrada.',
      'O cartório abre até as seis. Às seis está fechado.',
    ),
  ],
  [
    'martillero',
    L(
      'A gentleman bid on the chair I was sitting in. I let it go to a second round.',
      'Господин сделал ставку на кресло, в котором я сидел. Я дал ему второй круг.',
      'Un señor ofertó por la silla en la que yo estaba sentado. Le di una segunda vuelta.',
      'Um senhor deu lance na cadeira em que eu estava sentado. Dei a ele uma segunda rodada.',
    ),
  ],
  [
    'mesa-entradas',
    L(
      'The window is closed for the duration of its opening hours.',
      'Окошко закрыто на время часов работы.',
      'La ventanilla permanece cerrada durante su horario de atención.',
      'O guichê fica fechado durante o horário de atendimento.',
    ),
  ],
  [
    'sanatorio',
    L(
      'We noticed your light was on. We turned it down for you.',
      'Мы заметили, что у вас горит свет. Мы его для вас убавили.',
      'Vimos que tenía la luz prendida. Se la bajamos.',
      'Vimos que sua luz estava acesa. Baixamos para o senhor.',
    ),
  ],
  [
    'bajofondo',
    L('Water rose. You did not. Good.', 'Вода поднялась. Ты нет. Хорошо.', 'Subió el agua. Vos no. Bien.', 'A água subiu. Você não. Bom.'),
  ],
  [
    'cruz-del-sur',
    L(
      '…no, thank you. Sorry, that was for the person before you.',
      '…нет, спасибо. Простите, это тому, кто был до вас.',
      '…no, gracias. Perdón, eso era para el anterior.',
      '…não, obrigado. Desculpe, isso era para quem veio antes.',
    ),
  ],
  [
    'salar',
    L(
      'It rained here. The last time, nobody had invented the word.',
      'Здесь был дождь. В прошлый раз для него ещё не было слова.',
      'Acá llovió. La última vez no existía la palabra.',
      'Choveu aqui. Da última vez, ainda não existia a palavra.',
    ),
  ],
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
    },
    block: {
      en: n === 1 ? 'block' : 'blocks',
      ru: slavic(n, 'блок', 'блока', 'блоков'),
      es: n === 1 ? 'bloque' : 'bloques',
      pt: n === 1 ? 'bloco' : 'blocos',
    },
    sheet: {
      en: n === 1 ? 'new sheet' : 'new sheets',
      ru: slavic(n, 'новый лист', 'новых листа', 'новых листов'),
      es: n === 1 ? 'hoja nueva' : 'hojas nuevas',
      pt: n === 1 ? 'folha nova' : 'folhas novas',
    },
  }[noun];
  return `${n} ${forms[lang] ?? forms.en}`;
}

export const TEXT = {
  act: L('Act {n}', 'Акт {n}', 'Acto {n}', 'Ato {n}'),
  heroNew: L(
    '“{name}” is waiting on the desk',
    '«{name}» ждёт на столе',
    '«{name}» espera en el escritorio',
    '“{name}” espera na mesa',
  ),
  heroNewDetail: L(
    'Nobody has opened this folder yet.',
    'Эту папку ещё никто не открывал.',
    'Nadie abrió esta carpeta todavía.',
    'Ninguém abriu esta pasta ainda.',
  ),
  heroStarted: L(
    '“{name}” is open by {words}',
    '«{name}» приоткрыт на {words}',
    '«{name}» está abierto por {words}',
    '“{name}” está aberto por {words}',
  ),
  heroStartedDetail: L(
    '{left} to go. The last one checks itself: it carries the checksum of the whole phrase.',
    'Осталось: {left}. Последнее проверит само себя: в нём контрольная сумма всей фразы.',
    'Faltan {left}. La última se comprueba sola: lleva la suma de control de toda la frase.',
    'Faltam {left}. A última confere a si mesma: traz o checksum da frase inteira.',
  ),
  heroFull: L(
    '“{name}”: all the words are in',
    '«{name}»: все слова на месте',
    '«{name}»: están todas las palabras',
    '“{name}”: todas as palavras estão aqui',
  ),
  heroFullDetail: L(
    'Submit the phrase and the checksum will judge it.',
    'Подай фразу, и контрольная сумма её рассудит.',
    'Presenta la frase y la suma de control la juzgará.',
    'Envie a frase e o checksum vai julgá-la.',
  ),
  heroActa: L(
    'The Acta is waiting',
    'Акт ждёт',
    'El Acta espera',
    'A Ata espera',
  ),
  heroActaDetail: L(
    'The wallets are closed. Now write down who ordered what.',
    'Кошельки закрыты. Теперь запиши, кто что заказал.',
    'Las billeteras están cerradas. Ahora anota quién encargó qué.',
    'As carteiras estão fechadas. Agora anote quem encomendou o quê.',
  ),
  heroDone: L(
    'The desk is clear',
    'На столе чисто',
    'El escritorio está despejado',
    'A mesa está limpa',
  ),
  heroDoneDetail: L(
    'A good place to stop. Or take a contract off the board.',
    'Хорошее место, чтобы остановиться. Или возьми контракт с доски.',
    'Buen momento para parar. O toma un contrato del tablero.',
    'Bom momento para parar. Ou pegue um contrato do quadro.',
  ),
  askTitle: L(
    '{name} is on the line',
    '{name} на линии',
    '{name} está en línea',
    '{name} está na linha',
  ),
  askWord: L(
    'A word off a sheet: “{word}”',
    'Слово с листа: «{word}»',
    'Una palabra de una hoja: «{word}»',
    'Uma palavra de uma folha: “{word}”',
  ),
  askShow: L(
    'Show a sheet: “{title}”',
    'Предъяви лист: «{title}»',
    'Muestra una hoja: «{title}»',
    'Mostre uma folha: “{title}”',
  ),
  sendTitle: L(
    'Lalo is free and getting wet',
    'Лало свободен и мокнет',
    'Lalo está libre y se moja',
    'Lalo está livre e se molhando',
  ),
  sendDetail: L(
    '{what} · back in {blocks}',
    '{what} · в пути {blocks}',
    '{what} · vuelve en {blocks}',
    '{what} · volta em {blocks}',
  ),
  outTitle: L(
    'Lalo is on the road',
    'Лало в пути',
    'Lalo está en camino',
    'Lalo está a caminho',
  ),
  outDetail: L(
    '{what} · {blocks} left',
    '{what} · осталось {blocks}',
    '{what} · faltan {blocks}',
    '{what} · faltam {blocks}',
  ),
  readTitle: L(
    '{sheets} in the folder',
    'В папке {sheets}',
    '{sheets} en la carpeta',
    '{sheets} na pasta',
  ),
  caseTitle: L(
    'Case “{name}”',
    'Дело «{name}»',
    'Caso «{name}»',
    'Caso “{name}”',
  ),
  contractTitle: L(
    'Contract “{name}”',
    'Контракт «{name}»',
    'Contrato «{name}»',
    'Contrato “{name}”',
  ),
  levene: L(
    'Do you have a minute? Bring a word off a sheet.',
    'У вас есть минута? Приносите слово с листа.',
    '¿Tiene un minuto? Traiga una palabra de una hoja.',
    'O senhor tem um minuto? Traga uma palavra de uma folha.',
  ),
};

export const fill = (text, fields = {}) =>
  Object.entries(fields).reduce(
    (out, [key, value]) => out.replaceAll(`{${key}}`, value),
    text,
  );

// The words and every spoken line of the ABC game. The game, voice/make.mjs and voice/SCRIPT.md all read this list.
// [letter, word, "a/an/the" form, several of them, what is said when it is touched]
export const WORDS = [
  ['A', 'Apple', 'an apple', 'apples', 'Yum, yum! A crunchy apple!'],
  ['B', 'Ball', 'a ball', 'balls', 'Boing, boing! A bouncy ball!'],
  ['C', 'Cat', 'a cat', 'cats', 'Meow! Hello, little cat!'],
  ['D', 'Dinosaur', 'a dinosaur', 'dinosaurs', 'Roar! A friendly dinosaur!'],
  ['E', 'Egg', 'an egg', 'eggs', 'Tap, tap! Who is in the egg?'],
  ['F', 'Fish', 'a fish', 'fish', 'Splish, splash! A little fish!'],
  ['G', 'Grapes', 'the grapes', 'grapes', 'Yum, yum! Sweet, sweet grapes!'],
  ['H', 'Hat', 'a hat', 'hats', 'Peekaboo! A big, big hat!'],
  ['I', 'Ice cream', 'an ice cream', 'ice creams', 'Brrr! Cold, yummy ice cream!'],
  ['J', 'Juice', 'the juice', 'juices', 'Slurp, slurp! Orange juice!'],
  ['K', 'Kite', 'a kite', 'kites', 'Whoosh! Fly high, kite!'],
  ['L', 'Lion', 'a lion', 'lions', 'Grrr! What a fluffy lion!'],
  ['M', 'Mango', 'a mango', 'mangoes', 'Mmm! A sweet, juicy mango!'],
  ['N', 'Nest', 'a nest', 'nests', 'Tweet, tweet! A cosy nest!'],
  ['O', 'Orange', 'an orange', 'oranges', 'Yum! A round, round orange!'],
  ['P', 'Parrot', 'a parrot', 'parrots', 'Squawk! Hello, parrot!'],
  ['Q', 'Queen', 'a queen', 'queens', 'Ta-da! The queen has a crown!'],
  ['R', 'Rainbow', 'a rainbow', 'rainbows', 'Wow! So many colours!'],
  ['S', 'Sun', 'the sun', 'suns', 'Good morning, warm yellow sun!'],
  ['T', 'Tree', 'a tree', 'trees', 'Swish, swish! A tall green tree!'],
  ['U', 'Umbrella', 'an umbrella', 'umbrellas', 'Pitter patter! Open the umbrella!'],
  ['V', 'Volcano', 'a volcano', 'volcanoes', 'Rumble, rumble! A big volcano!'],
  ['W', 'Watermelon', 'a watermelon', 'watermelons', 'Munch, munch! Juicy watermelon!'],
  ['X', 'Xylophone', 'a xylophone', 'xylophones', 'Ding, dang, dong! Play the xylophone!'],
  ['Y', 'Yo-yo', 'a yo-yo', 'yo-yos', 'Up and down! Up and down!'],
  ['Z', 'Zebra', 'a zebra', 'zebras', 'Stripes, stripes, stripes! A zebra!'],
].map(([letter, word, one, many, yay]) => ({ letter, id: letter.toLowerCase(), word, one, many, yay }));

const the = w => 'the ' + w.one.replace(/^(an?|the) /, '');
const PLAIN = {
  hello: 'Hello! I am Pip, the baby dinosaur! Do you want to play with me?',
  walk: 'Let\'s go for a walk, and find the letters!',
  find: 'Let\'s play find it! Look, and touch!',
  collect: 'Let\'s collect things together!',
  stickers: 'These are your stickers! Touch one!',
  family: 'Let\'s meet the family!',
  together: 'The whole family is here! Let\'s dance together!',
  one: 'One!', two: 'Two!', three: 'Three!',
  good1: 'Yay! You did it!', good2: 'Wow! Well done!', good3: 'Hooray! Clever you!', good4: 'Super! High five!',
  try: 'Good try! Let\'s look again.',
  party: 'Dance time! Shake your tail, like a dinosaur!',
  done: 'You know your A, B, C, from A to Z! Pip is so proud of you!',
};
// Plain English, spoken only on phones that have no Hindi voice.
export const ENGLISH = { ...PLAIN };
for (const w of WORDS) Object.assign(ENGLISH, {
  [w.id + '-learn']: `${w.letter}! ${w.letter} is for ${w.word}. Touch ${the(w)}!`,
  [w.id + '-yay']: `${w.yay} ${w.letter}, ${w.word}!`,
  [w.id + '-find']: `Where ${w.id === 'g' ? 'are' : 'is'} ${the(w)}? Touch ${the(w)}!`,
  [w.id + '-name']: `${w.id === 'g' ? 'These are' : 'This is'} ${w.one.replace(/^the (?!sun)/, '')}. ${w.letter}, ${w.word}!`,
  [w.id + '-collect']: `Collect three ${w.many}! Touch all the ${w.many}!`,
});

// Hindi: [word, the form before "को", what is said when it is touched]. The same word in both languages has same = true.
const HINDI = {
  a: ['सेब', 'सेब', 'Yum yum! कितना मीठा सेब!'],
  b: ['गेंद', 'गेंद', 'Boing boing! उछलती गेंद!'],
  c: ['बिल्ली', 'बिल्ली', 'Meow! प्यारी सी बिल्ली!'],
  d: ['डायनासोर', 'डायनासोर', 'Roar! हमारा दोस्त डायनासोर!', true],
  e: ['अंडा', 'अंडे', 'Tap tap! अंडे के अंदर कौन है?'],
  f: ['मछली', 'मछली', 'Splish splash! नन्ही सी मछली!'],
  g: ['अंगूर', 'अंगूर', 'Yum yum! मीठे मीठे अंगूर!'],
  h: ['टोपी', 'टोपी', 'Peekaboo! बड़ी सी टोपी!'],
  i: ['आइसक्रीम', 'आइसक्रीम', 'Brrr! ठंडी ठंडी आइसक्रीम!', true],
  j: ['जूस', 'जूस', 'Slurp slurp! संतरे का जूस!', true],
  k: ['पतंग', 'पतंग', 'Whoosh! ऊपर उड़ी पतंग!'],
  l: ['शेर', 'शेर', 'Grrr! बड़े बालों वाला शेर!'],
  m: ['आम', 'आम', 'Mmm! मीठा मीठा आम!'],
  n: ['घोंसला', 'घोंसले', 'Tweet tweet! चिड़िया का घोंसला!'],
  o: ['संतरा', 'संतरे', 'Yum! गोल गोल संतरा!'],
  p: ['तोता', 'तोते', 'मिट्ठू मिट्ठू! हरा हरा तोता!'],
  q: ['रानी', 'रानी', 'Ta-da! रानी का सुंदर ताज!'],
  r: ['इंद्रधनुष', 'इंद्रधनुष', 'Wow! कितने सारे रंग!'],
  s: ['सूरज', 'सूरज', 'Good morning! पीला पीला सूरज!'],
  t: ['पेड़', 'पेड़', 'Swish swish! ऊँचा हरा पेड़!'],
  u: ['छाता', 'छाते', 'टिप टिप बारिश! छाता खोलो!'],
  v: ['ज्वालामुखी', 'ज्वालामुखी', 'Rumble rumble! बड़ा सा ज्वालामुखी!'],
  w: ['तरबूज', 'तरबूज', 'Munch munch! लाल लाल तरबूज!'],
  x: ['ज़ाइलोफ़ोन', 'ज़ाइलोफ़ोन', 'Ding dang dong! संगीत बजाओ!', true],
  y: ['यो-यो', 'यो-यो', 'ऊपर नीचे! ऊपर नीचे!', true],
  z: ['ज़ेबरा', 'ज़ेबरा', 'धारी धारी! धारियों वाला ज़ेबरा!', true],
};
// The spoken lines: a mix of Hindi and English.
export const GENERAL = {
  hello: 'Hello! मैं हूँ Pip, छोटा सा dinosaur! चलो, साथ खेलें!',
  walk: 'चलो, घूमने चलें, और A B C सीखें!',
  find: 'चलो खेलें, Find it! देखो, और छुओ!',
  collect: 'चलो, सब चीज़ें इकट्ठी करें!',
  stickers: 'ये हैं आपके stickers! किसी एक को छुओ!',
  family: 'चलो, अपने परिवार से मिलें!',
  together: 'पूरा परिवार एक साथ! चलो, सब मिलकर नाचें!',
  one: 'One! एक!', two: 'Two! दो!', three: 'Three! तीन!',
  good1: 'Yay! शाबाश!', good2: 'Wow! बहुत बढ़िया!', good3: 'Hooray! कमाल कर दिया!', good4: 'Super! High five!',
  try: 'कोई बात नहीं! फिर से देखो।',
  party: 'Dance time! Dinosaur की तरह पूँछ हिलाओ!',
  done: 'वाह! A से Z तक, आपको सब आ गया! Pip बहुत खुश है!',
};
export const LINES = { ...GENERAL };
for (const w of WORDS) {
  const [hi, ko, yay, same] = HINDI[w.id], for_ = `${w.letter} for ${w.word}!`, are = w.id === 'g'; w.hindi = hi;
  Object.assign(LINES, {
    [w.id + '-learn']: `${w.letter}! ${for_} ${same ? '' : `${w.word} यानी ${hi}! `}${ko} को छुओ!`,
    [w.id + '-yay']: `${yay} ${for_}`,
    [w.id + '-find']: `${w.word} कहाँ ${are ? 'हैं' : 'है'}? ${ko} को छुओ!`,
    [w.id + '-name']: `${are ? 'ये हैं' : 'यह है'} ${w.word}${same ? '' : `, यानी ${hi}`}! ${for_}`,
    [w.id + '-collect']: `तीन ${w.many} ढूँढो! Touch three ${w.many}!`,
  });
}

// The family. [id, English, Hindi, what is said when touched, the same in English]
export const FAMILY = [
  ['papa', 'Papa', 'पापा', 'पापा आ गए! High five, पापा!', 'Papa is here! High five, Papa!'],
  ['mummy', 'Mummy', 'मम्मी', 'मम्मी की प्यारी सी झप्पी!', 'A big hug from Mummy!'],
  ['dada', 'Dada ji', 'दादा जी', 'दादा जी के साथ घूमने चलो!', 'Let\'s go for a walk with Dada ji!'],
  ['dadi', 'Dadi', 'दादी', 'दादी की कहानी, सबसे प्यारी!', 'Dadi tells the best stories!'],
  ['nana', 'Nana ji', 'नाना जी', 'नाना जी हँसे, हा हा हा!', 'Nana ji laughs, ha ha ha!'],
  ['nani', 'Nani', 'नानी', 'नानी ने दिया मीठा सा लड्डू!', 'Nani has a sweet laddu for you!'],
  ['bua', 'Bua', 'बुआ', 'बुआ के साथ नाचो, छम छम छम!', 'Dance with Bua!'],
  ['fufa', 'Fufa ji', 'फूफा जी', 'फूफा जी आए, balloon लाए!', 'Fufa ji has a balloon!'],
  ['mama', 'Mama', 'मामा', 'मामा के साथ खेलो, boing boing!', 'Play with Mama, boing boing!'],
  ['mami', 'Mami', 'मामी', 'मामी ने बनाया yummy हलवा!', 'Mami made yummy halwa!'],
  ['mausi', 'Mausi', 'मौसी', 'मौसी के साथ गाओ, la la la!', 'Sing with Mausi, la la la!'],
].map(([id, word, hindi, yay, en]) => {
  Object.assign(LINES, { [id + '-learn']: `ये हैं ${hindi}! ${hindi} को छुओ!`, [id + '-yay']: yay, [id + '-find']: `${hindi} कहाँ हैं? ${hindi} को छुओ!`, [id + '-name']: `ये हैं ${hindi}!` });
  Object.assign(ENGLISH, { [id + '-learn']: `This is ${word}! Touch ${word}!`, [id + '-yay']: en, [id + '-find']: `Where is ${word}? Touch ${word}!`, [id + '-name']: `This is ${word}!` });
  return { id, word, hindi, letter: '' };
});

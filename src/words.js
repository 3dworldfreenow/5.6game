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
export const GENERAL = {
  hello: 'Hello! I am Pip, the baby dinosaur! Do you want to play with me?',
  walk: 'Let\'s go for a walk, and find the letters!',
  find: 'Let\'s play find it! Look, and touch!',
  collect: 'Let\'s collect things together!',
  stickers: 'These are your stickers! Touch one!',
  one: 'One!', two: 'Two!', three: 'Three!',
  good1: 'Yay! You did it!', good2: 'Wow! Well done!', good3: 'Hooray! Clever you!', good4: 'Super! High five!',
  try: 'Good try! Let\'s look again.',
  party: 'Dance time! Shake your tail, like a dinosaur!',
  done: 'You know your A, B, C, from A to Z! Pip is so proud of you!',
};
export const LINES = { ...GENERAL };
for (const w of WORDS) Object.assign(LINES, {
  [w.id + '-learn']: `${w.letter}! ${w.letter} is for ${w.word}. Touch ${the(w)}!`,
  [w.id + '-yay']: `${w.yay} ${w.letter}, ${w.word}!`,
  [w.id + '-find']: `Where ${w.id === 'g' ? 'are' : 'is'} ${the(w)}? Touch ${the(w)}!`,
  [w.id + '-name']: `${w.id === 'g' ? 'These are' : 'This is'} ${w.one.replace(/^the (?!sun)/, '')}. ${w.letter}, ${w.word}!`,
  [w.id + '-collect']: `Collect three ${w.many}! Touch all the ${w.many}!`,
});

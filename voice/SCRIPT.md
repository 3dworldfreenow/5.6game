# ElevenLabs voice script for Pip's ABC

145 short lines, about 5,162 characters in total. Until a file is here, the game speaks that line with the phone's own voice.

**Voice:** warm, happy, young-sounding storyteller. Slow and clear, with a smile, for a 3 year old.
**Settings to start with:** model Multilingual v2, speed 0.85, stability 45%, similarity 80%, style 35%.

## By hand
1. In ElevenLabs, open Text to Speech and paste one line. Paste only the words, not the file name.
2. Download it as MP3 and give it the file name in the table, for example `a-learn.mp3`.
3. On GitHub, open the `voice` folder, choose Add file, then Upload files. The game finds new files by itself. You can add a few at a time.

## All at once
```bash
ELEVENLABS_API_KEY=your_key node voice/make.mjs VOICE_ID
```
Never save the key in this repository, because everyone can read it.

## General lines
| File name | Words |
|---|---|
| `hello.mp3` | Hello! I am Pip, the baby dinosaur! Do you want to play with me? |
| `walk.mp3` | Let's go for a walk, and find the letters! |
| `find.mp3` | Let's play find it! Look, and touch! |
| `collect.mp3` | Let's collect things together! |
| `stickers.mp3` | These are your stickers! Touch one! |
| `one.mp3` | One! |
| `two.mp3` | Two! |
| `three.mp3` | Three! |
| `good1.mp3` | Yay! You did it! |
| `good2.mp3` | Wow! Well done! |
| `good3.mp3` | Hooray! Clever you! |
| `good4.mp3` | Super! High five! |
| `try.mp3` | Good try! Let's look again. |
| `party.mp3` | Dance time! Shake your tail, like a dinosaur! |
| `done.mp3` | You know your A, B, C, from A to Z! Pip is so proud of you! |

## A: Apple
| File name | Words |
|---|---|
| `a-learn.mp3` | A! A is for Apple. Touch the apple! |
| `a-yay.mp3` | Yum, yum! A crunchy apple! A, Apple! |
| `a-find.mp3` | Where is the apple? Touch the apple! |
| `a-name.mp3` | This is an apple. A, Apple! |
| `a-collect.mp3` | Collect three apples! Touch all the apples! |

## B: Ball
| File name | Words |
|---|---|
| `b-learn.mp3` | B! B is for Ball. Touch the ball! |
| `b-yay.mp3` | Boing, boing! A bouncy ball! B, Ball! |
| `b-find.mp3` | Where is the ball? Touch the ball! |
| `b-name.mp3` | This is a ball. B, Ball! |
| `b-collect.mp3` | Collect three balls! Touch all the balls! |

## C: Cat
| File name | Words |
|---|---|
| `c-learn.mp3` | C! C is for Cat. Touch the cat! |
| `c-yay.mp3` | Meow! Hello, little cat! C, Cat! |
| `c-find.mp3` | Where is the cat? Touch the cat! |
| `c-name.mp3` | This is a cat. C, Cat! |
| `c-collect.mp3` | Collect three cats! Touch all the cats! |

## D: Dinosaur
| File name | Words |
|---|---|
| `d-learn.mp3` | D! D is for Dinosaur. Touch the dinosaur! |
| `d-yay.mp3` | Roar! A friendly dinosaur! D, Dinosaur! |
| `d-find.mp3` | Where is the dinosaur? Touch the dinosaur! |
| `d-name.mp3` | This is a dinosaur. D, Dinosaur! |
| `d-collect.mp3` | Collect three dinosaurs! Touch all the dinosaurs! |

## E: Egg
| File name | Words |
|---|---|
| `e-learn.mp3` | E! E is for Egg. Touch the egg! |
| `e-yay.mp3` | Tap, tap! Who is in the egg? E, Egg! |
| `e-find.mp3` | Where is the egg? Touch the egg! |
| `e-name.mp3` | This is an egg. E, Egg! |
| `e-collect.mp3` | Collect three eggs! Touch all the eggs! |

## F: Fish
| File name | Words |
|---|---|
| `f-learn.mp3` | F! F is for Fish. Touch the fish! |
| `f-yay.mp3` | Splish, splash! A little fish! F, Fish! |
| `f-find.mp3` | Where is the fish? Touch the fish! |
| `f-name.mp3` | This is a fish. F, Fish! |
| `f-collect.mp3` | Collect three fish! Touch all the fish! |

## G: Grapes
| File name | Words |
|---|---|
| `g-learn.mp3` | G! G is for Grapes. Touch the grapes! |
| `g-yay.mp3` | Yum, yum! Sweet, sweet grapes! G, Grapes! |
| `g-find.mp3` | Where is the grapes? Touch the grapes! |
| `g-name.mp3` | This is the grapes. G, Grapes! |
| `g-collect.mp3` | Collect three grapes! Touch all the grapes! |

## H: Hat
| File name | Words |
|---|---|
| `h-learn.mp3` | H! H is for Hat. Touch the hat! |
| `h-yay.mp3` | Peekaboo! A big, big hat! H, Hat! |
| `h-find.mp3` | Where is the hat? Touch the hat! |
| `h-name.mp3` | This is a hat. H, Hat! |
| `h-collect.mp3` | Collect three hats! Touch all the hats! |

## I: Ice cream
| File name | Words |
|---|---|
| `i-learn.mp3` | I! I is for Ice cream. Touch the ice cream! |
| `i-yay.mp3` | Brrr! Cold, yummy ice cream! I, Ice cream! |
| `i-find.mp3` | Where is the ice cream? Touch the ice cream! |
| `i-name.mp3` | This is an ice cream. I, Ice cream! |
| `i-collect.mp3` | Collect three ice creams! Touch all the ice creams! |

## J: Juice
| File name | Words |
|---|---|
| `j-learn.mp3` | J! J is for Juice. Touch the juice! |
| `j-yay.mp3` | Slurp, slurp! Orange juice! J, Juice! |
| `j-find.mp3` | Where is the juice? Touch the juice! |
| `j-name.mp3` | This is the juice. J, Juice! |
| `j-collect.mp3` | Collect three juices! Touch all the juices! |

## K: Kite
| File name | Words |
|---|---|
| `k-learn.mp3` | K! K is for Kite. Touch the kite! |
| `k-yay.mp3` | Whoosh! Fly high, kite! K, Kite! |
| `k-find.mp3` | Where is the kite? Touch the kite! |
| `k-name.mp3` | This is a kite. K, Kite! |
| `k-collect.mp3` | Collect three kites! Touch all the kites! |

## L: Lion
| File name | Words |
|---|---|
| `l-learn.mp3` | L! L is for Lion. Touch the lion! |
| `l-yay.mp3` | Grrr! What a fluffy lion! L, Lion! |
| `l-find.mp3` | Where is the lion? Touch the lion! |
| `l-name.mp3` | This is a lion. L, Lion! |
| `l-collect.mp3` | Collect three lions! Touch all the lions! |

## M: Mango
| File name | Words |
|---|---|
| `m-learn.mp3` | M! M is for Mango. Touch the mango! |
| `m-yay.mp3` | Mmm! A sweet, juicy mango! M, Mango! |
| `m-find.mp3` | Where is the mango? Touch the mango! |
| `m-name.mp3` | This is a mango. M, Mango! |
| `m-collect.mp3` | Collect three mangoes! Touch all the mangoes! |

## N: Nest
| File name | Words |
|---|---|
| `n-learn.mp3` | N! N is for Nest. Touch the nest! |
| `n-yay.mp3` | Tweet, tweet! A cosy nest! N, Nest! |
| `n-find.mp3` | Where is the nest? Touch the nest! |
| `n-name.mp3` | This is a nest. N, Nest! |
| `n-collect.mp3` | Collect three nests! Touch all the nests! |

## O: Orange
| File name | Words |
|---|---|
| `o-learn.mp3` | O! O is for Orange. Touch the orange! |
| `o-yay.mp3` | Yum! A round, round orange! O, Orange! |
| `o-find.mp3` | Where is the orange? Touch the orange! |
| `o-name.mp3` | This is an orange. O, Orange! |
| `o-collect.mp3` | Collect three oranges! Touch all the oranges! |

## P: Parrot
| File name | Words |
|---|---|
| `p-learn.mp3` | P! P is for Parrot. Touch the parrot! |
| `p-yay.mp3` | Squawk! Hello, parrot! P, Parrot! |
| `p-find.mp3` | Where is the parrot? Touch the parrot! |
| `p-name.mp3` | This is a parrot. P, Parrot! |
| `p-collect.mp3` | Collect three parrots! Touch all the parrots! |

## Q: Queen
| File name | Words |
|---|---|
| `q-learn.mp3` | Q! Q is for Queen. Touch the queen! |
| `q-yay.mp3` | Ta-da! The queen has a crown! Q, Queen! |
| `q-find.mp3` | Where is the queen? Touch the queen! |
| `q-name.mp3` | This is a queen. Q, Queen! |
| `q-collect.mp3` | Collect three queens! Touch all the queens! |

## R: Rainbow
| File name | Words |
|---|---|
| `r-learn.mp3` | R! R is for Rainbow. Touch the rainbow! |
| `r-yay.mp3` | Wow! So many colours! R, Rainbow! |
| `r-find.mp3` | Where is the rainbow? Touch the rainbow! |
| `r-name.mp3` | This is a rainbow. R, Rainbow! |
| `r-collect.mp3` | Collect three rainbows! Touch all the rainbows! |

## S: Sun
| File name | Words |
|---|---|
| `s-learn.mp3` | S! S is for Sun. Touch the sun! |
| `s-yay.mp3` | Good morning, warm yellow sun! S, Sun! |
| `s-find.mp3` | Where is the sun? Touch the sun! |
| `s-name.mp3` | This is the sun. S, Sun! |
| `s-collect.mp3` | Collect three suns! Touch all the suns! |

## T: Tree
| File name | Words |
|---|---|
| `t-learn.mp3` | T! T is for Tree. Touch the tree! |
| `t-yay.mp3` | Swish, swish! A tall green tree! T, Tree! |
| `t-find.mp3` | Where is the tree? Touch the tree! |
| `t-name.mp3` | This is a tree. T, Tree! |
| `t-collect.mp3` | Collect three trees! Touch all the trees! |

## U: Umbrella
| File name | Words |
|---|---|
| `u-learn.mp3` | U! U is for Umbrella. Touch the umbrella! |
| `u-yay.mp3` | Pitter patter! Open the umbrella! U, Umbrella! |
| `u-find.mp3` | Where is the umbrella? Touch the umbrella! |
| `u-name.mp3` | This is an umbrella. U, Umbrella! |
| `u-collect.mp3` | Collect three umbrellas! Touch all the umbrellas! |

## V: Volcano
| File name | Words |
|---|---|
| `v-learn.mp3` | V! V is for Volcano. Touch the volcano! |
| `v-yay.mp3` | Rumble, rumble! A big volcano! V, Volcano! |
| `v-find.mp3` | Where is the volcano? Touch the volcano! |
| `v-name.mp3` | This is a volcano. V, Volcano! |
| `v-collect.mp3` | Collect three volcanoes! Touch all the volcanoes! |

## W: Watermelon
| File name | Words |
|---|---|
| `w-learn.mp3` | W! W is for Watermelon. Touch the watermelon! |
| `w-yay.mp3` | Munch, munch! Juicy watermelon! W, Watermelon! |
| `w-find.mp3` | Where is the watermelon? Touch the watermelon! |
| `w-name.mp3` | This is a watermelon. W, Watermelon! |
| `w-collect.mp3` | Collect three watermelons! Touch all the watermelons! |

## X: Xylophone
| File name | Words |
|---|---|
| `x-learn.mp3` | X! X is for Xylophone. Touch the xylophone! |
| `x-yay.mp3` | Ding, dang, dong! Play the xylophone! X, Xylophone! |
| `x-find.mp3` | Where is the xylophone? Touch the xylophone! |
| `x-name.mp3` | This is a xylophone. X, Xylophone! |
| `x-collect.mp3` | Collect three xylophones! Touch all the xylophones! |

## Y: Yo-yo
| File name | Words |
|---|---|
| `y-learn.mp3` | Y! Y is for Yo-yo. Touch the yo-yo! |
| `y-yay.mp3` | Up and down! Up and down! Y, Yo-yo! |
| `y-find.mp3` | Where is the yo-yo? Touch the yo-yo! |
| `y-name.mp3` | This is a yo-yo. Y, Yo-yo! |
| `y-collect.mp3` | Collect three yo-yos! Touch all the yo-yos! |

## Z: Zebra
| File name | Words |
|---|---|
| `z-learn.mp3` | Z! Z is for Zebra. Touch the zebra! |
| `z-yay.mp3` | Stripes, stripes, stripes! A zebra! Z, Zebra! |
| `z-find.mp3` | Where is the zebra? Touch the zebra! |
| `z-name.mp3` | This is a zebra. Z, Zebra! |
| `z-collect.mp3` | Collect three zebras! Touch all the zebras! |

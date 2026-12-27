# ElevenLabs voice script for Pip's ABC

191 short lines, about 6,265 characters in total. Until a file is here, the game speaks that line with the phone's own voice.

**Voice:** warm, happy, young-sounding storyteller. Slow and clear, with a smile, for a 3 year old. The lines mix Hindi and English, so choose a voice that speaks Hindi well (an Indian voice is best).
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
| `hello.mp3` | Hello! मैं हूँ Pip, छोटा सा dinosaur! चलो, साथ खेलें! |
| `walk.mp3` | चलो, घूमने चलें, और A B C सीखें! |
| `find.mp3` | चलो खेलें, Find it! देखो, और छुओ! |
| `collect.mp3` | चलो, सब चीज़ें इकट्ठी करें! |
| `stickers.mp3` | ये हैं आपके stickers! किसी एक को छुओ! |
| `family.mp3` | चलो, अपने परिवार से मिलें! |
| `together.mp3` | पूरा परिवार एक साथ! चलो, सब मिलकर नाचें! |
| `one.mp3` | One! एक! |
| `two.mp3` | Two! दो! |
| `three.mp3` | Three! तीन! |
| `good1.mp3` | Yay! शाबाश! |
| `good2.mp3` | Wow! बहुत बढ़िया! |
| `good3.mp3` | Hooray! कमाल कर दिया! |
| `good4.mp3` | Super! High five! |
| `try.mp3` | कोई बात नहीं! फिर से देखो। |
| `party.mp3` | Dance time! Dinosaur की तरह पूँछ हिलाओ! |
| `done.mp3` | वाह! A से Z तक, आपको सब आ गया! Pip बहुत खुश है! |

## A: Apple
| File name | Words |
|---|---|
| `a-learn.mp3` | A! A for Apple! Apple यानी सेब! सेब को छुओ! |
| `a-yay.mp3` | Yum yum! कितना मीठा सेब! A for Apple! |
| `a-find.mp3` | Apple कहाँ है? सेब को छुओ! |
| `a-name.mp3` | यह है Apple, यानी सेब! A for Apple! |
| `a-collect.mp3` | तीन apples ढूँढो! Touch three apples! |

## B: Ball
| File name | Words |
|---|---|
| `b-learn.mp3` | B! B for Ball! Ball यानी गेंद! गेंद को छुओ! |
| `b-yay.mp3` | Boing boing! उछलती गेंद! B for Ball! |
| `b-find.mp3` | Ball कहाँ है? गेंद को छुओ! |
| `b-name.mp3` | यह है Ball, यानी गेंद! B for Ball! |
| `b-collect.mp3` | तीन balls ढूँढो! Touch three balls! |

## C: Cat
| File name | Words |
|---|---|
| `c-learn.mp3` | C! C for Cat! Cat यानी बिल्ली! बिल्ली को छुओ! |
| `c-yay.mp3` | Meow! प्यारी सी बिल्ली! C for Cat! |
| `c-find.mp3` | Cat कहाँ है? बिल्ली को छुओ! |
| `c-name.mp3` | यह है Cat, यानी बिल्ली! C for Cat! |
| `c-collect.mp3` | तीन cats ढूँढो! Touch three cats! |

## D: Dinosaur
| File name | Words |
|---|---|
| `d-learn.mp3` | D! D for Dinosaur! डायनासोर को छुओ! |
| `d-yay.mp3` | Roar! हमारा दोस्त डायनासोर! D for Dinosaur! |
| `d-find.mp3` | Dinosaur कहाँ है? डायनासोर को छुओ! |
| `d-name.mp3` | यह है Dinosaur! D for Dinosaur! |
| `d-collect.mp3` | तीन dinosaurs ढूँढो! Touch three dinosaurs! |

## E: Egg
| File name | Words |
|---|---|
| `e-learn.mp3` | E! E for Egg! Egg यानी अंडा! अंडे को छुओ! |
| `e-yay.mp3` | Tap tap! अंडे के अंदर कौन है? E for Egg! |
| `e-find.mp3` | Egg कहाँ है? अंडे को छुओ! |
| `e-name.mp3` | यह है Egg, यानी अंडा! E for Egg! |
| `e-collect.mp3` | तीन eggs ढूँढो! Touch three eggs! |

## F: Fish
| File name | Words |
|---|---|
| `f-learn.mp3` | F! F for Fish! Fish यानी मछली! मछली को छुओ! |
| `f-yay.mp3` | Splish splash! नन्ही सी मछली! F for Fish! |
| `f-find.mp3` | Fish कहाँ है? मछली को छुओ! |
| `f-name.mp3` | यह है Fish, यानी मछली! F for Fish! |
| `f-collect.mp3` | तीन fish ढूँढो! Touch three fish! |

## G: Grapes
| File name | Words |
|---|---|
| `g-learn.mp3` | G! G for Grapes! Grapes यानी अंगूर! अंगूर को छुओ! |
| `g-yay.mp3` | Yum yum! मीठे मीठे अंगूर! G for Grapes! |
| `g-find.mp3` | Grapes कहाँ हैं? अंगूर को छुओ! |
| `g-name.mp3` | ये हैं Grapes, यानी अंगूर! G for Grapes! |
| `g-collect.mp3` | तीन grapes ढूँढो! Touch three grapes! |

## H: Hat
| File name | Words |
|---|---|
| `h-learn.mp3` | H! H for Hat! Hat यानी टोपी! टोपी को छुओ! |
| `h-yay.mp3` | Peekaboo! बड़ी सी टोपी! H for Hat! |
| `h-find.mp3` | Hat कहाँ है? टोपी को छुओ! |
| `h-name.mp3` | यह है Hat, यानी टोपी! H for Hat! |
| `h-collect.mp3` | तीन hats ढूँढो! Touch three hats! |

## I: Ice cream
| File name | Words |
|---|---|
| `i-learn.mp3` | I! I for Ice cream! आइसक्रीम को छुओ! |
| `i-yay.mp3` | Brrr! ठंडी ठंडी आइसक्रीम! I for Ice cream! |
| `i-find.mp3` | Ice cream कहाँ है? आइसक्रीम को छुओ! |
| `i-name.mp3` | यह है Ice cream! I for Ice cream! |
| `i-collect.mp3` | तीन ice creams ढूँढो! Touch three ice creams! |

## J: Juice
| File name | Words |
|---|---|
| `j-learn.mp3` | J! J for Juice! जूस को छुओ! |
| `j-yay.mp3` | Slurp slurp! संतरे का जूस! J for Juice! |
| `j-find.mp3` | Juice कहाँ है? जूस को छुओ! |
| `j-name.mp3` | यह है Juice! J for Juice! |
| `j-collect.mp3` | तीन juices ढूँढो! Touch three juices! |

## K: Kite
| File name | Words |
|---|---|
| `k-learn.mp3` | K! K for Kite! Kite यानी पतंग! पतंग को छुओ! |
| `k-yay.mp3` | Whoosh! ऊपर उड़ी पतंग! K for Kite! |
| `k-find.mp3` | Kite कहाँ है? पतंग को छुओ! |
| `k-name.mp3` | यह है Kite, यानी पतंग! K for Kite! |
| `k-collect.mp3` | तीन kites ढूँढो! Touch three kites! |

## L: Lion
| File name | Words |
|---|---|
| `l-learn.mp3` | L! L for Lion! Lion यानी शेर! शेर को छुओ! |
| `l-yay.mp3` | Grrr! बड़े बालों वाला शेर! L for Lion! |
| `l-find.mp3` | Lion कहाँ है? शेर को छुओ! |
| `l-name.mp3` | यह है Lion, यानी शेर! L for Lion! |
| `l-collect.mp3` | तीन lions ढूँढो! Touch three lions! |

## M: Mango
| File name | Words |
|---|---|
| `m-learn.mp3` | M! M for Mango! Mango यानी आम! आम को छुओ! |
| `m-yay.mp3` | Mmm! मीठा मीठा आम! M for Mango! |
| `m-find.mp3` | Mango कहाँ है? आम को छुओ! |
| `m-name.mp3` | यह है Mango, यानी आम! M for Mango! |
| `m-collect.mp3` | तीन mangoes ढूँढो! Touch three mangoes! |

## N: Nest
| File name | Words |
|---|---|
| `n-learn.mp3` | N! N for Nest! Nest यानी घोंसला! घोंसले को छुओ! |
| `n-yay.mp3` | Tweet tweet! चिड़िया का घोंसला! N for Nest! |
| `n-find.mp3` | Nest कहाँ है? घोंसले को छुओ! |
| `n-name.mp3` | यह है Nest, यानी घोंसला! N for Nest! |
| `n-collect.mp3` | तीन nests ढूँढो! Touch three nests! |

## O: Orange
| File name | Words |
|---|---|
| `o-learn.mp3` | O! O for Orange! Orange यानी संतरा! संतरे को छुओ! |
| `o-yay.mp3` | Yum! गोल गोल संतरा! O for Orange! |
| `o-find.mp3` | Orange कहाँ है? संतरे को छुओ! |
| `o-name.mp3` | यह है Orange, यानी संतरा! O for Orange! |
| `o-collect.mp3` | तीन oranges ढूँढो! Touch three oranges! |

## P: Parrot
| File name | Words |
|---|---|
| `p-learn.mp3` | P! P for Parrot! Parrot यानी तोता! तोते को छुओ! |
| `p-yay.mp3` | मिट्ठू मिट्ठू! हरा हरा तोता! P for Parrot! |
| `p-find.mp3` | Parrot कहाँ है? तोते को छुओ! |
| `p-name.mp3` | यह है Parrot, यानी तोता! P for Parrot! |
| `p-collect.mp3` | तीन parrots ढूँढो! Touch three parrots! |

## Q: Queen
| File name | Words |
|---|---|
| `q-learn.mp3` | Q! Q for Queen! Queen यानी रानी! रानी को छुओ! |
| `q-yay.mp3` | Ta-da! रानी का सुंदर ताज! Q for Queen! |
| `q-find.mp3` | Queen कहाँ है? रानी को छुओ! |
| `q-name.mp3` | यह है Queen, यानी रानी! Q for Queen! |
| `q-collect.mp3` | तीन queens ढूँढो! Touch three queens! |

## R: Rainbow
| File name | Words |
|---|---|
| `r-learn.mp3` | R! R for Rainbow! Rainbow यानी इंद्रधनुष! इंद्रधनुष को छुओ! |
| `r-yay.mp3` | Wow! कितने सारे रंग! R for Rainbow! |
| `r-find.mp3` | Rainbow कहाँ है? इंद्रधनुष को छुओ! |
| `r-name.mp3` | यह है Rainbow, यानी इंद्रधनुष! R for Rainbow! |
| `r-collect.mp3` | तीन rainbows ढूँढो! Touch three rainbows! |

## S: Sun
| File name | Words |
|---|---|
| `s-learn.mp3` | S! S for Sun! Sun यानी सूरज! सूरज को छुओ! |
| `s-yay.mp3` | Good morning! पीला पीला सूरज! S for Sun! |
| `s-find.mp3` | Sun कहाँ है? सूरज को छुओ! |
| `s-name.mp3` | यह है Sun, यानी सूरज! S for Sun! |
| `s-collect.mp3` | तीन suns ढूँढो! Touch three suns! |

## T: Tree
| File name | Words |
|---|---|
| `t-learn.mp3` | T! T for Tree! Tree यानी पेड़! पेड़ को छुओ! |
| `t-yay.mp3` | Swish swish! ऊँचा हरा पेड़! T for Tree! |
| `t-find.mp3` | Tree कहाँ है? पेड़ को छुओ! |
| `t-name.mp3` | यह है Tree, यानी पेड़! T for Tree! |
| `t-collect.mp3` | तीन trees ढूँढो! Touch three trees! |

## U: Umbrella
| File name | Words |
|---|---|
| `u-learn.mp3` | U! U for Umbrella! Umbrella यानी छाता! छाते को छुओ! |
| `u-yay.mp3` | टिप टिप बारिश! छाता खोलो! U for Umbrella! |
| `u-find.mp3` | Umbrella कहाँ है? छाते को छुओ! |
| `u-name.mp3` | यह है Umbrella, यानी छाता! U for Umbrella! |
| `u-collect.mp3` | तीन umbrellas ढूँढो! Touch three umbrellas! |

## V: Volcano
| File name | Words |
|---|---|
| `v-learn.mp3` | V! V for Volcano! Volcano यानी ज्वालामुखी! ज्वालामुखी को छुओ! |
| `v-yay.mp3` | Rumble rumble! बड़ा सा ज्वालामुखी! V for Volcano! |
| `v-find.mp3` | Volcano कहाँ है? ज्वालामुखी को छुओ! |
| `v-name.mp3` | यह है Volcano, यानी ज्वालामुखी! V for Volcano! |
| `v-collect.mp3` | तीन volcanoes ढूँढो! Touch three volcanoes! |

## W: Watermelon
| File name | Words |
|---|---|
| `w-learn.mp3` | W! W for Watermelon! Watermelon यानी तरबूज! तरबूज को छुओ! |
| `w-yay.mp3` | Munch munch! लाल लाल तरबूज! W for Watermelon! |
| `w-find.mp3` | Watermelon कहाँ है? तरबूज को छुओ! |
| `w-name.mp3` | यह है Watermelon, यानी तरबूज! W for Watermelon! |
| `w-collect.mp3` | तीन watermelons ढूँढो! Touch three watermelons! |

## X: Xylophone
| File name | Words |
|---|---|
| `x-learn.mp3` | X! X for Xylophone! ज़ाइलोफ़ोन को छुओ! |
| `x-yay.mp3` | Ding dang dong! संगीत बजाओ! X for Xylophone! |
| `x-find.mp3` | Xylophone कहाँ है? ज़ाइलोफ़ोन को छुओ! |
| `x-name.mp3` | यह है Xylophone! X for Xylophone! |
| `x-collect.mp3` | तीन xylophones ढूँढो! Touch three xylophones! |

## Y: Yo-yo
| File name | Words |
|---|---|
| `y-learn.mp3` | Y! Y for Yo-yo! यो-यो को छुओ! |
| `y-yay.mp3` | ऊपर नीचे! ऊपर नीचे! Y for Yo-yo! |
| `y-find.mp3` | Yo-yo कहाँ है? यो-यो को छुओ! |
| `y-name.mp3` | यह है Yo-yo! Y for Yo-yo! |
| `y-collect.mp3` | तीन yo-yos ढूँढो! Touch three yo-yos! |

## Z: Zebra
| File name | Words |
|---|---|
| `z-learn.mp3` | Z! Z for Zebra! ज़ेबरा को छुओ! |
| `z-yay.mp3` | धारी धारी! धारियों वाला ज़ेबरा! Z for Zebra! |
| `z-find.mp3` | Zebra कहाँ है? ज़ेबरा को छुओ! |
| `z-name.mp3` | यह है Zebra! Z for Zebra! |
| `z-collect.mp3` | तीन zebras ढूँढो! Touch three zebras! |

## Papa
| File name | Words |
|---|---|
| `papa-learn.mp3` | ये हैं पापा! पापा को छुओ! |
| `papa-yay.mp3` | पापा आ गए! High five, पापा! |
| `papa-find.mp3` | पापा कहाँ हैं? पापा को छुओ! |
| `papa-name.mp3` | ये हैं पापा! |

## Mummy
| File name | Words |
|---|---|
| `mummy-learn.mp3` | ये हैं मम्मी! मम्मी को छुओ! |
| `mummy-yay.mp3` | मम्मी की प्यारी सी झप्पी! |
| `mummy-find.mp3` | मम्मी कहाँ हैं? मम्मी को छुओ! |
| `mummy-name.mp3` | ये हैं मम्मी! |

## Dada ji
| File name | Words |
|---|---|
| `dada-learn.mp3` | ये हैं दादा जी! दादा जी को छुओ! |
| `dada-yay.mp3` | दादा जी के साथ घूमने चलो! |
| `dada-find.mp3` | दादा जी कहाँ हैं? दादा जी को छुओ! |
| `dada-name.mp3` | ये हैं दादा जी! |

## Dadi
| File name | Words |
|---|---|
| `dadi-learn.mp3` | ये हैं दादी! दादी को छुओ! |
| `dadi-yay.mp3` | दादी की कहानी, सबसे प्यारी! |
| `dadi-find.mp3` | दादी कहाँ हैं? दादी को छुओ! |
| `dadi-name.mp3` | ये हैं दादी! |

## Nana ji
| File name | Words |
|---|---|
| `nana-learn.mp3` | ये हैं नाना जी! नाना जी को छुओ! |
| `nana-yay.mp3` | नाना जी हँसे, हा हा हा! |
| `nana-find.mp3` | नाना जी कहाँ हैं? नाना जी को छुओ! |
| `nana-name.mp3` | ये हैं नाना जी! |

## Nani
| File name | Words |
|---|---|
| `nani-learn.mp3` | ये हैं नानी! नानी को छुओ! |
| `nani-yay.mp3` | नानी ने दिया मीठा सा लड्डू! |
| `nani-find.mp3` | नानी कहाँ हैं? नानी को छुओ! |
| `nani-name.mp3` | ये हैं नानी! |

## Bua
| File name | Words |
|---|---|
| `bua-learn.mp3` | ये हैं बुआ! बुआ को छुओ! |
| `bua-yay.mp3` | बुआ के साथ नाचो, छम छम छम! |
| `bua-find.mp3` | बुआ कहाँ हैं? बुआ को छुओ! |
| `bua-name.mp3` | ये हैं बुआ! |

## Fufa ji
| File name | Words |
|---|---|
| `fufa-learn.mp3` | ये हैं फूफा जी! फूफा जी को छुओ! |
| `fufa-yay.mp3` | फूफा जी आए, balloon लाए! |
| `fufa-find.mp3` | फूफा जी कहाँ हैं? फूफा जी को छुओ! |
| `fufa-name.mp3` | ये हैं फूफा जी! |

## Mama
| File name | Words |
|---|---|
| `mama-learn.mp3` | ये हैं मामा! मामा को छुओ! |
| `mama-yay.mp3` | मामा के साथ खेलो, boing boing! |
| `mama-find.mp3` | मामा कहाँ हैं? मामा को छुओ! |
| `mama-name.mp3` | ये हैं मामा! |

## Mami
| File name | Words |
|---|---|
| `mami-learn.mp3` | ये हैं मामी! मामी को छुओ! |
| `mami-yay.mp3` | मामी ने बनाया yummy हलवा! |
| `mami-find.mp3` | मामी कहाँ हैं? मामी को छुओ! |
| `mami-name.mp3` | ये हैं मामी! |

## Mausi
| File name | Words |
|---|---|
| `mausi-learn.mp3` | ये हैं मौसी! मौसी को छुओ! |
| `mausi-yay.mp3` | मौसी के साथ गाओ, la la la! |
| `mausi-find.mp3` | मौसी कहाँ हैं? मौसी को छुओ! |
| `mausi-name.mp3` | ये हैं मौसी! |

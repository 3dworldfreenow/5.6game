#!/usr/bin/env python3
"""Writes src/atoms.js, the science data of the Atom Lab.   pip install rdkit mendeleev && python3 tools/atoms.py
Element data: mendeleev. Shapes of molecules: measured bond lengths and angles for small ones, RDKit (MMFF94) for the rest.
Crystals: published unit cells. Every formula, bond and distance is checked here, and the script stops at the first mistake."""
import json, math, os, re, warnings
import numpy as np
from collections import Counter
warnings.filterwarnings('ignore')
from mendeleev import element
from rdkit import Chem, RDLogger
from rdkit.Chem import AllChem
RDLogger.DisableLog('rdApp.*')

# ---------- Elements ----------
FACTS = """The lightest atom. Most of the Sun and stars is hydrogen.
A light gas that makes balloons float. It never burns.
A very light metal, used in phone and car batteries.
A strong, light metal, used in space telescope mirrors.
Makes glass strong enough to go in an oven.
The atom of life. It also makes diamond and pencil lead.
Most of the air around you is nitrogen.
The gas we need when we breathe. Fire needs it too.
The most reactive element. Safe forms of it are used in toothpaste.
Glows bright orange-red in shop signs.
A soft metal that fizzes in water. Half of table salt.
A light metal. Every green leaf has it in its chlorophyll.
A light metal for foil, cans and aeroplanes.
Computer chips are made of it. Sand contains it too.
In your bones and DNA, and on the side of a matchbox.
A yellow solid found near volcanoes.
A green poison gas. Tiny amounts keep swimming pools clean.
A quiet gas that almost never reacts. It fills light bulbs.
A metal your nerves and heart need. Bananas have some.
Makes your bones and teeth hard. Milk has a lot.
A light metal, used in strong bicycle frames.
As strong as steel but lighter. Used in rockets and bone implants.
Added to steel to make tough tools and springs.
The shiny coat on taps and car parts.
Makes steel hard. Plants need it to make oxygen.
The metal of bridges and trains. It also makes blood red.
Makes a deep blue colour in glass and paint. Strong magnets use it.
A shiny metal used in coins and batteries.
A red-brown metal that carries electricity in wires.
Stops iron from rusting. Your body needs a little.
A metal that melts in a warm hand.
A shiny semiconductor, used in fibre-optic cables and night vision.
A famous poison. It is also used in some computer chips.
Your body needs a tiny bit. Brazil nuts have a lot.
One of only two elements that are liquid in a normal room.
A rare gas used in bright camera flashes.
A soft metal that catches fire in air. Used in atomic clocks.
Makes the red colour in fireworks.
Used in LED lights and strong lasers.
Resists heat and rust. Used in nuclear reactors.
Used in superconducting magnets inside MRI scanners.
Keeps steel strong even when it is very hot.
The first element made by people. Doctors use it in body scans.
A hard metal used in electronics.
A very shiny metal that cleans car exhaust.
It can soak up hydrogen gas like a sponge.
The best metal for carrying electricity. Used in jewellery.
Used in rechargeable batteries. It is poisonous.
A soft metal used in every touch screen.
Coats steel food cans. Mixed with copper it makes bronze.
Used to make plastics and cloth harder to burn.
A rare element used in solar panels.
Your thyroid gland needs it, so it is added to salt.
A heavy gas used in bright lamps and to push spacecraft.
Its atoms count time in atomic clocks. It catches fire in air.
Makes the green colour in fireworks.
Used in camera lenses.
Makes the sparks in lighter flints.
Used in strong magnets and yellow-green glass.
Makes some of the strongest magnets in the world.
Radioactive. Almost none of it exists in nature.
Used in magnets that still work when hot.
Glows red. It is used to check Euro banknotes.
Helps doctors see clearer MRI pictures.
Makes the green light in some screens and lamps.
Added to magnets in electric cars.
Has the strongest magnetism of any element.
Makes pink glass, and boosts light in internet cables.
A rare metal used in small X-ray machines.
Used in lasers and very exact clocks.
A hard, heavy rare metal, used in cancer scans.
Used in nuclear submarines and tiny computer chips.
Hides inside almost every phone, in tiny capacitors.
Melts at a higher temperature than any other metal.
Used in jet engines because it stays strong in great heat.
The densest natural element. A small cube is very heavy.
Found in the clay layer from when the dinosaurs died out.
A precious metal that cleans car exhaust and never rusts.
Never rusts. All the gold on Earth came from space.
The only metal that is liquid in a normal room. Poisonous.
A soft and very poisonous metal.
A heavy, soft metal, used in car batteries. Poisonous.
Forms rainbow-coloured stair-shaped crystals.
Very radioactive. Marie and Pierre Curie discovered it.
The rarest natural element on Earth's surface.
A radioactive gas that can come out of the ground.
So unstable that half of it is gone in 22 minutes.
Glows in the dark. Marie and Pierre Curie discovered it.
Very radioactive. It glows blue in the dark.
Radioactive, named after Thor, the god of thunder.
Very rare and radioactive. It turns into actinium.
Fuel for nuclear power stations.
The first element after uranium. Named after planet Neptune.
Powered spacecraft that flew to Jupiter, Saturn and Pluto.
A tiny amount is inside many smoke detectors.
Named after Marie and Pierre Curie. It glows purple.
Named after Berkeley, a city in California.
Used to start nuclear reactors.
Named after Albert Einstein.
Named after Enrico Fermi, who built the first nuclear reactor.
Named after Mendeleev, who made the periodic table.
Named after Alfred Nobel, who started the Nobel Prize.
Named after Ernest Lawrence, who built atom smashers.
Named after Ernest Rutherford, who found the nucleus.
Named after Dubna, a science town in Russia.
Named after Glenn Seaborg, who helped find ten elements.
Named after Niels Bohr, who drew electrons in shells.
Named after Hesse, a state in Germany.
Named after Lise Meitner, who helped explain nuclear fission.
Named after Darmstadt, the German city where it was made.
Named after Wilhelm Röntgen, who discovered X-rays.
Named after the astronomer Copernicus.
Named after Japan. Only a few atoms were ever made.
Named after Flerov, a Russian laboratory.
Named after Moscow. It is gone in less than a second.
Named after Livermore, a town in California.
Named after Tennessee in the USA.
The heaviest atom ever made. It is gone in about a millisecond.""".split('\n')
HINDI = dict(H='हाइड्रोजन', He='हीलियम', C='कार्बन', N='नाइट्रोजन', O='ऑक्सीजन', Na='सोडियम', Mg='मैग्नीशियम', Al='एल्युमिनियम', Si='सिलिकॉन', P='फॉस्फोरस', S='गंधक', Cl='क्लोरीन', K='पोटैशियम', Ca='कैल्शियम', Fe='लोहा', Cu='ताँबा', Zn='जस्ता', Ag='चाँदी', Sn='टिन', I='आयोडीन', Pt='प्लैटिनम', Au='सोना', Hg='पारा', Pb='सीसा', U='यूरेनियम')
# Mass numbers used for radioactive elements (IUPAC); for the others the commonest natural isotope is used.
MASS = {43: 97, 61: 145, 84: 209, 85: 210, 86: 222, 87: 223, 88: 226, 89: 227, 93: 237, 94: 244, 95: 243, 96: 247, 97: 247, 98: 251, 99: 252, 100: 257, 101: 258, 102: 259, 103: 262, 104: 267, 105: 268, 106: 269, 107: 270, 108: 269, 109: 278, 110: 281, 111: 282, 112: 285, 113: 286, 114: 289, 115: 290, 116: 293, 117: 294, 118: 294}
RADIO = set(MASS) | {83, 90, 91, 92}
GAS, LIQUID = {1, 2, 7, 8, 9, 10, 17, 18, 36, 54, 86}, {35, 80}
KIND = {'Nonmetals': 'n', 'Noble gases': 'g', 'Halogens': 'h', 'Alkali metals': 'a', 'Alkaline earth metals': 'e', 'Transition metals': 't', 'Poor metals': 'p', 'Metalloids': 'm', 'Lanthanides': 'l', 'Actinides': 'c'}
HCP = dict(Be=1.568, Mg=1.624, Sc=1.594, Ti=1.587, Co=1.622, Zn=1.856, Y=1.572, Zr=1.593, Tc=1.605, Ru=1.584, Cd=1.886, Gd=1.591, Tb=1.581, Dy=1.573, Ho=1.570, Er=1.570, Tm=1.570, Lu=1.583, Hf=1.581, Re=1.615, Os=1.579, Tl=1.598)
assert len(FACTS) == 118
E, METAL, PT = [], [], Chem.GetPeriodicTable()
for z in range(1, 119):
    e = element(z); conf = e.ec.conf; assert sum(conf.values()) == z and PT.GetElementSymbol(z) == e.symbol
    # Table place: period and group; the two long series stand below.
    col, row = (e.group_id, e.period) if e.group_id and not 57 <= z <= 71 and not 89 <= z <= 103 else (z - 54, 8.5) if z < 80 else (z - 86, 9.5)
    if z in (71, 103): assert col == 17
    A = MASS.get(z) or PT.GetMostCommonIsotope(z)
    lat = e.lattice_structure; a = e.lattice_constant
    if a and z not in GAS | LIQUID and z not in RADIO - {43, 90, 83} and lat in ('BCC', 'FCC', 'HEX') and (lat != 'HEX' or e.symbol in HCP): METAL.append((e.symbol, e.name, lat, a, round(a * HCP.get(e.symbol, 0), 3)))
    state = 'Not known' if z >= 100 or z in (85, 87) else 'Gas' if z in GAS else 'Liquid' if z in LIQUID else 'Solid'
    if state in ('Gas', 'Liquid') and e.boiling_point: assert (e.boiling_point < 298) == (state == 'Gas'), e.name
    if state == 'Solid' and e.melting_point: assert e.melting_point > 298, e.name
    E.append([e.symbol, 'Aluminium' if z == 13 else 'Caesium' if z == 55 else e.name, KIND[e.series], col, row, f'[{A}]' if z in MASS else float(f'{e.atomic_weight:.5g}'), A, ' '.join(f'{n}{l}{k}' for (n, l), k in [(q, conf[q]) for q in conf]),
              e.jmol_color or '#d8d8e8', round(e.covalent_radius_pyykko / 100, 2), round((e.vdw_radius or 240) / 100, 2), state, int(z in RADIO), FACTS[z - 1], HINDI.get(e.symbol, ''), sorted(i.mass_number for i in e.isotopes if i.abundance)])
    assert z in MASS or A in E[-1][-1], e.name
assert len({(e[3], e[4]) for e in E}) == 118
SYM = {e[0]: e for e in E}

# ---------- Molecules ----------
def count(f):
    c = Counter()
    for s, n in re.findall(r'([A-Z][a-z]?)(\d*)', f): assert s in SYM, f; c[s] += int(n or 1)
    return dict(c)
S = lambda d: math.sin(math.radians(d)); C = lambda d: math.cos(math.radians(d))
bent = lambda m, x, r, d, o=1: ([[m, 0, 0, 0], [x, r * S(d / 2), -r * C(d / 2), 0], [x, -r * S(d / 2), -r * C(d / 2), 0]], [[0, 1, o], [0, 2, o]])
line = lambda atoms, bonds: ([[s, x, 0, 0] for s, x in atoms], bonds)
pair = lambda a, b, r, o: line([(a, 0), (b, r)], [[0, 1, o]])
def star(m, x, dirs, o=1): return [[m, 0, 0, 0]] + [[x, *d] for d in dirs], [[0, i + 1, o] for i in range(len(dirs))]
def pyramid(m, x, r, d):  # three arms with angle d between them
    s = 2 * S(d / 2) / math.sqrt(3); return star(m, x, [[r * s * C(k), -r * math.sqrt(1 - s * s), r * s * S(k)] for k in (0, 120, 240)])
def tetra(m, x, r): return star(m, x, [[r * v / math.sqrt(3) for v in d] for d in ((1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1))])
flat3 = lambda m, x, r, o=1: star(m, x, [[r * C(k), r * S(k), 0] for k in (90, 210, 330)], o)
octa = lambda m, x, r: star(m, x, [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]])
def ball():  # a football: 12 pentagons and 20 hexagons, with the double bonds between two hexagons
    q = (1 + 5 ** .5) / 2; v = set(); sg = (1, -1)
    for a, b, c in ((0, 1, 3 * q), (1, 2 + q, 2 * q), (q, 2, 2 * q + 1)):
        for x in sg:
            for y in sg:
                for z in sg:
                    for t in ((a * x, b * y, c * z), (c * z, a * x, b * y), (b * y, c * z, a * x)): v.add(tuple(round(k * .715, 4) + 0 for k in t))
    v = sorted(v); near = [[j for j in range(60) if 0 < math.dist(v[i], v[j]) < 1.6] for i in range(60)]; assert len(v) == 60 and all(len(n) == 3 for n in near)
    def five(i, j): return any(set(near[a]) & set(near[b]) for a in near[i] if a != j for b in near[j] if b != i)
    bonds = [[i, j, 1 if five(i, j) else 2] for i in range(60) for j in near[i] if i < j]; assert Counter(k for b in bonds if b[2] == 2 for k in b[:2]) == {i: 1 for i in range(60)}
    return [['C', *p] for p in v], bonds
# name | formula | shape (a SMILES text, or a measured shape) | group | about it
M = [
('Hydrogen gas', 'H2', pair('H', 'H', .741, 1), 'air', 'The lightest gas. It burns to make water. Clean fuel for some buses.'),
('Oxygen gas', 'O2', pair('O', 'O', 1.208, 2), 'air', 'The part of air that keeps you alive. Two atoms with a double bond.'),
('Nitrogen gas', 'N2', pair('N', 'N', 1.098, 3), 'air', 'Most of the air. Its triple bond is very hard to break.'),
('Ozone', 'O3', ([['O', 0, 0, 0], ['O', 1.278 * S(58.4), -1.278 * C(58.4), 0], ['O', -1.278 * S(58.4), -1.278 * C(58.4), 0]], [[0, 1, 2], [0, 2, 1]]), 'air', 'High in the sky it protects us from burning sunlight.'),
('Water', 'H2O', bent('O', 'H', .958, 104.5), 'air', 'Life needs it. Its bent shape makes ice float.'),
('Hydrogen peroxide', 'H2O2', 'OO', 'home', 'Water with one more oxygen. Weak mixtures clean and bleach.'),
('Carbon dioxide', 'CO2', line([('C', 0), ('O', 1.162), ('O', -1.162)], [[0, 1, 2], [0, 2, 2]]), 'air', 'You breathe it out and plants take it in. The fizz in soda.'),
('Carbon monoxide', 'CO', pair('C', 'O', 1.128, 3), 'air', 'A poison gas with no smell. It comes from fires with too little air.'),
('Nitric oxide', 'NO', pair('N', 'O', 1.154, 2), 'air', 'Made by lightning. Your body also uses it to open blood vessels.'),
('Nitrogen dioxide', 'NO2', bent('N', 'O', 1.193, 134.1, 2), 'air', 'A brown gas in the dirty air of busy roads.'),
('Laughing gas', 'N2O', line([('N', 0), ('N', -1.128), ('O', 1.184)], [[0, 1, 2], [0, 2, 2]]), 'health', 'Nitrous oxide. Dentists use it to take away pain.'),
('Sulfur dioxide', 'SO2', bent('S', 'O', 1.431, 119.3, 2), 'air', 'A sharp-smelling gas from volcanoes.'),
('Sulfur trioxide', 'SO3', flat3('S', 'O', 1.42, 2), 'home', 'A flat triangle. With water it becomes sulfuric acid.'),
('Hydrogen sulfide', 'H2S', bent('S', 'H', 1.336, 92.1), 'air', 'The smell of rotten eggs. Poisonous.'),
('Ammonia', 'NH3', pyramid('N', 'H', 1.012, 106.7), 'home', 'A sharp smell. Most plant fertiliser is made from it.'),
('Phosphine', 'PH3', pyramid('P', 'H', 1.42, 93.3), 'air', 'A poison gas. Astronomers have seen it on Jupiter.'),
('Hydrogen chloride', 'HCl', pair('H', 'Cl', 1.275, 1), 'health', 'In water it is the acid in your stomach.'),
('Hydrogen fluoride', 'HF', pair('H', 'F', .917, 1), 'home', 'In water it can eat through glass. Very dangerous.'),
('Hydrogen bromide', 'HBr', pair('H', 'Br', 1.414, 1), 'home', 'A sharp gas that makes a strong acid in water.'),
('Hydrogen cyanide', 'HCN', line([('C', 0), ('H', -1.065), ('N', 1.153)], [[0, 1, 1], [0, 2, 3]]), 'air', 'A deadly poison, but it is also found in space around new stars.'),
('Chlorine gas', 'Cl2', pair('Cl', 'Cl', 1.988, 1), 'air', 'A yellow-green poison gas.'),
('Fluorine gas', 'F2', pair('F', 'F', 1.412, 1), 'air', 'The most reactive gas of all.'),
('Bromine', 'Br2', pair('Br', 'Br', 2.281, 1), 'home', 'A dark red liquid with brown smoke.'),
('Iodine', 'I2', pair('I', 'I', 2.666, 1), 'health', 'Grey crystals that turn into purple smoke. Used to clean cuts.'),
('Methane', 'CH4', tetra('C', 'H', 1.087), 'fuel', 'Cooking gas from under the ground. Cows burp it too.'),
('Silane', 'SiH4', tetra('Si', 'H', 1.48), 'home', 'Used to build computer chips and solar panels.'),
('Carbon tetrachloride', 'CCl4', tetra('C', 'Cl', 1.767), 'home', 'Once used in fire extinguishers. Now known to be poisonous.'),
('Boron trifluoride', 'BF3', flat3('B', 'F', 1.313), 'shape', 'A perfect flat triangle. Every angle is 120°.'),
('Phosphorus trichloride', 'PCl3', pyramid('P', 'Cl', 2.04, 100.3), 'shape', 'A low pyramid with phosphorus on top.'),
('Phosphorus pentachloride', 'PCl5', star('P', 'Cl', [[2.02 * C(k), 0, 2.02 * S(k)] for k in (0, 120, 240)] + [[0, 2.14, 0], [0, -2.14, 0]]), 'shape', 'Five arms: a triangle in the middle, one up and one down.'),
('Sulfur hexafluoride', 'SF6', octa('S', 'F', 1.561), 'shape', 'Six arms. A heavy gas that makes your voice sound deep.'),
('Xenon difluoride', 'XeF2', line([('Xe', 0), ('F', 1.977), ('F', -1.977)], [[0, 1, 1], [0, 2, 1]]), 'shape', 'A noble gas that does join with other atoms, in a straight line.'),
('Xenon tetrafluoride', 'XeF4', star('Xe', 'F', [[1.953, 0, 0], [-1.953, 0, 0], [0, 0, 1.953], [0, 0, -1.953]]), 'shape', 'A flat square made with a noble gas.'),
('Carbon disulfide', 'CS2', line([('C', 0), ('S', 1.553), ('S', -1.553)], [[0, 1, 2], [0, 2, 2]]), 'shape', 'Like carbon dioxide, but with sulfur.'),
('Carbonic acid', 'H2CO3', 'OC(=O)O', 'food', 'Forms when carbon dioxide mixes with water in soda.'),
('Sulfuric acid', 'H2SO4', 'OS(=O)(=O)O', 'home', 'The strong acid inside car batteries.'),
('Nitric acid', 'HNO3', 'O[N+](=O)[O-]', 'home', 'A strong acid used to make plant fertiliser.'),
('Phosphoric acid', 'H3PO4', 'OP(=O)(O)O', 'food', 'Gives cola its sour taste.'),
('White phosphorus', 'P4', 'P12P3P1P23', 'shape', 'Four atoms in a pyramid. It glows and catches fire in air.'),
('Sulfur ring', 'S8', 'S1SSSSSSS1', 'shape', 'Eight atoms in a crown. This is yellow sulfur.'),
('Buckyball', 'C60', ball(), 'shape', '60 carbon atoms in the shape of a football. Found in space.'),
('Ethane', 'C2H6', 'CC', 'fuel', 'Part of natural gas. Used to make plastic.'),
('Ethene', 'C2H4', 'C=C', 'fuel', 'The gas that makes bananas ripe. Plastic bags are made from it.'),
('Acetylene', 'C2H2', 'C#C', 'fuel', 'Burns so hot that it can cut and join steel.'),
('Propane', 'C3H8', 'CCC', 'fuel', 'One of the gases in a cooking gas cylinder.'),
('Butane', 'C4H10', 'CCCC', 'fuel', 'The gas in lighters and in cooking gas cylinders.'),
('Isobutane', 'C4H10', 'CC(C)C', 'fuel', 'The same atoms as butane, joined another way. Keeps fridges cold.'),
('Octane', 'C8H18', 'CCCCCCCC', 'fuel', 'A part of petrol.'),
('Cyclohexane', 'C6H12', 'C1CCCCC1', 'fuel', 'A ring shaped like a chair. Used to make nylon.'),
('Benzene', 'C6H6', 'c1ccccc1', 'fuel', 'A famous flat ring of six carbons. It is harmful to breathe.'),
('Toluene', 'C7H8', 'Cc1ccccc1', 'fuel', 'The strong smell of some paints and glues.'),
('Naphthalene', 'C10H8', 'c1ccc2ccccc2c1', 'home', 'The smell of old white mothballs.'),
('Methanol', 'CH4O', 'CO', 'fuel', 'Racing car fuel. Very poisonous to drink.'),
('Ethanol', 'C2H6O', 'CCO', 'home', 'The alcohol in hand sanitiser.'),
('Dimethyl ether', 'C2H6O', 'COC', 'fuel', 'The same atoms as ethanol, but a gas. It pushes spray out of cans.'),
('Glycerol', 'C3H8O3', 'OCC(O)CO', 'home', 'Sweet and thick. It keeps creams and soap soft.'),
('Isopropyl alcohol', 'C3H8O', 'CC(O)C', 'home', 'Cleans skin before an injection.'),
('Formaldehyde', 'CH2O', 'C=O', 'home', 'Used in wood glue. Too much is harmful.'),
('Acetone', 'C3H6O', 'CC(=O)C', 'home', 'Nail polish remover.'),
('Chloroform', 'CHCl3', 'ClC(Cl)Cl', 'health', 'Doctors used it long ago to make people sleep. It is harmful.'),
('Formic acid', 'CH2O2', 'OC=O', 'nature', 'The sting of red ants.'),
('Acetic acid', 'C2H4O2', 'CC(=O)O', 'food', 'The sour part of vinegar (सिरका).'),
('Lactic acid', 'C3H6O3', 'CC(O)C(=O)O', 'food', 'Makes curd (दही) sour.'),
('Citric acid', 'C6H8O7', 'OC(=O)CC(O)(C(=O)O)CC(=O)O', 'food', 'Makes lemons (नींबू) sour.'),
('Tartaric acid', 'C4H6O6', 'O[C@H]([C@@H](O)C(=O)O)C(=O)O', 'food', 'The sour taste of tamarind (इमली) and grapes.'),
('Vitamin C', 'C6H8O6', 'OC[C@H](O)[C@H]1OC(=O)C(O)=C1O', 'food', 'In oranges and amla (आँवला). Keeps skin and gums healthy.'),
('Glucose', 'C6H12O6', 'OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O', 'food', 'The sugar your body burns for energy.'),
('Fructose', 'C6H12O6', 'OC[C@@]1(O)OC[C@@H](O)[C@@H](O)[C@@H]1O', 'food', 'Fruit sugar. The same atoms as glucose, but sweeter.'),
('Table sugar', 'C12H22O11', 'OC[C@H]1O[C@H](O[C@]2(CO)O[C@H](CO)[C@@H](O)[C@@H]2O)[C@H](O)[C@@H](O)[C@@H]1O', 'food', 'Sucrose (चीनी): glucose and fructose joined together.'),
('Caffeine', 'C8H10N4O2', 'Cn1cnc2c1c(=O)n(C)c(=O)n2C', 'food', 'In tea and coffee. It keeps you awake.'),
('Theobromine', 'C7H8N4O2', 'Cn1cnc2c1c(=O)[nH]c(=O)n2C', 'food', 'In chocolate. It is dangerous for dogs.'),
('Vanillin', 'C8H8O3', 'COc1cc(C=O)ccc1O', 'food', 'The smell of vanilla ice cream.'),
('Capsaicin', 'C18H27NO3', 'COc1cc(CNC(=O)CCCC/C=C/C(C)C)ccc1O', 'food', 'Makes chillies (मिर्च) burn your mouth.'),
('Curcumin', 'C21H20O6', 'COc1cc(/C=C/C(=O)CC(=O)/C=C/c2ccc(O)c(OC)c2)ccc1O', 'food', 'The yellow colour of turmeric (हल्दी).'),
('Piperine', 'C17H19NO3', 'O=C(/C=C/C=C/c1ccc2OCOc2c1)N1CCCCC1', 'food', 'The bite of black pepper (काली मिर्च).'),
('Cinnamaldehyde', 'C9H8O', 'O=C/C=C/c1ccccc1', 'food', 'The smell of cinnamon (दालचीनी).'),
('Eugenol', 'C10H12O2', 'COc1cc(CC=C)ccc1O', 'food', 'The smell of cloves (लौंग).'),
('Menthol', 'C10H20O', 'CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O', 'nature', 'The cool feeling of mint (पुदीना).'),
('Limonene', 'C10H16', 'CC1=CC[C@@H](CC1)C(C)=C', 'nature', 'The smell of orange peel.'),
('Camphor', 'C10H16O', 'CC1(C)C2CCC1(C)C(=O)C2', 'nature', 'Kapoor (कपूर), burned in prayers.'),
('Beta-carotene', 'C40H56', 'CC1=C(C(C)(C)CCC1)/C=C/C(C)=C/C=C/C(C)=C/C=C/C=C(C)/C=C/C=C(C)/C=C/C1=C(C)CCCC1(C)C', 'food', 'Makes carrots orange. Your body turns it into vitamin A.'),
('Indigo', 'C16H10N2O2', r'O=C1/C(=C2\Nc3ccccc3C2=O)Nc2ccccc12', 'nature', 'The blue colour (नील) of jeans.'),
('Urea', 'CH4N2O', 'NC(=O)N', 'nature', 'In urine, and in the white fertiliser farmers use.'),
('Glycine', 'C2H5NO2', 'NCC(=O)O', 'body', 'The smallest building block of protein. Found in a comet.'),
('Alanine', 'C3H7NO2', 'C[C@H](N)C(=O)O', 'body', 'A building block of protein.'),
('Tryptophan', 'C11H12N2O2', 'N[C@@H](Cc1c[nH]c2ccccc12)C(=O)O', 'body', 'A protein building block found in milk, eggs and nuts.'),
('Adenine', 'C5H5N5', 'Nc1ncnc2nc[nH]c12', 'body', 'Letter A of DNA. It pairs with T.'),
('Thymine', 'C5H6N2O2', 'Cc1c[nH]c(=O)[nH]c1=O', 'body', 'Letter T of DNA. It pairs with A.'),
('Guanine', 'C5H5N5O', 'Nc1nc2nc[nH]c2c(=O)[nH]1', 'body', 'Letter G of DNA. It pairs with C.'),
('Cytosine', 'C4H5N3O', 'Nc1cc[nH]c(=O)n1', 'body', 'Letter C of DNA. It pairs with G.'),
('ATP', 'C10H16N5O13P3', 'Nc1ncnc2n(cnc12)[C@@H]1O[C@H](COP(=O)(O)OP(=O)(O)OP(=O)(O)O)[C@@H](O)[C@H]1O', 'body', 'The tiny battery that powers every cell in your body.'),
('Cholesterol', 'C27H46O', 'C[C@H](CCCC(C)C)[C@H]1CC[C@@H]2[C@@]1(CC[C@H]1[C@H]2CC=C2C[C@@H](O)CC[C@]12C)C', 'body', 'Your body needs some. Too much can block blood vessels.'),
('Adrenaline', 'C9H13NO3', 'CNC[C@H](O)c1ccc(O)c(O)c1', 'body', 'Makes your heart beat fast when you are scared.'),
('Dopamine', 'C8H11NO2', 'NCCc1ccc(O)c(O)c1', 'body', 'A brain signal for reward and movement.'),
('Serotonin', 'C10H12N2O', 'NCCc1c[nH]c2ccc(O)cc12', 'body', 'A brain signal for mood and sleep.'),
('Melatonin', 'C13H16N2O2', 'COc1ccc2[nH]cc(CCNC(C)=O)c2c1', 'body', 'Your body makes it at night to help you sleep.'),
('Paracetamol', 'C8H9NO2', 'CC(=O)Nc1ccc(O)cc1', 'health', 'A medicine for fever and pain.'),
('Aspirin', 'C9H8O4', 'CC(=O)Oc1ccccc1C(=O)O', 'health', 'A pain medicine. The idea came from willow tree bark.'),
('Ibuprofen', 'C13H18O2', 'CC(C)Cc1ccc(cc1)C(C)C(=O)O', 'health', 'A medicine for pain and swelling.'),
('Penicillin G', 'C16H18N2O4S', 'CC1(C)S[C@@H]2[C@H](NC(=O)Cc3ccccc3)C(=O)N2[C@H]1C(=O)O', 'health', 'The first antibiotic medicine. It was found in mould.'),
('Quinine', 'C20H24N2O2', 'COc1ccc2nccc([C@@H](O)[C@@H]3C[C@@H]4CCN3C[C@@H]4C=C)c2c1', 'health', 'A malaria medicine from tree bark.'),
('Teflon piece', 'C2F4', 'FC(F)=C(F)F', 'home', 'Many of these in a chain make non-stick pans.'),
('Styrene', 'C8H8', 'C=Cc1ccccc1', 'home', 'Many of these in a chain make white foam cups.'),
]
G = dict(air='Air & water', food='Food & spices', health='Medicine', body='Your body', nature='Plants & animals', home='Home & factory', fuel='Fuel', shape='Special shapes', salt='Crystals', gem='Stones & gems', metal='Metals')
T = []
for name, f, shape, g, about in M:
    if isinstance(shape, str):
        m = Chem.AddHs(Chem.MolFromSmiles(shape)); best = None
        ids = list(AllChem.EmbedMultipleConfs(m, 12, randomSeed=7)); assert ids, name
        if AllChem.MMFFHasAllMoleculeParams(m):
            r = AllChem.MMFFOptimizeMoleculeConfs(m, maxIters=4000); best = min(ids, key=lambda i: r[i][1])
        else:
            r = AllChem.UFFOptimizeMoleculeConfs(m, maxIters=4000); best = min(ids, key=lambda i: r[i][1])
        Chem.Kekulize(m, clearAromaticFlags=True); p = m.GetConformer(best).GetPositions(); p = p - p.mean(0); turn = np.linalg.svd(p)[2]; turn[2] *= np.linalg.det(turn); p = p @ turn.T  # flat molecules face the viewer; det keeps left and right hands
        atoms = [[a.GetSymbol(), *p[a.GetIdx()]] for a in m.GetAtoms()]; bonds = [[b.GetBeginAtomIdx(), b.GetEndAtomIdx(), int(b.GetBondTypeAsDouble())] for b in m.GetBonds()]
    else: atoms, bonds = shape
    assert Counter(a[0] for a in atoms) == count(f), (name, f, Counter(a[0] for a in atoms))
    mid = [sum(a[k] for a in atoms) / len(atoms) for k in (1, 2, 3)]
    atoms = [[a[0]] + [round(a[k] - mid[k - 1], 4 if len(atoms) < 8 else 3) + 0 for k in (1, 2, 3)] for a in atoms]
    joined = {tuple(sorted(b[:2])) for b in bonds}
    for i in range(len(atoms)):
        for j in range(i):
            d = math.dist(atoms[i][1:], atoms[j][1:]); s = SYM[atoms[i][0]][9] + SYM[atoms[j][0]][9]
            if (j, i) in joined: assert .72 * s < d < 1.3 * s, (name, atoms[i][0], atoms[j][0], round(d, 2), s)
            else: assert d > 1.12 * s or name in ('White phosphorus',), (name, 'too near', atoms[i][0], atoms[j][0], round(d, 2))
    T.append([name, f, g, about, ''.join(f"{a[0]} {a[1]:.6g} {a[2]:.6g} {a[3]:.6g};" for a in atoms)[:-1], ''.join(f'{a} {b} {o};' for a, b, o in bonds)[:-1]])

# ---------- Crystals: [name, formula, group, about, cell a b c gamma, atoms, copies, longest bond, neighbours of the first atom] ----------
H = .5
FCC = [(0, 0, 0), (0, H, H), (H, 0, H), (H, H, 0)]
rock = lambda a, b: [(a, *p) for p in FCC] + [(b, (p[0] + H) % 1, p[1], p[2]) for p in FCC]
zinc = lambda a, b: [(a, *p) for p in FCC] + [(b, *[(v + .25) % 1 for v in p]) for p in FCC]
fluor = lambda a, b: [(a, *p) for p in FCC] + [(b, *[(v + s) % 1 for v in p]) for p in FCC for s in (.25, .75)]
def r3c(sites):  # space group R-3c, hexagonal axes
    out = []
    for s, x, y, z in sites:
        for cx, cy, cz in ((0, 0, 0), (2 / 3, 1 / 3, 1 / 3), (1 / 3, 2 / 3, 2 / 3)):
            for g in (1, -1):
                for q in ((x, y, z), (-y, x - y, z), (-x + y, -x, z), (y, x, -z + H), (x - y, -y, -z + H), (-x, -x + y, -z + H)):
                    p = tuple(round((g * v + c) % 1, 5) % 1 for v, c in zip(q, (cx, cy, cz)))
                    if not any(o[0] == s and all(min(abs(u - v), 1 - abs(u - v)) < .002 for u, v in zip(o[1:], p)) for o in out): out.append((s, *p))
    return out
def quartz():
    out = []
    for s, x, y, z in (('Si', .4697, 0, 0), ('O', .4135, .2669, .1191)):
        for q in ((x, y, z), (-y, x - y, z + 2 / 3), (-x + y, -x, z + 1 / 3), (y, x, -z + 2 / 3), (x - y, -y, -z), (-x, -x + y, -z + 1 / 3)):
            p = tuple(round(v % 1, 5) % 1 for v in q)
            if not any(o[0] == s and all(min(abs(u - v), 1 - abs(u - v)) < .002 for u, v in zip(o[1:], p)) for o in out): out.append((s, *p))
    return out
X = []
def crystal(name, f, g, about, cell, atoms, copies, bond, near):
    want = count(f); have = Counter(a[0] for a in atoms); k = have[list(want)[0]] / want[list(want)[0]]
    assert all(have[s] == n * k for s, n in want.items()) and len(have) == len(want), (name, have)
    a, b, c, gam = cell; pos = lambda p: (a * p[0] + b * p[1] * C(gam), b * p[1] * S(gam), c * p[2]); o = pos(atoms[0][1:]); n = 0; closest = 9
    for s, *p in atoms:
        for i in range(-2, 3):
            for j in range(-2, 3):
                for l in range(-2, 3):
                    d = math.dist(o, pos((p[0] + i, p[1] + j, p[2] + l)))
                    if d > .01:
                        closest = min(closest, d); n += d < bond and (len(want) == 1 or s != atoms[0][0])
    assert n == near and closest > 1.2, (name, 'neighbours', n, near, closest)
    X.append([name, f, g, about, list(cell), ''.join(f'{s} {round(x, 4):g} {round(y, 4):g} {round(z, 4):g};' for s, x, y, z in atoms)[:-1], copies, bond])
for name, f, a, about in (('Table salt', 'NaCl', 5.64, 'Namak (नमक). A soft metal and a poison gas join to make something you eat.'), ('Potassium chloride', 'KCl', 6.293, 'A salt that farmers use to feed plants.'), ('Lithium fluoride', 'LiF', 4.026, 'Very clear crystals, used in special lenses.'),
    ('Sodium fluoride', 'NaF', 4.62, 'Protects teeth. A tiny amount is in some toothpaste.'), ('Potassium iodide', 'KI', 7.066, 'Added to salt so that people get enough iodine.'), ('Potassium bromide', 'KBr', 6.6, 'A clear salt used in laboratories.'), ('Silver chloride', 'AgCl', 5.549, 'Turns dark in light. Old photographs used it.'),
    ('Silver bromide', 'AgBr', 5.775, 'The part of camera film that catches light.'), ('Magnesium oxide', 'MgO', 4.212, 'A white powder that survives great heat. It lines furnaces.'), ('Quicklime', 'CaO', 4.811, 'Chuna (चूना) for cement. It gets very hot with water.')):
    crystal(name, f, 'salt', about, (a, a, a, 90), rock(*count(f)), [2, 2, 2], a * .52, 6)
crystal('Caesium chloride', 'CsCl', 'salt', 'Each atom sits in the middle of a cube of the other kind.', (4.123,) * 3 + (90,), [('Cs', 0, 0, 0), ('Cl', H, H, H)], [3, 3, 3], 3.6, 8)
crystal('Fluorite', 'CaF2', 'gem', 'A purple or green stone that can glow. Fluorescent is named after it.', (5.463,) * 3 + (90,), fluor('Ca', 'F'), [2, 2, 2], 2.4, 8)
crystal('Zinc blende', 'ZnS', 'gem', 'The stone that zinc metal comes from.', (5.41,) * 3 + (90,), zinc('Zn', 'S'), [2, 2, 2], 2.4, 4)
crystal('Silicon carbide', 'SiC', 'gem', 'Almost as hard as diamond. Used on grinding wheels.', (4.36,) * 3 + (90,), zinc('Si', 'C'), [2, 2, 2], 1.95, 4)
crystal('Gallium arsenide', 'GaAs', 'gem', 'Used in fast chips and solar panels in space.', (5.653,) * 3 + (90,), zinc('Ga', 'As'), [2, 2, 2], 2.5, 4)
crystal('Zinc oxide', 'ZnO', 'gem', 'The white cream that protects skin from the Sun.', (3.25, 3.25, 5.207, 120), [('Zn', 1 / 3, 2 / 3, 0), ('Zn', 2 / 3, 1 / 3, H), ('O', 1 / 3, 2 / 3, .382), ('O', 2 / 3, 1 / 3, .882)], [3, 3, 2], 2.1, 4)
crystal('Titanium dioxide', 'TiO2', 'gem', 'The white colour in paint and paper.', (4.594, 4.594, 2.959, 90), [('Ti', 0, 0, 0), ('Ti', H, H, H), ('O', .305, .305, 0), ('O', .695, .695, 0), ('O', .195, .805, H), ('O', .805, .195, H)], [2, 2, 3], 2.1, 6)
crystal('Quartz', 'SiO2', 'gem', 'Sand is mostly this. Melt it and you get glass.', (4.913, 4.913, 5.405, 120), quartz(), [2, 2, 2], 1.7, 4)
crystal('Rust', 'Fe2O3', 'gem', 'Iron and oxygen join and make rust (ज़ंग). It also makes Mars red.', (5.038, 5.038, 13.772, 120), r3c([('Fe', 0, 0, .3553), ('O', .3059, 0, .25)]), [2, 2, 1], 2.2, 6)
crystal('Ruby & sapphire', 'Al2O3', 'gem', 'A little chromium makes it a red ruby (माणिक). Iron and titanium make a blue sapphire (नीलम).', (4.759, 4.759, 12.991, 120), r3c([('Al', 0, 0, .3522), ('O', .3063, 0, .25)]), [2, 2, 1], 2.05, 6)
crystal('Chalk & marble', 'CaCO3', 'gem', 'Shells, chalk and the marble (संगमरमर) of the Taj Mahal.', (4.99, 4.99, 17.06, 120), r3c([('C', 0, 0, .25), ('O', .257, 0, .25), ('Ca', 0, 0, 0)]), [2, 2, 1], 1.4, 3)
crystal('Diamond', 'C', 'gem', 'Heera (हीरा). Every carbon holds four others, so it is the hardest natural stone.', (3.567,) * 3 + (90,), [('C', *p[1:]) for p in zinc('C', 'C')], [2, 2, 2], 1.6, 4)
crystal('Graphite', 'C', 'gem', 'Pencil lead. Flat sheets slide off onto the paper.', (2.461, 2.461, 6.708, 120), [('C', 0, 0, .25), ('C', 0, 0, .75), ('C', 1 / 3, 2 / 3, .25), ('C', 2 / 3, 1 / 3, .75)], [5, 5, 1], 1.5, 3)
crystal('Silicon crystal', 'Si', 'gem', 'Cut into thin plates to make computer chips.', (5.431,) * 3 + (90,), [('Si', *p[1:]) for p in zinc('Si', 'Si')], [2, 2, 2], 2.5, 4)
for s, name, lat, a, c in METAL:
    name = SYM[s][1]; about = {'BCC': 'atoms sit at the corners of a cube, with one more in the middle.', 'FCC': 'atoms sit at the corners and on every side of a cube.', 'HEX': 'atoms sit in six-sided layers, packed close like oranges in a shop.'}[lat]
    if lat == 'BCC': args = ((a, a, a, 90), [(s, 0, 0, 0), (s, H, H, H)], [3, 3, 3], round(a * .93, 3), 8)
    elif lat == 'FCC': args = ((a, a, a, 90), [(s, *p) for p in FCC], [2, 2, 2], round(a * .76, 3), 12)
    else: args = ((a, a, c, 120), [(s, 1 / 3, 2 / 3, .25), (s, 2 / 3, 1 / 3, .75)], [3, 3, 2], round(max(a, math.hypot(a / math.sqrt(3), c / 2)) * 1.03, 3), 12)
    crystal(name + ' metal', s, 'metal', 'In a solid piece, ' + about, *args)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'atoms.js'); j = lambda v: '[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in v) + ']'
open(out, 'w').write('// Made by tools/atoms.py: do not edit by hand.\n// symbol, name, kind, column, row, weight, mass number, electrons, colour, bond radius, outer radius, state, radioactive, about, Hindi, kinds found in nature\nexport const ELEMENTS = ' + j(E) + ';\n// name, formula, group, about, atoms, bonds\nexport const MOLECULES = ' + j(T) + ';\n// name, formula, group, about, cell, atoms, copies, longest bond\nexport const CRYSTALS = ' + j(X) + ';\nexport const GROUPS = ' + json.dumps(G) + ';\n')
print(len(E), 'elements,', len(T), 'molecules,', len(X), 'crystals,', os.path.getsize(out) // 1024, 'KB')

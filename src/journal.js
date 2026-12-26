// The field journal: live populations, what the old books thought, and the ideas behind the island.
import { SPECIES } from './dinos.js';

const $ = id => document.getElementById(id);
const BOOK = {
  rex: ['Henry Fairfield Osborn, 1905', 'Drawn standing upright with its tail dragging on the ground.', 'It held its body level, with the tail as a counterweight.'],
  raptor: ['Henry Fairfield Osborn, 1924', 'For decades it was pictured with bare, scaly skin.', 'It had feathers and was about as big as a turkey. The one here is film-sized.'],
  trike: ['O. C. Marsh, 1889', 'Its first horns, found in 1887, were taken for those of a giant bison.', 'A horned dinosaur. Scars on the bones suggest that they fought each other.'],
  stego: ['O. C. Marsh, 1877', 'Marsh first thought the plates lay flat like roof tiles, so he named it “roof lizard”.', 'The plates stood upright in two staggered rows.'],
  brachio: ['Elmer Riggs, 1903', 'Thought too heavy for land, it was drawn standing in deep lakes.', 'It walked on dry land and fed high in the trees.'],
  para: ['William Parks, 1922', 'The crest was once explained as a snorkel.', 'The hollow crest most likely made deep calls.'],
  anky: ['Barnum Brown, 1908', 'The first skeleton had no tail club, so early drawings left it out.', 'The club could swing hard enough to break bone.'],
  ptera: ['O. C. Marsh, 1876', 'In 1784 the first known flying reptile was thought to be a swimmer.', 'A flyer that probably caught fish at sea.'],
  elasmo: ['Edward Cope, 1868', 'Cope put the head on the end of the tail.', 'The long end was the neck.'],
};

export class Journal {
  constructor(world) {
    this.world = world; this.life = world.life;
    $('books').innerHTML = Object.entries(BOOK).map(([k, [who, old, now]]) => `<article><h3>${SPECIES[k].name}</h3><p class="by">Named by ${who}</p><p><b>Then:</b> ${old}</p><p><b>Now:</b> ${now}</p></article>`).join('');
    $('counts').innerHTML = Object.keys(SPECIES).map(k => `<tr><th scope="row">${SPECIES[k].name}</th><td id="n-${k}"></td><td id="y-${k}"></td><td><button data-see="${k}" aria-label="Watch a ${SPECIES[k].name}">Watch</button></td></tr>`).join('');
    $('counts').onclick = e => { const k = e.target.dataset.see; if (k) { this.close(); world.play(); world.watchNext(k); } };
    $('journalClose').onclick = () => this.close();
    const tabs = [...document.querySelectorAll('#tabs button')];
    for (const t of tabs) t.onclick = () => { for (const o of tabs) { const on = o === t; o.setAttribute('aria-pressed', on); $(o.dataset.tab).hidden = !on; } this.draw(); };
    this.chart = [$('chartAnimals'), $('chartPlants')];
    this.chart.forEach((c, i) => {
      c.addEventListener('pointermove', e => { this.hover = [i, e.offsetX]; this.draw(); });
      c.addEventListener('pointerleave', () => { this.hover = null; this.draw(); });
    });
  }
  get open() { return !$('journal').hidden; }
  show() { $('journal').hidden = false; document.body.classList.add('reading'); this.draw(); $('journalClose').focus(); }
  close() { $('journal').hidden = true; document.body.classList.remove('reading'); }

  draw() {
    if (!this.open) return;
    const L = this.life, put = (id, v) => { if ($(id).textContent !== String(v)) $(id).textContent = v; };
    for (const k of Object.keys(SPECIES)) { const all = L.animals.filter(d => d.key === k), young = all.filter(d => !L.adult(d)).length; put('n-' + k, all.length); put('y-' + k, young); }
    put('sum', `${L.animals.length} animals alive. ${L.born} hatched and ${L.died} died since you arrived. ${L.plants.forest.sprouted} new trees sprouted where old ones fell.`);
    put('gen', `Generation ${L.gen}: ${L.alive} living patches`);
    $('news').innerHTML = L.notes.slice(0, 7).map(n => `<li>${n.text} <span>${ago(L.clock - n.t)}</span></li>`).join('') || '<li>Quiet so far.</li>';
    if ($('tabNow').hidden) return;
    this.line(this.chart[0], 0, [['plant', '#2f9bc4', 'Plant-eaters'], ['hunt', '#dd6a35', 'Hunters']]);
    this.line(this.chart[1], 1, [['ferns', '#6aa82e', 'Fern patches']]);
    const cv = $('lifeMap'), x = cv.getContext('2d'); x.drawImage(this.world.mapPicture, 0, 0, cv.width, cv.height); x.fillStyle = '#0f2a2188'; x.fillRect(0, 0, cv.width, cv.height); L.drawMap(x, cv.width);
  }

  line(svg, which, series) {
    const H = this.life.history, W = svg.clientWidth, h = svg.clientHeight, l = 30, r = 12, t = 10, b = 22; if (!W || H.length < 1) return;
    const t0 = H[0].t, t1 = Math.max(H.at(-1).t, t0 + 60), top = Math.max(...H.flatMap(p => series.map(([k]) => p[k])), 4), step = [2, 5, 10, 20, 50, 100, 200, 400].find(s => top / s <= 3.2) || 500, max = Math.ceil(top / step) * step;
    const X = v => l + (v - t0) / (t1 - t0) * (W - l - r), Y = v => h - b - v / max * (h - t - b);
    let s = '';
    for (let v = 0; v <= max; v += step) s += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#fff3d1" stroke-opacity="${v ? .13 : .4}"/><text x="${l - 7}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
    s += `<text x="${l}" y="${h - 4}">Start</text><text x="${W - r}" y="${h - 4}" text-anchor="end">Now, ${Math.round((t1 - t0) / 60)} min later</text>`;
    for (const [k, c] of series) { const p = H.map(q => `${X(q.t).toFixed(1)},${Y(q[k]).toFixed(1)}`).join(' '), e = H.at(-1); s += `<polyline points="${p}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/><circle cx="${X(e.t)}" cy="${Y(e[k])}" r="4" fill="${c}" stroke="#143026" stroke-width="2"/>`; }
    const tip = $('tip');
    if (this.hover?.[0] === which) {
      const at = t0 + (this.hover[1] - l) / (W - l - r) * (t1 - t0), p = H.reduce((a, q) => Math.abs(q.t - at) < Math.abs(a.t - at) ? q : a), px = X(p.t);
      s += `<line x1="${px}" x2="${px}" y1="${t}" y2="${h - b}" stroke="#fff3d1" stroke-opacity=".6"/>` + series.map(([k, c]) => `<circle cx="${px}" cy="${Y(p[k])}" r="4.5" fill="${c}" stroke="#143026" stroke-width="2"/>`).join('');
      tip.textContent = `${Math.round((p.t - t0) / 60)} min: ` + series.map(([k, , n]) => `${n.toLowerCase()} ${p[k]}`).join(', ');
      const box = svg.getBoundingClientRect(); tip.hidden = false; tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, box.left + px - tip.offsetWidth / 2)) + 'px'; tip.style.top = box.top - tip.offsetHeight + 'px';
    } else if (!this.hover) tip.hidden = true;
    svg.innerHTML = s;
  }
}
const ago = s => s < 50 ? 'just now' : `${Math.round(s / 60)} min ago`;

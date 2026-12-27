// Makes every voice file of the ABC game with ElevenLabs. Files that already exist are kept.
//   ELEVENLABS_API_KEY=your_key node voice/make.mjs            (uses the first voice of your account)
//   ELEVENLABS_API_KEY=your_key node voice/make.mjs VOICE_ID   (uses the voice you choose)
import { existsSync, writeFileSync } from 'node:fs';
import { LINES } from '../src/words.js';
const key = process.env.ELEVENLABS_API_KEY, base = process.env.ELEVENLABS_URL || 'https://api.elevenlabs.io', here = new URL('./', import.meta.url);
if (!key) { console.error('Set ELEVENLABS_API_KEY first. Never save the key in this repository.'); process.exit(1); }
const ask = async (path, body) => { const r = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`); return r; };
const voice = process.argv[2] || (await (await ask('/v1/voices')).json()).voices[0].voice_id;
let made = 0;
for (const [id, text] of Object.entries(LINES)) {
  const file = new URL(id + '.mp3', here); if (existsSync(file)) continue;
  const r = await ask(`/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, { text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: .45, similarity_boost: .8, style: .35, speed: .85 } });
  writeFileSync(file, Buffer.from(await r.arrayBuffer())); console.log(++made, id, text);
}
console.log(`Done. ${made} new files.`);

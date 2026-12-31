// Writes voice/NEW.md: the lines that have no recording yet, as one text for one ElevenLabs file.   node voice/new.mjs
import { existsSync, writeFileSync } from 'node:fs';
import { LINES } from '../src/words.js';
const here = new URL('./', import.meta.url), todo = Object.entries(LINES).filter(([id]) => !existsSync(new URL(id + '.mp3', here)));
writeFileSync(new URL('NEW.md', here), `# New lines to record: ${todo.length}

Copy the whole text into ElevenLabs, with the same voice as before, and make **one** MP3. The \`<break>\` marks make the silence at which the file is cut, so keep them. Until then the phone's own voice says these lines.

\`\`\`text
${todo.map(([, t]) => t).join('\n<break time="2s" />\n')}
\`\`\`

The order of the files: ${todo.map(([id]) => '`' + id + '`').join(', ')}
`);
console.log(todo.length);

import { access } from 'node:fs/promises';
import { all, events, civilizations, personalities } from '../public/data.js';
for(const file of ['public/index.html','public/app.js','public/style.css','public/map.js','src/server.js'])await access(file);
if(new Set(all.map(e=>e.id)).size!==all.length)throw new Error('Duplicate ids');
console.log('Validated '+events.length+' events, '+civilizations.length+' civilizations, '+personalities.length+' personalities');

// Použití:  node tools/hash.js jmeno heslo     → vypíše otisk pro config.js (adminHash)
const c = require('crypto');
const a = process.argv.slice(2);
if (a.length < 2) { console.log('Použití: node tools/hash.js jmeno heslo'); process.exit(1); }
const u = a[0], p = a.slice(1).join(' ');
console.log(c.createHash('sha256').update('hof-one|' + u.trim().toLowerCase() + '|' + p.replace(/\s+/g, '')).digest('hex'));

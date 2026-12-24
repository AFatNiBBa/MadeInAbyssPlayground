// Incorpora le immagini in js/arte.js, così il campione si apre anche con doppio clic
const fs = require('fs'), p = require('path'), D = p.join(__dirname, 'arte', 'pronte'), o = {};
for (const f of fs.readdirSync(D)) o[p.parse(f).name] = 'data:image/webp;base64,' + fs.readFileSync(p.join(D, f)).toString('base64');
fs.writeFileSync(p.join(__dirname, 'js', 'arte.js'), 'window.ARTE=' + JSON.stringify(o) + ';'); console.log(Object.keys(o).join(' '), (fs.statSync(p.join(__dirname, 'js', 'arte.js')).size / 1e6).toFixed(1), 'MB');

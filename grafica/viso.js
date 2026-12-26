// Trasforma i volti disegnati in vettoriale (arte/*_v.svg) in immagini png, con Edge senza finestra: node grafica/viso.js
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), A = path.join(__dirname, 'arte');
for (const f of fs.readdirSync(A).filter(f => f.endsWith('_v.svg'))) {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'viso')), h = path.join(t, 'v.html'), o = path.join(A, f.replace('.svg', '.png'));
  fs.writeFileSync(h, '<body style="margin:0;overflow:hidden">' + fs.readFileSync(path.join(A, f), 'utf8'));
  execFileSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--user-data-dir=' + path.join(t, 'p'), '--force-device-scale-factor=1', '--hide-scrollbars', '--window-size=1024,1024', '--screenshot=' + o, 'file:///' + h.replace(/\\/g, '/')], { stdio: 'ignore', timeout: 30000 }); console.log(o, fs.statSync(o).size);
}

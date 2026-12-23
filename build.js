// node build.js: makes dist/apps-script (paste into Google) and desktop/app (one offline file).
const fs = require('fs'), path = require('path'), R = p => path.join(__dirname, p), read = p => fs.readFileSync(R(p), 'utf8');
const data = (p, type) => `data:${type};base64,` + fs.readFileSync(R(p)).toString('base64');
const css = read('src/app.css').replace('__FONT__', () => data('assets/plus-jakarta-sans-latin-wght-normal.woff2', 'font/woff2'));
const app = read('src/app.js').replace('__MARK__', () => data('assets/mark-ondark.svg', 'image/svg+xml')).replace('__MARK_LIGHT__', () => data('assets/mark-onlight.svg', 'image/svg+xml'));
const page = scripts => read('src/app.html').replace('/*__CSS__*/', () => css).replace('<!--__SCRIPTS__-->', () => scripts.map(s => '<script>\n' + s + '</script>').join('\n'));
const out = (p, s) => { fs.mkdirSync(path.dirname(R(p)), { recursive: true }); fs.writeFileSync(R(p), s); console.log(p, Math.round(s.length / 1024) + ' KB'); };
const core = read('src/core.js');
out('dist/apps-script/Core.gs', core);
const mores = read('src/mores.js');
out('dist/apps-script/Mores.gs', mores);
out('dist/apps-script/Server.gs', read('src/Server.gs'));
out('dist/apps-script/appsscript.json', read('src/appsscript.json'));
out('dist/apps-script/Index.html', page([core, app]));
out('desktop/app/MORES-Ecosystem.html', page([core, mores, read('src/demo.js'), read('src/mock.js'), app]));
fs.copyFileSync(R('assets/mores.ico'), R('desktop/app/mores.ico'));
// One file that carries the icon and the page. Windows stops reading at "exit /b"; PowerShell unpacks the rest.
out('desktop/Install-MORES.bat', (read('desktop/install.template.bat') + '::MORES-ICON::\n' + fs.readFileSync(R('assets/mores.ico')).toString('base64') + '\n::MORES-PAGE::\n' + read('desktop/app/MORES-Ecosystem.html')).replace(/\r?\n/g, '\r\n'));

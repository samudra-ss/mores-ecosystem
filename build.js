// node build.js: makes dist/apps-script (the live app, for Google) and dist/demo (the web demo).
const fs = require('fs'), path = require('path'), R = p => path.join(__dirname, p), read = p => fs.readFileSync(R(p), 'utf8');
const data = (p, type) => `data:${type};base64,` + fs.readFileSync(R(p)).toString('base64');
const css = read('src/app.css').replace('__FONT__', () => data('assets/plus-jakarta-sans-latin-wght-normal.woff2', 'font/woff2'));
const app = read('src/app.js').replace('__MARK__', () => data('assets/mark-ondark.svg', 'image/svg+xml')).replace('__MARK_LIGHT__', () => data('assets/mark-onlight.svg', 'image/svg+xml')).replace('__TEMPLATE__', () => fs.readFileSync(R('assets/MORES-Project-Budget.xlsx')).toString('base64'));
const page = scripts => read('src/app.html').replace('/*__CSS__*/', () => css).replace('<!--__SCRIPTS__-->', () => scripts.map(s => '<script>\n' + s + '</script>').join('\n'));
const out = (p, s) => { fs.mkdirSync(path.dirname(R(p)), { recursive: true }); fs.writeFileSync(R(p), s); console.log(p, Math.round(s.length / 1024) + ' KB'); };
const core = read('src/core.js');
out('dist/apps-script/Core.gs', core);
const lang = read('src/lang.js').replace("'__BAHASA__'", () => JSON.stringify(read('src/bahasa.txt').split('\n').filter(l => l.includes(' => ')).join('\n')));
const mores = read('src/mores.js');
out('dist/apps-script/Mores.gs', mores);
out('dist/apps-script/Server.gs', read('src/Server.gs'));
out('dist/apps-script/appsscript.json', read('src/appsscript.json'));
out('dist/apps-script/Index.html', page([core, lang, app]));
const about = 'Clickable demo of an employee web app with invented people and amounts. Enter as an admin, a BOD member, a finance, HR or project approver, or an employee at any level, each with their own dashboard. Try signed approvals, job orders from the BOD, finance submissions, projects, initiatives, Excel budgets, a Kanban board, the week agenda, monthly billing and cost charts, off days, medical claims, business trips, payroll, assets and settings. Crystal glass menu bar on a sky blue background, light or dark, in Bahasa Indonesia or English.';
out('dist/demo/index.html', page([core, read('src/demo.js'), read('src/mock.js'), lang, app]).replace('<title>MORES Ecosystem</title>', '<title>MORES Ecosystem demo</title>\n<meta name="claude:search" content="' + about + '">'));

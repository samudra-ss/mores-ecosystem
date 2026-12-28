(function () {
  'use strict';
  var LIVE = typeof google !== 'undefined' && google.script && google.script.run;
  var MARK = '__MARK__', MARK_LIGHT = '__MARK_LIGHT__', TEMPLATE = '__TEMPLATE__';
  var V = null, S = { page: 'dashboard', tab: '', project: '', people: 'table', q: '', team: '', status: '', tq: '', ttype: '', tstat: '', kind: '', pq: '', pt: '', rs: '', rw: '', tp: '', from: '' }, busy = false;
  var MINE = {}; try { MINE = JSON.parse(localStorage.getItem('mores-look')) || {}; } catch (e) {} // this browser's choice, for people who have not saved one
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var app = $('#app'), dlg = $('#dlg');

  // ---------- formatting ----------
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function rp(n) { return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); }
  function rps(n) { n = Number(n || 0); var a = Math.abs(n), id = prefs().lang === 'id', f = function (d, u) { var k = d === 1e9 ? 100 : 10; return 'Rp ' + (Math.round(n / d * k) / k).toLocaleString(id ? 'id-ID' : 'en-GB') + ' ' + u; }; return a >= 1e9 ? f(1e9, id ? 'M' : 'bn') : a >= 1e6 ? f(1e6, id ? 'jt' : 'mn') : a >= 1e3 ? f(1e3, id ? 'rb' : 'k') : rp(n); }
  function loc() { return prefs().lang === 'id' ? 'id-ID' : 'en-GB'; }
  function day(d, y) { return d ? new Date(d.slice(0, 10) + 'T00:00:00Z').toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: y ? 'numeric' : undefined, timeZone: 'UTC' }) : ''; }
  function when(iso) { return new Date(iso).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  function span(a, b) { return a === b ? day(a) : day(a) + ' to ' + day(b); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function month(p) { return new Date(p + '-01T00:00:00Z').toLocaleDateString(loc(), { month: 'long', year: 'numeric', timeZone: 'UTC' }); }
  function pct(a, b) { return b > 0 ? Math.max(0, Math.min(100, a / b * 100)) : 0; }
  function lab(m) { return { approvals: 'Approvals', initiative: 'The Initiative', hr: 'Human Resource', finance: 'The Financier', project: 'The Project', report: 'The Report', settings: 'Settings', jobs: 'Job order', payroll: 'Payroll' }[m]; }
  function roleName(r) { return { user: 'User', approval: 'Approval', admin: 'Admin', bod: 'BOD' }[r]; }
  var I = { jobs: 'M3 8h18v12H3zM9 8V5h6v3M8 14h7M12.500 11.500 15 14l-2.500 2.500', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600 19 19M19 5l-1.400 1.400M6.400 17.600 5 19', moon: 'M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z', next: 'M9 5l7 7-7 7', cal: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4', approvals: 'M4 12.500l4 4L18 6M14 16.500l1 1L22 9', initiative: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.5 1 1.300 1 2.100h5c0-.8.4-1.600 1-2.100A6 6 0 0 0 12 3z', file: 'M6 3h8l4 4v14H6zM14 3v5h4', ext: 'M8 5h11v11M19 5 6 18', dashboard: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z', hr: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 0 1 0 7M18 15c3 .6 4 2.800 4 6', finance: 'M3 7h18v12H3zM3 11h18M7 15h4', project: 'M3 6h7l2 3h9v11H3z', report: 'M5 3h10l4 4v14H5zM9 17v-4M12 17v-7M15 17v-2', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', plus: 'M12 5v14M5 12h14', list: 'M4 6h16M4 12h16M4 18h16', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', x: 'M6 6l12 12M18 6L6 18', down: 'M12 4v11M7 11l5 5 5-5M5 20h14', back: 'M15 5l-7 7 7 7', out: 'M14 4h5v16h-5M4 12h11M11 8l4 4-4 4' };
  function icon(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + I[n] + '"/></svg>'; }

  // ---------- people ----------
  function person(id) { return V.people.filter(function (p) { return p.id === id; })[0] || { id: id, name: (V.mores && V.mores.names[id]) || id.split('@')[0], team: '' }; }
  function teamIdx(id) { for (var i = 0; i < V.teams.length; i++) if (V.teams[i].id === id) return Math.min(i, 5); return 5; }
  function teamName(id) { var t = V.teams.filter(function (t) { return t.id === id; })[0]; return t ? t.name : 'No team'; }
  function initials(n) { var w = n.trim().split(/\s+/), big = w.filter(function (x) { return x[0] !== x[0].toLowerCase(); }); if (big.length) w = big; return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase(); }
  function av(p, c) { return '<span class="av a' + (V ? teamIdx(p.team) : 5) + ' ' + (c || '') + '" title="' + esc(p.name) + '">' + esc(initials(p.name)) + '</span>'; }
  function cluster(ids, max) { max = max || 4; return '<span class="cluster">' + ids.slice(0, max).map(function (i) { return av(person(i), 'sm'); }).join('') + (ids.length > max ? '<span class="av sm more">+' + (ids.length - max) + '</span>' : '') + '</span>'; }

  // ---------- small parts ----------
  var PILL = { Pending: 'wait', Approved: 'ok', Rejected: 'bad', Paid: 'paid', Cancelled: 'off', Working: 'ok', 'On leave': 'wait', Inactive: 'off', Active: 'ok', Planning: 'paid', 'On hold': 'wait', Closed: 'off', Planned: 'off', Invoiced: 'wait', Draft: 'off', Waiting: 'wait', 'In use': 'ok', 'In storage': 'off', 'In repair': 'wait', Retired: 'off', 'To do': 'off', Doing: 'paid', Review: 'wait', Done: 'ok', Proposed: 'wait', Declined: 'bad', Sent: 'wait', Accepted: 'ok', Returned: 'bad' };
  function pill(s) { return '<span class="pill p-' + (PILL[s] || 'off') + '">' + esc(s) + '</span>'; }
  function bar(used, total, held) { var u = pct(used, total), h = Math.min(100 - u, pct(held || 0, total)); return '<div class="bar"><i class="' + (used > total ? 'over' : '') + '" style="width:' + u + '%"></i>' + (h ? '<i class="held" style="width:' + h + '%"></i>' : '') + '</div>'; }
  function btn(a, label, c, v, ic) { return '<button type="button" class="btn ' + (c || '') + '" data-a="' + a + '" data-v="' + esc(v || '') + '">' + (ic ? icon(ic) : '') + esc(label) + '</button>'; }
  function opt(list, sel) { return list.map(function (o) { var v = o.v == null ? o : o.v, t = o.t == null ? o : o.t; return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
  function empty(t) { return '<p class="empty">' + esc(t) + '</p>'; }
  function table(heads, rows, none) {
    if (!rows.length) return empty(none);
    return '<div class="wrap"><table class="stack"><thead><tr>' + heads.map(function (h) { return '<th' + (h[0] === '#' ? ' class="num"' : '') + '>' + esc(h.replace('#', '')) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) {
      return '<tr' + (r.a ? ' data-a="' + r.a + '" data-v="' + esc(r.v) + '"' : '') + '>' + r.c.map(function (c, i) { return '<td data-l="' + esc(heads[i].replace('#', '')) + '"' + (heads[i][0] === '#' ? ' class="num"' : '') + '>' + c + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>';
  }
  function size(r) { return r.type === 'project' ? '' : r.type === 'leave' ? plural(r.days, 'day') : rp(r.amount); }
  function mine(type) { return V.requests.filter(function (r) { return r.owner === V.me.id && (!type || r.type === type); }); }
  /** Which menu a waiting request belongs to. BOD and team approvers find it where the requester filed it. */
  function deskOf(r) { var s = r.ext ? 'finance' : r.steps[r.step]; return s === 'finance' ? s : s === 'admin' || s === 'project' ? 'admin' : s === 'bod' && r.type !== 'leave' ? 'finance' : 'hr'; }
  function queue(mod) { return V.requests.filter(function (r) { return r.canDecide && (!mod || deskOf(r) === mod); }); }
  function stepName(s) { return { hr: 'HR', finance: 'Finance manager', admin: 'Admin', project: 'Project overseer', bod: 'BOD', lead: 'Project manager', upper: 'One level up' }[s] || s; }
  function levelOf(p) { return p.bod ? 'BOD' : p.level || ''; }
  function place(p) { var l = levelOf(p); return p.bod ? 'BOD' : teamName(p.team) + (l ? ', ' + l : ''); }
  function open_(p) { return p.status !== 'Closed' && p.status !== 'Proposed'; }

  // ---------- the Mores App behind this front ----------
  // Leave, medical, payroll and trips stay there. A link is honest; a copied balance would go stale.
  function away(page) { return page === 'finance' ? V.mores.links.finance : page.indexOf('id=') === 0 ? V.mores.links.finance && V.mores.links.finance + '?page=approval&id=' + encodeURIComponent(page.slice(3)) : V.mores.links.app && V.mores.links.app + '?page=' + page; }
  function out(page, cls, inner) { var u = LIVE ? away(page) : ''; return u ? '<a class="' + cls + '" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>' : '<button type="button" class="' + cls + '" data-a="away">' + inner + '</button>'; }
  function outBtn(page, label, c) { return out(page, 'btn ' + (c || ''), esc(label) + icon('ext')); }
  function tile(c, page, label, big, sub) { return out(page, 'metric tile ' + c, '<span class="lab">' + esc(label) + icon('ext') + '</span><b>' + esc(big) + '</b><span class="sub">' + esc(sub) + '</span>'); }
  function reqTable(list, none, owner) {
    var heads = ['Request'].concat(owner ? ['From'] : [], ['Date', '#Size', 'Status']);
    return table(heads, list.map(function (r) {
      return { a: 'req', v: r.id, c: ['<button type="button" class="link" data-a="req" data-v="' + esc(r.id) + '">' + esc(r.title) + '</button><div class="small mute">' + esc(r.id) + (r.projectName ? ', ' + esc(r.projectName) : '') + '</div>'].concat(owner ? [esc(person(r.owner).name)] : [], [r.type === 'leave' || r.type === 'trip' || r.type === 'project' ? span(r.start, r.end) : day(r.start), size(r), pill(r.status)]) };
    }), none);
  }
  function reqLine(r) { return '<button type="button" class="line" data-a="req" data-v="' + esc(r.id) + '">' + av(person(r.owner)) + '<span class="grow"><strong>' + esc(r.title) + '</strong><span class="small mute">' + esc(r.owner === V.me.id ? day(r.createdAt) : person(r.owner).name) + (r.projectName ? ', ' + esc(r.projectName) : '') + '</span></span><span class="num"><strong>' + size(r) + '</strong>' + pill(r.status) + '</span></button>'; }

  // ---------- pages ----------
  /** Payroll waits for a signature too, but it is not a request. */
  function payWait() { return (V.payruns || []).filter(function (x) { return x.canDecide; }); }
  function signs() { var a = V.me.access; return V.me.bod || a.hr !== 'user' || a.finance !== 'user' || a.settings === 'admin' || a.payroll !== 'user' || (V.mores && V.mores.approver) || queue().length > 0 || V.requests.some(byMe) || V.projects.some(function (p) { return p.lead === V.me.id && open_(p); }); }
  function byMe(r) { return !r.ext && r.decisions.some(function (d) { return d.by === V.me.id; }); }
  function runsInitiatives() { return V.lists.initiativeTeams.indexOf(V.me.team) >= 0; }
  function menus() { return ['dashboard'].concat(signs() ? ['approvals'] : [], V.me.bod || V.jobs.length ? ['jobs'] : [], ['hr', 'finance', 'project'], runsInitiatives() || kinds('initiative').length ? ['initiative'] : [], ['report', 'settings']); }
  function dash() { return V.projects.filter(function (p) { return p.money; }); }
  function kinds(k) { return V.projects.filter(function (p) { return p.kind === k; }); }
  var TABS = {
    // One dashboard per job. Someone with two jobs gets two, plus their own.
    dashboard: function () {
      var m = V.me, a = m.access, runs = V.projects.some(function (p) { return p.lead === m.id && open_(p); }) || m.division.length;
      return [].concat(m.bod ? [['bod', 'BOD']] : [], a.settings === 'admin' ? [['admin', 'All transactions']] : [], a.finance !== 'user' ? [['finance', 'Finance']] : [], a.hr !== 'user' && !V.mores ? [['hr', 'HR']] : [], a.project !== 'user' ? [['project', 'Projects']] : [], [['me', 'My dashboard']], runs ? [['lead', 'What you run']] : []);
    },
    hr: function () { return V.mores ? [['apps', 'Services'], ['people', 'People']] : [['leave', 'Off days'], ['medical', 'Medical reimbursement'], ['trips', 'Business trips'], ['payslips', 'Payslips'], ['assets', 'Assets'], ['people', 'People']].concat(V.me.access.hr !== 'user' ? [['all', 'All HR requests']] : []); },
    finance: function () { return V.mores ? [['mine', 'My submissions']].concat(V.mores.approver || V.mores.finance || V.me.access.finance !== 'user' ? [['all', V.mores.finance ? 'All submissions' : 'All I can see']] : []) : [['mine', 'My submissions']].concat(V.me.access.finance !== 'user' ? [['all', 'All submissions']] : [], V.me.access.finance === 'admin' ? [['pay', 'To pay', V.requests.filter(function (r) { return r.canPay || r.canSettle; }).length]] : [], V.payruns ? [['payroll', 'Payroll']] : []); },
    project: function () {
      var p = S.project && proj(), adds = V.me.can.adds, tasks = V.mores ? [] : [['tasks', 'Kanban board']];
      if (p) return p.money ? [['overview', 'Dashboard']].concat(live(p) ? tasks : [], [['budget', 'Budget'], ['spending', 'Spending']], p.kind === 'project' ? [['billing', 'Billing']] : []) : [['about', 'About']].concat(live(p) ? tasks : []);
      return [['list', 'Projects']].concat(kinds('office').length || adds.indexOf('office') >= 0 ? [['office', 'Office budgets']] : [], V.mores ? [] : [['tasks', 'Kanban board'], ['agenda', 'Agenda']], V.mores && V.mores.projects ? [['setup', 'Not set up yet', V.mores.projects.length]] : []);
    },
    initiative: function () { return S.project && proj() ? TABS.project() : [['list', 'Initiatives']].concat(kinds('initiative').some(function (p) { return p.money; }) ? [['items', 'Budget per item']] : []); },
    approvals: function () { return [['queue', 'Waiting for you', queue().length + payWait().length], ['open', 'All pending', 0], ['done', 'Signed by you', 0]]; },
    jobs: function () { return [['list', 'Job orders']]; },
    report: function () { return [['me', 'My report']].concat(dash().length ? [['projects', 'Budget and billing']] : [], V.me.bod || V.me.can.reviewAll ? [['transactions', 'Transactions']] : [], V.me.can.seeCompany ? [['company', 'Company']] : []); },
    settings: function () { return [['look', 'Appearance']].concat(V.me.access.settings === 'admin' ? [['roles', 'People and roles'], ['teams', 'Teams and levels'], ['flow', 'Approval flow'], ['back', 'Background'], ['cal', 'Company calendar']] : [], ['hr', 'finance', 'settings'].some(function (m) { return V.me.access[m] === 'admin'; }) ? [['rules', 'Rules']] : [], V.audit ? [['log', 'Activity log']] : []); }
  };
  function live(p) { return p.status !== 'Proposed'; }

  // ---------- numbers for the boards ----------
  function add(l, f) { return l.reduce(function (n, x) { return n + (f(x) || 0); }, 0); }
  function budgetOf(l) { return add(l, function (p) { return p.money.planned; }); }
  function spentOf(l) { return add(l, function (p) { return p.money.spent; }); }
  function share(p) { return p.money.planned ? Math.round(p.money.spent / p.money.planned * 100) : null; }
  function tight(p) { return p.money.planned && p.money.spent + p.money.waiting > p.money.planned * .9; }
  function budgetTable(l, none) {
    return table(['Project', 'Project manager', '#Approved budget', 'Used', '#Remaining', 'Status'], l.map(function (p) {
      var m = p.money, left = m.planned - m.spent;
      return { a: 'project', v: p.id, c: ['<button type="button" class="link" data-a="project" data-v="' + esc(p.id) + '">' + esc(p.name) + '</button><div class="small mute">' + esc(p.id + ', ' + (p.division ? teamName(p.division) : p.client)) + '</div>', esc(person(p.lead).name), m.planned ? rp(m.planned) : '<span class="mute">' + (m.budgetPending ? 'Waiting for approval' : 'None yet') + '</span>',
        m.planned ? '<div class="use"><strong>' + share(p) + '%</strong>' + bar(m.spent, m.planned, m.waiting) + '</div>' : m.spent ? rp(m.spent) + ' without a budget' : '', m.planned ? '<span class="' + (left < 0 ? 'p-bad' : '') + '">' + (left < 0 ? 'Over by ' + rp(-left) : rp(left)) + '</span>' : '', pill(p.status)] };
    }), none);
  }
  function queuePanel(l, t) { return '<section class="panel"><div class="row between"><h2>' + t + '</h2>' + (l.length > 6 ? btn('go', 'See all ' + l.length, 'sm', 'approvals/queue') : '') + '</div>' + (l.slice(0, 6).map(reqLine).join('') || empty('All caught up.')) + '</section>'; }
  function days(iso) { return Math.max(0, Math.round((Date.parse(V.today) - Date.parse(iso.slice(0, 10))) / 864e5)); }
  function waitCard(q) { return metric('peach', q.length ? 'approvals/queue' : '', 'Waiting for your signature', q.length, q.length ? 'Oldest from ' + day(q[q.length - 1].createdAt) : 'All caught up', ''); }
  function divisionCard(id, c) {
    var l = dash().filter(function (p) { return p.division === id && open_(p); }), b = budgetOf(l), u = spentOf(l);
    return '<section class="panel division"><div class="row between"><h2><span class="key k' + teamIdx(id) + '"></span>' + esc(teamName(id)) + '</h2><span class="small mute">' + plural(l.filter(function (p) { return p.kind === 'project'; }).length, 'project') + ', ' + plural(l.filter(function (p) { return p.kind === 'initiative'; }).length, 'initiative') + '</span></div>' +
      '<p><b class="big">' + rps(b) + '</b> <span class="mute">approved budget</span></p>' + bar(u, b) + '<p class="small mute" style="margin:.375rem 0 .5rem">' + (b ? Math.round(u / b * 100) + '% used, ' + rps(b - u) + ' remaining' : 'No approved budget yet') + '</p>' +
      (l.map(function (p) { return '<button type="button" class="line" data-a="project" data-v="' + esc(p.id) + '"><span class="grow"><strong>' + esc(p.name) + '</strong><span class="small mute">' + { project: 'Project', initiative: 'Initiative', office: 'Office' }[p.kind] + ', ' + esc(person(p.lead).name) + '</span></span><span class="num"><strong>' + (p.money.planned ? rps(p.money.planned) : 'No budget') + '</strong><span class="small ' + (tight(p) ? 'p-bad' : 'mute') + '" style="display:block">' + (p.money.planned ? share(p) + '% used' : '') + '</span></span></button>'; }).join('') || empty('Nothing here yet.')) + '</section>';
  }
  // every request the reviewer may see, with filters
  function kindName(r) { return r.ext ? r.category : { leave: 'Off days', medical: 'Medical', finance: 'Submission', budget: 'Budget', trip: 'Business trip', project: 'New project' }[r.type]; }
  function transactions(title) {
    var types = []; V.requests.forEach(function (r) { var k = kindName(r); if (types.indexOf(k) < 0) types.push(k); });
    return '<section class="panel"><div class="row between"><h2>' + title + '</h2>' + btn('csvTx', 'Download CSV', 'sm', '', 'down') + '</div><div class="filters"><input id="t-q" type="search" placeholder="Search title, person or number" aria-label="Search transactions" value="' + esc(S.tq) + '"><select id="t-type" aria-label="Type">' + opt([{ v: '', t: 'All types' }].concat(types.sort()), S.ttype) + '</select><select id="t-stat" aria-label="Status">' + opt([{ v: '', t: 'Any status' }, 'Pending', 'Approved', 'Paid', 'Rejected', 'Cancelled'], S.tstat) + '</select></div><br><div id="tlist">' + txTable() + '</div></section>';
  }
  function txList() { var q = S.tq.trim().toLowerCase(); return V.requests.filter(function (r) { return (!q || (r.title + ' ' + r.id + ' ' + person(r.owner).name + ' ' + (r.projectName || '')).toLowerCase().indexOf(q) >= 0) && (!S.ttype || kindName(r) === S.ttype) && (!S.tstat || r.status === S.tstat); }); }
  function txTable() {
    var l = txList(), total = add(l, function (r) { return r.type === 'leave' || r.type === 'budget' ? 0 : r.amount; });
    return '<p class="small mute">' + plural(l.length, 'transaction') + ', ' + rp(total) + ' in submissions, claims and trips.</p>' + table(['Request', 'Type', 'From', '#Size', 'Status', 'Now with'], l.slice(0, 60).map(function (r) {
      return { a: 'req', v: r.id, c: ['<button type="button" class="link" data-a="req" data-v="' + esc(r.id) + '">' + esc(r.title) + '</button><div class="small mute">' + esc(r.id) + ', ' + day(r.createdAt) + (r.projectName ? ', ' + esc(r.projectName) : '') + '</div>', esc(kindName(r)), esc(person(r.owner).name), size(r), pill(r.status), r.status === 'Pending' ? (r.waitingFor.map(function (e) { return esc(person(e).name); }).join(' or ') || 'Nobody') : ''] };
    }), 'Nothing matches those filters.') + (l.length > 60 ? '<p class="small mute">Showing the newest 60. Use the filters, or download them all.</p>' : '');
  }

  var PAGE = {
    'dashboard/bod': function () {
      var l = dash().filter(open_), q = queue(), P = l.filter(function (p) { return p.kind === 'project'; }), I = l.filter(function (p) { return p.kind === 'initiative'; }), b = budgetOf(l), u = spentOf(l), risk = l.filter(tight);
      return '<div class="stackv"><div class="cards4">' + metric('sky', 'project/list', 'Listed projects', P.length, P.filter(function (p) { return p.status === 'Active'; }).length + ' active, ' + plural(I.length, 'initiative') + ' beside them', '') + metric('mint', 'report/projects', 'Approved budget', rps(b), (b ? Math.round(u / b * 100) : 0) + '% used, ' + rps(b - u) + ' remaining', bar(u, b)) + waitCard(q) + metric('lilac', 'report/projects', 'Close to the limit', risk.length, risk.length ? 'Over 90% used or promised' : 'Every budget has room', '') + '</div>' +
        agenda('bod') + '<div class="half">' + ['research', 'creative'].filter(function (id) { return V.teams.some(function (t) { return t.id === id; }); }).map(function (id) { return divisionCard(id); }).join('') + '</div>' +
        '<div class="two">' + queuePanel(q, 'Waiting for your signature') + '<section class="panel"><div class="row"><h2>Budget by division</h2></div>' + V.teams.map(function (t, i) { var d = l.filter(function (p) { return p.division === t.id; }), x = budgetOf(d), y = spentOf(d); return '<div class="line"><span class="key k' + Math.min(i, 5) + '"></span><span class="grow"><strong>' + esc(t.name) + '</strong><span class="small mute">' + plural(d.length, 'item') + (x ? ', ' + Math.round(y / x * 100) + '% used' : '') + '</span>' + bar(y, x) + '</span><strong class="num">' + (x ? rps(x) : 'None') + '</strong></div>'; }).join('') + '</section></div></div>';
    },
    'dashboard/admin': function () {
      var R = V.requests, wait = R.filter(function (r) { return r.status === 'Pending'; }), owe = R.filter(function (r) { return r.status === 'Approved' && (r.type === 'finance' || r.type === 'medical' || r.type === 'trip'); }), paid = R.filter(function (r) { return r.status === 'Paid' && String(r.paidAt || r.createdAt).slice(0, 7) === V.today.slice(0, 7); }), slow = wait.filter(function (r) { return days(r.updatedAt || r.createdAt) >= 3; }), money = function (l) { return add(l, function (r) { return r.amount; }); };
      return '<div class="stackv"><div class="cards4">' + metric('sky', 'report/transactions', 'All transactions', R.length, R.filter(function (r) { return r.createdAt.slice(0, 7) === V.today.slice(0, 7); }).length + ' filed this month', '') + metric('peach', '', 'Waiting for someone', wait.length, slow.length ? slow.length + ' with no movement for 3 days' : 'All moving', '') + metric('lilac', '', 'Approved, not paid', rps(money(owe)), plural(owe.length, 'request'), '') + metric('mint', '', 'Paid this month', rps(money(paid)), plural(paid.length, 'request'), '') + '</div>' + (queue('admin').length ? queuePanel(queue('admin'), 'New projects and initiatives to sign') : '') + agenda('admin') + transactions('Every transaction') + '<p class="small mute">You sign new projects and initiatives. Every other signature needs the matching role. Health details and salaries stay closed.</p></div>';
    },
    'dashboard/finance': function () {
      var q = queue('finance'), pay = V.requests.filter(function (r) { return r.canPay; }), back = V.requests.filter(function (r) { return r.canSettle; }), l = dash().filter(open_), b = budgetOf(l), u = spentOf(l), type = function (t, c) { return q.filter(function (r) { return r.type === t && (!c || r.category === c); }).length; };
      return '<div class="stackv"><div class="cards4">' + metric('peach', 'approvals/queue', 'Waiting for your signature', q.length, V.mores ? 'Submissions and budgets' : [type('budget') + ' budget', type('finance') - type('finance', 'Reimbursement') + ' fund', type('finance', 'Reimbursement') + type('medical') + ' reimbursement'].join(', '), '') + (V.mores ? metric('lilac', 'finance/all', 'Submissions you can see', V.requests.filter(function (r) { return r.ext; }).length, 'From the Mores finance app', '') : metric('lilac', V.me.access.finance === 'admin' ? 'finance/pay' : '', 'To pay', rps(add(pay, function (r) { return r.amount; })), plural(pay.length, 'request') + (back.length ? ', ' + plural(back.length, 'trip') + ' to settle' : ''), '')) + metric('mint', 'report/projects', 'Approved budget', rps(b), (b ? Math.round(u / b * 100) : 0) + '% used', bar(u, b)) + metric('sky', 'report/projects', 'Budget remaining', rps(b - u), 'Across ' + plural(l.filter(function (p) { return p.money.planned; }).length, 'budget'), '') + '</div>' +
        agenda('finance') + queuePanel(q, 'Budgets, fund requests and reimbursements to sign') + '<section class="panel"><div class="row between"><h2>Budgets</h2>' + btn('go', 'Full report', 'sm', 'report/projects') + '</div>' + budgetTable(l, 'No projects yet.') + '</section></div>';
    },
    'dashboard/hr': function () {
      var q = queue('hr'), y = V.today.slice(0, 4), med = V.requests.filter(function (r) { return r.type === 'medical' && (r.status === 'Approved' || r.status === 'Paid') && r.start.slice(0, 4) === y; }), out = V.off.filter(function (o) { return o.start <= V.today && o.end >= V.today; }), up = V.requests.filter(function (r) { return r.type === 'leave' && r.status === 'Pending'; });
      return '<div class="stackv"><div class="cards4">' + metric('peach', 'approvals/queue', 'Waiting for your signature', q.length, [q.filter(function (r) { return r.type === 'leave'; }).length + ' off days', q.filter(function (r) { return r.type === 'medical'; }).length + ' medical', q.filter(function (r) { return r.type === 'trip'; }).length + ' trips'].join(', '), '') + metric('sky', 'hr/leave', 'Off today', out.length, out.length ? 'Back by ' + day(out.map(function (o) { return o.end; }).sort().pop()) : 'Everyone is in', '<div style="margin-top:.5rem">' + cluster(out.map(function (o) { return o.who; }), 5) + '</div>') + metric('lilac', 'hr/all', 'Off days in approval', up.length, 'At any step', '') + metric('mint', 'hr/all', 'Medical approved', rps(add(med, function (r) { return r.amount; })), plural(med.length, 'claim') + ' in ' + y, '') + '</div>' +
        agenda('hr') + queuePanel(q, 'Off days, claims and trips to sign') + '<section class="panel"><div class="row"><h2>Who is off, next 14 days</h2></div>' + strip() + '</section></div>';
    },
    'dashboard/project': function () {
      var l = dash().filter(open_), wait = V.projects.filter(function (p) { return !live(p); });
      return '<div class="stackv"><div class="cards4">' + metric('peach', 'project/list', 'Proposals', wait.length, 'Waiting for the admin', '') + metric('sky', 'project/list', 'Open projects', l.filter(function (p) { return p.kind === 'project'; }).length, 'Across every division', '') + metric('lilac', 'initiative/list', 'Open initiatives', l.filter(function (p) { return p.kind === 'initiative'; }).length, 'Research and Creative', '') + metric('mint', 'report/projects', 'No approved budget', l.filter(function (p) { return !p.money.planned; }).length, 'Ask the project manager to send one', '') + '</div>' +
        agenda('project') + '<section class="panel"><div class="row"><h2>Everything running</h2></div>' + budgetTable(l, 'Nothing running yet.') + '</section></div>';
    },
    'dashboard/lead': function () {
      var l = dash().filter(function (p) { return open_(p) && (p.lead === V.me.id || V.me.division.indexOf(p.division) >= 0); }), b = budgetOf(l), u = spentOf(l), w = add(l, function (p) { return p.money.waiting; });
      return '<div class="stackv"><div class="cards4">' + metric('sky', 'project/list', 'You run', l.length, l.filter(function (p) { return p.lead === V.me.id; }).length + ' as project manager' + (V.me.division.length ? ', the rest as division lead' : ''), '') + metric('mint', 'report/projects', 'Approved budget', rps(b), (b ? Math.round(u / b * 100) : 0) + '% used', bar(u, b, w)) + metric('lilac', 'report/projects', 'Remaining', rps(b - u), 'Before requests still waiting', '') + metric('peach', '', 'Waiting for approval', rps(w), 'Not counted as used yet', '') + '</div>' +
        '<section class="panel"><div class="row between"><h2>Budget by project</h2>' + btn('csvBud', 'Download CSV', 'sm', '', 'down') + '</div>' + budgetTable(l, 'Nothing here yet.') + '</section>' + V.me.division.map(function (id) { return divisionCard(id); }).join('') + '</div>';
    },
    'dashboard/me': function () {
      var m = V.me, q = queue(), act = V.projects.filter(function (p) { return p.mine && open_(p); }), open = mine().filter(function (r) { return r.status === 'Pending'; }), mates = [];
      act.forEach(function (p) { [p.lead].concat(p.members).forEach(function (i) { if (mates.indexOf(i) < 0 && i !== m.id) mates.push(i); }); });
      var active = V.people.filter(function (p) { return p.status !== 'Inactive'; }), ini = act.filter(function (p) { return p.kind === 'initiative'; }).length, inits = m.team === 'research' || m.team === 'creative', todo = V.mores ? [] : V.tasks.filter(function (t) { return t.assignee === m.id && t.status !== 'Done'; });
      return '<div class="stackv"><div class="cards4">' +
        (V.mores ? tile('lilac', 'cuti', 'Off days', 'Request', 'Balance and form are in the Mores App') + tile('mint', 'medical', 'Medical', 'Claim', 'Allowance and form are in the Mores App') : metric('lilac', 'hr/leave', 'Off days left', m.leave.left, 'of ' + m.leave.quota + ' this year' + (m.leave.held ? ', ' + m.leave.held + ' waiting' : ''), bar(m.leave.used, m.leave.quota, m.leave.held)) +
        metric('mint', 'hr/medical', 'Medical left', rps(m.medical.left), 'of ' + rps(m.medical.quota) + ' this year', bar(m.medical.used, m.medical.quota, m.medical.held))) +
        (q.length ? waitCard(q) : metric('peach', 'report/me', 'Requests in progress', open.length, open.length ? 'Latest sent ' + day(open[0].createdAt) : 'Nothing waiting', '')) +
        (m.team === 'hq' && !V.mores ? metric('sky', 'project/tasks', 'Your open tasks', todo.length, todo.filter(late).length ? todo.filter(late).length + ' late' : 'None late', '') : metric('sky', inits ? 'initiative/list' : 'project/list', inits ? 'Your initiatives' : 'Your projects', inits ? ini : act.length, (inits ? 'And ' + plural(act.length - ini, 'client project') + ', with ' : 'With ') + plural(mates.length, 'teammate'), '<div style="margin-top:.5rem">' + cluster(mates, 5) + '</div>')) + '</div>' +
        '<div class="two">' + (q.length ? queuePanel(q, 'Waiting for your signature') : '<section class="panel"><div class="row between"><h2>Your latest requests</h2></div>' + (mine().slice(0, 5).map(reqLine).join('') || empty('Nothing filed yet. Use New request to start.')) + '</section>') +
        '<section class="panel"><div class="row between"><h2>Teams</h2><span class="mute small">' + plural(active.length, 'person').replace('persons', 'people') + '</span></div>' + teams(active) + '</section></div>' + agenda('me') + (V.mores ? '' : myDay()) +
        '<section class="panel">' + people() + '</section></div>';
    },

    'hr/apps': function () {
      return '<div class="stackv"><div class="cards4">' + tile('lilac', 'cuti', 'Off days', 'Request', 'Your balance, requests and approvals') + tile('mint', 'medical', 'Medical reimbursement', 'Claim', 'Your allowance, claims and receipts') + tile('peach', 'businesstrip', 'Business trip', 'Plan', 'Trip requests') + tile('sky', 'payroll', 'Payroll', 'Open', 'Payslips and payroll') + '</div>' +
        '<p class="note">These open in the Mores App, where the records live. Sign in there if it asks. What you can open depends on your access in the Mores App.</p></div>';
    },
    'hr/leave': function () {
      var l = V.me.leave;
      return '<div class="stackv"><div class="two"><section class="panel"><div class="row between"><h2>My off days</h2>' + btn('leave', 'Request off days', 'main sm', '', 'plus') + '</div>' + reqTable(mine('leave'), 'No off days filed yet.') + '</section>' +
        '<section class="metric lilac"><span class="lab">Annual leave left</span><b>' + l.left + ' days</b><span class="sub">' + l.used + ' used, ' + l.held + ' waiting, ' + l.quota + ' in total</span>' + bar(l.used, l.quota, l.held) + '</section></div>' +
        '<section class="panel"><div class="row between"><h2>Who is off, next 14 days</h2></div>' + strip() + '</section></div>';
    },
    'hr/medical': function () {
      var l = V.me.medical;
      return '<div class="two"><section class="panel"><div class="row between"><h2>My claims</h2>' + btn('medical', 'New claim', 'main sm', '', 'plus') + '</div>' + reqTable(mine('medical'), 'No claims this year.') + '<p class="small mute" style="margin-top:.75rem">HR checks the claim first, then finance. Finance sees the amount and receipt, not your notes.</p></section>' +
        '<section class="metric mint"><span class="lab">Medical allowance left</span><b>' + rp(l.left) + '</b><span class="sub">' + rp(l.used) + ' used, ' + rp(l.held) + ' waiting, ' + rp(l.quota) + ' in total</span>' + bar(l.used, l.quota, l.held) + '</section></div>';
    },
    'hr/trips': function () {
      return '<section class="panel"><div class="row between"><h2>My business trips</h2>' + btn('trip', 'Plan a trip', 'main sm', '', 'plus') + '</div>' + reqTable(mine('trip'), 'No trips planned yet.') + '<p class="small mute" style="margin-top:.75rem">HR approves the trip, then finance and the BOD approve the money. After you travel, open the trip and file the real costs.</p></section>';
    },
    'hr/payslips': function () {
      var l = V.payslips;
      return '<div class="' + (l.length ? 'two' : '') + '"><section class="panel"><div class="row"><h2>My payslips</h2></div>' + table(['Month', 'Paid', '#Take-home', ''], l.map(function (x) { return { a: 'slip', v: x.id, c: ['<strong>' + month(x.period) + '</strong>', day(x.paidAt, 1), rp(x.net), btn('slip', 'Open', 'sm', x.id)] }; }), 'Your payslips appear here once payroll is paid.') + '</section>' +
        (l.length ? '<section class="metric mint"><span class="lab">Latest take-home</span><b>' + rp(l[0].net) + '</b><span class="sub">' + month(l[0].period) + '. Only you and the payroll team can see this.</span></section>' : '') + '</div>';
    },
    'hr/assets': function () {
      var all = V.me.access.hr !== 'user', row = function (a) { return { c: ['<strong>' + esc(a.name) + '</strong><div class="small mute">' + esc(a.id + (a.serial ? ', ' + a.serial : '')) + '</div>', esc(a.category), a.holder ? esc(person(a.holder).name) : '<span class="mute">Nobody</span>', pill(a.status)].concat(all ? [btn('asset', 'Edit', 'sm', a.id)] : []) }; }, heads = ['Asset', 'Type', 'With', 'Status'].concat(all ? [''] : []);
      return '<section class="panel"><div class="row between"><h2>' + (all ? 'Company assets' : 'Assets you hold') + '</h2>' + (all ? btn('asset', 'Add asset', 'main sm', '', 'plus') : '') + '</div>' + table(heads, V.assets.map(row), all ? 'No assets registered yet.' : 'You hold no company assets.') + (all ? '' : '<p class="small mute" style="margin-top:.75rem">Something missing or wrong? Tell HR.</p>') + '</section>';
    },
    'hr/people': function () { return '<section class="panel">' + people() + '</section>'; },
    'hr/all': function () { return allPanel(['leave', 'medical', 'trip']); },

    'finance/mine': function () { return '<section class="panel"><div class="row between"><h2>My submissions</h2>' + (V.mores ? outBtn('finance', 'New submission', 'main sm') : btn('finance', 'New submission', 'main sm', '', 'plus')) + '</div>' + reqTable(mine('finance'), 'No submissions yet.') + '</section>'; },
    'finance/all': function () { return allPanel(['finance', 'medical', 'budget', 'trip']); },
    'finance/pay': function () {
      var l = V.requests.filter(function (r) { return r.canPay; }), t = l.reduce(function (n, r) { return n + r.amount; }, 0);
      var back = V.requests.filter(function (r) { return r.canSettle; });
      return '<div class="stackv">' + (back.length ? '<section class="panel"><div class="row"><h2>Trips back with real costs</h2></div>' + table(['Trip', 'From', '#Estimate', '#Real cost', ''], back.map(function (r) { return { c: ['<strong>' + esc(r.title) + '</strong><div class="small mute">' + esc(r.id) + '</div>', esc(person(r.owner).name), rp(r.amount), rp(r.settle.amount), btn('req', 'Review', 'sm', r.id)] }; }), '') + '</section>' : '') + '<section class="panel"><div class="row between"><h2>Approved, not yet paid</h2><strong>' + rp(t) + '</strong></div>' + table(['Request', 'From', 'Needed by', '#Amount', ''], l.map(function (r) { return { c: ['<button type="button" class="link" data-a="req" data-v="' + esc(r.id) + '">' + esc(r.title) + '</button><div class="small mute">' + esc(r.id) + '</div>', esc(person(r.owner).name), day(r.start), rp(r.amount), btn('paid', 'Mark paid', 'sm', r.id)] }; }), 'Nothing to pay.') + '</section></div>';
    },
    'finance/payroll': function () {
      if (!V.payruns) return hidden();
      var edit = V.me.access.payroll === 'admin';
      return '<section class="panel"><div class="row between"><h2>Payroll</h2>' + (edit ? btn('payroll', 'Prepare a month', 'main sm', '', 'plus') : '') + '</div>' + table(['Month', '#People', '#Total', 'Prepared by', 'Status', ''], V.payruns.map(function (x) { return { c: ['<strong>' + month(x.period) + '</strong>', x.slips.length, rp(x.total), esc(person(x.by).name), pill(x.status), btn('run', x.canDecide ? 'Review' : 'Open', x.canDecide ? 'main sm' : 'sm', x.id)] }; }), 'No payroll yet.') +
        '<p class="small mute" style="margin-top:.75rem">One person prepares it and a different person approves it. Employees see their own payslip once it is paid. This app does not work out PPh 21 or BPJS: paste the final figures.</p></section>';
    },

    'project/list': function () { return cards('project', 'You are not on a project yet.'); },
    'initiative/list': function () { return '<p class="mute" style="margin-bottom:1rem">Only the Research and Creative teams run these, for Mores itself. Each has its own budget, set item by item.</p>' + cards('initiative', 'You are not on an initiative yet.'); },
    'initiative/items': function () {
      return '<div class="stackv">' + kinds('initiative').filter(function (p) { return p.money && live(p) && p.status !== 'Closed'; }).map(function (p) {
        var m = p.money; return '<section class="panel"><div class="row between"><div><h2><button type="button" class="link" data-a="project" data-v="' + esc(p.id) + '">' + esc(p.name) + '</button></h2><span class="small mute">' + esc(teamName(p.division) + ', managed by ' + person(p.lead).name) + '</span></div>' + (p.canBudget && !m.budgetPending ? btn('budget', m.planned ? 'Revise budget' : 'Set budget', 'main sm', p.id, 'plus') : m.budgetPending ? pill('Budget in approval') : '') + '</div>' + itemTable(p) + '</section>';
      }).join('') + '</div>';
    },

    'approvals/queue': function () {
      var q = queue(), runs = payWait();
      return '<div class="stackv">' + (V.mores ? '<p class="note">Finance submissions are signed in the Mores finance app. Everything else is signed here.</p>' : '') + kindFilter(q.concat(runs.length ? [{ type: 'payroll' }] : [])) + (!S.kind || S.kind === 'Payroll' ? runs.map(function (x) { return '<article class="panel appr">' + av(person(x.by), 'lg') + '<div class="grow"><h2>Payroll, ' + month(x.period) + '</h2><p class="mute">' + esc(person(x.by).name) + ', ' + plural(x.slips.length, 'payslip') + '</p></div><div class="ask"><b>' + rp(x.total) + '</b>' + btn('run', 'Review and sign', 'main', x.id) + '</div></article>'; }).join('') : '') +
        q.filter(ofKind).map(function (r) { return askCard(r, true); }).join('') + (q.length || runs.length ? '' : '<section class="panel">' + empty('All caught up. New requests for you appear here.') + '</section>') + '</div>';
    },
    'approvals/open': function () { var l = V.requests.filter(function (r) { return r.status === 'Pending'; }); return '<div class="stackv"><p class="mute">Everything still waiting that you may open, and who it is with.</p>' + kindFilter(l) + (l.filter(ofKind).map(function (r) { return askCard(r, r.canDecide); }).join('') || '<section class="panel">' + empty('Nothing is pending.') + '</section>') + '</div>'; },
    'approvals/done': function () { return '<section class="panel">' + reqTable(V.requests.filter(byMe), 'You have not signed anything yet.', true) + '</section>'; },

    'jobs/list': function () {
      var l = V.jobs; return '<div class="stackv"><p class="mute">' + (V.me.bod ? 'Hand a new project, a new initiative or a running project to a project manager. Your signature opens it, so it does not go to the admin again.' : 'Work the BOD handed to you. Once you accept, you are its project manager and you send the budget.') + '</p>' +
        (l.length ? '<div class="pgrid" style="grid-template-columns:repeat(auto-fill,minmax(20rem,1fr))">' + l.map(jobCard).join('') + '</div>' : '<section class="panel">' + empty('No job orders yet.') + '</section>') + '</div>';
    },

    'project/office': function () { return '<p class="mute" style="margin-bottom:1rem">Yearly or quarterly budgets for running the office. They follow the same approval as a project budget.</p>' + cards('office', 'No office budgets yet.'); },
    'project/tasks': function () {
      var S3 = [['', 'Everyone'], ['1', 'Mine'], ['0', 'Not taken']], here = V.tasks.filter(function (t) { return (!S.project ? !S.tp || t.projectId === S.tp : t.projectId === S.project) && (!S.own || (S.own === '1' ? t.assignee === V.me.id : !t.assignee)); }), own = V.projects.filter(function (p) { return V.tasks.some(function (t) { return t.projectId === p.id; }); });
      return '<div class="row between" style="margin-bottom:1rem"><div class="row"><div class="tabs" style="margin:0">' + S3.map(function (x) { return '<button type="button" data-a="own" data-v="' + x[0] + '"' + ((S.own || '') === x[0] ? ' aria-current="true"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>' + (S.project ? '' : '<select id="k-p" aria-label="Project" style="width:auto;max-width:16rem">' + opt([{ v: '', t: 'All projects' }].concat(own.map(function (p) { return { v: p.id, t: p.name }; })), S.tp) + '</select>') + '</div>' + btn('task', 'Add task', 'main', 'new:' + (S.project || S.tp), 'plus') + '</div>' +
        '<div class="board">' + V.lists.task.map(function (st, i) {
          var l = here.filter(function (t) { return t.status === st; }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; }), more = l.length - 20, slow = l.filter(late).length;
          if (st === 'Done') l.sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; });
          return '<section class="col c' + i + '" data-col="' + st + '" aria-label="' + st + '"><header class="row between"><h3>' + st + '</h3><span class="row" style="gap:.375rem">' + (slow ? '<span class="tag p-bad">' + slow + ' late</span>' : '') + '<span class="tag">' + l.length + '</span></span></header><div class="stack2">' + (l.slice(0, 20).map(function (t) { return taskCard(t, i); }).join('') || '<p class="mute small drophere">Drop a card here.</p>') + (more > 0 ? '<p class="mute small">And ' + more + ' more.</p>' : '') + '</div></section>';
        }).join('') + '</div><p class="small mute" style="margin-top:.75rem">Drag a card to move it, or use its arrows. On a phone, hold the card first.</p>';
    },
    'project/agenda': function () {
      var next = V.meetings.filter(function (m) { return m.date >= V.today && m.status === 'Planned'; }), old = V.meetings.filter(function (m) { return next.indexOf(m) < 0; }).reverse();
      return '<div class="stackv">' + agenda('') + '<section class="panel"><div class="row between"><h2>Coming up</h2>' + btn('meeting', 'Plan a meeting', 'main sm', '', 'plus') + '</div>' + (next.map(meetLine).join('') || empty('No meetings planned.')) + '</section>' + (old.length ? '<section class="panel"><div class="row"><h2>Earlier</h2></div>' + old.slice(0, 20).map(meetLine).join('') + '</section>' : '') + '</div>';
    },
    'project/setup': function () {
      return '<section class="panel"><div class="row"><h2>In the Mores project list, no team or budget here yet</h2></div>' + table(['Project', 'Client', 'Desk', 'Status', ''], (V.mores.projects || []).map(function (p) { return { c: ['<strong>' + esc(p.name) + '</strong><div class="small mute">' + esc(p.id) + '</div>', esc(p.client), esc(p.desk), esc(p.status), btn('editProject', 'Set up', 'sm', 'new:' + p.id)] }; }), 'Every open project is set up.') + '</section>';
    },
    'project/about': function () { var p = proj(); return '<div class="stackv"><div class="two">' + details(p) + crew(p) + '</div><p class="note small">Progress, budget and spending are open to the project manager, the division lead, finance, the admin and the BOD.</p></div>'; },
    'project/overview': function () {
      var p = proj(), m = p.money;
      var left = m.planned - m.spent, client = p.kind === 'project';
      return '<div class="stackv">' + (live(p) ? '' : '<p class="note warn">Waiting for the admin. Budget, spending and tasks open once it is approved.</p>') + '<div class="cards4">' + metric('mint', 'project/budget', 'Approved budget', rps(m.planned), m.budgetPending ? 'New version waiting for approval' : m.planned ? plural(m.budget.length, 'line') : 'Not set yet', '') + metric('peach', 'project/spending', 'Used', m.planned ? share(p) + '%' : rps(m.spent), m.planned ? rps(m.spent) + (m.waiting ? ', ' + rps(m.waiting) + ' more waiting' : '') : 'No budget to compare', bar(m.spent, m.planned, m.waiting)) + metric('lilac', 'project/budget', left < 0 ? 'Over budget' : 'Remaining', m.planned ? rps(Math.abs(left)) : 'None', m.planned ? 'of the approved budget' : 'Send a budget first', '') +
        (client ? metric('sky', 'project/billing', 'Collected', rps(got(m)), 'of ' + rps(m.value) + ' contract', bar(got(m), m.value)) : metric('sky', '', 'Progress', p.progress + '%', 'Ends ' + day(p.end, 1), bar(p.progress, 100))) + '</div>' +
        (live(p) ? '<div class="two"><section class="panel"><div class="row"><h2>' + (client ? 'Billing and cost per month' : 'Cost per month') + '</h2></div>' + monthChart([p], span12([p])) + '</section><section class="panel"><div class="row between"><h2>Budget per item</h2></div>' + budgetKey() + itemBars(p) + '</section></div>' : '') + '<div class="two">' + details(p) + crew(p) + '</div></div>';
    },
    'project/budget': function () {
      var p = proj(), m = p.money; if (!m) return hidden();
      if (!live(p)) return '<section class="panel">' + empty('A budget can be sent once the project is approved.') + '</section>';
      var by = V.lists.budget.map(function (c, i) { return { c: c, i: Math.min(i, 5), n: m.budget.reduce(function (n, l) { return n + (l.category === c ? l.amount : 0); }, 0) }; }).filter(function (x) { return x.n; });
      return '<section class="panel"><div class="row between"><h2>Budget' + (m.planned ? ', ' + rp(m.planned) : '') + '</h2>' + (p.canBudget && !m.budgetPending ? btn('budget', m.planned ? 'Revise budget' : 'Create budget', 'main sm', p.id, 'plus') : '') + '</div>' +
        (m.budgetPending ? '<p class="note warn">A budget is waiting for approval. It takes effect once finance and the BOD have signed.</p><br>' : '') + (!p.canBudget && !m.budgetPending ? '<p class="small mute" style="margin-bottom:1rem">Only the project manager, ' + esc(person(p.lead).name) + ', can set this budget.</p>' : '') +
        (by.length ? '<div class="seg">' + by.map(function (x) { return '<i class="k' + x.i + '" style="flex:' + x.n + '" title="' + esc(x.c + ': ' + rp(x.n)) + '"></i>'; }).join('') + '</div><div class="row" style="gap:.5rem 1.25rem;margin-bottom:1rem">' + by.map(function (x) { return '<span class="row" style="gap:.4rem"><span class="key k' + x.i + '"></span>' + esc(x.c) + ' <strong>' + Math.round(x.n / m.planned * 100) + '%</strong></span>'; }).join('') + '</div>' : '') +
        itemTable(p) + '</section>';
    },
    'project/spending': function () {
      var p = proj(), m = p.money; if (!m) return hidden();
      var left = m.planned - m.spent;
      return '<section class="panel"><div class="row between"><h2>Spending, ' + rp(m.spent) + '</h2>' + (p.mine && p.status !== 'Closed' ? V.mores ? outBtn('finance', 'New submission', 'main sm') : btn('finance', 'New submission', 'main sm', p.id, 'plus') : '') + '</div><p class="mute">' + (m.planned ? (left < 0 ? 'Over budget by ' + rp(-left) : rp(left) + ' of the budget is left') : 'No approved budget to compare against') + (m.waiting ? ', with ' + rp(m.waiting) + ' more waiting for approval' : '') + '.</p>' + bar(m.spent, m.planned, m.waiting) + '<br>' +
        table(['Item', 'From', 'Type', '#Amount', 'Status'], m.spending.map(function (r) { return { c: [esc(r.title) + '<div class="small mute">' + esc(r.id) + '</div>', esc(person(r.owner).name), esc(r.category), rp(r.amount), pill(r.status)] }; }), m.closed && m.closed.count ? 'You cannot open the submissions behind this total.' : 'Nothing spent yet. Submissions in The Financier that name this project appear here.') + (m.closed && m.closed.count && m.spending.length ? '<p class="small mute" style="margin-top:.75rem">The total also includes ' + plural(m.closed.count, 'item') + ' worth ' + rp(m.closed.amount) + ' that you cannot open.</p>' : '') + '</section>';
    },
    'project/billing': function () {
      var p = proj(), m = p.money; if (!m) return hidden();
      var can = p.canEdit || V.me.access.finance !== 'user';
      return '<section class="panel"><div class="row between"><h2>Billing, ' + rp(got(m)) + ' collected</h2>' + (can ? btn('invoice', 'Add invoice', 'main sm', '', 'plus') : '') + '</div>' + table(['Invoice', 'Due', '#Amount', 'Status', ''], m.invoices.map(function (i) { return { c: [esc(i.label) + '<div class="small mute">' + esc(i.id) + '</div>', day(i.due, 1) + (i.status !== 'Paid' && i.due < V.today ? ' <span class="p-bad small">Overdue</span>' : ''), rp(i.amount), pill(i.status), can ? btn('invoice', 'Edit', 'sm', i.id) : ''] }; }), 'No invoices planned yet.') + '</section>';
    },

    'report/me': function () {
      var m = V.me, p = V.projects.filter(function (p) { return p.mine; }), y = V.today.slice(0, 4);
      return '<div class="stackv"><div class="cards4" style="grid-template-columns:repeat(auto-fit,minmax(14rem,1fr))">' + (V.mores ? tile('lilac', 'cuti', 'Leave allowance', 'See balance', 'Kept in the Mores App') + tile('mint', 'medical', 'Medical allowance', 'See balance', 'Kept in the Mores App') : metric('lilac', 'hr/leave', 'Leave allowance left', m.leave.left + ' days', m.leave.used + ' of ' + m.leave.quota + ' used in ' + y, bar(m.leave.used, m.leave.quota, m.leave.held)) + metric('mint', 'hr/medical', 'Medical allowance left', rp(m.medical.left), rp(m.medical.used) + ' used in ' + y, bar(m.medical.used, m.medical.quota, m.medical.held))) + metric('sky', 'project/list', 'Projects you handle', p.length, p.filter(function (x) { return x.lead === m.id; }).length + ' as project manager', '') + '</div>' +
        handled(p) + (p.some(function (x) { return x.money && live(x); }) ? '<section class="panel"><div class="row between"><h2>Billing and cost per month</h2>' + btn('go', 'Full report', 'sm', 'report/projects') + '</div>' + monthChart(p.filter(function (x) { return x.money && live(x); }), span12(p.filter(function (x) { return x.money && live(x); }))) + '</section>' : '') +
        '<section class="panel"><div class="row between"><h2>All your requests</h2>' + btn('csvMe', 'Download CSV', 'sm', '', 'down') + '</div>' + reqTable(mine(), 'Nothing filed yet.') + '</section></div>';
    },
    'report/projects': function () {
      var all = dash().filter(live), l = scoped(all), w = span12(l), one = l.length === 1 && l[0], b = budgetOf(l), u = spentOf(l), wait = add(l, function (p) { return p.money.waiting; }), max = Math.max.apply(null, l.map(full).concat(1)), inv = [], years = {};
      all.forEach(function (p) { Object.keys(p.money.months).concat(p.money.invoices.map(function (i) { return i.due; })).forEach(function (m) { if (m) years[m.slice(0, 4)] = 1; }); });
      l.forEach(function (p) { inv = inv.concat(p.money.invoices); }); var paid = got({ invoices: inv }), due = add(inv, function (i) { return i.amount; });
      return '<div class="stackv"><div class="filters"><select id="r-scope" aria-label="Show">' + opt([{ v: '', t: 'All projects and initiatives' }], S.rs) + '<optgroup label="Division">' + opt(V.teams.filter(function (t) { return all.some(function (p) { return p.division === t.id; }); }).map(function (t) { return { v: 'd:' + t.id, t: t.name }; }), S.rs) + '</optgroup><optgroup label="One project">' + opt(all.map(function (p) { return { v: 'p:' + p.id, t: p.name }; }), S.rs) + '</optgroup></select><select id="r-when" aria-label="Months">' + opt([{ v: '', t: 'Around this month' }].concat(Object.keys(years).sort().reverse()), S.rw) + '</select>' + btn('csvMonth', 'Monthly CSV', '', '', 'down') + btn('csvBud', 'Budget CSV', '', '', 'down') + '</div>' +
        '<div class="cards4">' + metric('sky', '', 'Collected', rps(paid), due ? 'of ' + rps(due) + ' in invoices' : 'No invoices here', due ? bar(paid, due) : '') + metric('peach', '', 'Cost so far', rps(u), b ? Math.round(u / b * 100) + '% of the budget' : 'No approved budget', b ? bar(u, b, wait) : '') + metric('mint', '', b - u < 0 ? 'Over budget' : 'Budget remaining', rps(Math.abs(b - u)), 'of ' + rps(b) + ' approved', '') + metric('lilac', '', 'Waiting for approval', rps(wait), 'Leaves ' + rps(b - u - wait) + ' if all is approved', '') + '</div>' +
        '<section class="panel"><div class="row between"><h2>Billing and cost per month</h2><span class="small mute">' + month(w[0]) + ' to ' + month(w[w.length - 1]) + '</span></div>' + monthChart(l, w) + '</section>' +
        '<section class="panel"><div class="row between"><h2>' + (one ? 'Budget per item' : 'Budget per project, with its items') + '</h2>' + budgetKey() + '</div>' + (l.map(function (p) { return projectBars(p, max, l.length < 3); }).join('') || empty('No projects here yet.')) + '<p class="small mute" style="margin-top:.75rem">Only approved budgets count. A longer bar is a bigger budget. Open a project to see every item.</p></section></div>';
    },
    'report/transactions': function () { return transactions('Transactions'); },
    'report/company': function () {
      if (!V.company) return hidden();
      if (V.mores) return '<section class="panel"><div class="row between"><h2>Projects per person</h2>' + (V.me.can.exportCompany ? btn('csvAll', 'Download CSV', 'sm', '', 'down') : '') + '</div>' + table(['Person', 'Team', '#Projects'], V.company.map(function (c) { var u = person(c.id); return { c: [esc(u.name), esc(teamName(u.team)), c.projects] }; }), 'Nobody here yet.') + '<p class="small mute" style="margin-top:.75rem">Leave and medical totals are in the Mores App under Laporan.</p></section>';
      return '<section class="panel"><div class="row between"><h2>Allowances in ' + V.today.slice(0, 4) + '</h2>' + (V.me.can.exportCompany ? btn('csvAll', 'Download CSV', 'sm', '', 'down') : '') + '</div>' + table(['Person', 'Off days used', 'Medical used', '#Projects'], V.company.map(function (c) { var u = person(c.id); return { c: ['<span class="row" style="flex-wrap:nowrap">' + av(u) + '<span><strong>' + esc(u.name) + '</strong><div class="small mute">' + esc(teamName(u.team)) + '</div></span></span>', '<div style="min-width:9rem">' + c.leave.used + ' of ' + c.leave.quota + ' days' + bar(c.leave.used, c.leave.quota, c.leave.held) + '</div>', '<div style="min-width:9rem">' + rps(c.medical.used) + ' of ' + rps(c.medical.quota) + bar(c.medical.used, c.medical.quota, c.medical.held) + '</div>', c.projects] }; }), 'Nobody here yet.') + '</section>';
    },

    'settings/look': function () {
      var p = prefs(), pick = function (k, list) { return '<div class="radio">' + list.map(function (o) { return '<button type="button" data-a="pref" data-v="' + k + ':' + o[0] + '" aria-pressed="' + (p[k] === o[0]) + '"' + (o[2] ? ' style="font-size:' + o[2] + 'px"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>'; };
      return '<section class="panel stackv"><h2>Theme</h2>' + pick('theme', [['light', 'Light'], ['dark', 'Dark']]) + '<h2>Language</h2>' + pick('lang', [['id', 'Bahasa Indonesia'], ['en', 'English']]) + '<h2>Font size</h2>' + pick('size', [['small', 'Small', 14], ['normal', 'Normal', 16], ['large', 'Large', 18], ['xlarge', 'Extra large', 20]]) + '<p class="mute small">Saved to your account, so it follows you to any computer.</p></section>';
    },
    'settings/back': function () {
      var b = V.background || {}, names = { lagoon: 'Lagoon', dusk: 'Dusk', aurora: 'Aurora', ember: 'Ember', mist: 'Mist', graphite: 'Graphite' };
      return '<section class="panel stackv"><div><h2>App background</h2><p class="mute">Your choice applies to everyone right away.</p></div><div class="walls">' + V.lists.backgrounds.map(function (k) { return '<button type="button" data-a="wall" data-v="' + k + '" aria-pressed="' + (b.id === k) + '"><i class="wall" data-wall="' + k + '"></i>' + names[k] + '</button>'; }).join('') + (b.id === 'custom' ? '<button type="button" aria-pressed="true"><i class="wall" data-wall="custom"></i>Your picture</button>' : '') + '</div>' +
        '<label class="drop">' + icon('file') + '<span class="grow"><strong>Upload your own picture</strong><small class="mute">JPG or PNG. A calm picture is the easiest to read on.</small></span><input type="file" id="wallfile" accept=".jpg,.jpeg,.png"></label><p class="err" role="alert"></p></section>';
    },
    'settings/cal': function () {
      var l = V.rules.calendars.slice(); while (l.length < 5) l.push({ id: '', name: '' });
      return '<section class="panel"><form data-f="cal" class="stackv"><div><h2>Company calendar</h2><p class="mute">These Google calendars show in the agenda of everyone who can open this app. Share each one with the account that runs the app first.</p></div>' + l.map(function (c, i) { return '<div class="fgrid" data-cal><label class="f"><span>Name</span><input data-k="name" value="' + esc(c.name) + '" maxlength="60"></label><label class="f"><span>Calendar ID</span><input data-k="id" value="' + esc(c.id) + '" placeholder="...@group.calendar.google.com"></label></div>'; }).join('') +
        '<label class="f"><span>Add meetings planned here to</span><select id="c-out">' + opt([{ v: '', t: 'No calendar' }].concat(V.rules.calendars.map(function (c) { return { v: c.id, t: c.name }; })), V.rules.calendarOut) + '</select><small class="mute">Everyone who can open that calendar will see the meeting title and place. Nobody gets an invitation from it.</small></label><p class="mute small">Find the ID in Google Calendar: Settings, choose the calendar, then Integrate calendar.</p><p class="err" role="alert"></p><div><button class="btn main">Save calendars</button></div></form></section>';
    },
    'settings/roles': function () {
      return '<section class="panel"><div class="row between"><h2>People and roles</h2><div class="row">' + (V.mores && V.mores.toImport ? btn('importPeople', 'Add ' + V.mores.toImport + ' from Mores', 'sm') : '') + btn('user', 'Add person', 'main sm', '', 'plus') + '</div></div>' +
        '<div class="filters"><input id="p-q" type="search" placeholder="Search name or email" aria-label="Search people" value="' + esc(S.pq) + '"><select id="p-t" aria-label="Team">' + opt([{ v: '', t: 'All teams' }].concat(V.teams.map(function (t) { return { v: t.id, t: t.name }; })), S.pt) + '</select></div><div id="rlist">' + roleList() + '</div><p class="small mute">Click a person to change them. A role that is not shown is User.</p></section>';
    },
    'settings/flow': function () {
      var who = { hr: ['File own leave, claims and trips', 'Sign for HR, manage assets', 'Also set leave days, allowances and holidays'], payroll: ['Own payslips only', 'See salaries and approve payroll', 'Also prepare payroll and mark it paid'], finance: ['File and follow own submissions', 'Sign for finance: budgets, funds, reimbursements', 'Also mark paid, settle trips and set the BOD limit'], project: ['See own projects', 'See every project and its budget', 'Same as Approval'], report: ['Own report', 'Company report', 'Also download the company report'], settings: ['Theme, language and font size', 'Also read the activity log', 'People, roles, teams, background, calendar and rules. Signs new projects and reviews every transaction'] };
      if (V.mores) { who.hr = ['Opened in the Mores App', 'Opened in the Mores App', 'Opened in the Mores App']; who.finance = ['See own submissions', 'Also sign project budgets', 'Same as Approval']; }
      var lim = rp(V.rules.oneBodUpTo), chain = [['Off days', 'Project manager, HR, then one BOD. In the HQ Team or without a project: one level up, HR, then one BOD'], ['Medical reimbursement', 'HR, then finance'], ['Fund requests, reimbursements, vendor payments', 'Finance manager, then one BOD up to ' + lim + ', two BOD above it. Never more than what is left on the budget item'], ['Project, initiative and office budgets', 'Sent by the project manager only. Finance manager, then one BOD up to ' + lim + ', two BOD above it'], ['Business trip', 'HR, finance manager, then the BOD with the same limit'], ['New project or initiative', 'Admin'], ['Job order from the BOD', 'The BOD member who gives it. The project manager accepts it, and it does not go to the admin'], ['Payroll', 'Anyone with a payroll role, except the person who prepared it']];
      return '<div class="stackv"><section class="panel"><div class="row"><h2>Who signs what</h2></div>' + table(['Request', 'Signatures, in order'], chain.map(function (c) { return { c: ['<strong>' + c[0] + '</strong>', c[1]] }; }), '') + '<p class="small mute" style="margin-top:.75rem">Nobody signs their own request or signs twice. When the only holder of a role is the requester, a BOD member signs that step.</p></section>' +
        '<section class="panel"><div class="row"><h2>What each role can do</h2></div>' + (V.mores ? '<p class="mute">Who signs or sees finance submissions is still set in the Mores finance app. Roles here cannot widen it.</p>' : '') + table(['Menu', 'User', 'Approval', 'Admin'], V.lists.items.map(function (m) { return { c: ['<strong>' + lab(m) + '</strong>'].concat(who[m]) }; }), '') + '</section></div>';
    },
    'settings/teams': function () {
      var act = [{ v: '', t: 'Nobody yet' }].concat(folk());
      return '<form data-f="teams" class="stackv"><p class="mute">Write levels from lowest to highest, separated by commas. The level above signs leave. A division lead can open every project dashboard in the division.</p><div class="pgrid" style="grid-template-columns:repeat(auto-fill,minmax(19rem,1fr))">' + V.teams.concat({ id: '', name: '', levels: [], adds: [], lead: '' }).map(function (t, i) {
        var n = V.people.filter(function (p) { return p.team === t.id && !p.bod; }).length;
        return '<section class="pcard" data-team="' + esc(t.id) + '"><div class="row between"><h2>' + (t.id ? '<span class="key k' + Math.min(i, 5) + '"></span>' : '') + esc(t.name || 'Add team') + '</h2><span class="mute small">' + (t.id ? plural(n, 'member') : '') + '</span></div><label class="f"><span>Name</span><input data-k="name" value="' + esc(t.name) + '"></label><label class="f"><span>Levels, lowest first</span><input data-k="levels" value="' + esc((t.levels || []).join(', ')) + '"></label><label class="f"><span>Division lead</span><select data-k="lead">' + opt(act, t.lead) + '</select></label><div><span class="small mute">May propose</span>' + [['project', 'Client projects'], ['initiative', 'Initiatives'], ['office', 'Office budgets']].filter(function (k) { return k[0] !== 'initiative' || V.lists.initiativeTeams.indexOf(t.id) >= 0; }).map(function (k) { return '<label class="check"><input type="checkbox" value="' + k[0] + '"' + ((t.adds || []).indexOf(k[0]) >= 0 ? ' checked' : '') + '> ' + k[1] + '</label>'; }).join('') + '</div></section>';
      }).join('') + '</div><p class="mute small">Clear the name to delete a team without members. Initiatives are only for Research and Creative.</p><p class="err"></p><div><button class="btn main">Save teams</button></div></form>';
    },
    'settings/rules': function () {
      var r = V.rules, a = V.me.access, f = function (k, t, v, hint, x) { return '<label class="f"><span>' + t + '</span><input id="r-' + k + '" name="' + k + '" value="' + esc(v) + '" ' + (x || '') + '><small class="mute">' + hint + '</small></label>'; };
      return '<section class="panel"><form data-f="rules" class="stackv" style="max-width:40rem">' + (V.mores ? '<p class="note">Human Resource and Financier rules start once this app replaces the Mores App. Set them before that day.</p>' : '') + (a.hr === 'admin' ? '<h2>Human Resource</h2><div class="fgrid">' + f('leaveQuota', 'Leave days per year', r.leaveQuota, 'In days, unless a person has their own number', 'inputmode="numeric"') + f('medicalQuota', 'Medical allowance per year', money(r.medicalQuota), 'In rupiah', 'inputmode="numeric" data-money') + '</div><label class="f"><span>Holidays and joint leave</span><textarea id="r-holidays" name="holidays" placeholder="2027-01-01">' + esc(r.holidays.join('\n')) + '</textarea><small class="mute">One date per line, like 2027-01-01. These days do not count as leave.</small></label>' : '') +
        (a.finance === 'admin' ? '<h2>The Financier</h2>' + f('oneBodUpTo', 'One BOD is enough up to', money(r.oneBodUpTo), 'In rupiah. Above this, two BOD members sign.', 'inputmode="numeric" data-money') : '') +
        (a.settings === 'admin' ? '<h2>Email</h2><label class="check"><input type="checkbox" id="r-mail" name="emailNotices"' + (r.emailNotices ? ' checked' : '') + '> Email approvers and requesters when something changes</label>' + (LIVE ? '' : '<p class="mute small">This demo never sends email.</p>') : '') + '<p class="err"></p><div><button class="btn main">Save rules</button></div></form></section>';
    },
    'settings/log': function () {
      return V.audit ? '<section class="panel"><div class="row"><h2>Activity log</h2></div>' + table(['When', 'Who', 'Action', 'Details'], V.audit.map(function (a) { return { c: [when(a.at), esc(person(a.by).name), '<span>' + esc(a.action) + '</span>' + (a.target ? ' <span class="mute">' + esc(a.target) + '</span>' : ''), esc(a.detail)] }; }), 'Nothing yet.') + '</section>' : hidden();
    }
  };
  /** Everyone on one screen: a small card each, with only the roles above User. */
  function roleList() {
    var q = S.pq.trim().toLowerCase(), short = { hr: 'HR', finance: 'Finance', project: 'Project', report: 'Report', settings: 'Settings', payroll: 'Payroll' }, l = V.people.filter(function (u) { return (!q || (u.name + ' ' + u.id).toLowerCase().indexOf(q) >= 0) && (!S.pt || u.team === S.pt); });
    return l.length ? '<div class="folk">' + l.map(function (u) {
      var tags = (u.bod ? '<span class="tag">BOD</span>' : '') + V.lists.items.filter(function (m) { return (u.access[m] || 'user') !== 'user'; }).map(function (m) { return '<span class="tag ' + u.access[m] + '">' + short[m] + ' ' + (u.access[m] === 'admin' ? 'Admin' : 'Approval') + '</span>'; }).join('');
      return '<button type="button" data-a="user" data-v="' + esc(u.id) + '"' + (u.active ? '' : ' class="off"') + '>' + av(u) + '<span class="grow"><strong>' + esc(u.name) + '</strong><span class="small ' + (u.bod || u.level ? 'mute' : 'p-wait') + '">' + (u.bod ? 'BOD' : esc(teamName(u.team).replace(/ Team$/, '')) + ', ' + esc(u.level || 'no level yet')) + (u.active ? '' : ', blocked') + '</span>' + (tags ? '<span class="tags">' + tags + '</span>' : '') + '</span></button>';
    }).join('') + '</div>' : empty('Nobody matches those filters.');
  }

  // ---------- tasks and meetings ----------
  function taskCard(t, i) {
    var p = V.projects.filter(function (x) { return x.id === t.projectId; })[0], L = V.lists.task, step = function (n, ic) { return L[n] && t.canEdit ? '<button type="button" class="orb sm" data-a="move" data-v="' + esc(t.id + '|' + L[n]) + '" aria-label="Move to ' + L[n] + '" title="Move to ' + L[n] + '">' + icon(ic) + '</button>' : ''; };
    return '<article class="pcard task' + (t.canEdit ? ' can' : '') + '" data-task="' + esc(t.id) + '"><button type="button" class="link" data-a="openTask" data-v="' + esc(t.id) + '">' + esc(t.title) + '</button><span class="small mute">' + esc(p ? p.name : t.projectId || 'No project') + '</span>' + (t.due || t.comments.length ? '<span class="row between small"><span class="' + (late(t) ? 'p-bad' : 'mute') + '">' + (t.due ? (late(t) ? 'Late, ' : 'Due ') + day(t.due) : '') + '</span>' + (t.comments.length ? '<span class="mute">' + plural(t.comments.length, 'comment') + '</span>' : '') + '</span>' : '') +
      '<span class="row between">' + (t.assignee ? '<span class="row small" style="gap:.4rem">' + av(person(t.assignee), 'sm') + '<span>' + esc(person(t.assignee).name.split(' ')[0]) + '</span></span>' : t.canTake ? btn('take', 'Take this task', 'main sm', t.id) : '<span class="small mute">Not taken</span>') + '<span class="row" style="gap:.25rem">' + step(i - 1, 'back') + step(i + 1, 'next') + '</span></span></article>';
  }
  function late(t) { return t.due && t.due < V.today && t.status !== 'Done'; }
  function here(m) { return m.present.indexOf(V.me.id) >= 0; }
  function meetLine(m) {
    var today = m.date === V.today && m.status !== 'Cancelled';
    return '<div class="line"><span class="date"><b>' + Number(m.date.slice(8)) + '</b>' + day(m.date).split(' ')[1] + '</span><span class="grow"><button type="button" class="link" data-a="openMeeting" data-v="' + esc(m.id) + '"><strong>' + esc(m.title) + '</strong></button><span class="small mute meta">' + esc(m.time) + (m.place ? ', ' + esc(/^https:/.test(m.place) ? 'online' : m.place) : '') + '</span></span>' + cluster([m.host].concat(m.invited), 3) + (m.status === 'Cancelled' ? pill('Cancelled') : here(m) ? pill('Present').replace('p-off', 'p-ok') : today ? btn('openMeeting', 'Check in', 'main sm', m.id) : m.status === 'Done' ? pill('Done') : '') + '</div>';
  }
  function myDay() {
    var t = V.tasks.filter(function (x) { return x.assignee === V.me.id && x.status !== 'Done'; }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; }), free = V.tasks.filter(function (x) { return x.canTake; }), li = function (x) { return '<div class="line"><span class="grow"><button type="button" class="link" data-a="openTask" data-v="' + esc(x.id) + '"><strong>' + esc(x.title) + '</strong></button><span class="small ' + (late(x) ? 'p-bad' : 'mute') + '" style="display:block">' + (x.due ? (late(x) ? 'Late, was due ' : 'Due ') + day(x.due) : 'No due date') + '</span></span>' + (x.canTake ? btn('take', 'Take this task', 'sm', x.id) : pill(x.status)) + '</div>'; };
    return '<div class="' + (free.length ? 'two' : '') + '"><section class="panel"><div class="row between"><h2>Your tasks</h2>' + btn('go', 'Kanban board', 'sm', 'project/tasks') + '</div>' + (t.slice(0, 4).map(li).join('') || empty('No open tasks.')) + '</section>' + (free.length ? '<section class="panel"><div class="row"><h2>Tasks nobody has taken</h2></div>' + free.slice(0, 4).map(li).join('') + '</section>' : '') + '</div>';
  }

  // ---------- agenda: meetings planned here plus the company calendars ----------
  var CAL = {};
  /** On the first dashboard someone sees, on their own dashboard, and in the Agenda tab. */
  function agenda(tab) {
    if (tab && tab !== 'me' && TABS.dashboard()[0][0] !== tab) return '';
    var from = S.from || V.today;
    return '<section class="panel agenda"><div class="row between"><h2>Agenda</h2><div class="row">' + (from === V.today ? '' : btn('week', 'Today', 'sm', '0')) + '<div class="row" style="gap:.25rem"><button type="button" class="orb sm" data-a="week" data-v="-7" aria-label="Previous week">' + icon('back') + '</button><strong class="small" style="min-width:8.5rem;text-align:center">' + span(from, Core.addDays(from, 6)) + '</strong><button type="button" class="orb sm" data-a="week" data-v="7" aria-label="Next week">' + icon('next') + '</button></div>' + (V.mores ? '' : btn('meeting', 'Plan a meeting', 'sm', '', 'plus')) + '</div></div><div id="cal">' + week(from) + '</div></section>';
  }
  function eventsOn(d) {
    var c = CAL[S.from || V.today], M = (V.meetings || []).filter(function (m) { return m.date === d && m.status !== 'Cancelled'; }).map(function (m) { return { time: m.time, title: m.title, a: 'openMeeting', v: m.id, k: 0, from: 'Your meeting' }; });
    return M.concat(((c && c.events) || []).map(function (e, i) { return { e: e, time: e.time, title: e.title, a: 'event', v: String(i), k: e.cal + 1, from: c.names[e.cal] }; }).filter(function (x) { return x.e.date <= d && x.e.end >= d && !(V.meetings || []).some(function (m) { return m.eventId && m.eventId === x.e.id; }); })).sort(function (a, b) { return a.time < b.time ? -1 : a.time > b.time ? 1 : 0; });
  }
  function eventBtn(x) { return '<button type="button" class="ev" data-a="' + x.a + '" data-v="' + esc(x.v) + '" title="' + esc(x.title) + '"><span class="key k' + x.k + '"></span><span>' + (x.time ? '<small class="mute">' + esc(x.time) + '</small> ' : '') + '<span class="evt">' + esc(x.title) + '</span></span></button>'; }
  function week(from) {
    var c = CAL[from], h = '<div class="week">', admin = V.me.access.settings === 'admin';
    for (var i = 0; i < 7; i++) {
      var d = Core.addDays(from, i), l = eventsOn(d), off = V.rules.holidays.indexOf(d) >= 0 || new Date(d + 'T00:00:00Z').getUTCDay() % 6 === 0;
      h += '<div class="wd' + (d === V.today ? ' now' : off ? ' off' : '') + '"><div class="wdh"><span>' + new Date(d + 'T00:00:00Z').toLocaleDateString(loc(), { weekday: 'short', timeZone: 'UTC' }) + '</span><b>' + Number(d.slice(8)) + '</b></div>' + l.slice(0, l.length > 5 ? 4 : 5).map(eventBtn).join('') + (l.length > 5 ? '<button type="button" class="link small" data-a="dayList" data-v="' + d + '">' + (l.length - 4) + ' more</button>' : '') + (l.length ? '' : '<span class="small mute none">' + (c ? 'Free' : '') + '</span>') + '</div>';
    }
    return h + '</div><div class="keys small">' + (V.mores ? '' : '<span><span class="key k0"></span>Your meetings</span>') + (c ? c.names.map(function (n, i) { return '<span><span class="key k' + (i + 1) + '"></span>' + esc(n) + '</span>'; }).join('') + (c.names.length ? '' : '<span class="mute">No company calendar is connected yet.' + (admin ? ' ' + '<button type="button" class="link" data-a="go" data-v="settings/cal">Connect one</button>' : '') + '</span>') : '<span class="mute">Reading the company calendar</span>') + '</div>' + (c && c.failed.length ? '<p class="small p-wait" role="alert">Could not read: ' + esc(c.failed.join(', ')) + '. Share that calendar with the account that runs this app.</p>' : '');
  }
  /** The page shows first. Google Calendar answers a moment later. */
  function loadCal() {
    var from = S.from || V.today; if (!$('#cal') || CAL[from]) return;
    call('calendar', { from: from, days: 7 }).then(function (r) { if (!r.ok) throw new Error(r.message); CAL[from] = r; }).catch(function () { CAL[from] = { names: [], events: [], failed: ['Google Calendar'] }; setTimeout(function () { delete CAL[from]; }, 60000); }).then(function () { look(); if ($('#cal') && (S.from || V.today) === from) $('#cal').innerHTML = week(from); });
  }
  function openEvent(i) {
    var c = CAL[S.from || V.today], e = c.events[i]; if (!e) return;
    plain(e.title, esc(c.names[e.cal]), '', '<dl><dt>Date</dt><dd>' + span(e.date, e.end) + '</dd><dt>Time</dt><dd>' + (e.time ? esc(e.time + ' - ' + e.until) : 'All day') + '</dd>' + (e.place ? '<dt>Where</dt><dd>' + whereIs(e.place) + '</dd>' : '') + '</dl>', '');
  }
  function whereIs(t) { return /^https:\/\/[^\s"'<>]+$/.test(t) ? '<a href="' + esc(t) + '" target="_blank" rel="noopener noreferrer" style="color:inherit">Open meeting link</a>' : esc(t); }

  // ---------- job orders ----------
  function jobWait() { return V.jobs.filter(function (j) { return j.canAnswer; }); }
  function jobKind(j) { return j.projectId && j.status === 'Sent' || (j.projectId && !V.projects.some(function (p) { return p.id === j.projectId && p.createdAt === j.answeredAt; })) ? 'Running project' : j.kind === 'project' ? 'New project' : 'New initiative'; }
  function jobCard(j) {
    return '<article class="pcard"><div class="row between"><span class="small mute">' + esc(j.id) + ', ' + day(j.createdAt) + '</span>' + pill(j.status) + '</div><div><h2>' + esc(j.name) + '</h2><span class="mute">' + (j.kind === 'initiative' ? 'Initiative' : esc(j.client)) + '</span></div><p class="small">' + esc(j.brief) + '</p><div class="row" style="flex-wrap:nowrap">' + av(person(j.by), 'sm') + icon('next') + av(person(j.lead), 'sm') + '<span class="small grow"><strong>' + esc(person(j.lead).name) + '</strong><br><span class="mute">' + esc(place(person(j.lead))) + '</span></span></div><div class="row between"><span class="small mute">' + span(j.start, j.end) + '</span>' + btn('openJob', j.canAnswer ? 'Read and answer' : 'Open', j.canAnswer ? 'main sm' : 'sm', j.id) + '</div></article>';
  }
  function openJob(id) {
    var j = V.jobs.filter(function (x) { return x.id === id; })[0], p = j && V.projects.filter(function (x) { return x.id === j.projectId; })[0]; if (!j) return;
    plain(j.name, esc(j.id) + ', ' + when(j.createdAt), j.status, '<dl><dt>From</dt><dd>' + esc(person(j.by).name) + ', BOD</dd><dt>For</dt><dd>' + esc(person(j.lead).name) + ', ' + esc(place(person(j.lead))) + '</dd><dt>Type</dt><dd>' + (j.kind === 'initiative' ? 'Initiative' : 'Project') + '</dd>' + (j.kind === 'project' ? '<dt>Client</dt><dd>' + esc(j.client) + '</dd>' : '') + '<dt>Division</dt><dd>' + esc(teamName(j.division)) + '</dd><dt>Dates</dt><dd>' + day(j.start, 1) + ' to ' + day(j.end, 1) + '</dd>' + (j.value ? '<dt>Contract</dt><dd>' + rp(j.value) + '</dd>' : '') + '</dl><h3>Instruction</h3><p class="pre">' + esc(j.brief) + '</p><span class="ink" data-ink="0"></span>' + (j.note ? '<p class="note"><strong>' + esc(person(j.lead).name) + '</strong><br>' + esc(j.note) + '</p>' : '') +
      (j.canAnswer ? '<p class="note small">If you accept, you become the project manager. The next step is the budget, signed by finance and the BOD.</p>' + field({ k: 'note', l: 'Note (needed to send it back)', t: 'area' }) : ''),
      (j.canCancel ? btn('jobOff', 'Withdraw', 'no', j.id) : '') + (p && j.status === 'Accepted' ? btn('jobGo', 'Open the project', '', p.id) : '') + (j.canAnswer ? btn('jobNo', 'Send back', 'no', j.id) + btn('jobYes', 'Accept', 'main', j.id) : '')); inks(j.id);
  }

  // ---------- charts ----------
  /** A calendar year, or from eight months ago to three months ahead without the empty months at either end. */
  function span12(l) { var out = [], d = new Date((S.rw ? S.rw + '-01' : V.today.slice(0, 7)) + '-15T00:00:00Z'); if (!S.rw) d.setUTCMonth(d.getUTCMonth() - 8); for (var i = 0; i < 12; i++) { out.push(d.toISOString().slice(0, 7)); d.setUTCMonth(d.getUTCMonth() + 1); }
    var any = function (m) { return m === V.today.slice(0, 7) || l.some(function (p) { return p.money.months[m] || p.money.invoices.some(function (i) { return i.due.slice(0, 7) === m; }); }); };
    if (!S.rw) { while (out.length > 6 && !any(out[0])) out.shift(); while (out.length > 6 && !any(out[out.length - 1])) out.pop(); }
    return out;
  }
  function scoped(l) { var v = S.rs.slice(2), out = !S.rs ? l : l.filter(function (p) { return S.rs[0] === 'd' ? p.division === v : p.id === v; }); if (!out.length) { S.rs = ''; return l; } return out; }
  function perMonth(l, w) {
    return w.map(function (m) { var o = { m: m, paid: 0, open: 0, cost: 0 }; l.forEach(function (p) { o.cost += p.money.months[m] || 0; p.money.invoices.forEach(function (i) { if (i.due.slice(0, 7) === m) o[i.status === 'Paid' ? 'paid' : 'open'] += i.amount; }); }); return o; });
  }
  function tip(lines) { return ' tabindex="0" data-tip="' + esc(lines.join('\n')) + '" aria-label="' + esc(lines.join('. ')) + '"'; }
  function monthChart(l, w) {
    var D = perMonth(l, w), bills = l.some(function (p) { return p.money.invoices.length; }), top = Math.max.apply(null, D.map(function (o) { return Math.max(o.paid + o.open, o.cost); }));
    var outside = add(l, function (p) { return add(Object.keys(p.money.months).filter(function (m) { return w.indexOf(m) < 0; }), function (m) { return p.money.months[m]; }); });
    var note = outside ? '<p class="small mute" style="margin-top:.5rem">Another ' + rp(outside) + ' of cost falls outside these months.</p>' : '';
    if (!top) return empty('No billing or cost in these months.') + note;
    var u = Math.pow(10, Math.floor(Math.log10(top / 4))), step = [1, 2, 2.5, 5, 10].map(function (x) { return x * u; }).filter(function (x) { return x * 4 >= top; })[0], h = function (n) { return n / (step * 4) * 100 + '%'; };
    return '<div class="keys small">' + (bills ? '<span><i class="sw paid"></i>Collected</span><span><i class="sw open"></i>Billing not collected yet</span>' : '') + '<span><i class="sw cost"></i>Cost</span></div><div class="mchart"><div class="ys small mute">' + [4, 3, 2, 1, 0].map(function (n) { return '<span style="bottom:' + n * 25 + '%">' + (n ? rps(n * step) : '0') + '</span>'; }).join('') + '</div><div class="plot" style="--n:' + D.length + '">' + D.map(function (o) {
      return '<div class="mc' + (o.m === V.today.slice(0, 7) ? ' now' : '') + '"' + tip([month(o.m)].concat(bills ? ['Collected: ' + rp(o.paid), 'Not collected yet: ' + rp(o.open)] : [], ['Cost: ' + rp(o.cost)], bills ? ['Billing minus cost: ' + rp(o.paid + o.open - o.cost)] : [])) + '><div class="pair">' + (bills ? '<span class="bil">' + (o.open ? '<i class="open" style="height:' + h(o.open) + '"></i>' : '') + (o.paid ? '<i class="paid" style="height:' + h(o.paid) + '"></i>' : '') + '</span>' : '') + '<span><i class="cost" style="height:' + h(o.cost) + '"></i></span></div><small>' + new Date(o.m + '-15T00:00:00Z').toLocaleDateString(loc(), { month: 'short', timeZone: 'UTC' }) + '</small></div>';
    }).join('') + '</div></div>' + note + '<details class="more"><summary>Show as table</summary>' + table(['Month'].concat(bills ? ['#Collected', '#Not collected yet'] : [], ['#Cost'], bills ? ['#Billing minus cost'] : []), D.map(function (o) { return { c: [month(o.m)].concat(bills ? [rp(o.paid), rp(o.open)] : [], [rp(o.cost)], bills ? [rp(o.paid + o.open - o.cost)] : []) }; }), '') + (bills ? '<p class="small mute">Invoices count in the month they are due.</p>' : '') + '</details>';
  }
  function full(p) { return Math.max(p.money.planned, p.money.spent + p.money.waiting); }
  function budgetKey() { return '<div class="keys small"><span><i class="sw used"></i>Used</span><span><i class="sw wait"></i>Waiting for approval</span><span><i class="sw left"></i>Remaining</span></div>'; }
  /** Used, waiting and remaining of one budget, drawn to the scale of the biggest one beside it. */
  function budgetBar(name, sub, amount, used, waiting, max) {
    var rest = amount - used - waiting, size = Math.max(amount, used + waiting), f = function (c, n) { return n > 0 ? '<i class="' + c + '" style="flex:' + n + '"></i>' : ''; };
    return '<div class="bb"' + tip([name, 'Budget: ' + rp(amount), 'Used: ' + rp(used) + (amount ? ' (' + Math.round(used / amount * 100) + '%)' : ''), 'Waiting for approval: ' + rp(waiting), 'Remaining: ' + rp(amount - used)]) + '><div class="row between"><span><strong>' + esc(name) + '</strong> <span class="small mute">' + sub + '</span></span><span class="num">' + (amount ? '<strong class="' + (amount < used ? 'p-bad' : '') + '">' + (amount < used ? 'Over by ' + rps(used - amount) : rps(amount - used) + ' remaining') + '</strong>' : '<span class="mute">No approved budget</span>') + '</span></div>' +
      (size ? '<div class="track" style="width:' + Math.max(4, size / max * 100) + '%">' + f(used > amount ? 'over' : 'used', used) + f('wait', waiting) + f('left', rest) + '</div>' : '') + (amount ? '<span class="small mute">' + Math.round(used / amount * 100) + '% used of ' + rps(amount) + (waiting ? ', ' + rps(waiting) + ' waiting' : '') + '</span>' : used ? '<span class="small mute">' + rps(used) + ' without a budget</span>' : '') + '</div>';
  }
  function itemBars(p) {
    var L = p.money.items || p.money.budget; if (!L.length) return empty(p.money.budgetPending ? 'Waiting for approval' : 'No approved budget yet.');
    if (!p.money.items) return itemTable(p);
    var max = Math.max.apply(null, L.map(function (l) { return Math.max(l.amount, l.used + l.waiting); }).concat(1)), loose = p.money.spent + p.money.waiting - add(L, function (l) { return l.used + l.waiting; });
    return L.map(function (l) { return budgetBar(l.item, esc(l.category), l.amount, l.used, l.waiting, max); }).join('') + (loose > 0 ? '<p class="small mute" style="margin-top:.75rem">Another ' + rp(loose) + ' is charged to the whole budget, not to one item.</p>' : '');
  }
  function projectBars(p, max, open) {
    var m = p.money; return '<details class="pb"' + (open ? ' open' : '') + '><summary>' + budgetBar(p.name, esc(teamName(p.division)), m.planned, m.spent, m.waiting, max) + '</summary><div class="items">' + itemBars(p) + '<div>' + btn('project', 'Open the project', 'sm', p.id) + '</div></div></details>';
  }

  function cards(kind, none) {
    var l = kinds(kind); if (!l.length) return '<section class="panel">' + empty(V.me.can.adds.indexOf(kind) >= 0 ? 'Nothing here yet. Propose the first one.' : none) + '</section>';
    return '<div class="pgrid" style="grid-template-columns:repeat(auto-fill,minmax(18.5rem,1fr))">' + l.map(function (p) {
      var m = p.money;
      return '<button type="button" class="pcard" data-a="project" data-v="' + esc(p.id) + '"><span class="row between"><span class="small mute">' + esc(p.id) + '</span>' + pill(p.status) + '</span><span><h2>' + esc(p.name) + '</h2><span class="mute">' + esc(kind === 'project' ? p.client : teamName(p.division)) + '</span></span>' + (p.goal ? '<span class="small">' + esc(p.goal) + '</span>' : '') +
        (m && live(p) ? '<span><span class="row between small"><span class="mute">Budget used</span><strong>' + (m.planned ? share(p) + '% of ' + rps(m.planned) : m.budgetPending ? 'Budget in approval' : 'No budget yet') + '</strong></span>' + bar(m.spent, m.planned, m.waiting) + '</span><span class="row between small"><span class="mute">Progress</span><strong>' + p.progress + '%</strong></span>' : '') +
        '<span class="row between">' + cluster([p.lead].concat(p.members), 5) + '<span class="small mute">Ends ' + day(p.end, 1) + '</span></span></button>';
    }).join('') + '</div>';
  }
  function details(p) { return '<section class="panel"><div class="row between"><h2>Details</h2>' + (p.canEdit ? btn('editProject', 'Edit', 'sm', p.id) : '') + '</div><dl>' + (p.kind === 'project' ? '<dt>Client</dt><dd>' + esc(p.client) + '</dd>' : '') + '<dt>Division</dt><dd>' + esc(teamName(p.division)) + '</dd><dt>Status</dt><dd>' + pill(p.status) + '</dd><dt>Dates</dt><dd>' + day(p.start, 1) + ' to ' + day(p.end, 1) + '</dd>' + (p.money && p.kind === 'project' ? '<dt>Contract</dt><dd>' + rp(p.money.value) + '</dd>' : '') + (p.money ? '<dt>Progress</dt><dd>' + p.progress + '%' + bar(p.progress, 100) + '</dd>' : '') + (p.goal ? '<dt>Goal</dt><dd>' + esc(p.goal) + '</dd>' : '') + '</dl></section>'; }
  function crew(p) { return '<section class="panel"><div class="row"><h2>Team</h2></div>' + [p.lead].concat(p.members).map(function (i) { var u = person(i); return '<div class="line">' + av(u) + '<span class="grow"><strong>' + esc(u.name) + '</strong><span class="small mute">' + esc(place(u)) + '</span></span>' + (i === p.lead ? '<span class="small mute">Project manager</span>' : '') + '</div>'; }).join('') + '</section>'; }
  /** My report: what each project has left. Members see that they are on it, not its money. */
  function handled(l) {
    var run = l.filter(function (p) { return p.money && live(p); }), rest = l.filter(function (p) { return run.indexOf(p) < 0; });
    return (run.length ? '<section class="panel"><div class="row between"><h2>Projects you manage</h2>' + btn('csvBud', 'Download CSV', 'sm', '', 'down') + '</div>' + budgetTable(run, '') + '<p class="small mute" style="margin-top:.75rem">Only approved budgets are counted. The lighter part of each bar is still waiting for approval.</p></section>' : '') +
      (rest.length || !run.length ? '<section class="panel"><div class="row"><h2>Projects you are on</h2></div>' + table(['Project', 'Project manager', 'Ends', 'Status'], rest.map(function (x) { return { a: 'project', v: x.id, c: ['<button type="button" class="link" data-a="project" data-v="' + esc(x.id) + '">' + esc(x.name) + '</button><div class="small mute">' + esc(x.id) + '</div>', esc(person(x.lead).name), day(x.end, 1), pill(x.status)] }; }), 'You are not on a project yet.') + (rest.length ? '<p class="small mute" style="margin-top:.75rem">The project manager and division lead can see the budget of these.</p>' : '') + '</section>' : '');
  }
  function pageOf(p) { return p && p.kind === 'initiative' ? 'initiative' : 'project'; }
  function proj() { return V.projects.filter(function (p) { return p.id === S.project; })[0]; }
  function got(m) { return m.invoices.reduce(function (n, i) { return n + (i.status === 'Paid' ? i.amount : 0); }, 0); }
  function hidden() { return '<section class="panel">' + empty('This part is for the project manager, the division lead, finance and the BOD.') + '</section>'; }
  /** Every budget item with what is left. Requests still waiting already hold their share. */
  function itemTable(p) {
    var m = p.money, L = m.items || m.budget; if (!m.items) return table(['Item', 'Category', '#Amount'], L.map(function (l) { return { c: [esc(l.item), esc(l.category), rp(l.amount)] }; }), 'No approved budget yet.');
    var loose = m.spent + m.waiting - add(L, function (l) { return l.used + l.waiting; });
    return table(['Item', '#Budget', 'Used', '#Remaining'], L.map(function (l) { return { c: [itemName(l), rp(l.amount), '<div class="use"><strong>' + Math.round(pct(l.used, l.amount)) + '%</strong>' + (l.waiting ? ' <span class="small mute">' + rps(l.waiting) + ' waiting</span>' : '') + bar(l.used, l.amount, l.waiting) + '</div>', left(l.left)] }; }), 'No approved budget yet.') + (L.length && loose > 0 ? '<p class="small mute" style="margin-top:.75rem">Another ' + rp(loose) + ' is charged to the whole budget, not to one item.</p>' : '');
  }
  function itemName(l) { return '<strong>' + esc(l.item) + '</strong><div class="small mute">' + esc(l.category) + (l.detail ? ', ' + esc(l.detail) : '') + '</div>'; }
  function left(n) { return '<strong class="' + (n < 0 ? 'p-bad' : '') + '">' + (n < 0 ? 'Over by ' + rp(-n) : rp(n)) + '</strong>'; }
  function kindFilter(l) {
    var k = []; l.forEach(function (r) { var n = r.type === 'payroll' ? 'Payroll' : kindName(r); if (k.indexOf(n) < 0) k.push(n); }); if (k.indexOf(S.kind) < 0) S.kind = ''; if (k.length < 2) return '';
    return '<div class="chips" role="group" aria-label="Type">' + [''].concat(k.sort()).map(function (n) { return '<button type="button" data-a="kind" data-v="' + esc(n) + '" aria-pressed="' + (S.kind === n) + '">' + esc(n || 'All types') + '</button>'; }).join('') + '</div>';
  }
  function ofKind(r) { return !S.kind || kindName(r) === S.kind; }
  /** One waiting request. Money shows what its budget item has left, before and after. */
  function askCard(r, mine) {
    var it = r.items && r.items.filter(function (l) { return l.id === r.budgetLine; })[0], who = person(r.owner);
    return '<article class="panel appr">' + av(who, 'lg') + '<div class="grow"><h2>' + esc(r.title) + '</h2><p class="mute">' + esc(who.name) + ', ' + esc(kindName(r)) + (r.type === 'leave' || r.type === 'trip' ? ', ' + span(r.start, r.end) : '') + ', sent ' + day(r.createdAt) + '</p>' +
      (it ? '<div class="from"><span><span class="small mute">' + esc(r.projectName) + '</span><strong>' + esc(it.item) + '</strong></span><span><span class="small mute">Left on this item</span><strong>' + rp(it.left) + '</strong></span><span><span class="small mute">After this</span>' + left(it.left - r.amount) + '</span>' + bar(it.amount - it.left, it.amount, r.amount) + '</div>' : r.projectName && r.type !== 'project' ? '<p class="small mute">' + esc(r.projectName) + '</p>' : '') +
      (mine ? '' : '<p class="small mute">With ' + esc(r.waitingFor.map(function (e) { return person(e).name; }).join(' or ') || 'nobody') + '</p>') + '</div><div class="ask"><b>' + size(r) + '</b>' + btn('req', mine ? 'Review and sign' : 'Open', mine ? 'main' : '', r.id) + '</div></article>';
  }
  function allPanel(types) { return '<section class="panel">' + reqTable(V.requests.filter(function (r) { return types.indexOf(r.type) >= 0; }), 'Nothing here yet.', true) + '</section>'; }
  function metric(c, go, l, n, sub, extra) { var t = go ? 'button type="button" data-a="go" data-v="' + go + '"' : 'div'; return '<' + t + ' class="metric ' + c + '"><span class="lab">' + esc(l) + '</span><b>' + esc(n) + '</b><span class="sub">' + esc(sub) + '</span>' + extra + '</' + t.split(' ')[0] + '>'; }
  function head(t, sub, right) { return '<header class="head"><div><h1>' + esc(t) + '</h1>' + (sub ? '<p class="mute">' + esc(sub) + '</p>' : '') + '</div><div class="row">' + (right || '') + '</div></header>'; }
  function teams(active) {
    var g = V.teams.map(function (t, i) { return { t: t, i: Math.min(i, 5), p: active.filter(function (u) { return u.team === t.id; }) }; });
    return '<div class="seg">' + g.filter(function (x) { return x.p.length; }).map(function (x) { return '<i class="k' + x.i + '" style="flex:' + x.p.length + '" title="' + esc(x.t.name + ': ' + x.p.length) + '"></i>'; }).join('') + '</div>' +
      g.map(function (x) { return '<div class="line"><span class="key k' + x.i + '"></span><span class="grow"><strong>' + esc(x.t.name) + '</strong></span>' + cluster(x.p.map(function (u) { return u.id; }), 4) + '<strong class="num" style="width:1.5rem">' + x.p.length + '</strong></div>'; }).join('');
  }
  function strip() {
    var d = [], h = ''; for (var i = 0; i < 14; i++) d.push(Core.addDays(V.today, i));
    h = '<span class="blank"></span><div class="days small">' + d.map(function (x, i) { var w = new Date(x + 'T00:00:00Z').getUTCDay(); return '<span class="' + (i === 0 ? 'today' : w % 6 === 0 || V.rules.holidays.indexOf(x) >= 0 ? 'off' : '') + '" title="' + day(x) + '">' + Number(x.slice(8)) + '</span>'; }).join('') + '</div>';
    if (!V.off.length) return h.replace(/^/, '<div class="strip">') + '</div>' + empty('Everyone is in.');
    return '<div class="strip">' + h + V.off.map(function (o) { var a = Math.max(0, d.indexOf(o.start)), b = d.indexOf(o.end); if (b < 0) b = 13; var u = person(o.who); return '<span>' + esc(u.name) + '</span><div class="days"><i class="k' + teamIdx(u.team) + '" style="grid-column:' + (a + 1) + '/' + (b + 2) + '" title="' + esc(u.name + ', ' + span(o.start, o.end)) + '"></i></div>'; }).join('') + '</div>';
  }

  // people: table or cards, same filters
  function people() {
    return '<div class="row between"><h2>People</h2><div class="switch" role="group" aria-label="Layout"><button type="button" data-a="layout" data-v="table" aria-label="Table" aria-pressed="' + (S.people === 'table') + '">' + icon('list') + '</button><button type="button" data-a="layout" data-v="cards" aria-label="Cards" aria-pressed="' + (S.people === 'cards') + '">' + icon('grid') + '</button></div></div>' +
      '<div class="filters"><input id="f-q" type="search" placeholder="Search name or job title" aria-label="Search people" value="' + esc(S.q) + '"><select id="f-team" aria-label="Team">' + opt([{ v: '', t: 'All teams' }].concat(V.teams.map(function (t) { return { v: t.id, t: t.name }; })), S.team) + '</select><select id="f-status" aria-label="Status">' + opt([{ v: '', t: 'Any status' }].concat(V.mores ? ['Active'] : ['Working', 'On leave']).concat(V.me.access.settings === 'admin' ? ['Inactive'] : []), S.status) + '</select></div><br><div id="plist">' + plist() + '</div>';
  }
  function plist() {
    var q = S.q.trim().toLowerCase(), l = V.people.filter(function (p) { return (!q || (p.name + ' ' + p.title).toLowerCase().indexOf(q) >= 0) && (!S.team || p.team === S.team) && (!S.status || p.status === S.status); });
    var stat = function (p) { return pill(p.status) + (p.until ? ' <span class="small mute">until ' + day(p.until) + '</span>' : ''); };
    if (S.people === 'cards') return l.length ? '<div class="pgrid">' + l.map(function (p) { return '<article class="pcard"><div class="row" style="flex-wrap:nowrap">' + av(p, 'lg') + '<div><h3>' + esc(p.name) + '</h3><div class="small mute">' + esc(p.title) + '</div></div></div><div class="row between"><span class="row small" style="gap:.4rem"><span class="key k' + teamIdx(p.team) + '"></span>' + esc(teamName(p.team)) + '</span><span class="small mute">' + plural(p.projects, 'project') + '</span></div><div class="row between"><span>' + stat(p) + '</span><span class="small mute">' + esc(levelOf(p)) + '</span></div></article>'; }).join('') + '</div>' : empty('Nobody matches those filters.');
    return table(['Person', 'Team', 'Level', '#Projects', 'Joined', 'Status'], l.map(function (p) { return { c: ['<span class="row" style="flex-wrap:nowrap">' + av(p) + '<span><strong>' + esc(p.name) + '</strong><div class="small mute">' + esc(p.title) + '</div></span></span>', '<span class="row" style="gap:.4rem;flex-wrap:nowrap"><span class="key k' + teamIdx(p.team) + '"></span>' + esc(teamName(p.team)) + '</span>', esc(levelOf(p) || 'Not set'), p.projects, day(p.joined, 1), stat(p)] }; }), 'Nobody matches those filters.');
  }

  // ---------- shell ----------
  function prefs() { var p = (V && V.me.prefs) || {}; return { theme: p.theme || MINE.theme || 'light', size: p.size || 'normal', lang: p.lang || MINE.lang || 'id' }; }
  function tools() {
    var p = prefs(), dark = p.theme === 'dark', t = dark ? 'Switch to light mode' : 'Switch to dark mode';
    return '<div class="tools"><div class="switch lang" role="group" aria-label="Language">' + [['id', 'ID', 'Bahasa Indonesia'], ['en', 'EN', 'English']].map(function (l) { return '<button type="button" data-a="pref" data-v="lang:' + l[0] + '" aria-pressed="' + (p.lang === l[0]) + '" aria-label="' + l[2] + '" title="' + l[2] + '">' + l[1] + '</button>'; }).join('') + '</div><button type="button" class="orb" data-a="pref" data-v="theme:' + (dark ? 'light' : 'dark') + '" aria-label="' + t + '" title="' + t + '">' + icon(dark ? 'sun' : 'moon') + '</button>' + (V ? '<button type="button" class="orb" data-a="me" aria-label="Your account">' + av({ name: V.me.name, team: V.me.team }) + '</button>' : '') + '</div>';
  }
  /** Colours, size and language of the page. Works before anyone is signed in too. */
  function look() { var p = prefs(), root = document.documentElement; root.dataset.theme = p.theme; root.dataset.size = p.size; root.lang = p.lang; Lang.use(p.lang, V, CAL); }
  /** The bar bends what passes behind it, like a thick piece of glass. Only Chromium can draw this; other browsers show clear frosted glass. */
  function lens() {
    if (!window.chrome || !CSS.supports('backdrop-filter', 'url(#lens)')) return;
    var box = [].filter.call(document.querySelectorAll('.crystal'), function (e) { return e.offsetWidth; }).pop(); if (!box) return;
    var w = box.offsetWidth, h = box.offsetHeight, q = h / 2, m = $('#lens feImage'), a = function (x) { return '<rect width="' + w + '" height="' + h + '" rx="' + q + '" ' + x + '/>'; };
    if (!m) { document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="lens" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage result="map" preserveAspectRatio="none"/><feDisplacementMap in="SourceGraphic" in2="map" scale="-54" xChannelSelector="R" yChannelSelector="B"/><feGaussianBlur stdDeviation="3.500"/></filter></svg>'); m = $('#lens feImage'); }
    m.setAttribute('width', w); m.setAttribute('height', h);
    m.setAttribute('href', 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><defs><linearGradient id="r" x1="1" x2="0"><stop stop-color="#000"/><stop offset="1" stop-color="red"/></linearGradient><linearGradient id="b" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#000"/><stop offset="1" stop-color="#00f"/></linearGradient><filter id="s"><feGaussianBlur stdDeviation="7"/></filter></defs>' + a('fill="#000"') + a('fill="url(#r)"') + a('fill="url(#b)" style="mix-blend-mode:screen"') + '<rect x="9" y="9" width="' + (w - 18) + '" height="' + (h - 18) + '" rx="' + (q - 9) + '" fill="#808080" fill-opacity=".94" filter="url(#s)"/></svg>'));
    document.documentElement.dataset.lens = '1';
  }
  function render() {
    var p = prefs(), keep = $('.board') ? $('.board').scrollLeft : 0, menuAt = $('.menu') ? $('.menu').scrollLeft : 0; look(); wall();
    if (S.project && !proj()) S.project = '';
    var tabs = TABS[S.page] ? TABS[S.page]() : [];
    if (tabs.length && !tabs.some(function (t) { return t[0] === S.tab; })) S.tab = tabs[0][0];
    var key = tabs.length ? S.page + '/' + S.tab : S.page, counts = { approvals: queue().length + payWait().length, jobs: jobWait().length }, all = menus();
    if (all.indexOf(S.page) < 0) { S.page = 'dashboard'; S.tab = S.project = ''; return render(); }
    if (!PAGE[key]) key = 'project/' + S.tab; // an open initiative uses the project pages
    var short = { dashboard: 'Home', approvals: 'Approve', initiative: 'Initiative', hr: 'HR', finance: 'Finance', project: 'Project', report: 'Report', settings: 'Settings', jobs: 'Job order' };
    var h = new Date().getHours(), pr = proj(), top = S.page === 'dashboard' ? head((h < 11 ? 'Good morning, ' : h < 18 ? 'Good afternoon, ' : 'Good evening, ') + V.me.name.split(' ')[0], place(V.me) + ', ' + new Date().toLocaleDateString(loc(), { weekday: 'long' }) + ' ' + new Date().toLocaleDateString(loc(), { day: 'numeric', month: 'long' }), btn('new', 'New request', 'main', '', 'plus')) : S.project && pr ? '<button type="button" class="btn sm" data-a="go" data-v="' + { project: 'project/list', initiative: 'initiative/list', office: 'project/office' }[pr.kind] + '" style="margin-bottom:.875rem">' + icon('back') + { project: 'All projects', initiative: 'All initiatives', office: 'All office budgets' }[pr.kind] + '</button>' + head(pr.name, pr.client + ', ' + pr.id, pill(pr.status)) :
      head(lab(S.page), { hr: V.mores ? 'Off days, medical, trips, payroll and people' : 'Off days, medical, trips, payslips, assets and people', finance: V.payruns ? 'Submissions, approvals, payments and payroll' : 'Submissions, approvals and payments', project: 'Client projects, tasks and budgets', approvals: 'Everything that waits for a signature', initiative: 'Mores Research and Mores Creative', report: 'Your allowances, requests and projects', jobs: 'Work the BOD hands to a project manager', settings: V.me.access.settings === 'admin' ? 'For your account and the whole company' : 'For your account' }[S.page], S.page === 'project' || S.page === 'initiative' ? addBtn() : S.page === 'jobs' && V.me.bod ? btn('newJob', 'New job order', 'main', '', 'plus') : '');
    app.innerHTML = '<div class="shell"><header class="top"><i class="crystal"></i><div class="brand"><img alt="" src="' + (p.theme === 'light' ? MARK_LIGHT : MARK) + '"><span>MORES</span></div><nav class="menu" aria-label="Main"><i class="crystal"></i>' +
      all.map(function (m) { var full = m === 'dashboard' ? 'Dashboard' : lab(m); return '<button type="button" class="nav" data-a="go" data-v="' + m + '" title="' + full + '" aria-label="' + full + (counts[m] ? ', ' + counts[m] + ' waiting' : '') + '"' + (S.page === m ? ' aria-current="page"' : '') + '>' + icon(m) + '<span class="sh">' + short[m] + '</span>' + (counts[m] ? '<span class="count">' + counts[m] + '</span>' : '') + '</button>'; }).join('') +
      '</nav>' + tools() + '</header><main class="page">' + top + (S.page === 'dashboard' && jobWait().length ? '<section class="panel" style="margin-bottom:1rem"><div class="row"><h2>Job orders for you</h2></div>' + jobWait().map(function (j) { return '<button type="button" class="line" data-a="openJob" data-v="' + esc(j.id) + '">' + av(person(j.by)) + '<span class="grow"><strong>' + esc(j.name) + '</strong><span class="small mute">' + esc(person(j.by).name) + ', ' + day(j.createdAt) + '</span></span>' + pill(j.status) + '</button>'; }).join('') + '</section>' : '') +
      (V.mores && V.mores.problem ? '<p class="note warn" role="alert" style="margin-bottom:1rem">' + esc(V.mores.problem) + '</p>' : '') +
      (tabs.length > 1 ? '<div class="tabs">' + tabs.map(function (t) { return '<button type="button" data-a="tab" data-v="' + t[0] + '"' + (t[0] === S.tab ? ' aria-current="true"' : '') + '>' + esc(t[1]) + (t[2] ? ' <span class="count">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div>' : '') + PAGE[key]() +
      (LIVE ? '' : '<p class="small mute" style="margin-top:1.5rem">Demo. Every amount, salary, claim and date is invented. Changes stay in your browser.</p><p class="small"><button type="button" class="link" data-a="logout">Switch person</button></p>') + '</main></div>';
    if ($('.board')) $('.board').scrollLeft = keep; $('.menu').scrollLeft = menuAt; lens(); loadCal(); untip();
    try { sessionStorage.setItem('mores-page', JSON.stringify([S.page, S.tab, S.project])); } catch (e) {}
  }
  /** The wallpaper behind the glass. A picture is fetched once and kept while the page is open. */
  var pic = '';
  function wall() {
    var b = V.background || { id: 'lagoon' }, root = document.documentElement; root.dataset.back = b.id;
    if (b.id !== 'custom' || pic === b.file) return; pic = b.file;
    call('wallpaper').then(function (r) { if (r.ok && r.id === pic && /^[A-Za-z0-9+\/=]+$/.test(r.data)) root.style.setProperty('--picture', 'url(data:image/' + (r.data[0] === '/' ? 'jpeg' : 'png') + ';base64,' + r.data + ')'); }).catch(function () { pic = ''; });
  }
  function addBtn() {
    var k = S.page === 'initiative' ? 'initiative' : S.tab === 'office' ? 'office' : 'project'; if (V.me.can.adds.indexOf(k) < 0) return '';
    return btn('editProject', { project: V.mores ? 'Set up project' : 'Propose project', initiative: 'Propose initiative', office: 'Propose office budget' }[k], 'main', 'kind:' + k, 'plus');
  }
  function go(v) {
    var a = v.split('/'); if (['project', 'initiative'].indexOf(a[0]) >= 0 && S.project && ['overview', 'about', 'budget', 'spending', 'billing'].indexOf(a[1]) >= 0) a[0] = pageOf(proj()); else S.project = '';
    S.page = a[0]; S.tab = a[1] || ''; render(); scrollTo(0, 0);
  }

  // ---------- login ----------
  function poster(h) { look(); return '<div class="login">' + tools() + '<div class="poster"><img alt="" src="' + (prefs().theme === 'light' ? MARK_LIGHT : MARK) + '"><h1>MORES Ecosystem</h1><p>Off days, claims, submissions and projects in one place.</p></div><div class="enter">' + h + '</div></div>'; }
  function login() {
    V = null; CAL = {}; document.documentElement.dataset.back = 'lagoon';
    var P = Mock.people(), at = function (k) { return P.filter(function (p) { return p.id === k + '@demo.example'; })[0]; }, line = function (k, d) { var p = at(k); return p && p.active ? '<button type="button" class="line" data-a="enter" data-v="' + esc(p.id) + '"><span class="av a' + ['consultant', 'research', 'creative', 'ae', 'hq'].indexOf(p.team) + '">' + esc(initials(p.name)) + '</span><span class="grow"><strong>' + esc(p.name) + '</strong><span class="small mute">' + d + '</span></span></button>' : ''; };
    app.innerHTML = poster('<h2 style="font-size:1.375rem">Who are you today?</h2><p class="mute" style="margin:.25rem 0 1.25rem">The live app signs you in with your company Google account. This demo lets you step in at any level.</p>' +
      '<div class="half">' + [['Admin and BOD', [['seiba', 'Admin, signs new projects'], ['ilham', 'BOD, signs money and gives job orders'], ['darmastyo', 'BOD, the second signature']]], ['Approval', [['sam', 'Finance manager'], ['astrid', 'HR manager, prepares payroll'], ['panji', 'Oversees projects, consultant G3']]], ['HQ Team', [['ais', 'Officer'], ['arif', 'Officer']]], ['Consultant Team', [['nopal', 'G2, has a job order waiting'], ['tedy', 'G1, project manager'], ['indri', 'G1']]], ['AE / Marcom Team', [['angga', 'Senior AE'], ['tesya', 'Junior AE']]], ['Research Team', [['upil', 'Program Director'], ['yogi', 'Research Officer']]], ['Creative Team', [['dimas', 'Head of Creative'], ['tyas', 'Creative Specialist'], ['dwi', 'Creative Specialist']]]].map(function (g) { return '<div><h3>' + g[0] + '</h3>' + g[1].map(function (x) { return line(x[0], x[1]); }).join('') + '</div>'; }).join('') + '</div>' +
      '<br><button type="button" class="btn sm" data-a="reset">Start over with fresh demo data</button>');
  }
  function denied(r) { app.innerHTML = poster('<h2 style="font-size:1.375rem">You are not in yet</h2><p style="margin:.5rem 0">' + esc(r.message) + '</p>' + (r.email ? '<p class="mute">Signed in as ' + esc(r.email) + '. Ask an admin to add this address, then reload.</p>' : '')); }

  // ---------- talking to the server ----------
  function call(action, payload) {
    return new Promise(function (ok, no) {
      if (!LIVE) return ok(Mock.api(action, payload));
      google.script.run.withSuccessHandler(ok).withFailureHandler(function (e) { no(new Error('Could not reach the server. ' + (e && e.message || ''))); }).api(action, payload || {});
    });
  }
  function save(action, payload, done) {
    return call(action, payload).then(function (r) {
      if (r.denied) { denied(r); if (dlg.open) dlg.close(); throw new Error(r.message); }
      if (!r.ok) throw new Error(r.message);
      V = r.view; if (dlg.open) dlg.close(); render(); if (done) toast(done);
      return r;
    });
  }
  var tt; function toast(m) { $('#toast').textContent = m; clearTimeout(tt); tt = setTimeout(function () { $('#toast').textContent = ''; }, 3500); }
  function start() {
    if (LIVE) app.innerHTML = poster('<div class="row"><span class="spin"></span><p>Signing you in with your company Google account.</p></div>');
    return call('view').then(function (r) {
      if (!r.ok) return denied(r);
      V = r.view; try { var s = JSON.parse(sessionStorage.getItem('mores-page')); if (s && (s[0] === 'dashboard' || TABS[s[0]])) { S.page = s[0]; S.tab = s[1]; S.project = s[2]; } } catch (e) {}
      render();
    }).catch(function (e) { denied({ message: e.message }); });
  }

  // ---------- dialogs ----------
  function money(n) { return n === '' || n == null ? '' : Number(n).toLocaleString('id-ID'); }
  function digits(s) { return String(s).replace(/\D/g, ''); }
  function show(h, cls) { dlg.className = cls || ''; dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); }
  function field(f) {
    var a = ' id="d-' + f.k + '" name="' + f.k + '"' + (f.need ? ' required' : '');
    if (f.t === 'file') return '<div class="f' + (f.half ? '' : ' wide') + '"><span>' + f.l + '</span><label class="drop">' + icon('file') + '<span class="grow"><strong data-name>' + (f.p || 'Choose a file') + '</strong><small class="mute">' + (f.h || 'One file: PDF, JPG, PNG, Excel or Word, up to 5 MB') + '</small></span><input type="file" id="d-' + f.k + '" name="' + f.k + '" accept="' + (f.a || '.pdf,.jpg,.jpeg,.png,.xlsx,.docx') + '"></label></div>';
    var i = f.t === 'select' ? '<select' + a + '>' + (f.g ? f.g : opt(f.o, f.v)) + '</select>' : f.t === 'area' ? '<textarea' + a + ' maxlength="500">' + esc(f.v) + '</textarea>' : '<input' + a + ' type="' + (f.t === 'money' ? 'text' : f.t || 'text') + '"' + (f.t === 'money' ? ' inputmode="numeric" data-money' : '') + ' value="' + esc(f.t === 'money' ? money(f.v) : f.v) + '" placeholder="' + esc(f.p || '') + '"' + (f.x || '') + '>';
    return '<label class="f ' + (f.wide ? 'wide' : '') + '"><span>' + f.l + '</span>' + i + (f.h ? '<small class="mute">' + f.h + '</small>' : '') + '</label>';
  }
  /** Reads one chosen file. Big photos are made smaller first, so a phone picture of a receipt fits. */
  function takeFile(input, max) {
    var f = input.files[0]; if (!f) return Promise.resolve(null);
    var pic = /^image\/(jpeg|png)$/.test(f.type) && (max || f.size > 1.5e6);
    if (!pic && f.size > 5 * 1024 * 1024) return Promise.reject(new Error(f.name + ' is bigger than 5 MB. Make it smaller and try again.'));
    return (pic ? shrink(f, max || 2200) : Promise.resolve(f)).then(function (b) {
      return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok({ name: pic ? f.name.replace(/\.\w+$/, '') + '.jpg' : f.name, data: String(r.result).split(',')[1] || '' }); }; r.onerror = function () { no(new Error('That file could not be read.')); }; r.readAsDataURL(b); });
    });
  }
  function shrink(f, max) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(f), m = new Image();
      m.onload = function () { var k = Math.min(1, max / Math.max(m.width, m.height)), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(m.width * k); c.height = Math.round(m.height * k); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(m, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? ok(b) : no(new Error('That picture could not be read.')); }, 'image/jpeg', .82); };
      m.onerror = function () { URL.revokeObjectURL(u); no(new Error('That picture could not be read. Save it as JPG or PNG.')); }; m.src = u;
    });
  }
  function form(title, fields, label, submit, extra, cls) {
    show('<form method="dialog"><h2>' + esc(title) + '</h2><div class="fgrid">' + fields.map(field).join('') + '</div>' + (extra || '') + '<p class="err" role="alert"></p><div class="row" style="justify-content:flex-end">' + btn('close', 'Cancel') + '<button class="btn main">' + esc(label) + '</button></div></form>', cls);
    dlg.onsave = async function (el) { var d = {}; for (var i = 0; i < fields.length; i++) { var f = fields[i], e = el.elements[f.k]; d[f.k] = f.t === 'file' ? await takeFile(e) : f.t === 'money' ? digits(e.value) : e.value; } return submit(d, el); };
  }
  var F = {
    leave: function () {
      form('Request off days', [{ k: 'category', l: 'Type', t: 'select', o: V.lists.leave, wide: 1, h: 'Only annual leave uses your allowance.' }, { k: 'start', l: 'First day', t: 'date', need: 1 }, { k: 'end', l: 'Last day', t: 'date', need: 1 }, { k: 'note', l: 'Note for your approvers (optional)', t: 'area', wide: 1 }], 'Send request', function (d) { return save('submitLeave', d, 'Off days sent for approval.'); }, '<p class="note" id="sum">' + V.me.leave.left + ' days of annual leave left.</p>');
    },
    medical: function () { form('Medical claim', [{ k: 'category', l: 'Category', t: 'select', o: V.lists.medical }, { k: 'start', l: 'Receipt date', t: 'date', need: 1, v: V.today, x: ' max="' + V.today + '"' }, { k: 'amount', l: 'Amount (Rp)', t: 'money', need: 1, wide: 1, h: rp(V.me.medical.left) + ' left this year' }, { k: 'file', l: 'Receipt', t: 'file' }, { k: 'note', l: 'Note, seen by HR only (optional)', t: 'area', wide: 1 }], 'Send claim', function (d) { return save('submitMedical', d, 'Claim sent to HR.'); }); },
    finance: function (pid) {
      form('Fund request or reimbursement', [{ k: 'title', l: 'What it is for', need: 1, wide: 1, x: ' maxlength="120"' }, { k: 'category', l: 'Type', t: 'select', o: V.lists.finance }, { k: 'start', l: 'Needed by', t: 'date', need: 1, v: V.today }].concat(payFrom(pid), [{ k: 'amount', l: 'Amount (Rp)', t: 'money', need: 1 }, { k: 'file', l: 'Receipt or invoice', t: 'file', half: 1, h: 'One file, up to 5 MB' }, { k: 'note', l: 'Note (optional)', t: 'area', wide: 1 }]), 'Send for approval', function (d) { return save('submitFinance', d, 'Submission sent to finance.'); }, '<p class="note small" id="room"></p><p class="small mute">Finance signs first, then one BOD member. Above ' + rp(V.rules.oneBodUpTo) + ', two BOD members.</p>');
      room();
    },
    editProject: function (id) {
      id = String(id || ''); var kind = id.indexOf('kind:') === 0 ? id.slice(5) : 'project', code = id.indexOf('new:') === 0 ? id.slice(4) : ''; if (/^(kind|new):/.test(id)) id = '';
      var p = V.projects.filter(function (x) { return x.id === id; })[0]; if (p) kind = p.kind;
      var pick = V.mores && !id && kind === 'project' ? (V.mores.projects || []) : null; if (pick && !pick.length) return toast('Every open Mores project is already set up.');
      var word = { project: 'project', initiative: 'initiative', office: 'office budget' }[kind], fixed = V.mores && kind === 'project' ? ' readonly' : '', act = V.people.filter(function (u) { return u.status !== 'Inactive' && (kind !== 'initiative' || V.lists.initiativeTeams.indexOf(u.team) >= 0 || (p && (p.lead === u.id || p.members.indexOf(u.id) >= 0))); }), div = V.teams.filter(function (t) { return kind === 'project' || t.adds.indexOf(kind) >= 0; });
      p = p || { name: '', client: '', goal: '', status: 'Planning', division: div.some(function (t) { return t.id === V.me.team; }) ? V.me.team : (div[0] || {}).id, lead: V.me.id, members: [], start: V.today, end: '', progress: 0, money: { value: '' } };
      var F1 = pick ? [{ k: 'code', l: 'Mores project', t: 'select', wide: 1, v: code, o: pick.map(function (x) { return { v: x.id, t: x.id + ', ' + x.name + ' (' + x.client + ')' }; }), h: 'Missing? Register it in the Mores App first.' }] : [{ k: 'name', l: 'Name', need: 1, wide: kind !== 'project' || !!fixed, v: p.name, x: fixed }].concat(kind === 'project' ? [{ k: 'client', l: 'Client', need: 1, v: p.client, x: fixed }] : []);
      F1 = F1.concat([{ k: 'division', l: 'Division', t: 'select', v: p.division, o: div.map(function (t) { return { v: t.id, t: t.name }; }) }, { k: 'lead', l: 'Project manager', t: 'select', v: p.lead, h: 'Only this person can set the budget.', o: act.map(function (u) { return { v: u.id, t: u.name + ', ' + place(u) }; }) }, { k: 'start', l: 'Start', t: 'date', need: 1, v: p.start }, { k: 'end', l: 'End', t: 'date', need: 1, v: p.end }], id || pick ? [{ k: 'status', l: 'Status', t: 'select', o: V.lists.project, v: p.status }, { k: 'progress', l: 'Progress (%)', t: 'number', v: p.progress, x: ' min="0" max="100"' }] : [], kind === 'project' ? [{ k: 'value', l: 'Contract value (Rp)', t: 'money', wide: 1, v: p.money ? p.money.value : 0 }] : [], [{ k: 'goal', l: kind === 'initiative' ? 'What it should achieve' : 'Goal (optional)', t: 'area', wide: 1, v: p.goal }]);
      form(id ? 'Edit ' + word : pick ? 'Set up project' : 'Propose ' + (kind === 'project' ? 'a ' : 'an ') + word, F1, id || pick ? 'Save' : 'Send for approval', function (d, el) {
        d.id = id; d.kind = kind; d.value = d.value || 0; d.members = ticked(el, 'member'); return save('saveProject', d, id ? 'Saved.' : pick ? 'Project set up.' : 'Sent to the admin.');
      }, ticks('Team members', 'member', act.map(function (u) { return { v: u.id, t: u.name }; }), p.members));
    },
    budget: function (id) {
      S.cats = V.lists.budget;
      var p = V.projects.filter(function (x) { return x.id === id; })[0], lines = p.money.budget.length ? p.money.budget : V.lists.budget.map(function (c) { return { category: c, item: '', amount: '' }; });
      form(p.money.budget.length ? 'Revise budget' : 'Create budget', [], 'Send for approval', function (d, el) {
        return save('submitBudget', { projectId: id, lines: grab(el), note: el.elements.note.value }, 'Budget sent to the finance manager.');
      }, '<p class="mute">' + esc(p.name) + '. The finance manager signs first, then the BOD.</p><div class="note row between"><span class="small">Prefer Excel? Fill the template, then load it here.</span><span class="row">' + btn('template', 'Get template', 'sm', '', 'down') + '<label class="btn sm">Fill from Excel<input type="file" id="xl" accept=".xlsx" hidden></label></span></div><div id="lines" class="stackv">' + lines.map(bline).join('') + '</div><div class="row between">' + btn('addLine', 'Add line', 'sm', '', 'plus') + '<strong id="btotal"></strong></div>' + field({ k: 'note', l: 'Note (optional)', t: 'area' }));
      total();
    },
    invoice: function (id) {
      var m = proj().money, i = m.invoices.filter(function (x) { return x.id === id; })[0] || { label: '', amount: '', due: '', status: 'Planned' }, fin = V.me.access.finance !== 'user';
      form(id ? 'Edit invoice' : 'Add invoice', [{ k: 'label', l: 'Invoice name', need: 1, wide: 1, v: i.label, p: 'Term 1: kickoff' }, { k: 'amount', l: 'Amount (Rp)', t: 'money', need: 1, v: i.amount }, { k: 'due', l: 'Due', t: 'date', need: 1, v: i.due }, { k: 'status', l: 'Status', t: 'select', wide: 1, v: i.status, o: V.lists.invoice.filter(function (s) { return fin || s !== 'Paid' || i.status === 'Paid'; }), h: fin ? '' : 'Finance marks it paid once the money arrives.' }], 'Save invoice', function (d) { d.id = id || ''; d.projectId = S.project; return save('saveInvoice', d, 'Invoice saved.'); });
    },
    user: function (id) { 
      var u = V.people.filter(function (x) { return x.id === id; })[0] || { id: '', name: '', title: '', team: V.teams[0].id, active: true, access: {}, leaveQuota: '', medicalQuota: '', level: '', bod: false }, R = V.lists.roles.map(function (r) { return { v: r, t: roleName(r) }; });
      form(id ? 'Edit ' + u.name : 'Add person', [{ k: 'id', l: 'Company email', t: 'email', need: 1, wide: 1, v: u.id, x: id ? ' readonly' : '' }, { k: 'name', l: 'Name', need: 1, v: u.name }, { k: 'title', l: 'Job title', v: u.title }, { k: 'active', l: 'Access', t: 'select', v: u.active ? 'yes' : 'no', o: [{ v: 'yes', t: 'Can sign in' }, { v: 'no', t: 'Blocked' }] }, { k: 'team', l: 'Team', t: 'select', v: u.team, o: V.teams.map(function (t) { return { v: t.id, t: t.name }; }) }, { k: 'level', l: 'Level', t: 'select', v: u.level, o: levelOpts(u.team) }, { k: 'bod', l: 'BOD member', t: 'select', v: u.bod ? 'yes' : 'no', o: [{ v: 'no', t: 'No' }, { v: 'yes', t: 'Yes, signs as BOD' }] }].concat(V.lists.items.map(function (m) { return { k: 'a_' + m, l: 'Role: ' + lab(m), t: 'select', v: u.access[m] || 'user', o: R }; }), [{ k: 'leaveQuota', l: 'Own leave days', t: 'number', v: u.leaveQuota, p: String(V.rules.leaveQuota), x: ' min="0"' }, { k: 'medicalQuota', l: 'Own medical allowance (Rp)', t: 'money', v: u.medicalQuota, p: money(V.rules.medicalQuota) }]), 'Save', function (d) {
        d.isNew = !id; d.active = d.active === 'yes'; d.bod = d.bod === 'yes'; d.access = {}; V.lists.items.forEach(function (m) { d.access[m] = d['a_' + m]; }); return save('saveUser', d, 'Saved.');
      }, '<p class="small mute">The level decides who signs their leave. A BOD member needs no level.</p>', 'id');
    },
    trip: function () {
      S.cats = V.lists.trip;
      form('Plan a trip', [{ k: 'title', l: 'Where and why', need: 1, wide: 1, p: 'Makassar, client workshop', x: ' maxlength="120"' }, { k: 'start', l: 'First day', t: 'date', need: 1, x: ' min="' + V.today + '"' }, { k: 'end', l: 'Last day', t: 'date', need: 1, x: ' min="' + V.today + '"' }, { k: 'category', l: 'Money', t: 'select', wide: 1, o: V.lists.tripPay }].concat(payFrom('', 'No project, company cost')), 'Send for approval', function (d, el) { d.lines = grab(el); d.note = el.elements.note.value; return save('submitTrip', d, 'Trip sent to HR.'); },
        '<h3>Estimated costs</h3><div id="lines" class="stackv">' + V.lists.trip.slice(0, 3).map(function (c) { return bline({ category: c, item: '', amount: '' }); }).join('') + '</div><div class="row between">' + btn('addLine', 'Add line', 'sm', '', 'plus') + '<strong id="btotal"></strong></div><p class="note small" id="room"></p>' + field({ k: 'note', l: 'Note (optional)', t: 'area' }));
      total();
    },
    tripCosts: function (id) {
      var r = V.requests.filter(function (x) { return x.id === id; })[0]; S.cats = V.lists.trip;
      form('Real costs', [{ k: 'file', l: 'All receipts in one file', t: 'file' }], 'Send to finance', function (d, el) { d.id = id; d.lines = grab(el); return save('fileTripCosts', d, 'Costs sent to finance.'); },
        '<p class="mute">' + esc(r.title) + '. The estimate was ' + rp(r.amount) + (r.status === 'Paid' ? ', paid in advance' : '') + '.</p>' + (r.settle && r.settle.note ? '<p class="note warn">Finance: ' + esc(r.settle.note) + '</p>' : '') + '<div id="lines" class="stackv">' + (r.settle || r).lines.map(bline).join('') + '</div><div class="row between">' + btn('addLine', 'Add line', 'sm', '', 'plus') + '<strong id="btotal"></strong></div>');
      total();
    },
    payroll: function (id) {
      var run = V.payruns.filter(function (x) { return x.id === id; })[0], from = run || V.payruns[0];
      var next = !V.payruns.length ? V.today.slice(0, 7) : Core.addDays(V.payruns[0].period + '-28', 7).slice(0, 7);
      form(run ? 'Edit ' + month(run.period) : 'Prepare payroll', [{ k: 'period', l: 'Month', t: 'month', need: 1, v: run ? run.period : next, x: run ? ' readonly' : '' }, { k: 'text', l: 'Pay table', t: 'area', wide: 1, v: from ? payText(from) : 'Person\tBasic salary\tAllowance\tBPJS\tPPh 21\n' }], 'Save draft', function (d) { return save('savePayroll', d, 'Draft saved. Check it, then send it for approval.'); },
        '<div class="note small">Copy the table from your spreadsheet and paste it here' + (from && !run ? '. It starts with last month’s figures' : '') + '. First column: company email, or a name for someone outside the company. Every other column is a pay item. Put a minus in front of deductions. A column called Project takes a project code and charges the fee to it.</div>');
      $('#d-text').style.cssText = 'min-height:14rem;white-space:pre;overflow:auto;font-size:.8125rem'; $('#d-text').wrap = 'off'; $('#d-text').removeAttribute('maxlength');
    },
    asset: function (id) {
      var a = V.assets.filter(function (x) { return x.id === id; })[0] || { name: '', category: 'Laptop', serial: '', status: 'In use', holder: '', bought: '', value: '', note: '' };
      form(id ? 'Edit asset' : 'Add asset', [{ k: 'name', l: 'Asset', need: 1, wide: 1, v: a.name, p: 'MacBook Pro 14' }, { k: 'category', l: 'Type', t: 'select', o: V.lists.asset, v: a.category }, { k: 'serial', l: 'Serial number', v: a.serial }, { k: 'status', l: 'Status', t: 'select', o: V.lists.assetStatus, v: a.status }, { k: 'holder', l: 'With', t: 'select', v: a.holder, o: [{ v: '', t: 'Nobody' }].concat(folk()), h: 'Only used while the status is In use.' }, { k: 'bought', l: 'Date bought', t: 'date', v: a.bought }, { k: 'value', l: 'Price (Rp)', t: 'money', v: a.value || '' }, { k: 'note', l: 'Note', t: 'area', wide: 1, v: a.note }], 'Save asset', function (d) { d.id = id || ''; return save('saveAsset', d, 'Asset saved.'); });
    },
    task: function (v) {
      v = v || 'new:'; var isNew = v.indexOf('new:') === 0, t = isNew ? { title: '', detail: '', projectId: v.slice(4), assignee: V.me.id, due: '', status: 'To do' } : V.tasks.filter(function (x) { return x.id === v; })[0], p = V.projects.filter(function (x) { return x.id === t.projectId; })[0];
      form(isNew ? 'Add task' : 'Edit task', [{ k: 'title', l: 'Task', need: 1, wide: 1, v: t.title, x: ' maxlength="160"' }].concat(isNew ? [{ k: 'projectId', l: 'Project', t: 'select', wide: 1, v: t.projectId, o: myProjects('No project') }] : [], [{ k: 'assignee', l: 'Who does it', t: 'select', v: t.assignee, o: [{ v: '', t: 'Nobody yet, leave it on the board' }].concat(folk(p)), h: 'On a project, choose someone from its team or let them take it.' }, { k: 'due', l: 'Due', t: 'date', v: t.due }, { k: 'status', l: 'Status', t: 'select', o: V.lists.task, v: t.status, wide: 1 }, { k: 'detail', l: 'Details (optional)', t: 'area', wide: 1, v: t.detail }]), 'Save task', function (d) { d.id = isNew ? '' : t.id; return save('saveTask', d, 'Task saved.'); });
    },
    job: function (v) {
      var run = v === 'run', ini = v === 'initiative', who = V.people.filter(function (u) { return u.status !== 'Inactive' && !u.bod && (!ini || V.lists.initiativeTeams.indexOf(u.team) >= 0); }), div = V.teams.filter(function (t) { return !ini || V.lists.initiativeTeams.indexOf(t.id) >= 0; });
      var F1 = run ? [{ k: 'projectId', l: 'Project or initiative', t: 'select', wide: 1, o: V.projects.filter(open_).filter(function (p) { return p.kind !== 'office'; }).map(function (p) { return { v: p.id, t: p.name + ' (' + person(p.lead).name + ')' }; }), h: 'The name in brackets runs it now and stays on the team.' }] : [{ k: 'name', l: 'Name', need: 1, wide: ini }].concat(ini ? [] : [{ k: 'client', l: 'Client', need: 1 }], [{ k: 'division', l: 'Division', t: 'select', wide: 1, o: div.map(function (t) { return { v: t.id, t: t.name }; }) }, { k: 'start', l: 'Start', t: 'date', need: 1, v: V.today }, { k: 'end', l: 'End', t: 'date', need: 1 }], ini ? [] : [{ k: 'value', l: 'Contract value (Rp)', t: 'money', wide: 1 }]);
      form(run ? 'Hand over a running project' : ini ? 'Job order: new initiative' : 'Job order: new project', F1.concat([{ k: 'lead', l: 'Give it to', t: 'select', wide: 1, o: who.map(function (u) { return { v: u.id, t: u.name + ', ' + place(u) }; }), h: 'This person becomes the project manager after accepting.' }, { k: 'brief', l: 'Instruction', t: 'area', wide: 1, need: 1 }]), 'Sign and send', function (d) { d.kind = ini ? 'initiative' : 'project'; d.value = d.value || 0; d.sign = stroke; return save('saveJob', d, 'Job order sent.'); }, pad());
    },
    meeting: function (id) {
      var m = V.meetings.filter(function (x) { return x.id === id; })[0] || { title: '', date: V.today, time: '10:00', place: '', projectId: S.project, invited: [] };
      form(id ? 'Edit meeting' : 'Plan a meeting', [{ k: 'title', l: 'Meeting', need: 1, wide: 1, v: m.title }, { k: 'date', l: 'Date', t: 'date', need: 1, v: m.date }, { k: 'time', l: 'Starts', t: 'time', need: 1, v: m.time }, { k: 'place', l: 'Place or meeting link', wide: 1, v: m.place, p: 'Meeting room 2, or https://meet.google.com/...' }, { k: 'projectId', l: 'Project', t: 'select', wide: 1, v: m.projectId, o: myProjects('Not for a project') }], 'Save meeting', function (d, el) { d.id = id || ''; d.invited = ticked(el, 'invited'); return save('saveMeeting', d, 'Meeting saved.'); },
        ticks('Invite', 'invited', folk().filter(function (u) { return u.v !== V.me.id; }), m.invited));
    }
  };
  /** Where the money comes from: a project, an initiative or the office, then one item of its budget. */
  function payFrom(pid, none) {
    var C = V.charge, kindOf = function (k) { return C.filter(function (c) { return c.kind === k; }); }, ready = function (k) { return kindOf(k).filter(function (c) { return c.items.length; })[0]; }, first = V.me.team === 'hq' ? 'office' : runsInitiatives() ? 'initiative' : 'project';
    var sel = pid || (none ? '' : (ready(first) || ready('project') || ready('initiative') || ready('office') || C[0] || {}).id || '');
    var g = (none ? opt([{ v: '', t: none }], sel) : C.length ? '' : opt([{ v: '', t: 'No budget is open to you yet' }], '')) + [['project', 'Projects'], ['initiative', 'Initiatives'], ['office', 'Office']].map(function (k) { var l = kindOf(k[0]); return l.length ? '<optgroup label="' + k[1] + '">' + opt(l.map(function (c) { return { v: c.id, t: c.name + (c.items.length ? '' : ' (no budget yet)') }; }), sel) + '</optgroup>' : ''; }).join('');
    return [{ k: 'projectId', l: 'Paid from', t: 'select', wide: 1, g: g }, { k: 'budgetLine', l: 'Budget item', t: 'select', wide: 1, g: itemOpts(sel) }];
  }
  function source(id) { return V.charge.filter(function (c) { return c.id === id; })[0]; }
  function itemOpts(id) { var c = source(id); return !c ? opt([{ v: '', t: id ? 'Not available' : 'None' }]) : !c.items.length ? opt([{ v: '', t: 'No approved budget yet' }]) : c.items.map(function (l) { return '<option value="' + esc(l.id) + '">' + esc(l.item + (l.left == null ? '' : ', ' + rp(l.left) + ' left')) + '</option>'; }).join(''); }
  /** Says what the chosen item has left once this request is taken off. */
  function room() {
    var box = $('#room'); if (!box) return; var c = source($('#d-projectId').value), l = c && c.items.filter(function (x) { return x.id === $('#d-budgetLine').value; })[0], n = 0;
    if ($('#d-amount')) n = Number(digits($('#d-amount').value)); else dlg.querySelectorAll('.bl [data-money]').forEach(function (i) { n += Number(digits(i.value)); });
    var over = l && l.left != null && n > l.left; box.classList.toggle('warn', !!over);
    box.textContent = !c ? 'This is not taken from any budget.' : !l ? c.name + ' has no approved budget yet. Its project manager has to send one first.' : l.left == null ? 'This comes off "' + l.item + '". You will be told if there is not enough left.' : over ? 'Only ' + rp(l.left) + ' is left on this item, so this is ' + rp(n - l.left) + ' too much.' : rp(l.left) + ' left on this item' + (n ? ', ' + rp(l.left - n) + ' after this request.' : '.');
  }
  function folk(p) { return V.people.filter(function (u) { return u.status !== 'Inactive' && (!p || p.lead === u.id || p.members.indexOf(u.id) >= 0); }).map(function (u) { return { v: u.id, t: u.name }; }); }
  function myProjects(none) { return [{ v: '', t: none }].concat(V.projects.filter(function (p) { return open_(p) && (p.mine || V.me.access.project !== 'user'); }).map(function (p) { return { v: p.id, t: p.name }; })); }
  function levelOpts(id) { var t = V.teams.filter(function (x) { return x.id === id; })[0]; return [{ v: '', t: 'Not set' }].concat((t && t.levels) || []); }
  function ticks(label, name, list, on) { return '<div class="f"><span>' + label + '</span><div class="pickp">' + list.map(function (u) { return '<label class="check"><input type="checkbox" name="' + name + '" value="' + esc(u.v) + '"' + (on.indexOf(u.v) >= 0 ? ' checked' : '') + '> ' + esc(u.t) + '</label>'; }).join('') + '</div></div>'; }
  function ticked(el, name) { return [].map.call(el.querySelectorAll('[name=' + name + ']:checked'), function (c) { return c.value; }); }
  function grab(el) { return [].map.call(el.querySelectorAll('.bl'), function (r) { return { id: r.dataset.id || '', category: $('select', r).value, item: $('[data-item]', r).value.trim(), amount: digits($('[data-money]', r).value), detail: r.dataset.detail || '' }; }).filter(function (l) { return l.item || l.amount; }); }
  function payText(run) {
    var cols = [], proj = run.slips.some(function (x) { return x.projectId; });
    run.slips.forEach(function (x) { x.lines.forEach(function (l) { if (cols.indexOf(l.label) < 0) cols.push(l.label); }); });
    return [['Person'].concat(proj ? ['Project'] : [], cols)].concat(run.slips.map(function (x) { return [x.who].concat(proj ? [x.projectId] : [], cols.map(function (c) { var l = x.lines.filter(function (y) { return y.label === c; })[0]; return l ? l.amount : ''; })); })).map(function (x) { return x.join('\t'); }).join('\n');
  }
  function plain(title, sub, state, body, foot) { show('<form method="dialog"><div class="row between"><div><h2>' + esc(title) + '</h2><span class="small mute">' + sub + '</span></div>' + (state ? pill(state) : '') + '</div>' + body + '<p class="err" role="alert"></p><div class="row" style="justify-content:flex-end">' + btn('close', 'Close') + foot + '</div></form>'); dlg.onsave = null; }
  function openSlip(id) {
    var x = V.payslips.filter(function (y) { return y.id === id; })[0]; if (!x) return;
    var part = function (t, l) { return l.length ? '<h3>' + t + '</h3><dl class="sum">' + l.map(function (y) { return '<dt>' + esc(y.label) + '</dt><dd class="num">' + rp(y.amount).replace('Rp -', '-Rp ') + '</dd>'; }).join('') + '</dl>' : ''; };
    plain('Payslip, ' + month(x.period), esc(V.me.name) + ', paid ' + day(x.paidAt, 1), '', part('Earnings', x.lines.filter(function (l) { return l.amount > 0; })) + part('Deductions', x.lines.filter(function (l) { return l.amount < 0; })) + '<div class="row between note"><strong>Take-home</strong><strong>' + rp(x.net) + '</strong></div>', '');
  }
  function openRun(id) {
    var x = V.payruns.filter(function (y) { return y.id === id; })[0]; if (!x) return; var edit = V.me.access.payroll === 'admin';
    plain('Payroll, ' + month(x.period), 'Prepared by ' + esc(person(x.by).name) + (x.decidedBy ? ', ' + (x.status === 'Draft' ? 'returned' : 'approved') + ' by ' + esc(person(x.decidedBy).name) : ''), x.status,
      (x.note ? '<p class="note' + (x.status === 'Draft' ? ' warn' : '') + '">' + esc(x.note) + '</p>' : '') + table(['Person', '#Take-home'], x.slips.map(function (s) { return { c: ['<strong>' + esc(s.who.indexOf('@') > 0 ? person(s.who).name : s.who + ' (outside)') + '</strong><div class="small mute">' + s.lines.map(function (l) { return esc(l.label) + ': ' + money(l.amount); }).join(', ') + (s.projectId ? ', charged to ' + esc(s.projectId) : '') + '</div>', rp(s.net)] }; }), '') + '<div class="row between note"><strong>' + plural(x.slips.length, 'payslip') + '</strong><strong>' + rp(x.total) + '</strong></div>' +
      (x.signed ? '<span class="ink" data-ink="0"></span>' : '') + (x.canDecide ? field({ k: 'note', l: 'Note (needed to return it)', t: 'area' }) + pad() : x.status === 'Waiting' ? '<p class="note small">Waiting for someone other than ' + esc(person(x.by).name) + ' to approve.</p>' : ''),
      (edit && x.status === 'Draft' ? btn('payroll', 'Edit', '', x.id) + btn('sendRun', 'Send for approval', 'main', x.id) : '') + (x.canDecide ? btn('runNo', 'Return', 'no', x.id) + btn('runYes', 'Sign and approve', 'main', x.id) : '') + (edit && x.status === 'Approved' ? btn('payRun', 'Mark paid', 'main', x.id) : '')); inks(x.id);
  }
  function openTask(id) {
    var t = V.tasks.filter(function (x) { return x.id === id; })[0]; if (!t) return; var p = V.projects.filter(function (x) { return x.id === t.projectId; })[0];
    plain(t.title, esc(p ? p.name : 'No project') + ', added by ' + esc(person(t.createdBy).name), t.status, '<dl><dt>Who</dt><dd>' + esc(person(t.assignee).name) + '</dd><dt>Due</dt><dd class="' + (late(t) ? 'p-bad' : '') + '">' + (t.due ? day(t.due, 1) : 'Not set') + '</dd></dl>' + (t.detail ? '<p class="pre">' + esc(t.detail) + '</p>' : '') +
      '<h3>Comments</h3>' + (t.comments.map(function (c) { return '<div class="row" style="align-items:start;flex-wrap:nowrap">' + av(person(c.by), 'sm') + '<div><strong>' + esc(person(c.by).name) + '</strong> <span class="small mute">' + when(c.at) + '</span><div class="pre">' + esc(c.text) + '</div></div></div>'; }).join('') || '<p class="mute small">None yet.</p>') + field({ k: 'text', l: 'Add a comment', t: 'area' }), (t.canEdit ? btn('task', 'Edit', '', t.id) : '') + '<button class="btn main">Comment</button>');
    dlg.onsave = function (el) { return save('commentTask', { id: id, text: el.elements.text.value }).then(function () { openTask(id); }); };
  }
  function openMeeting(id) {
    var m = V.meetings.filter(function (x) { return x.id === id; })[0]; if (!m) return; var host = m.host === V.me.id, today = m.date === V.today, on = m.status !== 'Cancelled', write = host && on && m.date <= V.today, all = [m.host].concat(m.invited);
    plain(m.title, day(m.date, 1) + ' at ' + esc(m.time) + ', hosted by ' + esc(person(m.host).name), m.status, '<dl>' + (m.place ? '<dt>Where</dt><dd>' + whereIs(m.place) + '</dd>' : '') + '<dt>Present</dt><dd>' + (m.present.map(function (e) { return esc(person(e).name); }).join(', ') || 'Nobody checked in yet') + '</dd><dt>Invited</dt><dd>' + m.invited.map(function (e) { return esc(person(e).name); }).join(', ') + '</dd></dl>' +
      (host && on && today ? '<div class="note row between"><span>Check-in code. Read it out in the room.</span><strong style="font-size:1.375rem;letter-spacing:.08em">' + esc(m.code) + '</strong></div>' : '') + (!host && on && today && !here(m) ? field({ k: 'code', l: 'Check-in code from the host', x: ' inputmode="numeric" maxlength="6"' }) : '') +
      (write ? ticks('Who was there', 'present', all.map(function (e) { return { v: e, t: person(e).name }; }), m.present) + field({ k: 'minutes', l: 'Minutes', t: 'area', v: m.minutes }) : m.minutes ? '<h3>Minutes</h3><p class="pre">' + esc(m.minutes) + '</p>' : ''),
      (host && m.status === 'Planned' ? btn('meetingOff', 'Cancel meeting', 'no', m.id) + btn('meeting', 'Edit', '', m.id) : '') + (write ? '<button class="btn main">Save minutes</button>' : !host && on && today && !here(m) ? '<button class="btn main">Check in</button>' : ''));
    if (write) $('#d-minutes').removeAttribute('maxlength');
    dlg.onsave = write ? function (el) { return save('saveMinutes', { id: id, minutes: el.elements.minutes.value, present: ticked(el, 'present') }, 'Minutes saved.'); } : function (el) { return save('checkIn', { id: id, code: el.elements.code ? el.elements.code.value : '' }, 'You are checked in.'); };
  }
  function bline(l) { return '<div class="bl"' + (l.id ? ' data-id="' + esc(l.id) + '"' : '') + (l.detail ? ' data-detail="' + esc(l.detail) + '" title="' + esc(l.detail) + '"' : '') + '><select aria-label="Category">' + opt(S.cats, l.category) + '</select><input data-item aria-label="Item" placeholder="Item" maxlength="120" value="' + esc(l.item) + '"><input data-money aria-label="Amount" inputmode="numeric" placeholder="Rp" value="' + money(l.amount) + '"><button type="button" class="btn" style="padding:0" data-a="delLine" aria-label="Remove line">' + icon('x') + '</button></div>'; }
  function total() { var n = 0; dlg.querySelectorAll('.bl [data-money]').forEach(function (i) { n += Number(digits(i.value)); }); if ($('#btotal')) $('#btotal').textContent = 'Total ' + rp(n); room(); }

  function openReq(id) {
    var r = V.requests.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    if (r.ext) return openMores(r);
    var sign = r.canDecide || r.canSettle;
    var rows = [['From', esc(person(r.owner).name) + ', ' + esc(place(person(r.owner)))], r.type === 'leave' ? ['Dates', span(r.start, r.end) + ' (' + plural(r.days, 'working day') + ')'] : r.type === 'project' ? ['Dates', span(r.start, r.end)] : [r.type === 'trip' ? 'Estimate' : 'Amount', '<strong>' + rp(r.amount) + '</strong>'], r.type === 'medical' ? ['Receipt date', day(r.start, 1)] : r.type === 'finance' ? ['Needed by', day(r.start, 1)] : r.type === 'trip' ? ['Dates', span(r.start, r.end)] : null, [r.type === 'trip' ? 'Money' : r.type === 'project' ? 'Division' : 'Type', esc(r.category)], r.projectName ? [r.type === 'finance' || r.type === 'trip' ? 'Paid from' : 'Project', esc(r.projectName) + (r.budgetItem ? ', ' + esc(r.budgetItem) : '')] : null, r.file ? ['Document', docBtn(r.id, 'file', r.file)] : null, r.link ? ['Document', '<a href="' + esc(r.link) + '" target="_blank" rel="noopener noreferrer" style="color:inherit">Open link</a>'] : null, r.note ? ['Note', esc(r.note)] : null].filter(Boolean);
    show('<form method="dialog"><div class="row between"><div><h2>' + esc(r.title) + '</h2><span class="small mute">' + esc(r.id) + ', sent ' + when(r.createdAt) + '</span></div>' + pill(r.status) + '</div><dl>' + rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl><div id="paper" hidden></div>' +
      (r.redacted ? '<p class="note small">Health details are visible to HR only.</p>' : '') +
      (r.type === 'budget' ? newBudget(r) : r.lines && r.lines.length ? table(['Item', 'Category', '#Amount'], r.lines.map(function (l) { return { c: [esc(l.item), esc(l.category), rp(l.amount)] }; }), '') : '') + balances(r) + settled(r) +
      '<div><h3 style="margin-bottom:.625rem">Approval</h3><ol class="steps">' + r.steps.map(function (s, i) {
        var d = r.decisions[i], n = stepName(s) + (r.steps.indexOf(s) !== i ? ', second signature' : '');
        return '<li>' + (d ? av(person(d.by), 'sm') : '<span class="av sm more" style="background:var(--raise);color:var(--mute)">' + (i + 1) + '</span>') + '<span><strong>' + n + '</strong> <span class="' + (d ? d.approved ? 'p-ok' : 'p-bad' : 'mute') + '">' + (d ? (d.approved ? 'Approved' : 'Rejected') + ' by ' + esc(person(d.by).name) + ', ' + when(d.at) : r.status !== 'Pending' ? 'Not reached' : i === r.step ? 'Waiting for ' + (r.waitingFor.map(function (w) { return esc(person(w).name); }).join(' or ') || 'nobody. Ask an admin to set an approver') : 'Next') + '</span>' + (d && d.note ? '<br>' + esc(d.note) : '') + (d && d.signed ? '<span class="ink" data-ink="' + i + '"></span>' : '') + '</span></li>';
      }).join('') + (r.paidAt ? '<li>' + av(person(r.paidBy), 'sm') + '<span><strong>Paid</strong> <span class="mute">' + when(r.paidAt) + '</span></span></li>' : '') + '</ol></div>' +
      (sign ? field({ k: 'note', l: 'Note (needed to ' + (r.canSettle ? 'return it' : 'reject') + ')', t: 'area' }) + pad() : '') + '<p class="err" role="alert"></p><div class="row" style="justify-content:flex-end">' + btn('close', 'Close') + (r.canCancel ? btn('cancel', 'Cancel request', 'no', r.id) : '') + (r.canPay ? btn('paid', 'Mark paid', 'main', r.id) : '') + (r.canFileCosts ? btn('tripCosts', 'File real costs', 'main', r.id) : '') + (r.canSettle ? btn('settleNo', 'Return', 'no', r.id) + btn('settleYes', 'Sign and settle', 'main', r.id) : '') + (r.canDecide ? btn('reject', 'Reject', 'no', r.id) + btn('approve', 'Sign and approve', 'main', r.id) : '') + '</div></form>');
    dlg.onsave = null; inks(r.id);
  }

  /** What every item of the budget has left, with the one this request takes from first. */
  function balances(r) {
    if (!r.items || !r.items.length || r.type === 'budget') return '';
    var L = r.items.slice().sort(function (a, b) { return (b.id === r.budgetLine) - (a.id === r.budgetLine); });
    return '<div><h3 style="margin-bottom:.375rem">Remaining budget, ' + esc(r.projectName) + '</h3>' + table(['Item', '#Budget', '#Left now', '#After this'], L.map(function (l) { var on = l.id === r.budgetLine; return { c: [(on ? '<span class="tag">This request</span>' : '') + itemName(l), rp(l.amount), left(l.left), on ? left(l.left - r.amount) : '<span class="mute">No change</span>'] }; }), '') + '</div>';
  }
  function newBudget(r) {
    var old = r.items || [];
    return table(['Item', '#New budget'].concat(old.length ? ['#Now', '#Charged so far'] : []), r.lines.map(function (l) { var o = old.filter(function (x) { return x.id === l.id; })[0]; return { c: [itemName(l), '<strong>' + rp(l.amount) + '</strong>'].concat(old.length ? [o ? rp(o.amount) : '<span class="mute">New</span>', o ? rp(o.used + o.waiting) : ''] : []) }; }), '') +
      old.filter(function (o) { return !r.lines.some(function (l) { return l.id === o.id; }); }).map(function (o) { return '<p class="small mute">Removed: ' + esc(o.item) + ', ' + rp(o.amount) + '</p>'; }).join('');
  }

  // ---------- uploaded documents ----------
  var paper = null;
  function docBtn(id, part, f) { return '<button type="button" class="link doc" data-a="doc" data-v="' + esc(id + '|' + part) + '">' + icon('file') + '<span>' + esc(f.name) + '</span></button>'; }
  function openDoc(v) {
    var a = v.split('|'), box = $('#paper'); if (paper && paper.v === v && !box.hidden) { box.hidden = true; return; }
    box.hidden = false; box.innerHTML = '<div class="row"><span class="spin"></span>Opening the document</div>';
    call('file', { id: a[0], part: a[1] }).then(function (r) {
      if (!box.isConnected) return; if (!r.ok) throw new Error(r.message); paper = { v: v, name: r.name, type: r.type, data: r.data };
      var pic = /^image\/(jpeg|png)$/.test(r.type); box.innerHTML = (pic ? '<img alt="' + esc(r.name) + '" src="data:' + r.type + ';base64,' + r.data + '">' : '<p>' + esc(r.name) + ' opens in its own app.</p>') + btn('docSave', 'Download', 'sm', '', 'down');
    }).catch(function (e) { if (box.isConnected) box.innerHTML = '<p class="p-bad">' + esc(e.message) + '</p>'; });
  }
  function saveDoc() { if (paper) hand(paper.name, bytes(paper.data), paper.type); }

  // ---------- signatures, drawn by hand ----------
  var stroke = '';
  function pad() { stroke = ''; return '<div class="f"><span class="row between"><span>Your signature</span><button type="button" class="link small" data-a="wipe">Clear</button></span><svg id="pad" viewBox="0 0 300 90" role="img" aria-label="Signature box. Draw with a finger, pen or mouse."><path class="rule" d="M20 70H280"/><path id="ink" d=""/></svg><small class="mute">Draw it with your finger, pen or mouse. Every approval needs its own.</small></div>'; }
  function drawn(d) { return /^[ML\d ]+$/.test(d) ? '<svg viewBox="0 0 300 90" role="img" aria-label="Signature"><path d="' + d + '"/></svg>' : ''; }
  function inks(id) {
    if (!dlg.querySelector('[data-ink]')) return;
    call('signatures', { id: id }).then(function (r) { if (r.ok) dlg.querySelectorAll('[data-ink]').forEach(function (e) { e.innerHTML = drawn(e.dataset.ink === 'settle' ? r.settle : r.signs[Number(e.dataset.ink)] || ''); }); }).catch(function () {});
  }
  (function () {
    var on = false, lx = 0, ly = 0;
    function at(e) { var b = $('#pad').getBoundingClientRect(), k = Math.min(b.width / 300, b.height / 90), c = function (v, m) { return Math.max(0, Math.min(m, Math.round(v))); }; return [c((e.clientX - b.left - (b.width - 300 * k) / 2) / k, 300), c((e.clientY - b.top - (b.height - 90 * k) / 2) / k, 90)]; }
    function put(c, p) { if (stroke.length < 5900) { stroke += c + p[0] + ' ' + p[1]; lx = p[0]; ly = p[1]; $('#ink').setAttribute('d', stroke); } }
    dlg.addEventListener('pointerdown', function (e) { var s = e.target.closest('#pad'); if (!s) return; e.preventDefault(); on = true; $('.err', dlg).textContent = ''; try { s.setPointerCapture(e.pointerId); } catch (x) {} put('M', at(e)); });
    dlg.addEventListener('pointermove', function (e) { if (!on || !$('#pad')) return; (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).concat(e).forEach(function (v) { var p = at(v); if (Math.abs(p[0] - lx) + Math.abs(p[1] - ly) >= 2) put('L', p); }); });
    ['pointerup', 'pointercancel'].forEach(function (t) { dlg.addEventListener(t, function () { on = false; }); });
  })();

  // ---------- Excel budget ----------
  function bytes(b64) { var s = atob(b64), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  async function unzip(file) {
    var b = await file.arrayBuffer(), v = new DataView(b), e = b.byteLength - 22, out = {}, T = new TextDecoder();
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('That is not an .xlsx file. Save it as Excel Workbook and try again.');
    for (var n = v.getUint16(e + 10, true), at = v.getUint32(e + 16, true); n--;) {
      var len = v.getUint16(at + 28, true), off = v.getUint32(at + 42, true); out[T.decode(new Uint8Array(b, at + 46, len))] = { how: v.getUint16(at + 10, true), from: off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), size: v.getUint32(at + 20, true) };
      at += 46 + len + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
    return async function (name) { var f = out[name]; if (!f) return null; var d = new Blob([new Uint8Array(b, f.from, f.size)]); return new DOMParser().parseFromString(await new Response(f.how ? d.stream().pipeThrough(new DecompressionStream('deflate-raw')) : d).text(), 'text/xml'); };
  }
  /** Reads the sheet "Budget" of the template: a group starts where column A says "1. ", then Item, Qty, Unit, Times, Unit price. */
  async function readBudget(file) {
    if (file.size > 3e6) throw new Error('That file is too big for a budget.');
    var get = await unzip(file), all = function (x, t) { return x ? [].slice.call(x.getElementsByTagNameNS('*', t)) : []; }, sheet = all(await get('xl/workbook.xml'), 'sheet').filter(function (s) { return s.getAttribute('name').trim().toLowerCase() === 'budget'; })[0];
    if (!sheet) throw new Error('This file has no sheet called "Budget". Use the template.');
    var rid = sheet.getAttribute('r:id'), rel = all(await get('xl/_rels/workbook.xml.rels'), 'Relationship').filter(function (r) { return r.getAttribute('Id') === rid; })[0], path = rel.getAttribute('Target').replace(/^\//, ''); if (path.indexOf('xl/') !== 0) path = 'xl/' + path;
    var words = all(await get('xl/sharedStrings.xml'), 'si').map(function (s) { return all(s, 't').map(function (t) { return t.textContent; }).join(''); }), cat = '', lines = [];
    all(await get(path), 'row').forEach(function (row) {
      var c = {}, n = row.getAttribute('r');
      all(row, 'c').forEach(function (x) { var v = all(x, 'v')[0], t = x.getAttribute('t'); c[String(x.getAttribute('r')).replace(/\d/g, '')] = t === 's' ? words[Number(v && v.textContent)] || '' : t === 'inlineStr' ? all(x, 't').map(function (y) { return y.textContent; }).join('') : v ? v.textContent : ''; });
      var h = String(c.A || '').match(/^\s*([1-4])\. /); if (h) { cat = V.lists.budget[h[1] - 1]; return; }
      if (!cat) return;
      var num = function (k, none) { var s = String(c[k] || '').replace(/rp|\s/gi, ''); if (!s) return none; if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); if (!/^\d+(\.\d+)?(e\+?\d+)?$/i.test(s)) throw new Error('Row ' + n + ', column ' + k + ': "' + c[k] + '" is not a number.'); return Number(s); };
      var item = String(c.B || '').trim(), q = num('C', 1), t = num('E', 1), price = num('F', 0), sum = Math.round(q * t * price);
      if (!item && !sum) return;
      if (!item) throw new Error('Row ' + n + ' has a price but no item name.'); if (!sum) throw new Error('Row ' + n + ', "' + item.slice(0, 40) + '", has no price.');
      lines.push({ category: cat, item: item.slice(0, 120), amount: sum, detail: q === 1 && t === 1 ? '' : (q.toLocaleString('id-ID') + ' ' + String(c.D || '').trim() + (t === 1 ? '' : ' x ' + t.toLocaleString('id-ID')) + ' x ' + rp(price)).replace(/ +/g, ' ').slice(0, 160) });
    });
    if (!lines.length) throw new Error('No costs found. Fill the yellow cells on the sheet "Budget".');
    if (lines.length > 60) throw new Error('That is ' + lines.length + ' lines. Keep it to 60.');
    return lines;
  }

  function settled(r) {
    var x = r.settle; if (!x) return '';
    var d = x.amount - (r.category === V.lists.tripPay[0] ? r.amount : 0), t = d > 0 ? 'The company owes ' + rp(d) : d < 0 ? rp(-d) + ' of the advance goes back' : 'Nothing left to settle';
    return '<h3>Real costs, ' + rp(x.amount) + '</h3>' + table(['Item', 'Category', '#Amount'], x.lines.map(function (l) { return { c: [esc(l.item), esc(l.category), rp(l.amount)] }; }), '') + '<p class="note' + (x.status === 'Returned' ? ' warn' : '') + '"><strong>' + t + '.</strong> ' + (x.status === 'Waiting' ? 'Waiting for finance.' : x.status === 'Settled' ? 'Settled by ' + esc(person(x.by).name) + '.' : 'Sent back by ' + esc(person(x.by).name) + ': ' + esc(x.note)) + ''  + (x.file ? docBtn(r.id, 'costs', x.file) : x.link ? ' <a href="' + esc(x.link) + '" target="_blank" rel="noopener noreferrer" style="color:inherit">Receipts</a>' : '') + (x.signed ? '<span class="ink" data-ink="settle"></span>' : '') + '</p>';
  }
  function openMores(r) {
    var names = function (l) { return l.map(function (e) { return esc(person(e).name); }).join(', '); };
    show('<form method="dialog"><div class="row between"><div><h2>' + esc(r.title) + '</h2><span class="small mute">' + esc(r.id) + (r.createdAt ? ', sent ' + when(r.createdAt) : '') + '</span></div>' + pill(r.status) + '</div><dl><dt>From</dt><dd>' + esc(person(r.owner).name) + '</dd><dt>Amount</dt><dd><strong>' + rp(r.amount) + '</strong></dd><dt>Type</dt><dd>' + esc(r.category) + '</dd>' + (r.link ? '<dt>Document</dt><dd><a href="' + esc(r.link) + '" target="_blank" rel="noopener noreferrer" style="color:inherit">Open PDF</a></dd>' : '') + '</dl>' +
      table(['Item', 'Project', '#Amount'], r.lines.map(function (l) { return { c: [esc(l.item) + '<div class="small mute">' + esc(l.category) + (l.file ? ', <a href="' + esc(l.file) + '" target="_blank" rel="noopener noreferrer" style="color:inherit">receipt</a>' : '') + '</div>', esc(l.project), rp(l.amount)] }; }), 'No items listed.') +
      '<div><h3 style="margin-bottom:.625rem">Approval</h3><ol class="steps">' + r.levels.map(function (l) {
        var s = l.status === 'Approved' || l.status === 'Rejected' || l.status === 'Cancelled', t = s ? l.status + (l.by.length ? ' by ' + names(l.by) : '') + (l.at ? ', ' + when(l.at) : '') : l.status === 'Pending' ? 'Waiting for ' + (names(r.waitingFor) || 'nobody. Check the approval levels in Mores') + (l.by.length ? '. Already signed by ' + names(l.by) : '') : r.status === 'Pending' ? 'Next' : 'Not reached';
        return '<li>' + (l.by.length ? av(person(l.by[0]), 'sm') : '<span class="av sm more" style="background:var(--raise);color:var(--mute)">' + l.level + '</span>') + '<span><strong>Level ' + l.level + '</strong> <span class="' + (l.status === 'Approved' ? 'p-ok' : l.status === 'Rejected' ? 'p-bad' : 'mute') + '">' + t + '</span>' + (l.note ? '<br>' + esc(l.note) : '') + '</span></li>';
      }).join('') + '</ol></div>' + (r.canDecide ? '<p class="note small">You sign this in the Mores finance app, which stores your signature and makes the PDF.</p>' : '') +
      '<div class="row" style="justify-content:flex-end">' + btn('close', 'Close') + outBtn('id=' + r.id, r.canDecide ? 'Review and sign' : 'Open in Mores', r.canDecide ? 'main' : '') + '</div></form>');
    dlg.onsave = null;
  }

  function csv(name, rows) {
    rows = [rows[0].map(Lang.say)].concat(rows.slice(1)); // the header follows the chosen language
    return hand(name, '\ufeff' + rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); if (/^[=+\-@\t\r]/.test(c) && isNaN(c)) c = "'" + c; return '"' + c.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n'), 'text/csv');
  }
  async function hand(name, data, type) {
    var file = new Blob([data], { type: type });
    if (window.claude && claude.use) { // the hosted demo: a page there cannot start a download itself
      try { var d = await claude.use('downloads'); if (!d) return toast('Downloads are not available in this view.'); await d.save({ filename: name, data: file }); } catch (e) { toast('The file was not saved.'); }
      return;
    }
    var a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  // ---------- events ----------
  function guard(p, el) {
    var box = el && $('.err', el); if (busy) return; busy = true; if (box) box.textContent = '';
    var b = el ? el.querySelectorAll('button') : []; b.forEach(function (x) { x.disabled = true; });
    p().catch(function (e) { if (box && box.isConnected) box.textContent = e.message; else toast(e.message); }).then(function () { busy = false; b.forEach(function (x) { x.disabled = false; }); });
  }
  var A = {
    go: go, tab: function (v) { S.tab = v; render(); }, close: function () { dlg.close(); }, req: openReq,
    project: function (v) { S.project = v; S.page = pageOf(proj()); S.tab = ''; render(); scrollTo(0, 0); },
    layout: function (v) { S.people = v; document.querySelectorAll('[data-a=layout]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === v); }); $('#plist').innerHTML = plist(); },
    away: function () { toast(LIVE ? 'That link is not set up yet. Ask an admin.' : 'In the live app this opens the Mores App.'); },
    importPeople: function () { guard(function () { return save('importPeople', {}, 'People added as User. Set their team and role now.'); }); },
    new: function () {
      if (V.mores) return show('<div class="in"><h2>What do you need?</h2><div class="choice">' + [['lilac', 'cuti', 'Off days', 'Opens the Mores App'], ['mint', 'medical', 'Medical claim', 'Opens the Mores App'], ['peach', 'finance', 'Finance submission', 'Opens the Mores finance app']].map(function (x) { return out(x[1], x[0], esc(x[2]) + '<small>' + x[3] + '</small>'); }).join('') + (V.me.can.addProject ? '<button type="button" class="sky" data-a="editProject">Set up project<small>Team, dates and budget</small></button>' : '') + '</div><div class="row" style="justify-content:flex-end">' + btn('close', 'Cancel') + '</div></div>');
      show('<div class="in"><h2>What do you need?</h2><div class="choice"><button type="button" class="lilac" data-a="leave">Off days<small>Annual, sick or special leave</small></button><button type="button" class="mint" data-a="medical">Medical claim<small>Reimburse a receipt</small></button><button type="button" class="peach" data-a="finance">Fund request or reimbursement<small>Also vendor payments</small></button><button type="button" style="background:#f3dc97" data-a="trip">Business trip<small>Plan it and ask for money</small></button>' + V.me.can.adds.map(function (k) { return '<button type="button" class="sky" data-a="editProject" data-v="kind:' + k + '">' + { project: 'New project<small>Propose work for a client</small>', initiative: 'New initiative<small>Propose Mores Research or Creative work</small>', office: 'Office budget<small>Propose a budget for running the office</small>' }[k] + '</button>'; }).join('') + '</div><div class="row" style="justify-content:flex-end">' + btn('close', 'Cancel') + '</div></div>');
    },
    newJob: function () { show('<div class="in"><h2>What do you hand over?</h2><div class="choice">' + [['sky', 'project', 'New project', 'Work for a client'], ['mint', 'initiative', 'New initiative', 'Mores Research or Creative'], ['peach', 'run', 'Running project', 'Give it to another project manager']].filter(function (x) { return !V.mores || x[1] !== 'project'; }).map(function (x) { return '<button type="button" class="' + x[0] + '" data-a="job" data-v="' + x[1] + '">' + x[2] + '<small>' + x[3] + '</small></button>'; }).join('') + '</div><div class="row" style="justify-content:flex-end">' + btn('close', 'Cancel') + '</div></div>'); },
    openJob: openJob, jobYes: function (v) { both('answerJob', v, true, 'Accepted. Send the budget next.'); }, jobNo: function (v) { both('answerJob', v, false, 'Sent back to the BOD.'); }, jobOff: function (v) { both('cancelJob', v, true, 'Job order withdrawn.'); }, jobGo: function (v) { dlg.close(); A.project(v); },
    week: function (v) { S.from = v === '0' ? '' : Core.addDays(S.from || V.today, Number(v)); if (S.from === V.today) S.from = ''; render(); }, event: openEvent,
    dayList: function (d) { show('<div class="in"><h2>' + day(d, 1) + '</h2><div class="stackv" style="gap:.25rem">' + eventsOn(d).map(eventBtn).join('') + '</div><div class="row" style="justify-content:flex-end">' + btn('close', 'Close') + '</div></div>'); },
    me: function () { show('<div class="in"><div class="row" style="flex-wrap:nowrap">' + av({ name: V.me.name, team: V.me.team }, 'lg') + '<div><h2>' + esc(V.me.name) + '</h2><span class="mute">' + esc(place(V.me)) + '</span><div class="small mute">' + esc(V.me.id) + '</div></div></div><div class="row" style="justify-content:flex-end">' + (LIVE ? '' : btn('logout', 'Switch person', '', '', 'out')) + btn('meGo', 'Appearance') + btn('close', 'Close') + '</div></div>'); }, meGo: function () { dlg.close(); go('settings/look'); },
    take: function (v) { guard(function () { return save('takeTask', { id: v }, 'It is yours now.'); }); },
    approve: function (v) { decide(v, true); }, reject: function (v) { decide(v, false); },
    cancel: function (v) { guard(function () { return save('cancel', { id: v }, 'Request cancelled.'); }, $('form', dlg)); },
    paid: function (v) { guard(function () { return save('markPaid', { id: v }, 'Marked as paid.'); }, dlg.open ? $('form', dlg) : null); },
    slip: openSlip, run: openRun, openTask: openTask, openMeeting: openMeeting, own: function (v) { S.own = v; render(); }, kind: function (v) { S.kind = v; render(); }, doc: openDoc, docSave: saveDoc,
    move: function (v) { // the card moves at once and goes back if the server says no
      var a = v.split('|'), t = V.tasks.filter(function (x) { return x.id === a[0]; })[0], old = t && t.status; if (!t || old === a[1]) return; if (busy) return toast('Still saving. Try again in a moment.');
      t.status = a[1]; render(); guard(function () { return save('moveTask', { id: a[0], status: a[1] }, 'Moved to ' + a[1] + '.').catch(function (e) { t.status = old; render(); throw e; }); });
    },
    settleYes: function (v) { both('settleTrip', v, true, 'Trip settled.'); }, settleNo: function (v) { both('settleTrip', v, false, 'Sent back to the traveller.'); },
    sendRun: function (v) { both('sendPayroll', v, true, 'Payroll sent for approval.'); }, runYes: function (v) { both('decidePayroll', v, true, 'Payroll approved.'); }, runNo: function (v) { both('decidePayroll', v, false, 'Payroll returned.'); }, payRun: function (v) { both('payPayroll', v, true, 'Payroll paid. Payslips are visible now.'); },
    meetingOff: function (v) { both('cancelMeeting', v, true, 'Meeting cancelled.'); },
    wall: function (v) { guard(function () { return save('saveRules', { background: { id: v } }, 'Background changed for everyone.'); }); },
    pref: function (v) { // shows at once, then saves to the account
      var p = prefs(), a = v.split(':'); p[a[0]] = a[1]; if (a[0] !== 'size') { MINE[a[0]] = a[1]; try { localStorage.setItem('mores-look', JSON.stringify(MINE)); } catch (e) {} }
      if (!V) return login(); V.me.prefs = p; render(); var b = $('[data-a=pref][data-v="' + v + '"]') || $('.tools [data-v^="' + a[0] + ':"]'); if (b) b.focus();
      call('savePrefs', p).then(function (r) { if (!r.ok) throw new Error(r.message); }).catch(function (e) { toast(e.message); });
    },
    addLine: function () { $('#lines').insertAdjacentHTML('beforeend', bline({ category: S.cats[S.cats.length - 1], item: '', amount: '' })); }, delLine: function (v, el) { el.closest('.bl').remove(); total(); },
    csvMe: function () { csv('my-requests-' + V.today + '.csv', [['ID', 'Type', 'Title', 'Start', 'End', 'Days', 'Amount', 'Project', 'Status']].concat(mine().map(function (r) { return [r.id, r.type, r.title, r.start, r.end, r.days, r.amount, r.projectName, r.status]; }))); },
    csvTx: function () { csv('transactions-' + V.today + '.csv', [['ID', 'Type', 'Title', 'From', 'Filed', 'Days', 'Amount', 'Project', 'Status', 'Now with']].concat(txList().map(function (r) { return [r.id, kindName(r), r.title, person(r.owner).name, r.createdAt.slice(0, 10), r.days, r.amount, r.projectName, r.status, r.status === 'Pending' ? r.waitingFor.join(' ') : '']; }))); },
    csvBud: function () { csv('project-budgets-' + V.today + '.csv', [['ID', 'Name', 'Kind', 'Division', 'Project manager', 'Status', 'Approved budget', 'Used', 'Used %', 'Waiting', 'Remaining']].concat(dash().filter(live).map(function (p) { var m = p.money; return [p.id, p.name, p.kind, teamName(p.division), person(p.lead).name, p.status, m.planned, m.spent, share(p), m.waiting, m.planned - m.spent]; }))); },
    csvMonth: function () { var l = scoped(dash().filter(live)), w = span12(l), rows = [['Month', 'ID', 'Name', 'Collected', 'Not collected yet', 'Cost']]; l.forEach(function (p) { perMonth([p], w).forEach(function (o) { if (o.paid || o.open || o.cost) rows.push([o.m, p.id, p.name, o.paid, o.open, o.cost]); }); }); csv('billing-and-cost-' + V.today + '.csv', rows); },
    template: function () { hand('MORES-Project-Budget.xlsx', bytes(TEMPLATE), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); },
    wipe: function () { stroke = ''; $('#ink').setAttribute('d', ''); },
    csvAll: function () { if (V.mores) return csv('projects-per-person-' + V.today + '.csv', [['Name', 'Email', 'Team', 'Projects']].concat(V.company.map(function (c) { var u = person(c.id); return [u.name, u.id, teamName(u.team), c.projects]; }))); csv('company-allowances-' + V.today + '.csv', [['Name', 'Email', 'Team', 'Leave quota', 'Leave used', 'Leave waiting', 'Medical quota', 'Medical used', 'Medical waiting', 'Projects']].concat(V.company.map(function (c) { var u = person(c.id); return [u.name, u.id, teamName(u.team), c.leave.quota, c.leave.used, c.leave.held, c.medical.quota, c.medical.used, c.medical.held, c.projects]; }))); },
    enter: function (v) { Mock.user = v; S.page = 'dashboard'; S.tab = S.project = S.q = S.team = S.status = ''; try { sessionStorage.setItem('mores-user', v); sessionStorage.removeItem('mores-page'); } catch (e) {} start(); scrollTo(0, 0); },
    logout: function () { if (dlg.open) dlg.close(); Mock.user = ''; try { sessionStorage.removeItem('mores-user'); } catch (e) {} login(); scrollTo(0, 0); },
    reset: function () { Mock.reset(); login(); toast('Demo data is fresh again.'); }
  };
  function both(action, id, yes, done) { var el = $('form', dlg); guard(function () { return save(action, { id: id, approve: yes, note: el.elements.note ? el.elements.note.value : '', sign: stroke }, done); }, el); }
  function decide(id, yes) { var el = $('form', dlg); guard(function () { return save('decide', { id: id, approve: yes, note: el.elements.note.value, sign: stroke }, yes ? 'Signed and approved.' : 'Rejected.'); }, el); }

  document.addEventListener('click', function (e) {
    if (e.target === dlg) return dlg.close();
    var el = e.target.closest('[data-a]'); if (!el) return;
    var a = el.dataset.a; if (A[a]) A[a](el.dataset.v, el); else if (F[a]) { S.form = [a, el.dataset.v]; F[a](el.dataset.v); }
  });
  document.addEventListener('submit', function (e) {
    e.preventDefault(); var el = e.target, f = el.dataset.f;
    if (f === 'teams') guard(function () { return save('saveTeams', { teams: [].map.call(el.querySelectorAll('[data-team]'), function (r) { return { id: r.dataset.team, name: $('[data-k=name]', r).value.trim(), levels: $('[data-k=levels]', r).value.split(',').map(function (x) { return x.trim(); }).filter(Boolean), lead: $('[data-k=lead]', r).value, adds: [].map.call(r.querySelectorAll(':checked[type=checkbox]'), function (c) { return c.value; }) }; }).filter(function (t) { return t.name; }) }, 'Teams saved.'); }, el);
    else if (f === 'rules') guard(function () { var d = {}, x = el.elements; if (x.leaveQuota) { d.leaveQuota = x.leaveQuota.value; d.medicalQuota = digits(x.medicalQuota.value); d.holidays = x.holidays.value.split(/[\s,;]+/).filter(Boolean); } if (x.oneBodUpTo) d.oneBodUpTo = digits(x.oneBodUpTo.value); if (x.emailNotices) d.emailNotices = x.emailNotices.checked; return save('saveRules', d, 'Rules saved.'); }, el);
    else if (f === 'cal') guard(function () { return save('saveRules', { calendars: [].map.call(el.querySelectorAll('[data-cal]'), function (r) { return { name: $('[data-k=name]', r).value.trim(), id: $('[data-k=id]', r).value.trim() }; }).filter(function (c) { return c.id || c.name; }), calendarOut: $('#c-out').value }, 'Calendars saved.').then(function () { CAL = {}; }); }, el);
    else if (dlg.onsave) guard(function () { return dlg.onsave(el); }, el);
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'd-team' && $('#d-level')) $('#d-level').innerHTML = opt(levelOpts(t.value), '');
    if (t.id === 'xl' && t.files[0]) { var box = $('.err', dlg); box.textContent = ''; return readBudget(t.files[0]).then(function (l) { $('#lines').innerHTML = l.map(bline).join(''); total(); toast(plural(l.length, 'line') + ' read from Excel. Check them, then send.'); }).catch(function (x) { box.textContent = x.message; }).then(function () { t.value = ''; }); }
    if ('money' in t.dataset && t.closest('.bl')) { delete t.closest('.bl').dataset.detail; t.closest('.bl').removeAttribute('title'); }
    if (t.id === 'd-projectId' && $('#d-budgetLine')) $('#d-budgetLine').innerHTML = itemOpts(t.value);
    if (t.id === 'd-projectId' || t.id === 'd-budgetLine') room();
    if (t.type === 'file' && t.closest('.drop') && t.id !== 'wallfile') { $('[data-name]', t.closest('.drop')).textContent = t.files[0] ? t.files[0].name : 'Choose a file'; t.closest('.drop').classList.toggle('has', !!t.files[0]); }
    if ('money' in t.dataset) { var n = digits(t.value).slice(0, 13); t.value = n ? money(n) : ''; total(); }
    if (t.id === 'p-q') S.pq = t.value; if (t.id === 'p-t') S.pt = t.value; if (/^p-/.test(t.id)) $('#rlist').innerHTML = roleList();
    if (t.id === 'wallfile' && t.files[0]) return guard(function () { return takeFile(t, 1920).then(function (f) { return save('saveRules', { background: { id: 'custom', file: f } }, 'Picture set for everyone.'); }); }, t.closest('.panel'));
    if (/^(r-scope|r-when|k-p)$/.test(t.id)) { S[{ 'r-scope': 'rs', 'r-when': 'rw', 'k-p': 'tp' }[t.id]] = t.value; render(); $('#' + t.id).focus(); return; }
    if (t.id === 'f-q') S.q = t.value; if (t.id === 'f-team') S.team = t.value; if (t.id === 'f-status') S.status = t.value;
    if (t.id === 't-q') S.tq = t.value; if (t.id === 't-type') S.ttype = t.value; if (t.id === 't-stat') S.tstat = t.value;
    if (/^t-/.test(t.id)) $('#tlist').innerHTML = txTable();
    if (/^f-/.test(t.id)) $('#plist').innerHTML = plist();
    if ($('#sum') && dlg.contains(t)) { var x = t.form.elements, a = x.start.value, b = x.end.value, d = a && b && a <= b && Date.parse(b) - Date.parse(a) < 366 * 864e5 ? Core.workingDays(a, b, V.rules.holidays) : 0, left = V.me.leave.left; $('#sum').textContent = !d ? left + ' days of annual leave left.' : plural(d, 'working day') + (x.category.value === 'Annual leave' && a.slice(0, 4) === V.today.slice(0, 4) ? '. ' + (d > left ? 'You only have ' + left + ' left.' : 'You will have ' + (left - d) + ' left.') : '.'); }
  });

  // ---------- drag a task card ----------
  var held = null, justDropped = false;
  function letGo(drop) {
    var h = held; held = null; if (!h) return; clearTimeout(h.wait); if (!h.ghost) return;
    h.ghost.remove(); h.card.classList.remove('lifted'); document.querySelectorAll('.col.over').forEach(function (c) { c.classList.remove('over'); });
    justDropped = true; setTimeout(function () { justDropped = false; }, 0); if (drop && h.col) A.move(h.card.dataset.task + '|' + h.col.dataset.col);
  }
  function lift() { var h = held, b = h.card.getBoundingClientRect(); h.ghost = h.card.cloneNode(true); h.ghost.className += ' ghost'; h.ghost.style.width = b.width + 'px'; h.dx = h.x - b.left; h.dy = h.y - b.top; document.body.appendChild(h.ghost); h.card.classList.add('lifted'); carry(h.x, h.y); }
  function carry(x, y) {
    var h = held, at, b = $('.board'), r = b.getBoundingClientRect(); h.ghost.style.transform = 'translate(' + (x - h.dx) + 'px,' + (y - h.dy) + 'px) rotate(2deg)';
    if (x > r.right - 36) b.scrollLeft += 14; else if (x < r.left + 36) b.scrollLeft -= 14;
    at = document.elementFromPoint(x, y); h.col = at && at.closest('[data-col]'); document.querySelectorAll('.col').forEach(function (c) { c.classList.toggle('over', c === h.col); });
  }
  document.addEventListener('pointerdown', function (e) {
    var c = e.target.closest('.task.can'); if (!c || e.button || e.target.closest('.btn,.orb')) return;
    held = { card: c, x: e.clientX, y: e.clientY, id: e.pointerId }; if (e.pointerType === 'touch') held.wait = setTimeout(function () { if (held) lift(); }, 280);
  });
  document.addEventListener('pointermove', function (e) {
    if (!held || e.pointerId !== held.id) return; if (held.ghost) return carry(e.clientX, e.clientY);
    if (Math.abs(e.clientX - held.x) + Math.abs(e.clientY - held.y) > 7) { if (e.pointerType === 'touch') return letGo(); lift(); carry(e.clientX, e.clientY); }
  });
  document.addEventListener('pointerup', function () { letGo(true); }); document.addEventListener('pointercancel', function () { letGo(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { letGo(); untip(); } });
  document.addEventListener('touchmove', function (e) { if (held && held.ghost) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', function (e) { if (held && held.ghost) e.preventDefault(); });
  document.addEventListener('dragstart', function (e) { if (held) e.preventDefault(); });
  document.addEventListener('click', function (e) { if (justDropped) { e.stopPropagation(); e.preventDefault(); } }, true);

  // ---------- numbers behind a bar ----------
  function untip() { var t = $('#tip'); if (t) t.hidden = true; }
  function showTip(e) {
    var el = e.target.closest && e.target.closest('[data-tip]'), t = $('#tip'); if (!el) return untip();
    if (!t) { t = document.createElement('div'); t.id = 'tip'; document.body.appendChild(t); }
    if (t.of !== el || t.hidden) { t.of = el; t.innerHTML = el.dataset.tip.split('\n').map(function (x) { return '<div>' + esc(x) + '</div>'; }).join(''); t.hidden = false; }
    var b = el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight, x = e.clientX || b.left + b.width / 2, y = e.clientX ? Math.min(b.top, e.clientY) : b.top; t.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; t.style.top = (y - h - 10 < 8 ? b.bottom + 10 : y - h - 10) + 'px';
  }
  document.addEventListener('pointerover', showTip); document.addEventListener('focusin', showTip); document.addEventListener('scroll', untip, true);
  var rs; addEventListener('resize', function () { clearTimeout(rs); rs = setTimeout(lens, 150); });

  // ---------- demo page ----------
  function fields() { return [].slice.call(document.querySelectorAll('#app input,#app select,#app textarea,#dlg input,#dlg select,#dlg textarea')); }
  function demo(was) {
    try { Mock.user = sessionStorage.getItem('mores-user') || ''; } catch (e) {}
    if (was) Mock.user = was.user;
    if (!Mock.user) return login();
    start().then(function () { // a new version of the page reloads it: put back the open form and what was typed
      if (!was || !V) return;
      S.page = was.at[0]; S.tab = was.at[1]; S.project = was.at[2]; render();
      if (was.form && F[was.form[0]]) { S.form = was.form; F[was.form[0]](was.form[1]); }
      while (was.form && $('#lines') && fields().length < was.typed.length) A.addLine();
      var now = fields(); if (now.length !== was.typed.length) return;
      now.forEach(function (e, i) { if (e.type === 'checkbox') e.checked = was.typed[i]; else if (e.type !== 'file') e.value = was.typed[i]; if (e.isConnected) e.dispatchEvent(new Event('input', { bubbles: true })); });
    });
  }
  if (LIVE) return start();
  // The hosting page may switch the theme from outside. The app's own setting wins.
  new MutationObserver(function () { var r = document.documentElement, t = prefs().theme; if (r.dataset.theme !== t) r.dataset.theme = t; }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  var hot = window.claude && claude.hot;
  if (hot && hot.snapshot) hot.snapshot(function () { return { user: Mock.user, at: [S.page, S.tab, S.project], form: dlg.open ? S.form : null, typed: fields().map(function (e) { return e.type === 'checkbox' ? e.checked : e.type === 'file' ? '' : e.value; }) }; });
  if (hot && hot.ready) hot.ready(function (d) { demo(d && d.typed ? d : null); }); else demo(hot && hot.data && hot.data.typed ? hot.data : null);
})();

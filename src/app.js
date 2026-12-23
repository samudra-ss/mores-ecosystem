(function () {
  'use strict';
  var LIVE = typeof google !== 'undefined' && google.script && google.script.run;
  var MARK = '__MARK__', MARK_LIGHT = '__MARK_LIGHT__';
  var V = null, S = { page: 'dashboard', tab: '', project: '', people: 'table', q: '', team: '', status: '' }, busy = false;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var app = $('#app'), dlg = $('#dlg');

  // ---------- formatting ----------
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function rp(n) { return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); }
  function rps(n) { n = Number(n || 0); var a = Math.abs(n), f = function (d, u) { return 'Rp ' + (Math.round(n / d * 10) / 10) + ' ' + u; }; return a >= 1e9 ? f(1e9, 'bn') : a >= 1e6 ? f(1e6, 'mn') : a >= 1e3 ? f(1e3, 'k') : rp(n); }
  function day(d, y) { return d ? new Date(d.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: y ? 'numeric' : undefined, timeZone: 'UTC' }) : ''; }
  function when(iso) { return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  function span(a, b) { return a === b ? day(a) : day(a) + ' to ' + day(b); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function month(p) { return new Date(p + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }); }
  function pct(a, b) { return b > 0 ? Math.max(0, Math.min(100, a / b * 100)) : 0; }
  function lab(m) { return { hr: 'Human Resource', finance: 'The Financier', project: 'The Project', report: 'The Report', settings: 'Settings', payroll: 'Payroll' }[m]; }
  function roleName(r) { return { user: 'User', approval: 'Approval', admin: 'Admin' }[r]; }
  var I = { ext: 'M8 5h11v11M19 5 6 18', dashboard: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z', hr: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 0 1 0 7M18 15c3 .6 4 2.800 4 6', finance: 'M3 7h18v12H3zM3 11h18M7 15h4', project: 'M3 6h7l2 3h9v11H3z', report: 'M5 3h10l4 4v14H5zM9 17v-4M12 17v-7M15 17v-2', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', plus: 'M12 5v14M5 12h14', list: 'M4 6h16M4 12h16M4 18h16', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', x: 'M6 6l12 12M18 6L6 18', down: 'M12 4v11M7 11l5 5 5-5M5 20h14', back: 'M15 5l-7 7 7 7', out: 'M14 4h5v16h-5M4 12h11M11 8l4 4-4 4' };
  function icon(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + I[n] + '"/></svg>'; }

  // ---------- people ----------
  function person(id) { return V.people.filter(function (p) { return p.id === id; })[0] || { id: id, name: (V.mores && V.mores.names[id]) || id.split('@')[0], team: '' }; }
  function teamIdx(id) { for (var i = 0; i < V.teams.length; i++) if (V.teams[i].id === id) return Math.min(i, 5); return 5; }
  function teamName(id) { var t = V.teams.filter(function (t) { return t.id === id; })[0]; return t ? t.name : 'No team'; }
  function initials(n) { return n.split(/\s+/).map(function (w) { return w[0] || ''; }).slice(0, 2).join('').toUpperCase(); }
  function av(p, c) { return '<span class="av a' + (V ? teamIdx(p.team) : 5) + ' ' + (c || '') + '" title="' + esc(p.name) + '">' + esc(initials(p.name)) + '</span>'; }
  function cluster(ids, max) { max = max || 4; return '<span class="cluster">' + ids.slice(0, max).map(function (i) { return av(person(i), 'sm'); }).join('') + (ids.length > max ? '<span class="av sm more">+' + (ids.length - max) + '</span>' : '') + '</span>'; }

  // ---------- small parts ----------
  var PILL = { Pending: 'wait', Approved: 'ok', Rejected: 'bad', Paid: 'paid', Cancelled: 'off', Working: 'ok', 'On leave': 'wait', Inactive: 'off', Active: 'ok', Planning: 'paid', 'On hold': 'wait', Closed: 'off', Planned: 'off', Invoiced: 'wait', Draft: 'off', Waiting: 'wait', 'In use': 'ok', 'In storage': 'off', 'In repair': 'wait', Retired: 'off', 'To do': 'off', Doing: 'paid', Review: 'wait', Done: 'ok' };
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
  function size(r) { return r.type === 'leave' ? plural(r.days, 'day') : rp(r.amount); }
  function mine(type) { return V.requests.filter(function (r) { return r.owner === V.me.id && (!type || r.type === type); }); }
  function queue(mod) { return V.requests.filter(function (r) { return r.canDecide && (!mod || (r.ext ? 'finance' : r.steps[r.step]) === mod); }); }

  // ---------- the Mores App behind this front ----------
  // Leave, medical, payroll and trips stay there. A link is honest; a copied balance would go stale.
  function away(page) { return page === 'finance' ? V.mores.links.finance : page.indexOf('id=') === 0 ? V.mores.links.finance && V.mores.links.finance + '?page=approval&id=' + encodeURIComponent(page.slice(3)) : V.mores.links.app && V.mores.links.app + '?page=' + page; }
  function out(page, cls, inner) { var u = LIVE ? away(page) : ''; return u ? '<a class="' + cls + '" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>' : '<button type="button" class="' + cls + '" data-a="away">' + inner + '</button>'; }
  function outBtn(page, label, c) { return out(page, 'btn ' + (c || ''), esc(label) + icon('ext')); }
  function tile(c, page, label, big, sub) { return out(page, 'metric tile ' + c, '<span class="lab">' + esc(label) + icon('ext') + '</span><b>' + esc(big) + '</b><span class="sub">' + esc(sub) + '</span>'); }
  function reqTable(list, none, owner) {
    var heads = ['Request'].concat(owner ? ['From'] : [], ['Date', '#Size', 'Status']);
    return table(heads, list.map(function (r) {
      return { a: 'req', v: r.id, c: ['<button type="button" class="link" data-a="req" data-v="' + esc(r.id) + '">' + esc(r.title) + '</button><div class="small mute">' + esc(r.id) + (r.projectName ? ', ' + esc(r.projectName) : '') + '</div>'].concat(owner ? [esc(person(r.owner).name)] : [], [r.type === 'leave' || r.type === 'trip' ? span(r.start, r.end) : day(r.start), size(r), pill(r.status)]) };
    }), none);
  }
  function reqLine(r) { return '<button type="button" class="line" data-a="req" data-v="' + esc(r.id) + '">' + av(person(r.owner)) + '<span class="grow"><strong>' + esc(r.title) + '</strong><span class="small mute">' + esc(r.owner === V.me.id ? day(r.createdAt) : person(r.owner).name) + (r.projectName ? ', ' + esc(r.projectName) : '') + '</span></span><span class="num"><strong>' + size(r) + '</strong>' + pill(r.status) + '</span></button>'; }

  // ---------- pages ----------
  var TABS = {
    hr: function () { return V.mores ? [['apps', 'Services'], ['people', 'People']] : [['leave', 'Off days'], ['medical', 'Medical reimbursement'], ['trips', 'Business trips'], ['payslips', 'Payslips'], ['assets', 'Assets'], ['people', 'People']].concat(V.me.access.hr !== 'user' ? [['queue', 'Approvals', queue('hr').length], ['all', 'All HR requests']] : []); },
    finance: function () { return V.mores ? [['mine', 'My submissions']].concat(V.mores.approver || V.me.access.finance !== 'user' ? [['queue', 'Approvals', queue('finance').length]] : [], V.mores.approver || V.mores.finance || V.me.access.finance !== 'user' ? [['all', V.mores.finance ? 'All submissions' : 'All I can see']] : []) : [['mine', 'My submissions']].concat(V.me.access.finance !== 'user' ? [['queue', 'Approvals', queue('finance').length], ['all', 'All submissions']] : [], V.me.access.finance === 'admin' ? [['pay', 'To pay', V.requests.filter(function (r) { return r.canPay || r.canSettle; }).length]] : [], V.payruns ? [['payroll', 'Payroll', V.payruns.filter(function (r) { return r.canDecide; }).length]] : []); },
    project: function () { return S.project ? [['overview', 'Overview']].concat(V.mores ? [] : [['tasks', 'Tasks']], [['budget', 'Budget'], ['spending', 'Spending'], ['billing', 'Billing']]) : [['list', 'Projects']].concat(V.mores ? [] : [['tasks', 'Tasks'], ['agenda', 'Agenda']], V.mores && V.mores.projects ? [['setup', 'Not set up yet', V.mores.projects.length]] : [], V.me.access.project !== 'user' ? [['queue', 'Budget approvals', queue('project').length]] : []); },
    report: function () { return [['me', 'My report']].concat(V.me.can.seeCompany ? [['company', 'Company']] : []); },
    settings: function () { return [['look', 'Appearance']].concat(V.me.access.settings === 'admin' ? [['roles', 'People and roles'], ['teams', 'Teams']] : [], ['hr', 'finance', 'settings'].some(function (m) { return V.me.access[m] === 'admin'; }) ? [['rules', 'Rules']] : [], V.audit ? [['log', 'Activity log']] : []); }
  };

  var PAGE = {
    dashboard: function () {
      var m = V.me, q = queue(), act = V.projects.filter(function (p) { return p.mine && p.status !== 'Closed'; }), open = mine().filter(function (r) { return r.status === 'Pending'; }), mates = [];
      act.forEach(function (p) { [p.lead].concat(p.members).forEach(function (i) { if (mates.indexOf(i) < 0 && i !== m.id) mates.push(i); }); });
      var active = V.people.filter(function (p) { return p.status !== 'Inactive'; });
      var h = new Date().getHours();
      return head((h < 11 ? 'Good morning, ' : h < 18 ? 'Good afternoon, ' : 'Good evening, ') + m.name.split(' ')[0], new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), btn('new', 'New request', 'main', '', 'plus')) +
        '<div class="stackv"><div class="cards4">' +
        (V.mores ? tile('lilac', 'cuti', 'Off days', 'Request', 'Balance and form are in the Mores App') + tile('mint', 'medical', 'Medical', 'Claim', 'Allowance and form are in the Mores App') : metric('lilac', 'hr/leave', 'Off days left', m.leave.left, 'of ' + m.leave.quota + ' this year' + (m.leave.held ? ', ' + m.leave.held + ' waiting' : ''), bar(m.leave.used, m.leave.quota, m.leave.held)) +
        metric('mint', 'hr/medical', 'Medical left', rps(m.medical.left), 'of ' + rps(m.medical.quota) + ' this year', bar(m.medical.used, m.medical.quota, m.medical.held))) +
        (canApprove() ? metric('peach', 'queue', 'Waiting for you', q.length, q.length ? 'Oldest from ' + day(q[q.length - 1].createdAt) : 'All caught up', '') : metric('peach', 'report/me', 'Requests in progress', open.length, open.length ? 'Latest sent ' + day(open[0].createdAt) : 'Nothing waiting', '')) +
        metric('sky', 'project/list', 'Your projects', act.length, 'With ' + plural(mates.length, 'teammate'), '<div style="margin-top:.5rem">' + cluster(mates, 5) + '</div>') + '</div>' +
        '<div class="two"><section class="panel"><div class="row between"><h2>' + (q.length ? 'Waiting for your approval' : 'Your latest requests') + '</h2></div>' + ((q.length ? q : mine()).slice(0, 5).map(reqLine).join('') || empty('Nothing filed yet. Use New request to start.')) + '</section>' +
        '<section class="panel"><div class="row between"><h2>Teams</h2><span class="mute small">' + plural(active.length, 'person').replace('persons', 'people') + '</span></div>' + teams(active) + '</section></div>' + (V.mores ? '' : myDay()) +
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
      return '<section class="panel"><div class="row between"><h2>My business trips</h2>' + btn('trip', 'Plan a trip', 'main sm', '', 'plus') + '</div>' + reqTable(mine('trip'), 'No trips planned yet.') + '<p class="small mute" style="margin-top:.75rem">HR approves the trip, then finance approves the money. After you travel, open the trip and file the real costs.</p></section>';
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
    'hr/queue': function () { return qPanel('hr', 'HR requests waiting for you'); },
    'hr/all': function () { return allPanel(['leave', 'medical', 'trip']); },

    'finance/mine': function () { return '<section class="panel"><div class="row between"><h2>My submissions</h2>' + (V.mores ? outBtn('finance', 'New submission', 'main sm') : btn('finance', 'New submission', 'main sm', '', 'plus')) + '</div>' + reqTable(mine('finance'), 'No submissions yet.') + '</section>'; },
    'finance/queue': function () { return '<div class="stackv"><p class="mute">' + (V.mores ? 'Finance submissions are signed in the Mores finance app. Project budgets are decided here.' : 'From ' + rp(V.rules.dualApprovalFrom) + ' and up, a submission needs two different approvers.') + '</p>' + qPanel('finance', 'Submissions waiting for you') + '</div>'; },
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

    'project/list': function () {
      if (!V.projects.length) return '<section class="panel">' + empty(V.me.can.addProject ? 'No projects yet. Add the first one.' : 'You are not on a project yet.') + '</section>';
      return '<div class="pgrid" style="grid-template-columns:repeat(auto-fill,minmax(18.5rem,1fr))">' + V.projects.map(function (p) {
        return '<button type="button" class="pcard" data-a="project" data-v="' + esc(p.id) + '"><span class="row between"><span class="small mute">' + esc(p.id) + '</span>' + pill(p.status) + '</span><span><h2>' + esc(p.name) + '</h2><span class="mute">' + esc(p.client) + '</span></span><span><span class="row between small"><span class="mute">Progress</span><strong>' + p.progress + '%</strong></span>' + bar(p.progress, 100) + '</span>' +
          (p.money ? '<span class="row between small"><span class="mute">Budget used</span><strong>' + (p.money.planned ? Math.round(p.money.spent / p.money.planned * 100) + '% of ' + rps(p.money.planned) : 'No budget yet') + '</strong></span>' : '') +
          '<span class="row between">' + cluster([p.lead].concat(p.members), 5) + '<span class="small mute">Ends ' + day(p.end, 1) + '</span></span></button>';
      }).join('') + '</div>';
    },
    'project/tasks': function () {
      var here = V.tasks.filter(function (t) { return S.project ? t.projectId === S.project : !S.own || t.assignee === V.me.id; });
      return '<div class="row between" style="margin-bottom:1rem">' + (S.project ? '<h2>' + plural(here.filter(function (t) { return t.status !== 'Done'; }).length, 'open task') + '</h2>' : '<div class="tabs" style="margin:0"><button type="button" data-a="own" data-v=""' + (S.own ? '' : ' aria-current="true"') + '>Everyone</button><button type="button" data-a="own" data-v="1"' + (S.own ? ' aria-current="true"' : '') + '>Mine</button></div>') + btn('task', 'Add task', 'main sm', 'new:' + S.project, 'plus') + '</div>' +
        '<div class="board">' + V.lists.task.map(function (st, i) {
          var l = here.filter(function (t) { return t.status === st; }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; }), more = l.length - 12;
          if (st === 'Done') l.sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; });
          return '<section class="col"><div class="row between"><h3>' + pill(st) + '</h3><span class="mute small">' + l.length + '</span></div>' + (l.slice(0, 12).map(function (t) { return taskCard(t, V.lists.task[i + 1]); }).join('') || '<p class="mute small">Nothing here.</p>') + (more > 0 ? '<p class="mute small">And ' + more + ' more.</p>' : '') + '</section>';
        }).join('') + '</div>';
    },
    'project/agenda': function () {
      var next = V.meetings.filter(function (m) { return m.date >= V.today && m.status === 'Planned'; }), old = V.meetings.filter(function (m) { return next.indexOf(m) < 0; }).reverse();
      return '<div class="stackv"><section class="panel"><div class="row between"><h2>Coming up</h2>' + btn('meeting', 'Plan a meeting', 'main sm', '', 'plus') + '</div>' + (next.map(meetLine).join('') || empty('No meetings planned.')) + '</section>' + (old.length ? '<section class="panel"><div class="row"><h2>Earlier</h2></div>' + old.slice(0, 20).map(meetLine).join('') + '</section>' : '') + '</div>';
    },
    'project/setup': function () {
      return '<section class="panel"><div class="row"><h2>In the Mores project list, no team or budget here yet</h2></div>' + table(['Project', 'Client', 'Desk', 'Status', ''], (V.mores.projects || []).map(function (p) { return { c: ['<strong>' + esc(p.name) + '</strong><div class="small mute">' + esc(p.id) + '</div>', esc(p.client), esc(p.desk), esc(p.status), btn('editProject', 'Set up', 'sm', 'new:' + p.id)] }; }), 'Every open project is set up.') + '</section>';
    },
    'project/queue': function () { return qPanel('project', 'Budgets waiting for you'); },
    'project/overview': function () {
      var p = proj(), m = p.money;
      return '<div class="stackv">' + (m ? '<div class="cards4">' + metric('lilac', '', 'Contract value', rps(m.value), '', '') + metric('mint', 'project/budget', 'Budget', rps(m.planned), m.budgetPending ? 'New version waiting for approval' : m.planned ? plural(m.budget.length, 'line') : 'Not set yet', '') + metric('peach', 'project/spending', 'Spent', rps(m.spent), m.planned ? Math.round(m.spent / m.planned * 100) + '% of budget' : 'No budget to compare', bar(m.spent, m.planned, m.waiting)) + metric('sky', 'project/billing', 'Collected', rps(got(m)), 'of ' + rps(m.value) + ' contract', bar(got(m), m.value)) + '</div>' : '') +
        '<div class="two"><section class="panel"><div class="row between"><h2>Details</h2>' + (p.canEdit ? btn('editProject', 'Edit project', 'sm', p.id) : '') + '</div><dl><dt>Client</dt><dd>' + esc(p.client) + '</dd><dt>Status</dt><dd>' + pill(p.status) + '</dd><dt>Dates</dt><dd>' + day(p.start, 1) + ' to ' + day(p.end, 1) + '</dd><dt>Progress</dt><dd>' + p.progress + '%' + bar(p.progress, 100) + '</dd></dl></section>' +
        '<section class="panel"><div class="row"><h2>Project team</h2></div>' + [p.lead].concat(p.members).map(function (i) { var u = person(i); return '<div class="line">' + av(u) + '<span class="grow"><strong>' + esc(u.name) + '</strong><span class="small mute">' + esc(teamName(u.team)) + '</span></span>' + (i === p.lead ? '<span class="small mute">Lead</span>' : '') + '</div>'; }).join('') + '</section></div></div>';
    },
    'project/budget': function () {
      var p = proj(), m = p.money; if (!m) return hidden();
      var by = V.lists.budget.map(function (c, i) { return { c: c, i: Math.min(i, 5), n: m.budget.reduce(function (n, l) { return n + (l.category === c ? l.amount : 0); }, 0) }; }).filter(function (x) { return x.n; });
      return '<section class="panel"><div class="row between"><h2>Budget' + (m.planned ? ', ' + rp(m.planned) : '') + '</h2>' + (p.canEdit && !m.budgetPending ? btn('budget', m.planned ? 'Revise budget' : 'Create budget', 'main sm', p.id, 'plus') : '') + '</div>' +
        (m.budgetPending ? '<p class="note warn">A budget is waiting for approval. It takes effect once the project approver and finance both agree.</p><br>' : '') +
        (by.length ? '<div class="seg">' + by.map(function (x) { return '<i class="k' + x.i + '" style="flex:' + x.n + '" title="' + esc(x.c + ': ' + rp(x.n)) + '"></i>'; }).join('') + '</div><div class="row" style="gap:.5rem 1.25rem;margin-bottom:1rem">' + by.map(function (x) { return '<span class="row" style="gap:.4rem"><span class="key k' + x.i + '"></span>' + esc(x.c) + ' <strong>' + Math.round(x.n / m.planned * 100) + '%</strong></span>'; }).join('') + '</div>' : '') +
        table(['Item', 'Category', '#Amount'], m.budget.map(function (l) { return { c: [esc(l.item), esc(l.category), rp(l.amount)] }; }), 'No approved budget yet.') + '</section>';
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
      return '<div class="stackv"><div class="cards4" style="grid-template-columns:repeat(auto-fit,minmax(14rem,1fr))">' + (V.mores ? tile('lilac', 'cuti', 'Leave allowance', 'See balance', 'Kept in the Mores App') + tile('mint', 'medical', 'Medical allowance', 'See balance', 'Kept in the Mores App') : metric('lilac', 'hr/leave', 'Leave allowance left', m.leave.left + ' days', m.leave.used + ' of ' + m.leave.quota + ' used in ' + y, bar(m.leave.used, m.leave.quota, m.leave.held)) + metric('mint', 'hr/medical', 'Medical allowance left', rp(m.medical.left), rp(m.medical.used) + ' used in ' + y, bar(m.medical.used, m.medical.quota, m.medical.held))) + metric('sky', 'project/list', 'Projects you handle', p.length, p.filter(function (x) { return x.lead === m.id; }).length + ' as lead', '') + '</div>' +
        '<section class="panel"><div class="row"><h2>Projects you handle</h2></div>' + table(['Project', 'Your part', 'Ends', '#Progress', 'Status'], p.map(function (x) { return { a: 'project', v: x.id, c: ['<button type="button" class="link" data-a="project" data-v="' + esc(x.id) + '">' + esc(x.name) + '</button><div class="small mute">' + esc(x.client) + '</div>', x.lead === m.id ? 'Lead' : 'Member', day(x.end, 1), x.progress + '%', pill(x.status)] }; }), 'You are not on a project yet.') + '</section>' +
        '<section class="panel"><div class="row between"><h2>All your requests</h2>' + btn('csvMe', 'Download CSV', 'sm', '', 'down') + '</div>' + reqTable(mine(), 'Nothing filed yet.') + '</section></div>';
    },
    'report/company': function () {
      if (!V.company) return hidden();
      if (V.mores) return '<section class="panel"><div class="row between"><h2>Projects per person</h2>' + (V.me.can.exportCompany ? btn('csvAll', 'Download CSV', 'sm', '', 'down') : '') + '</div>' + table(['Person', 'Team', '#Projects'], V.company.map(function (c) { var u = person(c.id); return { c: [esc(u.name), esc(teamName(u.team)), c.projects] }; }), 'Nobody here yet.') + '<p class="small mute" style="margin-top:.75rem">Leave and medical totals are in the Mores App under Laporan.</p></section>';
      return '<section class="panel"><div class="row between"><h2>Allowances in ' + V.today.slice(0, 4) + '</h2>' + (V.me.can.exportCompany ? btn('csvAll', 'Download CSV', 'sm', '', 'down') : '') + '</div>' + table(['Person', 'Off days used', 'Medical used', '#Projects'], V.company.map(function (c) { var u = person(c.id); return { c: ['<span class="row" style="flex-wrap:nowrap">' + av(u) + '<span><strong>' + esc(u.name) + '</strong><div class="small mute">' + esc(teamName(u.team)) + '</div></span></span>', '<div style="min-width:9rem">' + c.leave.used + ' of ' + c.leave.quota + ' days' + bar(c.leave.used, c.leave.quota, c.leave.held) + '</div>', '<div style="min-width:9rem">' + rps(c.medical.used) + ' of ' + rps(c.medical.quota) + bar(c.medical.used, c.medical.quota, c.medical.held) + '</div>', c.projects] }; }), 'Nobody here yet.') + '</section>';
    },

    'settings/look': function () {
      var p = prefs(), r = function (k, list) { return '<div class="radio">' + list.map(function (o) { return '<button type="button" data-a="pref" data-v="' + k + ':' + o[0] + '" aria-pressed="' + (p[k] === o[0]) + '"' + (o[2] ? ' style="font-size:' + o[2] + 'px"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>'; };
      return '<section class="panel stackv"><h2>Theme</h2>' + r('theme', [['dark', 'Dark'], ['light', 'Normal']]) + '<h2>Font size</h2>' + r('size', [['small', 'Small', 14], ['normal', 'Normal', 16], ['large', 'Large', 18], ['xlarge', 'Extra large', 20]]) + '<p class="mute small">Saved to your account, so it follows you to any computer.</p></section>';
    },
    'settings/roles': function () {
      var who = { hr: ['File own leave, claims and trips', 'Decide everyone’s requests, manage assets', 'Also set allowances and holidays'], payroll: ['Own payslips only', 'See salaries and approve payroll', 'Also prepare payroll and mark it paid'], finance: ['Submit and follow own requests', 'Decide submissions, claims and budgets', 'Also mark things paid, settle trips and set the two-approver limit'], project: ['See own projects', 'See all projects, decide budgets', 'Same as approval'], report: ['Own report', 'Company report', 'Also download the company report'], settings: ['Theme and font size', 'Also read the activity log', 'People, roles, teams and rules'] };
      if (V.mores) { who.hr = ['Opens in the Mores App', 'Opens in the Mores App', 'Opens in the Mores App']; who.finance = ['See own submissions', 'Also decide project budgets', 'Same as approval']; who.report = ['Own report', 'Company report', 'Also download the company report']; }
      return '<div class="stackv"><section class="panel"><div class="row between"><h2>Role for each menu</h2><div class="row">' + (V.mores && V.mores.toImport ? btn('importPeople', 'Add ' + V.mores.toImport + ' from Mores', 'sm') : '') + btn('user', 'Add person', 'main sm', '', 'plus') + '</div></div>' + table(['Person', 'Team'].concat(V.lists.items.map(lab), ['']), V.people.map(function (u) { return { c: ['<strong>' + esc(u.name) + '</strong><div class="small mute">' + esc(u.id) + (u.active ? '' : ', inactive') + '</div>', esc(teamName(u.team))].concat(V.lists.items.map(function (m) { var r = u.access[m] || 'user'; return r === 'user' ? '<span class="mute">User</span>' : '<strong class="' + (r === 'admin' ? 'p-paid' : 'p-wait') + '">' + roleName(r) + '</strong>'; }), [btn('user', 'Edit', 'sm', u.id)]) }; }), '') + '</section>' +
        '<section class="panel"><div class="row"><h2>What each role can do</h2></div>' + (V.mores ? '<p class="mute">Who signs or sees finance submissions is still set in the Mores finance settings. Roles here cannot widen it.</p>' : '') + table(['Menu', 'User', 'Approval', 'Admin'], V.lists.items.map(function (m) { return { c: ['<strong>' + lab(m) + '</strong>'].concat(who[m]) }; }), '') + '</section></div>';
    },
    'settings/teams': function () {
      return '<section class="panel"><form data-f="teams" class="stackv"><div class="row between"><h2>Teams</h2></div>' + V.teams.concat({ id: '', name: '' }).map(function (t, i) { var n = V.people.filter(function (p) { return p.team === t.id; }).length; return '<div class="row" data-team="' + esc(t.id) + '"><span class="key k' + Math.min(i, 5) + '"></span><input class="grow" style="flex:1 1 12rem" aria-label="Team name" placeholder="Add a team" value="' + esc(t.name) + '"><label class="check"><input type="checkbox"' + (t.runsProjects ? ' checked' : '') + '> Adds projects and budgets</label><span class="mute small" style="width:5.5rem">' + (t.id ? n + (n === 1 ? ' person' : ' people') : '') + '</span></div>'; }).join('') + '<p class="mute small">Clear a name to remove an empty team.</p><p class="err"></p><div><button class="btn main">Save teams</button></div></form></section>';
    },
    'settings/rules': function () {
      var r = V.rules, a = V.me.access, f = function (k, t, v, hint, x) { return '<label class="f"><span>' + t + '</span><input id="r-' + k + '" name="' + k + '" value="' + esc(v) + '" ' + (x || '') + '><small class="mute">' + hint + '</small></label>'; };
      return '<section class="panel"><form data-f="rules" class="stackv" style="max-width:40rem">' + (V.mores ? '<p class="note">Human Resource and Financier rules take effect once this app replaces the Mores App. Set them before that day.</p>' : '') + (a.hr === 'admin' ? '<h2>Human Resource</h2><div class="fgrid">' + f('leaveQuota', 'Leave days per year', r.leaveQuota, 'Unless a person has their own number', 'inputmode="numeric"') + f('medicalQuota', 'Medical allowance per year', money(r.medicalQuota), 'In rupiah', 'inputmode="numeric" data-money') + '</div><label class="f"><span>Public holidays and joint leave</span><textarea id="r-holidays" name="holidays" placeholder="2027-01-01">' + esc(r.holidays.join('\n')) + '</textarea><small class="mute">One date per line, like 2027-01-01. These days are not counted as leave.</small></label>' : '') +
        (a.finance === 'admin' ? '<h2>The Financier</h2>' + f('dualApprovalFrom', 'Two approvers needed from', money(r.dualApprovalFrom), 'In rupiah', 'inputmode="numeric" data-money') : '') +
        (a.settings === 'admin' ? '<h2>Email</h2><label class="check"><input type="checkbox" id="r-mail" name="emailNotices"' + (r.emailNotices ? ' checked' : '') + '> Email approvers and requesters when something changes</label>' + (LIVE ? '' : '<p class="mute small">The demo never sends email.</p>') : '') + '<p class="err"></p><div><button class="btn main">Save rules</button></div></form></section>';
    },
    'settings/log': function () { return V.audit ? '<section class="panel"><div class="row"><h2>Activity log</h2></div>' + table(['When', 'Who', 'What', 'Detail'], V.audit.map(function (a) { return { c: [when(a.at), esc(person(a.by).name), esc(a.action) + (a.target ? ' <span class="mute">' + esc(a.target) + '</span>' : ''), esc(a.detail)] }; }), 'Nothing yet.') + '</section>' : hidden(); }
  };

  // ---------- tasks and meetings ----------
  function taskCard(t, next) {
    var p = V.projects.filter(function (x) { return x.id === t.projectId; })[0];
    return '<article class="pcard task"><button type="button" class="link" data-a="openTask" data-v="' + esc(t.id) + '">' + esc(t.title) + '</button><span class="small mute">' + esc(p ? p.name : t.projectId || 'No project') + '</span><span class="row between">' + av(person(t.assignee), 'sm') + '<span class="small ' + (late(t) ? 'p-bad' : 'mute') + '">' + (t.due ? (late(t) ? 'Late, ' : 'Due ') + day(t.due) : '') + '</span></span>' + (next && t.canEdit ? btn('move', 'Move to ' + next, 'sm', t.id + '|' + next) : '') + '</article>';
  }
  function late(t) { return t.due && t.due < V.today && t.status !== 'Done'; }
  function here(m) { return m.present.indexOf(V.me.id) >= 0; }
  function meetLine(m) {
    var today = m.date === V.today && m.status !== 'Cancelled';
    return '<div class="line"><span class="date"><b>' + Number(m.date.slice(8)) + '</b>' + day(m.date).split(' ')[1] + '</span><span class="grow"><button type="button" class="link" data-a="openMeeting" data-v="' + esc(m.id) + '"><strong>' + esc(m.title) + '</strong></button><span class="small mute meta">' + esc(m.time) + (m.place ? ', ' + esc(/^https:/.test(m.place) ? 'online' : m.place) : '') + '</span></span>' + cluster([m.host].concat(m.invited), 3) + (m.status === 'Cancelled' ? pill('Cancelled') : here(m) ? pill('Present').replace('p-off', 'p-ok') : today ? btn('openMeeting', 'Check in', 'main sm', m.id) : m.status === 'Done' ? pill('Done') : '') + '</div>';
  }
  function myDay() {
    var t = V.tasks.filter(function (x) { return x.assignee === V.me.id && x.status !== 'Done'; }).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; }), m = V.meetings.filter(function (x) { return x.date >= V.today && x.status === 'Planned'; });
    return '<div class="two"><section class="panel"><div class="row between"><h2>Your tasks</h2>' + btn('go', 'All tasks', 'sm', 'project/tasks') + '</div>' + (t.slice(0, 4).map(function (x) { return '<button type="button" class="line" data-a="openTask" data-v="' + esc(x.id) + '"><span class="grow"><strong>' + esc(x.title) + '</strong><span class="small ' + (late(x) ? 'p-bad' : 'mute') + '">' + (x.due ? (late(x) ? 'Late, was due ' : 'Due ') + day(x.due) : 'No due date') + '</span></span>' + pill(x.status) + '</button>'; }).join('') || empty('No open tasks.')) + '</section>' +
      '<section class="panel"><div class="row between"><h2>Next meetings</h2>' + btn('go', 'Agenda', 'sm', 'project/agenda') + '</div>' + (m.slice(0, 3).map(meetLine).join('') || empty('No meetings planned.')) + '</section></div>';
  }

  function canApprove() { return (V.mores && V.mores.approver) || ['hr', 'finance', 'project'].some(function (m) { return V.me.access[m] !== 'user'; }); }
  function proj() { return V.projects.filter(function (p) { return p.id === S.project; })[0]; }
  function got(m) { return m.invoices.reduce(function (n, i) { return n + (i.status === 'Paid' ? i.amount : 0); }, 0); }
  function hidden() { return '<section class="panel">' + empty('This part is for the consultants on the project, its lead, and finance.') + '</section>'; }
  function qPanel(mod, t) { return '<section class="panel"><div class="row"><h2>' + t + '</h2></div>' + reqTable(queue(mod), 'All caught up.', true) + '</section>'; }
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
    if (S.people === 'cards') return l.length ? '<div class="pgrid">' + l.map(function (p) { return '<article class="pcard"><div class="row" style="flex-wrap:nowrap">' + av(p, 'lg') + '<div><h3>' + esc(p.name) + '</h3><div class="small mute">' + esc(p.title) + '</div></div></div><div class="row between"><span class="row small" style="gap:.4rem"><span class="key k' + teamIdx(p.team) + '"></span>' + esc(teamName(p.team)) + '</span><span class="small mute">' + plural(p.projects, 'project') + '</span></div><div class="row between"><span>' + stat(p) + '</span><span class="small mute">' + roleName(p.role) + '</span></div></article>'; }).join('') + '</div>' : empty('Nobody matches those filters.');
    return table(['Person', 'Team', 'Role', '#Projects', 'Joined', 'Status'], l.map(function (p) { return { c: ['<span class="row" style="flex-wrap:nowrap">' + av(p) + '<span><strong>' + esc(p.name) + '</strong><div class="small mute">' + esc(p.title) + '</div></span></span>', '<span class="row" style="gap:.4rem;flex-wrap:nowrap"><span class="key k' + teamIdx(p.team) + '"></span>' + esc(teamName(p.team)) + '</span>', roleName(p.role), p.projects, day(p.joined, 1), stat(p)] }; }), 'Nobody matches those filters.');
  }

  // ---------- shell ----------
  function prefs() { var p = V.me.prefs || {}; return { theme: p.theme || 'dark', size: p.size || 'normal' }; }
  function render() {
    var p = prefs(), root = document.documentElement; root.dataset.theme = p.theme; root.dataset.size = p.size;
    if (S.project && !proj()) S.project = '';
    var tabs = TABS[S.page] ? TABS[S.page]() : [];
    if (tabs.length && !tabs.some(function (t) { return t[0] === S.tab; })) S.tab = tabs[0][0];
    var key = tabs.length ? S.page + '/' + S.tab : S.page, counts = { hr: queue('hr').length, finance: queue('finance').length + (V.payruns || []).filter(function (x) { return x.canDecide; }).length, project: queue('project').length };
    var short = { dashboard: 'Home', hr: 'HR', finance: 'Finance', project: 'Project', report: 'Report', settings: 'Settings' };
    var pr = proj(), top = S.page === 'dashboard' ? '' : S.project && S.page === 'project' ? '<button type="button" class="btn sm" data-a="go" data-v="project/list" style="margin-bottom:.875rem">' + icon('back') + 'All projects</button>' + head(pr.name, pr.client + ', ' + pr.id, pill(pr.status)) :
      head(lab(S.page), { hr: V.mores ? 'Off days, medical, trips, payroll and people' : 'Off days, medical, trips, payslips, assets and people', finance: V.payruns ? 'Submissions, approvals, payments and payroll' : 'Submissions, approvals and payments', project: V.mores ? 'Projects, budgets and billing' : 'Projects, tasks, agenda, budgets and billing', report: 'Your allowances, requests and projects', settings: '' }[S.page], S.page === 'project' && V.me.can.addProject ? btn('editProject', V.mores ? 'Set up project' : 'Add project', 'main', '', 'plus') : '');
    app.innerHTML = '<div class="shell"><nav class="side" aria-label="Main"><div class="brand"><img alt="" src="' + (p.theme === 'light' ? MARK_LIGHT : MARK) + '"><span>MORES<small>Ecosystem</small></span></div>' +
      ['dashboard'].concat(V.lists.modules).map(function (m) { return '<button type="button" class="nav" data-a="go" data-v="' + m + '"' + (S.page === m ? ' aria-current="page"' : '') + '>' + icon(m) + '<span class="lg">' + (m === 'dashboard' ? 'Dashboard' : lab(m)) + '</span><span class="sh">' + short[m] + '</span>' + (counts[m] ? '<span class="count">' + counts[m] + '</span>' : '') + '</button>'; }).join('') +
      '<div class="who"><div class="row" style="flex-wrap:nowrap">' + av({ name: V.me.name, team: V.me.team }) + '<span class="grow"><strong>' + esc(V.me.name) + '</strong><div class="small mute">' + esc(teamName(V.me.team)) + '</div></span></div>' + (LIVE ? '' : '<button type="button" class="nav" data-a="logout" style="margin-top:.5rem">' + icon('out') + 'Switch person</button>') + '</div></nav><main class="page">' + top +
      (V.mores && V.mores.problem ? '<p class="note warn" role="alert" style="margin-bottom:1rem">' + esc(V.mores.problem) + '</p>' : '') +
      (tabs.length > 1 ? '<div class="tabs">' + tabs.map(function (t) { return '<button type="button" data-a="tab" data-v="' + t[0] + '"' + (t[0] === S.tab ? ' aria-current="true"' : '') + '>' + esc(t[1]) + (t[2] ? ' <span class="count">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div>' : '') + PAGE[key]() +
      (LIVE ? '' : '<p class="small mute" style="margin-top:1.5rem">Demo with invented people and amounts. Changes stay in your browser. ' + (S.page === 'settings' || innerWidth < 821 ? '<button type="button" class="link" data-a="logout">Switch person</button>' : '') + '</p>') + '</main></div>';
    try { sessionStorage.setItem('mores-page', JSON.stringify([S.page, S.tab, S.project])); } catch (e) {}
  }
  function go(v) {
    if (v === 'queue') v = ['hr', 'finance', 'project'].filter(function (m) { return queue(m).length; }).concat(['hr', 'finance', 'project'].filter(function (m) { return V.me.access[m] !== 'user'; }))[0] + '/queue';
    var a = v.split('/'); if (!(a[0] === 'project' && ['overview', 'budget', 'spending', 'billing'].indexOf(a[1]) >= 0)) S.project = '';
    S.page = a[0]; S.tab = a[1] || ''; render(); scrollTo(0, 0);
  }

  // ---------- login ----------
  function poster(h) { return '<div class="login"><div class="poster"><img alt="" src="' + MARK + '"><h1>MORES Ecosystem</h1><p>Off days, claims, submissions and projects in one place.</p></div><div class="enter">' + h + '</div></div>'; }
  function login() {
    V = null; document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.size = 'normal';
    var P = Mock.people(), at = function (k) { return P.filter(function (p) { return p.id === k + '@demo.example'; })[0]; }, line = function (k, d) { var p = at(k); return p && p.active ? '<button type="button" class="line" data-a="enter" data-v="' + esc(p.id) + '"><span class="av a' + ['consultant', 'research', 'creative', 'ar', 'hq'].indexOf(p.team) + '">' + esc(initials(p.name)) + '</span><span class="grow"><strong>' + esc(p.name) + '</strong><span class="small mute">' + d + '</span></span></button>' : ''; };
    app.innerHTML = poster('<h2 style="font-size:1.375rem">Who are you today?</h2><p class="mute" style="margin:.25rem 0 1.25rem">The live app signs you in with your company Google account. This demo lets you step into any role.</p>' +
      '<h3>Admin</h3>' + line('raka', 'Runs every menu, approves payroll') + '<br><h3>Approval</h3>' + line('sekar', 'Decides off days, claims and trips, prepares payroll') + line('bima', 'Decides and pays finance, cannot see salaries') + line('galih', 'Decides project budgets, consulting lead') + '<br><h3>User</h3>' + line('laras', 'Consultant, can add projects and budgets') + line('arga', 'Creative team, files own requests') +
      '<br><button type="button" class="btn sm" data-a="reset">Start over with fresh demo data</button>');
  }
  function denied(r) { app.innerHTML = poster('<h2 style="font-size:1.375rem">You are not in yet</h2><p style="margin:.5rem 0">' + esc(r.message) + '</p>' + (r.email ? '<p class="mute">Signed in as ' + esc(r.email) + '. Ask a settings admin to add this address, then reload.</p>' : '')); }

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
  function show(h) { dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); }
  function field(f) {
    var a = ' id="d-' + f.k + '" name="' + f.k + '"' + (f.need ? ' required' : '');
    var i = f.t === 'select' ? '<select' + a + '>' + opt(f.o, f.v) + '</select>' : f.t === 'area' ? '<textarea' + a + ' maxlength="500">' + esc(f.v) + '</textarea>' : '<input' + a + ' type="' + (f.t === 'money' ? 'text' : f.t || 'text') + '"' + (f.t === 'money' ? ' inputmode="numeric" data-money' : '') + ' value="' + esc(f.t === 'money' ? money(f.v) : f.v) + '" placeholder="' + esc(f.p || '') + '"' + (f.x || '') + '>';
    return '<label class="f ' + (f.wide ? 'wide' : '') + '"><span>' + f.l + '</span>' + i + (f.h ? '<small class="mute">' + f.h + '</small>' : '') + '</label>';
  }
  function form(title, fields, label, submit, extra) {
    show('<form method="dialog"><h2>' + esc(title) + '</h2><div class="fgrid">' + fields.map(field).join('') + '</div>' + (extra || '') + '<p class="err" role="alert"></p><div class="row" style="justify-content:flex-end">' + btn('close', 'Cancel') + '<button class="btn main">' + esc(label) + '</button></div></form>');
    dlg.onsave = function (el) { var d = {}; fields.forEach(function (f) { var v = el.elements[f.k].value; d[f.k] = f.t === 'money' ? digits(v) : v; }); return submit(d, el); };
  }
  var F = {
    leave: function () {
      form('Request off days', [{ k: 'category', l: 'Type', t: 'select', o: V.lists.leave, wide: 1, h: 'Only annual leave uses your allowance.' }, { k: 'start', l: 'First day', t: 'date', need: 1 }, { k: 'end', l: 'Last day', t: 'date', need: 1 }, { k: 'note', l: 'Note for HR (optional)', t: 'area', wide: 1 }], 'Send request', function (d) { return save('submitLeave', d, 'Off days sent to HR.'); }, '<p class="note" id="sum">' + V.me.leave.left + ' days of annual leave left.</p>');
    },
    medical: function () { form('Medical claim', [{ k: 'category', l: 'Category', t: 'select', o: V.lists.medical }, { k: 'start', l: 'Receipt date', t: 'date', need: 1, v: V.today, x: ' max="' + V.today + '"' }, { k: 'amount', l: 'Amount (Rp)', t: 'money', need: 1, wide: 1, h: rp(V.me.medical.left) + ' left this year' }, { k: 'link', l: 'Receipt link', t: 'url', need: 1, wide: 1, p: 'https://drive.google.com/...', h: 'Upload the receipt to your Drive, share it with HR and finance, and paste the link.' }, { k: 'note', l: 'Note, seen by HR only (optional)', t: 'area', wide: 1 }], 'Send claim', function (d) { return save('submitMedical', d, 'Claim sent to HR.'); }); },
    finance: function (pid) { form('Finance submission', [{ k: 'title', l: 'What it is for', need: 1, wide: 1, x: ' maxlength="120"' }, { k: 'category', l: 'Type', t: 'select', o: V.lists.finance }, { k: 'start', l: 'Needed by', t: 'date', need: 1, v: V.today }, { k: 'amount', l: 'Amount (Rp)', t: 'money', need: 1 }, { k: 'projectId', l: 'Project', t: 'select', v: pid, o: [{ v: '', t: 'Not for a project' }].concat(V.projects.filter(function (p) { return p.status !== 'Closed' && (p.mine || V.me.access.project !== 'user'); }).map(function (p) { return { v: p.id, t: p.name }; })) }, { k: 'link', l: 'Invoice or document link (optional)', t: 'url', wide: 1, p: 'https://' }, { k: 'note', l: 'Note (optional)', t: 'area', wide: 1 }], 'Send for approval', function (d) { return save('submitFinance', d, 'Submission sent to finance.'); }, '<p class="small mute">From ' + rp(V.rules.dualApprovalFrom) + ' and up, two people must approve.</p>'); },
    editProject: function (id) {
      var pick = V.mores && (!id || id.indexOf('new:') === 0) ? (V.mores.projects || []) : null, code = pick ? String(id || '').slice(4) : '';
      if (pick) { id = ''; if (!pick.length) return toast('Every open Mores project is already set up.'); }
      var locked = V.mores ? ' readonly' : '', p = V.projects.filter(function (x) { return x.id === id; })[0] || { name: '', client: '', status: 'Planning', lead: V.me.id, members: [], start: V.today, end: '', progress: 0, money: { value: '' } }, act = V.people.filter(function (u) { return u.status !== 'Inactive'; });
      form(id ? 'Edit project' : pick ? 'Set up project' : 'Add project', (pick ? [{ k: 'code', l: 'Mores project', t: 'select', wide: 1, v: code, o: pick.map(function (x) { return { v: x.id, t: x.id + ', ' + x.name + ' (' + x.client + ')' }; }), h: 'Missing? Register it in the Mores App first.' }] : [{ k: 'name', l: 'Project name', need: 1, wide: 1, v: p.name, x: locked }, { k: 'client', l: 'Client', need: 1, v: p.client, x: locked }]).concat([{ k: 'status', l: 'Status', t: 'select', wide: pick ? 1 : 0, o: V.lists.project, v: p.status }, { k: 'start', l: 'Start', t: 'date', need: 1, v: p.start }, { k: 'end', l: 'End', t: 'date', need: 1, v: p.end }, { k: 'value', l: 'Contract value (Rp)', t: 'money', v: p.money ? p.money.value : 0, h: 'Leave empty for internal projects' }, { k: 'progress', l: 'Progress (%)', t: 'number', v: p.progress, x: ' min="0" max="100"' }, { k: 'lead', l: 'Project lead', t: 'select', wide: 1, v: p.lead, o: act.map(function (u) { return { v: u.id, t: u.name + ', ' + teamName(u.team) }; }) }]), id ? 'Save project' : 'Add project', function (d, el) {
        d.id = id || ''; d.value = d.value || 0; d.members = [].map.call(el.querySelectorAll('[name=member]:checked'), function (c) { return c.value; });
        return save('saveProject', d, id ? 'Project saved.' : 'Project added.');
      }, '<div class="f"><span>Team members</span><div class="pickp">' + act.map(function (u) { return '<label class="check"><input type="checkbox" name="member" value="' + esc(u.id) + '"' + (p.members.indexOf(u.id) >= 0 ? ' checked' : '') + '> ' + esc(u.name) + '</label>'; }).join('') + '</div></div>');
    },
    budget: function (id) {
      S.cats = V.lists.budget;
      var p = V.projects.filter(function (x) { return x.id === id; })[0], lines = p.money.budget.length ? p.money.budget : [{ category: 'People', item: '', amount: '' }, { category: 'Production', item: '', amount: '' }];
      form(p.money.budget.length ? 'Revise budget' : 'Create budget', [], 'Send for approval', function (d, el) {
        return save('submitBudget', { projectId: id, lines: grab(el), note: el.elements.note.value }, 'Budget sent for approval.');
      }, '<p class="mute">' + esc(p.name) + '. The project approver and finance both need to agree.</p><div id="lines" class="stackv">' + lines.map(bline).join('') + '</div><div class="row between">' + btn('addLine', 'Add line', 'sm', '', 'plus') + '<strong id="btotal"></strong></div>' + field({ k: 'note', l: 'Note (optional)', t: 'area' }));
      total();
    },
    invoice: function (id) {
      var m = proj().money, i = m.invoices.filter(function (x) { return x.id === id; })[0] || { label: '', amount: '', due: '', status: 'Planned' }, fin = V.me.access.finance !== 'user';
      form(id ? 'Edit invoice' : 'Add invoice', [{ k: 'label', l: 'Invoice name', need: 1, wide: 1, v: i.label, p: 'Term 1: kickoff' }, { k: 'amount', l: 'Amount (Rp)', t: 'money', need: 1, v: i.amount }, { k: 'due', l: 'Due', t: 'date', need: 1, v: i.due }, { k: 'status', l: 'Status', t: 'select', wide: 1, v: i.status, o: V.lists.invoice.filter(function (s) { return fin || s !== 'Paid' || i.status === 'Paid'; }), h: fin ? '' : 'Finance marks it paid once the money arrives.' }], 'Save invoice', function (d) { d.id = id || ''; d.projectId = S.project; return save('saveInvoice', d, 'Invoice saved.'); });
    },
    user: function (id) {
      var u = V.people.filter(function (x) { return x.id === id; })[0] || { id: '', name: '', title: '', team: V.teams[0].id, active: true, access: {}, leaveQuota: '', medicalQuota: '' }, R = V.lists.roles.map(function (r) { return { v: r, t: roleName(r) }; });
      form(id ? 'Edit person' : 'Add person', [{ k: 'id', l: 'Company email', t: 'email', need: 1, wide: 1, v: u.id, x: id ? ' readonly' : '' }, { k: 'name', l: 'Name', need: 1, v: u.name }, { k: 'title', l: 'Job title', v: u.title }, { k: 'team', l: 'Team', t: 'select', v: u.team, o: V.teams.map(function (t) { return { v: t.id, t: t.name }; }) }, { k: 'active', l: 'Access', t: 'select', v: u.active ? 'yes' : 'no', o: [{ v: 'yes', t: 'Can sign in' }, { v: 'no', t: 'Blocked' }] }, { k: 'leaveQuota', l: 'Own leave days', t: 'number', v: u.leaveQuota, p: String(V.rules.leaveQuota), x: ' min="0"' }, { k: 'medicalQuota', l: 'Own medical allowance', t: 'money', v: u.medicalQuota, p: money(V.rules.medicalQuota) }].concat(V.lists.items.map(function (m) { return { k: 'a_' + m, l: lab(m), t: 'select', v: u.access[m] || 'user', o: R }; })), 'Save person', function (d) {
        d.isNew = !id; d.active = d.active === 'yes'; d.access = {}; V.lists.items.forEach(function (m) { d.access[m] = d['a_' + m]; }); return save('saveUser', d, 'Saved.');
      });
    },
    trip: function () {
      S.cats = V.lists.trip;
      form('Plan a trip', [{ k: 'title', l: 'Where and why', need: 1, wide: 1, p: 'Makassar, client workshop', x: ' maxlength="120"' }, { k: 'start', l: 'First day', t: 'date', need: 1, x: ' min="' + V.today + '"' }, { k: 'end', l: 'Last day', t: 'date', need: 1, x: ' min="' + V.today + '"' }, { k: 'projectId', l: 'Project', t: 'select', o: myProjects('Not for a project') }, { k: 'category', l: 'Money', t: 'select', o: V.lists.tripPay }], 'Send for approval', function (d, el) { d.lines = grab(el); d.note = el.elements.note.value; return save('submitTrip', d, 'Trip sent to HR.'); },
        '<h3>Estimated costs</h3><div id="lines" class="stackv">' + V.lists.trip.slice(0, 3).map(function (c) { return bline({ category: c, item: '', amount: '' }); }).join('') + '</div><div class="row between">' + btn('addLine', 'Add line', 'sm', '', 'plus') + '<strong id="btotal"></strong></div>' + field({ k: 'note', l: 'Note (optional)', t: 'area' }));
      total();
    },
    tripCosts: function (id) {
      var r = V.requests.filter(function (x) { return x.id === id; })[0]; S.cats = V.lists.trip;
      form('Real costs', [{ k: 'link', l: 'Receipts link', t: 'url', need: 1, wide: 1, p: 'https://drive.google.com/...', h: 'Put all receipts in one Drive folder, share it with finance, and paste the link.', v: r.settle ? r.settle.link : '' }], 'Send to finance', function (d, el) { d.id = id; d.lines = grab(el); return save('fileTripCosts', d, 'Costs sent to finance.'); },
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
      var isNew = v.indexOf('new:') === 0, t = isNew ? { title: '', detail: '', projectId: v.slice(4), assignee: V.me.id, due: '', status: 'To do' } : V.tasks.filter(function (x) { return x.id === v; })[0], p = V.projects.filter(function (x) { return x.id === t.projectId; })[0];
      form(isNew ? 'Add task' : 'Edit task', [{ k: 'title', l: 'Task', need: 1, wide: 1, v: t.title, x: ' maxlength="160"' }].concat(isNew ? [{ k: 'projectId', l: 'Project', t: 'select', wide: 1, v: t.projectId, o: myProjects('No project') }] : [], [{ k: 'assignee', l: 'Who does it', t: 'select', v: t.assignee, o: folk(p), h: 'On a project, choose someone from its team.' }, { k: 'due', l: 'Due', t: 'date', v: t.due }, { k: 'status', l: 'Status', t: 'select', o: V.lists.task, v: t.status, wide: 1 }, { k: 'detail', l: 'Details (optional)', t: 'area', wide: 1, v: t.detail }]), 'Save task', function (d) { d.id = isNew ? '' : t.id; return save('saveTask', d, 'Task saved.'); });
    },
    meeting: function (id) {
      var m = V.meetings.filter(function (x) { return x.id === id; })[0] || { title: '', date: V.today, time: '10:00', place: '', projectId: S.project, invited: [] };
      form(id ? 'Edit meeting' : 'Plan a meeting', [{ k: 'title', l: 'Meeting', need: 1, wide: 1, v: m.title }, { k: 'date', l: 'Date', t: 'date', need: 1, v: m.date }, { k: 'time', l: 'Starts', t: 'time', need: 1, v: m.time }, { k: 'place', l: 'Place or meeting link', wide: 1, v: m.place, p: 'Meeting room 2, or https://meet.google.com/...' }, { k: 'projectId', l: 'Project', t: 'select', wide: 1, v: m.projectId, o: myProjects('Not for a project') }], 'Save meeting', function (d, el) { d.id = id || ''; d.invited = ticked(el, 'invited'); return save('saveMeeting', d, 'Meeting saved.'); },
        ticks('Invite', 'invited', folk().filter(function (u) { return u.v !== V.me.id; }), m.invited));
    }
  };
  function folk(p) { return V.people.filter(function (u) { return u.status !== 'Inactive' && (!p || p.lead === u.id || p.members.indexOf(u.id) >= 0); }).map(function (u) { return { v: u.id, t: u.name }; }); }
  function myProjects(none) { return [{ v: '', t: none }].concat(V.projects.filter(function (p) { return p.status !== 'Closed' && (p.mine || V.me.access.project !== 'user'); }).map(function (p) { return { v: p.id, t: p.name }; })); }
  function ticks(label, name, list, on) { return '<div class="f"><span>' + label + '</span><div class="pickp">' + list.map(function (u) { return '<label class="check"><input type="checkbox" name="' + name + '" value="' + esc(u.v) + '"' + (on.indexOf(u.v) >= 0 ? ' checked' : '') + '> ' + esc(u.t) + '</label>'; }).join('') + '</div></div>'; }
  function ticked(el, name) { return [].map.call(el.querySelectorAll('[name=' + name + ']:checked'), function (c) { return c.value; }); }
  function grab(el) { return [].map.call(el.querySelectorAll('.bl'), function (r) { return { category: $('select', r).value, item: $('[data-item]', r).value.trim(), amount: digits($('[data-money]', r).value) }; }).filter(function (l) { return l.item || l.amount; }); }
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
      (x.canDecide ? field({ k: 'note', l: 'Note (needed to return it)', t: 'area' }) : x.status === 'Waiting' ? '<p class="note small">Waiting for someone other than ' + esc(person(x.by).name) + ' to approve.</p>' : ''),
      (edit && x.status === 'Draft' ? btn('payroll', 'Edit', '', x.id) + btn('sendRun', 'Send for approval', 'main', x.id) : '') + (x.canDecide ? btn('runNo', 'Return', 'no', x.id) + btn('runYes', 'Approve', 'main', x.id) : '') + (edit && x.status === 'Approved' ? btn('payRun', 'Mark paid', 'main', x.id) : ''));
  }
  function openTask(id) {
    var t = V.tasks.filter(function (x) { return x.id === id; })[0]; if (!t) return; var p = V.projects.filter(function (x) { return x.id === t.projectId; })[0];
    plain(t.title, esc(p ? p.name : 'No project') + ', added by ' + esc(person(t.createdBy).name), t.status, '<dl><dt>Who</dt><dd>' + esc(person(t.assignee).name) + '</dd><dt>Due</dt><dd class="' + (late(t) ? 'p-bad' : '') + '">' + (t.due ? day(t.due, 1) : 'Not set') + '</dd></dl>' + (t.detail ? '<p class="pre">' + esc(t.detail) + '</p>' : '') +
      '<h3>Comments</h3>' + (t.comments.map(function (c) { return '<div class="row" style="align-items:start;flex-wrap:nowrap">' + av(person(c.by), 'sm') + '<div><strong>' + esc(person(c.by).name) + '</strong> <span class="small mute">' + when(c.at) + '</span><div class="pre">' + esc(c.text) + '</div></div></div>'; }).join('') || '<p class="mute small">None yet.</p>') + field({ k: 'text', l: 'Add a comment', t: 'area' }), (t.canEdit ? btn('task', 'Edit', '', t.id) : '') + '<button class="btn main">Comment</button>');
    dlg.onsave = function (el) { return save('commentTask', { id: id, text: el.elements.text.value }).then(function () { openTask(id); }); };
  }
  function openMeeting(id) {
    var m = V.meetings.filter(function (x) { return x.id === id; })[0]; if (!m) return; var host = m.host === V.me.id, today = m.date === V.today, on = m.status !== 'Cancelled', write = host && on && m.date <= V.today, all = [m.host].concat(m.invited);
    plain(m.title, day(m.date, 1) + ' at ' + esc(m.time) + ', hosted by ' + esc(person(m.host).name), m.status, '<dl>' + (m.place ? '<dt>Where</dt><dd>' + (/^https:\/\/[^\s"'<>]+$/.test(m.place) ? '<a href="' + esc(m.place) + '" target="_blank" rel="noopener noreferrer" style="color:inherit">Open meeting link</a>' : esc(m.place)) + '</dd>' : '') + '<dt>Present</dt><dd>' + (m.present.map(function (e) { return esc(person(e).name); }).join(', ') || 'Nobody checked in yet') + '</dd><dt>Invited</dt><dd>' + m.invited.map(function (e) { return esc(person(e).name); }).join(', ') + '</dd></dl>' +
      (host && on && today ? '<div class="note row between"><span>Check-in code. Read it out in the room.</span><strong style="font-size:1.375rem;letter-spacing:.08em">' + esc(m.code) + '</strong></div>' : '') + (!host && on && today && !here(m) ? field({ k: 'code', l: 'Check-in code from the host', x: ' inputmode="numeric" maxlength="6"' }) : '') +
      (write ? ticks('Who was there', 'present', all.map(function (e) { return { v: e, t: person(e).name }; }), m.present) + field({ k: 'minutes', l: 'Minutes', t: 'area', v: m.minutes }) : m.minutes ? '<h3>Minutes</h3><p class="pre">' + esc(m.minutes) + '</p>' : ''),
      (host && m.status === 'Planned' ? btn('meetingOff', 'Cancel meeting', 'no', m.id) + btn('meeting', 'Edit', '', m.id) : '') + (write ? '<button class="btn main">Save minutes</button>' : !host && on && today && !here(m) ? '<button class="btn main">Check in</button>' : ''));
    if (write) $('#d-minutes').removeAttribute('maxlength');
    dlg.onsave = write ? function (el) { return save('saveMinutes', { id: id, minutes: el.elements.minutes.value, present: ticked(el, 'present') }, 'Minutes saved.'); } : function (el) { return save('checkIn', { id: id, code: el.elements.code ? el.elements.code.value : '' }, 'You are checked in.'); };
  }
  function bline(l) { return '<div class="bl"><select aria-label="Category">' + opt(S.cats, l.category) + '</select><input data-item aria-label="Item" placeholder="Item" maxlength="120" value="' + esc(l.item) + '"><input data-money aria-label="Amount" inputmode="numeric" placeholder="Rp" value="' + money(l.amount) + '"><button type="button" class="btn" style="padding:0" data-a="delLine" aria-label="Remove line">' + icon('x') + '</button></div>'; }
  function total() { var n = 0; dlg.querySelectorAll('.bl [data-money]').forEach(function (i) { n += Number(digits(i.value)); }); if ($('#btotal')) $('#btotal').textContent = 'Total ' + rp(n); }

  function openReq(id) {
    var r = V.requests.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    if (r.ext) return openMores(r);
    var over = r.budgetLeft != null && r.amount > r.budgetLeft, name = { hr: 'HR', finance: 'Finance', project: 'Project' };
    var rows = [['From', esc(person(r.owner).name) + ', ' + esc(teamName(person(r.owner).team))], r.type === 'leave' ? ['Dates', span(r.start, r.end) + ' (' + plural(r.days, 'working day') + ')'] : [r.type === 'trip' ? 'Estimate' : 'Amount', '<strong>' + rp(r.amount) + '</strong>'], r.type === 'medical' ? ['Receipt date', day(r.start, 1)] : r.type === 'finance' ? ['Needed by', day(r.start, 1)] : r.type === 'trip' ? ['Dates', span(r.start, r.end)] : null, [r.type === 'trip' ? 'Money' : 'Type', esc(r.category)], r.projectName ? ['Project', esc(r.projectName)] : null, r.link ? ['Document', '<a href="' + esc(r.link) + '" target="_blank" rel="noopener noreferrer" style="color:inherit">Open link</a>'] : null, r.note ? ['Note', esc(r.note)] : null].filter(Boolean);
    show('<form method="dialog"><div class="row between"><div><h2>' + esc(r.title) + '</h2><span class="small mute">' + esc(r.id) + ', sent ' + when(r.createdAt) + '</span></div>' + pill(r.status) + '</div><dl>' + rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>' +
      (r.redacted ? '<p class="note small">Health details are visible to HR only.</p>' : '') + (over ? '<p class="note warn">This is more than the ' + rp(Math.max(0, r.budgetLeft)) + ' left in the project budget.</p>' : '') +
      (r.lines && r.lines.length ? table(['Item', 'Category', '#Amount'], r.lines.map(function (l) { return { c: [esc(l.item), esc(l.category), rp(l.amount)] }; }), '') : '') + settled(r) +
      '<div><h3 style="margin-bottom:.625rem">Approval</h3><ol class="steps">' + r.steps.map(function (s, i) {
        var d = r.decisions[i], n = name[s] + (r.steps.indexOf(s) !== i ? ', second approver' : '');
        return '<li>' + (d ? av(person(d.by), 'sm') : '<span class="av sm more" style="background:var(--raise);color:var(--mute)">' + (i + 1) + '</span>') + '<span><strong>' + n + '</strong> <span class="' + (d ? d.approved ? 'p-ok' : 'p-bad' : 'mute') + '">' + (d ? (d.approved ? 'Approved' : 'Rejected') + ' by ' + esc(person(d.by).name) + ', ' + when(d.at) : r.status !== 'Pending' ? 'Not reached' : i === r.step ? 'Waiting for ' + (r.waitingFor.map(function (w) { return esc(person(w).name); }).join(' or ') || 'nobody. Ask an admin to set an approver') : 'Next') + '</span>' + (d && d.note ? '<br>' + esc(d.note) : '') + '</span></li>';
      }).join('') + (r.paidAt ? '<li>' + av(person(r.paidBy), 'sm') + '<span><strong>Paid</strong> <span class="mute">' + when(r.paidAt) + '</span></span></li>' : '') + '</ol></div>' +
      (r.canDecide || r.canSettle ? field({ k: 'note', l: 'Note (needed to ' + (r.canSettle ? 'return it' : 'reject') + ')', t: 'area' }) : '') + '<p class="err" role="alert"></p><div class="row" style="justify-content:flex-end">' + btn('close', 'Close') + (r.canCancel ? btn('cancel', 'Cancel request', 'no', r.id) : '') + (r.canPay ? btn('paid', 'Mark paid', 'main', r.id) : '') + (r.canFileCosts ? btn('tripCosts', 'File real costs', 'main', r.id) : '') + (r.canSettle ? btn('settleNo', 'Return', 'no', r.id) + btn('settleYes', 'Settle trip', 'main', r.id) : '') + (r.canDecide ? btn('reject', 'Reject', 'no', r.id) + btn('approve', 'Approve', 'main', r.id) : '') + '</div></form>');
    dlg.onsave = null;
  }

  function settled(r) {
    var x = r.settle; if (!x) return '';
    var d = x.amount - (r.category === V.lists.tripPay[0] ? r.amount : 0), t = d > 0 ? 'The company owes ' + rp(d) : d < 0 ? rp(-d) + ' of the advance goes back' : 'Nothing left to settle';
    return '<h3>Real costs, ' + rp(x.amount) + '</h3>' + table(['Item', 'Category', '#Amount'], x.lines.map(function (l) { return { c: [esc(l.item), esc(l.category), rp(l.amount)] }; }), '') + '<p class="note' + (x.status === 'Returned' ? ' warn' : '') + '"><strong>' + t + '.</strong> ' + (x.status === 'Waiting' ? 'Waiting for finance.' : x.status === 'Settled' ? 'Settled by ' + esc(person(x.by).name) + '.' : 'Sent back by ' + esc(person(x.by).name) + ': ' + esc(x.note)) + ' <a href="' + esc(x.link) + '" target="_blank" rel="noopener noreferrer" style="color:inherit">Receipts</a></p>';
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

  async function csv(name, rows) {
    var t = '\ufeff' + rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); if (/^[=+\-@\t\r]/.test(c) && isNaN(c)) c = "'" + c; return '"' + c.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    if (window.claude && claude.use) { // the hosted demo: a page there cannot start a download itself
      try { var d = await claude.use('downloads'); if (!d) return toast('Downloads are not available in this view.'); await d.save({ filename: name, data: t }); } catch (e) { toast('The file was not saved.'); }
      return;
    }
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  // ---------- events ----------
  function guard(p, el) {
    var box = el && $('.err', el); if (busy) return; busy = true; if (box) box.textContent = '';
    var b = el ? el.querySelectorAll('button') : []; b.forEach(function (x) { x.disabled = true; });
    p().catch(function (e) { if (box && box.isConnected) box.textContent = e.message; else toast(e.message); }).then(function () { busy = false; b.forEach(function (x) { x.disabled = false; }); });
  }
  var A = {
    go: go, tab: function (v) { S.tab = v; render(); }, close: function () { dlg.close(); }, req: openReq,
    project: function (v) { S.project = v; S.page = 'project'; S.tab = 'overview'; render(); scrollTo(0, 0); },
    layout: function (v) { S.people = v; document.querySelectorAll('[data-a=layout]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === v); }); $('#plist').innerHTML = plist(); },
    away: function () { toast(LIVE ? 'That link is not set up yet. Ask an admin.' : 'In the live app this opens the Mores App.'); },
    importPeople: function () { guard(function () { return save('importPeople', {}, 'People added as users. Set their teams and roles next.'); }); },
    new: function () {
      if (V.mores) return show('<div class="in"><h2>What do you need?</h2><div class="choice">' + [['lilac', 'cuti', 'Off days', 'Opens the Mores App'], ['mint', 'medical', 'Medical claim', 'Opens the Mores App'], ['peach', 'finance', 'Finance submission', 'Opens the Mores finance app']].map(function (x) { return out(x[1], x[0], esc(x[2]) + '<small>' + x[3] + '</small>'); }).join('') + (V.me.can.addProject ? '<button type="button" class="sky" data-a="editProject">Set up project<small>Team, dates and budget</small></button>' : '') + '</div><div class="row" style="justify-content:flex-end">' + btn('close', 'Cancel') + '</div></div>');
      show('<div class="in"><h2>What do you need?</h2><div class="choice"><button type="button" class="lilac" data-a="leave">Off days<small>Annual, sick or special leave</small></button><button type="button" class="mint" data-a="medical">Medical claim<small>Reimburse a receipt</small></button><button type="button" class="peach" data-a="finance">Finance submission<small>Advance, vendor or reimbursement</small></button><button type="button" style="background:#f3dc97" data-a="trip">Business trip<small>Plan it and ask for money</small></button>' + (V.me.can.addProject ? '<button type="button" class="sky" data-a="editProject">New project<small>Add a client or internal project</small></button>' : '') + '</div><div class="row" style="justify-content:flex-end">' + btn('close', 'Cancel') + '</div></div>');
    },
    approve: function (v) { decide(v, true); }, reject: function (v) { decide(v, false); },
    cancel: function (v) { guard(function () { return save('cancel', { id: v }, 'Request cancelled.'); }, $('form', dlg)); },
    paid: function (v) { guard(function () { return save('markPaid', { id: v }, 'Marked as paid.'); }, dlg.open ? $('form', dlg) : null); },
    slip: openSlip, run: openRun, openTask: openTask, openMeeting: openMeeting, own: function (v) { S.own = v; render(); },
    move: function (v) { var a = v.split('|'); guard(function () { return save('moveTask', { id: a[0], status: a[1] }, 'Moved to ' + a[1] + '.'); }); },
    settleYes: function (v) { both('settleTrip', v, true, 'Trip settled.'); }, settleNo: function (v) { both('settleTrip', v, false, 'Sent back to the traveller.'); },
    sendRun: function (v) { both('sendPayroll', v, true, 'Payroll sent for approval.'); }, runYes: function (v) { both('decidePayroll', v, true, 'Payroll approved.'); }, runNo: function (v) { both('decidePayroll', v, false, 'Payroll returned.'); }, payRun: function (v) { both('payPayroll', v, true, 'Payroll paid. Payslips are visible now.'); },
    meetingOff: function (v) { both('cancelMeeting', v, true, 'Meeting cancelled.'); },
    pref: function (v) { var p = prefs(), a = v.split(':'); p[a[0]] = a[1]; guard(function () { return save('savePrefs', p); }); },
    addLine: function () { $('#lines').insertAdjacentHTML('beforeend', bline({ category: 'Other', item: '', amount: '' })); }, delLine: function (v, el) { el.closest('.bl').remove(); total(); },
    csvMe: function () { csv('my-requests-' + V.today + '.csv', [['ID', 'Type', 'Title', 'Start', 'End', 'Days', 'Amount', 'Project', 'Status']].concat(mine().map(function (r) { return [r.id, r.type, r.title, r.start, r.end, r.days, r.amount, r.projectName, r.status]; }))); },
    csvAll: function () { if (V.mores) return csv('projects-per-person-' + V.today + '.csv', [['Name', 'Email', 'Team', 'Projects']].concat(V.company.map(function (c) { var u = person(c.id); return [u.name, u.id, teamName(u.team), c.projects]; }))); csv('company-allowances-' + V.today + '.csv', [['Name', 'Email', 'Team', 'Leave quota', 'Leave used', 'Leave waiting', 'Medical quota', 'Medical used', 'Medical waiting', 'Projects']].concat(V.company.map(function (c) { var u = person(c.id); return [u.name, u.id, teamName(u.team), c.leave.quota, c.leave.used, c.leave.held, c.medical.quota, c.medical.used, c.medical.held, c.projects]; }))); },
    enter: function (v) { Mock.user = v; S.page = 'dashboard'; S.tab = S.project = S.q = S.team = S.status = ''; try { sessionStorage.setItem('mores-user', v); sessionStorage.removeItem('mores-page'); } catch (e) {} start(); scrollTo(0, 0); },
    logout: function () { Mock.user = ''; try { sessionStorage.removeItem('mores-user'); } catch (e) {} login(); scrollTo(0, 0); },
    reset: function () { Mock.reset(); login(); toast('Demo data is fresh again.'); }
  };
  function both(action, id, yes, done) { var el = $('form', dlg); guard(function () { return save(action, { id: id, approve: yes, note: el.elements.note ? el.elements.note.value : '' }, done); }, el); }
  function decide(id, yes) { var el = $('form', dlg); guard(function () { return save('decide', { id: id, approve: yes, note: el.elements.note.value }, yes ? 'Approved.' : 'Rejected.'); }, el); }

  document.addEventListener('click', function (e) {
    if (e.target === dlg) return dlg.close();
    var el = e.target.closest('[data-a]'); if (!el) return;
    var a = el.dataset.a; if (A[a]) A[a](el.dataset.v, el); else if (F[a]) { S.form = [a, el.dataset.v]; F[a](el.dataset.v); }
  });
  document.addEventListener('submit', function (e) {
    e.preventDefault(); var el = e.target, f = el.dataset.f;
    if (f === 'teams') guard(function () { return save('saveTeams', { teams: [].map.call(el.querySelectorAll('[data-team]'), function (r) { return { id: r.dataset.team, name: $('input', r).value.trim(), runsProjects: $('[type=checkbox]', r).checked }; }).filter(function (t) { return t.name; }) }, 'Teams saved.'); }, el);
    else if (f === 'rules') guard(function () { var d = {}, x = el.elements; if (x.leaveQuota) { d.leaveQuota = x.leaveQuota.value; d.medicalQuota = digits(x.medicalQuota.value); d.holidays = x.holidays.value.split(/[\s,;]+/).filter(Boolean); } if (x.dualApprovalFrom) d.dualApprovalFrom = digits(x.dualApprovalFrom.value); if (x.emailNotices) d.emailNotices = x.emailNotices.checked; return save('saveRules', d, 'Rules saved.'); }, el);
    else if (dlg.onsave) guard(function () { return dlg.onsave(el); }, el);
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if ('money' in t.dataset) { var n = digits(t.value).slice(0, 13); t.value = n ? money(n) : ''; total(); }
    if (t.id === 'f-q') S.q = t.value; if (t.id === 'f-team') S.team = t.value; if (t.id === 'f-status') S.status = t.value;
    if (/^f-/.test(t.id)) $('#plist').innerHTML = plist();
    if ($('#sum') && dlg.contains(t)) { var x = t.form.elements, a = x.start.value, b = x.end.value, d = a && b && a <= b && Date.parse(b) - Date.parse(a) < 366 * 864e5 ? Core.workingDays(a, b, V.rules.holidays) : 0, left = V.me.leave.left; $('#sum').textContent = !d ? left + ' days of annual leave left.' : plural(d, 'working day') + (x.category.value === 'Annual leave' && a.slice(0, 4) === V.today.slice(0, 4) ? '. ' + (d > left ? 'You only have ' + left + ' left.' : 'You will have ' + (left - d) + ' left.') : '.'); }
  });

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
      now.forEach(function (e, i) { if (e.type === 'checkbox') e.checked = was.typed[i]; else e.value = was.typed[i]; if (e.isConnected) e.dispatchEvent(new Event('input', { bubbles: true })); });
    });
  }
  if (LIVE) return start();
  // The hosting page may switch the theme from outside. The app's own setting wins.
  new MutationObserver(function () { var r = document.documentElement, t = V ? prefs().theme : 'dark'; if (r.dataset.theme !== t) r.dataset.theme = t; }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  var hot = window.claude && claude.hot;
  if (hot && hot.snapshot) hot.snapshot(function () { return { user: Mock.user, at: [S.page, S.tab, S.project], form: dlg.open ? S.form : null, typed: fields().map(function (e) { return e.type === 'checkbox' ? e.checked : e.value; }) }; });
  if (hot && hot.ready) hot.ready(function (d) { demo(d && d.typed ? d : null); }); else demo(hot && hot.data && hot.data.typed ? hot.data : null);
})();

/**
 * MORES Ecosystem: Google Apps Script server.
 * Rules live in Core.gs. This file only knows Google: who is signed in, the Sheet, and email.
 *
 * Names ending in _ are private. Any other function here can be called from a browser.
 * Deploy as: execute as ME, access ANYONE WITHIN the company domain (see docs/DEPLOY.md).
 */

/** Run once from the editor. Creates the database Sheet and makes you the first admin. */
function setup() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('DB_ID')) throw new Error('Already set up.');
  var email = Session.getEffectiveUser().getEmail().toLowerCase();
  var ss = SpreadsheetApp.create('Mores_DB_Ecosystem');
  Object.keys(Core.SCHEMA).forEach(function (name, i) { addTable_(name, i === 0 ? ss.getSheets()[0].setName(name) : ss.insertSheet(name)); });
  var admin = Core.firstAdmin(email, email.split('@')[0], clock_().today);
  saveRows_(ss, { users: { ids: [], rows: [admin] } }, [['users', admin]]);
  props.setProperty('DB_ID', ss.getId());
  props.setProperty('FILES_ID', DriveApp.createFolder('Mores_Files_Ecosystem').getId());
  console.log('Ready. Database: ' + ss.getUrl());
}

function addTable_(name, sheet) {
  var cols = Object.keys(Core.SCHEMA[name]);
  sheet.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  return sheet;
}

/**
 * Run once from the editor on the day the old Mores App is retired. Keeps each project's spending total,
 * then disconnects the old sheets so this app takes its own requests. It never changes the old sheets.
 * Ends in an underscore-free name only because the editor hides private functions, so it checks who runs it.
 */
function switchOver() {
  var props = PropertiesService.getScriptProperties(), lock = LockService.getScriptLock();
  if (!props.getProperty('MORES_FINANCE_SHEET')) throw new Error('The old sheets are not connected.');
  lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.openById(props.getProperty('DB_ID')), store = load_(ss), db = store.db;
    db.mores = mores_();
    var open = (db.mores.requests || []).filter(function (r) { return r.status === 'Pending'; }).length;
    var result = Core.handle(db, Session.getActiveUser().getEmail(), 'switchOver', {}, clock_());
    if (!result.ok) throw new Error(result.message);
    saveRows_(ss, store.index, db.dirty); SpreadsheetApp.flush();
    props.deleteProperty('MORES_FINANCE_SHEET');
    console.log('Done. This app now runs on its own. ' + open + ' finance submissions were still pending in the old app: finish them there.');
  } finally { lock.releaseLock(); }
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('MORES Ecosystem')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** The only door the browser uses. Identity comes from Google, never from the browser. */
function api(action, payload) {
  var email = Session.getActiveUser().getEmail();
  if (!email) return { ok: false, denied: true, email: '', message: 'Google did not share your account. Open this link with your company account.' };
  var id = PropertiesService.getScriptProperties().getProperty('DB_ID');
  if (!id) return { ok: false, message: 'The app is not set up yet. Run setup() once in the script editor.' };

  var reading = ['view', 'signatures', 'file', 'wallpaper'].indexOf(action) >= 0, lock = LockService.getScriptLock();
  if (!reading && !lock.tryLock(20000)) return { ok: false, message: 'Someone else is saving right now. Try again in a moment.' };
  var result, db, request;
  try {
    var ss = SpreadsheetApp.openById(id), store = load_(ss);
    db = store.db;
    db.mores = mores_(); db.store = store_; db.fetch = fetch_;
    result = Core.handle(db, email, action, payload, clock_());
    if (result.ok && db.dirty.length) { saveRows_(ss, store.index, db.dirty); SpreadsheetApp.flush(); }
  } finally {
    if (!reading) lock.releaseLock();
  }
  if (result.ok && result.id) request = Core.find(db.requests, result.id);
  if (request && Core.setting(db, 'emailNotices')) notify_(db, request, email);
  return JSON.parse(JSON.stringify(result));
}

/**
 * When Script Properties name the Mores sheets, this app becomes the front of the Mores App. Read only.
 * Any failure is reported in the app instead of quietly showing empty lists.
 */
function mores_() {
  var p = PropertiesService.getScriptProperties().getProperties();
  if (!p.MORES_FINANCE_SHEET) return undefined;
  var out;
  try {
    var finance = SpreadsheetApp.openById(p.MORES_FINANCE_SHEET), rows = function (ss, name) {
      var sheet = ss.getSheetByName(name);
      if (!sheet) throw new Error('The Mores sheet "' + name + '" was not found.');
      return sheet.getDataRange().getValues();
    };
    out = Mores.read({
      requests: rows(finance, 'Data'), items: rows(finance, 'Item Details'), users: rows(finance, 'Config_UserAccess'),
      approvals: rows(finance, 'Config_ApprovalLevel'), general: rows(finance, 'Config_General'),
      projects: rows(SpreadsheetApp.openById(p.MORES_PROJECT_SHEET), 'Project List')
    });
  } catch (e) { console.error('Mores link: ' + e.message); out = { problem: e.message }; }
  out.links = { app: p.MORES_APP_URL || '', finance: p.MORES_FINANCE_URL || '' };
  return out;
}

/** Uploaded documents live in one private Drive folder of the account that runs this app. People read them only through api('file'). */
function store_(file) {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('FILES_ID'), folder;
  if (id) folder = DriveApp.getFolderById(id);
  else { folder = DriveApp.createFolder('Mores_Files_Ecosystem'); props.setProperty('FILES_ID', folder.getId()); }
  return folder.createFile(Utilities.newBlob(Utilities.base64Decode(file.data), file.type, file.name)).getId();
}
function fetch_(id) { return Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes()); }

/** Run once from the editor after pasting a newer version over an installed one: asks for new permissions and adds new columns. Keeps all data. */
function upgrade() {
  if (Session.getActiveUser().getEmail().toLowerCase() !== Session.getEffectiveUser().getEmail().toLowerCase()) throw new Error('Run this from the script editor.');
  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('DB_ID'));
  Object.keys(Core.SCHEMA).forEach(function (name) { addTable_(name, ss.getSheetByName(name) || ss.insertSheet(name)); });
  console.log('Up to date. Files are kept by ' + DriveApp.getRootFolder().getOwner().getEmail());
}

function clock_() {
  var now = new Date();
  return { now: now.toISOString(), today: Utilities.formatDate(now, 'Asia/Jakarta', 'yyyy-MM-dd') };
}

function load_(ss) {
  var db = {}, index = {};
  Object.keys(Core.SCHEMA).forEach(function (name) {
    var schema = Core.SCHEMA[name], cols = Object.keys(schema);
    var values = (ss.getSheetByName(name) || addTable_(name, ss.insertSheet(name))).getDataRange().getValues().slice(1);
    index[name] = { ids: values.map(function (v) { return String(v[0]); }) };
    db[name] = values.filter(function (v) { return v[0] !== ''; }).map(function (v) {
      var row = {};
      cols.forEach(function (c, i) { row[c] = decode_(v[i], schema[c]); });
      return row;
    });
  });
  return { db: db, index: index };
}

function decode_(v, type) {
  if (type === 'n') return Number(v) || 0;
  if (type === 'n?') return v === '' || v == null ? '' : Number(v);
  if (type === 'b') return String(v).toLowerCase() === 'true';
  if (type === 'j') return v === '' || v == null ? null : JSON.parse(v);
  return v == null ? '' : String(v);
}

/** The leading apostrophe makes Sheets keep the cell as plain text, so user input never runs as a formula or turns into a date. */
function encode_(v, type) {
  if (v === '' || v == null) return '';
  return "'" + (type === 'j' ? JSON.stringify(v) : String(v));
}

function saveRows_(ss, index, dirty) {
  dirty.forEach(function (d) {
    var name = d[0], row = d[1], schema = Core.SCHEMA[name], cols = Object.keys(schema), sheet = ss.getSheetByName(name);
    var at = index[name].ids.indexOf(row.id);
    if (at < 0) { index[name].ids.push(row.id); at = index[name].ids.length - 1; }
    if (at + 2 > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 200);
    sheet.getRange(at + 2, 1, 1, cols.length).setValues([cols.map(function (c) { return encode_(row[c], schema[c]); })]);
  });
}

/** Emails carry the request number only. Amounts and health details stay in the app. */
function notify_(db, r, actor) {
  var url = ScriptApp.getService().getUrl(), to = Core.waitingFor(db, r), line = r.id + ' is waiting for your approval.';
  if (r.status !== 'Pending') { to = [r.owner]; line = r.id + ' is now: ' + r.status + '.'; }
  to = to.filter(function (e) { return e !== actor.toLowerCase(); });
  if (!to.length) return;
  try { MailApp.sendEmail({ to: to.join(','), subject: '[MORES Ecosystem] ' + r.id + ' ' + r.status, body: line + '\n\nOpen the app: ' + url }); }
  catch (e) { console.error('Notice not sent for ' + r.id + ': ' + e.message); }
}

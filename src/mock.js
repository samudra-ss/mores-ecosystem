/** Desktop mock-up backend: the real rulebook, invented data, kept in this browser only. */
var Mock = (function () {
  'use strict';
  var KEY = { front: 'mores-ecosystem-front-1', full: 'mores-ecosystem-demo-1' }, memory = {};
  function build() { return Mock.mode === 'full' ? Demo.build(today()) : Demo.front(today()); }
  function today() { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  function read() {
    var s = memory[Mock.mode]; try { s = localStorage.getItem(KEY[Mock.mode]) || s; } catch (e) {}
    return s ? JSON.parse(s) : write(build());
  }
  function write(db) { var s = memory[Mock.mode] = JSON.stringify(db); try { localStorage.setItem(KEY[Mock.mode], s); } catch (e) {} return db; }
  return {
    user: '',
    mode: 'front', // front: sits on the Mores App. full: every record kept here.
    people: function () { return read().users; },
    reset: function () { write(build()); },
    api: function (action, payload) {
      var db = read();
      if (Mock.mode === 'front') db.mores = Mores.read(Demo.sheets(today()));
      var r = Core.handle(db, Mock.user, action, payload, { now: new Date().toISOString(), today: today() });
      if (r.ok && db.dirty.length) { db.dirty = []; delete db.mores; write(db); }
      return JSON.parse(JSON.stringify(r));
    }
  };
})();

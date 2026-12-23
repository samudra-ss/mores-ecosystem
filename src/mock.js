/** Web demo backend: the real rulebook, invented data, kept in this browser only. */
var Mock = (function () {
  'use strict';
  var KEY = 'mores-ecosystem-demo-4', memory = '';
  function build() { return Demo.build(today()); }
  function today() { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  function read() {
    var s = memory; try { s = localStorage.getItem(KEY) || s; } catch (e) {}
    return s ? JSON.parse(s) : write(build());
  }
  function write(db) { var s = memory = JSON.stringify(db); try { localStorage.setItem(KEY, s); } catch (e) {} return db; }
  return {
    user: '',
    people: function () { return read().users; },
    reset: function () { write(build()); },
    api: function (action, payload) {
      var db = read();
      var r = Core.handle(db, Mock.user, action, payload, { now: new Date().toISOString(), today: today() });
      if (r.ok && db.dirty.length) { db.dirty = []; write(db); }
      return JSON.parse(JSON.stringify(r));
    }
  };
})();

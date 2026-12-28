/** Web demo backend: the real rulebook, invented data, kept in this browser only. */
var Mock = (function () {
  'use strict';
  var KEY = 'mores-ecosystem-demo-8', memory = '', files = {};
  function build() { return Demo.build(today()); }
  function today() { var d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  function read() {
    var s = memory; try { s = localStorage.getItem(KEY) || s; } catch (e) {}
    return s ? JSON.parse(s) : write(build());
  }
  function write(db) { var s = memory = JSON.stringify(db); try { localStorage.setItem(KEY, s); } catch (e) {} return db; }
  /** Uploads stay in this tab, and in the browser too when they are small enough. */
  function store(f) { var id = 'F' + Date.now().toString(36) + Object.keys(files).length; files[id] = f.data; try { if (f.data.length < 6e5) localStorage.setItem(KEY + ':' + id, f.data); } catch (e) {} return id; }
  function fetch(id) { var d = id === 'sample' ? receipt() : files[id]; try { d = d || localStorage.getItem(KEY + ':' + id); } catch (e) {} return d || receipt('This upload was only kept until you closed the page'); }
  /** The invented paper behind every ready-made request. */
  function receipt(line) {
    var c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 720; c.height = 900; g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 720, 900); g.fillStyle = '#22262b';
    g.font = '700 40px sans-serif'; g.fillText('Sample document', 60, 110); g.font = '24px sans-serif'; g.fillStyle = '#5b646c'; g.fillText(line || 'Made up for this demo. Not a real receipt.', 60, 152);
    g.strokeStyle = '#d5d3ca'; g.lineWidth = 2; for (var y = 230; y < 640; y += 68) { g.beginPath(); g.moveTo(60, y); g.lineTo(660, y); g.stroke(); g.fillStyle = '#e4e2d9'; g.fillRect(60, y + 22, 250 + (y * 7) % 130, 20); g.fillRect(540, y + 22, 120, 20); }
    g.fillStyle = '#22262b'; g.fillRect(540, 690, 120, 28); g.font = '700 28px sans-serif'; g.fillText('Total', 60, 714);
    return c.toDataURL('image/jpeg', .8).split(',')[1];
  }
  return {
    user: '',
    people: function () { return read().users; },
    reset: function () { write(build()); },
    api: function (action, payload) {
      var db = read(); db.store = store; db.fetch = fetch; db.events = Demo.events;
      var r = Core.handle(db, Mock.user, action, payload, { now: new Date().toISOString(), today: today() });
      if (r.ok && db.dirty.length) { db.dirty = []; write(db); }
      return JSON.parse(JSON.stringify(r));
    }
  };
})();

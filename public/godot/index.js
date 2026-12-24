var Godot = (() => {
  var _scriptName = globalThis.document?.currentScript?.src;
  return async function (moduleArg = {}) {
    var Module = moduleArg;
    var aa = !!globalThis.window,
      ba = !!globalThis.WorkerGlobalScope,
      ca = './this.program';
    ba && (_scriptName = self.location.href);
    var fa = '',
      ha,
      ia;
    if (aa || ba) {
      try {
        fa = new URL('.', _scriptName).href;
      } catch {}
      ba &&
        (ia = (a) => {
          var b = new XMLHttpRequest();
          b.open('GET', a, !1);
          b.responseType = 'arraybuffer';
          b.send(null);
          return new Uint8Array(b.response);
        });
      ha = async (a) => {
        a = await fetch(a, { credentials: 'same-origin' });
        if (a.ok) return a.arrayBuffer();
        throw Error(a.status + ' : ' + a.url);
      };
    }
    var ka = console.log.bind(console),
      la = console.error.bind(console),
      na = !1,
      oa,
      pa = !1;
    function qa() {
      if (!k?.buffer?.resizable) {
        var a = ra.buffer;
        Module.HEAP8 = k = new Int8Array(a);
        Module.HEAP16 = sa = new Int16Array(a);
        Module.HEAPU8 = n = new Uint8Array(a);
        Module.HEAPU16 = ua = new Uint16Array(a);
        Module.HEAP32 = q = new Int32Array(a);
        Module.HEAPU32 = r = new Uint32Array(a);
        Module.HEAPF32 = t = new Float32Array(a);
        Module.HEAPF64 = va = new Float64Array(a);
        Module.HEAP64 = wa = new BigInt64Array(a);
        Module.HEAPU64 = new BigUint64Array(a);
      }
    }
    function xa() {
      var a = Module.preRun;
      a && (typeof a === 'function' && (a = [a]), ya.push(...a));
      for (a = ya; a.length > 0;) a.shift()(Module);
    }
    function za() {
      var a = Module.postRun;
      a && (typeof a === 'function' && (a = [a]), Aa.push(...a));
      for (a = Aa; a.length > 0;) a.shift()(Module);
    }
    function Ba(a) {
      Module.onAbort?.(a);
      a = `Aborted(${a})`;
      la(a);
      na = !0;
      throw new WebAssembly.RuntimeError(a + '. Build with -sASSERTIONS for more info.');
    }
    var Ca;
    async function Da(a) {
      try {
        return await ha(a);
      } catch {}
      if (ia) a = ia(a);
      else throw 'both async and sync fetching of the wasm failed';
      return a;
    }
    async function Ea(a, b) {
      try {
        var c = await Da(a);
        return await WebAssembly.instantiate(c, b);
      } catch (d) {
        (la(`failed to asynchronously prepare wasm: ${d}`), Ba(d));
      }
    }
    async function Ga(a) {
      var b = Ca;
      try {
        var c = fetch(b, { credentials: 'same-origin' });
        return await WebAssembly.instantiateStreaming(c, a);
      } catch (d) {
        (la(`wasm streaming compile failed: ${d}`), la('falling back to ArrayBuffer instantiation'));
      }
      return Ea(b, a);
    }
    class Ha {
      name = 'ExitStatus';
      constructor(a) {
        this.message = `Program terminated with exit(${a})`;
        this.status = a;
      }
    }
    var k,
      Aa = [],
      ya = [],
      Ia = !1,
      Ja = (a, b) => {
        for (var c = 0, d = a.length - 1; d >= 0; d--) {
          var e = a[d];
          e === '.' ? a.splice(d, 1) : e === '..' ? (a.splice(d, 1), c++) : c && (a.splice(d, 1), c--);
        }
        if (b) for (; c; c--) a.unshift('..');
        return a;
      },
      Ka = (a) => {
        var b = a.charAt(0) === '/',
          c = a.slice(-1) === '/';
        (a = Ja(
          a.split('/').filter((d) => !!d),
          !b,
        ).join('/')) ||
          b ||
          (a = '.');
        a && c && (a += '/');
        return (b ? '/' : '') + a;
      },
      La = (a) => {
        var b = /^(\/?|)([\s\S]*?)((?:\.{1,2}|[^\/]+?|)(\.[^.\/]*|))(?:[\/]*)$/.exec(a).slice(1);
        a = b[0];
        b = b[1];
        if (!a && !b) return '.';
        b &&= b.slice(0, -1);
        return a + b;
      },
      Ma = (a) => a && a.match(/([^\/]+|\/)\/*$/)[1],
      Oa = (...a) => {
        for (var b = '', c = !1, d = a.length - 1; d >= -1 && !c; d--) {
          c = d >= 0 ? a[d] : Na;
          if (typeof c !== 'string') throw new TypeError('Arguments to path.resolve must be strings');
          if (!c) return '';
          b = c + '/' + b;
          c = c.charAt(0) === '/';
        }
        b = Ja(
          b.split('/').filter((e) => !!e),
          !c,
        ).join('/');
        return (c ? '/' : '') + b || '.';
      },
      Pa = (a, b) => {
        function c(g) {
          for (var h = 0; h < g.length && g[h] === ''; h++);
          for (var l = g.length - 1; l >= 0 && g[l] === ''; l--);
          return h > l ? [] : g.slice(h, l - h + 1);
        }
        a = Oa(a).slice(1);
        b = Oa(b).slice(1);
        a = c(a.split('/'));
        b = c(b.split('/'));
        for (var d = Math.min(a.length, b.length), e = d, f = 0; f < d; f++)
          if (a[f] !== b[f]) {
            e = f;
            break;
          }
        d = [];
        for (f = e; f < a.length; f++) d.push('..');
        d = d.concat(b.slice(e));
        return d.join('/');
      },
      Ra = (a) => {
        for (var b = 0, c = 0; c < a.length; ++c) {
          var d = a.codePointAt(c);
          d <= 127 ? b++ : d <= 2047 ? (b += 2) : d <= 65535 ? (b += 3) : ((b += 4), c++);
        }
        return b;
      },
      x = (a, b, c, d) => {
        if (!(d > 0)) return 0;
        var e = c;
        d = c + d - 1;
        for (var f = 0; f < a.length; ++f) {
          var g = a.codePointAt(f);
          if (g <= 127) {
            if (c >= d) break;
            b[c++] = g;
          } else if (g <= 2047) {
            if (c + 1 >= d) break;
            b[c++] = 192 | (g >> 6);
            b[c++] = 128 | (g & 63);
          } else if (g <= 65535) {
            if (c + 2 >= d) break;
            b[c++] = 224 | (g >> 12);
            b[c++] = 128 | ((g >> 6) & 63);
            b[c++] = 128 | (g & 63);
          } else {
            if (c + 3 >= d) break;
            b[c++] = 240 | (g >> 18);
            b[c++] = 128 | ((g >> 12) & 63);
            b[c++] = 128 | ((g >> 6) & 63);
            b[c++] = 128 | (g & 63);
            f++;
          }
        }
        b[c] = 0;
        return c - e;
      },
      Sa = (a) => {
        var b = Array(Ra(a) + 1);
        a = x(a, b, 0, b.length);
        b.length = a;
        return b;
      },
      Ta = (a, b) => {
        var c = 0;
        a && (c |= 365);
        b && (c |= 146);
        return c;
      },
      y = {
        ef: null,
        Ve() {
          return y.createNode(null, '/', 16895, 0);
        },
        createNode(a, b, c, d) {
          if ((c & 61440) === 24576 || (c & 61440) === 4096) throw new z(63);
          y.ef ||
            (y.ef = {
              dir: {
                node: {
                  bf: y.Re.bf,
                  ff: y.Re.ff,
                  Hf: y.Re.Hf,
                  vf: y.Re.vf,
                  yf: y.Re.yf,
                  Bf: y.Re.Bf,
                  zf: y.Re.zf,
                  Tf: y.Re.Tf,
                  Af: y.Re.Af,
                },
                stream: { df: y.Se.df },
              },
              file: {
                node: { bf: y.Re.bf, ff: y.Re.ff },
                stream: { df: y.Se.df, read: y.Se.read, write: y.Se.write, Fg: y.Se.Fg, Gg: y.Se.Gg },
              },
              link: { node: { bf: y.Re.bf, ff: y.Re.ff, uf: y.Re.uf }, stream: {} },
              sg: { node: { bf: y.Re.bf, ff: y.Re.ff }, stream: Ua },
            });
          c = Va(a, b, c, d);
          A(c.mode)
            ? ((c.Re = y.ef.dir.node), (c.Se = y.ef.dir.stream), (c.We = {}))
            : (c.mode & 61440) === 32768
              ? ((c.Re = y.ef.file.node),
                (c.Se = y.ef.file.stream),
                (c.$e = 0),
                (c.We = y.hh ?? (y.hh = new Uint8Array(0))))
              : (c.mode & 61440) === 40960
                ? ((c.Re = y.ef.link.node), (c.Se = y.ef.link.stream))
                : (c.mode & 61440) === 8192 && ((c.Re = y.ef.sg.node), (c.Se = y.ef.sg.stream));
          c.hf = c.Xe = c.Ze = Date.now();
          a && ((a.We[b] = c), (a.hf = a.Xe = a.Ze = c.hf));
          return c;
        },
        yg(a) {
          return a.We.subarray(0, a.$e);
        },
        jh(a, b) {
          var c = a.We.length;
          c >= b ||
            ((b = Math.max(b, (c * (c < 1048576 ? 2 : 1.125)) >>> 0)),
            c && (b = Math.max(b, 256)),
            (c = y.yg(a)),
            (a.We = new Uint8Array(b)),
            a.We.set(c));
        },
        Vh(a, b) {
          if (a.$e != b) {
            var c = a.We;
            a.We = new Uint8Array(b);
            a.We.set(c.subarray(0, Math.min(b, a.$e)));
            a.$e = b;
          }
        },
        Re: {
          bf(a) {
            var b = {};
            b.fh = (a.mode & 61440) === 8192 ? a.id : 1;
            b.zh = a.id;
            b.mode = a.mode;
            b.Jh = 1;
            b.uid = 0;
            b.wh = 0;
            b.Jf = a.Jf;
            A(a.mode)
              ? (b.size = 4096)
              : (a.mode & 61440) === 32768
                ? (b.size = a.$e)
                : (a.mode & 61440) === 40960
                  ? (b.size = a.link.length)
                  : (b.size = 0);
            b.hf = new Date(a.hf);
            b.Xe = new Date(a.Xe);
            b.Ze = new Date(a.Ze);
            b.Yg = 4096;
            b.cg = Math.ceil(b.size / b.Yg);
            return b;
          },
          ff(a, b) {
            for (let c of ['mode', 'atime', 'mtime', 'ctime']) b[c] != null && (a[c] = b[c]);
            b.size !== void 0 && y.Vh(a, b.size);
          },
          Hf() {
            y.hg || ((y.hg = new z(44)), (y.hg.stack = '<generic error, no stack>'));
            throw y.hg;
          },
          vf(a, b, c, d) {
            return y.createNode(a, b, c, d);
          },
          yf(a, b, c) {
            try {
              var d = Wa(b, c);
            } catch (f) {}
            if (d && A(a.mode)) for (var e in d.We) throw new z(55);
            delete a.parent.We[a.name];
            b.We[c] = a;
            a.name = c;
            b.Ze = b.Xe = a.parent.Ze = a.parent.Xe = Date.now();
          },
          Bf(a, b) {
            delete a.We[b];
            a.Ze = a.Xe = Date.now();
          },
          zf(a, b) {
            var c = Wa(a, b),
              d;
            for (d in c.We) throw new z(55);
            delete a.We[b];
            a.Ze = a.Xe = Date.now();
          },
          Tf(a) {
            return ['.', '..', ...Object.keys(a.We)];
          },
          Af(a, b, c) {
            a = y.createNode(a, b, 41471, 0);
            a.link = c;
            return a;
          },
          uf(a) {
            if ((a.mode & 61440) !== 40960) throw new z(28);
            return a.link;
          },
        },
        Se: {
          read(a, b, c, d, e) {
            if (e >= a.node.$e) return 0;
            d = Math.min(a.node.$e - e, d);
            b.set(a.node.We.subarray(e, e + d), c);
            return d;
          },
          write(a, b, c, d, e, f) {
            b.buffer === k.buffer && (f = !1);
            if (!d) return 0;
            a = a.node;
            a.Xe = a.Ze = Date.now();
            f
              ? ((a.We = b.subarray(c, c + d)), (a.$e = d))
              : a.$e || e
                ? (y.jh(a, e + d), a.We.set(b.subarray(c, c + d), e), (a.$e = Math.max(a.$e, e + d)))
                : ((a.We = b.slice(c, c + d)), (a.$e = d));
            return d;
          },
          df(a, b, c) {
            c === 1 ? (b += a.position) : c === 2 && (a.node.mode & 61440) === 32768 && (b += a.node.$e);
            if (b < 0) throw new z(28);
            return b;
          },
          Fg(a, b, c, d, e) {
            if ((a.node.mode & 61440) !== 32768) throw new z(43);
            a = a.node.We;
            if (e & 2 || a.buffer !== k.buffer) {
              d = !0;
              Ba();
              e = void 0;
              if (!e) throw new z(48);
              if (a) {
                if (c > 0 || c + b < a.length) a = a.subarray ? a.subarray(c, c + b) : a.slice(c, c + b);
                k.set(a, e);
              }
            } else ((d = !1), (e = a.byteOffset));
            return { Mi: e, pi: d };
          },
          Gg(a, b, c, d) {
            y.Se.write(a, b, 0, d, c, !1);
            return 0;
          },
        },
      },
      B = {
        mf: new Map(),
        indexedDB: () => indexedDB,
        wf: (a) => {
          function b() {
            a.qf === 'again' ? c() : ((a.qf = 0), B.Nh?.(!1));
          }
          function c() {
            a.qf = 'idb';
            B.Nh?.(!0);
            B.og(a, !1, b);
          }
          a.qf ? a.qf === 'idb' && (a.qf = 'again') : (a.qf = setTimeout(c, 0));
        },
        Ve: (a) => {
          var b = y.Ve(a);
          if (a?.Jg?.si) {
            a.qf = 0;
            var c = b.Re;
            b.Re = { ...b.Re };
            b.Re.vf = (d, e, f, g) => {
              var h = c.vf(d, e, f, g);
              h.Re = b.Re;
              h.xh = b.Ve;
              h.ig = h.Se;
              h.Se = { ...h.Se };
              h.Se.write = (l, m, p, u, w, J) => {
                l.node.Dg = !0;
                return h.ig.write(l, m, p, u, w, J);
              };
              h.Se.close = (l) => {
                var m = l.node;
                m.Dg && (B.wf(m.xh), (m.Dg = !1));
                if (m.ig.close) return m.ig.close(l);
              };
              B.wf(b.Ve);
              return h;
            };
            b.Re.zf = (...d) => (B.wf(b.Ve), c.zf(...d));
            b.Re.Af = (...d) => (B.wf(b.Ve), c.Af(...d));
            b.Re.Bf = (...d) => (B.wf(b.Ve), c.Bf(...d));
            b.Re.yf = (...d) => (B.wf(b.Ve), c.yf(...d));
          }
          return b;
        },
        og: (a, b, c) => {
          B.rh(a, (d, e) => {
            if (d) return c(d);
            B.th(a, (f, g) => {
              if (f) return c(f);
              B.Qh(b ? g : e, b ? e : g, c);
            });
          });
        },
        Oh: () => {
          for (var a of B.mf.values()) a.close();
          B.mf.clear();
        },
        qh: (a, b) => {
          var c = B.mf.get(a);
          if (c) return b(null, c);
          try {
            var d = B.indexedDB().open(a, 21);
          } catch (e) {
            return b(e);
          }
          if (!d) return b('Unable to connect to IndexedDB');
          d.onupgradeneeded = (e) => {
            var f = e.target.result;
            e = e.target.transaction;
            var g;
            f.objectStoreNames.contains('FILE_DATA')
              ? (g = e.objectStore('FILE_DATA'))
              : (g = f.createObjectStore('FILE_DATA'));
            g.indexNames.contains('timestamp') || g.createIndex('timestamp', 'timestamp', { unique: !1 });
          };
          d.onsuccess = () => {
            c = d.result;
            B.mf.set(a, c);
            b(null, c);
          };
          d.onerror = (e) => {
            b(e.target.error);
            e.preventDefault();
          };
        },
        rh: (a, b) => {
          function c(h) {
            return h !== '.' && h !== '..';
          }
          function d(h) {
            return (l) => Ka(h + '/' + l);
          }
          var e = new Map();
          for (a = Xa(a.If).filter(c).map(d(a.If)); a.length;) {
            var f = a.pop();
            try {
              var g = Ya(f, !0);
            } catch (h) {
              return b(h);
            }
            A(g.mode) && a.push(...Xa(f).filter(c).map(d(f)));
            e.set(f, { timestamp: g.Xe });
          }
          return b(null, { type: 'local', entries: e });
        },
        th: (a, b) => {
          var c = new Map();
          B.qh(a.If, (d, e) => {
            if (d) return b(d);
            try {
              var f = e.transaction(['FILE_DATA'], 'readonly');
              f.onerror = (g) => {
                b(g.target.error);
                g.preventDefault();
              };
              f.objectStore('FILE_DATA').index('timestamp').openKeyCursor().onsuccess = (g) => {
                g = g.target.result;
                if (!g) return b(null, { type: 'remote', db: e, entries: c });
                c.set(g.primaryKey, { timestamp: g.key });
                g.continue();
              };
            } catch (g) {
              return b(g);
            }
          });
        },
        Eh: (a, b) => {
          try {
            var c = Za(a).node;
            var d = Ya(a, !0);
          } catch (e) {
            return b(e);
          }
          return A(d.mode)
            ? b(null, { timestamp: d.Xe, mode: d.mode })
            : (d.mode & 61440) === 40960
              ? b(null, { timestamp: d.Xe, mode: d.mode, link: c.link })
              : (d.mode & 61440) === 32768
                ? ((c.We = y.yg(c)), b(null, { timestamp: d.Xe, mode: d.mode, contents: c.We }))
                : b(Error('node type not supported'));
        },
        ei: (a, b, c) => {
          try {
            if (A(b.mode)) $a(a, b.mode);
            else if ((b.mode & 61440) === 40960) ab(b.link, a);
            else if ((b.mode & 61440) === 32768) bb(a, b.contents, { Zg: !0 });
            else return c(Error('node type not supported'));
            fb(a, b.mode);
            var d = b.timestamp,
              e = b.timestamp,
              f = Za(a, { kf: !0 });
            gb(null, f.node, { hf: d, Xe: e, gh: !1 });
          } catch (g) {
            return c(g);
          }
          c(null);
        },
        Th: (a, b) => {
          try {
            var c = Ya(a, !0);
            A(c.mode) ? hb(a) : ib(a);
          } catch (d) {
            return b(d);
          }
          b(null);
        },
        Fh: (a, b, c) => {
          a = a.get(b);
          a.onsuccess = (d) => c(null, d.target.result);
          a.onerror = (d) => {
            c(d.target.error);
            d.preventDefault();
          };
        },
        fi: (a, b, c, d) => {
          try {
            var e = a.put(c, b);
          } catch (f) {
            d(f);
            return;
          }
          e.onsuccess = () => d();
          e.onerror = (f) => {
            d(f.target.error);
            f.preventDefault();
          };
        },
        Uh: (a, b, c) => {
          a = a.delete(b);
          a.onsuccess = () => c();
          a.onerror = (d) => {
            c(d.target.error);
            d.preventDefault();
          };
        },
        Qh: (a, b, c) => {
          function d(w) {
            if (w && !m) return ((m = !0), c(w));
          }
          var e = 0,
            f = [],
            g;
          for ([g, l] of a.entries) {
            var h = b.entries.get(g);
            (h && l.timestamp.getTime() == h.timestamp.getTime()) || (f.push(g), e++);
          }
          var l = [];
          for (g of b.entries.keys()) a.entries.has(g) || (l.push(g), e++);
          if (!e) return c(null);
          var m = !1;
          a = (a.type === 'remote' ? a.db : b.db).transaction(['FILE_DATA'], 'readwrite');
          var p = a.objectStore('FILE_DATA');
          a.onerror = a.onabort = (w) => {
            d(w.target.error);
            w.preventDefault();
          };
          a.oncomplete = () => {
            m || c(null);
          };
          for (let w of f.sort())
            b.type === 'local'
              ? B.Fh(p, w, (J, C) => {
                  if (J) return d(J);
                  B.ei(w, C, d);
                })
              : B.Eh(w, (J, C) => {
                  if (J) return d(J);
                  B.fi(p, w, C, d);
                });
          for (var u of l.sort().reverse()) b.type === 'local' ? B.Th(u, d) : B.Uh(p, u, d);
        },
      },
      jb = [],
      kb = globalThis.TextDecoder && new TextDecoder(),
      D = (a, b = 0, c) => {
        var d = b;
        for (c = d + c; a[d] && !(d >= c);) ++d;
        if (d - b > 16 && a.buffer && kb) return kb.decode(a.subarray(b, d));
        for (c = ''; b < d;) {
          var e = a[b++];
          if (e & 128) {
            var f = a[b++] & 63;
            if ((e & 224) == 192) c += String.fromCharCode(((e & 31) << 6) | f);
            else {
              var g = a[b++] & 63;
              e =
                (e & 240) == 224
                  ? ((e & 15) << 12) | (f << 6) | g
                  : ((e & 7) << 18) | (f << 12) | (g << 6) | (a[b++] & 63);
              e < 65536
                ? (c += String.fromCharCode(e))
                : ((e -= 65536), (c += String.fromCharCode(55296 | (e >> 10), 56320 | (e & 1023))));
            }
          } else c += String.fromCharCode(e);
        }
        return c;
      },
      lb = [];
    function mb(a, b) {
      lb[a] = { input: [], output: [], lf: b };
      nb(a, ob);
    }
    var ob = {
        open(a) {
          var b = lb[a.node.Jf];
          if (!b) throw new z(43);
          a.Ue = b;
          a.seekable = !1;
        },
        close(a) {
          a.Ue.lf.Of(a.Ue);
        },
        Of(a) {
          a.Ue.lf.Of(a.Ue);
        },
        read(a, b, c, d) {
          if (!a.Ue || !a.Ue.lf.Ag) throw new z(60);
          for (var e = 0, f = 0; f < d; f++) {
            try {
              var g = a.Ue.lf.Ag(a.Ue);
            } catch (h) {
              throw new z(29);
            }
            if (g === void 0 && !e) throw new z(6);
            if (g === null || g === void 0) break;
            e++;
            b[c + f] = g;
            if (g === 10) break;
          }
          e && (a.node.hf = Date.now());
          return e;
        },
        write(a, b, c, d) {
          if (!a.Ue || !a.Ue.lf.jg) throw new z(60);
          try {
            for (var e = 0; e < d; e++) a.Ue.lf.jg(a.Ue, b[c + e]);
          } catch (f) {
            throw new z(29);
          }
          d && (a.node.Xe = a.node.Ze = Date.now());
          return e;
        },
      },
      pb = {
        Ag() {
          a: {
            if (!jb.length) {
              var a = null;
              globalThis.window?.prompt && ((a = window.prompt('Input: ')), a !== null && (a += '\n'));
              if (!a) {
                a = null;
                break a;
              }
              jb = Sa(a);
            }
            a = jb.shift();
          }
          return a;
        },
        jg(a, b) {
          b === null || b === 10 ? (ka(D(a.output)), (a.output = [])) : b != 0 && a.output.push(b);
        },
        Of(a) {
          a.output?.length > 0 && (ka(D(a.output)), (a.output = []));
        },
        Bh() {
          return {
            wi: 25856,
            yi: 5,
            ui: 191,
            xi: 35387,
            ti: [
              3, 28, 127, 21, 4, 0, 1, 0, 17, 19, 26, 0, 18, 15, 23, 22, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
              0, 0, 0, 0,
            ],
          };
        },
        Ch() {
          return 0;
        },
        Dh() {
          return [24, 80];
        },
      },
      qb = {
        jg(a, b) {
          b === null || b === 10 ? (la(D(a.output)), (a.output = [])) : b != 0 && a.output.push(b);
        },
        Of(a) {
          a.output?.length > 0 && (la(D(a.output)), (a.output = []));
        },
      },
      rb = () => (a) => (crypto.getRandomValues(a), 0),
      sb = (a) => (sb = rb())(a),
      tb = null,
      ub = {},
      vb = [],
      wb = 1,
      zb = [],
      Na = '/',
      Ab = !1,
      Bb = !0,
      Cb = 0,
      z = class {
        name = 'ErrnoError';
        constructor(a) {
          this.Te = a;
        }
      },
      Db = class {
        shared = {};
        node = null;
        get flags() {
          return this.shared.flags;
        }
        set flags(a) {
          this.shared.flags = a;
        }
        get position() {
          return this.shared.position;
        }
        set position(a) {
          this.shared.position = a;
        }
      },
      Eb = class {
        Re = {};
        Se = {};
        cf = null;
        constructor(a, b, c, d) {
          a ||= this;
          this.parent = a;
          this.Ve = a.Ve;
          this.id = wb++;
          this.name = b;
          this.mode = c;
          this.Jf = d;
          this.hf = this.Xe = this.Ze = Date.now();
        }
        get read() {
          return (this.mode & 365) === 365;
        }
        set read(a) {
          a ? (this.mode |= 365) : (this.mode &= -366);
        }
        get write() {
          return (this.mode & 146) === 146;
        }
        set write(a) {
          a ? (this.mode |= 146) : (this.mode &= -147);
        }
        Mh() {}
      };
    function Za(a, b = {}) {
      if (!a) throw new z(44);
      b.Nf ?? (b.Nf = !0);
      a.charAt(0) === '/' || (a = Na + '/' + a);
      var c = 0;
      a: for (; c < 40; c++) {
        a = a.split('/').filter((h) => !!h);
        for (var d = tb, e = '/', f = 0; f < a.length; f++) {
          var g = f === a.length - 1;
          if (g && b.parent) break;
          if (a[f] !== '.')
            if (a[f] === '..')
              if (((e = La(e)), d === d.parent)) {
                a = e + '/' + a.slice(f + 1).join('/');
                c--;
                continue a;
              } else d = d.parent;
            else {
              e = Ka(e + '/' + a[f]);
              try {
                d = Wa(d, a[f]);
              } catch (h) {
                if (h?.Te === 44 && g && b.Kh) return { path: e };
                throw h;
              }
              !d.cf || (g && !b.Nf) || (d = d.cf.root);
              if ((d.mode & 61440) === 40960 && (!g || b.kf)) {
                if (!d.Re.uf) throw new z(52);
                d = d.Re.uf(d);
                d.charAt(0) === '/' || (d = La(e) + '/' + d);
                a = d + '/' + a.slice(f + 1).join('/');
                continue a;
              }
            }
        }
        return { path: e, node: d };
      }
      throw new z(32);
    }
    function Fb(a) {
      for (var b; ;) {
        if (a === a.parent) return ((a = a.Ve.If), b ? (a[a.length - 1] !== '/' ? `${a}/${b}` : a + b) : a);
        b = b ? `${a.name}/${b}` : a.name;
        a = a.parent;
      }
    }
    function Gb(a, b) {
      for (var c = 0, d = 0; d < b.length; d++) c = ((c << 5) - c + b.charCodeAt(d)) | 0;
      return ((a + c) >>> 0) % zb.length;
    }
    function Hb(a) {
      var b = Gb(a.parent.id, a.name);
      a.tf = zb[b];
      zb[b] = a;
    }
    function Ib(a) {
      var b = Gb(a.parent.id, a.name);
      if (zb[b] === a) zb[b] = a.tf;
      else
        for (b = zb[b]; b;) {
          if (b.tf === a) {
            b.tf = a.tf;
            break;
          }
          b = b.tf;
        }
    }
    function Wa(a, b) {
      var c = A(a.mode) ? ((c = Jb(a, 'x')) ? c : a.Re.Hf ? 0 : 2) : 54;
      if (c) throw new z(c);
      for (c = zb[Gb(a.id, b)]; c; c = c.tf) {
        var d = c.name;
        if (c.parent.id === a.id && d === b) return c;
      }
      return a.Re.Hf(a, b);
    }
    function Va(a, b, c, d) {
      a = new Eb(a, b, c, d);
      Hb(a);
      return a;
    }
    function A(a) {
      return (a & 61440) === 16384;
    }
    function Jb(a, b) {
      return Bb
        ? 0
        : (b.includes('r') && !(a.mode & 292)) ||
            (b.includes('w') && !(a.mode & 146)) ||
            (b.includes('x') && !(a.mode & 73))
          ? 2
          : 0;
    }
    function Kb(a, b) {
      if (!A(a.mode)) return 54;
      try {
        return (Wa(a, b), 20);
      } catch (c) {}
      return Jb(a, 'wx');
    }
    function Lb(a, b, c) {
      try {
        var d = Wa(a, b);
      } catch (e) {
        return e.Te;
      }
      if ((a = Jb(a, 'wx'))) return a;
      if (c) {
        if (!A(d.mode)) return 54;
        if (d === d.parent || Fb(d) === Na) return 10;
      } else if (A(d.mode)) return 31;
      return 0;
    }
    function Mb(a, b) {
      if (!a) throw new z(b);
      return a;
    }
    function Nb(a) {
      a = vb[a];
      if (!a) throw new z(8);
      return a;
    }
    function Ob(a, b = -1) {
      a = Object.assign(new Db(), a);
      if (b == -1)
        a: {
          for (b = 0; b <= 4096; b++) if (!vb[b]) break a;
          throw new z(33);
        }
      a.fd = b;
      return (vb[b] = a);
    }
    function Pb(a, b = -1) {
      a = Ob(a, b);
      a.Se?.Bi?.(a);
      return a;
    }
    function gb(a, b, c) {
      var d = a?.Se.ff;
      a = d ? a : b;
      d ??= b.Re.ff;
      Mb(d, 63);
      try {
        d(a, c);
      } catch (e) {
        if (e instanceof RangeError) throw new z(22);
        throw e;
      }
    }
    var Ua = {
      open(a) {
        a.Se = ub[a.node.Jf].Se;
        a.Se.open?.(a);
      },
      df() {
        throw new z(70);
      },
    };
    function nb(a, b) {
      ub[a] = { Se: b };
    }
    function Qb(a) {
      var b = [];
      for (a = [a]; a.length;) {
        var c = a.pop();
        b.push(c);
        a.push(...c.Sf);
      }
      return b;
    }
    function Rb(a, b) {
      function c(h) {
        Cb--;
        return b(h);
      }
      function d(h) {
        if (h) {
          if (!d.ih) return ((d.ih = !0), c(h));
        } else ++f >= e.length && c(null);
      }
      typeof a === 'function' && ((b = a), (a = !1));
      Cb++;
      Cb > 1 && la(`warning: ${Cb} FS.syncfs operations in flight at once, probably just doing extra work`);
      var e = Qb(tb.Ve),
        f = 0,
        g;
      for (g of e) g.type.og ? g.type.og(g, a, d) : d(null);
    }
    function Sb(a, b) {
      var c = b === '/';
      if (c && tb) throw new z(10);
      if (!c && b) {
        var d = Za(b, { Nf: !1 });
        b = d.path;
        d = d.node;
        if (d.cf) throw new z(10);
        if (!A(d.mode)) throw new z(54);
      }
      b = { type: a, Jg: {}, If: b, Sf: [] };
      a = a.Ve(b);
      a.Ve = b;
      b.root = a;
      c ? (tb = a) : d && ((d.cf = b), d.Ve && d.Ve.Sf.push(b));
    }
    function Tb(a, b, c) {
      var d = Za(a, { parent: !0 }).node;
      a = Ma(a);
      if (!a) throw new z(28);
      if (a === '.' || a === '..') throw new z(20);
      var e = Kb(d, a);
      if (e) throw new z(e);
      if (!d.Re.vf) throw new z(63);
      return d.Re.vf(d, a, b, c);
    }
    function Ub(a, b = 511) {
      return Tb(a, (b & 1023) | 16384, 0);
    }
    function $a(a, b = 511) {
      var c = a.split('/'),
        d = '',
        e;
      for (e of c)
        if (e) {
          if (d || a.charAt(0) === '/') d += '/';
          d += e;
          try {
            Ub(d, b);
          } catch (f) {
            if (f.Te != 20) throw f;
          }
        }
    }
    function Vb(a, b, c) {
      typeof c === 'undefined' && ((c = b), (b = 438));
      Tb(a, b | 8192, c);
    }
    function ab(a, b) {
      if (!Oa(a)) throw new z(44);
      var c = Za(b, { parent: !0 }).node;
      if (!c) throw new z(44);
      b = Ma(b);
      var d = Kb(c, b);
      if (d) throw new z(d);
      if (!c.Re.Af) throw new z(63);
      c.Re.Af(c, b, a);
    }
    function hb(a) {
      var b = Za(a, { parent: !0 }).node;
      a = Ma(a);
      var c = Wa(b, a),
        d = Lb(b, a, !0);
      if (d) throw new z(d);
      if (!b.Re.zf) throw new z(63);
      if (c.cf) throw new z(10);
      b.Re.zf(b, a);
      Ib(c);
    }
    function Xa(a) {
      a = Za(a, { kf: !0 }).node;
      return Mb(a.Re.Tf, 54)(a);
    }
    function ib(a) {
      var b = Za(a, { parent: !0 }).node;
      if (!b) throw new z(44);
      a = Ma(a);
      var c = Wa(b, a),
        d = Lb(b, a, !1);
      if (d) throw new z(d);
      if (!b.Re.Bf) throw new z(63);
      if (c.cf) throw new z(10);
      b.Re.Bf(b, a);
      Ib(c);
    }
    function Ya(a, b = !1) {
      a = Za(a, { kf: !b }).node;
      return Mb(a.Re.bf, 63)(a);
    }
    function Wb(a, b, c) {
      gb(a, b, { mode: (c & 4095) | (b.mode & -4096), Ze: Date.now(), gh: !1 });
    }
    function fb(a, b) {
      a = typeof a === 'string' ? Za(a, { kf: !0 }).node : a;
      Wb(null, a, b);
    }
    function Xb(a, b, c) {
      if (A(b.mode)) throw new z(31);
      if ((b.mode & 61440) !== 32768) throw new z(28);
      var d = Jb(b, 'w');
      if (d) throw new z(d);
      gb(a, b, { size: c, timestamp: Date.now() });
    }
    function Yb(a, b, c = 438) {
      if (a === '') throw new z(44);
      if (typeof b === 'string') {
        var d = { r: 0, 'r+': 2, w: 577, 'w+': 578, a: 1089, 'a+': 1090 }[b];
        if (typeof d === 'undefined') throw Error(`Unknown file open mode: ${b}`);
        b = d;
      }
      c = b & 64 ? (c & 4095) | 32768 : 0;
      if (typeof a === 'object') d = a;
      else {
        var e = a.endsWith('/');
        ({ node: d, path: a } = Za(a, { kf: !(b & 131072), Kh: !0 }));
      }
      var f = !1;
      if (b & 64)
        if (d) {
          if (b & 128) throw new z(20);
        } else {
          if (e) throw new z(31);
          d = Tb(a, c | 511, 0);
          f = !0;
        }
      if (!d) throw new z(44);
      (d.mode & 61440) === 8192 && (b &= -513);
      if (b & 65536 && !A(d.mode)) throw new z(54);
      if (
        !f &&
        (d
          ? (d.mode & 61440) === 40960
            ? (a = 32)
            : ((a = ['r', 'w', 'rw'][b & 3]),
              b & 512 && (a += 'w'),
              (a = A(d.mode) && (a !== 'r' || b & 576) ? 31 : Jb(d, a)))
          : (a = 44),
        a)
      )
        throw new z(a);
      b & 512 && !f && ((a = d), (a = typeof a === 'string' ? Za(a, { kf: !0 }).node : a), Xb(null, a, 0));
      b = Ob({
        node: d,
        path: Fb(d),
        flags: b & -131713,
        seekable: !0,
        position: 0,
        Se: d.Se,
        gi: [],
        error: !1,
      });
      b.Se.open && b.Se.open(b);
      f && fb(d, c & 511);
      return b;
    }
    function Zb(a) {
      if (a.fd === null) throw new z(8);
      a.pf && (a.pf = null);
      a.node?.Mh();
      try {
        a.Se.close && a.Se.close(a);
      } catch (b) {
        throw b;
      } finally {
        vb[a.fd] = null;
      }
      a.fd = null;
    }
    function $b(a, b, c) {
      if (a.fd === null) throw new z(8);
      if (!a.seekable || !a.Se.df) throw new z(70);
      if (c != 0 && c != 1 && c != 2) throw new z(28);
      a.position = a.Se.df(a, b, c);
      a.gi = [];
      return a.position;
    }
    function ac(a, b, c, d, e) {
      var f = void 0;
      if (d < 0 || f < 0) throw new z(28);
      if (a.fd === null) throw new z(8);
      if ((a.flags & 2097155) === 0) throw new z(8);
      if (A(a.node.mode)) throw new z(31);
      if (!a.Se.write) throw new z(28);
      a.seekable && a.flags & 1024 && $b(a, 0, 2);
      var g = typeof f !== 'undefined';
      if (!g) f = a.position;
      else if (!a.seekable) throw new z(70);
      b = a.Se.write(a, b, c, d, f, e);
      g || (a.position += b);
      return b;
    }
    function bb(a, b, c = {}) {
      c.flags ?? (c.flags = 577);
      a = Yb(a, c.flags, c.mode);
      typeof b === 'string' && (b = Sa(b));
      b.subarray || (b = new Uint8Array(b));
      ac(a, b, 0, b.byteLength, c.Zg);
      Zb(a);
    }
    function bc() {
      var a, b, c;
      Ab = !0;
      a ??= Module.stdin;
      b ??= Module.stdout;
      c ??= Module.stderr;
      a ? cc('stdin', a) : ab('/dev/tty', '/dev/stdin');
      b ? cc('stdout', null, b) : ab('/dev/tty', '/dev/stdout');
      c ? cc('stderr', null, c) : ab('/dev/tty1', '/dev/stderr');
      Yb('/dev/stdin', 0);
      Yb('/dev/stdout', 1);
      Yb('/dev/stderr', 1);
    }
    function cc(a, b, c) {
      a = Ka('/dev/' + a);
      var d = Ta(!!b, !!c);
      dc ??= 64;
      var e = (dc++ << 8) | 0;
      nb(e, {
        open(f) {
          f.seekable = !1;
        },
        close() {
          c?.buffer?.length && c(10);
        },
        read(f, g, h, l) {
          for (var m = 0, p = 0; p < l; p++) {
            try {
              var u = b();
            } catch (w) {
              throw new z(29);
            }
            if (u === void 0 && !m) throw new z(6);
            if (u === null || u === void 0) break;
            m++;
            g[h + p] = u;
          }
          m && (f.node.hf = Date.now());
          return m;
        },
        write(f, g, h, l) {
          for (var m = 0; m < l; m++)
            try {
              c(g[h + m]);
            } catch (p) {
              throw new z(29);
            }
          l && (f.node.Xe = f.node.Ze = Date.now());
          return m;
        },
      });
      Vb(a, d, e);
    }
    var dc,
      G = {},
      q,
      wa,
      r,
      n;
    function ec(a, b, c = !1) {
      if (b.charAt(0) === '/') return b;
      a = a === -100 ? Na : Nb(a).path;
      if (b.length == 0) {
        if (!c) throw new z(44);
        return a;
      }
      return a + '/' + b;
    }
    function fc(a, b) {
      r[a >> 2] = b.fh;
      r[(a + 4) >> 2] = b.mode;
      r[(a + 8) >> 2] = b.Jh;
      r[(a + 12) >> 2] = b.uid;
      r[(a + 16) >> 2] = b.wh;
      r[(a + 20) >> 2] = b.Jf;
      wa[(a + 24) >> 3] = BigInt(b.size);
      q[(a + 32) >> 2] = 4096;
      q[(a + 36) >> 2] = b.cg;
      var c = b.hf.getTime(),
        d = b.Xe.getTime(),
        e = b.Ze.getTime();
      wa[(a + 40) >> 3] = BigInt(Math.floor(c / 1e3));
      r[(a + 48) >> 2] = (c % 1e3) * 1e3 * 1e3;
      wa[(a + 56) >> 3] = BigInt(Math.floor(d / 1e3));
      r[(a + 64) >> 2] = (d % 1e3) * 1e3 * 1e3;
      wa[(a + 72) >> 3] = BigInt(Math.floor(e / 1e3));
      r[(a + 80) >> 2] = (e % 1e3) * 1e3 * 1e3;
      wa[(a + 88) >> 3] = BigInt(b.zh);
      return 0;
    }
    var hc = void 0,
      sa,
      ic = () => {
        var a = q[+hc >> 2];
        hc += 4;
        return a;
      },
      mc = 0,
      nc = [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335],
      oc = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334],
      pc = (a) => {
        if (a instanceof Ha || a == 'unwind') return oa;
        throw a;
      },
      qc = (a) => {
        oa = a;
        Ia || mc > 0 || (Module.onExit?.(a), (na = !0));
        throw new Ha(a);
      },
      uc = (a) => {
        oa = a;
        if (!(Ia || mc > 0)) {
          rc();
          Ab = !1;
          sc(0);
          for (var b of vb) b && Zb(b);
          B.Oh();
          for (var c of tc.values()) clearTimeout(c);
          pa = !0;
        }
        qc(a);
      },
      vc = () => {
        if (!(pa || Ia || mc > 0))
          try {
            uc(oa);
          } catch (a) {
            pc(a);
          }
      },
      wc = (a, ...b) => {
        if (!pa && !na)
          try {
            a(...b);
          } catch (c) {
            pc(c);
          } finally {
            vc();
          }
      },
      tc = new Map(),
      Fc = (a, b) => {
        xc = a;
        yc = b;
        if (zc)
          if ((Ac || (mc += 1), a == 0))
            (Ac || (Bc = performance.now()),
              (Ac = function () {
                setTimeout(Cc, Math.max(0, Bc + b - performance.now()) | 0);
              }));
          else if (a == 1)
            Ac = function () {
              Dc(Cc);
            };
          else {
            if (!Ec)
              if (globalThis.scheduler) Ec = scheduler.postTask.bind(scheduler);
              else {
                var c = [];
                addEventListener(
                  'message',
                  (d) => {
                    d.data === 'setimmediate' && (d.stopPropagation(), c.shift()());
                  },
                  !0,
                );
                Ec = (d) => {
                  c.push(d);
                  ba ? postMessage('setimmediate') : postMessage('setimmediate', '*');
                };
              }
            Ac = function () {
              Ec(Cc);
            };
          }
      },
      Pc = (a, b, c, d, e) => {
        zc = a;
        Gc = d;
        var f = Hc;
        Cc = () => {
          if (!na)
            if (Ic.length > 0) {
              var g = Ic.shift();
              g.Ei(g.ri);
              if (Jc) {
                var h = Jc,
                  l = h % 1 == 0 ? h - 1 : Math.floor(h);
                Jc = g.zi ? l : (8 * h + (l + 0.5)) / 9;
              }
              Module.setStatus &&
                ((g = Module.statusMessage || 'Please wait...'),
                (h = Jc ?? 0),
                (l = Kc.Ci ?? 0),
                h
                  ? h < l
                    ? Module.setStatus(`${g} (${l - h}/${l})`)
                    : Module.setStatus(g)
                  : Module.setStatus(''));
              Lc(f) && setTimeout(Cc, 0);
            } else if (Lc(f))
              if (((Mc = (Mc + 1) | 0), xc == 1 && yc > 1 && Mc % yc != 0)) Ac();
              else {
                xc == 0 && (Bc = performance.now());
                a: if (((g = zc), !na)) {
                  for (h of Nc) if (h() === !1) break a;
                  wc(g);
                  for (l of Oc) l();
                }
                Lc(f) && Ac();
              }
        };
        e || (b > 0 ? Fc(0, 1e3 / b) : Fc(1, 1), Ac());
        if (c) throw 'unwind';
      },
      zc = null,
      Ac = null,
      Hc = 0,
      Gc = 0,
      xc = 0,
      yc = 0,
      Mc = 0,
      Ic = [],
      Nc = [],
      Oc = [];
    function Qc() {
      Ac && ((Ac = null), Hc++, --mc);
    }
    var Rc = 0;
    function Dc(a) {
      if (globalThis.requestAnimationFrame) requestAnimationFrame(a);
      else {
        var b = Date.now();
        if (Rc) for (; b + 2 >= Rc;) Rc += 1e3 / 60;
        else Rc = b + 1e3 / 60;
        setTimeout(a, Math.max(Rc - b, 0));
      }
    }
    function Lc(a) {
      return a < Hc ? (vc(), !1) : !0;
    }
    var Kc = {},
      Bc,
      Cc,
      Ec,
      Jc,
      H,
      Sc = (a) => {
        var b =
          'ANGLE_instanced_arrays EXT_blend_minmax EXT_disjoint_timer_query EXT_frag_depth EXT_shader_texture_lod EXT_sRGB OES_element_index_uint OES_fbo_render_mipmap OES_standard_derivatives OES_texture_float OES_texture_half_float OES_texture_half_float_linear OES_vertex_array_object WEBGL_color_buffer_float WEBGL_depth_texture WEBGL_draw_buffers EXT_color_buffer_float EXT_conservative_depth EXT_disjoint_timer_query_webgl2 EXT_render_snorm EXT_texture_norm16 NV_shader_noperspective_interpolation OES_sample_variables OES_shader_multisample_interpolation WEBGL_clip_cull_distance WEBGL_draw_instanced_base_vertex_base_instance WEBGL_multi_draw_instanced_base_vertex_base_instance WEBGL_render_shared_exponent WEBGL_stencil_texturing EXT_clip_control EXT_color_buffer_half_float EXT_depth_clamp EXT_float_blend EXT_polygon_offset_clamp EXT_texture_compression_bptc EXT_texture_compression_rgtc EXT_texture_filter_anisotropic EXT_texture_mirror_clamp_to_edge KHR_parallel_shader_compile OES_texture_float_linear WEBGL_blend_func_extended WEBGL_compressed_texture_astc WEBGL_compressed_texture_etc WEBGL_compressed_texture_etc1 WEBGL_compressed_texture_pvrtc WEBGL_compressed_texture_s3tc WEBGL_compressed_texture_s3tc_srgb WEBGL_debug_renderer_info WEBGL_debug_shaders WEBGL_lose_context WEBGL_multi_draw WEBGL_polygon_mode'.split(
            ' ',
          );
        return a.getSupportedExtensions()?.filter((c) => b.includes(c)) ?? [];
      },
      Tc = (a) => {
        var b = a.getExtension('ANGLE_instanced_arrays');
        b &&
          ((a.vertexAttribDivisor = (c, d) => b.vertexAttribDivisorANGLE(c, d)),
          (a.drawArraysInstanced = (c, d, e, f) => b.drawArraysInstancedANGLE(c, d, e, f)),
          (a.drawElementsInstanced = (c, d, e, f, g) => b.drawElementsInstancedANGLE(c, d, e, f, g)));
      },
      Uc = (a) => {
        var b = a.getExtension('OES_vertex_array_object');
        b &&
          ((a.createVertexArray = () => b.createVertexArrayOES()),
          (a.deleteVertexArray = (c) => b.deleteVertexArrayOES(c)),
          (a.bindVertexArray = (c) => b.bindVertexArrayOES(c)),
          (a.isVertexArray = (c) => b.isVertexArrayOES(c)));
      },
      Vc = (a) => {
        var b = a.getExtension('WEBGL_draw_buffers');
        b && (a.drawBuffers = (c, d) => b.drawBuffersWEBGL(c, d));
      },
      Wc = (a) => {
        a.Ai = a.getExtension('WEBGL_draw_instanced_base_vertex_base_instance');
      },
      Xc = (a) => {
        a.Hi = a.getExtension('WEBGL_multi_draw_instanced_base_vertex_base_instance');
      },
      Yc = 1,
      Zc = [],
      $c = [],
      ad = [],
      bd = [],
      cd = [],
      dd = [],
      ed = [],
      fd = [],
      jd = [],
      kd = [],
      ld = {},
      md = 4,
      nd = 0,
      od = 0,
      pd = (a) => {
        for (var b = Yc++, c = a.length; c < b; c++) a[c] = null;
        return b;
      },
      qd = (a, b, c, d) => {
        for (var e = 0; e < a; e++) {
          var f = H[c](),
            g = f && pd(d);
          f ? ((f.name = g), (d[g] = f)) : (I ||= 1282);
          q[(b + e * 4) >> 2] = g;
        }
      },
      rd = (a, b, c) => {
        for (var d = '', e = 0; e < a; ++e) {
          var f = (f = r[(b + e * 4) >> 2]) ? D(n, f, c ? r[(c + e * 4) >> 2] : void 0) : '';
          d += f;
        }
        return d;
      },
      sd = (a) => {
        var b = a.Ye;
        if (a.Cf) {
          var c = b.getParameter(32873);
          b.bindTexture(3553, a.Cf);
          b.texImage2D(3553, 0, 6408, b.drawingBufferWidth, b.drawingBufferHeight, 0, 6408, 5121, null);
          b.bindTexture(3553, c);
        }
        a.Mf &&
          ((c = b.getParameter(36007)),
          b.bindRenderbuffer(36161, a.Mf),
          b.renderbufferStorage(36161, 33189, b.drawingBufferWidth, b.drawingBufferHeight),
          b.bindRenderbuffer(36161, c));
      },
      td = () => {
        var a = K,
          b = a.Ye,
          c = b.getParameter(3089);
        c && b.disable(3089);
        var d = b.getParameter(36006);
        if (b.blitFramebuffer && !a.tg)
          (b.bindFramebuffer(36008, a.fg),
            b.bindFramebuffer(36009, null),
            b.blitFramebuffer(
              0,
              0,
              b.canvas.width,
              b.canvas.height,
              0,
              0,
              b.canvas.width,
              b.canvas.height,
              16384,
              9728,
            ));
        else {
          b.bindFramebuffer(36160, null);
          var e = b.getParameter(35725);
          b.useProgram(a.Wg);
          b.isProgram(e) || (e = null);
          var f = b.getParameter(34964);
          b.bindBuffer(34962, a.Xg);
          var g = b.getParameter(34016);
          b.activeTexture(33984);
          var h = b.getParameter(32873);
          b.bindTexture(3553, a.Cf);
          var l = b.getParameter(3042);
          l && b.disable(3042);
          var m = b.getParameter(2884);
          m && b.disable(2884);
          var p = b.getParameter(2929);
          p && b.disable(2929);
          var u = b.getParameter(2960);
          u && b.disable(2960);
          function v() {
            b.vertexAttribPointer(a.af, 2, 5126, !1, 0, 0);
            b.drawArrays(5, 0, 4);
          }
          if (a.gg) {
            var w = b.getParameter(34229);
            b.bindVertexArray(a.gg);
            v();
            b.bindVertexArray(w);
          } else {
            w = {
              buffer: b.getVertexAttrib(a.af, 34975),
              size: b.getVertexAttrib(a.af, 34339),
              stride: b.getVertexAttrib(a.af, 34340),
              type: b.getVertexAttrib(a.af, 34341),
              Lh: b.getVertexAttrib(a.af, 34922),
              Ki: b.getVertexAttribOffset(a.af, 34373),
            };
            for (var J = b.getParameter(34921), C = [], N = 0; N < J; ++N) {
              var Q = b.getVertexAttrib(N, 34338),
                ja = N == a.af;
              Q && !ja && b.disableVertexAttribArray(N);
              !Q && ja && b.enableVertexAttribArray(N);
              C[N] = Q;
            }
            v();
            for (N = 0; N < J; ++N)
              ((Q = C[N]),
                (ja = N == a.af),
                Q && !ja && b.enableVertexAttribArray(N),
                !Q && ja && b.disableVertexAttribArray(N));
            b.bindBuffer(34962, w.buffer);
            b.vertexAttribPointer(a.af, w.size, w.type, w.Lh, w.stride, w.offset);
          }
          u && b.enable(2960);
          p && b.enable(2929);
          m && b.enable(2884);
          l && b.enable(3042);
          b.bindTexture(3553, h);
          b.activeTexture(g);
          b.bindBuffer(34962, f);
          b.useProgram(e);
        }
        b.bindFramebuffer(36160, d);
        c && b.enable(3089);
      },
      I,
      K,
      ud = [0, globalThis.document ?? 0, globalThis.window ?? 0],
      vd = (a) => {
        a = a > 2 ? (a ? D(n, a) : '') : a;
        return ud[a] || globalThis.document?.querySelector(a);
      },
      wd = ['default', 'low-power', 'high-performance'],
      yd = (a) => {
        var b = Ra(a) + 1,
          c = xd(b);
        c && x(a, n, c, b);
        return c;
      },
      zd = {},
      Bd = () => {
        if (!Ad) {
          var a = {
              USER: 'web_user',
              LOGNAME: 'web_user',
              PATH: '/',
              PWD: '/',
              HOME: '/home/web_user',
              LANG: (globalThis.navigator?.language ?? 'C').replace('-', '_') + '.UTF-8',
              _: ca,
            },
            b;
          for (b in zd) zd[b] === void 0 ? delete a[b] : (a[b] = zd[b]);
          var c = [];
          for (b in a) c.push(`${b}=${a[b]}`);
          Ad = c;
        }
        return Ad;
      },
      Ad,
      t,
      Cd = [],
      Dd = () => {
        var a = Sc(H);
        return (a = a.concat(a.map((b) => 'GL_' + b)));
      },
      Ed = (a, b, c) => {
        if (b) {
          var d = void 0;
          switch (a) {
            case 36346:
              d = 1;
              break;
            case 36344:
              c != 0 && c != 1 && (I ||= 1280);
              return;
            case 34814:
            case 36345:
              d = 0;
              break;
            case 34466:
              var e = H.getParameter(34467);
              d = e ? e.length : 0;
              break;
            case 33309:
              if (K.version < 2) {
                I ||= 1282;
                return;
              }
              d = Dd().length;
              break;
            case 33307:
            case 33308:
              if (K.version < 2) {
                I ||= 1280;
                return;
              }
              d = a == 33307 ? 3 : 0;
          }
          if (d === void 0)
            switch (((e = H.getParameter(a)), typeof e)) {
              case 'number':
                d = e;
                break;
              case 'boolean':
                d = e ? 1 : 0;
                break;
              case 'string':
                I ||= 1280;
                return;
              case 'object':
                if (e === null)
                  switch (a) {
                    case 34964:
                    case 35725:
                    case 34965:
                    case 36006:
                    case 36007:
                    case 32873:
                    case 34229:
                    case 36662:
                    case 36663:
                    case 35053:
                    case 35055:
                    case 36010:
                    case 35097:
                    case 35869:
                    case 32874:
                    case 36389:
                    case 35983:
                    case 35368:
                    case 34068:
                      d = 0;
                      break;
                    default:
                      I ||= 1280;
                      return;
                  }
                else {
                  if (
                    e instanceof Float32Array ||
                    e instanceof Uint32Array ||
                    e instanceof Int32Array ||
                    e instanceof Array
                  ) {
                    for (a = 0; a < e.length; ++a)
                      switch (c) {
                        case 0:
                          q[(b + a * 4) >> 2] = e[a];
                          break;
                        case 2:
                          t[(b + a * 4) >> 2] = e[a];
                          break;
                        case 4:
                          k[b + a] = e[a] ? 1 : 0;
                      }
                    return;
                  }
                  try {
                    d = e.name | 0;
                  } catch (f) {
                    I ||= 1280;
                    la(
                      `GL_INVALID_ENUM in glGet${c}v: Unknown object returned from WebGL getParameter(${a})! (error: ${f})`,
                    );
                    return;
                  }
                }
                break;
              default:
                I ||= 1280;
                la(
                  `GL_INVALID_ENUM in glGet${c}v: Native code calling glGet${c}v(${a}) and it returns ${e} of type ${typeof e}!`,
                );
                return;
            }
          switch (c) {
            case 1:
              c = d;
              r[b >> 2] = c;
              r[(b + 4) >> 2] = (c - r[b >> 2]) / 4294967296;
              break;
            case 0:
              q[b >> 2] = d;
              break;
            case 2:
              t[b >> 2] = d;
              break;
            case 4:
              k[b] = d ? 1 : 0;
          }
        } else I ||= 1281;
      },
      Fd = (a) => a.slice(-1) == ']' && a.lastIndexOf('['),
      ua,
      Gd = (a) => {
        a -= 5120;
        return a == 0
          ? k
          : a == 1
            ? n
            : a == 2
              ? sa
              : a == 4
                ? q
                : a == 6
                  ? t
                  : a == 5 || a == 28922 || a == 28520 || a == 30779 || a == 30782
                    ? r
                    : ua;
      },
      Hd = (a, b, c, d, e) => {
        a = Gd(a);
        return a.subarray(
          e >>> (31 - Math.clz32(a.BYTES_PER_ELEMENT)),
          (e +
            d *
              ((({ 5: 3, 6: 4, 8: 2, 29502: 3, 29504: 4, 26917: 2, 26918: 2, 29846: 3, 29847: 4 }[b - 6402] ||
                1) *
                a.BYTES_PER_ELEMENT *
                (nd || c) +
                md -
                1) &
                -md)) >>>
            (31 - Math.clz32(a.BYTES_PER_ELEMENT)),
        );
      },
      Id = (a) => {
        var b = H.eh;
        if (b) {
          var c = b.Lf[a];
          typeof c === 'number' && (b.Lf[a] = c = H.getUniformLocation(b, b.Mg[a] + (c > 0 ? `[${c}]` : '')));
          c || a == -1 || (I ||= 1282);
          return c;
        }
        I ||= 1282;
      },
      Jd = [],
      Kd = [],
      va;
    function Ld(a, b = 'i8') {
      b.endsWith('*') && (b = '*');
      switch (b) {
        case 'i1':
          return k[a];
        case 'i8':
          return k[a];
        case 'i16':
          return sa[a >> 1];
        case 'i32':
          return q[a >> 2];
        case 'i64':
          return wa[a >> 3];
        case 'float':
          return t[a >> 2];
        case 'double':
          return va[a >> 3];
        case '*':
          return r[a >> 2];
        default:
          Ba(`invalid type for getValue: ${b}`);
      }
    }
    function M(a, b, c = 'i8') {
      c.endsWith('*') && (c = '*');
      switch (c) {
        case 'i1':
          k[a] = b;
          break;
        case 'i8':
          k[a] = b;
          break;
        case 'i16':
          sa[a >> 1] = b;
          break;
        case 'i32':
          q[a >> 2] = b;
          break;
        case 'i64':
          wa[a >> 3] = BigInt(b);
          break;
        case 'float':
          t[a >> 2] = b;
          break;
        case 'double':
          va[a >> 3] = b;
          break;
        case '*':
          r[a >> 2] = b;
          break;
        default:
          Ba(`invalid type for setValue: ${c}`);
      }
    }
    function O(a) {
      return Md.get(a);
    }
    function T() {
      la.apply(null, Array.from(arguments));
    }
    function Nd() {
      ka.apply(null, Array.from(arguments));
    }
    function Od(a, b) {
      M(a, b, '*');
    }
    function Pd(a, b, c) {
      var d = a.BYTES_PER_ELEMENT;
      return a.subarray(b / d, b / d + c);
    }
    function Qd(a, b, c) {
      var d = a.BYTES_PER_ELEMENT;
      return a.slice(b / d, b / d + c);
    }
    function Rd(a, b) {
      var c = [];
      Pd(q, a, b).forEach(function (d) {
        c.push(d ? D(n, d) : '');
      });
      return c;
    }
    function Sd(a) {
      var b = Ra(a) + 1,
        c = xd(b);
      x(a, n, c, b);
      return c;
    }
    function Td(a) {
      var b = a.length,
        c = xd(b * 4);
      for (let d = 0; d < b; d++) q[(c >> 2) + d] = Sd(a[d]);
      return c;
    }
    function Ud(a, b) {
      for (let c = 0; c < b; c++) Vd(q[(a >> 2) + c]);
      Vd(a);
    }
    var U = null,
      Wd = 'en',
      Xd = 2,
      Yd = !1,
      Zd = null,
      $d = null,
      ae = null,
      be = null,
      ce = 0,
      de = !1,
      ee = !1,
      fe = [];
    function ge() {
      fe.forEach(function (a) {
        try {
          var b = Za(a, { Nf: !1 });
          if (!b.node.cf) throw new z(28);
          var c = b.node,
            d = c.cf,
            e = Qb(d);
          for ([, g] of Object.entries(zb))
            for (; g;) {
              var f = g.tf;
              e.includes(g.Ve) && Ib(g);
              var g = f;
            }
          c.cf = null;
          c.Ve.Sf.splice(c.Ve.Sf.indexOf(d), 1);
        } catch (h) {
          Nd('Already unmounted', h);
        }
        de && B.mf[a] && (B.mf[a].close(), delete B.mf[a]);
      });
      fe = [];
      ee = de = !1;
    }
    function he() {
      if (ee) return (T('Already syncing!'), Promise.resolve());
      ee = !0;
      return new Promise(function (a) {
        Rb(!1, function (b) {
          b && T(`Failed to save IDB file system: ${b.message}`);
          ee = !1;
          a(b);
        });
      });
    }
    function ie(a, b) {
      var c = a.lastIndexOf('/'),
        d = '/';
      c > 0 && (d = a.slice(0, c));
      try {
        Ya(d);
      } catch (e) {
        (e.Te !== 44 && T(e), $a(d));
      }
      bb(a, new Uint8Array(b));
    }
    function je() {}
    var ke = [],
      le = null;
    function me(a) {
      le.then(function () {
        var b = [];
        ke.forEach(function (c) {
          b.push(new Promise(c));
        });
        return Promise.all(b);
      })
        .then(function () {
          return he();
        })
        .then(function () {
          setTimeout(function () {
            a();
          }, 0);
        });
    }
    var V = null,
      ne = null,
      oe = null,
      W = null,
      pe = 0;
    function qe(a, b) {
      function c() {
        var v = h.createGain(),
          E = h.createGain(),
          F = h.createGain();
        E.connect(F).connect(v);
        var R = {
          nf: () => E,
          Ff: () => v,
          Ef: function () {
            return C.indexOf(R);
          },
          ai: function (L) {
            L = Math.exp(L * 0.11512925464970228);
            isFinite(L) && (E.gain.value = L);
          },
          Kf: function (L) {
            L == null
              ? R.Ef() != 0
                ? T(`Cannot set bus send to null when the bus not at index 0 (current index: ${R.Ef()})`)
                : R.Ff().connect(h.destination)
              : (R.Ff().disconnect(), R.Ff().connect(L.nf()));
          },
          Zh: function (L) {
            v.gain.value = L ? 0 : 1;
          },
          mg: function (L) {
            F.gain.value = L ? 0 : 1;
          },
          clear: function () {
            R.nf().disconnect();
            R.Ff().disconnect();
          },
        };
        C.push(R);
        return R;
      }
      function d(v) {
        return C[v] ?? null;
      }
      function e(v) {
        var E = h.createChannelSplitter(w),
          F = [],
          R = h.createChannelMerger(w);
        Object.values(u).forEach((L) => {
          var cb = h.createGain();
          E.connect(cb, L).connect(R, 0, L);
          F[L] = cb;
        });
        R.connect(d(v).nf());
        return {
          nf: () => E,
          Ff: () => R,
          $h: function (L) {
            L.length !== 8
              ? T(`Volume length isn't "8", is ${L.length} instead`)
              : ((F[u.Xf].gain.value = L[p.Xf] ?? 0),
                (F[u.Zf].gain.value = L[p.Zf] ?? 0),
                (F[u.$f].gain.value = L[p.$f] ?? 0),
                (F[u.ag].gain.value = L[p.ag] ?? 0),
                (F[u.Wf].gain.value = L[p.Wf] ?? 0),
                (F[u.Yf].gain.value = L[p.Yf] ?? 0));
          },
          clear: function () {
            E.disconnect();
            F.forEach((L) => {
              L.disconnect();
            });
            R.disconnect();
          },
        };
      }
      function f(v) {
        return N.get(v) ?? null;
      }
      function g(v, E) {
        if (v < 1 || E < 1) T('Invalid bus index, driver bug');
        else {
          var F = d(v);
          if (F) {
            var R = C.filter((L, cb) => cb !== v);
            R.splice(E - 1, 0, F);
            C = R;
          }
        }
      }
      var h = a,
        l = h.audioWorklet ? h.audioWorklet.addModule(b) : null,
        m = [],
        p = Object.freeze({ Xf: 0, Zf: 1, Wf: 2, Yf: 3, $f: 4, ag: 5, ii: 6, ji: 7 }),
        u = Object.freeze({ Xf: 0, Zf: 1, $f: 2, ag: 3, Wf: 4, Yf: 5 }),
        w = Object.keys(u).length,
        J = null,
        C = [],
        N = new Map(),
        Q = new Map(),
        ja = null;
      return {
        Yh: function (v) {
          ja = v;
        },
        clear: function () {
          l = null;
          Q.forEach((v) => v.stop());
          Q.clear();
          N.clear();
          C.splice(0, C.length).forEach((v) => v.clear());
          m.splice(0, m.length);
          h = null;
        },
        dh: function (v, E, F = {}) {
          F = {
            loopMode: F.loopMode ?? 'disabled',
            loopBegin: F.loopBegin ?? 0,
            loopEnd: F.loopEnd ?? 0,
            length: E.length,
            ph: function () {
              return E;
            },
          };
          N.set(v, F);
          return F;
        },
        zg: f,
        removeStream: function (v) {
          N.delete(v);
        },
        bh: function (v, E) {
          function F() {
            if (S) {
              m.length > 0
                ? (da = m.pop())
                : (da = new AudioWorkletNode(h, 'godot-position-reporting-processor'));
              var P = jc ? Math.min(jc, gd) : gd;
              da.port.onmessage = (ma) => {
                var [ea, xb] = ma.data;
                ea == hd && ((Qa += xb), Qa > P && ((Qa -= P), ye && (Qa += ze)));
              };
              da.parameters.get('id').setValueAtTime(hd, h.currentTime);
              da.parameters.get('scale').setValueAtTime(db, h.currentTime);
              S.connect(da);
            }
          }
          function R(P) {
            var ma = Array.from(Fa.sf.keys());
            return ma.length != P.length ? !1 : P.find((ea) => !ma.includes(ea)) === void 0;
          }
          function L() {
            S && ((S.onended = null), S.stop(), S.disconnect(), (S = null));
            Fa.sf.forEach(function (P, ma, ea) {
              P && (S && S.disconnect(P.nf()), P.clear());
              ea.set(ma, null);
            });
            da && (da.disconnect(), (da.port.onmessage = null), m.push(da), (da = null));
            eb = kc = !1;
            Qa = 0;
          }
          function cb() {
            L();
            S = h.createBufferSource();
            S.buffer = f(E).ph();
            S.onended = () => {
              if (!eb)
                if ((ta.stop(), ja)) {
                  var P = Sd(v);
                  ja(P);
                  Vd(P);
                } else Q.delete(v);
            };
            ye && ((S.loop = !0), (S.loopStart = ze / lc), (S.loopEnd = (jc ? jc : gd) / lc));
            ta.lg(db);
            ta.ng(Array.from(Fa.sf.keys()), Fa.Pg);
            hd = Math.floor(Math.random() * 16777215);
            l &&
              l.then(F).catch((P) => {
                var ma = Error('Failed to create PositionWorklet.');
                ma.cause = P;
                T(ma);
              });
          }
          function Ae(P) {
            db = P;
            S &&
              !eb &&
              ((S.playbackRate.value = db),
              da && da.parameters.get('scale').setValueAtTime(db, h.currentTime));
          }
          var lc = h.sampleRate,
            Fa = { sf: new Map(), Pg: new Float32Array(0) },
            { length: gd, loopMode: sf, loopBegin: ze, loopEnd: jc } = f(E),
            ye = sf !== 'disabled',
            kc = !1,
            eb = !1,
            Qa = 0,
            db = 1,
            S = null,
            da = null,
            hd = 0,
            ta = {};
          ta.stop = L;
          ta.start = function (P) {
            kc || (cb(), (Qa = P * lc), S.start(0, P), (kc = !0), (eb = !1));
          };
          ta.pause = function (P) {
            eb != P &&
              ((eb = P),
              kc &&
                S &&
                (P
                  ? ((S.playbackRate.value = 0),
                    da && da.parameters.get('scale').setValueAtTime(0, h.currentTime))
                  : Ae(db)));
          };
          ta.ng = function (P, ma) {
            if (!R(P)) {
              for (var ea of Fa.sf.values()) ea && (S && S.disconnect(ea.nf()), ea.clear());
              Fa.sf.clear();
            }
            Fa.Pg = ma;
            for (ea = 0; ea < P.length; ea++) {
              let xb = P[ea],
                yb = Fa.sf.get(xb);
              yb || ((yb = e(xb)), S && S.connect(yb.nf()), Fa.sf.set(xb, yb));
              yb.$h(ma.slice(ea * 8, ea * 8 + 8));
            }
          };
          ta.lg = Ae;
          ta.sh = function () {
            return Qa / lc;
          };
          Q.set(v, ta);
          return ta;
        },
        Gf: function (v) {
          return Q.get(v) ?? null;
        },
        Lg: function (v) {
          var E = Q.get(v) ?? null;
          E && (E.stop(), Q.delete(v));
        },
        Df: d,
        Xh: function (v, E) {
          var F = d(v);
          F &&
            ((v = J),
            E && v != F
              ? ((J = F),
                F.mg(!1),
                C.filter((R) => R !== F).forEach((R) => {
                  R.mg(!0);
                }))
              : E ||
                v != F ||
                ((J = null),
                C.forEach((R) => {
                  R.mg(!1);
                })));
        },
        Wh: function (v) {
          if (v < 1) T('Invalid bus index, driver bug');
          else if (v !== C.length)
            if (v < C.length) {
              var E = C.slice(v);
              for (var F = 0; F < E.length; F++) E[F].clear();
              C = C.slice(0, v);
            } else for (E = C.length; E < v; E++) ((F = c()), E === 0 ? F.Kf(null) : F.Kf(d(0)));
        },
        Gh: g,
        Rg: function (v) {
          if (v < 1) T('Invalid bus index, driver bug');
          else {
            var E = c();
            v !== E.Ef() && g(E.Ef(), v);
            E.Ef() === 0 ? E.Kf(null) : E.Kf(d(0));
          }
        },
        Sh: function (v) {
          if (v < 1) T('Invalid bus index, driver bug');
          else {
            var E = d(v);
            E && (E.clear(), (C = C.filter((F) => F !== E)));
          }
        },
        _: { ki: void 0, ni: void 0, mi: void 0, li: void 0 },
      };
    }
    function re(a, b, c) {
      var d = {};
      a && (d.sampleRate = a);
      var e = new (window.AudioContext || window.webkitAudioContext)(d);
      V = e;
      e.onstatechange = function () {
        var f = 0;
        switch (e.state) {
          case 'suspended':
            f = 0;
            break;
          case 'running':
            f = 1;
            break;
          case 'closed':
            f = 2;
        }
        b(f);
      };
      e.onstatechange();
      pe = setInterval(function () {
        var f = 0;
        e.baseLatency && (f += V.baseLatency);
        e.outputLatency && (f += V.outputLatency);
        c(f);
      }, 1e3);
      ke.push(se);
      a = Module.locateFile('godot.audio.position.worklet.js');
      W = qe(e, a);
      return e.destination.channelCount;
    }
    function te(a) {
      function b(c) {
        try {
          ((ne = V.createMediaStreamSource(c)), a(ne));
        } catch (d) {
          T('Failed creating input.', d);
        }
      }
      if (ne) return 0;
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
        navigator.mediaDevices.getUserMedia({ audio: !0 }).then(b, function (c) {
          T('Error getting user media.', c);
        });
      else {
        navigator.getUserMedia || (navigator.getUserMedia = navigator.webkitGetUserMedia || navigator.Qg);
        if (!navigator.getUserMedia) return (T('getUserMedia not available.'), 1);
        navigator.getUserMedia({ audio: !0 }, b, function (c) {
          Nd(c);
        });
      }
      return 0;
    }
    function se(a) {
      var b = V;
      V = null;
      if (b) {
        W && (W.clear(), (W = null));
        pe && (clearInterval(pe), (pe = 0));
        ne && (ne.disconnect(), (ne = null));
        var c = Promise.resolve();
        oe && (c = oe.close());
        c.then(function () {
          return b.close();
        })
          .then(function () {
            b.onstatechange = null;
            a();
          })
          .catch(function (d) {
            b.onstatechange = null;
            T('Error closing AudioContext', d);
            a();
          });
      } else a();
    }
    var ue = {
        script: null,
        create: function (a, b) {
          ue.script = V.createScriptProcessor(a, 2, b);
          oe = ue;
          return ue.script.bufferSize;
        },
        start: function (a, b, c, d, e) {
          ue.script.onaudioprocess = function (f) {
            var g = Pd(t, a, b),
              h = f.inputBuffer;
            if (ne) {
              var l = h.getChannelData(0).length;
              for (var m = 0; m < 2; m++) {
                var p = h.getChannelData(m);
                for (let u = 0; u < l; u++) g[u * 2 + m] = p[u];
              }
            }
            e();
            g = Pd(t, c, d);
            f = f.outputBuffer;
            h = f.numberOfChannels;
            for (l = 0; l < h; l++)
              for (m = f.getChannelData(l), p = 0; p < m.length; p++) m[p] = g[p * h + l];
          };
          ue.script.connect(V.destination);
        },
        Cg: function () {
          return ue.script;
        },
        close: function () {
          return new Promise(function (a) {
            ue.script.disconnect();
            ue.script.onaudioprocess = function () {};
            ue.script = null;
            a();
          });
        },
      },
      X = {
        promise: null,
        gf: null,
        kg: null,
        create: function (a) {
          var b = Module.locateFile('godot.audio.worklet.js');
          X.promise = V.audioWorklet.addModule(b).then(function () {
            X.gf = new AudioWorkletNode(V, 'godot-processor', { outputChannelCount: [a] });
            return Promise.resolve();
          });
          oe = X;
        },
        start: function (a, b, c) {
          X.promise.then(function () {
            var d = X.gf;
            d.connect(V.destination);
            d.port.postMessage({ cmd: 'start', data: [c, a, b] });
            d.port.onmessage = function (e) {
              T(e.data);
            };
          });
        },
        ci: function (a, b, c, d, e, f) {
          X.kg = new (function () {
            var g = 0,
              h = 0,
              l = 0,
              m = new Float32Array(b);
            this.Ph = function (p) {
              var u = Pd(t, d, e),
                w = h,
                J = p.length,
                C = 0;
              h + J >= e && ((C = e - h), u.set(p.subarray(0, C), h), (J -= C), (h = 0));
              J && u.set(p.subarray(C, J), h);
              f(w, p.length);
              h += J;
            };
            this.ah = function (p) {
              var u = X.gf.port;
              l += p;
              if (l !== 0) {
                p = Pd(t, a, b);
                var w = p.length,
                  J = l;
                c(g, l);
                if (g + l >= w) {
                  let C = w - g;
                  m.set(p.subarray(g, w));
                  l -= C;
                  g = 0;
                }
                l > 0 && m.set(p.subarray(g, g + l), J - l);
                u.postMessage({ cmd: 'chunk', data: m.subarray(0, J) });
                g += l;
                l = 0;
              }
            };
          })();
          X.promise.then(function () {
            var g = X.gf,
              h = Qd(t, a, b);
            g.connect(V.destination);
            g.port.postMessage({ cmd: 'start_nothreads', data: [h, e] });
            g.port.onmessage = function (l) {
              X.gf &&
                (l.data.cmd === 'read'
                  ? X.kg.ah(l.data.data)
                  : l.data.cmd === 'input'
                    ? ((l = l.data.data), l.length > e ? T('Input chunk is too big') : X.kg.Ph(l))
                    : T(l.data));
            };
          });
        },
        Cg: function () {
          return X.gf;
        },
        close: function () {
          return new Promise(function (a) {
            X.promise !== null &&
              X.promise
                .then(function () {
                  X.gf.port.postMessage({ cmd: 'stop', data: null });
                  X.gf.disconnect();
                  X.gf.port.onmessage = null;
                  X.gf = null;
                  X.promise = null;
                  a();
                })
                .catch(function (b) {
                  T(b);
                });
          });
        },
      },
      ve = 0,
      Y = {};
    function we(a) {
      var b = ++ve;
      Y[b] = a;
      return b;
    }
    var xe = -1;
    function Be(a, b, c) {
      var d = Y[a];
      if (!d) return -1;
      d.port.onmessage = function (e) {
        var f = Y[a];
        if (f)
          if (typeof e.data === 'string') e.data === 'stop' ? (f.active = !1) : T('Invalid message', e.data);
          else if (e.data instanceof Uint8Array) {
            if (((e = e.data), e.length != 0)) {
              f = e.length * e.BYTES_PER_ELEMENT;
              var g = xd(f);
              n.set(e, g);
              c(b, g, f);
              Vd(g);
            }
          } else T('Invalid message', e.data);
      };
      return a;
    }
    var Ce = 'default',
      De = !0,
      Ee = {};
    function Fe(a) {
      var b = (Ce = a);
      a in Ee && ((a = Ee[a]), (b = `url("${a.url}") ${a.x} ${a.y}, default`));
      De && (U.style.cursor = b);
    }
    function Ge() {
      U.style.cursor = '';
      Ce = 'default';
      De = !0;
      Object.keys(Ee).forEach(function (a) {
        URL.revokeObjectURL(Ee[a]);
        delete Ee[a];
      });
    }
    var He = [0, 0],
      Ie = !0;
    function Je() {
      var a =
        document.fullscreenElement ||
        document.Qg ||
        document.webkitFullscreenElement ||
        document.msFullscreenElement;
      return a ? a === U : document.fullscreen || document.mozFullScreen || document.oi;
    }
    function Ke() {
      if (!(document.fullscreenEnabled || document.mozFullScreenEnabled || document.webkitFullscreenEnabled))
        return 1;
      var a = U;
      try {
        let b = (
          a.requestFullscreen ||
          a.msRequestFullscreen ||
          a.mozRequestFullScreen ||
          a.Ji ||
          a.webkitRequestFullscreen
        ).call(a);
        b && b.catch(function () {});
      } catch (b) {
        return 1;
      }
      return 0;
    }
    function Le() {
      if (!Je()) return 0;
      try {
        let a = document.exitFullscreen();
        a && a.catch(function () {});
      } catch (a) {
        return 1;
      }
      return 0;
    }
    function Me() {
      var a = fd[K ? K.handle : 0];
      a && sd(a);
    }
    function Ne() {
      var a = Je(),
        b = Xd === 2,
        c = U,
        d = He[0],
        e = He[1];
      if (Xd === 0) return c.width !== d || c.height !== e ? ((He = [c.width, c.height]), Me(), 1) : 0;
      var f = Ie ? window.devicePixelRatio || 1 : 1;
      if (a || b) ((d = Math.floor(window.innerWidth * f)), (e = Math.floor(window.innerHeight * f)));
      a = `${Math.floor(d / f)}px`;
      f = `${Math.floor(e / f)}px`;
      return c.style.width !== a || c.style.height !== f || c.width !== d || c.height !== e
        ? ((c.width = d), (c.height = e), (c.style.width = a), (c.style.height = f), Me(), 1)
        : 0;
    }
    var Oe = [];
    function Pe(a, b, c, d) {
      return (
        Oe.findIndex(function (e) {
          return e.target === a && e.event === b && e.method === c && e.capture === d;
        }) !== -1
      );
    }
    function Z(a, b, c, d) {
      Pe(a, b, c, d) ||
        (Oe.push(
          new (function (e, f, g, h) {
            this.target = e;
            this.event = f;
            this.method = g;
            this.capture = h;
          })(a, b, c, d),
        ),
        a.addEventListener(b, c, d));
    }
    function Qe() {
      Oe.forEach(function (a) {
        a.target.removeEventListener(a.event, a.method, a.capture);
      });
      Oe.length = 0;
    }
    var Re = null,
      Se = !1,
      Te = -1;
    function Ue(a) {
      function b() {
        Re == null ? (clearInterval(Te), (Te = -1)) : Re.focus();
      }
      Te > -1 && (clearInterval(Te), (Te = -1));
      Re != null &&
        ((Se = a)
          ? ((Re.style.display = 'block'), (Te = setInterval(b, 100)))
          : ((Re.style.display = 'none'), U.focus()));
    }
    function Ve(a, b, c, d) {
      function e(h, l) {
        var m = l.shiftKey + 0 + ((l.altKey + 0) << 1) + ((l.ctrlKey + 0) << 2) + ((l.metaKey + 0) << 3);
        x(l.code, k, c, 32);
        x(l.key, k, d, 32);
        b(h, l.repeat, m);
        l.preventDefault();
      }
      function f(h) {
        if (Re != null)
          switch (h.type) {
            case 'compositionstart':
              a(0, null);
              Re.innerHTML = '';
              break;
            case 'compositionupdate':
              h = Sd(h.data);
              a(1, h);
              Vd(h);
              break;
            case 'compositionend':
              ((h = Sd(h.data)), a(2, h), Vd(h), (Re.innerHTML = ''));
          }
      }
      var g = document.createElement('div');
      g.className = 'ime';
      g.style.background = 'none';
      g.style.opacity = 0;
      g.style.position = 'fixed';
      g.style.textAlign = 'left';
      g.style.fontSize = '1px';
      g.style.left = '0px';
      g.style.top = '0px';
      g.style.width = '100%';
      g.style.height = '40px';
      g.style.pointerEvents = 'none';
      g.style.display = 'none';
      g.contentEditable = 'true';
      Z(g, 'compositionstart', f, !1);
      Z(g, 'compositionupdate', f, !1);
      Z(g, 'compositionend', f, !1);
      Z(g, 'keydown', e.bind(null, 1), !1);
      Z(g, 'keyup', e.bind(null, 0), !1);
      g.onblur = function () {
        this.style.display = 'none';
        U.focus();
        Se = !1;
      };
      U.parentElement.appendChild(g);
      Re = g;
    }
    function We() {
      var a = {
        pending: [],
        ug: [],
        files: [],
        size: 0,
        qg: function (b, c) {
          b.isDirectory ? a.Sg(b, c) : b.isFile ? a.Tg(b, c) : T('Unrecognized entry...', b);
        },
        Sg: function (b, c) {
          var d = `${c}/${b.name}`;
          a.pending.push(
            () =>
              new Promise(function (e) {
                b.createReader().readEntries(function (f) {
                  a.ug.push(d);
                  for (let g = 0; g < f.length; g++) a.qg(f[g], d);
                  e();
                });
              }),
          );
        },
        Tg: function (b, c) {
          a.pending.push(
            () =>
              new Promise(function (d, e) {
                b.file(
                  function (f) {
                    a.size += f.size ?? 0;
                    if (a.size > 209715200) e(Error('Drop size limit reached.'));
                    else {
                      var g = new FileReader();
                      g.onload = function () {
                        a.files.push({
                          path: `${c}/${f.name}`,
                          name: f.name,
                          type: f.type,
                          size: f.size,
                          data: g.result,
                        });
                        d();
                      };
                      g.onerror = function (h) {
                        e(h);
                      };
                      g.readAsArrayBuffer(f);
                    }
                  },
                  function (f) {
                    e(f);
                  },
                );
              }),
          );
        },
      };
      return a;
    }
    function Xe(a) {
      return a.pending.length === 0
        ? Promise.resolve()
        : a.pending
            .splice(0)
            .reduce(function (b, c) {
              return b.then(c);
            }, Promise.resolve())
            .then(function () {
              return Xe(a);
            });
    }
    function Ye(a, b) {
      a.preventDefault();
      var c = `/tmp/drop-${parseInt(Math.random() * 1073741824, 10)}`,
        d = We();
      if (a.dataTransfer.items)
        for (let e = 0; e < a.dataTransfer.items.length; e++) {
          let f = a.dataTransfer.items[e],
            g = null;
          'getAsEntry' in f ? (g = f.Fi()) : 'webkitGetAsEntry' in f && (g = f.webkitGetAsEntry());
          g && d.qg(g, c);
        }
      else T('File upload not supported');
      Xe(d)
        .then(function () {
          var e = [c];
          d.ug.forEach((f) => {
            $a(f);
            f.indexOf('/', c.length + 1) === -1 && e.push(f);
          });
          d.files.forEach((f) => {
            var g = f.path;
            ie(g, f.data);
            g.indexOf('/', c.length + 1) === -1 && e.push(g);
          });
          b(e);
        })
        .catch(function (e) {
          T(e);
        });
    }
    function Ze(a) {
      return function (b) {
        Ye(b, a);
      };
    }
    var $e = [];
    function af() {
      try {
        let a = navigator.getGamepads();
        return a ? a : [];
      } catch (a) {
        return [];
      }
    }
    function bf(a) {
      function b(d) {
        if (d.mapping) var e = d.mapping;
        else {
          var f = navigator.userAgent;
          e = 'Unknown';
          f.indexOf('Android') >= 0
            ? (e = 'Android')
            : f.indexOf('Linux') >= 0
              ? (e = 'Linux')
              : f.indexOf('iPhone') >= 0
                ? (e = 'iOS')
                : f.indexOf('Macintosh') >= 0
                  ? (e = 'MacOSX')
                  : f.indexOf('Windows') >= 0 && (e = 'Windows');
          var g = d.id,
            h = /vendor: ([0-9a-f]{4}) product: ([0-9a-f]{4})/i,
            l = /^([0-9a-f]+)-([0-9a-f]+)-/i,
            m = (f = '');
          h.test(g)
            ? ((g = h.exec(g)), (f = g[1].padStart(4, '0')), (m = g[2].padStart(4, '0')))
            : l.test(g) && ((g = l.exec(g)), (f = g[1].padStart(4, '0')), (m = g[2].padStart(4, '0')));
          e = f && m ? e + f + m : `${e}Unknown`;
        }
        f = e;
        e = Sd(d.id);
        f = Sd(f);
        a(d.index, 1, e, f);
        Vd(e);
        Vd(f);
      }
      $e = [];
      var c = af();
      for (let d = 0; d < c.length; d++) c[d] && b(c[d]);
      Z(
        window,
        'gamepadconnected',
        function (d) {
          d.gamepad && b(d.gamepad);
        },
        !1,
      );
      Z(
        window,
        'gamepaddisconnected',
        function (d) {
          d.gamepad && a(d.gamepad.index, 0);
        },
        !1,
      );
    }
    var cf = null,
      df = null;
    function ef(a) {
      return a.shiftKey + 0 + ((a.altKey + 0) << 1) + ((a.ctrlKey + 0) << 2) + ((a.metaKey + 0) << 3);
    }
    function ff(a, b) {
      var c = U;
      return [(c.width / b.width) * (a.clientX - b.x), (c.height / b.height) * (a.clientY - b.y)];
    }
    function gf(a, b) {
      if (cf == null)
        throw new TypeError(
          'GodotInput.onKeyEvent(): GodotInput.inputKeyCallback is null, cannot process key event.',
        );
      if (df == null)
        throw new TypeError(
          'GodotInput.onKeyEvent(): GodotInput.setInputKeyData is null, cannot process key event.',
        );
      var c = ef(b);
      df(b.code, b.key);
      cf(a ? 1 : 0, b.repeat, c);
      b.preventDefault();
    }
    var hf = null,
      jf = null;
    function kf(a) {
      function b(c) {
        var d = document.createElement(c);
        d.style.display = 'none';
        d.style.position = 'absolute';
        d.style.zIndex = '-1';
        d.style.background = 'transparent';
        d.style.padding = '0px';
        d.style.margin = '0px';
        d.style.overflow = 'hidden';
        d.style.width = '0px';
        d.style.height = '0px';
        d.style.border = '0px';
        d.style.outline = 'none';
        d.Kg = !0;
        d.disabled = !0;
        Z(
          d,
          'input',
          function () {
            var e = Sd(d.value);
            a(e, d.selectionEnd);
            Vd(e);
          },
          !1,
        );
        c === 'input' &&
          (Z(
            d,
            'keydown',
            (e) => {
              e.key === 'Enter' && gf(!0, e);
            },
            !1,
          ),
          Z(
            d,
            'keyup',
            (e) => {
              e.key === 'Enter' && gf(!1, e);
            },
            !1,
          ));
        Z(
          d,
          'blur',
          function () {
            d.style.display = 'none';
            d.Kg = !0;
            d.disabled = !0;
          },
          !1,
        );
        U.insertAdjacentElement('beforebegin', d);
        return d;
      }
      hf = b('input');
      jf = b('textarea');
      lf();
    }
    function mf() {
      hf &&
        jf &&
        [hf, jf].forEach(function (a) {
          a.blur();
          a.style.display = 'none';
          a.value = '';
        });
    }
    function lf() {
      function a(c) {
        c.style.left = `${b.left}px`;
        c.style.top = `${b.top}px`;
        c.style.width = `${b.width}px`;
        c.style.height = `${b.height}px`;
      }
      if (hf && jf) {
        var b = U.getBoundingClientRect();
        a(hf);
        a(jf);
      }
    }
    var nf = '';
    function of(a, b) {
      if ((a = Y[a])) (b.value && a.dg.push(b.value), (a.Uf = !1), (a.done = b.done));
    }
    function pf(a, b) {
      if ((a = Y[a])) {
        var c = !1;
        b.headers.forEach(function (d, e) {
          d = d.toLowerCase().trim();
          e.toLowerCase().trim() === 'transfer-encoding' && d === 'chunked' && (c = !0);
        });
        a.status = b.status;
        a.response = b;
        a.xf = b.body?.getReader();
        a.$g = c;
      }
    }
    function qf(a, b) {
      T(b);
      if ((a = Y[a])) a.error = b;
    }
    function rf(a, b, c, d) {
      var e = { request: null, response: null, xf: null, error: null, done: !1, Uf: !1, status: 0, dg: [] },
        f = we(e);
      e.request = fetch(b, { method: a, headers: c, body: d });
      e.request.then(pf.bind(null, f)).catch(qf.bind(null, f));
      return f;
    }
    function tf(a) {
      var b = Y[a];
      b &&
        (delete Y[a],
        b.request &&
          b.request
            .then(function (c) {
              c.abort();
            })
            .catch(function () {}));
    }
    var uf = !1;
    function vf(a, b) {
      b &&
        b.active &&
        (b.waiting && ((uf = !0), a()),
        Z(b, 'updatefound', function () {
          var c = b.installing;
          Z(c, 'statechange', function () {
            c.state === 'installed' && ((uf = !0), a());
          });
        }));
    }
    var wf = [],
      xf = {},
      yf = null,
      zf = null;
    function Af(a) {
      var b = we(this);
      yf.set(a, b);
      var c = 1;
      this.Rh = function () {
        c++;
      };
      this.Og = function () {
        c--;
        c === 0 && (delete Y[b], yf.delete(a));
      };
      this.uh = function () {
        return a;
      };
      this.Bg = function () {
        return b;
      };
    }
    function Bf(a) {
      var b = yf.get(a);
      if (b === void 0) return new Af(a).Bg();
      Y[b].Rh();
      return b;
    }
    function Cf(a) {
      a = Y[a];
      if (a !== void 0) return a.uh();
    }
    function Df(a, b) {
      switch (a) {
        case 0:
          return null;
        case 1:
          return !!Ld(b, 'i64');
        case 2:
          return (
            (a = Ld(b, 'i64')),
            a >= Number.MIN_SAFE_INTEGER && a <= Number.MAX_SAFE_INTEGER ? Number(a) : a
          );
        case 3:
          return Number(Ld(b, 'double'));
        case 4:
          return (a = Ld(b, '*')) ? D(n, a) : '';
        case 24:
          return Cf(Ld(b, 'i64'));
      }
    }
    function Ef(a, b) {
      if (a === void 0 || a === null) return 0;
      var c = typeof a;
      if (c === 'boolean') return (M(b, a, 'i64'), 1);
      if (c === 'number') {
        if (Number.isInteger(a)) return (M(b, a, 'i64'), 2);
        M(b, a, 'double');
        return 3;
      }
      if (c === 'bigint') return (M(b, a, 'i64'), 2);
      if (c === 'string') return ((a = Sd(a)), M(b, a, '*'), 4);
      a = Bf(a);
      M(b, a, 'i64');
      return 24;
    }
    function Ff(a) {
      return a instanceof ArrayBuffer || ArrayBuffer.isView(a);
    }
    var Hf = (a) => {
        var b = Ra(a) + 1,
          c = Gf(b);
        x(a, n, c, b);
        return c;
      },
      Kf = (a, b, c, d) => {
        var e = {
          string: (m) => {
            var p = 0;
            m !== null && m !== void 0 && m !== 0 && (p = Hf(m));
            return p;
          },
          array: (m) => {
            var p = Gf(m.length);
            k.set(m, p);
            return p;
          },
        };
        a = Module['_' + a];
        var f = [],
          g = 0;
        if (d)
          for (var h = 0; h < d.length; h++) {
            var l = e[c[h]];
            l ? ((g ||= If()), (f[h] = l(d[h]))) : (f[h] = d[h]);
          }
        c = a(...f);
        return (c = (function (m) {
          g && Jf(g);
          return b === 'string' ? (m ? D(n, m) : '') : b === 'boolean' ? !!m : m;
        })(c));
      };
    zb.length = 4096;
    Sb(y, '/');
    Ub('/tmp');
    Ub('/home');
    Ub('/home/web_user');
    (function () {
      Ub('/dev');
      nb(259, { read: () => 0, write: (d, e, f, g) => g, df: () => 0 });
      Vb('/dev/null', 259);
      mb(1280, pb);
      mb(1536, qb);
      Vb('/dev/tty', 1280);
      Vb('/dev/tty1', 1536);
      var a = new Uint8Array(1024),
        b = 0,
        c = () => {
          b || (sb(a), (b = a.byteLength));
          return a[--b];
        };
      cc('random', c);
      cc('urandom', c);
      Ub('/dev/shm');
      Ub('/dev/shm/tmp');
    })();
    (function () {
      Ub('/proc');
      var a = Ub('/proc/self');
      Ub('/proc/self/fd');
      Sb(
        {
          Ve() {
            var b = Va(a, 'fd', 16895, 73);
            b.Se = { df: y.Se.df };
            b.Re = {
              Hf(c, d) {
                c = +d;
                var e = Nb(c);
                c = { parent: null, Ve: { If: 'fake' }, Re: { uf: () => e.path }, id: c + 1 };
                return (c.parent = c);
              },
              Tf() {
                return Array.from(vb.entries())
                  .filter(([, c]) => c)
                  .map(([c]) => c.toString());
              },
            };
            return b;
          },
        },
        '/proc/self/fd',
      );
    })();
    Module.requestAnimationFrame = Dc;
    Module.pauseMainLoop = Qc;
    Module.resumeMainLoop = function () {
      Hc++;
      var a = xc,
        b = yc,
        c = zc,
        d = Gc;
      zc = null;
      Pc(c, 0, !1, d, !0);
      Fc(a, b);
      Ac();
    };
    for (let a = 0; a < 32; ++a) Cd.push(Array(a));
    var Lf = new Int32Array(288);
    for (let a = 0; a <= 288; ++a) Jd[a] = Lf.subarray(0, a);
    var Mf = new Float32Array(288);
    for (let a = 0; a <= 288; ++a) Kd[a] = Mf.subarray(0, a);
    Module.initConfig = function (a) {
      Xd = a.canvasResizePolicy;
      U = a.canvas;
      Wd = a.locale || Wd;
      Yd = a.virtualKeyboard;
      Zd = a.debugPort;
      ce = a.pid;
      $d = a.onExecute;
      ae = a.onTerminatePID;
      be = a.onExit;
      a.focusCanvas && U.focus();
    };
    Module.request_quit = function () {
      je();
    };
    Module.force_quit = function (a) {
      Ia = !1;
      mc = 0;
      uc(a ?? 1);
    };
    Module.onExit = function (a) {
      var b = be;
      ge();
      U = null;
      Wd = 'en';
      Xd = 2;
      Yd = !1;
      be = $d = Zd = null;
      b && b(a);
    };
    le = Promise.resolve();
    Module.initFS = function (a) {
      de = !1;
      if (!Array.isArray(a)) return Promise.reject(Error('Persistent paths must be an array'));
      if (!a.length) return Promise.resolve();
      fe = a.slice();
      fe.forEach(function (b) {
        try {
          Ya(b);
        } catch (c) {
          (c.Te !== 44 && T(c), $a(b));
        }
        Sb(B, b);
      });
      return new Promise(function (b) {
        Rb(!0, function (c) {
          c ? ((fe = []), (de = !1), Nd(`IndexedDB not available: ${c.message}`)) : (de = !0);
          b(c);
        });
      });
    };
    Module.copyToFS = ie;
    ke.push(function (a) {
      Ge();
      a();
    });
    ke.push(function (a) {
      hf && (hf.remove(), (hf = null));
      jf && (jf.remove(), (jf = null));
      a();
    });
    ke.push(function (a) {
      Qe();
      a();
    });
    ke.push(function (a) {
      Re != null && (Te > -1 && (clearInterval(Te), (Te = -1)), Re.remove(), (Re = null));
      a();
    });
    yf = new Map();
    Module.noExitRuntime && (Ia = Module.noExitRuntime);
    Module.print && (ka = Module.print);
    Module.printErr && (la = Module.printErr);
    Module.thisProgram && (ca = Module.thisProgram);
    var Nf = Module.preInit;
    if (Nf) for (typeof Nf === 'function' && (Module.preInit = Nf = [Nf]); Nf.length > 0;) Nf.shift()();
    Module.callMain = Of;
    Module.cwrap = (a, b, c, d) => {
      var e = !c || c.every((f) => f === 'number' || f === 'boolean');
      return b !== 'string' && e && !d ? Module['_' + a] : (...f) => Kf(a, b, c, f);
    };
    var Vd,
      Pf,
      sc,
      xd,
      rc,
      Qf,
      Jf,
      Gf,
      If,
      ra,
      Md,
      Rf = {
        Lc: (a, b) => Md.get(a)(b),
        gd: function (a) {
          try {
            a = a ? D(n, a) : '';
            var b = Za(a, { kf: !0 });
            if (b.node === null) throw new z(44);
            if (!A(b.node.mode)) throw new z(54);
            var c = Jb(b.node, 'x');
            if (c) throw new z(c);
            Na = b.path;
            return 0;
          } catch (d) {
            if (typeof G === 'undefined' || d.name !== 'ErrnoError') throw d;
            return -d.Te;
          }
        },
        Ua: function (a, b) {
          try {
            return ((a = a ? D(n, a) : ''), fb(a, b), 0);
          } catch (c) {
            if (typeof G === 'undefined' || c.name !== 'ErrnoError') throw c;
            return -c.Te;
          }
        },
        hd: function (a, b, c) {
          try {
            b = b ? D(n, b) : '';
            b = ec(a, b);
            if (c & -8) return -28;
            var d = Za(b, { kf: !0 }).node;
            if (!d) return -44;
            a = '';
            c & 4 && (a += 'r');
            c & 2 && (a += 'w');
            c & 1 && (a += 'x');
            return a && Jb(d, a) ? -2 : 0;
          } catch (e) {
            if (typeof G === 'undefined' || e.name !== 'ErrnoError') throw e;
            return -e.Te;
          }
        },
        ed: function (a, b) {
          try {
            var c = Nb(a);
            Wb(c, c.node, b);
            return 0;
          } catch (d) {
            if (typeof G === 'undefined' || d.name !== 'ErrnoError') throw d;
            return -d.Te;
          }
        },
        za: function (a, b, c) {
          hc = c;
          try {
            var d = Nb(a);
            switch (b) {
              case 0:
                var e = ic();
                if (e < 0) break;
                for (; vb[e];) e++;
                return Pb(d, e).fd;
              case 1:
              case 2:
                return 0;
              case 3:
                return d.flags;
              case 4:
                return ((e = ic()), (d.flags = (d.flags & -289793) | (e & 289792)), 0);
              case 12:
                return ((e = ic()), (sa[(e + 0) >> 1] = 2), 0);
              case 13:
              case 14:
                return 0;
            }
            return -28;
          } catch (f) {
            if (typeof G === 'undefined' || f.name !== 'ErrnoError') throw f;
            return -f.Te;
          }
        },
        cd: function (a, b) {
          try {
            var c = Nb(a),
              d = c.node,
              e = c.Se.bf;
            a = e ? c : d;
            e ??= d.Re.bf;
            Mb(e, 63);
            var f = e(a);
            return fc(b, f);
          } catch (g) {
            if (typeof G === 'undefined' || g.name !== 'ErrnoError') throw g;
            return -g.Te;
          }
        },
        _c: function (a, b) {
          b = b < -9007199254740992 || b > 9007199254740992 ? NaN : Number(b);
          try {
            if (isNaN(b)) return -22;
            var c = Nb(a);
            if (b < 0 || (c.flags & 2097155) === 0) throw new z(28);
            Xb(c, c.node, b);
            return 0;
          } catch (d) {
            if (typeof G === 'undefined' || d.name !== 'ErrnoError') throw d;
            return -d.Te;
          }
        },
        Zc: function (a, b) {
          try {
            if (!b) return -28;
            var c = Na,
              d = Ra(c) + 1;
            if (b < d) return -68;
            x(c, n, a, b);
            return d;
          } catch (e) {
            if (typeof G === 'undefined' || e.name !== 'ErrnoError') throw e;
            return -e.Te;
          }
        },
        Kc: function (a, b, c) {
          try {
            var d = Nb(a);
            d.pf || (d.pf = Xa(d.path));
            a = 0;
            var e = $b(d, 0, 1),
              f = Math.floor(e / 280),
              g = Math.min(d.pf.length, f + Math.floor(c / 280));
            for (c = f; c < g; c++) {
              var h = d.pf[c];
              if (h === '.') {
                var l = d.node.id;
                var m = 4;
              } else if (h === '..') ((l = Za(d.path, { parent: !0 }).node.id), (m = 4));
              else {
                try {
                  var p = Wa(d.node, h);
                } catch (u) {
                  if (u?.Te === 28) continue;
                  throw u;
                }
                l = p.id;
                m = (p.mode & 61440) === 8192 ? 2 : A(p.mode) ? 4 : (p.mode & 61440) === 40960 ? 10 : 8;
              }
              wa[(b + a) >> 3] = BigInt(l);
              wa[(b + a + 8) >> 3] = BigInt((c + 1) * 280);
              sa[(b + a + 16) >> 1] = 280;
              k[b + a + 18] = m;
              x(h, n, b + a + 19, 256);
              a += 280;
            }
            $b(d, c * 280, 0);
            return a;
          } catch (u) {
            if (typeof G === 'undefined' || u.name !== 'ErrnoError') throw u;
            return -u.Te;
          }
        },
        Xa: function (a, b, c) {
          hc = c;
          try {
            var d = Nb(a);
            switch (b) {
              case 21509:
                return d.Ue ? 0 : -59;
              case 21505:
                if (!d.Ue) return -59;
                if (d.Ue.lf.Bh) {
                  a = [
                    3, 28, 127, 21, 4, 0, 1, 0, 17, 19, 26, 0, 18, 15, 23, 22, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                    0, 0, 0, 0, 0, 0,
                  ];
                  var e = ic();
                  q[e >> 2] = 25856;
                  q[(e + 4) >> 2] = 5;
                  q[(e + 8) >> 2] = 191;
                  q[(e + 12) >> 2] = 35387;
                  for (var f = 0; f < 32; f++) k[e + f + 17] = a[f] || 0;
                }
                return 0;
              case 21510:
              case 21511:
              case 21512:
                return d.Ue ? 0 : -59;
              case 21506:
              case 21507:
              case 21508:
                if (!d.Ue) return -59;
                if (d.Ue.lf.Ch) for (e = ic(), a = [], f = 0; f < 32; f++) a.push(k[e + f + 17]);
                return 0;
              case 21519:
                if (!d.Ue) return -59;
                e = ic();
                return (q[e >> 2] = 0);
              case 21520:
                return d.Ue ? -28 : -59;
              case 21537:
              case 21531:
                e = ic();
                if (!d.Se.Ah) throw new z(59);
                return d.Se.Ah(d, b, e);
              case 21523:
                if (!d.Ue) return -59;
                d.Ue.lf.Dh && ((f = [24, 80]), (e = ic()), (sa[e >> 1] = f[0]), (sa[(e + 2) >> 1] = f[1]));
                return 0;
              case 21524:
                return d.Ue ? 0 : -59;
              case 21515:
                return d.Ue ? 0 : -59;
              default:
                return -28;
            }
          } catch (g) {
            if (typeof G === 'undefined' || g.name !== 'ErrnoError') throw g;
            return -g.Te;
          }
        },
        ad: function (a, b) {
          try {
            return ((a = a ? D(n, a) : ''), fc(b, Ya(a, !0)));
          } catch (c) {
            if (typeof G === 'undefined' || c.name !== 'ErrnoError') throw c;
            return -c.Te;
          }
        },
        Tc: function (a, b, c) {
          try {
            return ((b = b ? D(n, b) : ''), (b = ec(a, b)), Ub(b, c & -19), 0);
          } catch (d) {
            if (typeof G === 'undefined' || d.name !== 'ErrnoError') throw d;
            return -d.Te;
          }
        },
        Sc: function (a, b, c, d) {
          try {
            b = b ? D(n, b) : '';
            b = ec(a, b);
            c &= -19;
            switch (c & 61440) {
              case 32768:
              case 8192:
              case 24576:
              case 4096:
              case 49152:
                break;
              default:
                return -28;
            }
            Tb(b, c, d);
            return 0;
          } catch (e) {
            if (typeof G === 'undefined' || e.name !== 'ErrnoError') throw e;
            return -e.Te;
          }
        },
        $c: function (a, b, c, d) {
          try {
            b = b ? D(n, b) : '';
            var e = d & 256;
            b = ec(a, b, d & 4096);
            return fc(c, e ? Ya(b, !0) : Ya(b));
          } catch (f) {
            if (typeof G === 'undefined' || f.name !== 'ErrnoError') throw f;
            return -f.Te;
          }
        },
        Sa: function (a, b, c, d) {
          hc = d;
          try {
            b = b ? D(n, b) : '';
            b = ec(a, b);
            var e = d ? ic() : 0;
            c & 64 && (e &= -19);
            return Yb(b, c, e).fd;
          } catch (f) {
            if (typeof G === 'undefined' || f.name !== 'ErrnoError') throw f;
            return -f.Te;
          }
        },
        Jc: function (a, b, c, d) {
          try {
            b = b ? D(n, b) : '';
            b = ec(a, b);
            if (d <= 0) return -28;
            var e = Za(b).node;
            if (!e) throw new z(44);
            if (!e.Re.uf) throw new z(28);
            var f = e.Re.uf(e);
            var g = Math.min(d, Ra(f)),
              h = k[c + g];
            x(f, n, c, d + 1);
            k[c + g] = h;
            return g;
          } catch (l) {
            if (typeof G === 'undefined' || l.name !== 'ErrnoError') throw l;
            return -l.Te;
          }
        },
        Gc: function (a, b, c, d) {
          try {
            b = b ? D(n, b) : '';
            d = d ? D(n, d) : '';
            b = ec(a, b);
            d = ec(c, d);
            a = b;
            var e = La(a),
              f = La(d),
              g = Ma(a),
              h = Ma(d);
            var l = Za(a, { parent: !0 });
            var m = l.node;
            l = Za(d, { parent: !0 });
            var p = l.node;
            if (!m || !p) throw new z(44);
            if (m.Ve !== p.Ve) throw new z(75);
            var u = Wa(m, g),
              w = Pa(a, f);
            if (w.charAt(0) !== '.') throw new z(28);
            w = Pa(d, e);
            if (w.charAt(0) !== '.') throw new z(55);
            try {
              var J = Wa(p, h);
            } catch (Q) {}
            if (u !== J) {
              var C = A(u.mode),
                N = Lb(m, g, C);
              if (N) throw new z(N);
              if ((N = J ? Lb(p, h, C) : Kb(p, h))) throw new z(N);
              if (!m.Re.yf) throw new z(63);
              if (u.cf || (J && J.cf)) throw new z(10);
              if (p !== m && (N = Jb(m, 'w'))) throw new z(N);
              Ib(u);
              try {
                (m.Re.yf(u, p, h), J && Ib(J), (u.parent = p));
              } catch (Q) {
                throw Q;
              } finally {
                Hb(u);
              }
            }
            return 0;
          } catch (Q) {
            if (typeof G === 'undefined' || Q.name !== 'ErrnoError') throw Q;
            return -Q.Te;
          }
        },
        Hc: function (a) {
          try {
            return ((a = a ? D(n, a) : ''), hb(a), 0);
          } catch (b) {
            if (typeof G === 'undefined' || b.name !== 'ErrnoError') throw b;
            return -b.Te;
          }
        },
        bd: function (a, b) {
          try {
            return ((a = a ? D(n, a) : ''), fc(b, Ya(a)));
          } catch (c) {
            if (typeof G === 'undefined' || c.name !== 'ErrnoError') throw c;
            return -c.Te;
          }
        },
        Fc: function (a, b, c) {
          try {
            var d = a ? D(n, a) : '',
              e = Za(d, { kf: !0 }).node;
            a = {
              rg: 4096,
              Di: 4096,
              cg: 1e6,
              Vg: 5e5,
              Ug: 5e5,
              files: wb,
              nh: wb - 1,
              oh: 42,
              flags: 2,
              Ih: 255,
            };
            e.Re.di && Object.assign(a, e.Re.di(e.Ve.Jg.root));
            r[(c + 4) >> 2] = a.rg;
            r[(c + 60) >> 2] = a.rg;
            wa[(c + 8) >> 3] = BigInt(a.cg);
            wa[(c + 16) >> 3] = BigInt(a.Vg);
            wa[(c + 24) >> 3] = BigInt(a.Ug);
            wa[(c + 32) >> 3] = BigInt(a.files);
            wa[(c + 40) >> 3] = BigInt(a.nh);
            r[(c + 48) >> 2] = a.oh;
            r[(c + 64) >> 2] = a.flags;
            r[(c + 56) >> 2] = a.Ih;
            return 0;
          } catch (f) {
            if (typeof G === 'undefined' || f.name !== 'ErrnoError') throw f;
            return -f.Te;
          }
        },
        Ec: function (a, b, c) {
          try {
            return ((a = a ? D(n, a) : ''), (c = c ? D(n, c) : ''), (c = ec(b, c)), ab(a, c), 0);
          } catch (d) {
            if (typeof G === 'undefined' || d.name !== 'ErrnoError') throw d;
            return -d.Te;
          }
        },
        Ic: function (a, b, c) {
          try {
            b = b ? D(n, b) : '';
            b = ec(a, b);
            if (c)
              if (c === 512) hb(b);
              else return -28;
            else ib(b);
            return 0;
          } catch (d) {
            if (typeof G === 'undefined' || d.name !== 'ErrnoError') throw d;
            return -d.Te;
          }
        },
        id: () => Ba(''),
        Oc: () => {
          Ia = !1;
          mc = 0;
        },
        Pc: function (a, b) {
          a = a < -9007199254740992 || a > 9007199254740992 ? NaN : Number(a);
          a = new Date(a * 1e3);
          if (isNaN(a.getTime())) return 1;
          q[b >> 2] = a.getUTCSeconds();
          q[(b + 4) >> 2] = a.getUTCMinutes();
          q[(b + 8) >> 2] = a.getUTCHours();
          q[(b + 12) >> 2] = a.getUTCDate();
          q[(b + 16) >> 2] = a.getUTCMonth();
          q[(b + 20) >> 2] = a.getUTCFullYear() - 1900;
          q[(b + 24) >> 2] = a.getUTCDay();
          q[(b + 28) >> 2] = ((a.getTime() - Date.UTC(a.getUTCFullYear(), 0, 1, 0, 0, 0, 0)) / 864e5) | 0;
          return 0;
        },
        Qc: function (a, b) {
          a = a < -9007199254740992 || a > 9007199254740992 ? NaN : Number(a);
          a = new Date(a * 1e3);
          if (isNaN(a.getTime())) return 1;
          q[b >> 2] = a.getSeconds();
          q[(b + 4) >> 2] = a.getMinutes();
          q[(b + 8) >> 2] = a.getHours();
          q[(b + 12) >> 2] = a.getDate();
          q[(b + 16) >> 2] = a.getMonth();
          q[(b + 20) >> 2] = a.getFullYear() - 1900;
          q[(b + 24) >> 2] = a.getDay();
          var c = a.getFullYear();
          q[(b + 28) >> 2] =
            ((c % 4 !== 0 || (c % 100 === 0 && c % 400 !== 0) ? oc : nc)[a.getMonth()] + a.getDate() - 1) | 0;
          q[(b + 36) >> 2] = -(a.getTimezoneOffset() * 60);
          c = new Date(a.getFullYear(), 6, 1).getTimezoneOffset();
          var d = new Date(a.getFullYear(), 0, 1).getTimezoneOffset();
          q[(b + 32) >> 2] = (c != d && a.getTimezoneOffset() == Math.min(d, c)) | 0;
          return 0;
        },
        Cc: (a, b) => {
          tc.has(a) && (clearTimeout(tc.get(a)), tc.delete(a));
          if (!b) return 0;
          b = setTimeout(() => {
            tc.delete(a);
            wc(Qf, a, performance.now());
          }, b);
          tc.set(a, b);
          return 0;
        },
        Rc: (a, b, c, d) => {
          var e = new Date().getFullYear(),
            f = new Date(e, 0, 1).getTimezoneOffset();
          e = new Date(e, 6, 1).getTimezoneOffset();
          r[a >> 2] = Math.max(f, e) * 60;
          q[b >> 2] = Number(f != e);
          b = (g) => {
            var h = Math.abs(g);
            return `UTC${g >= 0 ? '-' : '+'}${String(Math.floor(h / 60)).padStart(2, '0')}${String(h % 60).padStart(2, '0')}`;
          };
          a = b(f);
          b = b(e);
          e < f ? (x(a, n, c, 17), x(b, n, d, 17)) : (x(a, n, d, 17), x(b, n, c, 17));
        },
        fd: function (a, b, c) {
          if (!(a >= 0 && a <= 3)) return 28;
          wa[c >> 3] = BigInt(Math.round((a === 0 ? Date.now() : performance.now()) * 1e6));
          return 0;
        },
        ge: () => {
          Qc();
          zc = null;
        },
        Ta: () => Date.now(),
        ie: (a) => {
          Ia = !1;
          mc = 0;
          uc(a);
        },
        ya: () => performance.now(),
        Dc: (a) => {
          var b = n.length;
          a >>>= 0;
          if (a > 2147483648) return !1;
          for (var c = 1; c <= 4; c *= 2) {
            var d = b * (1 + 0.2 / c);
            d = Math.min(d, a + 100663296);
            a: {
              d =
                ((Math.min(2147483648, Math.ceil(Math.max(a, d) / 65536) * 65536) -
                  ra.buffer.byteLength +
                  65535) /
                  65536) |
                0;
              try {
                ra.grow(d);
                qa();
                var e = 1;
                break a;
              } catch (f) {}
              e = void 0;
            }
            if (e) return !0;
          }
          return !1;
        },
        zc: (a, b, c) => {
          a = vd(a);
          if (!a) return -4;
          a.width = b;
          a.height = c;
          a.bg && sd(a.bg);
          return 0;
        },
        Ia: (a, b, c) => {
          a = Md.get(a);
          Pc(a, b, c);
        },
        Ma: () => (K && K.Ye ? (K.fg ? (td(), 0) : K.attributes.xg ? 0 : -3) : -3),
        Xb: (a, b) => {
          var c = b >> 2;
          c = {
            alpha: !!k[b + 0],
            depth: !!k[b + 1],
            stencil: !!k[b + 2],
            antialias: !!k[b + 3],
            premultipliedAlpha: !!k[b + 4],
            preserveDrawingBuffer: !!k[b + 5],
            powerPreference: wd[q[c + 2]],
            failIfMajorPerformanceCaveat: !!k[b + 12],
            desynchronized: !!k[b + 33],
            Eg: q[c + 4],
            Ii: q[c + 5],
            wg: k[b + 24],
            xg: k[b + 25],
            Li: q[c + 7],
            Vf: k[b + 32],
          };
          a = vd(a);
          if (!a) return 0;
          c.xg && !c.Vf && (c.Vf = !0);
          c.Vf && (c.preserveDrawingBuffer = !0);
          var d = c.Eg > 1 ? a.getContext('webgl2', c) : a.getContext('webgl', c);
          if (d) {
            a = pd(fd);
            b = { handle: a, attributes: c, version: c.Eg, Ye: d };
            d.canvas && (d.canvas.bg = b);
            fd[a] = b;
            if (typeof c.wg === 'undefined' || c.wg)
              if (((d = b) || (d = K), !d.yh)) {
                d.yh = !0;
                var e = d.Ye;
                e.Hh = e.getExtension('WEBGL_multi_draw');
                e.mh = e.getExtension('EXT_polygon_offset_clamp');
                e.kh = e.getExtension('EXT_clip_control');
                e.hi = e.getExtension('WEBGL_polygon_mode');
                Tc(e);
                Uc(e);
                Vc(e);
                Wc(e);
                Xc(e);
                d.version >= 2 && (e.vg = e.getExtension('EXT_disjoint_timer_query_webgl2'));
                if (d.version < 2 || !e.vg) e.vg = e.getExtension('EXT_disjoint_timer_query');
                for (var f of Sc(e)) f.includes('lose_context') || f.includes('debug') || e.getExtension(f);
              }
            c.Vf &&
              ((f = b.Ye),
              (c = f.createFramebuffer()),
              f.bindFramebuffer(36160, c),
              (b.fg = c),
              (b.tg = !1),
              f.getContextAttributes().antialias && (b.tg = !0),
              (b.Cf = f.createTexture()),
              (b.Mf = f.createRenderbuffer()),
              sd(b),
              f.bindTexture(3553, b.Cf),
              f.texParameteri(3553, 10241, 9728),
              f.texParameteri(3553, 10240, 9728),
              f.texParameteri(3553, 10242, 33071),
              f.texParameteri(3553, 10243, 33071),
              f.texImage2D(3553, 0, 6408, f.canvas.width, f.canvas.height, 0, 6408, 5121, null),
              f.framebufferTexture2D(36160, 36064, 3553, b.Cf, 0),
              f.bindTexture(3553, null),
              f.bindRenderbuffer(36161, b.Mf),
              f.renderbufferStorage(36161, 33189, f.canvas.width, f.canvas.height),
              f.framebufferRenderbuffer(36160, 36096, 36161, b.Mf),
              f.bindRenderbuffer(36161, null),
              (c = f.createBuffer()),
              f.bindBuffer(34962, c),
              f.bufferData(34962, new Float32Array([-1, -1, -1, 1, 1, -1, 1, 1]), 35044),
              f.bindBuffer(34962, null),
              (b.Xg = c),
              (c = f.createShader(35633)),
              f.shaderSource(
                c,
                'attribute vec2 pos;varying lowp vec2 tex;void main() { tex = pos * 0.5 + vec2(0.5,0.5); gl_Position = vec4(pos, 0.0, 1.0); }',
              ),
              f.compileShader(c),
              (d = f.createShader(35632)),
              f.shaderSource(
                d,
                'varying lowp vec2 tex;uniform sampler2D sampler;void main() { gl_FragColor = texture2D(sampler, tex); }',
              ),
              f.compileShader(d),
              (e = f.createProgram()),
              f.attachShader(e, c),
              f.attachShader(e, d),
              f.linkProgram(e),
              (b.Wg = e),
              (b.af = f.getAttribLocation(e, 'pos')),
              f.useProgram(e),
              f.uniform1i(f.getUniformLocation(e, 'sampler'), 0),
              f.useProgram(null),
              f.createVertexArray &&
                ((b.gg = f.createVertexArray()),
                f.bindVertexArray(b.gg),
                f.enableVertexAttribArray(b.af),
                f.bindVertexArray(null)));
          } else a = 0;
          return a;
        },
        Fb: (a) => {
          K == a && (K = 0);
          K === fd[a] && (K = null);
          typeof JSEvents === 'object' && JSEvents.Ni(fd[a].Ye.canvas);
          fd[a]?.Ye.canvas && (fd[a].Ye.canvas.bg = void 0);
          fd[a] = null;
        },
        Vb: (a, b) => {
          a = fd[a];
          b = b ? D(n, b) : '';
          b.startsWith('GL_') && (b = b.slice(3));
          b == 'ANGLE_instanced_arrays' && Tc(H);
          b == 'OES_vertex_array_object' && Uc(H);
          b == 'WEBGL_draw_buffers' && Vc(H);
          b == 'WEBGL_draw_instanced_base_vertex_base_instance' && Wc(H);
          b == 'WEBGL_multi_draw_instanced_base_vertex_base_instance' && Xc(H);
          b == 'WEBGL_multi_draw' && (H.Hh = H.getExtension('WEBGL_multi_draw'));
          b == 'EXT_polygon_offset_clamp' && (H.mh = H.getExtension('EXT_polygon_offset_clamp'));
          b == 'EXT_clip_control' && (H.kh = H.getExtension('EXT_clip_control'));
          b == 'WEBGL_polygon_mode' && (H.hi = H.getExtension('WEBGL_polygon_mode'));
          return !!a.Ye.getExtension(b);
        },
        ud: () => yd(H.getSupportedExtensions().join(' ')),
        Wb: (a) => {
          K = fd[a];
          Module.ctx = H = K?.Ye;
          return !a || H ? 0 : -5;
        },
        Wc: (a, b) => {
          var c = 0,
            d = 0,
            e;
          for (e of Bd()) {
            var f = b + c;
            r[(a + d) >> 2] = f;
            c += x(e, n, f, Infinity) + 1;
            d += 4;
          }
          return 0;
        },
        Xc: (a, b) => {
          var c = Bd();
          r[a >> 2] = c.length;
          a = 0;
          for (var d of c) a += Ra(d) + 1;
          r[b >> 2] = a;
          return 0;
        },
        oa: function (a) {
          try {
            var b = Nb(a);
            Zb(b);
            return 0;
          } catch (c) {
            if (typeof G === 'undefined' || c.name !== 'ErrnoError') throw c;
            return c.Te;
          }
        },
        Ra: function (a, b) {
          try {
            var c = Nb(a);
            k[b] = c.Ue ? 2 : A(c.mode) ? 3 : (c.mode & 61440) === 40960 ? 7 : 4;
            sa[(b + 2) >> 1] = 0;
            wa[(b + 8) >> 3] = BigInt(0);
            wa[(b + 16) >> 3] = BigInt(0);
            return 0;
          } catch (d) {
            if (typeof G === 'undefined' || d.name !== 'ErrnoError') throw d;
            return d.Te;
          }
        },
        Wa: function (a, b, c, d) {
          try {
            a: {
              var e = Nb(a);
              a = b;
              for (var f, g = (b = 0); g < c; g++) {
                var h = r[a >> 2],
                  l = r[(a + 4) >> 2];
                a += 8;
                try {
                  var m = e,
                    p = h,
                    u = l,
                    w = f,
                    J = k;
                  if (u < 0 || w < 0) throw new z(28);
                  if (m.fd === null) throw new z(8);
                  if ((m.flags & 2097155) === 1) throw new z(8);
                  if (A(m.node.mode)) throw new z(31);
                  if (!m.Se.read) throw new z(28);
                  var C = typeof w !== 'undefined';
                  if (!C) w = m.position;
                  else if (!m.seekable) throw new z(70);
                  var N = m.Se.read(m, J, p, u, w);
                  C || (m.position += N);
                  var Q = N;
                } catch (v) {
                  if (b > 0 && v instanceof z && (v.Te == 6 || v.Te == 6)) break;
                  throw v;
                }
                if (Q < 0) {
                  var ja = -1;
                  break a;
                }
                b += Q;
                if (Q < l) break;
                typeof f !== 'undefined' && (f += Q);
              }
              ja = b;
            }
            r[d >> 2] = ja;
            return 0;
          } catch (v) {
            if (typeof G === 'undefined' || v.name !== 'ErrnoError') throw v;
            return v.Te;
          }
        },
        Uc: function (a, b, c, d) {
          b = b < -9007199254740992 || b > 9007199254740992 ? NaN : Number(b);
          try {
            if (isNaN(b)) return 22;
            var e = Nb(a);
            $b(e, b, c);
            wa[d >> 3] = BigInt(e.position);
            e.pf && !b && c === 0 && (e.pf = null);
            return 0;
          } catch (f) {
            if (typeof G === 'undefined' || f.name !== 'ErrnoError') throw f;
            return f.Te;
          }
        },
        Va: function (a, b, c, d) {
          try {
            var e = Nb(a);
            a = b;
            if (c == 1) var f = ac(e, k, r[a >> 2], r[(a + 4) >> 2]);
            else {
              for (var g = (b = 0), h = a; g < c; g++, h += 8) b += r[(h + 4) >> 2];
              var l = new Uint8Array(b);
              for (g = h = 0; g < c; g++, a += 8) {
                var m = r[a >> 2],
                  p = r[(a + 4) >> 2];
                l.set(n.subarray(m, m + p), h);
                h += p;
              }
              f = ac(e, l, 0, b);
            }
            r[d >> 2] = f;
            return 0;
          } catch (u) {
            if (typeof G === 'undefined' || u.name !== 'ErrnoError') throw u;
            return u.Te;
          }
        },
        e: (a) => H.activeTexture(a),
        cb: (a, b) => {
          H.attachShader($c[a], dd[b]);
        },
        fa: (a) => H.beginTransformFeedback(a),
        b: (a, b) => {
          a == 35051 ? (H.eg = b) : a == 35052 && (H.jf = b);
          H.bindBuffer(a, Zc[b]);
        },
        C: (a, b, c) => {
          H.bindBufferBase(a, b, Zc[c]);
        },
        Ca: (a, b, c, d, e) => {
          H.bindBufferRange(a, b, Zc[c], d, e);
        },
        d: (a, b) => {
          H.bindFramebuffer(a, b ? ad[b] : K.fg);
        },
        sa: (a, b) => {
          H.bindRenderbuffer(a, bd[b]);
        },
        c: (a, b) => {
          H.bindTexture(a, cd[b]);
        },
        g: (a) => {
          H.bindVertexArray(ed[a]);
        },
        Pd: (a, b, c, d) => H.blendColor(a, b, c, d),
        E: (a) => H.blendEquation(a),
        la: (a, b) => H.blendFunc(a, b),
        y: (a, b, c, d) => H.blendFuncSeparate(a, b, c, d),
        ha: (a, b, c, d, e, f, g, h, l, m) => H.blitFramebuffer(a, b, c, d, e, f, g, h, l, m),
        i: (a, b, c, d) => {
          K.version >= 2
            ? c && b
              ? H.bufferData(a, n, d, c, b)
              : H.bufferData(a, b, d)
            : H.bufferData(a, c ? n.subarray(c, c + b) : b, d);
        },
        Q: (a, b, c, d) => {
          var e = n;
          K.version >= 2 ? c && H.bufferSubData(a, b, e, d, c) : H.bufferSubData(a, b, e.subarray(d, d + c));
        },
        S: (a) => H.checkFramebufferStatus(a),
        G: (a) => H.clear(a),
        kb: (a, b, c) => {
          H.clearBufferfv(a, b, t, c >> 2);
        },
        P: (a, b, c, d) => H.clearColor(a, b, c, d),
        _: (a) => H.clearDepth(a),
        hb: (a) => H.clearStencil(a),
        T: (a, b, c, d) => {
          H.colorMask(!!a, !!b, !!c, !!d);
        },
        eb: (a) => {
          H.compileShader(dd[a]);
        },
        md: (a, b, c, d, e, f, g, h) => {
          K.version >= 2
            ? H.jf || !g
              ? H.compressedTexImage2D(a, b, c, d, e, f, g, h)
              : H.compressedTexImage2D(a, b, c, d, e, f, n, h, g)
            : H.compressedTexImage2D(a, b, c, d, e, f, n.subarray(h, h + g));
        },
        od: (a, b, c, d, e, f, g, h, l) => {
          H.jf
            ? H.compressedTexImage3D(a, b, c, d, e, f, g, h, l)
            : H.compressedTexImage3D(a, b, c, d, e, f, g, n, l, h);
        },
        nd: (a, b, c, d, e, f, g, h, l, m, p) => {
          H.jf
            ? H.compressedTexSubImage3D(a, b, c, d, e, f, g, h, l, m, p)
            : H.compressedTexSubImage3D(a, b, c, d, e, f, g, h, l, n, p, m);
        },
        qd: (a, b, c, d, e) => H.copyBufferSubData(a, b, c, d, e),
        zd: () => {
          var a = pd($c),
            b = H.createProgram();
          b.name = a;
          b.Rf = b.Pf = b.Qf = 0;
          b.pg = 1;
          $c[a] = b;
          return a;
        },
        gb: (a) => {
          var b = pd(dd);
          dd[b] = H.createShader(a);
          return b;
        },
        ka: (a) => H.cullFace(a),
        m: (a, b) => {
          for (var c = 0; c < a; c++) {
            var d = q[(b + c * 4) >> 2],
              e = Zc[d];
            e &&
              (H.deleteBuffer(e),
              (e.name = 0),
              (Zc[d] = null),
              d == H.eg && (H.eg = 0),
              d == H.jf && (H.jf = 0));
          }
        },
        s: (a, b) => {
          for (var c = 0; c < a; ++c) {
            var d = q[(b + c * 4) >> 2],
              e = ad[d];
            e && (H.deleteFramebuffer(e), (e.name = 0), (ad[d] = null));
          }
        },
        ga: (a) => {
          if (a) {
            var b = $c[a];
            b ? (H.deleteProgram(b), (b.name = 0), ($c[a] = null)) : (I ||= 1281);
          }
        },
        kd: (a, b) => {
          for (var c = 0; c < a; c++) {
            var d = q[(b + c * 4) >> 2],
              e = jd[d];
            e && (H.deleteQuery(e), (jd[d] = null));
          }
        },
        ma: (a, b) => {
          for (var c = 0; c < a; c++) {
            var d = q[(b + c * 4) >> 2],
              e = bd[d];
            e && (H.deleteRenderbuffer(e), (e.name = 0), (bd[d] = null));
          }
        },
        W: (a) => {
          if (a) {
            var b = dd[a];
            b ? (H.deleteShader(b), (dd[a] = null)) : (I ||= 1281);
          }
        },
        nb: (a) => {
          if (a) {
            var b = kd[a];
            b ? (H.deleteSync(b), (b.name = 0), (kd[a] = null)) : (I ||= 1281);
          }
        },
        j: (a, b) => {
          for (var c = 0; c < a; c++) {
            var d = q[(b + c * 4) >> 2],
              e = cd[d];
            e && (H.deleteTexture(e), (e.name = 0), (cd[d] = null));
          }
        },
        O: (a, b) => {
          for (var c = 0; c < a; c++) {
            var d = q[(b + c * 4) >> 2];
            H.deleteVertexArray(ed[d]);
            ed[d] = null;
          }
        },
        H: (a) => H.depthFunc(a),
        x: (a) => {
          H.depthMask(!!a);
        },
        f: (a) => H.disable(a),
        o: (a) => {
          H.disableVertexAttribArray(a);
        },
        F: (a, b, c) => {
          H.drawArrays(a, b, c);
        },
        U: (a, b, c, d) => {
          H.drawArraysInstanced(a, b, c, d);
        },
        ca: (a, b) => {
          for (var c = Cd[a], d = 0; d < a; d++) c[d] = q[(b + d * 4) >> 2];
          H.drawBuffers(c);
        },
        L: (a, b, c, d) => {
          H.drawElements(a, b, c, d);
        },
        M: (a, b, c, d, e) => {
          H.drawElementsInstanced(a, b, c, d, e);
        },
        r: (a) => H.enable(a),
        p: (a) => {
          H.enableVertexAttribArray(a);
        },
        ea: () => H.endTransformFeedback(),
        mb: (a, b) => ((a = H.fenceSync(a, b)) ? ((b = pd(kd)), (a.name = b), (kd[b] = a), b) : 0),
        Jd: () => H.finish(),
        Ga: (a, b, c, d) => {
          H.framebufferRenderbuffer(a, b, c, bd[d]);
        },
        t: (a, b, c, d, e) => {
          H.framebufferTexture2D(a, b, c, cd[d], e);
        },
        J: (a, b, c, d, e) => {
          H.framebufferTextureLayer(a, b, cd[c], d, e);
        },
        Ea: (a) => H.frontFace(a),
        l: (a, b) => {
          qd(a, b, 'createBuffer', Zc);
        },
        B: (a, b) => {
          qd(a, b, 'createFramebuffer', ad);
        },
        ld: (a, b) => {
          qd(a, b, 'createQuery', jd);
        },
        Ha: (a, b) => {
          qd(a, b, 'createRenderbuffer', bd);
        },
        u: (a, b) => {
          qd(a, b, 'createTexture', cd);
        },
        N: (a, b) => {
          qd(a, b, 'createVertexArray', ed);
        },
        Ya: (a) => H.generateMipmap(a),
        sd: (a, b) => Ed(a, b, 2),
        td: (a, b) => {
          Ed(a, b, 1);
        },
        aa: (a, b) => Ed(a, b, 0),
        vd: (a, b, c, d) => {
          a = H.getProgramInfoLog($c[a]);
          a === null && (a = '(unknown error)');
          b = b > 0 && d ? x(a, n, d, b) : 0;
          c && (q[c >> 2] = b);
        },
        bb: (a, b, c) => {
          if (c)
            if (a >= Yc) I ||= 1281;
            else if (((a = $c[a]), b == 35716))
              ((a = H.getProgramInfoLog(a)),
                a === null && (a = '(unknown error)'),
                (q[c >> 2] = a.length + 1));
            else if (b == 35719) {
              if (!a.Rf) {
                var d = H.getProgramParameter(a, 35718);
                for (b = 0; b < d; ++b) a.Rf = Math.max(a.Rf, H.getActiveUniform(a, b).name.length + 1);
              }
              q[c >> 2] = a.Rf;
            } else if (b == 35722) {
              if (!a.Pf)
                for (d = H.getProgramParameter(a, 35721), b = 0; b < d; ++b)
                  a.Pf = Math.max(a.Pf, H.getActiveAttrib(a, b).name.length + 1);
              q[c >> 2] = a.Pf;
            } else if (b == 35381) {
              if (!a.Qf)
                for (d = H.getProgramParameter(a, 35382), b = 0; b < d; ++b)
                  a.Qf = Math.max(a.Qf, H.getActiveUniformBlockName(a, b).length + 1);
              q[c >> 2] = a.Qf;
            } else q[c >> 2] = H.getProgramParameter(a, b);
          else I ||= 1281;
        },
        db: (a, b, c, d) => {
          a = H.getShaderInfoLog(dd[a]);
          a === null && (a = '(unknown error)');
          b = b > 0 && d ? x(a, n, d, b) : 0;
          c && (q[c >> 2] = b);
        },
        qa: (a, b, c) => {
          c
            ? b == 35716
              ? ((a = H.getShaderInfoLog(dd[a])),
                a === null && (a = '(unknown error)'),
                (q[c >> 2] = a ? a.length + 1 : 0))
              : b == 35720
                ? ((a = H.getShaderSource(dd[a])), (q[c >> 2] = a ? a.length + 1 : 0))
                : (q[c >> 2] = H.getShaderParameter(dd[a], b))
            : (I ||= 1281);
        },
        Z: (a) => {
          var b = ld[a];
          if (!b) {
            switch (a) {
              case 7939:
                b = yd(Dd().join(' '));
                break;
              case 7936:
              case 7937:
              case 37445:
              case 37446:
                (b = H.getParameter(a)) || (I ||= 1280);
                b = b ? yd(b) : 0;
                break;
              case 7938:
                b = H.getParameter(7938);
                var c = `OpenGL ES 2.0 (${b})`;
                K.version >= 2 && (c = `OpenGL ES 3.0 (${b})`);
                b = yd(c);
                break;
              case 35724:
                b = H.getParameter(35724);
                c = b.match(/^WebGL GLSL ES ([0-9]\.[0-9][0-9]?)(?:$| .*)/);
                c !== null && (c[1].length == 3 && (c[1] += '0'), (b = `OpenGL ES GLSL ES ${c[1]} (${b})`));
                b = yd(b);
                break;
              default:
                I ||= 1280;
            }
            ld[a] = b;
          }
          return b;
        },
        Sd: (a, b, c, d, e) => {
          c < 0
            ? (I ||= 1281)
            : e
              ? ((a = H.getSyncParameter(kd[a], b)), a !== null && ((q[e >> 2] = a), d && (q[d >> 2] = 1)))
              : (I ||= 1281);
        },
        Dd: (a, b) => H.getUniformBlockIndex($c[a], b ? D(n, b) : ''),
        Da: (a, b) => {
          b = b ? D(n, b) : '';
          if ((a = $c[a])) {
            var c = a,
              d = c.Lf,
              e = c.Ng,
              f;
            if (!d) {
              c.Lf = d = {};
              c.Mg = {};
              var g = H.getProgramParameter(c, 35718);
              for (f = 0; f < g; ++f) {
                var h = H.getActiveUniform(c, f);
                var l = h.name;
                h = h.size;
                var m = Fd(l);
                m = m > 0 ? l.slice(0, m) : l;
                var p = c.pg;
                c.pg += h;
                e[m] = [h, p];
                for (l = 0; l < h; ++l) ((d[p] = l), (c.Mg[p++] = m));
              }
            }
            c = a.Lf;
            d = 0;
            e = b;
            f = Fd(b);
            f > 0 && ((d = parseInt(b.slice(f + 1)) >>> 0), (e = b.slice(0, f)));
            if ((e = a.Ng[e]) && d < e[0] && ((d += e[1]), (c[d] = c[d] || H.getUniformLocation(a, b))))
              return d;
          } else I ||= 1281;
          return -1;
        },
        wd: (a) => {
          a = $c[a];
          H.linkProgram(a);
          a.Lf = 0;
          a.Ng = {};
        },
        Aa: (a, b) => {
          a == 3317 ? (md = b) : a == 3314 ? (nd = b) : a == 3330 && (od = b);
          H.pixelStorei(a, b);
        },
        Gd: (a) => H.readBuffer(a),
        Ba: (a, b, c, d, e, f, g) => {
          if (K.version >= 2)
            if (H.eg) H.readPixels(a, b, c, d, e, f, g);
            else {
              var h = Gd(f);
              H.readPixels(a, b, c, d, e, f, h, g >>> (31 - Math.clz32(h.BYTES_PER_ELEMENT)));
            }
          else (g = Hd(f, e, Math.max(c, od), d, g)) ? H.readPixels(a, b, c, d, e, f, g) : (I ||= 1280);
        },
        Md: (a, b, c, d) => H.renderbufferStorage(a, b, c, d),
        _a: (a, b, c, d, e) => H.renderbufferStorageMultisample(a, b, c, d, e),
        ua: (a, b, c, d) => H.scissor(a, b, c, d),
        fb: (a, b, c, d) => {
          b = rd(b, c, d);
          H.shaderSource(dd[a], b);
        },
        jb: (a, b, c) => H.stencilFunc(a, b, c),
        ba: (a) => H.stencilMask(a),
        Ed: (a, b, c) => H.stencilOp(a, b, c),
        w: (a, b, c, d, e, f, g, h, l) => {
          if (K.version >= 2) {
            if (H.jf) {
              H.texImage2D(a, b, c, d, e, f, g, h, l);
              return;
            }
            if (l) {
              var m = Gd(h);
              H.texImage2D(a, b, c, d, e, f, g, h, m, l >>> (31 - Math.clz32(m.BYTES_PER_ELEMENT)));
              return;
            }
          }
          H.texImage2D(a, b, c, d, e, f, g, h, l ? Hd(h, g, d, e, l) : null);
        },
        Y: (a, b, c, d, e, f, g, h, l, m) => {
          if (H.jf) H.texImage3D(a, b, c, d, e, f, g, h, l, m);
          else if (m) {
            var p = Gd(l);
            H.texImage3D(a, b, c, d, e, f, g, h, l, p, m >>> (31 - Math.clz32(p.BYTES_PER_ELEMENT)));
          } else H.texImage3D(a, b, c, d, e, f, g, h, l, null);
        },
        ra: (a, b, c) => H.texParameterf(a, b, c),
        a: (a, b, c) => H.texParameteri(a, b, c),
        Fa: (a, b, c, d, e) => H.texStorage2D(a, b, c, d, e),
        ab: (a, b, c, d, e, f, g, h, l) => {
          if (K.version >= 2) {
            if (H.jf) {
              H.texSubImage2D(a, b, c, d, e, f, g, h, l);
              return;
            }
            if (l) {
              var m = Gd(h);
              H.texSubImage2D(a, b, c, d, e, f, g, h, m, l >>> (31 - Math.clz32(m.BYTES_PER_ELEMENT)));
              return;
            }
          }
          H.texSubImage2D(a, b, c, d, e, f, g, h, l ? Hd(h, g, e, f, l) : null);
        },
        Za: (a, b, c, d, e, f, g, h, l, m, p) => {
          if (H.jf) H.texSubImage3D(a, b, c, d, e, f, g, h, l, m, p);
          else if (p) {
            var u = Gd(m);
            H.texSubImage3D(a, b, c, d, e, f, g, h, l, m, u, p >>> (31 - Math.clz32(u.BYTES_PER_ELEMENT)));
          } else H.texSubImage3D(a, b, c, d, e, f, g, h, l, m, null);
        },
        xd: (a, b, c, d) => {
          a = $c[a];
          for (var e = [], f = 0; f < b; f++) {
            var g = e,
              h = g.push;
            var l = (l = r[(c + f * 4) >> 2]) ? D(n, l) : '';
            h.call(g, l);
          }
          H.transformFeedbackVaryings(a, e, d);
        },
        h: (a, b) => {
          H.uniform1f(Id(a), b);
        },
        D: (a, b) => {
          H.uniform1i(Id(a), b);
        },
        Ad: (a, b, c) => {
          if (K.version >= 2) b && H.uniform1iv(Id(a), q, c >> 2, b);
          else {
            if (b <= 288) for (var d = Jd[b], e = 0; e < b; ++e) d[e] = q[(c + 4 * e) >> 2];
            else d = q.subarray(c >> 2, (c + b * 4) >> 2);
            H.uniform1iv(Id(a), d);
          }
        },
        k: (a, b) => {
          H.uniform1ui(Id(a), b);
        },
        ja: (a, b, c) => {
          b && H.uniform1uiv(Id(a), r, c >> 2, b);
        },
        X: (a, b, c) => {
          H.uniform2f(Id(a), b, c);
        },
        I: (a, b, c) => {
          if (K.version >= 2) b && H.uniform2fv(Id(a), t, c >> 2, b * 2);
          else {
            if (b <= 144) {
              b *= 2;
              for (var d = Kd[b], e = 0; e < b; e += 2)
                ((d[e] = t[(c + 4 * e) >> 2]), (d[e + 1] = t[(c + (4 * e + 4)) >> 2]));
            } else d = t.subarray(c >> 2, (c + b * 8) >> 2);
            H.uniform2fv(Id(a), d);
          }
        },
        ia: (a, b, c) => {
          if (K.version >= 2) b && H.uniform2iv(Id(a), q, c >> 2, b * 2);
          else {
            if (b <= 144) {
              b *= 2;
              for (var d = Jd[b], e = 0; e < b; e += 2)
                ((d[e] = q[(c + 4 * e) >> 2]), (d[e + 1] = q[(c + (4 * e + 4)) >> 2]));
            } else d = q.subarray(c >> 2, (c + b * 8) >> 2);
            H.uniform2iv(Id(a), d);
          }
        },
        q: (a, b, c) => {
          if (K.version >= 2) b && H.uniform3fv(Id(a), t, c >> 2, b * 3);
          else {
            if (b <= 96) {
              b *= 3;
              for (var d = Kd[b], e = 0; e < b; e += 3)
                ((d[e] = t[(c + 4 * e) >> 2]),
                  (d[e + 1] = t[(c + (4 * e + 4)) >> 2]),
                  (d[e + 2] = t[(c + (4 * e + 8)) >> 2]));
            } else d = t.subarray(c >> 2, (c + b * 12) >> 2);
            H.uniform3fv(Id(a), d);
          }
        },
        R: (a, b, c, d, e) => {
          H.uniform4f(Id(a), b, c, d, e);
        },
        A: (a, b, c) => {
          if (K.version >= 2) b && H.uniform4fv(Id(a), t, c >> 2, b * 4);
          else {
            if (b <= 72) {
              var d = Kd[4 * b],
                e = t;
              c >>= 2;
              b *= 4;
              for (var f = 0; f < b; f += 4) {
                var g = c + f;
                d[f] = e[g];
                d[f + 1] = e[g + 1];
                d[f + 2] = e[g + 2];
                d[f + 3] = e[g + 3];
              }
            } else d = t.subarray(c >> 2, (c + b * 16) >> 2);
            H.uniform4fv(Id(a), d);
          }
        },
        Cd: (a, b, c) => {
          a = $c[a];
          H.uniformBlockBinding(a, b, c);
        },
        ib: (a, b, c, d) => {
          if (K.version >= 2) b && H.uniformMatrix3fv(Id(a), !!c, t, d >> 2, b * 9);
          else {
            if (b <= 32) {
              b *= 9;
              for (var e = Kd[b], f = 0; f < b; f += 9)
                ((e[f] = t[(d + 4 * f) >> 2]),
                  (e[f + 1] = t[(d + (4 * f + 4)) >> 2]),
                  (e[f + 2] = t[(d + (4 * f + 8)) >> 2]),
                  (e[f + 3] = t[(d + (4 * f + 12)) >> 2]),
                  (e[f + 4] = t[(d + (4 * f + 16)) >> 2]),
                  (e[f + 5] = t[(d + (4 * f + 20)) >> 2]),
                  (e[f + 6] = t[(d + (4 * f + 24)) >> 2]),
                  (e[f + 7] = t[(d + (4 * f + 28)) >> 2]),
                  (e[f + 8] = t[(d + (4 * f + 32)) >> 2]));
            } else e = t.subarray(d >> 2, (d + b * 36) >> 2);
            H.uniformMatrix3fv(Id(a), !!c, e);
          }
        },
        K: (a, b, c, d) => {
          if (K.version >= 2) b && H.uniformMatrix4fv(Id(a), !!c, t, d >> 2, b * 16);
          else {
            if (b <= 18) {
              var e = Kd[16 * b],
                f = t;
              d >>= 2;
              b *= 16;
              for (var g = 0; g < b; g += 16) {
                var h = d + g;
                e[g] = f[h];
                e[g + 1] = f[h + 1];
                e[g + 2] = f[h + 2];
                e[g + 3] = f[h + 3];
                e[g + 4] = f[h + 4];
                e[g + 5] = f[h + 5];
                e[g + 6] = f[h + 6];
                e[g + 7] = f[h + 7];
                e[g + 8] = f[h + 8];
                e[g + 9] = f[h + 9];
                e[g + 10] = f[h + 10];
                e[g + 11] = f[h + 11];
                e[g + 12] = f[h + 12];
                e[g + 13] = f[h + 13];
                e[g + 14] = f[h + 14];
                e[g + 15] = f[h + 15];
              }
            } else e = t.subarray(d >> 2, (d + b * 64) >> 2);
            H.uniformMatrix4fv(Id(a), !!c, e);
          }
        },
        n: (a) => {
          a = $c[a];
          H.useProgram(a);
          H.eh = a;
        },
        ta: (a, b, c, d, e) => H.vertexAttrib4f(a, b, c, d, e),
        $: (a, b) => {
          H.vertexAttribDivisor(a, b);
        },
        lb: (a, b, c, d, e) => H.vertexAttribI4ui(a, b, c, d, e),
        da: (a, b, c, d, e) => {
          H.vertexAttribIPointer(a, b, c, d, e);
        },
        v: (a, b, c, d, e, f) => {
          H.vertexAttribPointer(a, b, c, !!d, e, f);
        },
        z: (a, b, c, d) => H.viewport(a, b, c, d),
        _d: function (a) {
          return W ? ((a = W.Gf(a ? D(n, a) : '')) ? a.sh() : 0) : 0;
        },
        dd: function () {
          return V && V.createScriptProcessor ? 1 : 0;
        },
        rd: function () {
          return V && V.audioWorklet ? 1 : 0;
        },
        Ce: function (a, b, c, d) {
          b = O(c);
          d = O(d);
          c = Ld(a, 'i32');
          d = re(c, b, d);
          M(a, V.sampleRate, 'i32');
          return d;
        },
        sc: function () {
          return te(function (a) {
            a.connect(oe.Cg());
          });
        },
        lc: function () {
          if (ne) {
            let a = ne.mediaStream.getTracks();
            for (let b = 0; b < a.length; b++) a[b].stop();
            ne.disconnect();
            ne = null;
          }
        },
        De: function () {
          return window.AudioContext || window.webkitAudioContext ? 1 : 0;
        },
        na: function () {
          V && V.state !== 'running' && V.resume();
        },
        Ld: function (a) {
          W && W.Rg(a);
        },
        Kd: function (a, b) {
          W && W.Gh(a, b);
        },
        Nd: function (a) {
          W && W.Sh(a);
        },
        Od: function (a) {
          W && W.Wh(a);
        },
        yd: function (a, b) {
          W && (a = W.Df(a)) && a.Zh(!!b);
        },
        Hd: function (a, b) {
          W && (a = W.Df(a)) && ((b = W.Df(b)), b == null && (b = W.Df(0)), a.Kf(b));
        },
        Bd: function (a, b) {
          W && W.Xh(a, b);
        },
        Fd: function (a, b) {
          W && (a = W.Df(a)) && a.ai(b);
        },
        he: function (a) {
          return W ? (W.Gf(a ? D(n, a) : '') ? 1 : 0) : 0;
        },
        Sb: function (a, b, c, d, e, f) {
          if (W) {
            a = a ? D(n, a) : '';
            d = d ? D(n, d) : '';
            var g = V.sampleRate,
              h = t.buffer instanceof ArrayBuffer ? Pd : Qd,
              l = h(t, b, c);
            b = h(t, b + c * 4, c);
            c = V.createBuffer(2, c, g);
            c.copyToChannel(l, 0, 0);
            c.copyToChannel(b, 1, 0);
            W.dh(a, c, { loopBegin: e, loopEnd: f, loopMode: d });
          }
        },
        Id: function (a) {
          W && W.Yh(O(a));
        },
        re: function (a, b) {
          W && (a = W.Gf(a ? D(n, a) : '')) && a.pause(!!b);
        },
        Qd: function (a, b, c, d, e) {
          W && (a = W.Gf(a ? D(n, a) : '')) && ((b = Array.from(Pd(q, b, c))), a.ng(b, Qd(t, d, e)));
        },
        zb: function (a, b, c, d, e, f, g) {
          W &&
            ((b = b ? D(n, b) : ''),
            W.zg(b) &&
              ((a = a ? D(n, a) : ''),
              W.Lg(a),
              (a = W.bh(a, b)),
              a.ng([c], Qd(t, f, 8)),
              a.lg(e),
              a.start(d),
              a.pause(!!g)));
        },
        Be: function (a) {
          W && W.Lg(a ? D(n, a) : '');
        },
        bc: function (a) {
          return W ? (W.zg(a ? D(n, a) : '') ? 1 : 0) : 0;
        },
        Hb: function (a) {
          W && W.removeStream(a ? D(n, a) : '');
        },
        Rd: function (a, b) {
          W && (a = W.Gf(a ? D(n, a) : '')) && a.lg(b);
        },
        Vc: function (a, b) {
          var c = Ld(a, 'i32');
          try {
            let d = ue.create(c, b);
            M(a, d, 'i32');
          } catch (d) {
            return (T('Error starting AudioDriverScriptProcessor', d), 1);
          }
          return 0;
        },
        Mc: function (a, b, c, d, e) {
          e = O(e);
          ue.start(a, b, c, d, e);
        },
        pd: function (a) {
          try {
            X.create(a);
          } catch (b) {
            return (T('Error starting AudioDriverWorklet', b), 1);
          }
          return 0;
        },
        jd: function (a, b, c, d, e, f) {
          c = O(c);
          f = O(f);
          X.ci(a, b, c, d, e, f);
        },
        ac: function (a, b) {
          x(`#${U.id}`, k, a, b);
        },
        Vd: function (a, b) {
          x(Wd, k, a, b);
        },
        Wd: function () {
          return ce;
        },
        ke: function (a) {
          return (a = Y[a]) ? (a.active ? 1 : 0) : 0;
        },
        le: function (a, b, c) {
          if (a == -1) {
            if (!Zd) return -1;
            if (xe !== -1) return (T('Already bound'), -1);
            xe = a = we({ port: Zd, active: !0 });
          }
          b = O(b);
          return Be(a, c, b);
        },
        je: function (a, b, c) {
          c && (a = Y[a]) && a.port.postMessage(Qd(n, b, c));
        },
        pb: function (a) {
          var b = Y[a];
          b && (b.port.postMessage('stop'), b.port.close(), (b.port.onmessage = null));
          delete Y[a];
          xe = -1;
        },
        ee: function (a) {
          window.alert(a ? D(n, a) : '');
        },
        mc: function () {
          U.focus();
        },
        nc: function () {
          return document.activeElement === U;
        },
        cc: function (a) {
          var b = O(a);
          try {
            navigator.clipboard
              .readText()
              .then(function (c) {
                c = Sd(c);
                b(c);
                Vd(c);
              })
              .catch(function () {});
          } catch (c) {}
        },
        dc: function (a) {
          a = a ? D(n, a) : '';
          if (!navigator.clipboard || !navigator.clipboard.writeText) return 1;
          navigator.clipboard.writeText(a).catch(function (b) {
            T(
              'Setting OS clipboard is only possible from an input callback for the Web platform. Exception:',
              b,
            );
          });
          return 0;
        },
        pc: function () {
          return !De;
        },
        oc: function () {
          return document.pointerLockElement === U ? 1 : 0;
        },
        wa: function (a) {
          a
            ? ((a = U), a.requestPointerLock && a.requestPointerLock())
            : document.exitPointerLock && document.exitPointerLock();
        },
        Pa: function (a, b, c, d, e) {
          a = a ? D(n, a) : '';
          var f = Ee[a];
          c > 0
            ? ((b = URL.createObjectURL(new Blob([Qd(n, b, c)], { type: 'image/png' }))),
              (Ee[a] = { url: b, x: d, y: e }))
            : delete Ee[a];
          a === Ce && Fe(Ce);
          f && URL.revokeObjectURL(f.url);
        },
        qc: function (a) {
          Fe(a ? D(n, a) : '');
        },
        xa: function (a) {
          a = a !== 0;
          a !== De && ((De = a) ? Fe(Ce) : (U.style.cursor = 'none'));
        },
        yb: function (a, b) {
          He = [a, b];
          Ne();
        },
        Kb: function (a) {
          function b(e) {
            e.target === c && d(Je());
          }
          var c = U,
            d = O(a);
          Z(document, 'fullscreenchange', b, !1);
          Z(document, 'mozfullscreenchange', b, !1);
          Z(document, 'webkitfullscreenchange', b, !1);
        },
        xb: function () {
          return Le();
        },
        wb: function () {
          return Ke();
        },
        Yb: function (a) {
          if (a !== 1 && a !== 2) return !1;
          try {
            return !!document.createElement('canvas').getContext(a === 2 ? 'webgl2' : 'webgl');
          } catch (b) {}
          return !1;
        },
        _b: function () {
          return ['Windows', 'Win64', 'Win32', 'WinCE'].indexOf(navigator.platform || '') !== -1 ? 1 : 0;
        },
        Ib: function (a, b, c, d, e) {
          var f = U,
            g = O(a),
            h = [b, c, d, e];
          ['mouseover', 'mouseleave', 'focus', 'blur'].forEach(function (l, m) {
            Z(
              f,
              l,
              function () {
                g(h[m]);
              },
              !0,
            );
          });
        },
        Bb: function () {
          return Ie ? window.devicePixelRatio || 1 : 1;
        },
        Cb: function () {
          var a = Math.round(window.devicePixelRatio * 96);
          return a >= 96 ? a : 96;
        },
        Db: function (a, b) {
          var c = Ie ? window.devicePixelRatio || 1 : 1;
          M(a, window.screen.width * c, 'i32');
          M(b, window.screen.height * c, 'i32');
        },
        $b: function (a, b, c, d) {
          var e = U;
          Z(
            e,
            'contextmenu',
            function (f) {
              f.preventDefault();
            },
            !1,
          );
          Z(
            e,
            'webglcontextlost',
            function (f) {
              alert('WebGL context lost, please reload the page');
              f.preventDefault();
            },
            !1,
          );
          Ie = !!d;
          switch (Xd) {
            case 0:
              He = [e.width, e.height];
              break;
            case 1:
              He = [a, b];
              break;
            default:
              ((e.style.position = 'absolute'), (e.style.top = 0), (e.style.left = 0));
          }
          Ne();
          c && Ke();
        },
        Ac: function () {
          var a = Ne();
          a && lf();
          return a;
        },
        kc: function () {
          return 'ontouchstart' in window;
        },
        Eb: function () {
          return 'speechSynthesis' in window;
        },
        La: function () {
          return Yd && 'ontouchstart' in window;
        },
        Gb: function (a) {
          a = O(a);
          Yd && 'ontouchstart' in window && kf(a);
        },
        ic: function () {
          mf();
        },
        jc: function (a, b, c, d) {
          a = a ? D(n, a) : '';
          c = c > 0 ? c : 0;
          d = d > 0 ? d : c;
          if (hf && jf) {
            (hf.style.display === '' && jf.style.display === '') || mf();
            lf();
            var e = hf;
            switch (b) {
              case 0:
                e.type = 'text';
                e.rf = '';
                break;
              case 1:
                e = jf;
                break;
              case 2:
                e.type = 'text';
                e.rf = 'numeric';
                break;
              case 3:
                e.type = 'text';
                e.rf = 'decimal';
                break;
              case 4:
                e.type = 'tel';
                e.rf = '';
                break;
              case 5:
                e.type = 'email';
                e.rf = '';
                break;
              case 6:
                e.type = 'password';
                e.rf = '';
                break;
              case 7:
                e.type = 'url';
                e.rf = '';
                break;
              default:
                ((e.type = 'text'), (e.rf = ''));
            }
            e.Kg = !1;
            e.disabled = !1;
            e.value = a;
            e.style.display = 'block';
            e.focus();
            e.setSelectionRange(c, d);
          }
        },
        Jb: function (a) {
          var b = O(a);
          Z(
            window,
            'blur',
            function () {
              b();
            },
            !1,
          );
        },
        Na: function (a, b) {
          var c = document.getElementById('-gd-engine-icon'),
            d = nf;
          a
            ? (c === null &&
                ((c = document.createElement('link')),
                (c.rel = 'icon'),
                (c.id = '-gd-engine-icon'),
                document.head.appendChild(c)),
              (nf = URL.createObjectURL(new Blob([Qd(n, a, b)], { type: 'image/png' }))),
              (c.href = nf))
            : (c && c.remove(), (nf = null));
          d && URL.revokeObjectURL(d);
        },
        Ka: function (a, b) {
          M(a, U.width, 'i32');
          M(b, U.height, 'i32');
        },
        Ab: function (a) {
          document.title = a ? D(n, a) : '';
        },
        fe: function () {
          return Sd('7.0.5');
        },
        qe: function (a, b, c, d, e, f) {
          var g = a ? D(n, a) : '';
          a = null;
          try {
            a = b ? (0, eval)(g) : eval(g);
          } catch (h) {
            T(h);
          }
          switch (typeof a) {
            case 'boolean':
              return (M(c, a, 'i32'), 1);
            case 'number':
              return (M(c, a, 'double'), 3);
            case 'string':
              return (Od(c, Sd(a)), 4);
            case 'object':
              if (
                a !== null &&
                (!ArrayBuffer.isView(a) || a instanceof Uint8Array
                  ? a instanceof ArrayBuffer && (a = new Uint8Array(a))
                  : (a = new Uint8Array(a.buffer)),
                a instanceof Uint8Array)
              )
                return ((b = O(f)(d, e, a.length)), n.set(a, b), 29);
          }
          return 0;
        },
        ub: function (a, b, c, d, e, f) {
          a = a ? D(n, a) : '';
          b = b ? D(n, b) : '';
          c = Rd(c, d);
          e = f ? Qd(k, e, f) : null;
          return rf(
            a,
            b,
            c
              .map(function (g) {
                var h = g.indexOf(':');
                return h <= 0 ? [] : [g.slice(0, h).trim(), g.slice(h + 1).trim()];
              })
              .filter(function (g) {
                return g.length === 2;
              }),
            e,
          );
        },
        Ja: function (a) {
          tf(a);
        },
        rb: function (a) {
          return (a = Y[a]) && a.response ? a.status : 0;
        },
        tb: function (a) {
          return (a = Y[a]) && a.response ? (a.$g ? 1 : 0) : -1;
        },
        sb: function (a, b, c) {
          var d = Y[a];
          if (!d || !d.response) return 0;
          for (var e = c, f = d.dg; e && f.length;) {
            let h = d.dg[0];
            if (h.length > e) {
              var g = h.slice(0, e);
              k.set(g, b / g.BYTES_PER_ELEMENT);
              f[0] = h.slice(e);
              e = 0;
            } else (k.set(h, b / h.BYTES_PER_ELEMENT), (e -= h.length), f.pop());
          }
          !f.length &&
            (b = Y[a]) &&
            (b.xf && !b.Uf
              ? b.done
                ? (b.xf = null)
                : ((b.Uf = !0), b.xf.read().then(of.bind(null, a)).catch(qf.bind(null, a)))
              : b.xf == null && b.response.body == null && ((b.Uf = !0), of(a, { value: void 0, done: !0 })));
          return c - e;
        },
        Ae: function (a, b, c) {
          a = Y[a];
          if (!a || !a.response) return 1;
          b = O(b);
          var d = [];
          a.response.headers.forEach(function (e, f) {
            d.push(`${f}:${e}`);
          });
          a = Td(d);
          b(d.length, a, c);
          Ud(a, d.length);
          return 0;
        },
        va: function (a) {
          a = Y[a];
          return !a || a.error
            ? -1
            : a.response
              ? a.xf || (a.response.body == null && !a.done)
                ? 1
                : a.done
                  ? 2
                  : -1
              : 0;
        },
        Nb: function (a) {
          var b = O(a);
          a = U;
          Z(
            a,
            'dragover',
            function (c) {
              c.preventDefault();
            },
            !1,
          );
          Z(
            a,
            'drop',
            Ze(function (c) {
              var d = c || [];
              d.length && ((c = d.length), (d = Td(d)), b(d, c), Ud(d, c));
            }),
          );
        },
        Mb: function (a) {
          a = O(a);
          bf(a);
        },
        vb: function () {
          var a = af(),
            b = [];
          for (let d = 0; d < a.length; d++) {
            let e = a[d];
            if (!e) {
              b.push(null);
              continue;
            }
            let f = { bi: e.mapping === 'standard', buttons: [], axes: [], connected: e.connected };
            for (var c = 0; c < e.buttons.length; c++) f.buttons.push(e.buttons[c].value);
            for (c = 0; c < e.axes.length; c++) f.axes.push(e.axes[c]);
            b.push(f);
          }
          $e = b;
          return 0;
        },
        fc: function () {
          return $e.length;
        },
        ec: function (a, b, c, d, e, f) {
          var g = $e;
          a = a < g.length ? g[a] : null;
          if (!a || !a.connected) return 1;
          g = a.buttons;
          var h = g.length < 16 ? g.length : 16;
          for (let l = 0; l < h; l++) M(b + (l << 2), g[l], 'float');
          M(c, h, 'i32');
          b = a.axes;
          c = b.length < 10 ? b.length : 10;
          for (g = 0; g < c; g++) M(d + (g << 2), b[g], 'float');
          M(e, c, 'i32');
          M(f, a.bi ? 1 : 0, 'i32');
          return 0;
        },
        Pb: function (a, b, c) {
          cf = O(a);
          df = (d, e) => {
            x(d, k, b, 32);
            x(e, k, c, 32);
          };
          Z(U, 'keydown', gf.bind(null, !0), !1);
          Z(U, 'keyup', gf.bind(null, !1), !1);
        },
        Ub: function (a) {
          function b(e, f) {
            var g = d.getBoundingClientRect();
            g = ff(f, g);
            var h = ef(f);
            e && U.focus();
            c(e, f.button, g[0], g[1], h) && f.preventDefault();
          }
          var c = O(a),
            d = U;
          Z(d, 'mousedown', b.bind(null, 1), !1);
          Z(window, 'mouseup', b.bind(null, 0), !1);
        },
        Tb: function (a) {
          var b = O(a),
            c = U;
          Z(
            window,
            'pointermove',
            function (d) {
              var e = c.getBoundingClientRect(),
                f = ff(d, e);
              b(
                f[0],
                f[1],
                (c.width / e.width) * d.movementX,
                (c.height / e.height) * d.movementY,
                ef(d),
                d.pressure,
              );
            },
            !1,
          );
        },
        Rb: function (a) {
          var b = O(a);
          Z(
            U,
            'wheel',
            function (c) {
              b(c.deltaMode, c.deltaX ?? 0, c.deltaY ?? 0) && c.preventDefault();
            },
            !1,
          );
        },
        Ob: function (a) {
          var b = O(a);
          Z(
            window,
            'paste',
            function (c) {
              c = c.clipboardData.getData('text');
              c = Sd(c);
              b(c);
              Vd(c);
            },
            !1,
          );
        },
        Qb: function (a, b, c) {
          function d(g, h) {
            g === 0 && U.focus();
            var l = f.getBoundingClientRect(),
              m = h.changedTouches;
            for (let p = 0; p < m.length; p++) {
              let u = m[p],
                w = ff(u, l);
              M(c + p * 2 * 8, w[0], 'double');
              M(c + (p * 2 + 1) * 8, w[1], 'double');
              M(b + p * 4, u.identifier, 'i32');
            }
            e(g, m.length);
            h.cancelable && h.preventDefault();
          }
          var e = O(a),
            f = U;
          Z(f, 'touchstart', d.bind(null, 0), !1);
          Z(f, 'touchend', d.bind(null, 1), !1);
          Z(f, 'touchcancel', d.bind(null, 1), !1);
          Z(f, 'touchmove', d.bind(null, 2), !1);
        },
        Yd: function (a) {
          typeof navigator.vibrate !== 'function'
            ? Nd('This browser does not support vibration.')
            : navigator.vibrate(a);
        },
        Oa: function () {
          return Se;
        },
        ne: function (a, b, c, d) {
          a = Qd(k, a, b);
          c = c ? D(n, c) : '';
          d = d ? D(n, d) : '';
          d = window.URL.createObjectURL(new Blob([a], { type: d }));
          a = document.createElement('a');
          a.href = d;
          a.download = c;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.URL.revokeObjectURL(d);
        },
        ce: function (a, b) {
          a = a ? D(n, a) : '';
          b = b ? D(n, b) : '';
          b = JSON.parse(b);
          return $d ? ($d(a, b) ?? 0) : -1;
        },
        ob: function (a) {
          a = O(a);
          me(a);
        },
        Td: function () {
          return de ? 1 : 0;
        },
        de: function (a) {
          var b = O(a);
          le = he();
          le.then(function () {
            b();
          });
        },
        $d: function (a) {
          a = a ? D(n, a) : '';
          var b = navigator.userAgent;
          return a === 'web_macos'
            ? b.indexOf('Mac') !== -1
              ? 1
              : 0
            : a === 'web_windows'
              ? b.indexOf('Windows') !== -1
                ? 1
                : 0
              : a === 'web_android'
                ? b.indexOf('Android') !== -1
                  ? 1
                  : 0
                : a === 'web_ios'
                  ? b.indexOf('iPhone') !== -1 || b.indexOf('iPad') !== -1 || b.indexOf('iPod') !== -1
                    ? 1
                    : 0
                  : a === 'web_linuxbsd'
                    ? b.indexOf('CrOS') !== -1 ||
                      b.indexOf('BSD') !== -1 ||
                      b.indexOf('Linux') !== -1 ||
                      b.indexOf('X11') !== -1
                      ? 1
                      : 0
                    : 0;
        },
        ae: function () {
          var a = navigator.hardwareConcurrency || 1;
          return a < 2 ? a : 2;
        },
        be: function (a) {
          if (!ae) return -1;
          ae(a);
          return 0;
        },
        Zb: function (a) {
          je = O(a);
        },
        Zd: function (a) {
          window.open(a ? D(n, a) : '', '_blank');
        },
        Ud: function (a) {
          if ('serviceWorker' in navigator)
            try {
              let b = O(a);
              navigator.serviceWorker.getRegistration().then(vf.bind(null, b));
            } catch (b) {
              T('Failed to assign PWA callback', b);
            }
        },
        Xd: function () {
          if ('serviceWorker' in navigator && uf) {
            try {
              navigator.serviceWorker.getRegistration().then(function (a) {
                a && a.waiting && a.waiting.postMessage('update');
              });
            } catch (a) {
              return (T(a), 1);
            }
            return 0;
          }
          return 1;
        },
        hc: function (a) {
          Ue(a);
        },
        Lb: function (a, b, c, d) {
          a = O(a);
          b = O(b);
          Ve(a, b, c, d);
        },
        gc: function (a, b) {
          if (Re != null) {
            var c = U,
              d = c.getBoundingClientRect();
            b = b / (c.height / d.height) + d.y;
            Re.style.left = `${a / (c.width / d.width) + d.x}px`;
            Re.style.top = `${b}px`;
          }
        },
        wc: function (a) {
          a = O(a);
          try {
            let b = [],
              c = window.speechSynthesis.getVoices();
            for (let e = 0; e < c.length; e++) b.push(`${c[e].lang};${c[e].name}`);
            let d = Td(b);
            a(b.length, d);
            Ud(d, b.length);
          } catch (b) {}
        },
        xc: function () {
          return window.speechSynthesis.paused;
        },
        yc: function () {
          return window.speechSynthesis.speaking;
        },
        uc: function () {
          window.speechSynthesis.pause();
        },
        tc: function () {
          window.speechSynthesis.resume();
        },
        vc: function (a, b, c, d, e, f, g) {
          g = O(g);
          a = new SpeechSynthesisUtterance(a ? D(n, a) : '');
          a.rate = e;
          a.pitch = d;
          a.volume = c / 100;
          a.addEventListener('end', function (h) {
            h.currentTarget.cb(1, h.currentTarget.id, 0);
          });
          a.addEventListener('start', function (h) {
            h.currentTarget.cb(0, h.currentTarget.id, 0);
          });
          a.addEventListener('error', function (h) {
            h.currentTarget.cb(2, h.currentTarget.id, 0);
          });
          a.addEventListener('boundary', function (h) {
            h.currentTarget.cb(3, h.currentTarget.id, h.charIndex);
          });
          a.id = f;
          a.cb = g;
          b = b ? D(n, b) : '';
          c = window.speechSynthesis.getVoices();
          for (d = 0; d < c.length; d++)
            if (c[d].name === b) {
              a.voice = c[d];
              break;
            }
          window.speechSynthesis.resume();
          window.speechSynthesis.speak(a);
        },
        rc: function () {
          window.speechSynthesis.cancel();
          window.speechSynthesis.resume();
        },
        Qa: function () {
          for (let a of wf) a.abort();
          wf = [];
        },
        Bc: function (a, b, c, d) {
          if (xf.Gi) return 0;
          if (!navigator.requestMIDIAccess) return 2;
          var e = O(a),
            f = O(b);
          navigator.requestMIDIAccess().then((g) => {
            g = [...g.inputs.values()];
            var h = g.map((m) => m.name),
              l = Td(h);
            e(h.length, l);
            Ud(l, h.length);
            g.forEach((m, p) => {
              var u = new AbortController();
              wf.push(u);
              m.addEventListener(
                'midimessage',
                (w) => {
                  var J = w.data[0];
                  w = w.data.slice(1);
                  var C = w.length;
                  if (C > d) throw Error(`data too big ${C} > ${d}`);
                  n.set(w, c);
                  f(p, J, c, w.length);
                },
                { signal: u.signal },
              );
            });
          });
          return 0;
        },
        ue: function (a, b) {
          var c = O(b),
            d = 0;
          return (d = Bf(function () {
            if (Cf(d)) {
              zf = null;
              var e = Array.from(arguments),
                f = new Af(e);
              c(a, f.Bg(), e.length);
              f.Og();
              e = zf;
              zf = null;
              return e;
            }
          }));
        },
        se: function (a, b, c, d, e, f, g) {
          a = a ? D(n, a) : '';
          if (typeof window[a] === 'undefined') return -1;
          d = O(d);
          g = O(g);
          var h = Array(c);
          for (let l = 0; l < c; l++) {
            let m = d(b, l, e, f),
              p = Ld(f, '*');
            h[l] = Df(m, e);
            p && g(f, m);
          }
          try {
            let l = new window[a](...h);
            return Ef(l, e);
          } catch (l) {
            return (T(`Error calling constructor ${a} with args:`, h, 'error:', l), -1);
          }
        },
        te: function (a) {
          a = a ? D(n, a) : '';
          return typeof window[a] !== 'undefined' ? Bf(window[a]) : 0;
        },
        we: function (a, b, c, d, e, f, g, h) {
          a = Cf(a);
          if (a === void 0) return -1;
          b = b ? D(n, b) : '';
          e = O(e);
          h = O(h);
          var l = Array(d);
          for (let m = 0; m < d; m++) {
            let p = e(c, m, f, g),
              u = Ld(g, '*');
            l[m] = Df(p, f);
            u && h(g, p);
          }
          try {
            let m = a[b](...l);
            return Ef(m, f);
          } catch (m) {
            return (T(`Error calling method ${b} on:`, a, 'error:', m), -1);
          }
        },
        ye: function (a, b, c) {
          a = Cf(a);
          if (a === void 0) return 0;
          if (c) {
            c = c ? D(n, c) : '';
            try {
              return Ef(a[c], b);
            } catch (d) {
              return (T(`Error getting variable ${c} on object`, a), 0);
            }
          }
          return Ef(a, b);
        },
        qb: function (a, b, c) {
          a = Cf(a);
          if (a === void 0) return -1;
          b = Df(b, c);
          if (b === void 0 || b === null) return -1;
          try {
            return Ef(a[b], c);
          } catch (d) {
            return (T(`Error getting variable ${b} on object`, a, d), -1);
          }
        },
        pe: function (a) {
          return Ff(Cf(a)) ? 1 : 0;
        },
        ze: function (a, b, c, d) {
          a = Cf(a);
          if (a !== void 0) {
            b = b ? D(n, b) : '';
            try {
              a[b] = Df(c, d);
            } catch (e) {
              T(`Error setting variable ${b} on object`, a);
            }
          }
        },
        ve: function (a, b) {
          zf = Df(a, b);
        },
        xe: function (a, b, c, d, e) {
          a = Cf(a);
          if (a === void 0) return -1;
          b = Df(b, c);
          try {
            return ((a[b] = Df(d, e)), 0);
          } catch (f) {
            return (T(`Error setting variable ${b} on object`, a), -1);
          }
        },
        oe: function (a, b, c, d) {
          a = Cf(a);
          Ff(a) &&
            (!ArrayBuffer.isView(a) || a instanceof Uint8Array
              ? a instanceof ArrayBuffer && (a = new Uint8Array(a))
              : (a = new Uint8Array(a.buffer)),
            (b = O(d)(b, c, a.length)),
            n.set(a, b));
        },
        me: function (a) {
          a = Y[a];
          a !== void 0 && a.Og();
        },
        $a: function (a, b, c, d, e, f, g) {
          var h = K;
          if (typeof h.Ig === 'undefined') {
            let l = h.Ye.getExtension('OCULUS_multiview');
            if (!l) {
              T(
                'Trying to call glFramebufferTextureMultisampleMultiviewOVR() without the OCULUS_multiview extension',
              );
              return;
            }
            h.Ig = l;
          }
          h.Ig.framebufferTextureMultisampleMultiviewOVR(a, b, cd[c], d, e, f, g);
        },
        V: function (a, b, c, d, e, f) {
          var g = K;
          if (typeof g.Hg === 'undefined') {
            let h = g.Ye.getExtension('OVR_multiview2');
            if (!h) {
              T('Trying to call glFramebufferTextureMultiviewOVR() without the OVR_multiview2 extension');
              return;
            }
            g.Hg = h;
          }
          g.Hg.framebufferTextureMultiviewOVR(a, b, cd[c], d, e, f);
        },
        pa: function (a, b, c, d) {
          var e = fd[K ? K.handle : 0];
          e && e.Ye.getBufferSubData(a, b, n, d, c);
        },
        Nc: qc,
        Yc: (a, b) => sb(n.subarray(a, a + b)),
      };
    function Of(a = []) {
      var b = Pf;
      a.unshift(ca);
      var c = a.length,
        d = Gf((c + 1) * 4),
        e = d,
        f;
      for (f of a) ((r[e >> 2] = Hf(f)), (e += 4));
      r[e >> 2] = 0;
      try {
        var g = b(c, d);
        uc(g);
        return g;
      } catch (h) {
        return pc(h);
      }
    }
    var Sf;
    Sf = await (async function () {
      function a(e) {
        e = Sf = e.exports;
        Vd = Module._free = e.Ge;
        Module.__Z14godot_web_mainiPPc = e.He;
        Pf = Module._main = e.Ie;
        sc = e.Je;
        xd = Module._malloc = e.Ke;
        rc = e.Me;
        Qf = e.Ne;
        Jf = e.Oe;
        Gf = e.Pe;
        If = e.Qe;
        ra = e.Ee;
        Md = e.Le;
        qa();
        return Sf;
      }
      var b = { a: Rf },
        c = Module.instantiateWasm;
      if (c)
        return new Promise((e) => {
          c(b, (f) => {
            e(a(f));
          });
        });
      Ca ??= Module.locateFile
        ? Module.locateFile('godot.web.template_release.wasm32.nothreads.wasm', fa)
        : fa + 'godot.web.template_release.wasm32.nothreads.wasm';
      var d = await Ga(b);
      return a(d.instance);
    })();
    await (async function () {
      xa();
      var a = Module.setStatus;
      a && (a('Running...'), await new Promise((b) => setTimeout(b, 1)), setTimeout(a, 1, ''));
      na || (Module.noFSInit || Ab || bc(), Sf.Fe(), (Bb = !1), Module.onRuntimeInitialized?.(), za());
    })();
    Aa.push(function () {
      rd = (a, b, c) => {
        var d = '';
        for (let f = 0; f < a; ++f) {
          let g = r[(b + f * 4) >> 2];
          var e = c ? r[(c + f * 4) >> 2] : void 0;
          e
            ? ((e = g + e),
              (d += kb.decode(n.buffer instanceof ArrayBuffer ? n.subarray(g, e) : n.slice(g, e))))
            : (d += g ? D(n, g, e) : '');
        }
        return d;
      };
    });
    return Module;
  };
})();
if (typeof exports === 'object' && typeof module === 'object') {
  module.exports = Godot;
  module.exports.default = Godot;
} else if (typeof define === 'function' && define['amd']) define([], () => Godot);

function t(k = 1) {
  try {
    return !!document.createElement('canvas').getContext(['webgl', 'webgl2'][k - 1]);
  } catch (d) {}
  return !1;
}
function u() {
  return 'fetch' in window && 'Response' in window && 'body' in window.Response.prototype;
}
function v() {
  return window.isSecureContext === !0;
}
function w() {
  return window.crossOriginIsolated === !0;
}
function x() {
  return 'SharedArrayBuffer' in window;
}
function y() {
  return 'AudioContext' in window && 'audioWorklet' in AudioContext.prototype;
}
function z(k = {}) {
  ({ threads: k = !0 } = k);
  var d = [];
  t(2) || d.push('WebGL2 - Check web browser configuration and hardware support');
  u() || d.push('Fetch - Check web browser version');
  k &&
    (v() || d.push('Secure Context - Check web server configuration (use HTTPS)'),
    w() ||
      d.push('Cross-Origin Isolation - Check that the web server configuration sends the correct headers.'),
    x() || d.push('SharedArrayBuffer - Check that the web server configuration sends the correct headers.'));
  return d;
}
function A() {
  function k() {
    var a = 0,
      c = 0,
      f = !0,
      l = !0;
    Object.keys(g).forEach(function (e) {
      e = g[e];
      e.done || (l = !1);
      f && e.total !== 0 ? (c += e.total) : ((f = !1), (c = 0));
      a += e.loaded;
    });
    if (a !== m || c !== n) ((m = a), (n = c), typeof b === 'function' && b(a, c));
    l || requestAnimationFrame(k);
  }
  function d(a, c) {
    function f(e, q) {
      return e.read().then(function (r) {
        if (c.done) return Promise.resolve();
        r.value && (q.enqueue(r.value), (c.loaded += r.value.length));
        if (!r.done) return f(e, q);
        c.done = !0;
        return Promise.resolve();
      });
    }
    var l = a.body.getReader();
    return new Response(
      new ReadableStream({
        start: function (e) {
          f(l, e).then(function () {
            e.close();
          });
        },
      }),
      { headers: a.headers },
    );
  }
  function p(a, c, f, l) {
    c[a] = { total: f || 0, loaded: 0, done: !1 };
    return fetch(a).then(function (e) {
      if (!e.ok) return Promise.reject(Error(`Failed loading file '${a}'`));
      e = d(e, c[a]);
      return l ? Promise.resolve(e) : e.arrayBuffer();
    });
  }
  function h(a, c = 1) {
    return a().catch(function (f) {
      return c <= 1
        ? Promise.reject(f)
        : new Promise(function (l, e) {
            setTimeout(function () {
              h(a, c - 1)
                .then(l)
                .catch(e);
            }, 1e3);
          });
    });
  }
  var g = {},
    m = 0,
    n = 0,
    b = null;
  this.u = k;
  this.v = function (a) {
    b = a;
  };
  this.j = function (a, c, f = !1) {
    return h(p.bind(null, a, g, c, f), 4);
  };
  this.i = [];
  this.o = function (a, c, f) {
    var l = null;
    if (typeof a === 'string') {
      let e = this;
      return this.j(a, f).then(function (q) {
        e.i.push({ path: c || a, buffer: q });
        return Promise.resolve();
      });
    }
    a instanceof ArrayBuffer
      ? (l = new Uint8Array(a))
      : ArrayBuffer.isView(a) && (l = new Uint8Array(a.buffer));
    return l
      ? (this.i.push({ path: c, buffer: a }), Promise.resolve())
      : Promise.reject(Error('Invalid object for preloading'));
  };
}
function B(k) {
  function d(h) {
    this.update(h);
  }
  var p = {
    unloadAfterInit: !0,
    canvas: null,
    executable: '',
    mainPack: null,
    locale: null,
    canvasResizePolicy: 2,
    args: [],
    focusCanvas: !0,
    experimentalVK: !1,
    serviceWorker: '',
    persistentPaths: ['/userfs'],
    gdextensionLibs: [],
    fileSizes: {},
    emscriptenPoolSize: 8,
    godotPoolSize: 4,
    debugPort: null,
    pid: 0,
    onExecute: null,
    onTerminatePID: null,
    onExit: null,
    onProgress: null,
    onPrint: function () {
      console.log.apply(console, Array.from(arguments));
    },
    onPrintError: function (h) {
      console.error.apply(console, Array.from(arguments));
    },
  };
  d.prototype = p;
  d.prototype.update = function (h) {
    var g = h || {},
      m = this;
    Object.keys(p).forEach((n) => {
      m[n] = typeof g[n] === 'undefined' ? m[n] : g[n];
    });
  };
  d.prototype.m = function (h, g) {
    var m = g,
      n = this.gdextensionLibs;
    return {
      print: this.onPrint,
      printErr: this.onPrintError,
      thisProgram: this.executable,
      noExitRuntime: !1,
      dynamicLibraries: [`${h}.side.wasm`].concat(this.gdextensionLibs),
      emscriptenPoolSize: this.emscriptenPoolSize,
      instantiateWasm: function (b, a) {
        function c(f) {
          a(f.instance, f.module);
        }
        typeof WebAssembly.instantiateStreaming !== 'undefined'
          ? WebAssembly.instantiateStreaming(Promise.resolve(m), b).then(c)
          : m.arrayBuffer().then(function (f) {
              WebAssembly.instantiate(f, b).then(c);
            });
        m = null;
        return {};
      },
      locateFile: function (b) {
        if (b.startsWith('godot.')) {
          if (b.endsWith('.audio.worklet.js')) return `${h}.audio.worklet.js`;
          if (b.endsWith('.audio.position.worklet.js')) return `${h}.audio.position.worklet.js`;
          if (b.endsWith('.js')) return `${h}.js`;
          if (!(b in n)) {
            if (b.endsWith('.side.wasm')) return `${h}.side.wasm`;
            if (b.endsWith('.wasm')) return `${h}.wasm`;
          }
        }
        return b;
      },
    };
  };
  d.prototype.l = function (h) {
    if (!(this.canvas instanceof HTMLCanvasElement)) {
      var g = document.getElementsByTagName('canvas');
      g.length && g[0] instanceof HTMLCanvasElement && (this.canvas = g[0]);
      if (!this.canvas) throw Error('No canvas found in page');
    }
    this.canvas.tabIndex < 0 && (this.canvas.tabIndex = 0);
    g = this.locale;
    g || ((g = navigator.languages ? navigator.languages[0] : navigator.language), (g = g.split('.')[0]));
    g = g.replace('-', '_');
    var m = this.onExit;
    return {
      pid: this.pid,
      canvas: this.canvas,
      canvasResizePolicy: this.canvasResizePolicy,
      locale: g,
      virtualKeyboard: this.experimentalVK,
      godotPoolSize: this.godotPoolSize,
      focusCanvas: this.focusCanvas,
      debugPort: this.debugPort,
      onExecute: this.onExecute,
      onTerminatePID: this.onTerminatePID,
      onExit: function (n) {
        h();
        typeof m === 'function' && m(n);
      },
    };
  };
  return new d(k);
}
const C = (function () {
  function k(n) {
    this.config = new B(n);
    this.h = null;
  }
  function d(n) {
    k.prototype = {
      init: function (b) {
        if (m) return m;
        if (h == null) {
          if (!b)
            return (m = Promise.reject(
              Error('A base path must be provided when calling `init` and the engine is not loaded.'),
            ));
          k.load(b, this.config.fileSizes[`${b}.wasm`]);
        }
        var a = this;
        p.v(this.config.onProgress);
        return (m = (function (c) {
          return new Promise(function (f) {
            c.then(function (l) {
              l = new Response(l.clone().body, { headers: [['content-type', 'application/wasm']] });
              Godot(a.config.m(g, l)).then(function (e) {
                e.initFS(a.config.persistentPaths).then(function () {
                  a.h = e;
                  a.config.unloadAfterInit && k.unload();
                  f();
                });
              });
            });
          });
        })(h));
      },
      preloadFile: function (b, a) {
        return p.o(b, a, typeof b == 'string' ? this.config.fileSizes[b] : 0);
      },
      start: function (b) {
        this.config.update(b);
        var a = this;
        return a.init().then(function () {
          if (!a.h) return Promise.reject(Error('The engine must be initialized before it can be started'));
          var c = {};
          try {
            c = a.config.l(function () {
              a.h = null;
            });
          } catch (f) {
            return Promise.reject(f);
          }
          a.h.initConfig(c);
          return a.config.gdextensionLibs.length > 0 && !a.h.loadDynamicLibrary
            ? Promise.reject(
                Error(
                  'GDExtension libraries are not supported by this engine version. Enable "Extensions Support" for your export preset and/or build your custom template with "dlink_enabled=yes".',
                ),
              )
            : new Promise(function (f) {
                for (let l of p.i) a.h.copyToFS(l.path, l.buffer);
                p.i.length = 0;
                a.h.callMain(a.config.args);
                m = null;
                a.installServiceWorker();
                f();
              });
        });
      },
      startGame: function (b) {
        this.config.update(b);
        b = this.config.executable;
        var a = this.config.mainPack || `${b}.pck`;
        this.config.args = ['--main-pack', a].concat(this.config.args);
        var c = this;
        return Promise.all([this.init(b), this.preloadFile(a, a)]).then(function () {
          return c.start.apply(c);
        });
      },
      copyToFS: function (b, a) {
        if (this.h == null) throw Error('Engine must be inited before copying files');
        this.h.copyToFS(b, a);
      },
      requestQuit: function () {
        this.h && this.h.request_quit();
      },
      forceQuit: function () {
        this.h && this.h.force_quit();
      },
      addDebuggerSession: function (b) {
        this.h && this.h.add_debugger_session(b);
      },
      installServiceWorker: function () {
        if (this.config.serviceWorker && 'serviceWorker' in navigator)
          try {
            return navigator.serviceWorker.register(this.config.serviceWorker);
          } catch (b) {
            return Promise.reject(b);
          }
        return Promise.resolve();
      },
    };
    return new k(n);
  }
  var p = new A(),
    h = null,
    g = '',
    m = null;
  k.load = function (n, b) {
    h == null && ((g = n), (h = p.j(`${g}.wasm`, b, !0)), requestAnimationFrame(p.u));
    return h;
  };
  k.unload = function () {
    h = null;
  };
  d.load = k.load;
  d.unload = k.unload;
  d.isWebGLAvailable = t;
  d.isFetchAvailable = u;
  d.isSecureContext = v;
  d.isCrossOriginIsolated = w;
  d.isSharedArrayBufferAvailable = x;
  d.isAudioWorkletAvailable = y;
  d.getMissingFeatures = z;
  return d;
})();
typeof window !== 'undefined' && (window.Engine = C);

/* 5XSQ lightweight ES5 polyfills for legacy browsers (must be loaded before bundle.js) */
(function (w, d) {
    'use strict';

    try {
        if (!Object.assign) {
            Object.assign = function (target) {
                if (target === null || target === undefined) {
                    throw new TypeError('Cannot convert undefined or null to object');
                }
                var to = Object(target);
                for (var i = 1; i < arguments.length; i++) {
                    var src = arguments[i];
                    if (src !== null && src !== undefined) {
                        for (var k in src) {
                            if (Object.prototype.hasOwnProperty.call(src, k)) {
                                to[k] = src[k];
                            }
                        }
                    }
                }
                return to;
            };
        }
    } catch (e) {}

    try {
        if (!Array.prototype.includes) {
            Array.prototype.includes = function (search, start) {
                var len = this.length >>> 0;
                var i = parseInt(start, 10) || 0;
                if (i < 0) { i = Math.max(0, len + i); }
                for (; i < len; i++) {
                    var v = this[i];
                    if (v === search || (v !== v && search !== search)) { return true; }
                }
                return false;
            };
        }
    } catch (e) {}

    try {
        if (!String.prototype.includes) {
            String.prototype.includes = function (search, start) {
                return this.indexOf(search, start || 0) !== -1;
            };
        }
        if (!String.prototype.startsWith) {
            String.prototype.startsWith = function (search, pos) {
                return this.substr(pos || 0, search.length) === search;
            };
        }
        if (!String.prototype.endsWith) {
            String.prototype.endsWith = function (search, length) {
                var len = length === undefined ? this.length : Math.min(length, this.length);
                return this.substring(len - search.length, len) === search;
            };
        }
    } catch (e) {}

    try {
        if (!Array.from) {
            Array.from = function (iterable, mapFn, thisArg) {
                var out = [];
                if (!iterable) { return out; }
                var i, len = iterable.length;
                if (typeof len === 'number') {
                    for (i = 0; i < len; i++) {
                        out.push(mapFn ? mapFn.call(thisArg, iterable[i], i) : iterable[i]);
                    }
                    return out;
                }
                for (i = 0; i < iterable.length; i++) {
                    out.push(mapFn ? mapFn.call(thisArg, iterable[i], i) : iterable[i]);
                }
                return out;
            };
        }
    } catch (e) {}

    try {
        if (w.Element && !Element.prototype.matches) {
            Element.prototype.matches = Element.prototype.matchesSelector || Element.prototype.mozMatchesSelector ||
                Element.prototype.msMatchesSelector || Element.prototype.oMatchesSelector ||
                Element.prototype.webkitMatchesSelector || function (s) {
                    var m = (this.document || this.ownerDocument).querySelectorAll(s), i = m.length;
                    while (--i >= 0) { if (m[i] === this) { return true; } }
                    return false;
                };
        }
        if (w.Element && !Element.prototype.closest) {
            Element.prototype.closest = function (s) {
                var el = this;
                while (el && el.nodeType === 1) {
                    if (el.matches ? el.matches(s) : false) { return el; }
                    el = el.parentNode;
                }
                return null;
            };
        }
    } catch (e) {}

    try {
        if (w.NodeList && !NodeList.prototype.forEach) {
            NodeList.prototype.forEach = Array.prototype.forEach;
        }
    } catch (e) {}

    try {
        if (!w.requestAnimationFrame) {
            w.requestAnimationFrame = function (cb) {
                return w.setTimeout(function () { cb(new Date().getTime()); }, 16);
            };
        }
    } catch (e) {}
})(window, document);

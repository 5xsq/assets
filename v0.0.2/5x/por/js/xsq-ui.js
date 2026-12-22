/*!
 * 5XSQ UI interactions (ES5, dependency-free)
 * - Favorite toggle with login prompt, loading state, toast feedback and cross-card sync
 * - Single-instance login / signup / forgot-password modal (fixes duplicate popup windows)
 * - Search form clean-URL submit (fixes blocked search)
 * - Toast helpers + legacy alertBottom override
 */
(function (window, document) {
    'use strict';

    var root = window;
    var XSQ = root.XSQ = root.XSQ || {};
    var REL = (typeof root.relative === 'string') ? root.relative.replace(/\/+$/, '') : '';
    var LOGIN_URL = REL + '/user_ajax.php';
    var FAV_URL = REL + '/5x/ajax/favorite.php';

    var LANG = {
        add: root.lang_favorite_add || 'Add to favorites',
        remove: root.lang_favorite_remove || 'Remove from favorites',
        added: root.lang_favorite_success || 'Video was added to your favorite list!',
        removed: root.lang_unfavorite_success || 'Successfully removed video from favorites!',
        login: root.lang_favorite_login || 'You need to login to favorite videos!',
        exists: root.lang_favorite_exists || 'This video is already in your favorite list!',
        loadError: 'Loading failed, please try again.',
        networkError: 'Network error, please try again.'
    };

    /* ---------------- basic helpers ---------------- */
    function trim(str) {
        return String(str === null || str === undefined ? '' : str).replace(/^\s+|\s+$/g, '');
    }

    function hasClass(el, cls) {
        if (!el) { return false; }
        return (' ' + (el.className || '') + ' ').indexOf(' ' + cls + ' ') !== -1;
    }

    function addClass(el, cls) {
        if (!el || hasClass(el, cls)) { return; }
        el.className = trim((el.className || '') + ' ' + cls);
    }

    function removeClass(el, cls) {
        if (!el) { return; }
        var re = new RegExp('(^|\\s+)' + cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)', 'g');
        el.className = trim((el.className || '').replace(re, ' '));
    }

    function toggleClass(el, cls, state) {
        if (!el) { return; }
        var on = (state === undefined) ? !hasClass(el, cls) : !!state;
        if (on) { addClass(el, cls); } else { removeClass(el, cls); }
    }

    function matchesSelector(el, selector) {
        if (!el || el.nodeType !== 1) { return false; }
        var fn = el.matches || el.msMatchesSelector || el.webkitMatchesSelector || el.mozMatchesSelector || el.oMatchesSelector;
        if (fn) {
            try { return fn.call(el, selector); } catch (e) {}
        }
        var doc = el.document || el.ownerDocument;
        if (!doc) { return false; }
        var nodes = doc.querySelectorAll(selector), i;
        for (i = 0; i < nodes.length; i++) {
            if (nodes[i] === el) { return true; }
        }
        return false;
    }

    function closest(el, selector) {
        var cur = el;
        while (cur && cur.nodeType === 1) {
            if (matchesSelector(cur, selector)) { return cur; }
            cur = cur.parentNode;
        }
        return null;
    }

    function qsa(selector, ctx) {
        return (ctx || document).querySelectorAll(selector);
    }

    function on(el, type, fn, capture) {
        if (!el) { return; }
        if (el.addEventListener) {
            el.addEventListener(type, fn, !!capture);
        } else if (el.attachEvent) {
            el.attachEvent('on' + type, function (e) {
                e = e || root.event;
                e.target = e.target || e.srcElement;
                fn.call(el, e);
            });
        }
    }

    function stopEvent(e) {
        if (!e) { return; }
        if (e.preventDefault) { e.preventDefault(); } else { e.returnValue = false; }
        if (e.stopImmediatePropagation) { e.stopImmediatePropagation(); }
        if (e.stopPropagation) { e.stopPropagation(); } else { e.cancelBubble = true; }
    }

    function isKey(e, code) {
        return (e.keyCode || e.which) === code;
    }

    function parseJson(text) {
        if (!text) { return null; }
        try {
            if (typeof JSON !== 'undefined' && JSON.parse) {
                return JSON.parse(text);
            }
            return (new Function('return (' + text + ');'))();
        } catch (e) {
            return null;
        }
    }

    function createXHR() {
        var xhr = null;
        try {
            xhr = new XMLHttpRequest();
        } catch (e) {
            try { xhr = new ActiveXObject('Microsoft.XMLHTTP'); } catch (e2) { xhr = null; }
        }
        return xhr;
    }

    function request(method, url, body, callback) {
        var xhr = createXHR();
        if (!xhr) {
            callback(false, 0, '');
            return;
        }
        try {
            xhr.open(method, url, true);
            if (method === 'POST') {
                xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded; charset=UTF-8');
            }
            xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
        } catch (e) {
            callback(false, 0, '');
            return;
        }
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) { return; }
            var status = 0;
            try { status = xhr.status; } catch (e) {}
            var text = '';
            try { text = xhr.responseText || ''; } catch (e) {}
            callback(status >= 200 && status < 300, status, text);
        };
        try { xhr.send(body || null); } catch (e) { callback(false, 0, ''); }
    }

    function isLoggedIn() {
        var uid = root.session_uid;
        if (uid === undefined || uid === null) { return false; }
        uid = trim(uid);
        return uid !== '' && uid !== '0';
    }

    /* ---------------- toast ---------------- */
    var toastWrap = null;
    var toastTimerSeed = 0;

    function getToastWrap() {
        if (toastWrap && toastWrap.parentNode) { return toastWrap; }
        toastWrap = document.createElement('div');
        toastWrap.className = 'xsq-toast-wrap';
        toastWrap.setAttribute('aria-live', 'polite');
        toastWrap.setAttribute('aria-atomic', 'true');
        document.body.appendChild(toastWrap);
        return toastWrap;
    }

    function toast(content, type, expire, isHtml) {
        if (!document.body) { return null; }
        var wrap = getToastWrap();
        var box = document.createElement('div');
        var icon = '';
        type = type || 'info';
        if (type === 'success') { icon = '&#10003;'; }
        else if (type === 'error') { icon = '!'; }
        else { icon = 'i'; }

        box.className = 'xsq-toast xsq-toast-' + type;
        box.setAttribute('role', 'alert');
        if (isHtml === false) {
            var iconEl = document.createElement('span');
            iconEl.className = 'xsq-toast-icon';
            iconEl.innerHTML = icon;
            box.appendChild(iconEl);
            var textEl = document.createElement('span');
            textEl.className = 'xsq-toast-text';
            textEl.appendChild(document.createTextNode(String(content)));
            box.appendChild(textEl);
        } else {
            box.innerHTML = '<span class="xsq-toast-icon">' + icon + '</span><span class="xsq-toast-text">' + content + '</span>';
        }
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'xsq-toast-close';
        closeBtn.setAttribute('aria-label', 'Close');
        closeBtn.innerHTML = '&times;';
        box.appendChild(closeBtn);

        (function (item) {
            on(closeBtn, 'click', function (e) {
                stopEvent(e);
                removeToast(item);
            });
        })(box);

        wrap.appendChild(box);

        var ms = (typeof expire === 'number') ? expire : 3200;
        if (ms > 0) {
            var id = ++toastTimerSeed;
            box.setAttribute('data-toast-id', String(id));
            window.setTimeout(function () {
                if (box.getAttribute('data-toast-id') === String(id)) {
                    removeToast(box);
                }
            }, ms);
        }
        return box;
    }

    function removeToast(box) {
        if (!box || !box.parentNode) { return; }
        addClass(box, 'is-hiding');
        window.setTimeout(function () {
            if (box.parentNode) { box.parentNode.removeChild(box); }
        }, 210);
    }

    // 覆盖旧实现，保持调用方式 alertBottom(exp, type, expire) 兼容
    root.alertBottom = function (exp, type, expire) {
        var t = (type === 'error' || type === 'danger') ? 'error' : (type === 'success' ? 'success' : 'info');
        return toast(exp, t, (typeof expire === 'number') ? expire : 4200, true);
    };

    /* ---------------- unified modal ---------------- */
    var modal = {
        overlay: null,
        content: null,
        block: '',
        lastFocus: null,
        pendingToken: 0,
        closing: false
    };

    function createModal() {
        if (modal.overlay) { return modal.overlay; }
        var overlay = document.createElement('div');
        overlay.className = 'xsq-modal-overlay';
        overlay.setAttribute('role', 'presentation');

        var dialog = document.createElement('div');
        dialog.className = 'xsq-modal-dialog';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-label', 'Login / Sign up');

        var content = document.createElement('div');
        content.className = 'xsq-modal-content';
        content.innerHTML = '<div class="xsq-modal-loader">Loading...</div>';

        dialog.appendChild(content);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        on(overlay, 'click', function (e) {
            if ((e.target || e.srcElement) === overlay) {
                stopEvent(e);
                closeModal();
            }
        });
        on(content, 'click', function (e) {
            var closer = closest(e.target || e.srcElement, '[data-dismiss="modal"], .xsq-modal-close');
            if (closer) {
                stopEvent(e);
                closeModal();
            }
        });

        modal.overlay = overlay;
        modal.content = content;
        return overlay;
    }

    function removeLegacyPopups() {
        var nodes = qsa('body > .modal-appended');
        var i;
        for (i = 0; i < nodes.length; i++) {
            if (nodes[i].parentNode) { nodes[i].parentNode.removeChild(nodes[i]); }
        }
    }

    function runScripts(container) {
        if (!container) { return; }
        var scripts = container.getElementsByTagName('script');
        var list = [];
        var i;
        for (i = 0; i < scripts.length; i++) { list.push(scripts[i]); }
        for (i = 0; i < list.length; i++) {
            var old = list[i];
            var s = document.createElement('script');
            s.type = 'text/javascript';
            if (old.src) {
                s.src = old.src;
                s.async = false;
                (document.head || document.getElementsByTagName('head')[0] || document.body).appendChild(s);
            } else {
                s.text = old.text || old.textContent || old.innerHTML || '';
                (document.head || document.getElementsByTagName('head')[0] || document.body).appendChild(s);
                if (s.parentNode) { s.parentNode.removeChild(s); }
            }
        }
    }

    function showModalOverlay() {
        createModal();
        modal.overlay.style.display = 'flex';
        removeClass(modal.overlay, 'xsq-modal-closing');
        addClass(document.body, 'xsq-modal-open');
    }

    function closeModal() {
        if (!modal.overlay || modal.closing) { return; }
        modal.closing = true;
        modal.pendingToken++;
        addClass(modal.overlay, 'xsq-modal-closing');
        var overlay = modal.overlay;
        window.setTimeout(function () {
            if (overlay && overlay.parentNode) { overlay.parentNode.removeChild(overlay); }
            if (modal.overlay === overlay) {
                modal.overlay = null;
                modal.content = null;
                modal.block = '';
            }
            removeClass(document.body, 'xsq-modal-open');
            modal.closing = false;
            if (modal.lastFocus && modal.lastFocus.focus) {
                try { modal.lastFocus.focus(); } catch (e) {}
            }
        }, 180);
    }

    function showModalError(message) {
        if (!modal.content) { return; }
        modal.content.innerHTML = '<div class="wrap-form"><div class="xsq-modal-loader" style="min-height:120px;">' +
            (message || LANG.loadError) + '</div><div class="form-row" style="text-align:center;">' +
            '<button type="button" class="btn xsq-modal-close" style="display:inline-block;">Close</button></div></div>';
    }

    function openModal(block, options) {
        options = options || {};
        block = trim(block || 'logon_login');
        if (!document.body) { return; }

        removeLegacyPopups();
        if (!modal.overlay) { modal.lastFocus = document.activeElement; }
        createModal();
        modal.closing = false;
        addClass(document.body, 'xsq-modal-open');
        showModalOverlay();

        var blockId = block.split('&')[0];
        var extra = block.indexOf('&') !== -1 ? block.substring(block.indexOf('&') + 1) : '';
        var token = ++modal.pendingToken;
        modal.block = block;

        var hint = options.hint || '';
        if (!hint && extra.indexOf('error=only_for_members') !== -1) {
            hint = LANG.login;
        }

        modal.content.innerHTML = '<div class="xsq-modal-loader">Loading...</div>';
        if (hint) {
            var hintEl = document.createElement('div');
            hintEl.className = 'xsq-modal-hint';
            hintEl.appendChild(document.createTextNode(hint));
            modal.content.insertBefore(hintEl, modal.content.firstChild);
        }

        var url = LOGIN_URL + '?mode=async&function=get_block&global=true&block_id=' + encodeURIComponent(blockId) + (extra ? '&' + extra : '') + '&_=' + (new Date().getTime());
        request('GET', url, null, function (ok, status, text) {
            if (token !== modal.pendingToken || !modal.content) { return; }
            if (!ok || !trim(text)) {
                showModalError(LANG.loadError);
                return;
            }
            modal.content.innerHTML = text;
            if (hint) {
                var hint2 = document.createElement('div');
                hint2.className = 'xsq-modal-hint';
                hint2.appendChild(document.createTextNode(hint));
                modal.content.insertBefore(hint2, modal.content.firstChild);
            }
            // 弹窗内的登录表单补上当前页地址，登录成功后返回原页面
            var loginForm = modal.content.querySelector('form#login_form, form[name="login_form"]');
            if (loginForm) {
                var curInput = loginForm.querySelector('input[name="current_url"]');
                if (!curInput) {
                    curInput = document.createElement('input');
                    curInput.type = 'hidden';
                    curInput.name = 'current_url';
                    loginForm.appendChild(curInput);
                }
                curInput.value = (window.location.pathname || '/') + (window.location.search || '');
            }
            runScripts(modal.content);

            // 聚焦第一个可输入控件
            var focusEl = modal.content.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea');
            if (focusEl && focusEl.focus) {
                window.setTimeout(function () {
                    try { focusEl.focus(); } catch (e) {}
                }, 40);
            }
        });
    }

    XSQ.openLogin = function (extra, hint) {
        openModal('logon_login' + (extra ? '&' + extra : ''), { hint: hint || '' });
    };
    XSQ.closeModal = closeModal;

    /* ---------------- favorite ---------------- */
    var favBusy = {};

    function setFavLoading(el, loading) {
        if (!el) { return; }
        toggleClass(el, 'is-loading', loading);
        if (loading) {
            el.setAttribute('aria-busy', 'true');
        } else {
            el.removeAttribute('aria-busy');
        }
    }

    function updateFavElement(el, favorited) {
        if (!el) { return; }
        var isRemove = hasClass(el, 'js-remove-fav');
        var label = favorited ? LANG.remove : LANG.add;
        var parent = el.parentNode;
        var hasPair = false;
        if (parent) {
            var pairs = parent.querySelectorAll ? parent.querySelectorAll('.js-add-fav, .js-remove-fav') : [];
            if (pairs.length > 1) {
                hasPair = true;
            } else {
                var all = parent.getElementsByTagName('*');
                for (var i = 0; i < all.length; i++) {
                    if (all[i] !== el && (hasClass(all[i], 'js-add-fav') || hasClass(all[i], 'js-remove-fav'))) {
                        hasPair = true;
                        break;
                    }
                }
            }
        }
        if (isRemove) {
            toggleClass(el, 'hidden', !favorited);
            toggleClass(el, 'active', favorited);
        } else if (hasPair) {
            toggleClass(el, 'hidden', favorited);
            toggleClass(el, 'active', favorited);
        } else {
            toggleClass(el, 'is-favorited', favorited);
        }

        el.setAttribute('aria-pressed', favorited ? 'true' : 'false');
        el.setAttribute('aria-label', label);
        el.setAttribute('title', label);
        if (el.getAttribute('data-original-title') !== null) {
            el.setAttribute('data-original-title', label);
        }
        if (root.jQuery) {
            try {
                var $el = root.jQuery(el);
                if ($el.data('bs.tooltip')) { $el.tooltip('fixTitle'); }
            } catch (e) {}
        }
    }

    function syncFavUI(videoId, favorited) {
        if (!videoId) { return; }
        var selector = '.js-add-fav[data-id="' + videoId + '"], .js-remove-fav[data-id="' + videoId + '"]';
        var nodes = qsa(selector);
        var i;
        for (i = 0; i < nodes.length; i++) {
            updateFavElement(nodes[i], favorited);
            if (favorited) {
                addClass(nodes[i], 'xsq-pop');
                (function (node) {
                    window.setTimeout(function () { removeClass(node, 'xsq-pop'); }, 320);
                })(nodes[i]);
            }
        }
    }

    function showFavFeedback(message, type) {
        var rf = qsa('.result-fav');
        var i;
        for (i = 0; i < rf.length; i++) {
            rf[i].innerHTML = message;
            addClass(rf[i], 'show');
            (function (node) {
                window.setTimeout(function () { removeClass(node, 'show'); }, 2600);
            })(rf[i]);
        }
        if (message) {
            toast(message, type || 'success', 2800, true);
        }
    }

    function toggleFavorite(el) {
        if (!el) { return; }
        var id = el.getAttribute('data-id');
        if (!id) {
            var parentHolder = closest(el, '[data-id]');
            if (parentHolder) { id = parentHolder.getAttribute('data-id'); }
        }
        id = trim(id);
        if (!/^\d+$/.test(id) || id === '0') { return; }

        if (!isLoggedIn()) {
            openModal('logon_login&error=only_for_members', { hint: LANG.login });
            return;
        }

        if (favBusy[id]) { return; }
        favBusy[id] = true;

        var isRemove = hasClass(el, 'js-remove-fav') || hasClass(el, 'is-favorited');
        var action = isRemove ? 'delete_from_favourites' : 'add_to_favourites';
        setFavLoading(el, true);

        // 同步给同 ID 的按钮也显示 loading
        var loadingNodes = qsa('.js-add-fav[data-id="' + id + '"], .js-remove-fav[data-id="' + id + '"]');
        var i;
        for (i = 0; i < loadingNodes.length; i++) { addClass(loadingNodes[i], 'is-loading'); }

        var body = 'mode=async&format=json&action=' + action + '&video_id=' + encodeURIComponent(id);
        // 保留原有 data-addparams 兼容性
        var addParams = el.getAttribute('data-addparams');
        if (addParams) {
            body += '&' + addParams.replace(/^&/, '');
        }

        request('POST', FAV_URL, body, function (ok, status, text) {
            favBusy[id] = false;
            for (i = 0; i < loadingNodes.length; i++) { removeClass(loadingNodes[i], 'is-loading'); }
            setFavLoading(el, false);

            var res = parseJson(text);
            if (!res) {
                toast(LANG.networkError, 'error', 3200, false);
                return;
            }

            var outerStatus = res.status;
            if (outerStatus === 'login') {
                openModal('logon_login&error=only_for_members', { hint: LANG.login });
                return;
            }

            var data = res.data || {};
            var success = (outerStatus === 'success' || outerStatus === 1 || outerStatus === '1' || data.status === 1);
            var favorited = (typeof data.favorited !== 'undefined') ? !!data.favorited :
                ((typeof res.favorited !== 'undefined') ? !!res.favorited : !isRemove);
            var msg = data.msg || res.msg || (success ? (favorited ? LANG.added : LANG.removed) : LANG.networkError);

            if (!success) {
                toast(msg, 'error', 3200, true);
                return;
            }

            syncFavUI(id, favorited);
            showFavFeedback(msg, 'success');
        });
    }

    function initFavoriteStates() {
        var nodes = qsa('.js-add-fav, .js-remove-fav');
        var i, el, favorited, parent, pairs, hasPair, label;
        for (i = 0; i < nodes.length; i++) {
            el = nodes[i];
            el.setAttribute('role', 'button');
            if (!el.getAttribute('tabindex')) { el.setAttribute('tabindex', '0'); }

            if (hasClass(el, 'js-remove-fav')) {
                favorited = !hasClass(el, 'hidden');
            } else {
                favorited = hasClass(el, 'hidden') || hasClass(el, 'is-favorited');
                // 旧模板只有单个 .js-add-fav 时，已收藏状态原本会永久 hidden；
                // 这里恢复显示并用 is-favorited 表示已收藏，点击即可取消收藏。
                parent = el.parentNode;
                hasPair = false;
                if (parent && parent.querySelectorAll) {
                    pairs = parent.querySelectorAll('.js-add-fav, .js-remove-fav');
                    hasPair = pairs.length > 1;
                }
                if (favorited && !hasPair) {
                    removeClass(el, 'hidden');
                    addClass(el, 'is-favorited');
                }
            }
            label = favorited ? LANG.remove : LANG.add;
            el.setAttribute('aria-pressed', favorited ? 'true' : 'false');
            if (!el.getAttribute('aria-label')) { el.setAttribute('aria-label', label); }
            if (!el.getAttribute('title')) { el.setAttribute('title', label); }
            if (el.getAttribute('data-original-title') !== null) {
                el.setAttribute('data-original-title', label);
            }
        }
    }

    /* ---------------- global delegated events ---------------- */
    function handleSearchSubmit(e, form) {
        var input = form.querySelector('input[name="search_query"], input[type="search"]');
        var value = input ? trim(input.value) : '';
        if (!value) {
            stopEvent(e);
            if (input && input.focus) { input.focus(); }
            return;
        }
        stopEvent(e);
        var action = form.getAttribute('action') || '/search/videos';
        var basePath = action.split('?')[0].replace(/\/+$/, '');
        var query = value.replace(/\//g, ' ').toLowerCase();
        var url = basePath + '/' + encodeURIComponent(query).replace(/%20/g, '+') + '/';
        window.location.href = url;
    }

    function bindGlobalEvents() {
        on(document, 'click', function (e) {
            var target = e.target || e.srcElement;
            if (!target) { return; }

            var fav = closest(target, '.js-add-fav, .js-remove-fav');
            if (fav) {
                stopEvent(e);
                toggleFavorite(fav);
                return;
            }

            var popup = closest(target, '.btn-popup');
            if (popup) {
                stopEvent(e);
                var block = popup.getAttribute('data-block') || 'logon_login&error=only_for_members';
                var inModal = modal.overlay && modal.content && modal.overlay.contains ?
                    modal.overlay.contains(popup) : false;
                var hint = '';
                if (block.indexOf('error=only_for_members') !== -1) { hint = LANG.login; }
                openModal(block, { replace: popup.getAttribute('data-replace') === 'true' || inModal, hint: hint });
                return;
            }

            if (modal.overlay && modal.content && modal.overlay.contains && modal.overlay.contains(target)) {
                var closer = closest(target, '[data-dismiss="modal"], .xsq-modal-close');
                if (closer) {
                    stopEvent(e);
                    closeModal();
                    return;
                }
            }
        }, true);

        on(document, 'keydown', function (e) {
            var target = e.target || e.srcElement;
            if (isKey(e, 27) && modal.overlay) {
                stopEvent(e);
                closeModal();
                return;
            }
            if (isKey(e, 13) || isKey(e, 32)) {
                var fav = closest(target, '.js-add-fav, .js-remove-fav');
                if (fav && fav.getAttribute('role') === 'button') {
                    stopEvent(e);
                    toggleFavorite(fav);
                }
            }
            if (isKey(e, 9) && modal.overlay && modal.content) {
                // 简单焦点循环，防止 Tab 跑到遮罩后的页面
                var focusable = modal.content.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select, textarea');
                if (!focusable.length) { return; }
                var first = focusable[0];
                var last = focusable[focusable.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    stopEvent(e);
                    try { last.focus(); } catch (err) {}
                } else if (!e.shiftKey && document.activeElement === last) {
                    stopEvent(e);
                    try { first.focus(); } catch (err) {}
                }
            }
        }, true);

        on(document, 'submit', function (e) {
            var form = e.target || e.srcElement;
            if (!form || form.nodeName !== 'FORM') { return; }
            if (hasClass(form, 'js-search-form')) {
                handleSearchSubmit(e, form);
                return;
            }
            // 弹窗表单提交：只加视觉 loading，不禁用按钮（保留 submit_login 等字段）
            if (modal.overlay && modal.content && modal.overlay.contains && modal.overlay.contains(form)) {
                var btn = form.querySelector('button[type="submit"], input[type="submit"]');
                if (btn ? hasClass(btn, 'is-loading') : false) {
                    stopEvent(e);
                    return;
                }
                if (btn) {
                    addClass(btn, 'is-loading');
                    btn.setAttribute('aria-busy', 'true');
                    window.setTimeout(function () {
                        removeClass(btn, 'is-loading');
                        btn.removeAttribute('aria-busy');
                    }, 8000);
                }
            }
        }, true);
    }

    function init() {
        bindGlobalEvents();
        initFavoriteStates();
        // 加载更多/相关视频等 AJAX 插入的新内容，自动恢复收藏按钮状态
        if (root.jQuery) {
            try {
                root.jQuery(document).ajaxComplete(function () {
                    window.setTimeout(initFavoriteStates, 60);
                });
            } catch (e) {}
        }
    }

    if (document.readyState === 'loading') {
        on(document, 'DOMContentLoaded', init);
    } else {
        init();
    }
})(window, document);

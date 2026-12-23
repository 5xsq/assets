/*!
 * 5XSQ UI enhancements
 * - 收藏按钮交互：添加/取消收藏、加载状态、操作提示、同页多卡片同步
 * - 登录/注册弹窗统一管理：同一时间只允许存在一个弹窗
 * - 使用 ES5 语法，兼容主流新老浏览器（配合 jQuery 1.9+ / 3.x）
 */
(function (window, document) {
    'use strict';

    var LOGIN_DEFAULT_BLOCK = 'logon_login&error=only_for_members';
    var FAV_ENDPOINT = '/5x/ajax/favorite.php';

    function hasClass(el, cls) {
        if (!el || !el.className || typeof el.className !== 'string') {
            return false;
        }
        return (' ' + el.className + ' ').indexOf(' ' + cls + ' ') > -1;
    }

    function addClass(el, cls) {
        if (!el || hasClass(el, cls)) {
            return;
        }
        el.className = (el.className ? el.className + ' ' : '') + cls;
    }

    function removeClass(el, cls) {
        if (!el || !el.className || typeof el.className !== 'string') {
            return;
        }
        var value = (' ' + el.className + ' ').replace(new RegExp(' ' + cls + ' ', 'g'), ' ');
        el.className = value.replace(/^\s+|\s+$/g, '');
    }

    function trim(value) {
        return String(value === null || typeof value === 'undefined' ? '' : value).replace(/^\s+|\s+$/g, '');
    }

    function getLang() {
        var lang = window.xsq_lang && typeof window.xsq_lang === 'object' ? window.xsq_lang : {};
        return {
            added: lang.fav_added || 'Added to favorites!',
            removed: lang.fav_removed || 'Removed from favorites!',
            exists: lang.fav_exists || 'Already in your favorite list!',
            login: lang.fav_login || 'Please login first.',
            error: lang.error || 'Error',
            loading: lang.loading || 'Loading...'
        };
    }

    function isLoggedIn() {
        if (typeof window.session_uid !== 'undefined') {
            var uid = String(window.session_uid);
            return uid !== '' && uid !== '0' && uid !== 'null' && uid !== 'undefined';
        }
        return !document.querySelector('.js__login');
    }

    function createXHR() {
        var xhr = null;
        if (window.XMLHttpRequest) {
            xhr = new window.XMLHttpRequest();
        } else if (window.ActiveXObject) {
            try {
                xhr = new window.ActiveXObject('Microsoft.XMLHTTP');
            } catch (e) {
                xhr = null;
            }
        }
        return xhr;
    }

    function parseJSON(text) {
        if (!text) {
            return null;
        }
        if (window.JSON && typeof window.JSON.parse === 'function') {
            try {
                return window.JSON.parse(text);
            } catch (e) {
                return null;
            }
        }
        try {
            /* jshint evil:true */
            return eval('(' + text + ')');
        } catch (e2) {
            return null;
        }
    }

    function escapeHTML(text) {
        return String(text === null || typeof text === 'undefined' ? '' : text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function toast(message, type) {
        if (!message) {
            return;
        }
        var box = document.getElementById('alerts_bottom');
        if (!box) {
            box = document.createElement('div');
            box.id = 'alerts_bottom';
            document.body.appendChild(box);
        }

        var el = document.createElement('div');
        el.className = 'alert xsq-alert alert-dismissible fade show ' +
            (type === 'error' ? 'alert-danger xsq-alert-danger' : 'alert-success xsq-alert-success');
        el.setAttribute('role', 'alert');

        var span = document.createElement('span');
        span.className = 'xsq-alert-msg';
        span.appendChild(document.createTextNode(String(message)));
        el.appendChild(span);

        var close = document.createElement('button');
        close.type = 'button';
        close.className = 'close';
        close.setAttribute('aria-label', 'Close');
        close.innerHTML = '<span aria-hidden="true">&times;</span>';
        close.onclick = function () {
            if (el.parentNode) {
                el.parentNode.removeChild(el);
            }
        };
        el.appendChild(close);

        box.insertBefore(el, box.firstChild);

        window.setTimeout(function () {
            if (el.parentNode) {
                el.parentNode.removeChild(el);
            }
        }, 5000);
    }

    /* ---------------------------------------------------------------------
     * 登录/注册弹窗
     * ------------------------------------------------------------------- */

    function getModals() {
        return document.querySelectorAll('.modal-appended');
    }

    function getSingleModal() {
        var list = getModals();
        if (!list || !list.length) {
            return null;
        }
        // 清理意外重复的弹窗，保证同一时间只剩一个
        for (var i = list.length - 1; i > 0; i--) {
            if (list[i].parentNode) {
                list[i].parentNode.removeChild(list[i]);
            }
        }
        return list[0];
    }

    function hasBootstrapModal() {
        return !!(window.jQuery && window.jQuery.fn && window.jQuery.fn.modal);
    }

    function findClosestModal(node) {
        while (node && node !== document) {
            if (node.className && typeof node.className === 'string' && hasClass(node, 'modal-appended')) {
                return node;
            }
            node = node.parentNode;
        }
        return null;
    }

    function getBackdrop() {
        return document.getElementById('xsqModalBackdrop');
    }

    function removeBackdrop() {
        var backdrop = getBackdrop();
        if (backdrop && backdrop.parentNode) {
            backdrop.parentNode.removeChild(backdrop);
        }
    }

    function showModal(modal) {
        if (!modal) {
            return;
        }
        modal.setAttribute('data-xsq-open', '1');
        if (hasBootstrapModal()) {
            try {
                window.jQuery(modal).modal('show');
                return;
            } catch (e) {
                // 继续使用原生降级方案
            }
        }
        modal.style.display = 'block';
        modal.setAttribute('aria-hidden', 'false');
        addClass(modal, 'in');

        if (!getBackdrop()) {
            var backdrop = document.createElement('div');
            backdrop.id = 'xsqModalBackdrop';
            backdrop.className = 'modal-backdrop fade in';
            backdrop.onclick = function () {
                hideModal(modal);
            };
            document.body.appendChild(backdrop);
        }
        addClass(document.body, 'modal-open');
    }

    function hideModal(modal) {
        if (!modal) {
            return;
        }
        modal.setAttribute('data-xsq-open', '0');
        if (hasBootstrapModal()) {
            try {
                window.jQuery(modal).modal('hide');
                return;
            } catch (e) {
                // 继续使用原生降级方案
            }
        }
        modal.style.display = 'none';
        modal.setAttribute('aria-hidden', 'true');
        removeClass(modal, 'in');
        removeBackdrop();
        removeClass(document.body, 'modal-open');
    }

    function runScripts(root) {
        if (!root) {
            return;
        }
        var scripts = root.getElementsByTagName('script');
        var list = [];
        for (var i = 0; i < scripts.length; i++) {
            list.push(scripts[i]);
        }
        for (var j = 0; j < list.length; j++) {
            var old = list[j];
            var script = document.createElement('script');
            if (old.src) {
                script.src = old.src;
            } else {
                script.text = old.text || old.textContent || old.innerHTML || '';
            }
            if (old.parentNode) {
                old.parentNode.replaceChild(script, old);
            }
        }
    }

    function setModalContent(modal, html) {
        var content = modal.querySelector('.modal-content');
        if (!content) {
            content = document.createElement('div');
            content.className = 'modal-content';
            modal.appendChild(content);
        }
        content.innerHTML = html;
        return content;
    }

    function setFormCurrentUrl(root) {
        if (!root) {
            return;
        }
        var path = window.location.pathname || '/';
        if (/signup|login/i.test(path) || path.indexOf('/user_ajax.php') === 0) {
            path = '/';
        }
        var inputs = root.getElementsByTagName('input');
        for (var i = 0; i < inputs.length; i++) {
            if (inputs[i].name === 'current_url') {
                inputs[i].value = path;
            }
        }
    }

    function loadModalBlock(modal, block) {
        var lang = getLang();
        var content = modal.querySelector('.modal-content');
        if (!content) {
            content = document.createElement('div');
            content.className = 'modal-content';
            modal.appendChild(content);
        }

        content.innerHTML = '<div class="loader">' + escapeHTML(lang.loading) + '</div>';

        var xhr = createXHR();
        if (!xhr) {
            content.innerHTML = '<div class="xsq-alert xsq-alert-danger">' + escapeHTML(lang.error) + '</div>';
            return;
        }

        var url = '/user_ajax.php?mode=async&function=get_block&global=true&block_id=' + block;
        xhr.open('GET', url, true);
        xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) {
                return;
            }
            if (xhr.status >= 200 && xhr.status < 300 && xhr.responseText) {
                var wrapper = setModalContent(modal, xhr.responseText);
                setFormCurrentUrl(wrapper);
                runScripts(wrapper);
            } else {
                content.innerHTML = '<div class="wrap-form"><div class="xsq-alert xsq-alert-danger">' +
                    escapeHTML(lang.error) + '</div></div>';
            }
        };
        xhr.send(null);
    }

    function openPopup(el) {
        var block = LOGIN_DEFAULT_BLOCK;
        var replace = false;

        if (el && el.getAttribute) {
            var dataBlock = el.getAttribute('data-block');
            if (dataBlock) {
                block = dataBlock;
            }
            replace = el.getAttribute('data-replace') === 'true';
        }

        var modal = getSingleModal();

        if (modal) {
            var currentBlock = modal.getAttribute('data-block') || '';
            var isVisible = modal.getAttribute('data-xsq-open') === '1';

            // 已经打开同一个表单时，不再重复请求，直接保持当前弹窗
            if (isVisible && currentBlock === block && !replace) {
                showModal(modal);
                return false;
            }

            modal.setAttribute('data-block', block);
            loadModalBlock(modal, block);
            showModal(modal);
            return false;
        }

        modal = document.createElement('div');
        modal.className = 'modal modal-appended fade';
        modal.setAttribute('tabindex', '-1');
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-hidden', 'true');
        modal.setAttribute('data-block', block);
        modal.innerHTML = '<div class="modal-dialog"><div class="modal-content"><div class="loader">' +
            escapeHTML(getLang().loading) + '</div></div></div>';
        document.body.appendChild(modal);

        if (hasBootstrapModal()) {
            window.jQuery(modal).on('hidden.bs.modal', function () {
                modal.setAttribute('data-xsq-open', '0');
                modal.style.display = 'none';
                modal.setAttribute('aria-hidden', 'true');
                removeClass(modal, 'in');
                removeClass(document.body, 'modal-open');
            });
        }

        loadModalBlock(modal, block);
        showModal(modal);
        return false;
    }

    /* ---------------------------------------------------------------------
     * 收藏按钮
     * ------------------------------------------------------------------- */

    function findSibling(el, cls) {
        var parent = el && el.parentNode;
        if (!parent) {
            return null;
        }
        var children = parent.children || parent.childNodes;
        for (var i = 0; i < children.length; i++) {
            var child = children[i];
            if (child !== el && child.nodeType === 1 && hasClass(child, cls)) {
                return child;
            }
        }
        return null;
    }

    function getFavoriteNodes(videoId) {
        if (!videoId) {
            return [];
        }
        var nodes = document.querySelectorAll(
            '.js-add-fav[data-id="' + videoId + '"], .js-remove-fav[data-id="' + videoId + '"], .add-favorite[data-id="' + videoId + '"]'
        );
        var result = [];
        for (var i = 0; i < nodes.length; i++) {
            result.push(nodes[i]);
        }
        return result;
    }

    function setFavoriteLoading(videoId, loading) {
        var nodes = getFavoriteNodes(videoId);
        for (var i = 0; i < nodes.length; i++) {
            if (loading) {
                nodes[i].setAttribute('data-loading', '1');
                addClass(nodes[i], 'is-loading');
            } else {
                nodes[i].removeAttribute('data-loading');
                removeClass(nodes[i], 'is-loading');
            }
        }
    }

    function updateFavoriteUI(videoId, isFavourite) {
        var nodes = getFavoriteNodes(videoId);
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            var isCard = hasClass(el, 'add-favorite');
            var isRemoveBtn = hasClass(el, 'js-remove-fav');

            if (isRemoveBtn) {
                if (isFavourite) {
                    removeClass(el, 'hidden');
                    addClass(el, 'active');
                } else {
                    addClass(el, 'hidden');
                    removeClass(el, 'active');
                }
                continue;
            }

            if (isCard) {
                removeClass(el, 'hidden');
                if (isFavourite) {
                    addClass(el, 'active');
                } else {
                    removeClass(el, 'active');
                }
                continue;
            }

            var siblingRemove = findSibling(el, 'js-remove-fav');
            if (siblingRemove) {
                if (isFavourite) {
                    addClass(el, 'hidden');
                    removeClass(el, 'active');
                } else {
                    removeClass(el, 'hidden');
                    removeClass(el, 'active');
                }
            } else {
                removeClass(el, 'hidden');
                if (isFavourite) {
                    addClass(el, 'active');
                } else {
                    removeClass(el, 'active');
                }
            }
        }
    }

    function handleFavorite(el) {
        if (!el) {
            return false;
        }

        if (!isLoggedIn()) {
            openPopup(null);
            return false;
        }

        if (el.getAttribute('data-loading') === '1') {
            return false;
        }

        var videoId = el.getAttribute('data-id') || el.getAttribute('data-vid') || '';
        videoId = trim(videoId);
        if (!videoId) {
            return false;
        }

        var isCard = hasClass(el, 'add-favorite');
        var removeMode = false;

        if (hasClass(el, 'js-remove-fav')) {
            removeMode = true;
        } else if (isCard) {
            removeMode = hasClass(el, 'active') || hasClass(el, 'hidden');
        } else {
            var siblingRemove = findSibling(el, 'js-remove-fav');
            if (siblingRemove) {
                removeMode = !hasClass(siblingRemove, 'hidden');
            } else {
                removeMode = hasClass(el, 'active') || hasClass(el, 'hidden');
            }
        }

        var action = removeMode ? 'delete_from_favourites' : 'add_to_favourites';
        var lang = getLang();

        var xhr = createXHR();
        if (!xhr) {
            toast(lang.error, 'error');
            return false;
        }

        setFavoriteLoading(videoId, true);

        xhr.open('POST', FAV_ENDPOINT, true);
        xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded; charset=UTF-8');
        xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) {
                return;
            }
            setFavoriteLoading(videoId, false);

            if (xhr.status < 200 || xhr.status >= 300) {
                toast(lang.error, 'error');
                return;
            }

            var data = parseJSON(xhr.responseText);
            if (!data) {
                toast(lang.error, 'error');
                return;
            }

            if (data.status === 'success') {
                var isFavourite = !!data.is_favourite;
                updateFavoriteUI(videoId, isFavourite);
                var message = data.msg || (isFavourite ? lang.added : lang.removed);
                toast(message, 'success');
            } else if (data.action === 'login') {
                toast(data.msg || lang.login, 'error');
                openPopup(null);
            } else {
                toast(data.msg || lang.error, 'error');
            }
        };

        var body = 'mode=async&format=json&action=' + encodeURIComponent(action) +
            '&video_id=' + encodeURIComponent(videoId);
        xhr.send(body);

        return false;
    }

    function initFavorites() {
        var nodes = document.querySelectorAll('.js-add-fav, .js-remove-fav, .add-favorite[data-id]');
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            if (!el.getAttribute('role')) {
                el.setAttribute('role', 'button');
            }
            if (!el.getAttribute('tabindex')) {
                el.setAttribute('tabindex', '0');
            }
            if (!el.getAttribute('aria-label')) {
                el.setAttribute('aria-label', el.getAttribute('data-original-title') || 'Favorite');
            }

            // 服务端已收藏时渲染为 hidden，这里转为可点击的 active 状态
            if (hasClass(el, 'add-favorite') && hasClass(el, 'hidden')) {
                removeClass(el, 'hidden');
                addClass(el, 'active');
            } else if (hasClass(el, 'js-add-fav') && hasClass(el, 'hidden') && !findSibling(el, 'js-remove-fav')) {
                removeClass(el, 'hidden');
                addClass(el, 'active');
            }
        }
    }

    /* ---------------------------------------------------------------------
     * 全局事件（弹窗关闭、键盘操作）
     * ------------------------------------------------------------------- */

    function onDocumentClick(event) {
        // Bootstrap 弹窗插件可用时，关闭按钮/遮罩点击由 Bootstrap 自行处理
        if (hasBootstrapModal()) {
            return;
        }

        var target = event.target || event.srcElement;
        var node = target;

        while (node && node !== document) {
            if (node.nodeType === 1 && node.getAttribute && node.getAttribute('data-dismiss') === 'modal') {
                var modal = findClosestModal(node);
                if (modal) {
                    hideModal(modal);
                }
                return;
            }
            node = node.parentNode;
        }

        if (target && target.id === 'xsqModalBackdrop') {
            var visible = getSingleModal();
            if (visible) {
                hideModal(visible);
            }
        }
    }

    function onDocumentKeyDown(event) {
        var key = event.keyCode || event.which;
        if (key === 27) {
            var modal = getSingleModal();
            if (modal) {
                hideModal(modal);
            }
            return;
        }

        if (key === 13 || key === 32) {
            var target = event.target || event.srcElement;
            if (!target || target.nodeType !== 1) {
                return;
            }
            if (hasClass(target, 'add-favorite') || hasClass(target, 'js-add-fav') || hasClass(target, 'js-remove-fav')) {
                if (event.preventDefault) {
                    event.preventDefault();
                }
                handleFavorite(target);
            }
        }
    }

    window.xsqToast = toast;
    window.xsqOpenPopup = function (el) {
        return openPopup(el);
    };
    window.xsqHandleFavorite = function (el) {
        return handleFavorite(el);
    };

    function ready(fn) {
        if (document.readyState === 'complete' || document.readyState === 'interactive') {
            window.setTimeout(fn, 0);
        } else if (document.addEventListener) {
            document.addEventListener('DOMContentLoaded', fn, false);
        } else if (window.attachEvent) {
            window.attachEvent('onreadystatechange', function () {
                if (document.readyState === 'complete') {
                    fn();
                }
            });
        } else {
            window.onload = fn;
        }
    }

    ready(function () {
        initFavorites();
        if (document.addEventListener) {
            document.addEventListener('click', onDocumentClick, false);
            document.addEventListener('keydown', onDocumentKeyDown, false);
        }
    });

})(window, document);

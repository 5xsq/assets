/*! xsq comment security & captcha fix (ES5)
 * - 为视频评论/回复增加本地图形验证码（/captcha.php?action=new）
 * - 修复 PC/移动端重复 ID 导致读取错输入框的问题
 * - 所有评论/回复提交均要求验证码，失败/成功后自动刷新
 */
(function (window, document) {
    'use strict';
    if (!window.jQuery) {
        return;
    }
    var $ = window.jQuery;
    var captchaSeq = 0;

    function baseUrl() {
        if (typeof window.base_url !== 'undefined' && window.base_url !== null) {
            return String(window.base_url);
        }
        return '';
    }

    function getScope($btn) {
        var $scope = $btn.closest('.comment-send');
        if (!$scope.length) {
            $scope = $btn.closest('.comments-section');
        }
        if (!$scope.length) {
            $scope = $btn.closest('.block');
        }
        if (!$scope.length) {
            $scope = $(document);
        }
        return $scope;
    }

    function getCommentInput($scope) {
        var $input = $scope.find('textarea[id="comments_input"]').filter(':visible').first();
        if (!$input.length) {
            $input = $scope.find('textarea[id="comments_input"]').first();
        }
        return $input;
    }

    function showCaptchaError($box, msg) {
        var $msg = $box.find('.xsq-captcha-msg');
        if ($msg.length) {
            $msg.text(msg).show();
        }
    }

    function clearCaptchaError($box) {
        var $msg = $box.find('.xsq-captcha-msg');
        if ($msg.length) {
            $msg.hide().text('');
        }
    }

    function loadCaptcha($box) {
        if (!$box || !$box.length) {
            return;
        }
        var url = baseUrl() + '/captcha.php?action=new&_=' + (new Date()).getTime() + '_' + Math.floor(Math.random() * 100000);
        clearCaptchaError($box);
        $.ajax({
            url: url,
            dataType: 'json',
            cache: false,
            success: function (res) {
                if (res && res.id && res.image) {
                    $box.find('.xsq-captcha-img').attr('src', res.image);
                    $box.find('input[name="captcha_id"]').val(res.id);
                    $box.find('input[name="captcha_code"]').val('');
                    clearCaptchaError($box);
                } else {
                    $box.find('input[name="captcha_id"]').val('');
                    showCaptchaError($box, '验证码加载失败，请点击“换一张”重试');
                }
            },
            error: function () {
                $box.find('input[name="captcha_id"]').val('');
                showCaptchaError($box, '验证码加载失败，请点击“换一张”重试');
            }
        });
    }

    function initCaptcha($container) {
        if (!$container || !$container.length) {
            return $();
        }
        var $existing = $container.find('.xsq-comment-captcha').first();
        if ($existing.length) {
            return $existing;
        }
        captchaSeq++;
        var $box = $(
            '<div class="form-row xsq-comment-captcha" id="xsq_comment_captcha_' + captchaSeq + '">' +
            '<div class="xsq-captcha-inner">' +
            '<img class="xsq-captcha-img" src="" alt="验证码" title="点击刷新验证码" />' +
            '<input type="text" class="finp xsq-captcha-input" name="captcha_code" maxlength="8" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="请输入验证码" style="text-transform:uppercase;" />' +
            '<input type="hidden" name="captcha_id" value="" />' +
            '<a href="javascript:;" class="xsq-captcha-refresh">换一张</a>' +
            '</div>' +
            '<div class="xsq-captcha-msg field-error failure" style="display:none;"></div>' +
            '</div>'
        );
        var $anchor = $container.find('textarea[id="comments_input"], textarea[id^="reply_input_"]').first();
        if ($anchor.length) {
            $anchor.after($box);
        } else {
            $container.append($box);
        }
        loadCaptcha($box);
        return $box;
    }

    function getCaptchaBox($scope) {
        var $box = $scope.find('.xsq-comment-captcha').first();
        if (!$box.length) {
            $box = initCaptcha($scope);
        }
        return $box;
    }

    function refreshCaptcha($scope) {
        var $box = $scope.find('.xsq-comment-captcha').first();
        if ($box.length) {
            loadCaptcha($box);
        }
    }

    function initAllCaptcha() {
        $('.comment-send').each(function () {
            initCaptcha($(this));
        });
        $('#comments_input_container').each(function () {
            var $c = $(this);
            if ($c.closest('.comment-send').length) {
                return;
            }
            var $ta = $c.find('textarea[id="comments_input"]').first();
            if ($ta.length && $ta.is(':disabled')) {
                return;
            }
            var $holder = $c.closest('.comments-section');
            if (!$holder.length) {
                $holder = $c.parent();
            }
            if (!$holder.find('[id="post_comment"]').length) {
                return;
            }
            initCaptcha($holder);
        });
    }

    function showCaptchaRequired($box) {
        var $input = $box.find('input[name="captcha_code"]');
        if ($input.length) {
            $input.focus();
        }
        if (typeof window.alertBottom === 'function') {
            window.alertBottom('请输入验证码后再提交!', 'error');
        } else {
            alert('请输入验证码后再提交!');
        }
    }

    function getCaptchaData($scope) {
        var $box = getCaptchaBox($scope);
        var code = $.trim($box.find('input[name="captcha_code"]').val() || '');
        var id = $.trim($box.find('input[name="captcha_id"]').val() || '');
        if (code === '' || id === '') {
            showCaptchaRequired($box);
            if (id === '') {
                loadCaptcha($box);
            }
            return null;
        }
        return { box: $box, id: id, code: code };
    }

    function findList($scope) {
        var $scopeList = $scope.find('[id="comments_list"]').first();
        if ($scopeList.length) {
            return $scopeList;
        }
        var $lists = $('[id="comments_list"]');
        var $visible = $lists.filter(':visible').first();
        if ($visible.length) {
            return $visible;
        }
        var $pane = $scope.closest('.tab-pane, .comments-block, .block');
        var $paneList = $pane.find('[id="comments_list"]').first();
        if ($paneList.length) {
            return $paneList;
        }
        return $lists.first();
    }

    function initTooltips($ctx) {
        if ($ctx && $ctx.length && $.fn && $.fn.tooltip) {
            $ctx.find('[data-toggle="tooltip"]').tooltip();
        }
    }

    function escapeHtml(text) {
        return String(text == null ? '' : text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    $(function () {
        initAllCaptcha();

        $('body').on('click.xsqCaptcha', '.xsq-captcha-refresh, .xsq-captcha-img', function (event) {
            event.preventDefault();
            loadCaptcha($(this).closest('.xsq-comment-captcha'));
        });

        // 替换原有的评论提交处理器（旧处理器没有验证码，且多个重复 ID 会读错表单）
        $('body').off('click', "[id='post_comment']");
        $('body').on('click.xsqCommentSecure', "[id='post_comment']", function (event) {
            event.preventDefault();
            var $btn = $(this);
            var $scope = getScope($btn);
            var $input = getCommentInput($scope);
            if (!$input.length) {
                $input = $('#comments_input');
            }
            var id = $input.attr('data-id');
            var type = $input.attr('data-type');
            var comment = $.trim($input.val() || '');
            if (comment === '') {
                if (typeof window.alertBottom === 'function') {
                    window.alertBottom('请输入您的评论!', 'error');
                }
                $input.focus();
                return;
            }
            var captchaData = getCaptchaData($scope);
            if (!captchaData) {
                return;
            }
            var $response = $scope.find('#comment_response, .comment-response').first();
            if ($response.length) {
                $response.html('<i class="fas fa-circle-notch fa-spin"></i>').show();
            }
            var $btnRef = $btn;
            if ($btnRef.prop) {
                $btnRef.prop('disabled', true);
            }
            $.post(baseUrl() + '/ajax/post_comment', {
                id: id,
                type: type,
                comment: comment,
                captcha_id: captchaData.id,
                captcha_code: captchaData.code
            }, function (response) {
                if ($btnRef.prop) {
                    $btnRef.prop('disabled', false);
                }
                refreshCaptcha($scope);
                if (!response) {
                    if (typeof window.alertBottom === 'function') {
                        window.alertBottom('提交失败，请稍后重试!', 'error');
                    }
                    return;
                }
                if (response.status == '0') {
                    if ($response.length) {
                        $response.hide();
                    }
                    if (typeof window.alertBottom === 'function') {
                        window.alertBottom(response.msg || '提交失败!', 'error');
                    }
                    return;
                }
                var $list = findList($scope);
                if ($list.length) {
                    $list.prepend(response.code);
                }
                var $newComment = $('[id="comment_' + response.cid + '"]');
                if ($newComment.length) {
                    $newComment.show();
                    initTooltips($newComment);
                }
                $input.val('');
                if ($response.length) {
                    $response.hide();
                }
                if (typeof window.alertBottom === 'function') {
                    window.alertBottom(response.msg || '评论成功发布!', 'success');
                }
                if (typeof response.total !== 'undefined') {
                    $('#comments_total').html(response.total);
                }
                if ($response.length) {
                    $response.delay(5000).fadeOut(500);
                }
            }, 'json').fail(function () {
                if ($btnRef.prop) {
                    $btnRef.prop('disabled', false);
                }
                refreshCaptcha($scope);
                if ($response.length) {
                    $response.hide();
                }
                if (typeof window.alertBottom === 'function') {
                    window.alertBottom('网络错误，请稍后重试!', 'error');
                }
            });
        });

        // 替换原有的回复打开处理器，避免重复 ID 找不到正确容器，同时直接渲染验证码
        $('body').off('click', "a[id*='comment_reply_']");
        $('body').on('click.xsqReplyCaptcha', "a[id*='comment_reply_']", function (event) {
            event.preventDefault();
            var $link = $(this);
            var thisId = $link.attr('id') || '';
            var targetId = thisId.replace('comment_reply_', 'reply_container_');
            var relId = thisId.replace('comment_reply_', '');
            var dataType = $link.attr('data-type') || '';
            var dataId = $link.attr('data-id') || '';
            var replyUsername = $link.attr('data-reply-username') || '';
            if (replyUsername !== '') {
                replyUsername = '@' + replyUsername + ' ';
            }
            var $commentItem = $link.closest('.comment-item');
            var $container = $commentItem.find('[id^="reply_container_"]').first();
            if (!$container.length) {
                $container = $('[id="' + targetId + '"]').first();
            }
            if (!$container.length) {
                return;
            }
            if ($container.hasClass('d-none')) {
                $('[id^="reply_container_"]').each(function () {
                    $(this).html('').addClass('d-none');
                });
                var replyLabel = (typeof window.lang_comments_reply !== 'undefined') ? window.lang_comments_reply : '回复';
                var mediaLabel = (typeof window.lang_comments_insert_media !== 'undefined') ? window.lang_comments_insert_media : '插入媒体';
                var cancelLabel = (typeof window.lang_cancel !== 'undefined') ? window.lang_cancel : '取消';
                var html = '<textarea data-id="' + escapeHtml(dataId) + '" data-type="' + escapeHtml(dataType) + '" id="reply_input_' + escapeHtml(relId) + '" rows="2" maxlength="1000" class="form-control">' +
                    escapeHtml(replyUsername) + '</textarea>' +
                    '<a id="post_reply_' + escapeHtml(relId) + '" href="#" class="btn btn-secondary btn-sm">' + escapeHtml(replyLabel) + '</a>' +
                    '<span data-toggle="tooltip" data-placement="top" title="' + escapeHtml(mediaLabel) + '"><a id="insert_media_' + escapeHtml(relId) + '" href="#" class="btn btn-secondary btn-sm insert-media" data-toggle="modal" data-target="#commentsMediaModal"><i class="fas fa-paperclip"></i></a></span>' +
                    '<a id="cancel_reply_' + escapeHtml(relId) + '" href="#" class="btn btn-secondary btn-sm btn-cancel">' + escapeHtml(cancelLabel) + '</a>' +
                    '<span id="reply_response_' + escapeHtml(relId) + '" class="comment-response"></span>';
                $container.html(html).removeClass('d-none');
                initTooltips($container);
                initCaptcha($container);
            } else {
                $container.addClass('d-none').html('');
            }
        });

        // 替换原有的回复取消处理器，作用域限定在当前回复容器
        $('body').off('click', "[id*='cancel_reply_']");
        $('body').on('click.xsqCommentSecure', "[id*='cancel_reply_']", function (event) {
            event.preventDefault();
            var $btn = $(this);
            var $container = $btn.closest('[id^="reply_container_"]');
            if ($container.length) {
                $container.addClass('d-none').html('');
            }
        });

        // 替换原有的回复提交处理器
        $('body').off('click', "[id*='post_reply_']");
        $('body').on('click.xsqCommentSecure', "[id*='post_reply_']", function (event) {
            event.preventDefault();
            var $btn = $(this);
            var $container = $btn.closest('[id^="reply_container_"]');
            if (!$container.length) {
                $container = $btn.parent();
            }
            var $input = $container.find('textarea[id^="reply_input_"]').first();
            if (!$input.length) {
                return;
            }
            var id = $input.attr('data-id');
            var type = $input.attr('data-type');
            var comment = $.trim($input.val() || '');
            if (comment === '') {
                if (typeof window.alertBottom === 'function') {
                    window.alertBottom('请输入您的评论!', 'error');
                }
                $input.focus();
                return;
            }
            var captchaData = getCaptchaData($container);
            if (!captchaData) {
                return;
            }
            var $response = $container.find('[id^="reply_response_"]').first();
            if ($response.length) {
                $response.html('<i class="fas fa-circle-notch fa-spin"></i>').show();
            }
            $.post(baseUrl() + '/ajax/post_reply', {
                id: id,
                type: type,
                comment: comment,
                captcha_id: captchaData.id,
                captcha_code: captchaData.code
            }, function (response) {
                if (!response) {
                    refreshCaptcha($container);
                    if ($response.length) {
                        $response.hide();
                    }
                    if (typeof window.alertBottom === 'function') {
                        window.alertBottom('提交失败，请稍后重试!', 'error');
                    }
                    return;
                }
                if (response.status == '0') {
                    refreshCaptcha($container);
                    if ($response.length) {
                        $response.hide();
                    }
                    if (typeof window.alertBottom === 'function') {
                        window.alertBottom(response.msg || '提交失败!', 'error');
                    }
                    return;
                }
                var $repliesList = $('[id="replies_list_' + type + '_' + id + '"]').filter(':visible').first();
                if (!$repliesList.length) {
                    $repliesList = $('[id="replies_list_' + type + '_' + id + '"]').first();
                }
                if (!$repliesList.length) {
                    $repliesList = $container.parent();
                }
                $repliesList.append(response.code);
                initTooltips($repliesList);
                var $newReply = $('[id="comment_' + response.cid + '"]');
                if ($newReply.length) {
                    $newReply.show();
                }
                $container.addClass('d-none').html('');
                if (typeof window.alertBottom === 'function') {
                    window.alertBottom(response.msg || '评论成功发布!', 'success');
                }
            }, 'json').fail(function () {
                refreshCaptcha($container);
                if ($response.length) {
                    $response.hide();
                }
                if (typeof window.alertBottom === 'function') {
                    window.alertBottom('网络错误，请稍后重试!', 'error');
                }
            });
        });
    });
})(window, document);

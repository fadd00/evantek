(function () {
    var bookContent = document.getElementById('bookContent');
    var pageLeft = document.getElementById('pageLeft');
    var pageRight = document.getElementById('pageRight');
    var btnPrev = document.getElementById('btnPrev');
    var btnNext = document.getElementById('btnNext');
    var pageIndicator = document.getElementById('pageIndicator');
    var bookSpread = document.querySelector('.book-spread');

    if (!bookContent || !pageLeft || !pageRight || !bookSpread) return;

    var pages = [];
    var currentIndex = 0;
    var isMobile = false;

    function isMobileView() {
        return window.innerWidth <= 768;
    }

    function getPageDimensions() {
        var spreadWidth = bookSpread.clientWidth;
        var spreadHeight = bookSpread.clientHeight;
        if (isMobileView()) {
            return { width: spreadWidth, height: spreadHeight };
        }
        return { width: Math.floor(spreadWidth / 2), height: spreadHeight };
    }

    function measurePages() {
        isMobile = isMobileView();
        var dims = getPageDimensions();
        if (dims.width <= 0 || dims.height <= 0) return;

        var pageStyle = window.getComputedStyle(pageLeft);
        var fontSize = pageStyle.fontSize;
        var lineHeight = pageStyle.lineHeight;
        var fontFamily = pageStyle.fontFamily;

        var paddingTop = parseInt(pageStyle.paddingTop) || 36;
        var paddingBottom = parseInt(pageStyle.paddingBottom) || 52;
        var paddingLeft = parseInt(pageStyle.paddingLeft) || 32;
        var paddingRight = isMobile ? (parseInt(pageStyle.paddingRight) || 24) : (parseInt(pageStyle.paddingRight) || 40);
        var contentHeight = dims.height - paddingTop - paddingBottom;

        var testEl = document.createElement('div');
        testEl.style.cssText = [
            'position:absolute;visibility:hidden;pointer-events:none;',
            'width:' + (dims.width - paddingLeft - paddingRight) + 'px;',
            'max-height:' + contentHeight + 'px;',
            'font-size:' + fontSize + ';',
            'line-height:' + lineHeight + ';',
            'font-family:' + fontFamily + ';',
            'overflow:hidden;'
        ].join('');
        document.body.appendChild(testEl);

        var raw = bookContent.textContent.replace(/\s+/g, ' ').trim();
        var words = raw.split(' ');
        pages = [];
        var buf = [];

        for (var i = 0; i < words.length; i++) {
            buf.push(words[i]);
            testEl.textContent = buf.join(' ');
            if (testEl.scrollHeight > testEl.clientHeight && buf.length > 1) {
                buf.pop();
                pages.push(buf.join(' '));
                buf = [words[i]];
            }
        }
        if (buf.length > 0) {
            pages.push(buf.join(' '));
        }

        document.body.removeChild(testEl);

        if (pages.length === 0) {
            pages.push('');
        }

        currentIndex = 0;
        renderPages();
    }

    function renderPage(el, text, pageNum) {
        if (!text) {
            el.innerHTML = '';
            return;
        }
        var paragraphs = text.split('\n').filter(function (p) { return p.trim(); });
        var html = paragraphs.map(function (p) {
            return '<p>' + p + '</p>';
        }).join('');
        html += '<span class="book-page-num">' + pageNum + '</span>';
        el.innerHTML = html;
    }

    function renderPages() {
        // Fade out
        pageLeft.classList.add('fading');
        pageRight.classList.add('fading');

        setTimeout(function () {
            if (isMobile) {
                renderPage(pageLeft, pages[currentIndex] || '', currentIndex + 1);
                pageRight.innerHTML = '';
            } else {
                renderPage(pageLeft, pages[currentIndex] || '', currentIndex + 1);
                renderPage(pageRight, pages[currentIndex + 1] || '', currentIndex + 2);
            }

            pageLeft.classList.remove('fading');
            pageRight.classList.remove('fading');

            var step = isMobile ? 1 : 2;
            var total = pages.length;
            if (total === 0) {
                pageIndicator.textContent = '0 / 0';
            } else {
                var leftNum = currentIndex + 1;
                var rightNum = Math.min(currentIndex + step, total);
                pageIndicator.textContent = leftNum + '\u2013' + rightNum + ' / ' + total;
            }

            btnPrev.disabled = currentIndex <= 0;
            btnNext.disabled = currentIndex + step >= pages.length;
        }, 150);
    }

    function goNext() {
        var step = isMobile ? 1 : 2;
        if (currentIndex + step < pages.length) {
            currentIndex += step;
            renderPages();
        }
    }

    function goPrev() {
        var step = isMobile ? 1 : 2;
        if (currentIndex - step >= 0) {
            currentIndex -= step;
            renderPages();
        }
    }

    btnPrev.addEventListener('click', goPrev);
    btnNext.addEventListener('click', goNext);

    document.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev(); }
    });

    // Touch swipe
    var touchStartX = 0;
    bookSpread.addEventListener('touchstart', function (e) {
        touchStartX = e.touches[0].clientX;
    }, { passive: true });

    bookSpread.addEventListener('touchend', function (e) {
        var diff = touchStartX - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 60) {
            if (diff > 0) goNext();
            else goPrev();
        }
    });

    measurePages();

    var resizeTimer;
    window.addEventListener('resize', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
            var wasMobile = isMobile;
            isMobile = isMobileView();
            if (wasMobile !== isMobile) {
                currentIndex = isMobile ? Math.floor(currentIndex / 2) * 2 : currentIndex;
            }
            measurePages();
        }, 300);
    });
})();

// ponytail: edit this array when adding/removing PDFs from e-book/
var EBOOK_FILES = ["1571242650-1.pdf","1571242650.pdf","jurnal 1.pdf","jurnal 5.pdf","jurnal 6.pdf","jurnal 8.pdf","kali ini serius.pdf"];

(function () {
    var pdfViewer = document.getElementById('pdfViewer');
    var fileInput = document.getElementById('bookFile');
    var bookCover = document.getElementById('bookCover');
    var bookReader = document.getElementById('bookReader');
    var bookList = document.getElementById('bookList');

    if (!pdfViewer || !bookReader || !bookCover) return;

    function openPDF(name) {
        bookCover.style.display = 'none';
        bookReader.style.display = '';
        pdfViewer.src = 'e-book/' + name;
    }

    function buildButtons(files) {
        if (!bookList) return;
        bookList.innerHTML = '';
        files.forEach(function (name) {
            var label = name.replace(/\.pdf$/i, '');
            var btn = document.createElement('button');
            btn.className = 'book-btn book-cover-btn';
            btn.textContent = label;
            btn.addEventListener('click', function () { openPDF(name); });
            bookList.appendChild(btn);
        });
    }

    buildButtons(EBOOK_FILES);

    var btnBack = document.getElementById('btnBack');
    if (btnBack) {
        btnBack.addEventListener('click', function () {
            pdfViewer.src = '';
            bookReader.style.display = 'none';
            bookCover.style.display = '';
        });
    }

    if (fileInput) {
        fileInput.addEventListener('change', function () {
            var file = fileInput.files[0];
            if (!file) return;
            pdfViewer.src = URL.createObjectURL(file);
            bookCover.style.display = 'none';
            bookReader.style.display = '';
        });
    }
})();

(function () {
    var strips = document.querySelectorAll('.grid-cards');
    strips.forEach(function (strip) {
        var speed = 0.6;
        var raf;
        var paused = false;

        function scroll() {
            if (!paused) {
                strip.scrollLeft += speed;
                if (strip.scrollLeft >= strip.scrollWidth - strip.clientWidth) {
                    strip.scrollLeft = 0;
                }
            }
            raf = requestAnimationFrame(scroll);
        }

        raf = requestAnimationFrame(scroll);

        strip.addEventListener('mouseenter', function () { paused = true; });
        strip.addEventListener('mouseleave', function () { paused = false; });
    });
})();

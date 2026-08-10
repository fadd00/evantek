// ponytail: edit this array when adding/removing PDFs from e-book/
var EBOOK_FILES = ["1571242650-1.pdf","1571242650.pdf","jurnal 1.pdf","jurnal 5.pdf","jurnal 6.pdf","jurnal 8.pdf","kali ini serius.pdf"];

(function () {
    // Set PDF.js worker URL
    if (window.pdfjsLib) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';
    }

    var pdfViewer = document.getElementById('pdfViewer');
    var fileInput = document.getElementById('bookFile');
    var bookCover = document.getElementById('bookCover');
    var bookReader = document.getElementById('bookReader');
    var bookList = document.getElementById('bookList');
    var pdfStatus = document.getElementById('pdfStatus');
    var btnOpenPdf = document.getElementById('btnOpenPdf');

    // Book Mode elements
    var btnToggleBookView = document.getElementById('btnToggleBookView');
    var bookModeContainer = document.getElementById('bookModeContainer');
    var leftClickOverlay = document.getElementById('leftClickOverlay');
    var rightClickOverlay = document.getElementById('rightClickOverlay');
    var btnPrevPage = document.getElementById('btnPrevPage');
    var btnNextPage = document.getElementById('btnNextPage');
    var bookPageInfo = document.getElementById('bookPageInfo');
    var btnFullscreen = document.getElementById('btnFullscreen');

    if (!pdfViewer || !bookReader || !bookCover) return;

    // State variables
    var currentPdfSource = '';
    var currentPdfData = null;
    var currentPdfDoc = null;
    var currentPdfPage = 1;
    var bookModeActive = false;
    var isAnimating = false;
    var currentRenderTaskLeft = null;
    var currentRenderTaskRight = null;

    function getPdfUrl(name) {
        if (name && name.indexOf('/') !== -1) {
            return '/api/files/' + encodeURIComponent(name);
        }
        return './e-book/' + encodeURIComponent(name);
    }

    function setPdfStatus(message, isError) {
        if (!pdfStatus) return;
        pdfStatus.textContent = message || '';
        pdfStatus.classList.toggle('pdf-status-error', Boolean(isError));
    }

    function renderPage(pdf, pageNum, canvas, isLeft) {
        if (!canvas) return Promise.resolve();
        var ctx = canvas.getContext('2d');
        
        // Cancel any active render task for this side
        if (isLeft && currentRenderTaskLeft) {
            currentRenderTaskLeft.cancel();
            currentRenderTaskLeft = null;
        } else if (!isLeft && currentRenderTaskRight) {
            currentRenderTaskRight.cancel();
            currentRenderTaskRight = null;
        }

        if (pageNum > pdf.numPages || pageNum < 1) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            canvas.style.opacity = '0';
            return Promise.resolve();
        }
        
        canvas.style.opacity = '0.5'; // Fade slightly during transition
        
        return pdf.getPage(pageNum).then(function(page) {
            var containerWidth = canvas.parentElement.clientWidth - 32;
            var unscaledViewport = page.getViewport({ scale: 1.0 });
            var scale = containerWidth / unscaledViewport.width;
            
            // Adjust scale for high DPI screens
            var dpiScale = window.devicePixelRatio || 1;
            scale = scale * dpiScale;
            // Cap scale
            scale = Math.min(Math.max(scale, 1.0), 2.5);
            
            var viewport = page.getViewport({ scale: scale });
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            
            var renderContext = {
                canvasContext: ctx,
                viewport: viewport
            };
            
            var renderTask = page.render(renderContext);
            if (isLeft) {
                currentRenderTaskLeft = renderTask;
            } else {
                currentRenderTaskRight = renderTask;
            }
            
            return renderTask.promise.then(function() {
                canvas.style.opacity = '1';
                if (isLeft) {
                    currentRenderTaskLeft = null;
                } else {
                    currentRenderTaskRight = null;
                }
            }).catch(function(err) {
                if (err.name === 'RenderingCancelledException') {
                    return;
                }
                console.error('Render error:', err);
            });
        });
    }

    function updatePageInfoText(leftNum, rightNum, totalPages) {
        if (bookPageInfo) {
            if (rightNum <= totalPages) {
                bookPageInfo.textContent = 'Halaman ' + leftNum + '-' + rightNum + ' dari ' + totalPages;
            } else {
                bookPageInfo.textContent = 'Halaman ' + leftNum + ' dari ' + totalPages;
            }
        }
    }

    function updateNavButtonsState(totalPages) {
        if (btnPrevPage) btnPrevPage.disabled = (currentPdfPage <= 1) || isAnimating;
        if (btnNextPage) btnNextPage.disabled = (currentPdfPage + 1 >= totalPages) || isAnimating;
    }

    function renderBookPages() {
        if (!currentPdfDoc || isAnimating) return;
        
        var leftCanvas = document.getElementById('leftCanvas');
        var rightCanvas = document.getElementById('rightCanvas');
        
        var totalPages = currentPdfDoc.numPages;
        var leftPageNum = currentPdfPage;
        var rightPageNum = currentPdfPage + 1;
        
        renderPage(currentPdfDoc, leftPageNum, leftCanvas, true);
        
        var rightPageSide = document.getElementById('rightPageSide');
        if (rightPageNum <= totalPages) {
            if (rightPageSide) rightPageSide.style.display = 'flex';
            renderPage(currentPdfDoc, rightPageNum, rightCanvas, false);
        } else {
            if (rightPageSide) rightPageSide.style.display = 'none';
            var ctx = rightCanvas.getContext('2d');
            ctx.clearRect(0, 0, rightCanvas.width, rightCanvas.height);
        }
        
        updatePageInfoText(leftPageNum, rightPageNum, totalPages);
        updateNavButtonsState(totalPages);
    }

    function renderBookPagesAnimated(direction) {
        if (!currentPdfDoc || isAnimating) return;
        
        var leftCanvas = document.getElementById('leftCanvas');
        var rightCanvas = document.getElementById('rightCanvas');
        var flippingPage = document.getElementById('flippingPage');
        var flipCanvasFront = document.getElementById('flipCanvasFront');
        var flipCanvasBack = document.getElementById('flipCanvasBack');
        
        var totalPages = currentPdfDoc.numPages;
        
        if (direction === 'next') {
            var oldLeft = currentPdfPage;
            var oldRight = currentPdfPage + 1;
            var newLeft = currentPdfPage + 2;
            var newRight = currentPdfPage + 3;
            
            if (newLeft > totalPages) return;
            
            isAnimating = true;
            currentPdfPage = newLeft;
            
            // Cancel active renders before animating
            if (currentRenderTaskLeft) currentRenderTaskLeft.cancel();
            if (currentRenderTaskRight) currentRenderTaskRight.cancel();
            
            // Render flipping sheets
            Promise.all([
                renderPage(currentPdfDoc, oldRight, flipCanvasFront, false),
                renderPage(currentPdfDoc, newLeft, flipCanvasBack, true),
                // Pre-render stationary right canvas with the new right page
                renderPage(currentPdfDoc, newRight, rightCanvas, false)
            ]).then(function() {
                flippingPage.style.display = 'block';
                flippingPage.className = 'flipping-page';
                void flippingPage.offsetWidth; // Force layout recalculation
                flippingPage.classList.add('flip-next');
                
                updatePageInfoText(newLeft, newRight, totalPages);
                updateNavButtonsState(totalPages);
                
                function onAnimationEnd() {
                    flippingPage.removeEventListener('animationend', onAnimationEnd);
                    flippingPage.style.display = 'none';
                    flippingPage.className = 'flipping-page';
                    
                    renderPage(currentPdfDoc, newLeft, leftCanvas, true).then(function() {
                        isAnimating = false;
                        updateNavButtonsState(totalPages);
                    });
                }
                flippingPage.addEventListener('animationend', onAnimationEnd);
            });
            
        } else if (direction === 'prev') {
            var oldLeft = currentPdfPage;
            var oldRight = currentPdfPage + 1;
            var newLeft = currentPdfPage - 2;
            var newRight = currentPdfPage - 1;
            
            if (newLeft < 1) return;
            
            isAnimating = true;
            currentPdfPage = newLeft;
            
            // Cancel active renders before animating
            if (currentRenderTaskLeft) currentRenderTaskLeft.cancel();
            if (currentRenderTaskRight) currentRenderTaskRight.cancel();
            
            // Render flipping sheets
            Promise.all([
                renderPage(currentPdfDoc, oldLeft, flipCanvasFront, true),
                renderPage(currentPdfDoc, newRight, flipCanvasBack, false),
                // Pre-render stationary left canvas with the new left page
                renderPage(currentPdfDoc, newLeft, leftCanvas, true)
            ]).then(function() {
                flippingPage.style.display = 'block';
                flippingPage.className = 'flipping-page';
                void flippingPage.offsetWidth; // Force layout recalculation
                flippingPage.classList.add('flip-prev');
                
                updatePageInfoText(newLeft, newRight, totalPages);
                updateNavButtonsState(totalPages);
                
                function onAnimationEnd() {
                    flippingPage.removeEventListener('animationend', onAnimationEnd);
                    flippingPage.style.display = 'none';
                    flippingPage.className = 'flipping-page';
                    
                    renderPage(currentPdfDoc, newRight, rightCanvas, false).then(function() {
                        isAnimating = false;
                        updateNavButtonsState(totalPages);
                    });
                }
                flippingPage.addEventListener('animationend', onAnimationEnd);
            });
        }
    }

    function loadBookMode(source, rawData) {
        if (!window.pdfjsLib) {
            setPdfStatus('Pustaka penampil buku (PDF.js) tidak tersedia. Periksa koneksi internet Anda.', true);
            return;
        }

        setPdfStatus('Memuat preview buku (PDF.js)…');
        
        var loadingTask;
        if (rawData) {
            loadingTask = pdfjsLib.getDocument({ data: rawData });
        } else {
            if (window.location.protocol === 'file:') {
                setPdfStatus('Keamanan browser membatasi PDF lokal pada file://. Gunakan tombol "Buka di tab baru" atau jalankan web server.', true);
                return;
            }
            loadingTask = pdfjsLib.getDocument(source);
        }
        
        loadingTask.promise.then(function(pdf) {
            currentPdfDoc = pdf;
            currentPdfPage = 1;
            setPdfStatus('Preview Buku siap.');
            renderBookPages();
        }).catch(function(err) {
            console.error('Error loading PDF in Book Mode:', err);
            setPdfStatus('Gagal memuat preview buku. Gunakan tombol "Buka di tab baru".', true);
        });
    }

    function updateViewMode() {
        if (!currentPdfSource) return;
        
        if (bookModeActive) {
            pdfViewer.style.display = 'none';
            if (bookModeContainer) bookModeContainer.style.display = 'block';
            if (btnToggleBookView) btnToggleBookView.classList.add('active');
            
            loadBookMode(currentPdfSource, currentPdfData);
        } else {
            if (bookModeContainer) bookModeContainer.style.display = 'none';
            pdfViewer.style.display = '';
            if (btnToggleBookView) btnToggleBookView.classList.remove('active');
            
            if (pdfViewer.src !== currentPdfSource) {
                pdfViewer.src = currentPdfSource;
            }
            setPdfStatus('Preview PDF siap.');
        }
    }

    function openPDF(name) {
        bookCover.style.display = 'none';
        bookReader.style.display = '';
        currentPdfSource = getPdfUrl(name);
        currentPdfData = null; // Reset raw data for predefined books
        
        if (btnOpenPdf) {
            btnOpenPdf.href = currentPdfSource;
            btnOpenPdf.style.display = '';
        }
        
        if (bookModeActive) {
            updateViewMode();
        } else {
            pdfViewer.style.display = '';
            if (bookModeContainer) bookModeContainer.style.display = 'none';
            if (btnToggleBookView) btnToggleBookView.classList.remove('active');
            
            pdfViewer.src = currentPdfSource;
            setPdfStatus('Memuat preview PDF…');
            window.setTimeout(function () {
                if (pdfStatus && pdfStatus.textContent === 'Memuat preview PDF…') {
                    setPdfStatus('Jika preview tidak tampil, gunakan tombol “Buka di tab baru”.');
                }
            }, 2000);
        }
    }

    function buildButtons(files) {
        if (!bookList) return;
        bookList.innerHTML = '';
        files.forEach(function (book) {
            var title, key;
            if (typeof book === 'string') {
                title = book.replace(/\.pdf$/i, '');
                key = book;
            } else {
                title = book.title;
                key = book.file_key;
            }
            var btn = document.createElement('button');
            btn.className = 'book-btn book-cover-btn';
            btn.textContent = title;
            btn.addEventListener('click', function () { openPDF(key); });
            bookList.appendChild(btn);
        });
    }

    pdfViewer.addEventListener('load', function () {
        if (!bookModeActive) {
            setPdfStatus('Preview PDF siap.');
        }
    });

    pdfViewer.addEventListener('error', function () {
        if (!bookModeActive) {
            setPdfStatus('Preview tidak bisa dimuat di sini. Silakan buka PDF di tab baru.', true);
        }
    });

    pdfViewer.addEventListener('readystatechange', function () {
        if (!bookModeActive && pdfViewer.readyState === 'complete') {
            setPdfStatus('Preview PDF siap.');
        }
    });

    function initDynamicContent() {
        // Ambil data E-Books dinamis dari API
        fetch('/api/ebooks')
            .then(function (res) { return res.json(); })
            .then(function (data) {
                if (data && data.ebooks && data.ebooks.length > 0) {
                    buildButtons(data.ebooks);
                } else {
                    // Gunakan data statis bawaan sebagai fallback jika kosong
                    buildButtons(EBOOK_FILES);
                }
            })
            .catch(function (err) {
                console.warn('Gagal memuat e-book dinamis, menggunakan fallback:', err);
                buildButtons(EBOOK_FILES);
            });

        // Ambil data Galeri dinamis dari API
        var galleryGrid = document.getElementById('galleryGrid');
        if (galleryGrid) {
            fetch('/api/gallery')
                .then(function (res) { return res.json(); })
                .then(function (data) {
                    if (data && data.gallery && data.gallery.length > 0) {
                        galleryGrid.innerHTML = '';
                        data.gallery.forEach(function (item) {
                            var figure = document.createElement('figure');
                            figure.className = 'img-placeholder transition-transform duration-300 hover:scale-105 cursor-pointer';
                            
                            var div = document.createElement('div');
                            div.className = 'img-slot';
                            
                            var img = document.createElement('img');
                            img.src = '/api/files/' + encodeURIComponent(item.file_key);
                            img.alt = item.caption;
                            img.className = 'w-full h-full object-cover rounded-xl';
                            
                            div.appendChild(img);
                            figure.appendChild(div);
                            
                            var figcaption = document.createElement('figcaption');
                            figcaption.textContent = item.caption;
                            figure.appendChild(figcaption);
                            
                            galleryGrid.appendChild(figure);
                        });
                    }
                })
                .catch(function (err) {
                    console.warn('Gagal memuat galeri dinamis:', err);
                });
        }

        // Ambil data Activities dinamis dari API
        var activitiesGrid = document.getElementById('activitiesGrid');
        if (activitiesGrid) {
            fetch('/api/activities')
                .then(function (res) { return res.json(); })
                .then(function (data) {
                    if (data && data.activities && data.activities.length > 0) {
                        activitiesGrid.innerHTML = '';
                        data.activities.forEach(function (item) {
                            var figure = document.createElement('figure');
                            figure.className = 'img-placeholder transition-transform duration-300 hover:scale-105 cursor-pointer';
                            
                            var div = document.createElement('div');
                            div.className = 'img-slot';
                            
                            var img = document.createElement('img');
                            img.src = '/api/files/' + encodeURIComponent(item.file_key);
                            img.alt = item.caption;
                            img.className = 'w-full h-full object-cover rounded-xl';
                            
                            div.appendChild(img);
                            figure.appendChild(div);
                            
                            var figcaption = document.createElement('figcaption');
                            figcaption.textContent = item.caption;
                            figure.appendChild(figcaption);
                            
                            activitiesGrid.appendChild(figure);
                        });
                    }
                })
                .catch(function (err) {
                    console.warn('Gagal memuat activities dinamis:', err);
                });
        }
    }

    initDynamicContent();

    var btnBack = document.getElementById('btnBack');
    if (btnBack) {
        btnBack.addEventListener('click', function () {
            // Exit fullscreen if active
            if (document.fullscreenElement || document.webkitFullscreenElement) {
                var exitFS = document.exitFullscreen || document.webkitExitFullscreen;
                if (exitFS) {
                    exitFS.call(document);
                }
            }

            // Cancel active render tasks
            if (currentRenderTaskLeft) currentRenderTaskLeft.cancel();
            if (currentRenderTaskRight) currentRenderTaskRight.cancel();
            currentRenderTaskLeft = null;
            currentRenderTaskRight = null;

            pdfViewer.src = 'about:blank';
            currentPdfSource = '';
            currentPdfData = null; // Clean up data reference
            currentPdfDoc = null;
            currentPdfPage = 1;
            
            // Clear canvases
            var leftCanvas = document.getElementById('leftCanvas');
            var rightCanvas = document.getElementById('rightCanvas');
            if (leftCanvas) leftCanvas.getContext('2d').clearRect(0, 0, leftCanvas.width, leftCanvas.height);
            if (rightCanvas) rightCanvas.getContext('2d').clearRect(0, 0, rightCanvas.width, rightCanvas.height);
            
            setPdfStatus('');
            bookReader.style.display = 'none';
            bookCover.style.display = '';
        });
    }

    if (fileInput) {
        fileInput.addEventListener('change', function () {
            var file = fileInput.files[0];
            if (!file) return;
            var objectUrl = URL.createObjectURL(file);
            currentPdfSource = objectUrl;
            
            // Read file as ArrayBuffer to bypass CORS/protocol restrictions in PDF.js
            var reader = new FileReader();
            reader.onload = function (e) {
                var arrayBuffer = e.target.result;
                currentPdfData = new Uint8Array(arrayBuffer);
                
                if (btnOpenPdf) {
                    btnOpenPdf.href = objectUrl;
                }
                bookCover.style.display = 'none';
                bookReader.style.display = '';
                
                if (bookModeActive) {
                    updateViewMode();
                } else {
                    pdfViewer.style.display = '';
                    if (bookModeContainer) bookModeContainer.style.display = 'none';
                    if (btnToggleBookView) btnToggleBookView.classList.remove('active');
                    
                    pdfViewer.src = objectUrl;
                    setPdfStatus('Memuat preview PDF…');
                }
            };
            reader.readAsArrayBuffer(file);
        });
    }

    // Toggle Book View click handler
    if (btnToggleBookView) {
        btnToggleBookView.addEventListener('click', function () {
            bookModeActive = !bookModeActive;
            updateViewMode();
        });
    }

    // Fullscreen API toggle
    function toggleFullscreen() {
        if (!document.fullscreenElement && !document.webkitFullscreenElement) {
            var requestFS = bookReader.requestFullscreen || bookReader.webkitRequestFullscreen;
            if (requestFS) {
                requestFS.call(bookReader).catch(function(err) {
                    console.error("Error entering fullscreen:", err);
                });
            }
        } else {
            var exitFS = document.exitFullscreen || document.webkitExitFullscreen;
            if (exitFS) {
                exitFS.call(document);
            }
        }
    }

    if (btnFullscreen) {
        btnFullscreen.addEventListener('click', toggleFullscreen);
    }

    function onFullscreenChange() {
        var isFS = document.fullscreenElement === bookReader || document.webkitFullscreenElement === bookReader;
        if (isFS) {
            if (btnFullscreen) btnFullscreen.classList.add('active');
        } else {
            if (btnFullscreen) btnFullscreen.classList.remove('active');
        }
        
        // Render again so canvas width scales to the fullscreen width
        if (bookModeActive && currentPdfDoc) {
            setTimeout(function() {
                renderBookPages();
            }, 100);
        }
    }

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    // Navigation page triggers
    function prevPages() {
        if (!currentPdfDoc || currentPdfPage <= 1 || isAnimating) return;
        
        // Disable 3D flip animation on stacked mobile view
        if (window.innerWidth <= 768) {
            currentPdfPage = Math.max(1, currentPdfPage - 2);
            renderBookPages();
        } else {
            renderBookPagesAnimated('prev');
        }
    }

    function nextPages() {
        if (!currentPdfDoc || isAnimating) return;
        var totalPages = currentPdfDoc.numPages;
        if (currentPdfPage + 2 > totalPages) return;
        
        // Disable 3D flip animation on stacked mobile view
        if (window.innerWidth <= 768) {
            currentPdfPage = currentPdfPage + 2;
            renderBookPages();
        } else {
            renderBookPagesAnimated('next');
        }
    }

    if (btnPrevPage) btnPrevPage.addEventListener('click', prevPages);
    if (btnNextPage) btnNextPage.addEventListener('click', nextPages);
    if (leftClickOverlay) leftClickOverlay.addEventListener('click', prevPages);
    if (rightClickOverlay) rightClickOverlay.addEventListener('click', nextPages);

    // Handle resizing responsiveness
    var resizeTimeout;
    window.addEventListener('resize', function () {
        if (!bookModeActive || !currentPdfDoc) return;
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(function () {
            renderBookPages();
        }, 150);
    });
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

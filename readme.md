# Epantek

Simple concept landing page built with vanilla HTML, CSS, and JavaScript.

## Sections

- **About** — introductory section
- **Activities** — cards highlighting three activities
- **Gallery** — image placeholder grid
- **E-Book** — PDF reader, select from three built-in books or load a custom PDF

## Structure

```
├── index.html      # main page
├── css/
│   └── style.css   # stylesheet
├── e-book/          # PDF files (book1.pdf, book2.pdf, book3.pdf)
└── js/
    └── script.js   # book loader logic
```

## Usage

Open `index.html` in a browser. Drop PDFs into `e-book/`, then edit the `EBOOK_FILES` array in `js/script.js` to match.
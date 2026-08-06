# Epantek

Simple concept landing page built with vanilla HTML, CSS, and JavaScript. Designed for a boarding school with a green and white color scheme.

## Sections

- **About** — introductory section
- **Activities** — three image placeholders (swap `+` for `<img>` tags)
- **Gallery** — three image placeholders
- **E-Book** — PDF reader, buttons generated from `EBOOK_FILES` array. Load any custom PDF via the file picker.

## Structure

```
├── index.html      # main page
├── css/
│   └── style.css   # green + white theme, Poppins font
├── e-book/          # drop PDF files here
├── js/
│   └── script.js   # EBOOK_FILES array drives the book list
└── readme.md
```

## Usage

Open `index.html` in a browser. No server, no build step.

### Adding images

Replace the `+` inside each `.img-slot` div with an `<img>` tag:

```html
<div class="img-slot"><img src="path/to/photo.jpg" alt=""></div>
```

### Adding e-books

1. Drop `.pdf` files into the `e-book/` directory
2. Edit the `EBOOK_FILES` array at the top of `js/script.js`:

```js
var EBOOK_FILES = ["book1.pdf", "book2.pdf", "book3.pdf"];
```

Buttons on the cover are built from this array. Click any button to open its PDF in the embedded reader. Use the **Back** button to return to the cover, or **Load PDF** to open any file from your machine.

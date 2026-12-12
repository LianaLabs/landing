const pageSize = 9;

const cards = [...document.querySelectorAll('.blog-list .blog-card')];
const searchInput = document.querySelector('[data-blog-search]');
const categoryButtons = [...document.querySelectorAll('[data-blog-category]')];
const statusElement = document.querySelector('[data-blog-status]');
const emptyElement = document.querySelector('[data-blog-empty]');
const paginationElement = document.querySelector('[data-blog-pagination]');
const pagesElement = document.querySelector('[data-blog-pages]');
const prevButton = document.querySelector('[data-blog-page-prev]');
const nextButton = document.querySelector('[data-blog-page-next]');

if (cards.length && searchInput && statusElement && paginationElement && prevButton && nextButton) {
  const articles = cards.map(card => ({
    card,
    category: (card.querySelector('.blog-card-category')?.textContent ?? '').trim().toLowerCase(),
    searchText: (card.textContent ?? '').replace(/\s+/gu, ' ').trim().toLowerCase(),
  }));

  let activeCategory = 'all';
  let query = '';
  let page = 1;

  // JSDoc-friendly DOM handles (elements may be null in other pages' typecheck scope).
  const pagesHost = /** @type {HTMLElement | null} */ (pagesElement);
  const emptyHost = /** @type {HTMLElement | null} */ (emptyElement);

  function filteredArticles() {
    const words = query.split(/\s+/gu).filter(Boolean);
    return articles.filter(article => {
      if (activeCategory !== 'all' && article.category !== activeCategory) return false;
      return words.every(word => article.searchText.includes(word));
    });
  }

  function render() {
    const matches = filteredArticles();
    const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
    page = Math.min(Math.max(1, page), pageCount);
    const start = (page - 1) * pageSize;
    const visible = new Set(matches.slice(start, start + pageSize).map(article => article.card));

    for (const article of articles) {
      article.card.hidden = !visible.has(article.card);
    }

    if (emptyHost) emptyHost.hidden = matches.length > 0;
    statusElement.textContent =
      matches.length === 0
        ? 'No articles match your search.'
        : `Showing ${start + 1}–${Math.min(start + pageSize, matches.length)} of ${matches.length} articles`;

    paginationElement.hidden = pageCount <= 1;
    prevButton.disabled = page <= 1;
    nextButton.disabled = page >= pageCount;
    if (pagesHost) {
      // Rebuilding the buttons would drop keyboard focus to <body>; remember when a page
      // button had focus and restore it to the current page's replacement below.
      const hadPageButtonFocus =
        document.activeElement instanceof HTMLButtonElement &&
        pagesHost.contains(document.activeElement);
      pagesHost.replaceChildren(
        ...Array.from({ length: pageCount }, (_, index) => {
          const pageNumber = index + 1;
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'blog-pagination-button blog-pagination-number';
          button.textContent = String(pageNumber);
          button.setAttribute('aria-label', `Page ${pageNumber}`);
          if (pageNumber === page) button.setAttribute('aria-current', 'page');
          button.addEventListener('click', () => {
            page = pageNumber;
            render();
          });
          return button;
        }),
      );
      if (hadPageButtonFocus) {
        const replacement = /** @type {HTMLElement | null} */ (
          pagesHost.querySelector(`[aria-label="Page ${page}"]`)
        );
        replacement?.focus();
      }
    }
  }

  searchInput.addEventListener('input', () => {
    query = searchInput.value.trim().toLowerCase();
    page = 1;
    render();
  });

  for (const button of categoryButtons) {
    button.addEventListener('click', () => {
      activeCategory = (button.dataset.blogCategory ?? 'all').toLowerCase();
      page = 1;
      for (const other of categoryButtons) {
        other.setAttribute('aria-pressed', String(other === button));
      }
      render();
    });
  }

  prevButton.addEventListener('click', () => {
    page -= 1;
    render();
  });
  nextButton.addEventListener('click', () => {
    page += 1;
    render();
  });

  render();
}

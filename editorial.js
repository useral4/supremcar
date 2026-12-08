'use strict';

const editorialPages = new Map();

function localPageHref(path) {
  const url = new URL('.' + path + '.html', document.baseURI);
  if (document.querySelector('meta[name="pages-preview"]')) return url.pathname.slice(0, -5) + '/';
  return location.protocol === 'file:' ? url.href : url.pathname.slice(0, -5);
}

function loadEditorial(path) {
  if (location.protocol === 'file:') return Promise.resolve(null);
  if (!editorialPages.has(path)) {
    const request = fetch(localPageHref(path)).then(async response => {
      if (!response.ok) return null;
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      const article = doc.querySelector('.tilda-editorial');
      article?.querySelectorAll('[href],[src]').forEach(node => {
        const attribute = node.hasAttribute('href') ? 'href' : 'src';
        node.setAttribute(attribute, new URL(node.getAttribute(attribute), response.url).href);
      });
      return article;
    }).catch(() => {
      editorialPages.delete(path);
      return null;
    });
    editorialPages.set(path, request);
  }
  return editorialPages.get(path);
}

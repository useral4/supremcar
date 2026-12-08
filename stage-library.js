function createStageLibrary(openFromSearch) {
  const find = selector => document.querySelector(selector);
  const query = find('#library-query');
  const searchForm = find('#library-search');
  const suggestions = find('#library-suggestions');
  const clearSearch = find('#library-search-clear');
  const catalogScroll = find('#library-scroll');
  const results = find('#library-results');
  const filters = find('.library-filters');
  const gallery = find('#portfolio-photo');
  const portfolioOptions = find('#portfolio-options');
  const portfolioOverview = find('#portfolio-overview');
  const portfolioDetail = find('#portfolio-detail');
  const portfolioBack = find('#portfolio-back');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const player = createClipPlayer(find('#library-detail-photo'));
  const detailPhoto = find('#library-detail-photo');
  const categories = ['Все услуги', ...groups.map(group => group.name), 'По маркам'];
  const portfolioOrder = portfolioGroups.flatMap(([, paths]) => paths)
    .map(path => works.find(item => item.path === path))
    .sort((a, b) => workFrames[b.path].length - workFrames[a.path].length);
  let filter = 0, selected = -1, revision = 0, galleryAnimation;
  let visibleWorks = portfolioOrder, portfolioFilter = 0, portfolioScroll = 0, workTrigger;
  let openedPath, detailRevision = 0;
  let searchTimer, suggestionItems = [], suggestionIndex = -1;

  const create = (tag, text, parent) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (parent) parent.append(node);
    return node;
  };
  const icon = '<svg aria-hidden="true"><use href="#next-icon"/></svg>';
  const brandIndex = categories.length - 1;
  const search = createCatalogSearch(groups, brands);
  const motions = new WeakMap();
  const listRevisions = new WeakMap();
  const easing = 'cubic-bezier(.22,1,.36,1)';

  async function changeList(target, update, motion = '') {
    const revision = (listRevisions.get(target) ?? 0) + 1;
    listRevisions.set(target, revision);
    motions.get(target)?.cancel();
    const animate = motion && !reduce.matches && target.getClientRects().length;
    const filterChange = motion === 'filter';
    if (animate && filterChange && target.childElementCount) {
      const exit = target.animate([{opacity: 1}, {opacity: .18}], {duration: 90, fill: 'forwards'});
      motions.set(target, exit);
      try { await exit.finished; } catch { return; }
      exit.cancel();
      if (listRevisions.get(target) !== revision) return;
    }
    update();
    if (!animate) return;
    motions.set(target, target.animate([{opacity: .45, transform: `translateY(${filterChange ? 9 : 4}px)`,
      clipPath: filterChange ? 'inset(0 0 7% 0)' : 'inset(0)'},
    {opacity: 1, transform: 'translateY(0)', clipPath: 'inset(0)'}], {duration: filterChange ? 280 : 180, easing}));
  }

  const scope = () => filter === 0 ? [] : filter === brandIndex ? brands : [groups[filter - 1]];

  function renderCatalog(motion) {
    clearTimeout(searchTimer);
    const term = query.value.trim();
    const source = scope();
    const matches = term ? search(term, source) : (source.length ? source : groups)
      .flatMap(group => group.entries.map(([name, path]) => ({name, path, group})));
    const grouped = new Map();
    for (const match of matches) {
      if (!grouped.has(match.group)) grouped.set(match.group, []);
      grouped.get(match.group).push(match);
    }
    [...filters.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === filter)));
    const content = document.createDocumentFragment();
    for (const [group, entries] of grouped) {
      const section = create('section', '', content);
      create('h2', group.name, section);
      const list = create('ul', '', section);
      for (const {name, path} of entries) {
        const link = create('a', '', create('li', '', list));
        link.href = serviceHref(path);
        link.dataset.servicePath = path;
        const photo = catalogPhoto(path);
        if (photo) {
          const thumb = create('img');
          thumb.loading = 'lazy';
          thumb.decoding = 'async';
          thumb.width = 96;
          thumb.height = 54;
          thumb.alt = '';
          thumb.src = 'assets/services/thumbs/' + photo.split('/').pop();
          link.append(thumb);
        }
        create('span', name, link);
        if (path === openedPath) link.dataset.lastOpened = '';
        link.insertAdjacentHTML('beforeend', icon);
      }
    }
    if (!matches.length) {
      create('p', filter ? 'Попробуйте поиск по всем услугам.' : 'Попробуйте название детали, услуги или марки.', content);
      if (filter) {
        const all = create('button', 'Искать по всем услугам', content);
        all.type = 'button';
        all.className = 'command';
        all.onclick = () => selectFilter(0);
      }
      const reset = create('button', 'Сбросить поиск', content);
      reset.type = 'button';
      reset.className = 'command';
      reset.onclick = () => { query.value = ''; selectFilter(0); query.focus(); closeSuggestions(); };
    }
    void changeList(results, () => {
      results.replaceChildren(content);
      find('#library-count').textContent = matches.length ? 'Найдено: ' + matches.length : 'Ничего не найдено';
    }, motion);
    clearSearch.hidden = !query.value;
  }

  function closeSuggestions() {
    suggestions.hidden = true;
    query.setAttribute('aria-expanded', 'false');
    query.removeAttribute('aria-activedescendant');
    suggestionIndex = -1;
  }

  function showSuggestions() {
    suggestionIndex = -1;
    query.removeAttribute('aria-activedescendant');
    const term = query.value.trim();
    suggestionItems = search(term, scope(), true).slice(0, 5);
    if (!suggestionItems.length) { closeSuggestions(); return; }
    const items = suggestionItems.map(({name, path, group}, index) => {
      const option = create('div');
      option.id = 'library-suggestion-' + index;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      const photo = catalogPhoto(path);
      if (photo) {
        const image = create('img', '', option);
        image.alt = '';
        image.width = 52;
        image.height = 30;
        image.src = 'assets/services/thumbs/' + photo.split('/').pop();
      }
      const label = create('span', '', option);
      create('strong', name, label);
      if (name !== group.name) create('small', group.name, label);
      option.addEventListener('pointerdown', event => { if (event.pointerType === 'mouse') event.preventDefault(); });
      option.onclick = () => pickSuggestion(index);
      return option;
    });
    suggestions.replaceChildren(...items);
    suggestions.hidden = false;
    query.setAttribute('aria-expanded', 'true');
  }

  function pickSuggestion(index) {
    const item = suggestionItems[index];
    if (!item) return;
    const rect = suggestions.children[index].getBoundingClientRect();
    renderCatalog();
    closeSuggestions();
    query.blur();
    openFromSearch(item.path, rect.top + rect.height / 2);
  }

  function selectFilter(index) {
    filter = index;
    closeSuggestions();
    renderCatalog('filter');
    if (catalogScroll.scrollTop > 0) catalogScroll.scrollTo({top: 0, behavior: reduce.matches ? 'instant' : 'smooth'});
  }

  function renderWorks(motion) {
    const next = portfolioFilter ? portfolioOrder.filter(item => portfolioGroups[portfolioFilter - 1][1].includes(item.path)) : portfolioOrder;
    [...find('#portfolio-filters').children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === portfolioFilter)));
    const content = document.createDocumentFragment();
    for (const [index, item] of next.entries()) {
      const button = create('button', '', create('li', '', content));
      button.type = 'button';
      const thumb = create('img', '', button);
      thumb.loading = 'lazy';
      thumb.decoding = 'async';
      thumb.width = 480;
      thumb.height = 270;
      thumb.alt = '';
      thumb.src = 'assets/works/thumbs/' + item.path + '.webp';
      const caption = create('span', '', button);
      create('strong', item.car, caption);
      create('span', item.title, caption);
      button.onclick = () => {
        workTrigger = button;
        portfolioScroll = portfolioOverview.scrollTop;
        void showWork(index, true);
      };
    }
    void changeList(portfolioOptions, () => { visibleWorks = next; portfolioOptions.replaceChildren(content); }, motion);
  }

  function closeWork(restoreFocus = false) {
    revision++;
    if (portfolioDetail.hidden) return;
    selected = -1;
    galleryAnimation?.cancel();
    portfolioDetail.hidden = true;
    portfolioOverview.hidden = false;
    portfolioOverview.scrollTop = portfolioScroll;
    if (restoreFocus) workTrigger?.focus({preventScroll: true});
    if (restoreFocus) void changeList(portfolioOptions, () => {}, 'search');
  }

  async function showWork(index, opening = false) {
    const item = visibleWorks[index];
    if (!item || index === selected) return;
    const direction = index >= selected ? 1 : -1;
    const serial = ++revision;
    const old = gallery.lastElementChild;
    const frames = workFrames[item.path] ?? [[item.photo, 'Фотография работы']];
    const pair = create('div');
    pair.className = 'portfolio-pair';
    const loading = frames.map(async ([photo, label]) => {
      const figure = create('figure', '', pair);
      const image = create('img', '', figure);
      image.alt = item.car + ': ' + label.toLocaleLowerCase('ru');
      image.src = 'assets/' + photo;
      const caption = create('figcaption', label, figure);
      try { await image.decode(); } catch {
        image.remove();
        caption.textContent = 'Фото недоступно';
      }
    });
    await Promise.all(loading);
    if (serial !== revision) return;
    selected = index;
    find('.portfolio-prev').disabled = index === 0;
    find('.portfolio-next').disabled = index === visibleWorks.length - 1;
    find('#portfolio-car').textContent = item.car;
    find('#portfolio-title').textContent = item.title;
    galleryAnimation?.cancel();
    gallery.replaceChildren(pair);
    const story = find('#portfolio-story');
    story.replaceChildren();
    const fullPath = '/vypolnennye-raboty/' + item.path;
    create('a', 'Описание и все фото', story).href = localPageHref(fullPath);
    void loadEditorial(fullPath).then(article => {
      if (serial !== revision || !article) return;
      const excerpt = article.querySelector('p');
      if (excerpt) story.prepend(excerpt.cloneNode(true));
    });
    portfolioOverview.hidden = true;
    portfolioDetail.hidden = false;
    if (opening) {
      portfolioDetail.scrollTop = 0;
      if (document.activeElement === workTrigger || document.activeElement === document.body) portfolioBack.focus({preventScroll: true});
    } else portfolioDetail.scrollTop = 0;
    if (reduce.matches) return;
    galleryAnimation = (opening || !old ? portfolioDetail : pair).animate([
      {opacity: .45, transform: 'translateX(' + direction * 8 + 'px)'},
      {opacity: 1, transform: 'translateX(0)'}
    ], {duration: 330, easing: 'cubic-bezier(.22,1,.36,1)'});
  }

  for (const [i, label] of categories.entries()) {
    const button = create('button', label, filters);
    button.type = 'button';
    button.onclick = () => { if (i !== filter) selectFilter(i); };
  }
  for (const [i, label] of ['Все работы', ...portfolioGroups.map(([name]) => name)].entries()) {
    const button = create('button', label, find('#portfolio-filters'));
    button.type = 'button';
    button.onclick = () => { if (i !== portfolioFilter) { portfolioFilter = i; renderWorks('filter'); } };
  }
  portfolioBack.onclick = () => closeWork(true);
  find('.portfolio-prev').onclick = () => void showWork(selected - 1);
  find('.portfolio-next').onclick = () => void showWork(selected + 1);
  query.addEventListener('focus', showSuggestions);
  query.addEventListener('input', event => {
    if (event.isComposing) return;
    clearSearch.hidden = !query.value;
    showSuggestions();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderCatalog('search'), 110);
  });
  query.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !suggestions.hidden) {
      event.preventDefault(); closeSuggestions();
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      if (suggestions.hidden) showSuggestions();
      if (suggestions.hidden) return;
      event.preventDefault();
      const size = suggestionItems.length;
      const base = suggestionIndex < 0 && event.key === 'ArrowUp' ? 0 : suggestionIndex;
      suggestionIndex = (base + (event.key === 'ArrowDown' ? 1 : -1) + size) % size;
      [...suggestions.children].forEach((option, i) => option.setAttribute('aria-selected', String(i === suggestionIndex)));
      const active = suggestions.children[suggestionIndex];
      query.setAttribute('aria-activedescendant', active.id);
      if (active.offsetTop + active.offsetHeight > suggestions.scrollTop + suggestions.clientHeight) {
        suggestions.scrollTop = active.offsetTop + active.offsetHeight - suggestions.clientHeight;
      } else if (active.offsetTop < suggestions.scrollTop) suggestions.scrollTop = active.offsetTop;
    }
  });
  searchForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!suggestions.hidden && suggestionIndex >= 0) { pickSuggestion(suggestionIndex); return; }
    closeSuggestions();
    renderCatalog('search');
  });
  clearSearch.onclick = () => { query.value = ''; renderCatalog('search'); query.focus(); closeSuggestions(); };
  catalogScroll.addEventListener('scroll', closeSuggestions, {passive: true});
  document.addEventListener('pointerdown', event => { if (!searchForm.contains(event.target)) closeSuggestions(); });
  searchForm.addEventListener('focusout', event => {
    if (event.relatedTarget && !searchForm.contains(event.relatedTarget)) closeSuggestions();
  });
  renderCatalog();

  function openService(path) {
    closeSuggestions();
    const group = [...groups, ...brands].find(g => g.entries.some(([, href]) => href === path));
    if (!group) return;
    const title = group.entries.find(([, href]) => href === path)[0];
    const {description, zone} = servicePresentation(path, {group});
    const wide = catalogPhoto(path);
    openedPath = path;
    for (const link of results.querySelectorAll('a')) {
      link.toggleAttribute('data-last-opened', link.dataset.servicePath === path);
    }
    find('#library-detail-title').textContent = title;
    find('#library-detail-description').textContent = description;
    find('#library-detail-zone').textContent = wide ? 'Иллюстрация' : zone + ' · Иллюстрация';
    const more = find('#library-detail-more');
    more.replaceChildren();
    const {article, related} = serviceDetails(path, group);
    if (article) {
      create('h2', 'Что учитывают при работе', more);
      create('p', article[0], more);
      create('h2', 'От чего зависит стоимость', more);
      create('p', article[1], more);
    }
    if (related.length) {
      create('h2', 'Связанные услуги', more);
      const list = create('ul', '', more);
      for (const [label, href] of related) {
        const link = create('a', label, create('li', '', list));
        link.href = serviceHref(href);
        link.dataset.servicePath = href;
      }
    }
    const editorial = create('div', '', more);
    editorial.prepend(create('a', 'Полное описание услуги'));
    editorial.firstElementChild.href = localPageHref(path);
    find('#service-detail .library-scroll').scrollTop = 0;
    const serial = ++detailRevision;
    void loadEditorial(path).then(article => {
      if (serial !== detailRevision || !article?.children.length) return;
      editorial.replaceChildren(article.cloneNode(true));
    });
    player.stop();
    const key = serviceClips[path];
    if (!wide && !key) return;
    const src = wide ? 'assets/' + wide : 'assets/clips/' + key + '.webp';
    detailPhoto.classList.toggle('is-wide', Boolean(wide));
    detailPhoto.style.backgroundImage = wide ? '' : 'url("' + src + '")';
    const still = new Image();
    still.alt = wide ? 'Иллюстрация: ' + title.toLocaleLowerCase('ru') : '';
    still.src = src;
    return {
      ready: still.decode().then(() => {
        if (wide && serial === detailRevision) detailPhoto.replaceChildren(still);
      }).catch(() => {}),
      play() {
        if (wide || serial !== detailRevision || reduce.matches) return;
        void player.play(path, () => {});
      }
    };
  }

  return {
    openService,
    closeSuggestions,
    prepareWorks() { if (!portfolioOptions.children.length) renderWorks(); },
    leaveWorks: closeWork,
    backWork() {
      if (portfolioDetail.hidden) return false;
      closeWork(true);
      return true;
    },
    hasService: path => [...groups, ...brands].some(g => g.entries.some(([, href]) => href === path)),
    shiftWork(direction) {
      if (portfolioDetail.hidden) return false;
      void showWork(selected + direction);
      return true;
    },
    lastServiceLink: () => results.querySelector('[data-last-opened]'),
    leaveService() { detailRevision++; player.stop(); detailPhoto.style.backgroundImage = ''; }
  };
}

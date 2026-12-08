function createCatalogSearch(groups, brands) {
  const normalize = value => value.toLocaleLowerCase('ru').replaceAll('ё', 'е');
  const stop = new Set(['в', 'по', 'на', 'для', 'и', 'у', 'к', 'москва', 'москве']);
  const words = value => (normalize(value).match(/[\p{L}\p{N}]+/gu) ?? []).filter(word => !stop.has(word));
  const stem = word => word.length < 5 ? word : word.replace(/(иями|ами|ями|ыми|ими|ого|его|ому|ему|ая|яя|ое|ее|ые|ие|ую|юю|ый|ий|ой|ом|ем|ах|ях|ов|ев|ам|ям|а|я|ы|и|у|ю|е|о)$/u, '');
  const aliases = {
    'kuzovnoj-remont': 'рихтовка кузовщина ремонт кузова',
    'remont-posle-dtp': 'авария удар',
    'vytyagivanie-vmyatin-bez-pokraski': 'пдр pdr выправить выровнять вмятины',
    'vytyagivanie-vmyatin-avtomobilya': 'выправить выровнять вмятины',
    'pokraska-avto': 'покрасить автомобиль машина окраска',
    'pokraska-perednego-bampera-avto': 'покрасить передний бампер',
    'pokraska-zadnego-bampera-avto': 'покрасить задний бампер',
    'polirovka-kuzova-avtomobilya': 'полировать отполировать кузов',
    'polirovka-far': 'отполировать оптика мутные фары',
    'polirovka-stekol-avtomobilya': 'лобовое ветровое стекло стекл',
    'himchistka-salona-avtomobilya': 'химка чистка обивки сидения текстиль пятна',
    'peretyazhka-salona-alkantaroj': 'алькантара потолок',
    'pereshivka-salona-avtomobilya': 'перетяжка обивка сидений',
    'nano-pokrytiya': 'нано нанопокрытие',
    'moyka-avtomobiley': 'помыть автомобиль автомойка'
  };
  const brandAliases = {bmw:'бмв', mercedes:'мерседес мерс', audi:'ауди', lexus:'лексус', toyota:'тойота',
    volkswagen:'фольксваген фолькс ваг vw', skoda:'шкода', porsche:'порше', 'land rover':'ленд ровер',
    'range rover':'рендж ровер', kia:'киа', hyundai:'хендай хундай', nissan:'ниссан', mazda:'мазда',
    honda:'хонда', volvo:'вольво', ford:'форд', infiniti:'инфинити', mitsubishi:'митсубиси',
    jaguar:'ягуар', subaru:'субару', bentley:'бентли', genesis:'дженезис', mini:'мини'};
  const index = [...groups, ...brands].flatMap(group => group.entries.map(([name, path]) => ({
    name, path, group, title: words(name), slug: words(path.split('/').pop()),
    alias: words((aliases[path.split('/').pop()] ?? '') + ' ' + (brandAliases[normalize(group.name)] ?? ''))
  })));
  const suggestions = ['/kuzovnoj-remont', '/pokraska-avto', '/himchistka-salona-avtomobilya', '/detejling'];
  const letters = 'qwertyuiop[]asdfghjkl;\'zxcvbnm,.';
  const cyrillic = 'йцукенгшщзхъфывапролджэячсмитьбю';
  const layout = (value, from, to) => Array.from(normalize(value), c => to[from.indexOf(c)] ?? c).join('');

  function oneEdit(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    const gap = Array.from(a).findIndex((letter, i) => letter !== b[i]);
    if (gap < 0) return true;
    if (a.length !== b.length) return a.length > b.length
      ? a.slice(gap + 1) === b.slice(gap) : a.slice(gap) === b.slice(gap + 1);
    return a.slice(gap + 1) === b.slice(gap + 1) ||
      (a[gap] === b[gap + 1] && a[gap + 1] === b[gap] && a.slice(gap + 2) === b.slice(gap + 2));
  }

  function match(entry, terms, fuzzy) {
    let score = entry.title.join(' ') === terms.join(' ') ? 20 : 0;
    for (const term of terms) {
      const base = stem(term);
      const sameForm = word => word === term || (base.length >= 3 && stem(word) === base);
      if (entry.title.some(word => word === term)) score += 12;
      else if (entry.title.some(sameForm)) score += 10;
      else if (entry.title.some(word => word.startsWith(term))) score += 8;
      else if (entry.alias.some(sameForm)) score += 6;
      else if (entry.alias.some(word => term.length >= 3 && word.startsWith(term))) score += 4;
      else if (entry.slug.some(word => word === term)) score += 3;
      else if (fuzzy && term.length >= 4 && [...entry.title, ...entry.alias].some(word =>
        (word.length >= 4 && oneEdit(word, term)) || (base.length >= 4 && oneEdit(stem(word), base)))) {
        score += oneEdit(entry.title[0] ?? '', term) || oneEdit(stem(entry.title[0] ?? ''), base) ? 3 : 1;
      }
      else return 0;
    }
    return score;
  }

  return function search(raw, scope = [], defaults = false) {
    const terms = words(raw);
    const candidates = scope.length ? index.filter(entry => scope.includes(entry.group)) : index;
    if (!terms.length) return defaults ? suggestions.map(path => candidates.find(entry => entry.path === path)).filter(Boolean) : [];
    const rank = (tokens, fuzzy = false) => candidates.map(entry => ({entry, score: match(entry, tokens, fuzzy)}))
      .filter(item => item.score).sort((a, b) => b.score - a.score).map(item => item.entry);
    let hits = rank(terms);
    if (!hits.length) hits = rank(words(layout(raw, letters, cyrillic)));
    if (!hits.length) hits = rank(words(layout(raw, cyrillic, letters)));
    if (!hits.length) hits = rank(terms, true);
    return hits;
  };
}

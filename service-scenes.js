const wideServicePhotos = new Map([
  ['/pokraska-avto', 'studio/prep-body-wide.webp'],
  ['/pokraska-avto/pokraska-bampera-avtomobilya', 'studio/prep-bumper-wide.webp'],
  ['/pokraska-avto/pokraska-dverej-avtomobilya', 'studio/prep-door-wide.webp'],
  ['/pokraska-avto/pokraska-kryshi-avtomobilya', 'studio/prep-roof-wide.webp'],
  ['/detejling', 'studio/detailing-wide.webp'],
  ['/himchistka-salona-avtomobilya', 'studio/cabin-extraction.webp'],
  ['/detejling/detejling-salona-avtomobilya', 'studio/cabin-detail-brush.webp'],
  ['/khimchistka-salona-avtomobilya/khimchistka-kozhanogo-salona', 'studio/cabin-leather.webp'],
  ['/tyuning-atele/pereshivka-salona-avtomobilya', 'studio/cabin-sewing.webp'],
  ['/tyuning-atele/pereshivka-salona-avtomobilya/peretyazhka-salona-alkantaroj', 'studio/cabin-alcantara.webp']
]);

const catalogStudioPhotos = new Map([
  ['kuzovnoj-remont', 'body-repair'],
  ['vosstanovlenie-geometrii', 'geometry'],
  ['remont-posle-dtp', 'collision'],
  ['zhestyanye-raboty', 'metalwork'],
  ['vytyagivanie-vmyatin-avtomobilya', 'dent-pull'],
  ['vytyagivanie-vmyatin-bez-pokraski', 'dent-pdr'],
  ['vosstanovlenie-bampera-avtomobilya', 'bumper-restore'],
  ['remont-porogov', 'sill'],
  ['pokraska-vmyatin', 'dent-paint'],
  ['pokraska-dorogikh-avtomobilej', 'premium-paint'],
  ['pokraska-perednego-bampera-avto', 'front-bumper-paint'],
  ['pokraska-zadnego-bampera-avto', 'rear-bumper-paint'],
  ['polnaya-pokraska-avtomobilya', 'all-paint'],
  ['pokraska-kuzova-avtomobilya', 'body-paint'],
  ['tyuning-atele', 'tuning-shop'],
  ['tyuning-far', 'light-tuning'],
  ['tyuning-bampera', 'bumper-tuning'],
  ['pereshivka-salona-kozhej', 'leather-upholstery'],
  ['tyuning-reshetki-radiatora', 'grille-tuning'],
  ['vneshnij-tyuning-avtomobilya', 'exterior-tuning'],
  ['tyuning-kapota', 'hood-tuning'],
  ['tyuning-krylev', 'fender-tuning'],
  ['detejling-kuzova-avtomobilya', 'body-detail'],
  ['polirovka-tsarapin', 'scratch-polish'],
  ['polirovka-far', 'headlight-polish'],
  ['polirovka-stekol-avtomobilya', 'glass-polish'],
  ['polirovka-bampera', 'bumper-polish'],
  ['zashchitnaya-polirovka-kuzova', 'protective-polish'],
  ['polirovka-kuzova-avtomobilya-v-detejling-tsentre', 'studio-polish'],
  ['glubokaya-polirovka-avto', 'deep-polish'],
  ['nano-pokrytiya', 'nano-coating'],
  ['moyka-avtomobiley', 'exterior-wash'],
  ['mojka-salona', 'interior-wash'],
  ['detejling-i-remont-mototsiklov', 'motorcycle-service'],
  ['predprodazhnaya-podgotovka-avto', 'presale'],
  ['vosstanovlenie-retro-avtomobilej', 'retro']
]);

function catalogPhoto(path) {
  const file = catalogStudioPhotos.get(path.split('/').pop());
  return wideServicePhotos.get(path)
    ?? (path === '/polirovka-kuzova-avtomobilya' ? 'studio/paint.webp' : null)
    ?? (file ? 'services/' + file + '.webp' : null);
}

// Coordinates refer to the original photo, not to the viewport.
const serviceFrames = {
  full: ['body', .50, .53, 1, 'Кузов целиком'],
  structure: ['body', .50, .64, 1.72, 'Кузов и пороги'],
  nose: ['body', .13, .57, 2.45, 'Передняя часть кузова'],
  rear: ['body', .88, .53, 2.7, 'Задний бампер'],
  bumper: ['body', .09, .61, 2.9, 'Передний бампер'],
  hood: ['body', .25, .48, 2.65, 'Капот'],
  door: ['body', .51, .55, 2.38, 'Дверь и боковая панель'],
  dent: ['body', .62, .53, 2.95, 'Боковая панель'],
  arch: ['body', .24, .61, 2.75, 'Крыло и колёсная арка'],
  sill: ['body', .49, .69, 3.05, 'Порог'],
  light: ['body', .13, .55, 3.45, 'Передняя фара'],
  grille: ['body', .08, .59, 3.4, 'Передний бампер и решётка'],
  gloss: ['body', .60, .51, 2.85, 'Лакокрасочное покрытие'],
  finish: ['body', .73, .48, 3.25, 'Поверхность кузова'],
  glass: ['body', .49, .40, 2.95, 'Стёкла автомобиля'],
  roof: ['roof', .51, .49, 1.81, 'Крыша, вид сверху'],
  cabin: ['cabin', .5, .52, 1.13, 'Салон автомобиля'],
  seats: ['cabin', .38, .56, 1.55, 'Сиденья и обивка'],
  leather: ['leather', .31, .55, 1.58, 'Кожаная обивка'],
  alcantara: ['alcantara', .34, .53, 1.6, 'Отделка алькантарой'],
  wash: ['body', .43, .52, 1.42, 'Наружные поверхности'],
  moto: ['motorcycle', .42, .65, 1.42, 'Мотоцикл'],
  retro: ['retro', .50, .59, 1.18, 'Кузов ретроавтомобиля']
};

const serviceScenes = new Map([
  ['kuzovnoj-remont','full'],
  ['vosstanovlenie-geometrii','structure'],
  ['remont-posle-dtp','nose'],
  ['zhestyanye-raboty','door'],
  ['vytyagivanie-vmyatin-avtomobilya','dent'],
  ['vytyagivanie-vmyatin-bez-pokraski','dent'],
  ['vosstanovlenie-bampera-avtomobilya','bumper'],
  ['remont-porogov','sill'],
  ['pokraska-avto','gloss'],
  ['pokraska-vmyatin','dent'],
  ['pokraska-dorogikh-avtomobilej','finish'],
  ['pokraska-bampera-avtomobilya','bumper'],
  ['pokraska-perednego-bampera-avto','bumper'],
  ['pokraska-zadnego-bampera-avto','rear'],
  ['polnaya-pokraska-avtomobilya','full'],
  ['pokraska-dverej-avtomobilya','door'],
  ['pokraska-kryshi-avtomobilya','roof'],
  ['pokraska-kuzova-avtomobilya','full'],
  ['tyuning-atele','nose'],
  ['tyuning-far','light','Работы с оптикой. Возможность доработки зависит от конструкции и состояния фары.'],
  ['tyuning-bampera','bumper','Доработка внешнего вида бампера. Вариант установки и подгонки зависит от автомобиля и детали.'],
  ['pereshivka-salona-avtomobilya','seats','Обивку сиденья заменяют целиком или обновляют отдельные вставки. Перед пошивом согласуют материал, цвет и строчку.','Пошив новой обивки'],
  ['peretyazhka-salona-alkantaroj','alcantara','Алькантарой можно перетянуть потолок или отдельные элементы салона. Материал заметен по матовой поверхности и короткому ворсу.','Отделка потолка'],
  ['pereshivka-salona-kozhej','leather','Перешивка салона кожей. Материал, цвет и форму строчки выбирают с учётом исходной обивки.'],
  ['tyuning-reshetki-radiatora','grille','Доработка решётки радиатора. Перед установкой проверяют посадку, крепления и совместимость с автомобилем.'],
  ['vneshnij-tyuning-avtomobilya','full','Изменения внешнего вида кузова. Детали, способ установки и необходимость окраски обсуждают отдельно.'],
  ['tyuning-kapota','hood','Доработка капота с учётом конструкции детали и её креплений.'],
  ['tyuning-krylev','arch','При тюнинге крыльев учитывают посадку деталей, зазоры и пространство в колёсной арке.'],
  ['detejling','finish'],
  ['detejling-salona-avtomobilya','cabin','Уход за салоном включает работу с мелкими деталями: дефлекторами, стыками панели и декоративными вставками. Способ очистки зависит от поверхности.','Уход за панелью'],
  ['detejling-kuzova-avtomobilya','gloss','При детейлинге кузова осматривают покрытие и подбирают уход с учётом загрязнений и дефектов.'],
  ['polirovka-kuzova-avtomobilya','gloss'],
  ['polirovka-tsarapin','dent','Полировка может убрать мелкие дефекты лака. Глубокие царапины, затронувшие краску, требуют другого ремонта.'],
  ['polirovka-far','light','Полировка наружной поверхности фар помогает убрать поверхностное помутнение. Внутренние дефекты таким способом не устраняются.'],
  ['polirovka-stekol-avtomobilya','glass','Перед полировкой стекла оценивают глубину дефекта. Сколы и трещины требуют другого способа ремонта.'],
  ['polirovka-bampera','bumper','Полировка подходит для поверхностных потёртостей на окрашенном бампере. Повреждение самой краски оценивают отдельно.'],
  ['zashchitnaya-polirovka-kuzova','finish','Подготовка покрытия и нанесение защитного состава. Подходящий вариант зависит от состояния лакокрасочного покрытия.'],
  ['polirovka-kuzova-avtomobilya-v-detejling-tsentre','gloss','Перед полировкой проверяют покрытие и определяют, какие царапины и потёртости можно убрать без окраски.'],
  ['glubokaya-polirovka-avto','finish','Для коррекции заметных дефектов лака подбирают абразив и число проходов по состоянию покрытия.'],
  ['nano-pokrytiya','finish','Защитное покрытие наносят на подготовленную поверхность. Состав и требования к уходу уточняют перед работой.'],
  ['himchistka-salona-avtomobilya','cabin','Удаление пятен и въевшейся грязи с тканевых сидений, ковролина и других текстильных поверхностей. Способ чистки подбирают по материалу.','Чистка ткани и ковров'],
  ['khimchistka-kozhanogo-salona','leather','Отдельная обработка кожаной обивки: очистка поверхности кресел и швов с учётом состояния кожи.','Очистка кожаных кресел'],
  ['moyka-avtomobiley','wash','Мойка наружных поверхностей автомобиля. Объём работ зависит от выбранного варианта мойки.'],
  ['mojka-salona','seats','Уборку и очистку салона подбирают по материалам обивки и характеру загрязнений.'],
  ['detejling-i-remont-mototsiklov','moto'],
  ['predprodazhnaya-podgotovka-avto','full'],
  ['vosstanovlenie-retro-avtomobilej','retro']
].map(([slug, shot, description, photoZone]) => [slug, {shot, description, photoZone}]));

const brandSceneTypes = [
  ['kuzovnoj-remont', 'structure', 0],
  ['pokraska', 'gloss', 1],
  ['tyuning-atele', 'nose', 2],
  ['polirovka', 'gloss', 4],
  ['detejling', 'finish', 3],
  ['pereshivka-salona', 'seats', -1]
];

function servicePresentation(path, {group}) {
  const slug = path.split('/').pop();
  const scene = serviceScenes.get(slug);
  const groupIndex = groups.indexOf(group);
  if (groupIndex >= 0 && !scene) throw Error('Missing service scene: ' + path);
  const kind = !scene && brandSceneTypes.find(([prefix]) => slug.startsWith(prefix));
  const shot = scene?.shot ?? kind?.[1] ?? 'full';
  const description = detailDescriptions.get(slug) ?? scene?.description ?? groupDescriptions[scene ? groupIndex : kind?.[2]]
    ?? (kind ? serviceScenes.get('pereshivka-salona-avtomobilya').description
      : group.entries.length > 1 ? 'Выберите работу для этой марки в списке ниже.'
        : 'Доступные работы для этой марки можно уточнить в SupRemCar.');
  const [photo, x, y, zoom, zone] = serviceFrames[shot];
  return {shot, photo, x, y, zoom, zone: scene?.photoZone ?? zone, description};
}

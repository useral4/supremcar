const site = 'https://supremcar.ru';

const groups = [
  ['Кузовной ремонт', 'kuzovnoj-remont', [
    ['Восстановление геометрии кузова', 'vosstanovlenie-geometrii'],
    ['Ремонт после ДТП', 'remont-posle-dtp'],
    ['Жестяные работы', 'zhestyanye-raboty'],
    ['Вытягивание вмятин автомобиля', 'vytyagivanie-vmyatin-avtomobilya'],
    ['Удаление вмятин без покраски', 'vytyagivanie-vmyatin-bez-pokraski'],
    ['Восстановление бампера автомобиля', 'vosstanovlenie-bampera-avtomobilya'],
    ['Ремонт порогов', 'remont-porogov']
  ]],
  ['Покраска авто', 'pokraska-avto', [
    ['Покраска вмятин', 'pokraska-vmyatin'],
    ['Покраска дорогих автомобилей', 'pokraska-dorogikh-avtomobilej'],
    ['Покраска бампера автомобиля', 'pokraska-bampera-avtomobilya'],
    ['Покраска переднего бампера', 'pokraska-bampera-avtomobilya/pokraska-perednego-bampera-avto'],
    ['Покраска заднего бампера', 'pokraska-bampera-avtomobilya/pokraska-zadnego-bampera-avto'],
    ['Полная покраска автомобиля', 'polnaya-pokraska-avtomobilya'],
    ['Покраска дверей автомобиля', 'pokraska-dverej-avtomobilya'],
    ['Покраска крыши автомобиля', 'pokraska-kryshi-avtomobilya'],
    ['Покраска кузова автомобиля', 'pokraska-kuzova-avtomobilya']
  ]],
  ['Тюнинг-ателье', 'tyuning-atele', [
    ['Тюнинг фар', 'tyuning-far'],
    ['Тюнинг бампера', 'tyuning-bampera'],
    ['Перешивка салона автомобиля', 'pereshivka-salona-avtomobilya'],
    ['Перетяжка салона алькантарой', 'pereshivka-salona-avtomobilya/peretyazhka-salona-alkantaroj'],
    ['Перешивка салона кожей', 'pereshivka-salona-avtomobilya/pereshivka-salona-kozhej'],
    ['Тюнинг решётки радиатора', 'tyuning-reshetki-radiatora'],
    ['Внешний тюнинг автомобиля', 'vneshnij-tyuning-avtomobilya'],
    ['Тюнинг капота', 'tyuning-kapota'],
    ['Тюнинг крыльев', 'tyuning-krylev']
  ]],
  ['Детейлинг', 'detejling', [
    ['Детейлинг салона', 'detejling-salona-avtomobilya'],
    ['Детейлинг кузова', 'detejling-kuzova-avtomobilya']
  ]],
  ['Полировка автомобиля', 'polirovka-kuzova-avtomobilya', [
    ['Полировка царапин', 'polirovka-tsarapin'],
    ['Полировка фар', 'polirovka-far'],
    ['Полировка стёкол автомобиля', 'polirovka-stekol-avtomobilya'],
    ['Полировка бампера', 'polirovka-bampera'],
    ['Защитная полировка кузова', 'zashchitnaya-polirovka-kuzova'],
    ['Полировка кузова в детейлинг-центре', 'polirovka-kuzova-avtomobilya-v-detejling-tsentre'],
    ['Глубокая полировка авто', 'glubokaya-polirovka-avto'],
    ['Nano-покрытия', 'nano-pokrytiya']
  ]],
  ['Химчистка салона', 'himchistka-salona-avtomobilya', [
    ['Химчистка кожаного салона', '/khimchistka-salona-avtomobilya/khimchistka-kozhanogo-salona']
  ]],
  ['Мойка', '', [
    ['Мойка автомобилей', '/moyka-avtomobiley'],
    ['Мойка салона', '/mojka-salona']
  ]],
  ['Другие услуги', '', [
    ['Детейлинг и ремонт мотоциклов', '/detejling-i-remont-mototsiklov'],
    ['Предпродажная подготовка авто', '/predprodazhnaya-podgotovka-avto'],
    ['Восстановление ретроавтомобилей', '/vosstanovlenie-retro-avtomobilej']
  ]]
].map(([name, base, entries]) => ({
  name, entries: [
    ...(base ? [[name, '/' + base]] : []),
    ...entries.map(([label, slug]) => [label, slug.startsWith('/') ? slug : '/' + base + '/' + slug])
  ]
}));

const brandGroups = [
  ['Lexus','lexus','pokraska-lexus tyuning-atele-lexus polirovka-lexus kuzovnoj-remont-lexus detejling-lexus'],
  ['Mercedes-Benz','mercedes','detejling-mercedes kuzovnoj-remont-mersedes polirovka-mercedes tyuning-atele-mercedes pokraska-mersedes pereshivka-salona-mercedes'],
  ['BMW','bmw','pokraska-bmw tyuning-atele-bmw polirovka-bmv kuzovnoj-remont-bmw pereshivka-salona-bmw detejling-bmw'],
  ['Porsche','porsche','kuzovnoj-remont-porsche pokraska-porsche'],
  ['Lamborghini','lamborghini','kuzovnoj-remont-lamborghini pokraska-lamborghini'],
  ['Bentley','bentley','kuzovnoj-remont-bentley pokraska-bentley'],
  ['Audi','audi','pereshivka-salona-audi tyuning-atele-audi'],
  ['Rolls-Royce','rolls-royce','pokraska-rolls-royce'],
  ['Jaguar','jaguar','kuzovnoj-remont-jaguar pokraska-jaguar'],
  ['Opel','opel'],['Nissan','nissan'],['Chevrolet','chevrolet'],['Ford','ford'],
  ['Honda','honda'],['Hyundai','hyundai'],['Kia','kia'],['Mazda','mazda'],['Renault','renault']
];

const brandLabels = [
  ['kuzovnoj-remont','Кузовной ремонт'],['pokraska','Покраска'],['tyuning-atele','Тюнинг-ателье'],
  ['polirovka','Полировка'],['detejling','Детейлинг'],['pereshivka-salona','Перешивка салона']
];
const brands = brandGroups.map(([name, base, services]) => ({
  name, entries: [[name, '/' + base], ...(services ? services.split(' ').map(slug => [
    brandLabels.find(([prefix]) => slug.startsWith(prefix))[1] + ' ' + name, '/' + base + '/' + slug
  ]) : [])]
}));

const works = [
  { car: 'Audi A4', title: 'Ремонт крыла и бампера', photo: 'case-audi.png', path: 'audi-a4-remont-kryla-i-bampera' },
  { car: 'Mercedes G63', title: 'Восстановление бампера', photo: 'case-mercedes.png', path: 'mercedes-g63-restavratsiya-bampera' },
  { car: 'Jaguar XF', title: 'Полировка кузова, стёкол и фар', photo: 'case-jaguar.png', path: 'jaguar-xf-polirovka-kuzova-stekol-i-far' },
  { car: 'Jaguar XE', title: 'Удаление царапин', photo: 'case-xe.webp', path: 'jaguar-xe-udalenie-tsarapin' },
  { car: 'Honda HR-V', title: 'Замена цвета', photo: 'case-honda.webp', path: 'honda-hr-v-zamena-tsveta' },
  { car: 'Subaru Forester', title: 'Восстановление кузова и замена цвета', photo: 'case-subaru.webp', path: 'zamena-tsveta-na-subaru-forester' },
  { car: 'Mazda RX-7', title: 'Детейлинг и полировка', photo: 'case-mazda.webp', path: 'mazda-rx-7' },
  { car: 'Ducati Multistrada', title: 'Покраска дисков и маятников', photo: 'case-ducati.webp', path: 'mototsikl-ducati' },
  { car: 'Cadillac', title: 'Восстановление кузова после аварии', photo: 'case-cadillac.webp', path: 'cadillac' }
];

const workFrames = {
  'audi-a4-remont-kryla-i-bampera': [['case-audi.png', 'Передняя часть автомобиля']],
  'mercedes-g63-restavratsiya-bampera': [['works/mercedes-before.webp', 'До ремонта'], ['works/mercedes-after.webp', 'После ремонта']],
  'jaguar-xf-polirovka-kuzova-stekol-i-far': [['works/xf-before.webp', 'До полировки'], ['works/xf-after.webp', 'После полировки']],
  'jaguar-xe-udalenie-tsarapin': [['works/xe-before.webp', 'До ремонта'], ['works/xe-after.webp', 'После ремонта']],
  'honda-hr-v-zamena-tsveta': [['works/honda-paint.webp', 'Покраска двери'], ['works/honda-after.webp', 'После сборки']],
  'zamena-tsveta-na-subaru-forester': [['works/subaru-strip.webp', 'Разборка кузова'], ['works/subaru-booth.webp', 'В покрасочной камере']],
  'mazda-rx-7': [['works/mazda-process.webp', 'Во время работ'], ['works/mazda-overview.webp', 'Общий вид']],
  'mototsikl-ducati': [['works/ducati-before.webp', 'Снятый диск золотистого цвета'], ['works/ducati-after.webp', 'Снятый диск чёрного цвета']],
  cadillac: [['works/cadillac-before.webp', 'До ремонта'], ['works/cadillac-after.webp', 'После ремонта']]
};

const portfolioGroups = [
  ['Кузовной ремонт', ['cadillac', 'mercedes-g63-restavratsiya-bampera', 'jaguar-xe-udalenie-tsarapin', 'audi-a4-remont-kryla-i-bampera']],
  ['Покраска', ['honda-hr-v-zamena-tsveta', 'zamena-tsveta-na-subaru-forester']],
  ['Детейлинг', ['jaguar-xf-polirovka-kuzova-stekol-i-far', 'mazda-rx-7']],
  ['Мото', ['mototsikl-ducati']]
];

const groupDescriptions = [
  'Восстановление кузова после ДТП и локальных повреждений. Способ ремонта зависит от состояния металла, креплений и краски.',
  'Локальная окраска, покраска отдельных кузовных деталей и всего автомобиля. Объём подготовки и окраски определяют после осмотра.',
  'Работы по внешнему тюнингу и перешивке салона. Состав работ зависит от детали, автомобиля и выбранных материалов.',
  'Уход за кузовом и салоном автомобиля. Подходящий объём работ зависит от состояния поверхностей и задачи владельца.',
  'Полировка кузова, фар и стёкол. Возможность убрать конкретный дефект зависит от его глубины и состояния покрытия.',
  'Чистка обивки, ковровых покрытий и других поверхностей салона. Способ обработки выбирают с учётом материала.',
  'На основном сайте SupRemCar отдельно представлены мойка кузова автомобиля и мойка салона.'
];
const detailDescriptions = new Map([
  ['vosstanovlenie-geometrii','После сильного удара изменившиеся зазоры и проблемы с закрыванием дверей могут указывать на деформацию кузова. Возможность восстановления определяют по результатам осмотра и измерений.'],
  ['remont-posle-dtp','При осмотре после аварии проверяют видимые и скрытые повреждения. В зависимости от удара могут потребоваться кузовные работы, замена деталей и окраска.'],
  ['zhestyanye-raboty','Рихтовка и восстановление формы металлических панелей. При сильной деформации или коррозии мастер оценивает, стоит ли ремонтировать деталь или заменить её.'],
  ['vytyagivanie-vmyatin-avtomobilya','На выбор способа ремонта влияют форма вмятины, её расположение и состояние краски. После осмотра станет понятно, нужна ли окраска.'],
  ['vytyagivanie-vmyatin-bez-pokraski','Выправление без окраски возможно, если форма повреждения и состояние покрытия позволяют сохранить краску. Метод выбирают после осмотра.'],
  ['vosstanovlenie-bampera-avtomobilya','При осмотре бампера проверяют пластик, крепления и посадку детали. Если бампер подлежит восстановлению, отдельно определяют, нужна ли окраска.'],
  ['remont-porogov','При повреждении порога сначала проверяют состояние металла и распространение коррозии. По результатам осмотра определяют объём ремонта.'],
  ['pokraska-vmyatin','Если краска повреждена, после выправления вмятины деталь готовят к окраске. Объём работ зависит от площади дефекта и состояния соседнего покрытия.'],
  ['pokraska-dorogikh-avtomobilej','При окраске премиальных автомобилей учитывают особенности оттенка и состояние существующего покрытия. Стоимость и объём подготовки можно уточнить после осмотра.'],
  ['pokraska-bampera-avtomobilya','Перед окраской проверяют, нет ли трещин, вмятин и повреждённых креплений. При необходимости ремонт пластика выполняют до покраски.'],
  ['pokraska-perednego-bampera-avto','Покраска переднего бампера после сколов, потёртостей и царапин. Перед работой оценивают состояние пластика и креплений.'],
  ['pokraska-zadnego-bampera-avto','Покраска заднего бампера после парковочных повреждений. Осмотр покажет, достаточно ли подготовки поверхности или нужен ремонт пластика.'],
  ['polnaya-pokraska-avtomobilya','Окраска всего автомобиля при обновлении покрытия или смене цвета. Разборку и покраску проёмов обсуждают отдельно.'],
  ['pokraska-dverej-avtomobilya','Окраска двери после сколов, царапин или рихтовки. По состоянию детали определяют объём разборки и границы окрашиваемого участка.'],
  ['pokraska-kryshi-avtomobilya','Перед покраской крыши оценивают сколы, вмятины и состояние покрытия. Если пострадал металл, сначала определяют способ его ремонта.'],
  ['pokraska-kuzova-avtomobilya','Покраска кузовных панелей или кузова целиком. Выбор зависит от количества повреждённых деталей и состояния старого покрытия.'],
  ['predprodazhnaya-podgotovka-avto','Подготовка автомобиля к продаже. Работы выбирают по состоянию кузова и салона, чтобы заранее понимать объём и стоимость.'],
  ['detejling-i-remont-mototsiklov','Детейлинг и ремонт мотоциклов в SupRemCar. Возможность работ по конкретной детали и стоимость уточняют после осмотра.'],
  ['vosstanovlenie-retro-avtomobilej','Восстановление ретроавтомобилей. Перед началом работ оценивают состояние кузова и обсуждают, какие детали удастся сохранить.']
]);

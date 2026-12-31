// The whole configurator is described here: projects, steps, fields and options.
// To add an option, add one object to the right "options" list — the site picks it up.
// "price" fields are intentionally absent until prices are agreed with the team.

const T = (hy, ru, en) => ({ hy, ru, en });

window.SAH_CATALOG = {
  services: [
    {
      id: "turnkey", icon: "key",
      label: T("Տուն «բանալին ձեռքին»", "Дом под ключ", "Turnkey house"),
      desc: T("Հիմքից մինչև պատրաստի հարդարված տուն", "От фундамента до готового дома с отделкой", "From foundation to a finished, move-in ready house")
    },
    {
      id: "shell", icon: "frame",
      label: T("Սև կարկաս", "Коробка (черновой вариант)", "Shell (rough build)"),
      desc: T("Հիմք, պատեր, ծածկեր, տանիք՝ առանց ներքին հարդարման", "Фундамент, стены, перекрытия, кровля — без внутренней отделки", "Foundation, walls, slabs and roof — no interior finishing")
    },
    {
      id: "renovation", icon: "brush",
      label: T("Վերանորոգում / հարդարում", "Ремонт / отделка", "Renovation / finishing"),
      desc: T("Աշխատանքներ արդեն կառուցված տանը", "Работы в уже построенном доме", "Work in an existing house")
    }
  ],

  // footprint = [width, depth] in metres for the 3D sketch; roof/floors are the defaults.
  projects: [
    {
      id: "h119", area: 119, floors: "1", roof: "hip", aspect: 1.35, photos: 5,
      label: T("Նախագիծ 119", "Проект 119", "Project 119"),
      desc: T("Մեկհարկանի տուն՝ քառաթեք տանիքով", "Одноэтажный дом с четырёхскатной крышей", "Single-storey house with a hip roof")
    },
    {
      id: "h142", area: 142, floors: "mansard", roof: "gable", aspect: 1.05, photos: 5,
      label: T("Նախագիծ 142", "Проект 142", "Project 142"),
      desc: T("Տուն ձեղնահարկով և ծածկված մուտքով", "Дом с мансардой и крытым крыльцом", "House with an attic floor and a covered porch")
    },
    {
      id: "h255", area: 255, floors: "2", roof: "hip", aspect: 1.2, photos: 5,
      label: T("Նախագիծ 255", "Проект 255", "Project 255"),
      desc: T("Երկհարկանի տուն՝ մեծ տեռասով", "Двухэтажный дом с большой террасой", "Two-storey house with a large terrace")
    },
    {
      id: "custom", area: 160, floors: "2", roof: "hip", aspect: 1.25, photos: 0,
      label: T("Անհատական նախագիծ", "Индивидуальный проект", "Custom project"),
      desc: T("Ճարտարապետը կնախագծի տունը հատուկ ձեզ համար", "Архитектор спроектирует дом специально для вас", "The architect designs a house just for you")
    }
  ],

  steps: [
    {
      id: "service",
      short: T("Ծառայություն", "Услуга", "Service"),
      title: T("Ի՞նչ է պետք", "Что нужно сделать?", "What do you need?"),
      fields: [{ id: "service", type: "cards", required: true, source: "services" }]
    },
    {
      id: "land",
      short: T("Հողամաս", "Участок", "Plot"),
      title: T("Ձեր հողամասը", "Ваш участок", "Your plot"),
      hint: T("Արժեքը կախված է հողամասից՝ նախապատրաստում, թեքություն, կոմունիկացիաներ, ցանկապատի երկարություն։", "Стоимость зависит от участка: подготовка, уклон, коммуникации, длина забора.", "The cost depends on the plot: preparation, slope, utilities, fence length."),
      showIf: (s) => s.service !== "renovation",
      fields: [
        { id: "plotArea", type: "number", min: 150, max: 20000, step: 50, unit: "m2",
          label: T("Հողամասի մակերես", "Площадь участка", "Plot area") },
        { id: "terrain", type: "cards",
          label: T("Ռելիեֆ", "Рельеф", "Terrain"),
          options: [
            { id: "flat", icon: "roofFlat", label: T("Հարթ", "Ровный", "Flat"), desc: T("Առանց լրացուցիչ աշխատանքների", "Без дополнительных работ", "No extra work") },
            { id: "slope", icon: "stairs", label: T("Թեթև թեքություն", "Небольшой уклон", "Gentle slope"), desc: T("Պետք է հարթեցում և հենապատ", "Нужна планировка и подпорная стенка", "Grading and a retaining wall needed") },
            { id: "steep", icon: "stairs", label: T("Զառիթափ", "Крутой склон", "Steep slope"), desc: T("Տերասավորում, ամրացում, բարդ հիմք", "Террасирование, укрепление, сложный фундамент", "Terracing, reinforcement, complex foundation") }
          ] },
        { id: "utilities", type: "cards",
          label: T("Կոմունիկացիաներ", "Коммуникации", "Utilities"),
          options: [
            { id: "connected", icon: "check", label: T("Միացված են", "Подведены", "Connected"), desc: T("Ջուր, գազ, էլեկտրականություն՝ հողամասում", "Вода, газ, электричество уже на участке", "Water, gas and power on the plot") },
            { id: "partial", icon: "plug", label: T("Մասնակի", "Частично", "Partly"), desc: T("Մի մասը պետք է անցկացնել", "Часть нужно подвести", "Some need connecting") },
            { id: "none", icon: "drop", label: T("Չկան", "Нет", "None"), desc: T("Պետք է անցկացնել ամեն ինչ", "Нужно подвести всё", "Everything must be connected") }
          ] }
      ]
    },
    {
      id: "class",
      short: T("Դաս", "Класс дома", "House class"),
      title: T("Ո՞ր գնային դասն է ձեզ հարմար", "Какой класс дома вам подходит?", "Which class suits you?"),
      hint: T("Ընտրությունը կլրացնի նյութերը. դրանք հետո կարող եք փոխել։", "Выбор заполнит материалы — потом любой можно изменить.", "Your choice fills in the materials — you can change any of them later."),
      fields: [{
        id: "quality", type: "cards", required: true,
        options: [
          { id: "econom", icon: "star1", label: T("Էկոնոմ", "Эконом", "Economy"),
            desc: T("Գազաբլոկ, սվաղ, մետաղական կղմինդր, մետաղապլաստե պատուհաններ, լամինատ", "Газоблок, штукатурка, металлочерепица, окна ПВХ, ламинат", "Aerated block, plaster, metal tiles, PVC windows, laminate") },
          { id: "standard", icon: "star2", label: T("Ստանդարտ", "Стандарт", "Standard"),
            desc: T("Տուֆ, տուֆե երեսպատում, փափուկ կղմինդր, ալյումինե պատուհաններ, մանրահատակ", "Туф, облицовка туфом, мягкая черепица, алюминиевые окна, паркет", "Tuff, tuff cladding, shingles, aluminium windows, parquet") },
          { id: "premium", icon: "star3", label: T("Պրեմիում", "Премиум", "Premium"),
            desc: T("Բազալտ, տրավերտին, կերամիկական կղմինդր, պանորամային պատուհաններ, մարմար", "Базальт, травертин, керамическая черепица, панорамные окна, мрамор", "Basalt, travertine, clay tiles, panoramic windows, marble") }
        ]
      }]
    },
    {
      id: "project",
      short: T("Նախագիծ", "Проект", "Project"),
      title: T("Ընտրեք նախագիծը", "Выберите проект", "Choose a project"),
      showIf: (s) => s.service !== "renovation",
      fields: [{ id: "project", type: "project", required: true }]
    },
    {
      id: "house",
      short: T("Տուն", "Дом", "House"),
      title: T("Տան պարամետրերը", "Параметры дома", "House parameters"),
      fields: [
        { id: "area", type: "number", min: 30, max: 1500, step: 5, unit: "m2",
          label: T("Ընդհանուր մակերես", "Общая площадь", "Total area") },
        { id: "floors", type: "choice", showIf: (s) => s.service !== "renovation",
          label: T("Հարկայնություն", "Этажность", "Floors"),
          options: [
            { id: "1", label: T("1 հարկ", "1 этаж", "1 floor") },
            { id: "mansard", label: T("1 հարկ + ձեղնահարկ", "1 этаж + мансарда", "1 floor + attic") },
            { id: "2", label: T("2 հարկ", "2 этажа", "2 floors") }
          ] },
        { id: "bedrooms", type: "stepper", min: 1, max: 8,
          label: T("Ննջասենյակներ", "Спальни", "Bedrooms") },
        { id: "bathrooms", type: "stepper", min: 1, max: 6,
          label: T("Սանհանգույցներ", "Санузлы", "Bathrooms") },
        { id: "basement", type: "toggle", icon: "stairs", showIf: (s) => s.service !== "renovation",
          label: T("Նկուղ", "Подвал", "Basement"),
          desc: T("Տեխնիկական կամ բնակելի նկուղային հարկ", "Технический или жилой цокольный этаж", "Technical or living basement level") },
        { id: "cellar", type: "toggle", icon: "wine",
          label: T("Գինու մառան", "Винный погреб", "Wine cellar"),
          desc: T("Գինու պահպանման սառը սենյակ", "Прохладное помещение для хранения вина", "Cool room for storing wine") },
        { id: "techRoom", type: "toggle", icon: "chip",
          label: T("Տեխնիկական սենյակ (կաթսայատուն)", "Техническое помещение (котельная)", "Technical room (boiler room)"),
          desc: T("Կաթսա, ջրատաքացուցիչ, էլեկտրական վահանակ, ֆիլտրեր", "Котёл, бойлер, электрощит, фильтры воды", "Boiler, water heater, electrical panel, water filters") },
        { id: "laundry", type: "toggle", icon: "drop",
          label: T("Լվացքատուն", "Прачечная", "Laundry room"),
          desc: T("Լվացքի և չորացման մեքենաներ, լվացարան, դարակներ", "Стиральная и сушильная машины, раковина, полки", "Washer, dryer, sink and shelves") }
      ]
    },
    {
      id: "walls",
      short: T("Պատեր", "Стены", "Walls"),
      title: T("Պատերի նյութը", "Материал стен", "Wall material"),
      showIf: (s) => s.service !== "renovation",
      hint: T("Տունը 3D-ում կփոխվի ընտրված քարով։ Ճակատը կարելի է առանձին փոխել։", "Дом в 3D сразу примет выбранный камень. Облицовку фасада можно изменить отдельно.", "The 3D house takes on the chosen stone at once. The facade cladding can be changed separately."),
      fields: [{
        id: "walls", type: "swatches", required: true,
        options: [
          { id: "tuff", tex: "tuff", color: "#C98A68", label: T("Տուֆ", "Туф", "Tuff") },
          { id: "basalt", tex: "basalt", color: "#55595e", label: T("Բազալտ", "Базальт", "Basalt") },
          { id: "block", tex: "aerated", color: "#dedbd5", label: T("Գազաբլոկ", "Газоблок", "Aerated block") },
          { id: "brick", tex: "brick", color: "#9b4a33", label: T("Աղյուս", "Кирпич", "Brick") }
        ]
      }]
    },
    {
      id: "roof",
      short: T("Տանիք", "Кровля", "Roof"),
      title: T("Տանիք", "Кровля", "Roof"),
      showIf: (s) => s.service !== "renovation",
      fields: [
        { id: "roofShape", type: "cards", required: true,
          label: T("Տանիքի ձևը", "Форма крыши", "Roof shape"),
          options: [
            { id: "hip", icon: "roofHip", label: T("Քառաթեք", "Четырёхскатная", "Hip roof") },
            { id: "gable", icon: "roofGable", label: T("Երկթեք", "Двускатная", "Gable roof") },
            { id: "flat", icon: "roofFlat", label: T("Հարթ", "Плоская", "Flat roof") },
            { id: "flatUsable", icon: "roofTerrace", label: T("Շահագործվող հարթ", "Плоская эксплуатируемая", "Usable flat roof"),
              desc: T("Տեռաս տանիքի վրա", "Терраса на крыше", "Terrace on the roof") }
          ] },
        { id: "roofMaterial", type: "swatches", showIf: (s) => s.roofShape === "hip" || s.roofShape === "gable",
          label: T("Տանիքածածկ", "Покрытие", "Roofing"),
          options: [
            { id: "metal", tex: "roof_metal", color: "#4a5058", label: T("Մետաղական կղմինդր", "Металлочерепица", "Metal tiles") },
            { id: "soft", tex: "roof_soft", color: "#3a3d42", label: T("Փափուկ կղմինդր", "Мягкая черепица", "Shingles") },
            { id: "ceramic", tex: "roof_ceramic", color: "#a14d32", label: T("Կերամիկական կղմինդր", "Керамическая черепица", "Clay tiles") }
          ] }
      ]
    },
    {
      id: "facade",
      short: T("Ճակատ", "Фасад", "Facade"),
      title: T("Ճակատի հարդարում", "Отделка фасада", "Facade finish"),
      showIf: (s) => s.service !== "renovation",
      fields: [{
        id: "facade", type: "swatches", required: true,
        options: [
          { id: "tuff", tex: "tuff", color: "#C98A68", label: T("Վարդագույն տուֆ (երեսպատման)", "Розовый облицовочный туф", "Pink cladding tuff") },
          { id: "tuffBlack", tex: "tuffBlack", color: "#4e4440", label: T("Սև տուֆ", "Чёрный туф", "Black tuff") },
          { id: "tuffYellow", tex: "tuffYellow", color: "#e9cf9c", label: T("Դեղին տուֆ", "Жёлтый туф", "Yellow tuff") },
          { id: "basalt", tex: "basalt", color: "#55595e", label: T("Բազալտ", "Базальт", "Basalt") },
          { id: "travertine", tex: "travertine", color: "#E6DAC3", label: T("Տրավերտին", "Травертин", "Travertine") },
          { id: "brick", tex: "brick", color: "#9b4a33", label: T("Աղյուս", "Облицовочный кирпич", "Facing brick") },
          { id: "plaster", tex: "plaster", color: "#F1F1EE", label: T("Դեկորատիվ սվաղ", "Декоративная штукатурка", "Decorative plaster") },
          { id: "ventilated", tex: "ventilated", color: "#8F969D", label: T("Օդափոխվող ճակատ", "Вентилируемый фасад", "Ventilated facade") },
          { id: "wood", tex: "wood", color: "#A9764C", label: T("Փայտ", "Дерево", "Wood") },
          { id: "combined", texMix: ["plaster", "wood", "stoneDark"], color: "linear-gradient(135deg,#F1F1EE 50%,#A9764C 50%)", label: T("Համակցված (սվաղ + փայտ + քար)", "Комбинированный (штукатурка + дерево + камень)", "Combined (plaster + wood + stone)") }
        ]
      }]
    },
    {
      id: "engineering",
      short: T("Պատուհաններ և ինժեներիա", "Окна и инженерия", "Windows & systems"),
      title: T("Պատուհաններ և ինժեներիա", "Окна и инженерия", "Windows & systems"),
      fields: [
        { id: "windows", type: "choice",
          label: T("Պատուհաններ", "Окна", "Windows"),
          options: [
            { id: "pvc", label: T("Մետաղապլաստե", "ПВХ (металлопластик)", "PVC") },
            { id: "alu", label: T("Ալյումինե", "Алюминиевые", "Aluminium") },
            { id: "panoramic", label: T("Պանորամային", "Панорамные", "Panoramic") }
          ] },
        { id: "heating", type: "multi",
          label: T("Ջեռուցում", "Отопление", "Heating"),
          options: [
            { id: "gas", label: T("Գազի կաթսա", "Газовый котёл", "Gas boiler") },
            { id: "floor", label: T("Տաք հատակ", "Тёплый пол", "Underfloor heating") },
            { id: "heatpump", label: T("Ջերմային պոմպ", "Тепловой насос", "Heat pump") },
            { id: "fireplace", label: T("Բուխարի", "Камин", "Fireplace") }
          ] },
        { id: "ac", type: "toggle", icon: "snow",
          label: T("Օդորակիչներ", "Кондиционеры", "Air conditioning"),
          desc: T("Բոլոր բնակելի սենյակներում", "Во всех жилых комнатах", "In all living rooms") },
        { id: "vent", type: "toggle", icon: "rotate",
          label: T("Օդափոխության համակարգ", "Система вентиляции", "Ventilation system"),
          desc: T("Ներհոս-արտահոս՝ ռեկուպերացիայով. մաքուր օդ առանց ջերմության կորստի", "Приточно-вытяжная с рекуперацией: свежий воздух без потери тепла", "Supply & exhaust with heat recovery: fresh air without heat loss") }
      ]
    },
    {
      id: "finish",
      short: T("Ներքին հարդարում", "Внутренняя отделка", "Interior finishing"),
      title: T("Ներքին հարդարում", "Внутренняя отделка", "Interior finishing"),
      showIf: (s) => s.service !== "shell",
      fields: [{
        id: "finish", type: "cards", required: true,
        options: [
          { id: "standard", icon: "star1", label: T("Ստանդարտ", "Стандарт", "Standard"),
            desc: T("Որակյալ և գործնական նյութեր", "Качественные практичные материалы", "Quality, practical materials") },
          { id: "comfort", icon: "star2", label: T("Կոմֆորտ", "Комфорт", "Comfort"),
            desc: T("Լավագույն գին/որակ հարաբերակցություն", "Лучшее соотношение цены и качества", "Best value for money") },
          { id: "premium", icon: "star3", label: T("Պրեմիում", "Премиум", "Premium"),
            desc: T("Բնական քար, թանկարժեք նյութեր, դիզայներական լուծումներ", "Натуральный камень, дорогие материалы, дизайнерские решения", "Natural stone, premium materials, designer solutions") }
        ]
      }]
    },
    {
      id: "interior",
      short: T("Ինտերիեր", "Интерьер", "Interior"),
      title: T("Ինտերիեր", "Интерьер", "Interior"),
      showIf: (s) => s.service !== "shell",
      fields: [
        { id: "floorMat", type: "swatches",
          label: T("Հատակ", "Пол", "Flooring"),
          options: [
            { id: "parquet", tex: "parquet", color: "#b48552", label: T("Մանրահատակ «եղևնի»", "Паркет «ёлочка»", "Herringbone parquet") },
            { id: "laminate", tex: "laminate", color: "#cdae84", label: T("Լամինատ", "Ламинат", "Laminate") },
            { id: "porcelain", tex: "porcelain", color: "#d9d5ce", label: T("Կերամոգրանիտ", "Керамогранит", "Porcelain tiles") },
            { id: "marble", tex: "marble", color: "#f1efea", label: T("Մարմար", "Мрамор", "Marble") }
          ] },
        { id: "wallFinish", type: "swatches",
          label: T("Պատեր", "Стены", "Walls"),
          options: [
            { id: "paintWhite", color: "#f2f0eb", label: T("Սպիտակ ներկ", "Белая краска", "White paint") },
            { id: "paintGreige", color: "#d9d1c5", label: T("Բեժ-մոխրագույն ներկ", "Бежево-серая краска", "Greige paint") },
            { id: "paintSage", color: "#c3cab5", label: T("Շալфեյ ներկ", "Шалфейная краска", "Sage paint") },
            { id: "microcement", tex: "microcement", color: "#cfc8bd", label: T("Դեկորատիվ սվաղ", "Декоративная штукатурка", "Decorative plaster") },
            { id: "woodPanel", tex: "woodPanel", color: "#9c6b44", label: T("Փայտե պանելներ", "Деревянные панели", "Wood panels") }
          ] },
        { id: "kitchenStyle", type: "swatches",
          label: T("Խոհանոց", "Кухня", "Kitchen"),
          options: [
            { id: "light", color: "#f3f1ec", label: T("Բաց, փայլատ", "Светлая матовая", "Light matte") },
            { id: "dark", color: "#3a3d42", label: T("Գրաֆիտ", "Графит", "Graphite") },
            { id: "oak", tex: "wood", color: "#a9764c", label: T("Կաղնի", "Дуб", "Oak") }
          ] },
        { id: "stairs", type: "cards", showIf: (s) => s.floors !== "1",
          label: T("Աստիճաններ", "Лестница", "Staircase"),
          options: [
            { id: "straight", icon: "stairs", label: T("Ուղիղ", "Прямая", "Straight") },
            { id: "lshape", icon: "stairs", label: T("L-աձև՝ հարթակով", "Г-образная с площадкой", "L-shaped with landing") },
            { id: "spiral", icon: "rotate", label: T("Պտուտակաձև", "Винтовая", "Spiral") }
          ] },
        { id: "stairsMat", type: "swatches", showIf: (s) => s.floors !== "1",
          label: T("Աստիճանների նյութը", "Материал лестницы", "Staircase material"),
          options: [
            { id: "wood", tex: "wood", color: "#a9764c", label: T("Փայտ", "Дерево", "Wood") },
            { id: "concreteWood", texMix: ["microcement", "wood"], color: "#cfc8bd", label: T("Բետոն + փայտ", "Бетон + дерево", "Concrete + wood") },
            { id: "metalGlass", color: "linear-gradient(135deg,#2a2d31 45%,#a9d1e6 45%)", label: T("Մետաղ + ապակի", "Металл + стекло", "Metal + glass") }
          ] },
        { id: "bathStyle", type: "swatches",
          label: T("Սանհանգույց", "Санузел", "Bathroom"),
          options: [
            { id: "marble", tex: "marble", color: "#f1efea", label: T("Բաց մարմար", "Светлый мрамор", "Light marble") },
            { id: "slate", tex: "slate", color: "#3e4247", label: T("Մուգ քար", "Тёмный камень", "Dark stone") },
            { id: "woodConcrete", texMix: ["microcement", "wood"], color: "#cfc8bd", label: T("Բետոն + փայտ", "Бетон + дерево", "Concrete + wood") }
          ] }
      ]
    },
    {
      id: "plot",
      short: T("Կառույցներ", "Постройки", "Structures"),
      title: T("Կառույցներ տարածքում", "Постройки на участке", "Structures on the plot"),
      fields: [
        { id: "garage", type: "choice", icon: "car",
          label: T("Ավտոտնակ", "Гараж", "Garage"),
          options: [
            { id: "none", label: T("Պետք չէ", "Не нужен", "Not needed") },
            { id: "carport", label: T("Ծածկ (նավես)", "Навес", "Carport") },
            { id: "g1", label: T("1 մեքենայի", "На 1 машину", "1 car") },
            { id: "g2", label: T("2 մեքենայի", "На 2 машины", "2 cars") },
            { id: "g3", label: T("3 մեքենայի", "На 3 машины", "3 cars") },
            { id: "under", label: T("Տան տակ (կիսանկուղ)", "Под домом (цокольный этаж)", "Under the house (basement)") }
          ] },
        { id: "kitchen", type: "toggle", icon: "grill",
          label: T("Ամառային խոհանոց", "Летняя кухня", "Summer kitchen"),
          sub: [
            { id: "kitchenType", type: "cards",
              options: [
                { id: "open", icon: "grill", label: T("Բաց՝ մանղալով", "Открытая с мангалом", "Open with grill"),
                  desc: T("Ծածկ, աշխատանքային գոտի և մանղալ", "Навес, рабочая зона и мангал", "Canopy, worktop and grill") },
                { id: "closed", icon: "house", label: T("Փակ, ապակեպատ", "Закрытая остеклённая", "Closed, glazed"),
                  desc: T("Կարելի է օգտագործել ամբողջ տարին", "Можно пользоваться круглый год", "Usable all year round") },
                { id: "tonir", icon: "grill", label: T("Թոնրով և ճաշասենյակով", "С тониром и обеденной зоной", "With tonir and dining area"),
                  desc: T("Ավանդական թոնիր, մեծ սեղան, պերգոլա", "Традиционный тонир, большой стол, пергола", "Traditional tonir, big table, pergola") }
              ] }
          ] },
        { id: "gazebo", type: "toggle", icon: "gazebo",
          label: T("Տաղավար", "Беседка", "Gazebo"),
          desc: T("Հանգստի գոտի սեղանով", "Зона отдыха со столом", "Relaxation area with a table") },
        { id: "sauna", type: "toggle", icon: "sauna",
          label: T("Սաունա / բաղնիք", "Сауна / баня", "Sauna"),
          desc: T("Առանձին փայտե կառույց", "Отдельное деревянное строение", "Separate wooden building") },
        { id: "terrace", type: "toggle", icon: "terrace",
          label: T("Տեռաս", "Терраса", "Terrace"),
          desc: T("Ծածկված տեռաս տան կողքին", "Крытая терраса у дома", "Covered terrace next to the house") },
        { id: "kids", type: "toggle", icon: "kids",
          label: T("Մանկական գոտի", "Детская зона", "Kids' zone"),
          desc: T("Անվտանգ ռետինե ծածկույթ", "Безопасное резиновое покрытие", "Safe rubber surface"),
          sub: [
            { id: "kidsPlayset", type: "check", label: T("Խաղային համալիր (սահարան, ճոճանակներ)", "Игровой комплекс (горка, качели)", "Play set (slide, swings)") },
            { id: "kidsSandbox", type: "check", label: T("Ավազարկղ", "Песочница", "Sandbox") },
            { id: "kidsTrampoline", type: "check", label: T("Բատուտ", "Батут", "Trampoline") },
            { id: "kidsHouse", type: "check", label: T("Խաղատնակ", "Игровой домик", "Playhouse") }
          ] }
      ]
    },
    {
      id: "garden",
      short: T("Այգի, ջուր և լույս", "Сад, вода и свет", "Garden, water & light"),
      title: T("Այգի, ջուր և լույս", "Сад, вода и свет", "Garden, water & light"),
      fields: [
        { id: "landscape", type: "toggle", icon: "tree",
          label: T("Լանդշաֆտային դիզայն", "Ландшафтный дизайн", "Landscaping"),
          sub: [
            { id: "landscapeStyle", type: "cards",
              options: [
                { id: "armenian", icon: "tree", label: T("Հայկական այգի", "Армянский сад", "Armenian garden"),
                  desc: T("Ծիրան, նուռ, խաղողի կամար", "Абрикос, гранат, виноградная арка", "Apricot, pomegranate, grape arbour") },
                { id: "modern", icon: "tree", label: T("Ժամանակակից մինիմալիզմ", "Современный минимализм", "Modern minimalism"),
                  desc: T("Խիճ, դեկորատիվ խոտաբույսեր, սալիկներ", "Гравий, злаки, крупные плиты", "Gravel, grasses, large slabs") },
                { id: "english", icon: "tree", label: T("Անգլիական սիզամարգ", "Английский газон", "English lawn"),
                  desc: T("Ծաղկանոցներ, գնդաձև թփեր", "Цветочные бордюры, шаровидные кусты", "Flower borders, topiary balls") },
                { id: "mediterranean", icon: "tree", label: T("Միջերկրածովյան", "Средиземноморский", "Mediterranean"),
                  desc: T("Նոճիներ, նարդոս, ձիթենիներ", "Кипарисы, лаванда, оливы", "Cypresses, lavender, olive trees") }
              ] }
          ] },
        { id: "pool", type: "toggle", icon: "pool",
          label: T("Լողավազան", "Бассейн", "Swimming pool"),
          desc: T("Առանձին պոմպակայան՝ ֆիլտրեր, պոմպ, տաքացում", "С отдельной насосной: фильтры, насос, подогрев", "With a separate pump room: filters, pump, heating"),
          sub: [
            { id: "poolPlace", type: "choice", label: T("Որտեղ", "Где", "Where"),
              options: [
                { id: "outdoor", label: T("Բակում", "На участке", "Outdoors") },
                { id: "indoor", label: T("Տան տակ (կիսանկուղ)", "Под домом (цокольный этаж)", "Under the house (basement)") }
              ] },
            { id: "poolShape", type: "choice", label: T("Ձևը", "Форма", "Shape"),
              options: [
                { id: "rect", label: T("Ուղղանկյուն", "Прямоугольный", "Rectangular") },
                { id: "lshape", label: T("L-աձև", "Г-образный", "L-shaped") },
                { id: "jacuzzi", label: T("Ջակուզիով", "С джакузи", "With jacuzzi") }
              ] },
            { id: "poolSize", type: "choice", label: T("Չափը", "Размер", "Size"),
              options: [
                { id: "6x3", label: T("6 × 3 մ", "6 × 3 м", "6 × 3 m") },
                { id: "8x4", label: T("8 × 4 մ", "8 × 4 м", "8 × 4 m") },
                { id: "10x5", label: T("10 × 5 մ", "10 × 5 м", "10 × 5 m") }
              ] },
            { id: "poolLight", type: "check", label: T("Ստորջրյա լուսավորություն", "Подводная подсветка", "Underwater lighting") },
            { id: "poolHeat", type: "check", label: T("Ջրի տաքացում", "Подогрев воды", "Water heating") },
            { id: "poolCover", type: "check", label: T("Պաշտպանիչ ծածկ", "Защитное покрытие", "Safety cover") }
          ] },
        { id: "water", type: "toggle", icon: "drop",
          label: T("Ջրային տարրեր", "Водные элементы", "Water features"),
          sub: [
            { id: "fountain", type: "check", label: T("Շատրվան", "Фонтан", "Fountain") },
            { id: "pond", type: "check", label: T("Լճակ քարերով", "Пруд с камнями", "Pond with stones") },
            { id: "waterfall", type: "check", label: T("Դեկորատիվ ջրվեժ", "Декоративный водопад", "Decorative waterfall") }
          ] },
        { id: "fence", type: "toggle", icon: "fence",
          label: T("Ցանկապատ և դարպաս", "Забор и ворота", "Fence & gates"),
          sub: [
            { id: "fenceType", type: "swatches",
              options: [
                { id: "stoneMetal", texMix: ["basalt", "profileSheet"], color: "#55595e", label: T("Քարե սյուներ + մետաղ", "Каменные столбы + металл", "Stone pillars + metal") },
                { id: "stone", tex: "tuff", color: "#C98A68", label: T("Տուֆե պատ", "Каменный (туф)", "Stone wall (tuff)") },
                { id: "wood", tex: "fenceWood", color: "#5b4636", label: T("Փայտե", "Деревянный", "Wood") },
                { id: "picket", color: "repeating-linear-gradient(90deg,#6b4f3a 0 9px,#eef0ea 9px 14px)", label: T("Եվրոշտակետ", "Евроштакетник", "Metal picket") },
                { id: "profile", tex: "profileSheet", color: "#41464c", label: T("Պրոֆիլաթերթ", "Профлист", "Profiled sheet") }
              ] }
          ] },
        { id: "lighting", type: "toggle", icon: "lamp",
          label: T("Տարածքի լուսավորություն", "Освещение участка", "Garden lighting"),
          desc: T("Տեսեք 3D-ում «Գիշեր» ռեժիմով", "Посмотрите в 3D в режиме «Ночь»", "See it in 3D in Night mode"),
          sub: [
            { id: "lightPath", type: "check", label: T("Արահետների սյունիկներ", "Столбики вдоль дорожек", "Path bollards") },
            { id: "lightFacade", type: "check", label: T("Ճակատի լուսավորում", "Подсветка фасада", "Facade lights") },
            { id: "lightTrees", type: "check", label: T("Ծառերի լուսավորում", "Подсветка деревьев", "Tree uplights") },
            { id: "lightGarland", type: "check", label: T("Լուսային ծաղկեպսակներ տեռասին", "Гирлянды над террасой", "String lights over the terrace") }
          ] },
        { id: "irrigation", type: "toggle", icon: "drop",
          label: T("Ավտոմատ ոռոգում", "Автополив", "Automatic irrigation"),
          desc: T("Կաթիլային ոռոգում և ցողիչներ", "Капельный полив и спринклеры", "Drip irrigation and sprinklers") }
      ]
    },
    {
      id: "tech",
      short: T("Տեխնոլոգիաներ", "Технологии", "Technology"),
      title: T("Տեխնոլոգիաներ և անվտանգություն", "Технологии и безопасность", "Technology & security"),
      fields: [
        { id: "solar", type: "toggle", icon: "sun",
          label: T("Արևային վահանակներ", "Солнечные панели", "Solar panels"),
          desc: T("Էլեկտրաէներգիայի ծախսի կրճատում", "Снижение расходов на электричество", "Lower electricity bills") },
        { id: "smart", type: "toggle", icon: "chip",
          label: T("Խելացի տուն", "Умный дом", "Smart home"),
          desc: T("Լույսի, ջեռուցման և դարպասի կառավարում հեռախոսից", "Управление светом, отоплением и воротами с телефона", "Control lights, heating and gates from your phone") },
        { id: "cctv", type: "toggle", icon: "camera",
          label: T("Տեսահսկում", "Видеонаблюдение", "CCTV") },
        { id: "alarm", type: "toggle", icon: "shield",
          label: T("Ազդանշանային համակարգ", "Сигнализация", "Alarm system") },
        { id: "ev", type: "toggle", icon: "plug",
          label: T("Էլեկտրամեքենայի լիցքավորիչ", "Зарядка для электромобиля", "EV charger") }
      ]
    },
    {
      id: "contact",
      short: T("Կոնտակտներ", "Контакты", "Contacts"),
      title: T("Կոնտակտային տվյալներ", "Контактные данные", "Contact details"),
      fields: [
        { id: "name", type: "text", required: true, autocomplete: "name",
          label: T("Անուն", "Имя", "Name") },
        { id: "phone", type: "tel", required: true, autocomplete: "tel", placeholder: "+374 __ ___ ___",
          label: T("Հեռախոս", "Телефон", "Phone") },
        { id: "email", type: "email", autocomplete: "email",
          label: T("Էլ. փոստ", "Email", "Email") },
        { id: "contactWay", type: "choice",
          label: T("Ինչպե՞ս կապվել", "Как с вами связаться?", "How should we contact you?"),
          options: [
            { id: "call", label: T("Զանգ", "Звонок", "Call") },
            { id: "whatsapp", label: T("WhatsApp", "WhatsApp", "WhatsApp") },
            { id: "telegram", label: T("Telegram", "Telegram", "Telegram") },
            { id: "viber", label: T("Viber", "Viber", "Viber") }
          ] },
        { id: "hasPlot", type: "choice",
          label: T("Ունե՞ք հողամաս", "Есть ли у вас участок?", "Do you have a plot?"),
          options: [
            { id: "yes", label: T("Այո", "Да", "Yes") },
            { id: "searching", label: T("Փնտրում եմ", "Ищу", "Looking for one") },
            { id: "no", label: T("Ոչ", "Нет", "No") }
          ] },
        { id: "location", type: "text",
          label: T("Որտե՞ղ է գտնվում հողամասը / տունը", "Где находится участок / дом?", "Where is the plot / house?"),
          placeholder: "" },
        { id: "timeline", type: "choice",
          label: T("Ե՞րբ եք պլանավորում սկսել", "Когда планируете начать?", "When do you plan to start?"),
          options: [
            { id: "asap", label: T("Հնարավորինս շուտ", "Как можно скорее", "As soon as possible") },
            { id: "3-6", label: T("3–6 ամսից", "Через 3–6 месяцев", "In 3–6 months") },
            { id: "6-12", label: T("6–12 ամսից", "Через 6–12 месяцев", "In 6–12 months") },
            { id: "later", label: T("Ավելի ուշ", "Позже", "Later") }
          ] },
        { id: "comment", type: "textarea",
          label: T("Մեկնաբանություն", "Комментарий", "Comment") }
      ]
    },
    {
      id: "summary",
      short: T("Ամփոփում", "Итог", "Summary"),
      title: T("Ամփոփում", "Итог", "Summary"),
      fields: []
    }
  ],

  // Starting values; picking a project overwrites area/floors/roofShape.
  defaults: {
    service: null,
    plotArea: 800,
    terrain: "flat",
    utilities: "connected",
    quality: null,
    techRoom: true,
    laundry: false,
    vent: false,
    poolPlace: "outdoor",
    facadeTouched: false,
    project: "h119",
    area: 119,
    floors: "1",
    bedrooms: 3,
    bathrooms: 2,
    basement: false,
    cellar: false,
    walls: "tuff",
    roofShape: "hip",
    roofMaterial: "metal",
    facade: "combined",
    windows: "pvc",
    heating: ["gas"],
    ac: false,
    finish: "comfort",
    floorMat: "parquet",
    wallFinish: "paintWhite",
    kitchenStyle: "light",
    stairs: "lshape",
    stairsMat: "wood",
    bathStyle: "marble",
    pool: false,
    poolShape: "rect",
    poolSize: "8x4",
    poolLight: true,
    poolHeat: false,
    poolCover: false,
    water: false,
    fountain: true,
    pond: false,
    waterfall: false,
    kitchenType: "open",
    kids: false,
    kidsPlayset: true,
    kidsSandbox: true,
    kidsTrampoline: false,
    kidsHouse: false,
    landscapeStyle: "armenian",
    fenceType: "stoneMetal",
    lightPath: true,
    lightFacade: true,
    lightTrees: false,
    lightGarland: false,
    garage: "none",
    kitchen: false,
    gazebo: false,
    sauna: false,
    terrace: false,
    fence: false,
    landscape: false,
    irrigation: false,
    lighting: false,
    solar: false,
    smart: false,
    cctv: false,
    alarm: false,
    ev: false,
    name: "",
    phone: "",
    email: "",
    contactWay: "call",
    hasPlot: null,
    location: "",
    timeline: null,
    comment: ""
  }
};

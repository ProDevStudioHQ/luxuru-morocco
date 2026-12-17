/**
 * Furniture & decoration categories (6 top-level, 52 subcategories) in EN / FR / AR.
 * Seeded by prisma/seed-categories.ts. After seeding, everything here is editable in Admin → Categories;
 * this file is only the starting content. No products are created — categories stay empty until real products are added.
 */
export type L3 = { en: string; fr: string; ar: string };
export type SeedSub = { name: L3; slug?: string };
export type SeedCategory = { slug: string; name: L3; description: L3; subs: SeedSub[] };

const s = (en: string, fr: string, ar: string, slug?: string): SeedSub => ({ name: { en, fr, ar }, slug });

export const FURNITURE_CATEGORIES: SeedCategory[] = [
  {
    slug: "living-room",
    name: { en: "Living Room Furniture", fr: "Mobilier de salon", ar: "أثاث غرفة المعيشة" },
    description: {
      en: "Discover elegant and comfortable furniture designed to transform your living room into a stylish and welcoming space. Modern designs, premium materials and timeless pieces for every home.",
      fr: "Découvrez des meubles élégants et confortables pour transformer votre salon en un espace accueillant et raffiné. Designs modernes, matériaux de qualité et pièces intemporelles pour chaque intérieur.",
      ar: "اكتشف أثاثًا أنيقًا ومريحًا يحوّل غرفة معيشتك إلى مساحة راقية ومرحّبة. تصاميم عصرية وخامات فاخرة وقطع خالدة لكل منزل.",
    },
    subs: [
      s("Sofas & Couches", "Canapés", "الأرائك والكنبات"),
      s("Coffee Tables", "Tables basses", "طاولات القهوة"),
      s("TV Units", "Meubles TV", "وحدات التلفاز"),
      s("Side Tables", "Tables d’appoint", "الطاولات الجانبية"),
      s("Console Tables", "Consoles", "طاولات الكونسول"),
      s("Armchairs", "Fauteuils", "الكراسي بذراعين"),
      s("Living Room Sets", "Ensembles de salon", "أطقم غرفة المعيشة"),
      s("Bookshelves", "Bibliothèques", "رفوف الكتب"),
    ],
  },
  {
    slug: "dining-room",
    name: { en: "Dining Room Furniture", fr: "Mobilier de salle à manger", ar: "أثاث غرفة الطعام" },
    description: {
      en: "Create the perfect dining space with stylish and functional furniture. Explore dining tables, comfortable chairs and elegant storage solutions for everyday meals and special occasions.",
      fr: "Créez la salle à manger idéale avec des meubles élégants et fonctionnels. Tables, chaises confortables et rangements raffinés pour les repas du quotidien comme pour les grandes occasions.",
      ar: "أنشئ مساحة الطعام المثالية بأثاث أنيق وعملي. اكتشف طاولات الطعام والكراسي المريحة وحلول التخزين الأنيقة للوجبات اليومية والمناسبات الخاصة.",
    },
    subs: [
      s("Dining Tables", "Tables à manger", "طاولات الطعام"),
      s("Dining Chairs", "Chaises de salle à manger", "كراسي الطعام"),
      s("Dining Sets", "Ensembles de salle à manger", "أطقم الطعام"),
      s("Buffets & Sideboards", "Buffets et enfilades", "البوفيهات والخزائن الجانبية"),
      s("Bar Tables", "Tables de bar", "طاولات البار"),
      s("Display Cabinets", "Vitrines", "خزائن العرض"),
      s("Extendable Dining Tables", "Tables à manger extensibles", "طاولات طعام قابلة للتمديد"),
    ],
  },
  {
    slug: "bedroom",
    name: { en: "Bedroom Furniture", fr: "Mobilier de chambre", ar: "أثاث غرفة النوم" },
    description: {
      en: "Create a relaxing and luxurious bedroom with beautifully designed furniture that combines comfort, functionality and elegance.",
      fr: "Créez une chambre apaisante et luxueuse avec des meubles soigneusement dessinés, alliant confort, fonctionnalité et élégance.",
      ar: "اصنع غرفة نوم مريحة وفاخرة بأثاث مصمم بعناية يجمع بين الراحة والعملية والأناقة.",
    },
    subs: [
      s("Beds & Bed Frames", "Lits et cadres de lit", "الأسرّة وهياكلها"),
      s("Nightstands", "Tables de chevet", "الكومودينو"),
      s("Wardrobes", "Armoires", "الخزائن"),
      s("Dressing Tables", "Coiffeuses", "طاولات الزينة"),
      s("Chests of Drawers", "Commodes", "الأدراج"),
      s("Bedroom Sets", "Ensembles de chambre", "أطقم غرف النوم"),
      s("Headboards", "Têtes de lit", "ألواح الرأس"),
      s("Bedroom Benches", "Bancs de chambre", "مقاعد غرفة النوم"),
    ],
  },
  {
    slug: "office",
    name: { en: "Office Furniture", fr: "Mobilier de bureau", ar: "أثاث المكاتب" },
    description: {
      en: "Upgrade your workspace with modern, ergonomic and professional furniture designed to improve productivity, comfort and style at home or in the office.",
      fr: "Améliorez votre espace de travail avec des meubles modernes, ergonomiques et professionnels, pensés pour la productivité, le confort et le style, à la maison comme au bureau.",
      ar: "طوّر مساحة عملك بأثاث عصري ومريح واحترافي مصمم لتعزيز الإنتاجية والراحة والأناقة في المنزل أو المكتب.",
    },
    subs: [
      s("Executive Desks", "Bureaux de direction", "مكاتب تنفيذية"),
      s("Office Desks", "Bureaux", "مكاتب العمل"),
      s("Office Chairs", "Chaises de bureau", "كراسي المكتب"),
      s("Meeting Tables", "Tables de réunion", "طاولات الاجتماعات"),
      s("Conference Tables", "Tables de conférence", "طاولات المؤتمرات"),
      s("Reception Desks", "Banques d’accueil", "مكاتب الاستقبال"),
      s("Filing Cabinets", "Classeurs", "خزائن الملفات"),
      s("Office Storage Units", "Rangements de bureau", "وحدات تخزين مكتبية"),
      s("Office Shelving", "Étagères de bureau", "رفوف المكتب"),
    ],
  },
  {
    slug: "home-decoration",
    name: { en: "Home Decoration", fr: "Décoration intérieure", ar: "ديكور المنزل" },
    description: {
      en: "Add personality and sophistication to your interior with carefully selected decorative accessories, lighting and statement pieces that bring every space to life.",
      fr: "Apportez personnalité et raffinement à votre intérieur avec des accessoires décoratifs, des luminaires et des pièces fortes soigneusement choisis pour donner vie à chaque espace.",
      ar: "أضف لمسة من الشخصية والرقي إلى ديكورك مع إكسسوارات وإضاءة وقطع مميزة مختارة بعناية تمنح كل مساحة الحياة.",
    },
    subs: [
      s("Decorative Mirrors", "Miroirs décoratifs", "مرايا ديكور"),
      s("Table Lamps", "Lampes de table", "مصابيح الطاولة"),
      s("Floor Lamps", "Lampadaires", "مصابيح أرضية"),
      s("Rugs & Carpets", "Tapis", "السجاد والزرابي"),
      s("Vases", "Vases", "المزهريات"),
      s("Wall Art", "Art mural", "فن الجدران"),
      s("Decorative Sculptures", "Sculptures décoratives", "منحوتات ديكور"),
      s("Candle Holders", "Bougeoirs", "حاملات الشموع"),
      s("Cushions", "Coussins", "الوسائد"),
      s("Wall Clocks", "Horloges murales", "ساعات الحائط"),
    ],
  },
  {
    slug: "outdoor",
    name: { en: "Outdoor Furniture", fr: "Mobilier d’extérieur", ar: "أثاث خارجي" },
    description: {
      en: "Transform your garden, terrace, balcony or patio into a beautiful outdoor retreat with durable and stylish furniture designed for relaxation and entertaining.",
      fr: "Transformez votre jardin, terrasse, balcon ou patio en un bel espace de détente avec des meubles durables et élégants, pensés pour se reposer et recevoir.",
      ar: "حوّل حديقتك أو شرفتك أو فناءك إلى ملاذ خارجي جميل بأثاث متين وأنيق مصمم للاسترخاء واستقبال الضيوف.",
    },
    subs: [
      s("Garden Tables", "Tables de jardin", "طاولات الحديقة"),
      s("Outdoor Chairs", "Chaises d’extérieur", "كراسي خارجية"),
      s("Patio Sofas", "Canapés de jardin", "أرائك الفناء"),
      s("Outdoor Dining Sets", "Salons de jardin", "أطقم طعام خارجية"),
      s("Sun Loungers", "Bains de soleil", "كراسي التشمس"),
      s("Garden Benches", "Bancs de jardin", "مقاعد الحديقة"),
      s("Outdoor Coffee Tables", "Tables basses d’extérieur", "طاولات قهوة خارجية"),
      s("Balcony Furniture", "Mobilier de balcon", "أثاث الشرفة"),
      s("Pergola Furniture", "Mobilier de pergola", "أثاث البرجولا"),
      s("Outdoor Furniture Sets", "Ensembles d’extérieur", "أطقم أثاث خارجي"),
    ],
  },
];

/** "Buffets & Sideboards" → "buffets-sideboards" */
export const slugify = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

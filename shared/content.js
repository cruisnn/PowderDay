// Love of Powder: the real content, in one place.
// Both concept sites (powder-day/ and opening-day/) import from here so the words stay identical.
// Rules that apply to everything in this file are in BRAND-GUIDELINES.md.

export const TOKENS = {
  powderWhite: "#FFFFFF",
  morningSnow: "#F3F7FB",
  birchFrost: "#E2EEF7",
  sprayCyan: "#5CC8F2",
  glacierBluebird: "#1496D4",
  alpineSlate: "#475B70",
  hokkaidoNight: "#0D1E31",
  obsidianPeak: "#0B1017",
  greenCruiser: "#1F8A57" // only ever on the green trail symbol
};

export const BIO = "Snow obsessed content curators, genuine enthusiasts bringing powder to the people";

// The approved story. Marlene's own words. Quote whole sentences, exactly as written. Never edit.
export const STORY_LEAD = "Born from a love of skiing. Connected by a love of powder.";
export const STORY = [
  "Love of Powder began in 2018 with a simple idea: share the extraordinary feeling of powder snow and celebrate the people, places and experiences that make skiing and snowboarding so addictive.",
  "Founded by Marlene Kelly, an avid skier with more than 50 resorts around the world behind her, Love of Powder grew from a small Instagram community into an international gathering place for people who share a passion for the mountains.",
  "From the beginning, the vision has been about more than spectacular skiing footage. It's about recognising the talent, creativity and adventures of the people behind it, giving creators a wider audience and celebrating the global snow community.",
  "That vision has since expanded to include original mountain storytelling and video content, with Blaize Kelly bringing his own passion for powder skiing and experiences in Japan to the Love of Powder platform.",
  "Today, Love of Powder is evolving into an independent global brand celebrating powder culture in all its forms.",
  "From deep mountain lines and unforgettable destinations to the people who live for their next snowfall, we're here to share the moments that remind us why we love it.",
  "Wherever there's powder, there's a story worth sharing.",
  "Welcome to Love of Powder."
];

export const LINKS = {
  instagram: { label: "Instagram", handle: "@loveofpowder", url: "https://www.instagram.com/loveofpowder/", note: "Other people's best days, credited every time" },
  facebook: { label: "Facebook", handle: "Love of Powder", url: "https://www.facebook.com/loveofpowder/", note: "Snow stories and community highlights" },
  threads: { label: "Threads", handle: "@loveofpowder", url: "https://www.threads.net/@loveofpowder", note: "Chairlift chat" },
  youtube: { label: "YouTube", handle: "@BlaizeKelly", url: "https://www.youtube.com/@BlaizeKelly", note: "Blaize Kelly's Hokkaido films" },
  linktree: { label: "Linktree", handle: "blaize2k", url: "https://linktr.ee/blaize2k", note: "Everything else from Blaize" }
};

// Fictional in-game conditions. Replace only with an approved update.
export const DAILY_REPORT = {
  date: "29 December 2026", sample: true, newSnowCm: 26, baseCm: 184, temperatureC: -8,
  wind: "NW 14 km/h", avalanche: "Wind slabs above the trees. The north gate is closed in this sample.",
  slot: "Daily Snow Report slot - ready for Blaize's Instagram updates."
};

// Films by Blaize Kelly. Always credited "Filmed by Blaize Kelly". The player loads only when someone presses play.
export const FILM_KINDS = { all: "All Films", movies: "Full Films", storm: "Storm Days", trees: "Tree Runs", backcountry: "Backcountry" };
export const FILMS = [
  ["2_Iuedf7pn8", "UTSUROI - A Hokkaido Winter (Full Ski Film)", "55:35", "Hokkaido, Japan", "movies"],
  ["2qT3k-gRvTk", "Japan Has THIS Much Snow Already?!", "16:55", "Asahidake, Hokkaido", "storm"],
  ["SuWZCNWakAk", "Are These Japan's Best Tree Runs? | Rusutsu", "35:41", "Rusutsu, Hokkaido", "trees"],
  ["QWxxZeUl7gc", "What Skiing in Niseko Looks Like Right Now", "10:10", "Niseko, Japan", "storm"],
  ["XFl0ioJY_EE", "Skiing Into a Complete Whiteout on Hokkaido's Highest Mountain", "17:11", "Asahidake, Hokkaido", "backcountry"],
  ["HngMKdx2_3g", "What Super El Nino? Skiing Deep Powder in Niseko, Japan", "16:06", "Niseko, Japan", "storm"],
  ["4ifS0euHgJA", "This Mt. Yotei Tour Was a Grind... But Worth It", "14:12", "Mt. Yotei, Hokkaido", "backcountry"],
  ["mZ8K7YCFDDw", "My Fifth Winter Begins in Niseko, Japan", "12:43", "Niseko, Japan", "movies"]
].map(([id, title, length, where, kind]) => ({
  id, title, length, where, kind,
  url: "https://www.youtube.com/watch?v=" + id,
  embed: "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0",
  thumb: "https://i.ytimg.com/vi/" + id + "/maxresdefault.jpg",
  thumbFallback: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
  credit: "Filmed by Blaize Kelly"
}));

export const REGIONS = { japan: "Japan", namerica: "North America", europe: "Europe", ausnz: "Australia & NZ" };
export const RESORTS = [
  ["niseko", "Niseko United", "Hokkaido, Japan", "japan", 1308, "Four resorts around one mountain, night skiing under the lights, and a noodle stop halfway."],
  ["rusutsu", "Rusutsu", "Hokkaido, Japan", "japan", 994, "Three mountains of well-spaced birch and some of the friendliest tree skiing anywhere."],
  ["kiroro", "Kiroro", "Hokkaido, Japan", "japan", 1180, "First in line when the storms roll in off the Sea of Japan."],
  ["furano", "Furano", "Hokkaido, Japan", "japan", 1074, "Colder, drier inland snow, with a proper town at the bottom."],
  ["asahidake", "Asahidake", "Hokkaido, Japan", "japan", 2291, "One ropeway up Hokkaido's highest mountain, steaming vents and no grooming to speak of."],
  ["hakuba", "Hakuba Happo-One", "Nagano, Japan", "japan", 1831, "Big alpine terrain and the 1998 Olympic downhill course."],
  ["nozawa", "Nozawa Onsen", "Nagano, Japan", "japan", 1650, "Ski all day, then walk the village between free public hot springs."],
  ["whistler", "Whistler Blackcomb", "British Columbia, Canada", "namerica", 2284, "Two mountains, one very long gondola between them, and bowls for days."],
  ["revelstoke", "Revelstoke", "British Columbia, Canada", "namerica", 2225, "1,713 metres top to bottom. Your legs will write to you about it."],
  ["sunshine", "Banff Sunshine", "Alberta, Canada", "namerica", 2730, "Skiing along the Continental Divide, with a season that runs into May."],
  ["bigwhite", "Big White", "British Columbia, Canada", "namerica", 2319, "Snow ghosts at the top and a village you ski straight into."],
  ["alta", "Alta", "Utah, USA", "namerica", 3216, "Skiers only, famously light snow, and people who have been coming for forty years."],
  ["jackson", "Jackson Hole", "Wyoming, USA", "namerica", 3185, "The red tram, Corbet's Couloir, and a waffle at the top while you decide."],
  ["palisades", "Palisades Tahoe", "California, USA", "namerica", 2758, "Home of the 1960 Winter Olympics and plenty of steep Sierra character."],
  ["vail", "Vail", "Colorado, USA", "namerica", 3527, "The Back Bowls on a powder morning. Follow the whooping."],
  ["chamonix", "Chamonix", "Haute-Savoie, France", "europe", 3842, "The Aiguille du Midi cable car, then the Vallée Blanche with a guide."],
  ["valdisere", "Val d'Isère and Tignes", "Savoie, France", "europe", 3456, "Miles of high terrain, and lunch that starts earlier than planned."],
  ["zermatt", "Zermatt", "Valais, Switzerland", "europe", 3883, "The Matterhorn in every photo, whether you aimed at it or not."],
  ["verbier", "Verbier", "Valais, Switzerland", "europe", 3330, "Mont Fort from the top, itineraries off the sides."],
  ["engelberg", "Engelberg", "Obwalden, Switzerland", "europe", 3238, "Titlis overhead and the Laub, one enormous open face."],
  ["stanton", "St. Anton am Arlberg", "Tyrol, Austria", "europe", 2811, "A cradle of alpine skiing with a lively walk home."],
  ["are", "Åre", "Jämtland, Sweden", "europe", 1420, "Nordic light, a proper mountain town and waffles in the wind."],
  ["thredbo", "Thredbo", "New South Wales, Australia", "ausnz", 2037, "Australia's highest lifted point and long runs down to the village."],
  ["perisher", "Perisher", "New South Wales, Australia", "ausnz", 2054, "Four resorts joined together, and a train through the mountain to get there."],
  ["fallscreek", "Falls Creek", "Victoria, Australia", "ausnz", 1842, "Snow gums, ski-in lodges and the walk to supper on skis."],
  ["hotham", "Mt Hotham", "Victoria, Australia", "ausnz", 1861, "The village sits on top, so the day starts by skiing down."],
  ["buller", "Mt Buller", "Victoria, Australia", "ausnz", 1805, "Close enough to Melbourne to go because you woke up early."],
  ["treblecone", "Treble Cone", "Wānaka, New Zealand", "ausnz", 2088, "Long, steep and open, with a lake view that ruins concentration."],
  ["mthutt", "Mt Hutt", "Canterbury, New Zealand", "ausnz", 2086, "When the storm lets you up the road, it is worth every bend."]
].map(([id, name, where, region, high, note]) => ({ id, name, where, region, high, note }));

// How Love of Powder shares other people's work. From the brand guide.
export const CREDIT = {
  headline: "The skier gets the credit. Always.",
  rules: [
    "Ask first. Every time.",
    "Name the skier or rider, the person who filmed it and the place.",
    "Say it was shared with permission, because it was.",
    "The logo never goes over someone else's shot."
  ],
  template: ["Skier or rider: @name", "Filmed by: @name", "Where: resort, country", "Shared with permission"]
};

export const BEYOND_THE_ROPES = "Going beyond the ropes? Check the avalanche forecast, carry the kit and go with people who know how to use it.";

// The family trophy. Every trip, one shot glass, chosen because it matches the place.
export const TROPHY = {
  ask: "Trophies",
  story: [
    "Love of Powder keeps a family tradition: after a ski trip, we bring home one shot glass that matches the place.",
    "Each glass is a small trophy for a mountain you have skied.",
    "Browse the 29 resorts, add your own mountains, save trip memories, and export a shareable Love of Powder card."
  ],
  invite: "Tick a mountain you have skied, add your own resorts, and attach a trip memory. Everything stays saved in this browser.",
  empty: "Not on your shelf yet.",
  home: { id: "home", name: "Powder Day", where: "The mountain in this game", note: "Earned at the gate, one stamp at a time." },
  draft: true
};

// Community & Creator Showcase highlights for the homepage 3D kinetic feed.
// Honest framing: real Love of Powder channels, Blaize Kelly as featured original filmmaker, and open creator spotlight slots.
export const COMMUNITY_HIGHLIGHTS = [
  {
    id: "featured-utsuroi",
    kind: "Featured Film",
    badge: "Original Filmmaker",
    title: "UTSUROI - A Hokkaido Winter",
    subtitle: "Fifty-five minutes of deep Hokkaido storms, tree lines, and quiet morning skin tracks.",
    credit: "Filmed by Blaize Kelly · Shared on Love of Powder",
    location: "Hokkaido, Japan",
    channel: "YouTube",
    actionLabel: "Watch Featured Film",
    actionType: "film",
    filmIndex: 0,
    tone: "bluebird",
    image: "https://i.ytimg.com/vi/2_Iuedf7pn8/hqdefault.jpg"
  },
  {
    id: "creator-spotlight-open",
    kind: "Creator Showcase",
    badge: "Featured Riders",
    title: "Get Featured on Love of Powder",
    subtitle: "Skiers, snowboarders, and mountain filmmakers worldwide: tag @loveofpowder with your line, your crew, and who held the camera.",
    credit: "The skier gets the credit. Always.",
    location: "Worldwide · 50+ Mountains",
    channel: "Instagram",
    actionLabel: "Submit & Credit Guide",
    actionType: "panel",
    panel: "board",
    tone: "night",
    image: "site/utsuroi-snow.jpg"
  },
  {
    id: "community-rusutsu-trees",
    kind: "Powder Line",
    badge: "Community Favourite",
    title: "Birch Glades & Endless Refills",
    subtitle: "Wide-spaced Hokkaido birch trees, waist-deep storm cycles, and chairlift stories shared across the global snow community.",
    credit: "Filmed by Blaize Kelly · Rusutsu",
    location: "Rusutsu, Hokkaido",
    channel: "YouTube",
    actionLabel: "Open Screening Room",
    actionType: "film",
    filmIndex: 2,
    tone: "frost",
    image: "https://i.ytimg.com/vi/SuWZCNWakAk/hqdefault.jpg"
  },
  {
    id: "community-trophies-card",
    kind: "Trophy Flywheel",
    badge: "Community Cards",
    title: "Stamp Your Resorts & Share Your Card",
    subtitle: "Tick off the 29 classic mountains, add your own home hill, write a trip memory, and export an Instagram-ready Love of Powder card.",
    credit: "Community Tradition · Since 2018",
    location: "Your Trophy Shelf",
    channel: "Instagram",
    actionLabel: "Build Your Story Card",
    actionType: "panel",
    panel: "shelf",
    tone: "cyan",
    image: "site/birches-snow.jpg"
  },
  {
    id: "community-town-square",
    kind: "Town Square",
    badge: "Lodge Board",
    title: "Swap Snow Notes & Founder Stories",
    subtitle: "Read longer mountain notes, drop today's snow report, talk touring gear, or share your cleanest Powder Day run in the web Lodge Board.",
    credit: "Open Community Board · Local & Portable",
    location: "Love of Powder Town Square",
    channel: "Threads",
    actionLabel: "Join the Town Square",
    actionType: "scroll",
    target: "#community",
    tone: "slate",
    image: "site/hollow-snow.jpg"
  }
];

export const CREATOR_SPOTLIGHTS = [
  {
    name: "Blaize Kelly",
    role: "Featured Original Filmmaker",
    where: "Hokkaido, Japan",
    note: "Creator of UTSUROI and Hokkaido winter ski films, bringing original mountain filmmaking to the Love of Powder platform.",
    actionLabel: "Watch Films",
    actionType: "film",
    filmIndex: 0
  },
  {
    name: "Marlene Kelly",
    role: "Founder & Curator",
    where: "50+ Resorts Worldwide",
    note: "Started Love of Powder in 2018 to share deep powder moments and put every skier and filmmaker's credit front and centre.",
    actionLabel: "Read Our Story",
    actionType: "panel",
    panel: "story"
  },
  {
    name: "Next Featured Creator",
    role: "Open Community Spotlight",
    where: "Your Home Mountain",
    note: "Have a powder edit, photo set, or mountain story? Tag @loveofpowder with skier and filmer credits to be considered for a feature.",
    actionLabel: "How to Get Featured",
    actionType: "panel",
    panel: "board"
  }
];

export const FORUM_CATEGORIES = [
  { id: "all", label: "All Topics" },
  { id: "snow", label: "Today's Snow & Trip Reports" },
  { id: "notes", label: "Long-Form & Founder Notes" },
  { id: "creators", label: "Creator Drops & Filming" },
  { id: "gear", label: "Gear & Mountain Talk" },
  { id: "powderday", label: "Powder Day Runs" }
];

export const FORUM_STARTER_THREADS = [
  {
    id: "starter-founder-welcome",
    category: "notes",
    title: "Welcome to the Love of Powder Town Square (Founder Note Space)",
    author: "Marlene Kelly",
    handle: "@loveofpowder",
    role: "Founder Note",
    location: "50+ Resorts Worldwide",
    createdAt: "2027-01-01T08:00:00Z",
    pinned: true,
    upvotes: 24,
    credit: "Love of Powder Community",
    body: "When Love of Powder started in 2018, the joy was always the conversation under the clip: where the snow fell, which lift opened first, and who was behind the lens.\n\nThis Town Square is a quiet home for longer mountain stories, trip diaries, and community snow notes that do not fit inside a short social caption. Pull up a chair, share a resort memory, or export your board notes anytime.",
    replies: [
      {
        id: "rep-welcome-1",
        author: "Love of Powder Crew",
        handle: "@loveofpowder",
        createdAt: "2027-01-01T09:15:00Z",
        body: "Reminder for everyone dropping clips or photos here: name the skier, name the person behind the camera, and share the mountain. The skier gets the credit. Always."
      }
    ]
  },
  {
    id: "starter-snow-check",
    category: "snow",
    title: "Where are you chasing first tracks this winter? Drop your mountain & depth",
    author: "Community Desk",
    handle: "@loveofpowder",
    role: "Starter Thread",
    location: "Japan · Alps · Rockies · Aus/NZ",
    createdAt: "2026-12-30T22:00:00Z",
    pinned: false,
    upvotes: 18,
    credit: "Community Prompt",
    body: "Sample starter thread ready for live winter check-ins. Tell the board what the snow feels like today: storm wind, cold smoke in the birch trees, spring corn, or waiting on the next front.\n\nTip: stamp the mountain in Trophies too so you can generate a matching Story Card.",
    replies: [
      {
        id: "rep-snow-1",
        author: "Niseko Dawn Patrol",
        handle: "@powdercommunity",
        createdAt: "2026-12-31T06:30:00Z",
        body: "Sample check-in: light overnight refresh in the trees, best visibility down low before the afternoon wind picks up."
      }
    ]
  },
  {
    id: "starter-creator-drop",
    category: "creators",
    title: "Creator Drop: UTSUROI - A Hokkaido Winter (Behind the Edit & Filming Notes)",
    author: "Blaize Kelly",
    handle: "@BlaizeKelly",
    role: "Featured Filmmaker",
    location: "Hokkaido, Japan",
    createdAt: "2026-12-29T18:30:00Z",
    pinned: false,
    upvotes: 31,
    credit: "Filmed by Blaize Kelly",
    body: "A full 55-minute winter film shot across Hokkaido storms, Rusutsu birch glades, and a cold skin track up Mount Yotei.\n\nFellow ski filmmakers and riders: drop your camera setups, cold-battery tricks, or your latest winter edits in this topic so other creators can discover your work.",
    replies: []
  },
  {
    id: "starter-gear-talk",
    category: "gear",
    title: "One-ski quiver for a Hokkaido storm week vs spring touring",
    author: "Lodge Bench",
    handle: "@loveofpowder",
    role: "Gear Talk",
    location: "Gear & Mountain Talk",
    createdAt: "2026-12-28T11:20:00Z",
    pinned: false,
    upvotes: 14,
    credit: "Community Discussion",
    body: "If you could only pack one ski width for a two-week Japan trip, do you go 112 mm float for the deep tree days or stay around 102 mm for mixed mornings and long traverses? Drop your waist width and bindings below.",
    replies: []
  },
  {
    id: "starter-powderday-runs",
    category: "powderday",
    title: "Powder Day Runs: Share your best Parkstyle score, clean landings, and Gate stamps",
    author: "Powder Day Patrol",
    handle: "@loveofpowder",
    role: "Powder Day",
    location: "Powder Day 3D Mountain",
    createdAt: "2026-12-27T15:45:00Z",
    pinned: false,
    upvotes: 16,
    credit: "Powder Day Community",
    body: "Unlocked all five Avalanche Training stamps at the patrol hut or linked a clean rail-to-cork line on the Parkstyle run? Post your line here and generate a Powder Day Milestone card in Trophies to tag @loveofpowder.",
    replies: []
  }
];

// Upcoming gear. Keep this quiet until there is something real to sell.
export const MERCH = {
  lead: "Love of Powder gear is coming later. This page is a quiet preview, not a shop.",
  note: "Nothing is for sale yet. When merch is ready, it will stay simple and useful.",
  tees: [
    ["I Love Powder", "The classic tee, earned by completing runs and goals in Powder Day."],
    ["I Completed Avalanche Training", "A commemorative tee for finishing avalanche training in Powder Day."],
    ["I Dropped In", "A commemorative tee for dropping in on the mountain in Powder Day."]
  ]
};

// Words you see on signs at a Japanese ski hill. Used as small labels beside the English, never on their own.
// Standard signage terms, but a native speaker checks them before anything goes public.
export const SIGNS_JA = {
  lift: "リフト",
  gate: "ゲート",
  park: "パーク",
  groomed: "圧雪",
  ungroomed: "非圧雪",
  summit: "山頂",
  closed: "閉鎖中",
  avalancheInfo: "雪崩情報",
  needsNativeCheck: true
};

// The town square: your rider, and how you ride. Every choice is free and none of them changes the riding.
// The colour names and the kit are made up. No brand, no real person's outfit.
export const KIT = {
  rides: [["ski", "Skis"], ["board", "Snowboard"]],
  stances: [["regular", "Left foot forward"], ["goofy", "Right foot forward"]],
  // Keys match the stored profile. A missing option list means a colour swatch.
  options: {
    head: { helmet: "Helmet", beanie: "Beanie", cap: "Cap" },
    helmetSticker: { none: "None", lop: "Love of Powder", bear: "Hokkaido bear", stripes: "Race stripes", shaka: "Shaka", japan: "Japan" },
    helmetTopper: { none: "None", visor: "Race peak", ears: "Ears", mohawk: "Mohawk", cam: "Camera", horns: "Horns" },
    eyewear: { goggles_cyl: "Wide goggles", goggles_sph: "Frameless", goggles_retro: "Aviator", sunnies_sport: "Sport wrap", sunnies_wayfarer: "Wayfarer", sunnies_round: "Round" },
    jacketStyle: { shell: "Shell", anorak: "Anorak", puffer: "Puffer", coach: "Coach", ridge: "Ridgeline", patrol: "Storm shell" },
    pantsStyle: { regular: "Regular", baggy: "Baggy", bib: "Bib", slim: "Slim", cargo: "Cargo", tour: "Touring", race: "Race stripe" },
    pack: { none: "No pack", camera: "Backpack" },
    scarf: { none: "None", scarf: "Knit scarf", gaiter: "Gaiter" },
    gloveStyle: { gloves: "Gloves", mitts: "Mittens", trigger: "Trigger" },
    boardType: { park: "Park twin", allmtn: "All mountain", powder: "Swallowtail" },
    skiType: { park: "Twin tips", allmtn: "All mountain", powder: "Powder" },
    stanceWidth: { narrow: "44 cm", medium: "52 cm", wide: "62 cm" },
    bindingAngles: { duck15: "+15° / -15°", park12: "+12° / -12°", allmtn: "+15° / -6°", carve: "+21° / +6°" },
    deckGraphic: { woodblock: "Winter sun", aurora: "Northern lights", koi: "Koi", solid: "Solid", lop_peaks: "Love of Powder", birch: "Birch", topo: "Contours", sunset: "Sunset", checker: "Checker" },
    bootStyle: { freestyle: "2 buckles", alpine: "4 buckles", touring: "Touring dial" },
    poles: { standard: "Standard", short_park: "Short park", none: "No poles" }
  },
  widths: [["narrow", "Narrow"], ["standard", "Standard"], ["wide", "Wide"]],
  parts: [["jacket", "Jacket"], ["pants", "Trousers"], ["helmet", "Helmet"], ["deck", "Skis", "Board"]],
  colours: [
    ["bluebird", "Bluebird", "#1496D4"], ["torii", "Torii red", "#C2372B"], ["larch", "Larch gold", "#E2A420"], ["moss", "Moss", "#4C7A45"],
    ["plum", "Plum", "#74407A"], ["blossom", "Blossom", "#E78FA9"], ["snow", "Snow", "#EEF3F8"], ["night", "Night", "#111A26"],
    ["glacier", "Glacier", "#70D5C9"], ["flare", "Flare", "#FF652D"], ["stone", "Pumice", "#BAAC96"], ["spruce", "Spruce", "#16474A"]
  ],
  words: {
    ride: "Choose how you ride",
    same: "Same mountain, your way down.",
    stance: "Which foot leads",
    either: "Neither one is the right one. Go with what feels natural.",
    free: "Every colour is free. None of them makes you faster.",
    quiet: "The square is quiet for now. This game has no chat and no accounts, and your rider lives in this browser only."
  }
};

export const SIGN_OFF = "See you at the next snowfall.";
export const HASHTAGS = ["#loveofpowder", "#powdertothepeople", "#snowobsessed"];

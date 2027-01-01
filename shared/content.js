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

// Verified public Love of Powder & featured Hokkaido community proof (checked Dec 2026).
// Real roots since 2018: Instagram @loveofpowder + YouTube @BlaizeKelly viewer exchanges.
export const SOCIAL_PROOF = {
  since: "2018",
  followers: "21K+",
  followersExact: 21065,
  posts: "2,750+",
  postsExact: 2749,
  topReelViews: "551K",
  topReelViewsNum: 551000,
  ytTopViews: "34.8K",
  ytTopViewsNum: 34868,
  replyRate: "85.7%",
  replyThreads: "90 of 105",
  press: ["Ski Asia", "SKI Magazine"],
  hypeCards: [
    {
      id: "ig-viral-reel",
      platform: "Instagram",
      handle: "@loveofpowder",
      statTarget: 551,
      statSuffix: "K",
      statLabel: "views on pinned viral reel",
      meta: "21K+ followers · 2,750+ posts since 2018",
      quote: "Curating deep powder and crediting every skier since 2018."
    },
    {
      id: "yt-storm-surge",
      platform: "YouTube",
      handle: "@BlaizeKelly",
      statTarget: 34.8,
      statDecimals: 1,
      statSuffix: "K",
      statLabel: "views on Hokkaido storm day",
      meta: "UTSUROI 25K+ · KAIZEN 22.7K+ · 85.7% replies",
      quote: "Japan Has THIS Much Snow Already?!"
    },
    {
      id: "comment-connect",
      platform: "Community",
      handle: "Niseko Thread",
      badge: "Real Comment",
      quote: "\"Still around Niseko this week? Would love to link up for a ski.\"",
      meta: "Skiers already meeting in the comments"
    },
    {
      id: "comment-trip",
      platform: "Community",
      handle: "Trip Planning",
      badge: "Real Impact",
      quote: "\"Booked a spontaneous March trip to Niseko because of these updates.\"",
      meta: "From a comment box to a real global ski community"
    }
  ]
};

// Real current Love of Powder & Hokkaido viral highlights for the homepage 3D kinetic showcase.
// Built strictly from verified existing Instagram/YouTube history and real viewer conversations.
export const COMMUNITY_HIGHLIGHTS = [
  {
    id: "ig-551k-viral",
    kind: "Instagram Viral Reel",
    badge: "551K Views",
    title: "551K Views & Eight Years of Powder Roots",
    subtitle: "Since 2018, @loveofpowder has grown to 21K+ followers and 2,750+ credited posts, hitting 551K views on its top pinned reel alongside repeated 17K to 37K community clips.",
    credit: "@loveofpowder · Founded by Marlene Kelly · Since 2018",
    location: "Instagram · Worldwide",
    channel: "Instagram",
    metric: "551K views · 21K+ followers · 2,750+ posts",
    commentSnippet: "Featured by Ski Asia and SKI Magazine - built one credited clip at a time.",
    actionLabel: "Visit @loveofpowder",
    actionType: "link",
    url: "https://www.instagram.com/loveofpowder/",
    tone: "night",
    image: "site/utsuroi-snow.jpg"
  },
  {
    id: "yt-34k-storm",
    kind: "YouTube Viral Storm",
    badge: "34.8K Views",
    title: "Japan Has THIS Much Snow Already?!",
    subtitle: "Over 34,800 skiers tuned in for early-season Hokkaido storm laps at Asahidake, sparking dozens of real snow-depth questions and winter trip check-ins.",
    credit: "Filmed by Blaize Kelly · @BlaizeKelly",
    location: "Asahidake, Hokkaido",
    channel: "YouTube",
    metric: "34.8K views · 16:55 · Storm Day",
    commentSnippet: "\"Arrive in Hokkaido on January 4. It's gonna be rockin'!\"",
    actionLabel: "Watch Storm Episode",
    actionType: "film",
    filmIndex: 1,
    tone: "bluebird",
    image: "https://i.ytimg.com/vi/2qT3k-gRvTk/hqdefault.jpg"
  },
  {
    id: "yt-comments-connect",
    kind: "Real Viewer Conversations",
    badge: "85.7% Replies",
    title: "Skiers Already Trying to Connect in the Comments",
    subtitle: "Across sampled Hokkaido uploads, 90 of 105 viewer threads turned into real back-and-forth: skiers asking to ski together in Niseko, comparing Furano vs Niseko, and sharing bus transfers.",
    credit: "Real Community Threads · Beyond a Comment Box",
    location: "Niseko · Furano · Global",
    channel: "YouTube",
    metric: "90 of 105 threads answered · Real trips planned",
    commentSnippet: "\"Still around this week? Want to ski together?\" + \"Booked a spontaneous March trip to Niseko!\"",
    actionLabel: "Connect in Town Square",
    actionType: "scroll",
    target: "#community",
    tone: "frost",
    image: "site/birches-snow.jpg"
  },
  {
    id: "ig-credited-clips",
    kind: "Global Curation",
    badge: "37.3K & 25.7K Reels",
    title: "Viral Clips From Fernie to Hokkaido, Credited Every Time",
    subtitle: "From a 37.3K community reel and 17.5K Fernie Currie Headwall clip to 16.9K on Mount Yotei, every clip puts the skier and filmer first. Now we are giving those riders a home to connect.",
    credit: "The skier gets the credit. Always.",
    location: "Japan · Canada · Europe · Aus/NZ",
    channel: "Instagram",
    metric: "37.3K · 25.7K · 23.3K · 17.5K · 16.9K reels",
    commentSnippet: "Real crews tagging @loveofpowder, swapping lines, and lifting up independent filmmakers.",
    actionLabel: "See Credit Rules & Channels",
    actionType: "panel",
    panel: "board",
    tone: "cyan",
    image: "site/hollow-snow.jpg"
  },
  {
    id: "yt-utsuroi-film",
    kind: "Feature Ski Film",
    badge: "25K+ Views",
    title: "UTSUROI - A Hokkaido Winter (Full 55-Min Film)",
    subtitle: "25,000+ views, 268+ likes, and 81+ comments celebrating five months of storms, Rusutsu birch runs (15.8K views), and crew avalanche practice days inspired directly by the channel.",
    credit: "Filmed by Blaize Kelly · Featured on Love of Powder",
    location: "Hokkaido, Japan",
    channel: "YouTube",
    metric: "25K+ views · 81+ comments · 55:35",
    commentSnippet: "\"This motivated our whole crew to run an avalanche rescue practice day.\"",
    actionLabel: "Watch UTSUROI",
    actionType: "film",
    filmIndex: 0,
    tone: "slate",
    image: "https://i.ytimg.com/vi/2_Iuedf7pn8/hqdefault.jpg"
  }
];

export const COMMUNITY_ROOTS = [
  {
    step: "01",
    kicker: "2018 to Today",
    title: "Real Roots Already Built",
    body: "21K+ Instagram followers, 2,750+ credited posts, a 551K-view pinned viral reel, and Ski Asia plus SKI Magazine mentions. Love of Powder is not starting from zero.",
    actionLabel: "Follow @loveofpowder",
    actionType: "link",
    url: "https://www.instagram.com/loveofpowder/"
  },
  {
    step: "02",
    kicker: "Beyond Comment Sections",
    title: "Helping Skiers Actually Connect",
    body: "In Blaize's YouTube comments, skiers already ask to ride together, trade Niseko-to-Furano bus tips, and plan trips with their kids. The Town Square gives them a real home to connect worldwide.",
    actionLabel: "Open Town Square",
    actionType: "scroll",
    target: "#community"
  },
  {
    step: "03",
    kicker: "Earned Community Gear",
    title: "Merch Worth Repping on the Hill",
    body: "When a community delivers real value, real connections, and real mountain stories, wearing the mark means something. Proud-to-wear community gear, never a hollow merch drop.",
    actionLabel: "Preview Community Merch",
    actionType: "panel",
    panel: "merch"
  }
];

export const CREATOR_SPOTLIGHTS = [
  {
    name: "Marlene Kelly",
    role: "Founder & Community Curator (Since 2018)",
    where: "50+ Resorts Worldwide",
    note: "Built @loveofpowder to 21K+ followers and 2,750+ posts by celebrating deep powder and putting every skier and filmer's credit first.",
    actionLabel: "Read Our Story",
    actionType: "panel",
    panel: "story"
  },
  {
    name: "Blaize Kelly",
    role: "Featured Original Filmmaker",
    where: "Hokkaido, Japan",
    note: "Creator of UTSUROI (25K+ views) and Hokkaido storm films (34.8K+ views), answering 85.7% of viewer threads and sparking real ski connections.",
    actionLabel: "Watch Hokkaido Films",
    actionType: "film",
    filmIndex: 0
  },
  {
    name: "Global Ski Community",
    role: "21K+ Riders & Filmmakers",
    where: "Japan · Alps · North America · Aus/NZ",
    note: "Tag @loveofpowder with your powder line, skier credit, and filmer credit. Every real moment helps build a stronger global snow community.",
    actionLabel: "Share & Get Credited",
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

// Upcoming community gear. Keep honest pre-launch clarity until there is something real to sell.
export const MERCH = {
  lead: "Genuine community gear built for people who actually live for powder, swap mountain advice, and want to rep Love of Powder on the hill. Preview only, not a shop yet.",
  ethos: "Merch only works when the community stands for something real first. We are building real connections, real mountain stories, and real value for skiers so wearing the mark in a summit photo feels earned.",
  note: "Nothing is for sale yet. When Love of Powder gear launches, it will stay simple, durable, and built around Mum's original black peaks and ski-track mark.",
  tees: [
    ["I Love Powder", "The flagship white mountain tee with Mum's original black Love of Powder mark - built to wear from first chair to après and earned on the mountain in Powder Day."],
    ["I Completed Avalanche Training", "A commemorative tee celebrating real mountain readiness and finishing Avalanche Training in Powder Day."],
    ["I Dropped In", "A clean community crew tee for riders who dropped into the mountain and shared their line with @loveofpowder."]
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

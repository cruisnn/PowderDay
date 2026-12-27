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

export const TAGLINE = "Three ways down. One of them you have to earn.";
export const TRAIL_GUIDE = [
  "Take the chairlift from the village. At the summit, pick a sign to start your run.",
  "Groomed follows a wide, packed trail. Try linking a few turns, then see if you can beat your time.",
  "Head for the park to catch some air. Line up with a jump and let your speed carry you over the lip.",
  "For deep snow in the birch trees, visit the hut at the gate. Collect a stamp at each of the five stations to unlock the run.",
  "The gate closes on the last ride of the day."
];

// Films by Blaize Kelly. Always credited "Filmed by Blaize Kelly". The player loads only when someone presses play.
export const FILM_KINDS = { all: "All films", movies: "Full films", storm: "Storm days", trees: "Tree runs", backcountry: "Backcountry" };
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

export const BEYOND_THE_ROPES = "Going beyond the ropes? Check the avalanche forecast, carry the kit and go with people who know how to use it.";

// The family trophy. Every trip, one shot glass, chosen because it matches the place.
export const TROPHY = {
  ask: "What's your trophy?",
  story: [
    "Every trip, we bring home one shot glass.",
    "The one that matches the place and tells its story.",
    "There's a long line of them at home now."
  ],
  invite: "Tick the mountains you've skied and start your own shelf.",
  empty: "Not yet. One day.",
  home: { id: "home", name: "Powder Day", where: "The mountain in this game", note: "Earned at the gate, one stamp at a time." }
};

// Words you see on signs at a Japanese ski hill. Used as small labels beside the English, never on their own.
export const SIGNS_JA = {
  lift: "リフト",
  gate: "ゲート",
  park: "パーク",
  groomed: "圧雪",
  ungroomed: "非圧雪",
  summit: "山頂",
  closed: "閉鎖中",
  avalancheInfo: "雪崩情報"
};

export const SIGN_OFF = "See you at the next snowfall.";

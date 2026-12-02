"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const Catalog = require("../js/catalog.js");
const { validate } = require("./validate-data.js");

const root = path.join(__dirname, "..");
const lessons = JSON.parse(fs.readFileSync(path.join(root, "data", "lessons.json"), "utf8"));
const facets = JSON.parse(fs.readFileSync(path.join(root, "data", "facets.json"), "utf8"));

function assert(condition, message) {
  if (!condition) throw new Error(message || "assertion failed");
}

const errors = validate(lessons, facets);
if (errors.length) {
  console.error(errors.join("\n"));
  throw new Error("seed data failed validation");
}
assert(Array.isArray(lessons), "lessons array");

const instrumentSamples = ["guitar", "piano", "bass", "drums", "saxophone", "synthesizer", "mallets", "organ", "production/DAW", "general", "voice"];
const traditionSamples = ["western", "indian-hindustani", "indian-carnatic", "arabic-maqam", "microtonal", "west-african", "flamenco", "brazilian", "latin-caribbean"];
for (const name of instrumentSamples) assert(facets.instruments.includes(name), "facets instruments include " + name);
for (const name of traditionSamples) assert(facets.traditions.includes(name), "facets traditions include " + name);
assert(facets.notes.instruments.general && facets.notes.instruments["production/DAW"].includes("Ableton"), "instrument notes");
assert(facets.labels.instruments["production/DAW"] && facets.labels.instruments.general && facets.labels.traditions["latin-caribbean"], "facet labels");
assert(lessons.length === 41881, "lesson count");
assert(new Set(lessons.map((item) => item.channel_id)).size === 879, "channel count");
assert(facets.styles.includes("rockabilly"), "rockabilly style");
assert(facets.labels.topics.tapping === "Tapping / two-hand", "tapping label");
assert(facets.disciplines.includes("Rockabilly (added scope)") && facets.disciplines.includes("Two-hand tapping (added scope)"), "added disciplines");
assert(facets.instruments.includes("violin") && facets.instruments.includes("oud") && facets.instruments.includes("chapman-stick") && facets.instruments.includes("dj-turntables"), "new instruments");
const loadedIndex = Catalog.buildIndex(lessons, facets);
assert(loadedIndex.channels.length === 879, "channel index");
assert(Catalog.groupLessons(lessons, "channel", "channel", { index: loadedIndex }).length === 879, "channel browse");
assert(Catalog.pageCount(lessons.length) === 3491, "list pages stay at 12 lessons");
assert(lessons.filter((item) => Catalog.matches(item, { style: "rockabilly" }, loadedIndex)).length > 0, "rockabilly filter");
assert(lessons.filter((item) => Catalog.matches(item, { topic: "tapping" }, loadedIndex)).length > 0, "tapping filter");
assert(facets.topics.includes("Club Shred livestream") && facets.labels.topics["Club Shred livestream"] === "Club Shred livestream", "club shred topic");
const clubShred = lessons.filter((item) => Catalog.matches(item, { topic: "Club Shred livestream" }, loadedIndex));
assert(clubShred.length === 82, "club shred livestreams");
assert(clubShred.every((item) => item.channel_id === "UCLEk9DRMugY9E1edK0XxebQ" && item.duration_seconds >= 90 && item.duration_seconds <= 86400), "club shred channel and duration");
assert(Catalog.sortLessons(clubShred, "time")[0].duration_seconds === Math.max(...clubShred.map((item) => item.duration_seconds)), "longest club shred sorts first");
assert(Catalog.formatDuration(Math.max(...clubShred.map((item) => item.duration_seconds))).indexOf(":") > 0, "long duration displays with hours");
assert(facets.topics.includes("Perfect fourths tuning") && facets.labels.topics["Perfect fourths tuning"] === "Perfect fourths tuning", "fourths topic");
const fourths = lessons.filter((item) => Catalog.matches(item, { topic: "Perfect fourths tuning" }, loadedIndex));
assert(fourths.length === 55, "perfect fourths tuning lessons");
assert(facets.topics.includes("B-bender") && facets.labels.topics["B-bender"] === "B-bender", "bender topic");
const benders = lessons.filter((item) => Catalog.matches(item, { topic: "B-bender" }, loadedIndex));
assert(benders.length === 57, "b-bender lessons");
assert(benders.every((item) => item.instrument === "guitar" && item.duration_seconds >= 90), "bender lessons are guitar videos");
assert(lessons.filter((item) => Catalog.matches(item, { query: "bender" }, loadedIndex)).length >= benders.length, "search finds bender");
assert(facets.topics.includes("Messiaen concepts") && facets.labels.topics["Messiaen concepts"] === "Messiaen concepts", "messiaen topic");
const messiaen = lessons.filter((item) => Catalog.matches(item, { topic: "Messiaen concepts" }, loadedIndex));
assert(messiaen.length === 77, "messiaen concept lessons");
assert(messiaen.every((item) => item.duration_seconds >= 90), "messiaen lessons have a running time");
assert(lessons.filter((item) => item.channel_id === "UCdCk49KS8NI2q7NaVhEqdCw").length === 46, "Trevor LaBonte lessons");
assert(lessons.filter((item) => Catalog.matches(item, { query: "messiaen" }, loadedIndex)).length >= messiaen.length, "search finds messiaen");
const styleSections = {
  "Johnny Hiland": 23,
  "Brian Setzer": 79,
  "Danny Gatton": 40,
  "Brad Gillis": 25,
};
const guitarStyleSections = {
  "Johnny Hiland": 23,
  "Brian Setzer": 77,
  "Danny Gatton": 40,
  "Brad Gillis": 25,
};
for (const artist of Object.keys(styleSections)) {
  const hits = lessons.filter((item) => item.in_the_style_of === artist);
  assert(hits.length === styleSections[artist], artist + " style section");
  assert(hits.filter((item) => item.instrument === "guitar" && item.duration_seconds >= 90).length === guitarStyleSections[artist], artist + " guitar lessons");
  assert(lessons.filter((item) => Catalog.matches(item, { inTheStyleOf: artist }, loadedIndex)).length === hits.length, artist + " filter");
}
assert(fourths.every((item) => item.instrument === "guitar" && item.duration_seconds >= 90), "fourths lessons are guitar videos");
assert(lessons.filter((item) => Catalog.matches(item, { query: "fourths" }, loadedIndex)).length >= fourths.length, "search finds fourths");
assert(lessons.filter((item) => Catalog.matches(item, { discipline: "Two-hand tapping (added scope)" }, loadedIndex)).length > 0, "tapping discipline");
const browseStarted = process.hrtime.bigint();
for (let pass = 0; pass < 4; pass += 1) {
  const browsed = Catalog.sortLessons(
    lessons.filter((item) => Catalog.matches(item, {
      query: pass % 2 ? "guitar" : "",
      instrument: pass % 3 ? "guitar" : "All",
      style: pass % 5 ? "All" : "jazz",
    }, loadedIndex)),
    "channel"
  );
  Catalog.groupLessons(browsed, "channel", "channel", { index: loadedIndex });
  Catalog.groupLessons(browsed, "topic", "time", { index: loadedIndex });
}
const browseElapsed = Number(process.hrtime.bigint() - browseStarted) / 1e6;
assert(browseElapsed < 8000, "browsing the full catalog took " + browseElapsed.toFixed(0) + "ms");
console.log("browse pass " + browseElapsed.toFixed(0) + "ms");
assert(JSON.stringify(facets.structures) === JSON.stringify(["structured", "casual"]));
assert(JSON.stringify(facets.levels) === JSON.stringify(["beginner", "intermediate", "advanced"]));

const runtimeFiles = [
  "js/catalog.js",
  "js/view.js",
  "js/embed-boot.js",
  "js/app.js",
  "scripts/validate-data.js",
  "scripts/build-catalog.js",
  "scripts/build-embed.js",
  "scripts/export-csv.js",
];
for (const file of runtimeFiles) {
  const text = fs.readFileSync(path.join(root, file), "utf8");
  for (const sample of ["synthesizer", "indian-hindustani", "arabic-maqam", "Ableton", "mallets"]) {
    assert(!text.includes(sample), file + " hardcodes " + sample);
  }
}

function channelId(fill) {
  return "UC" + String(fill).repeat(22);
}

function lesson(overrides) {
  const extra = overrides || {};
  const id = extra.id || "aaaaaaaaaaa";
  const channel = extra.channel_id || channelId("a");
  const item = Object.assign({
    id,
    youtube_url: "https://www.youtube.com/watch?v=" + id,
    title: "A lesson",
    channel_name: "Example Channel",
    channel_id: channel,
    channel_url: "https://www.youtube.com/channel/" + channel,
    teacher: "Example Teacher",
    year: 2020,
    duration_seconds: 600,
    style: "blues",
    topics: ["technique"],
    instrument: "guitar",
    structure: "casual",
    level: "beginner",
    discipline: "Guitar (electric/acoustic)",
    description: "A lesson description.",
    ytmusictrainer_url: Catalog.trainerUrl(id),
  }, extra);
  if (!Object.prototype.hasOwnProperty.call(extra, "youtube_url")) item.youtube_url = "https://www.youtube.com/watch?v=" + item.id;
  if (!Object.prototype.hasOwnProperty.call(extra, "ytmusictrainer_url")) item.ytmusictrainer_url = Catalog.trainerUrl(item.id);
  if (!Object.prototype.hasOwnProperty.call(extra, "channel_url")) item.channel_url = "https://www.youtube.com/channel/" + item.channel_id;
  return item;
}

const sample = lesson({ tradition: "latin-caribbean", in_the_style_of: "Buddy Guy" });
assert(validate([sample], facets).length === 0, "a tradition lesson validates");
assert(validate([lesson()], facets).length === 0, "tradition is optional");
assert(validate([lesson({ instrument: "general", topics: ["theory"] })], facets).length === 0, "general instrument");
assert(validate([lesson({ instrument: "production/DAW", topics: ["sound-design"] })], facets).length === 0, "production instrument");
assert(validate([lesson({ instrument: "voice" })], facets).length === 0, "voice");
assert(validate([lesson({ tradition: "latin-caribbean" })], facets).length === 0, "latin-caribbean");
const unleveled = lesson();
delete unleveled.level;
assert(validate([unleveled], facets).length === 0, "level is optional");
assert(validate([lesson({ instrument: "kazoo" })], facets).some((error) => error.includes("instrument")), "unknown instrument");
assert(validate([lesson({ tradition: "baroque" })], facets).some((error) => error.includes("tradition")), "unknown tradition");
const openFacets = { instruments: [], traditions: [], styles: [], topics: [], structures: [], levels: [], in_the_style_of: [] };
assert(validate([lesson({ instrument: "oud", tradition: "baroque", topics: ["ear training"], style: "hip-hop" })], openFacets).length === 0, "empty facet lists stay open");
const openIndex = Catalog.buildIndex([lesson({ instrument: "oud", tradition: "baroque" })], openFacets);
assert(JSON.stringify(openIndex.instruments) === JSON.stringify(["oud"]), "instruments come from the lessons when facets are empty");
assert(JSON.stringify(openIndex.traditions) === JSON.stringify(["baroque"]));
assert(!openIndex.instruments.includes("guitar") && !openIndex.instruments.includes("theory"), "no hardcoded instrument list");

const duplicate = [lesson(), lesson()];
assert(validate(duplicate, facets).some((error) => error.includes("duplicate id")), "duplicate id");
const missingTitle = lesson();
delete missingTitle.title;
assert(validate([missingTitle], facets).some((error) => error.includes("title")), "missing title");
assert(validate([lesson({ structure: "course" })], facets).some((error) => error.includes("structure")), "structure enum");
assert(validate([lesson({ level: "expert" })], facets).some((error) => error.includes("level")), "level enum");
assert(validate([lesson({ year: 0 })], facets).length === 0, "unknown year");
assert(validate([lesson({ duration_seconds: 0 })], facets).some((error) => error.includes("duration_seconds")), "duration");
assert(validate([lesson({ topics: ["technique", "technique"] })], facets).some((error) => error.includes("repeats")), "duplicate topic");
assert(validate([lesson({ youtube_url: "https://youtu.be/aaaaaaaaaaa" })], facets).length === 0, "youtu.be");
assert(validate([lesson({ youtube_url: "https://www.youtube.com/shorts/aaaaaaaaaaa" })], facets).length === 0, "shorts");
assert(validate([lesson({ youtube_url: "https://www.youtube.com/watch?v=bbbbbbbbbbb" })], facets).some((error) => error.includes("youtube_url")), "url id");
assert(validate([lesson({ channel_url: "https://www.youtube.com/@ExampleTeacher" })], facets).length === 0, "handle url");
assert(validate([lesson({ channel_url: "https://example.com/@ExampleTeacher" })], facets).some((error) => error.includes("channel_url")), "channel host");
assert(validate([lesson({ ytmusictrainer_url: "https://ytmusictrainer.com/?video_id=bbbbbbbbbbb" })], facets).some((error) => error.includes("ytmusictrainer_url")), "trainer url");
assert(validate([lesson({ series: " " })], facets).some((error) => error.includes("series")), "blank series");
assert(validate(lessons, ["guitar"]).some((error) => error.includes("object")), "facets shape");

assert(Catalog.formatDuration(0) === "0:00:00");
assert(Catalog.formatDuration(61) === "0:01:01");
assert(Catalog.formatDuration(7474) === "2:04:34");
assert(Catalog.formatDuration(7460) === "2:04:20", "two-hour running time");
assert(Catalog.formatDuration(36000) === "10:00:00", "ten-hour running time");
const longRunning = lesson({ id: "ddddddddddd", duration_seconds: 7460, title: "Long livestream" });
const shortRunning = lesson({ id: "eeeeeeeeeee", duration_seconds: 600, title: "Short lesson" });
assert(validate([longRunning], facets).length === 0, "a multi-hour lesson validates");
assert(Catalog.sortLessons([shortRunning, longRunning], "time")[0].id === "ddddddddddd", "running time sort keeps the longest first");
assert(Catalog.pageCount(0) === 1);
assert(Catalog.pageCount(12) === 1);
assert(Catalog.pageCount(13) === 2);
assert(Catalog.PER_PAGE === 12);
assert(Catalog.YT_TRAINER_BASE === "https://ytmusictrainer.com/?video_id=");
assert(Catalog.trainerUrl("aaaaaaaaaaa") === "https://ytmusictrainer.com/?video_id=aaaaaaaaaaa");
assert(Catalog.labelOf("indian-hindustani") === "Indian Hindustani");
assert(Catalog.labelOf("song tutorial") === "Song Tutorial");
assert(Catalog.labelOf("Buddy Guy") === "Buddy Guy");
assert(Catalog.fold("José") === "jose");
assert(Catalog.compareOptionLabels("funk", "Triads") < 0, "Funk before Triads");
assert(Catalog.compareOptionLabels("Track 2", "Track 10") < 0, "natural numeric order");
assert(Catalog.compareOptionLabels("José", "jose") === 0, "option sort ignores case and accents");
assert(Catalog.sortOptionValues(["Triads", "Funk", "All instruments", "Track 10", "Track 2", "Any"]).join("|") === "All instruments|Any|Funk|Track 2|Track 10|Triads", "placeholders stay first");
assert(Catalog.sortOptionValues(["Zebra", "any style", "Apple", "ALL"]).join("|") === "any style|ALL|Apple|Zebra", "placeholder order is stable");

const facetIndex = Catalog.buildIndex([], facets);
assert(JSON.stringify(facetIndex.instruments) === JSON.stringify(facets.instruments), "instrument order follows facets");
assert(JSON.stringify(facetIndex.traditions) === JSON.stringify(facets.traditions), "tradition order follows facets");
assert(Catalog.facetNote(facetIndex, "instruments", "production/DAW").includes("Ableton"));
assert(Catalog.labelOf("production/DAW", facets.labels.instruments) === "Production / DAW");
assert(Catalog.labelOf("general", facets.labels.instruments).includes("theory"));
assert(Catalog.facetNote(facetIndex, "instruments", "All") === "");

const alpha = lesson({
  id: "aaaaaaaaaaa",
  channel_name: "Alpha Channel",
  channel_id: channelId("a"),
  teacher: "Ada Lovelace",
  instrument: "guitar",
  tradition: "latin-caribbean",
  style: "blues",
  topics: ["technique", "theory"],
  level: "beginner",
  structure: "structured",
  series: "Grade 1",
  year: 2019,
  duration_seconds: 90,
  in_the_style_of: "Buddy Guy",
});
const alphaAgain = lesson({
  id: "bbbbbbbbbbb",
  channel_name: "Alpha Channel",
  channel_id: channelId("a"),
  teacher: "Ada Lovelace",
  instrument: "guitar",
  tradition: "western",
  style: "blues",
  topics: ["song-tutorial"],
  level: "advanced",
  structure: "casual",
  year: 0,
  duration_seconds: 600,
  title: "Second lesson",
});
const beta = lesson({
  id: "ccccccccccc",
  channel_name: "Beta Lessons",
  channel_id: channelId("b"),
  teacher: "José González",
  instrument: "piano",
  style: "folk",
  topics: ["theory"],
  level: "intermediate",
  structure: "casual",
  year: 2024,
  duration_seconds: 120,
  title: 'Hello, "world"',
  description: "Line one\nLine two",
});
const catalogLessons = [alpha, alphaAgain, beta];
assert(validate(catalogLessons, facets).length === 0, validate(catalogLessons, facets).join("; "));
const index = Catalog.buildIndex(catalogLessons, facets);
assert(index.channelCount[channelId("a")] === 2, "channel count");
assert(index.channels[0].channel_name === "Alpha Channel");
assert(index.instrumentCount.guitar === 2 && index.instrumentCount.piano === 1);
assert(index.traditionCount["latin-caribbean"] === 1 && !index.traditionCount[""]);

assert(catalogLessons.filter((item) => Catalog.matches(item, { instrument: "guitar" }, index)).length === 2);
assert(catalogLessons.filter((item) => Catalog.matches(item, { instrument: "piano" }, index)).length === 1);
assert(catalogLessons.filter((item) => Catalog.matches(item, { tradition: "latin-caribbean" }, index)).map((item) => item.id).join() === alpha.id);
assert(catalogLessons.filter((item) => Catalog.matches(item, { tradition: "flamenco" }, index)).length === 0);
assert(Catalog.matches(beta, { tradition: "All" }, index), "missing tradition still matches All");
assert(!Catalog.matches(beta, { tradition: "latin-caribbean" }, index));
assert(Catalog.matches(alpha, { topic: "theory" }, index) && Catalog.matches(alpha, { topic: "technique" }, index));
assert(Catalog.matches(alpha, { structure: "structured", level: "beginner", style: "blues", inTheStyleOf: "buddy guy" }, index));
assert(Catalog.matches(beta, { channel: "Beta Lessons" }, index));
assert(Catalog.matches(beta, { query: "jose gonzalez" }, index), "accent-insensitive search");
assert(Catalog.matches(alpha, { query: "buddy guy" }, index));
assert(Catalog.matches(alpha, { query: "grade 1" }, index));
assert(!Catalog.matches(beta, { instrument: "guitar" }, index));

const byChannel = Catalog.sortLessons(catalogLessons, "channel");
assert(byChannel[0].channel_name === "Alpha Channel" && byChannel[2].channel_name === "Beta Lessons");
const byTime = Catalog.sortLessons(catalogLessons, "time");
assert(byTime[0].id === alphaAgain.id);
const byYear = Catalog.sortLessons(catalogLessons, "year");
assert(byYear[0].year === 2019 && byYear[byYear.length - 1].year === 0, "unknown years sort last");

const channelGroups = Catalog.groupLessons(byChannel, "channel", "channel", { index });
const alphaGroup = channelGroups.find((group) => group.key === channelId("a"));
assert(alphaGroup && alphaGroup.count === 2 && alphaGroup.label === "Alpha Channel", "browse by channel counts");
assert(channelGroups.length === 2, "single-lesson channels stay visible");
const traditionGroups = Catalog.groupLessons(catalogLessons, "tradition", "channel", { index });
assert(traditionGroups.length === 2, "lessons without a tradition are left out of that view");
assert(!traditionGroups.some((group) => group.items.some((item) => item.id === beta.id)));
const topicGroups = Catalog.groupLessons([alpha], "topic", "channel", { index });
assert(topicGroups.length === 2 && topicGroups.every((group) => group.items[0].id === alpha.id), "a lesson can sit in each topic");
const levelGroups = Catalog.groupLessons(catalogLessons, "level", "channel", { index });
assert(levelGroups.map((group) => group.key).join() === "beginner,intermediate,advanced", "level order follows facets");

const related = Catalog.related(alpha, catalogLessons, 5);
assert(related[0].lesson.id === alphaAgain.id && related[0].score > Catalog.related(alpha, [beta], 5)[0].score);
assert(Catalog.relatedReason(related[0], alpha).includes("Alpha Channel"));

const appearances = Catalog.appearances("ada", catalogLessons);
assert(appearances.some((person) => person.name === "Ada Lovelace" && person.acts.includes("Alpha Channel")));

global.Catalog = Catalog;
const FinderView = require("../js/view.js");
const cleared = FinderView.clearedFilters(index, {
  channel: channelId("b"),
  instrument: "piano",
  style: "All",
  tradition: "flamenco",
  topic: "All",
  structure: "All",
  level: "All",
  inTheStyleOf: "All",
}, "Alpha Channel");
assert(cleared.query === "Alpha Channel");
assert(cleared.channel === "All" && cleared.instrument === "All" && cleared.tradition === "All", "a name search clears filters that hide hits");
const preset = FinderView.presets({ tradition: "Latin / Caribbean", instrument: "General (theory / all instruments)", channel: "Alpha Channel", level: "nope" }, index);
assert(preset.tradition === "latin-caribbean" && preset.instrument === "general" && preset.channel === channelId("a") && preset.level === "All");

function parseCsv(text) {
  assert(text.charCodeAt(0) === 0xFEFF, "csv starts with a UTF-8 BOM");
  const body = text.slice(1);
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"') {
        if (body[i + 1] === '"') {
          field += '"';
          i += 1;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      if (field.endsWith("\r")) field = field.slice(0, -1);
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field || row.length) {
    if (field.endsWith("\r")) field = field.slice(0, -1);
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.length > 1 || cells[0] !== "");
}

const sheet = parseCsv(Catalog.toCsv(Catalog.sortLessons(catalogLessons, "channel")));
assert(sheet[0].join(",") === Catalog.CSV_HEADERS.join(","), "csv header");
assert(sheet[0].includes("tradition") && sheet[0].includes("instrument") && sheet[0].includes("ytmusictrainer_url"));
const traditionAt = sheet[0].indexOf("tradition");
const betaRow = sheet.slice(1).find((row) => row[0] === beta.id);
const alphaRow = sheet.slice(1).find((row) => row[0] === alpha.id);
assert(betaRow[traditionAt] === "", "omitted tradition is blank");
assert(alphaRow[traditionAt] === "latin-caribbean");
assert(alphaRow[sheet[0].indexOf("in_the_style_of")] === "Buddy Guy");
assert(alphaRow[sheet[0].indexOf("topics")] === "technique; theory");
assert(betaRow[sheet[0].indexOf("title")] === 'Hello, "world"');
assert(betaRow[sheet[0].indexOf("description")] === "Line one\nLine two");
assert(betaRow[sheet[0].indexOf("year")] === "2024");
assert(alphaAgainRow(sheet, alphaAgain.id)[sheet[0].indexOf("year")] === "", "unknown year is blank");
assert(betaRow[sheet[0].indexOf("ytmusictrainer_url")] === Catalog.trainerUrl(beta.id));
assert(Catalog.toCsv([beta]).includes('"Hello, ""world"""'), "quotes are doubled");

function alphaAgainRow(rows, id) {
  return rows.slice(1).find((row) => row[0] === id);
}

const filtered = Catalog.sortLessons(catalogLessons.filter((item) => Catalog.matches(item, { instrument: "guitar" }, index)), "channel");
const filteredSheet = parseCsv(Catalog.toCsv(filtered));
assert(filteredSheet.length === filtered.length + 1, "filtered csv is one row per lesson");
assert(filteredSheet.slice(1).every((row) => row[sheet[0].indexOf("instrument")] === "guitar"));

const emptySheet = parseCsv(Catalog.toCsv([]));
assert(emptySheet.length === 1, "empty catalog csv is a header");

const exported = path.join(os.tmpdir(), "ylf-catalog-" + process.pid + ".csv");
const exportRun = spawnSync(process.execPath, [path.join(root, "scripts", "export-csv.js"), exported], { encoding: "utf8" });
assert(exportRun.status === 0, exportRun.stderr || "export-csv failed");
assert(fs.readFileSync(exported, "utf8") === Catalog.toCsv(Catalog.sortLessons(lessons, "channel")), "export script matches the catalog csv");
fs.unlinkSync(exported);

const validateRun = spawnSync(process.execPath, [path.join(root, "scripts", "validate-data.js")], { encoding: "utf8" });
assert(validateRun.status === 0, validateRun.stderr || "validate-data failed");

for (const file of ["index.html", "embed-demo.html", "css/styles.css", "js/app.js", "js/view.js", "js/catalog.js", "js/embed-boot.js", "README.md", "SCHEMA.md"]) {
  const text = fs.readFileSync(path.join(root, file), "utf8");
  if (/(?:href|src|url\()\s*["']?\//.test(text)) throw new Error(file + " has a root-absolute path");
  const banned = "con" + "cert";
  assert(!text.toLowerCase().includes(banned), file + " uses retired catalog wording");
  assert(!text.toLowerCase().includes("musician"), file);
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const ref of ["css/styles.css", "js/catalog.js", "js/view.js", "js/app.js", "favicon.svg", "data/catalog.json"]) {
  const bundle = ref.endsWith(".json") ? fs.readFileSync(path.join(root, "js/app.js"), "utf8") : html;
  assert(bundle.includes(ref), "missing " + ref);
}
assert(html.includes("data/facets.json") === false);
assert(fs.readFileSync(path.join(root, "js/app.js"), "utf8").includes("data/catalog.json"), "the page loads the packed catalog");
assert(!fs.readFileSync(path.join(root, "js/app.js"), "utf8").includes("data/lessons.json"), "the page does not download the raw lesson file");
const ids = ["summary", "stats", "theme", "q", "channel", "discipline", "instrument", "style", "style-of", "tradition", "topic", "structure", "level", "sort", "status", "facet-note", "results", "discover", "discover-body", "channel-heading", "channel-count", "channel-list", "discipline-heading", "discipline-count", "discipline-list", "tradition-heading", "tradition-count", "tradition-list", "style-of-heading", "style-of-count", "style-of-list"];
const shell = FinderView.shellHtml();
for (const id of ids) {
  assert(html.includes('id="' + id + '"'), "page missing " + id);
  assert(shell.includes('id="' + id + '"'), "shell missing " + id);
}
assert(html.includes("Browse by channel") && shell.includes("Browse by channel"));
assert(html.includes("Download this list") && html.includes("Download full spreadsheet") && html.includes("data/catalog.csv"));
assert(shell.includes("Download this list") && shell.includes("Powered by"));
function disclosureOrder(markup, label) {
  const discoverAt = markup.indexOf('id="discover"');
  const channelAt = markup.indexOf('id="channel-heading"');
  const traditionAt = markup.indexOf('id="tradition-heading"');
  assert(discoverAt > -1 && channelAt > discoverAt && traditionAt > channelAt, label + " section order");
  assert(markup.includes('<details class="fold">'), label + " uses a collapsed details element");
  assert(!markup.includes('<details class="fold" open'), label + " starts collapsed");
}
disclosureOrder(html, "site");
disclosureOrder(shell, "embed shell");

const viewSource = fs.readFileSync(path.join(root, "js", "view.js"), "utf8");
assert(viewSource.includes("View on YouTube") && viewSource.includes("Open on YT Trainer"), "video links");
assert(viewSource.includes("Catalog.trainerUrl") && !viewSource.includes("ytmusictrainer.com"), "trainer url stays in catalog.js");
assert(viewSource.includes("youtube-nocookie.com/embed/"), "inline player");
assert(viewSource.includes("location.hostname"), "trainer tab follows the host page");
assert(/class="watch"[^>]*target="_blank" rel="noopener noreferrer"/.test(viewSource), "watch links stay in a new tab");

function withPage(hostname, href, fn) {
  const previous = global.window;
  global.window = {
    location: {
      hostname: hostname,
      href: href || ("https://" + (hostname || "example.com") + "/"),
    },
    matchMedia() { return { matches: false }; },
  };
  try {
    return fn();
  } finally {
    if (previous === undefined) delete global.window;
    else global.window = previous;
  }
}

function optionValues(html) {
  const values = [];
  const re = /<option\b[^>]*\bvalue="([^"]*)"/g;
  let match;
  while ((match = re.exec(html))) values.push(match[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">"));
  return values;
}

function mountHost(mountLessons, mountFacets) {
  return withPage("example.com", "https://example.com/lesson-finder/", () => {
    const nodes = new Map();
    function el() {
      return {
        value: "",
        hidden: false,
        disabled: false,
        textContent: "",
        innerHTML: "",
        classList: { add() {}, contains() { return false; } },
        setAttribute() {},
        getAttribute() { return null; },
        addEventListener() {},
        focus() {},
        scrollIntoView() {},
      };
    }
    const host = {
      activeElement: null,
      getElementById(id) {
        if (!nodes.has(id)) nodes.set(id, el());
        return nodes.get(id);
      },
      querySelectorAll() { return []; },
      addEventListener() {},
    };
    FinderView.mount(host, {
      lessons: mountLessons,
      facets: mountFacets || facets,
      themeTarget: { getAttribute() { return "dark"; }, setAttribute() {} },
      persistTheme: false,
    });
    return host;
  });
}

function finderMarkup(hostname) {
  return withPage(hostname, "https://" + (hostname || "example.com") + "/lesson-finder/", () => {
    const nodes = new Map();
    function el() {
      return {
        value: "",
        hidden: false,
        disabled: false,
        textContent: "",
        innerHTML: "",
        classList: { add() {}, contains() { return false; } },
        setAttribute() {},
        getAttribute() { return null; },
        addEventListener() {},
        focus() {},
        scrollIntoView() {},
      };
    }
    const host = {
      activeElement: null,
      getElementById(id) {
        if (!nodes.has(id)) nodes.set(id, el());
        return nodes.get(id);
      },
      querySelectorAll() { return []; },
      addEventListener() {},
    };
    FinderView.mount(host, {
      lessons: [lesson()],
      facets,
      themeTarget: { getAttribute() { return "dark"; }, setAttribute() {} },
      persistTheme: false,
    });
    return host.getElementById("results").innerHTML + host.getElementById("discover-body").innerHTML;
  });
}

const selectHost = mountHost([
  lesson({ id: "aaaaaaaaaaa", channel_name: "Studio 10", channel_id: channelId("a"), in_the_style_of: "Triads", instrument: "guitar", style: "funk" }),
  lesson({ id: "bbbbbbbbbbb", channel_name: "Studio 2", channel_id: channelId("b"), title: "Other lesson", in_the_style_of: "Funk", instrument: "Funk", style: "blues" }),
], {
  instruments: ["Triads", "guitar", "All instruments", "Funk"],
  styles: ["funk", "blues"],
  traditions: ["western", "latin-caribbean"],
  topics: ["theory", "technique"],
  structures: ["structured", "casual"],
  levels: ["beginner", "intermediate", "advanced"],
  disciplines: ["Voice", "Guitar (electric/acoustic)"],
  in_the_style_of: [],
  labels: {
    instruments: { guitar: "Guitar", Funk: "Funk", Triads: "Triads", "All instruments": "All instruments" },
    styles: { funk: "Funk", blues: "Blues" },
    traditions: { western: "Western", "latin-caribbean": "Latin / Caribbean" },
    topics: { theory: "Theory", technique: "Technique" },
    structures: { structured: "Structured", casual: "Casual" },
    levels: { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" },
    disciplines: { Voice: "Voice", "Guitar (electric/acoustic)": "Guitar (electric/acoustic)" },
  },
});
assert(optionValues(selectHost.getElementById("channel").innerHTML).join() === ["All", channelId("b"), channelId("a")].join(), "channel options use natural order");
assert(optionValues(selectHost.getElementById("instrument").innerHTML).join("|") === "All|All instruments|Funk|guitar|Triads", "instrument placeholders stay first");
assert(optionValues(selectHost.getElementById("style").innerHTML).join("|") === "All|blues|funk", "style options follow labels");
assert(optionValues(selectHost.getElementById("style-of").innerHTML).join("|") === "All|Funk|Triads", "style-of options are alphabetical");
assert(optionValues(selectHost.getElementById("tradition").innerHTML).join("|") === "All|latin-caribbean|western", "tradition options follow labels");
assert(optionValues(selectHost.getElementById("topic").innerHTML).join("|") === "All|technique|theory", "topic options follow labels");
assert(optionValues(selectHost.getElementById("discipline").innerHTML).join("|") === "All|Guitar (electric/acoustic)|Voice", "discipline options are alphabetical");
assert(optionValues(selectHost.getElementById("structure").innerHTML).join("|") === "All|casual|structured", "structure options follow labels");
assert(optionValues(selectHost.getElementById("level").innerHTML).join("|") === "All|beginner|intermediate|advanced", "level options stay in difficulty order");
const sortMenu = '<option value="channel">Channel A–Z</option><option value="year">Year (oldest first)</option><option value="time">Running time (longest)</option>';
assert(shell.includes(sortMenu), "sort menu stays in menu order");
assert(/<option value="channel">Channel A–Z<\/option>\s*<option value="year">Year \(oldest first\)<\/option>\s*<option value="time">Running time \(longest\)<\/option>/.test(html), "page sort menu stays in menu order");

function anchors(html, className) {
  const found = [];
  const re = new RegExp('<a class="' + className + '" href="([^"]*)"([^>]*)>', "g");
  let match;
  while ((match = re.exec(html))) found.push({ href: match[1], attrs: match[2] });
  return found;
}

function assertSameTab(anchorsFound, label) {
  assert(anchorsFound.length > 0, label + " missing");
  for (const link of anchorsFound) {
    assert(!/\btarget\s*=/.test(link.attrs), label + " should omit target on " + link.href + " attrs:" + link.attrs);
    assert(!/\brel\s*=/.test(link.attrs), label + " should omit rel when it stays in this tab");
  }
}

function assertNewTab(anchorsFound, label) {
  assert(anchorsFound.length > 0, label + " missing");
  for (const link of anchorsFound) {
    assert(link.attrs.includes('target="_blank"') && link.attrs.includes('rel="noopener noreferrer"'), label + " should open in a new tab: " + link.attrs);
  }
}

const offSite = finderMarkup("mkpworks.github.io");
assertNewTab(anchors(offSite, "trainer"), "trainer link off the trainer site");
assertNewTab(anchors(offSite, "watch"), "watch link off the trainer site");
for (const hostname of ["ytmusictrainer.com", "www.ytmusictrainer.com", "lesson.ytmusictrainer.com", "WWW.YTMUSICTRAINER.COM", "ytmusictrainer.com."]) {
  const markup = finderMarkup(hostname);
  assertSameTab(anchors(markup, "trainer"), "trainer link on " + hostname);
  assertNewTab(anchors(markup, "watch"), "watch link on " + hostname);
}
for (const hostname of ["", "localhost", "example.com", "notytmusictrainer.com", "ytmusictrainer.com.evil.com", "www.ytmusictrainer.com.evil.com"]) {
  const markup = finderMarkup(hostname);
  assertNewTab(anchors(markup, "trainer"), "trainer link on " + (hostname || "(empty host)"));
  assertNewTab(anchors(markup, "watch"), "watch link on " + (hostname || "(empty host)"));
}
assert(anchors(offSite, "trainer").every((link) => link.href === Catalog.trainerUrl("aaaaaaaaaaa")), "trainer href");

function anchorTag(html, href) {
  const needle = 'href="' + href.replace(/&/g, "&amp;") + '"';
  const at = html.indexOf(needle);
  assert(at > -1, "missing href " + href);
  return html.slice(html.lastIndexOf("<a ", at), html.indexOf(">", at) + 1);
}

function assertTagNewTab(tag, label) {
  assert(tag.includes('target="_blank"') && tag.includes('rel="noopener noreferrer"'), label + " should open in a new tab: " + tag);
}

function assertTagSameTab(tag, label) {
  assert(!/\btarget\s*=/.test(tag) && !/\brel\s*=/.test(tag), label + " should stay in this tab: " + tag);
}

const trainerHome = "https://www.ytmusictrainer.com/lesson-finder/";
const trainerCsv = "https://cdn.ytmusictrainer.com/data/catalog.csv";
const githubHome = "https://mkpworks.github.io/Yt-music-lesson-finder/";
const offShell = withPage("example.com", "https://example.com/", () => FinderView.shellHtml({ home: trainerHome, csv: trainerCsv }));
assertTagNewTab(anchorTag(offShell, trainerHome), "powered-by link off the trainer site");
assertTagNewTab(anchorTag(offShell, trainerCsv), "spreadsheet link off the trainer site");
const onShell = withPage("www.ytmusictrainer.com", "https://www.ytmusictrainer.com/lesson-finder/", () => FinderView.shellHtml({ home: trainerHome, csv: trainerCsv }));
assertTagSameTab(anchorTag(onShell, trainerHome), "powered-by link on the trainer site");
assertTagSameTab(anchorTag(onShell, trainerCsv), "spreadsheet link on the trainer site");
const lookalike = withPage("ytmusictrainer.com", "https://ytmusictrainer.com/", () => FinderView.shellHtml({
  home: "https://ytmusictrainer.com.evil.com/finder/",
  csv: "https://notytmusictrainer.com/data/catalog.csv",
}));
assertTagSameTab(anchorTag(lookalike, "https://ytmusictrainer.com.evil.com/finder/"), "lookalike host");
assertTagSameTab(anchorTag(lookalike, "https://notytmusictrainer.com/data/catalog.csv"), "suffix lookalike");
const defaultShell = withPage("mkpworks.github.io", githubHome, () => FinderView.shellHtml());
assertTagSameTab(anchorTag(defaultShell, githubHome), "powered-by link to this site");
assertTagSameTab(anchorTag(defaultShell, githubHome + "data/catalog.csv"), "default spreadsheet link");
const cased = withPage("example.com", "https://example.com/", () => FinderView.shellHtml({ home: "https://YTMUSICTRAINER.com/path" }));
assertTagNewTab(anchorTag(cased, "https://YTMUSICTRAINER.com/path"), "trainer host ignores case");
assert(viewSource.includes('data-action="csv"') && viewSource.includes('data-action="search"') && viewSource.includes("runSearch"));
assert(viewSource.includes('"name-link"'), "channel names are search links");
const demo = fs.readFileSync(path.join(root, "embed-demo.html"), "utf8");
assert(demo.includes('id="lesson-finder"') || demo.includes("&lt;div id=\"lesson-finder\"&gt;&lt;/div&gt;"), "demo snippet");
assert(demo.includes("https://mkpworks.github.io/Yt-music-lesson-finder/embed.js") && demo.includes("defer"), "demo script url");
assert(demo.includes('src="embed.js"'), "demo runs the local embed");
assert(demo.includes("data-tradition") && demo.includes("data-height") && demo.includes("data-theme") && demo.includes("data-accent"));
const boot = fs.readFileSync(path.join(root, "js", "embed-boot.js"), "utf8");
assert(boot.includes("document.currentScript") && boot.includes("data/version.json") && boot.includes("data/catalog.json"), "embed resolves data from its own src");
assert(boot.includes("attachShadow") && boot.includes("[data-lesson-finder]") && boot.includes("window.LessonFinder"), "embed contract");
assert(boot.includes('cache: "no-store"'), "version fetch bypasses the pages cache");
assert(boot.includes("data-tradition") && boot.includes("data-instrument") && boot.includes("options.tradition"), "embed presets tradition and instrument");
const workflow = fs.readFileSync(path.join(root, ".github/workflows/pages.yml"), "utf8");
for (const name of ["actions/configure-pages", "actions/upload-pages-artifact", "actions/deploy-pages", "scripts/validate-data.js", "scripts/check-catalog.js", "scripts/build-catalog.js", "scripts/build-embed.js", "embed-demo.html", "workflow_dispatch", "needs: build"]) {
  assert(workflow.includes(name), name);
}
const deployJob = workflow.split(/\n {2}deploy:\n/)[1] || "";
assert(deployJob.length > 0, "deploy job");
assert(!deployJob.includes("actions/upload-pages-artifact"), "deploy job only deploys");
assert(deployJob.includes("pages: write") && deployJob.includes("id-token: write"), "deploy permissions");
assert(workflow.includes("scripts/export-csv.js") && workflow.includes("_site/data/catalog.csv"), "pages build publishes the csv");
assert(/Configure GitHub Pages\n\s+if: github\.event_name != 'pull_request'\n\s+uses: actions\/configure-pages/.test(workflow), "pull requests do not require a Pages site");

const built = path.join(os.tmpdir(), "ylf-embed-" + process.pid);
fs.mkdirSync(built, { recursive: true });
const catalogBuild = spawnSync(process.execPath, [path.join(root, "scripts", "build-catalog.js"), built], { encoding: "utf8" });
assert(catalogBuild.status === 0, catalogBuild.stderr || "build-catalog failed");
const versionFile = JSON.parse(fs.readFileSync(path.join(built, "version.json"), "utf8"));
const catalogFile = JSON.parse(fs.readFileSync(path.join(built, "catalog.json"), "utf8"));
assert(versionFile.version === "1" && catalogFile.version === "1", "schema version 1");
assert(versionFile.generated_at === catalogFile.generated_at && /^\d{4}-\d{2}-\d{2}T/.test(versionFile.generated_at), "generated_at");
const unpackedCatalog = Catalog.unpackCatalog(catalogFile);
assert(unpackedCatalog.lessons.length === lessons.length, "catalog.json lessons");
assert(unpackedCatalog.lessons.length === 41881 && catalogFile.facets.instruments.includes("violin") && catalogFile.facets.styles.includes("rockabilly") && catalogFile.facets.labels.topics.tapping === "Tapping / two-hand", "catalog.json facets");
assert(catalogFile.facets.topics.includes("Perfect fourths tuning"), "packed fourths topic");
assert(catalogFile.facets.topics.includes("B-bender"), "packed bender topic");
assert(catalogFile.facets.topics.includes("Messiaen concepts"), "packed messiaen topic");
assert(catalogFile.facets.topics.includes("Club Shred livestream"), "packed club shred topic");
function facetLabels(list, group) {
  const labels = catalogFile.facets.labels && catalogFile.facets.labels[group];
  return list.map((value) => Catalog.labelOf(value, labels));
}
function labelsAreSorted(list) {
  for (let i = 1; i < list.length; i += 1) {
    if (Catalog.compareOptionLabels(list[i - 1], list[i]) > 0) return false;
  }
  return true;
}
assert(labelsAreSorted(facetLabels(catalogFile.facets.instruments, "instruments")), "built instruments are alphabetical");
assert(labelsAreSorted(facetLabels(catalogFile.facets.styles, "styles")), "built styles are alphabetical");
assert(labelsAreSorted(facetLabels(catalogFile.facets.traditions, "traditions")), "built traditions are alphabetical");
assert(labelsAreSorted(facetLabels(catalogFile.facets.topics, "topics")), "built topics are alphabetical");
assert(labelsAreSorted(facetLabels(catalogFile.facets.disciplines, "disciplines")), "built disciplines are alphabetical");
assert(labelsAreSorted(facetLabels(catalogFile.facets.structures, "structures")), "built structures are alphabetical");
assert(catalogFile.facets.instruments[0] === "accordion", "built instruments no longer follow the curated source order");
assert(JSON.stringify(catalogFile.facets.levels) === JSON.stringify(["beginner", "intermediate", "advanced"]), "built levels stay in difficulty order");
const catalogChannels = new Set(unpackedCatalog.lessons.map((item) => item.channel_id));
assert(catalogChannels.size === 879, "catalog channel count");
assert(fs.existsSync(path.join(built, "shards", Catalog.disciplineSlug("Rockabilly (added scope)") + ".json")), "rockabilly shard");
for (const style of ["fusion", "metal", "country", "rnb-soul", "rock", "rockabilly", "film-game"]) {
  assert(catalogFile.facets.styles.includes(style), "catalog style " + style);
}
const embedOut = path.join(built, "embed.js");
const embedBuild = spawnSync(process.execPath, [path.join(root, "scripts", "build-embed.js"), embedOut], { encoding: "utf8" });
assert(embedBuild.status === 0, embedBuild.stderr || "build-embed failed");
const embedCheck = spawnSync(process.execPath, ["--check", embedOut], { encoding: "utf8" });
assert(embedCheck.status === 0, embedCheck.stderr || "embed.js syntax");
const embedSource = fs.readFileSync(embedOut, "utf8");
for (const needle of ["window.LessonFinder", "attachShadow", "[data-lesson-finder]", "data/version.json", "data/catalog.json", "Open on YT Trainer", "youtube-nocookie.com/embed/", "Powered by", 'id="tradition"', "Browse by channel", "location.hostname", "trainerAnchorAttrs"]) {
  assert(embedSource.includes(needle), "embed bundle missing " + needle);
}

const started = process.hrtime.bigint();
const benchFacets = { instruments: ["guitar", "piano"], traditions: ["jazz"], topics: ["technique"], styles: ["blues"], structures: ["casual"], levels: ["beginner"] };
const bench = [];
for (let i = 0; i < 180; i += 1) {
  const id = "a" + String(i).padStart(10, "0");
  bench.push(lesson({
    id,
    channel_id: channelId(i % 2 ? "a" : "b"),
    channel_name: i % 2 ? "Alpha Channel" : "Beta Lessons",
    instrument: i % 2 ? "guitar" : "piano",
    tradition: "jazz",
    title: "Lesson " + i,
  }));
}
const benchIndex = Catalog.buildIndex(bench, benchFacets);
for (let pass = 0; pass < 40; pass += 1) {
  const filteredRows = Catalog.sortLessons(
    bench.filter((item) => Catalog.matches(item, { query: "lesson", instrument: pass % 2 ? "guitar" : "All", tradition: pass % 3 ? "jazz" : "All" }, benchIndex)),
    "channel"
  );
  Catalog.groupLessons(filteredRows, "channel", "channel", { index: benchIndex });
  Catalog.groupLessons(filteredRows, "tradition", "time", { index: benchIndex });
}
const elapsed = Number(process.hrtime.bigint() - started) / 1e6;
assert(elapsed < 1500, "filtering the catalog took " + elapsed.toFixed(0) + "ms");
console.log("OK: catalog checks passed (" + lessons.length + " lessons, " + facetIndex.instruments.length + " instruments, " + facetIndex.traditions.length + " traditions, filter pass " + elapsed.toFixed(0) + "ms)");

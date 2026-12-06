// Works out what KIND of website this is by reading its title, description, headings, text and address.
// Some kinds (pirated streaming, adult, gambling, cracked software...) carry a much higher risk of malware,
// scam pop-ups and fraud even when the domain is old and has a valid certificate.

const CATEGORIES = [
  { id: 'piracy', label: 'Free movies / streaming (often pirated)', points: 25, risky: true,
    why: 'Unlicensed streaming and download sites are full of malicious ads, fake "play" buttons and forced downloads.',
    words: ['watch online', 'free download', 'hd movies', 'full movie', 'web series', 'hindi dubbed', 'dubbed', 'bollywood', 'hollywood', 'south movies', '480p', '720p', '1080p', 'webrip', 'web-dl', 'bluray', 'torrent', 'tamilrockers', 'movies download', 'watch free', 'stream free', 'episodes', 'desi serial', 'desi tv', 'tv shows', 'latest movies', 'watch movies', 'drama serial', 'serials', 'reality show'] },
  { id: 'adult', label: 'Adult content', points: 25, risky: true,
    why: 'Adult sites are a leading source of malicious ads, blackmail and sextortion scams.',
    words: ['porn', 'xxx', 'nude', 'sex video', 'adult video', 'onlyfans', 'escort', 'hot girls', '18+', 'erotic', 'camgirl', 'live cam'] },
  { id: 'gambling', label: 'Gambling / betting', points: 20, risky: true,
    why: 'Betting and casino sites are often unlicensed, and are a common route for payment fraud.',
    words: ['casino', 'betting', 'sportsbook', 'jackpot', 'slot machine', 'poker', 'teen patti', 'satta', 'rummy', 'bet now', 'place your bet', 'lottery result', 'online bet', 'ipl betting'] },
  { id: 'crack', label: 'Cracked software / game downloads', points: 30, risky: true,
    why: 'Cracks, keygens and modded apps are one of the most common ways malware is spread.',
    words: ['crack', 'keygen', 'serial key', 'activator', 'cracked', 'patch download', 'mod apk', 'premium apk', 'full version free', 'license key free', 'repack', 'nulled'] },
  { id: 'invest', label: 'Investment / crypto / quick-money', points: 15, risky: true,
    why: 'Sites promising guaranteed returns or easy income are a very common fraud pattern.',
    words: ['guaranteed return', 'double your', 'passive income', 'forex', 'trading signals', 'crypto', 'bitcoin', 'airdrop', 'earn money online', 'work from home', 'earn daily', 'binary option'] },
  { id: 'banking', label: 'Banking / payments / login', points: 0, risky: false, words: ['net banking', 'internet banking', 'ifsc', 'upi', 'kyc', 'debit card', 'credit card', 'account number', 'customer id', 'sign in', 'log in', 'wallet'] },
  { id: 'shopping', label: 'Online shopping / store', points: 0, risky: false, words: ['add to cart', 'buy now', 'checkout', 'free shipping', 'cash on delivery', 'shop now', 'add to bag', 'products', 'sale', 'discount', 'order now'] },
  { id: 'news', label: 'News / magazine', points: 0, risky: false, words: ['breaking news', 'latest news', 'editorial', 'opinion', 'headlines', 'newsletter', 'reporter', 'politics'] },
  { id: 'education', label: 'Education / learning', points: 0, risky: false, words: ['course', 'tutorial', 'university', 'admission', 'syllabus', 'lecture', 'learn', 'student', 'exam', 'college', 'school'] },
  { id: 'tech', label: 'Technology / software / developer', points: 0, risky: false, words: ['github', 'api', 'documentation', 'open source', 'developer', 'software', 'programming', 'download app', 'cloud', 'saas'] },
  { id: 'social', label: 'Social network / community / forum', points: 0, risky: false, words: ['followers', 'follow us', 'community', 'forum', 'join the conversation', 'members', 'post a comment', 'share this'] },
  { id: 'government', label: 'Government / public service', points: 0, risky: false, words: ['government of india', 'ministry', 'gov.in', 'municipal', 'citizen services', 'e-governance', 'tender'] },
  { id: 'business', label: 'Business / company / portfolio', points: 0, risky: false, words: ['about us', 'our services', 'contact us', 'our team', 'portfolio', 'testimonials', 'get a quote', 'our clients'] },
  { id: 'blog', label: 'Blog / personal site', points: 0, risky: false, words: ['blog', 'posted by', 'read more', 'leave a comment', 'recent posts', 'archives', 'categories'] },
  { id: 'travel', label: 'Travel / hotels / booking', points: 0, risky: false, words: ['hotel', 'flight', 'booking', 'tour package', 'holiday', 'check-in', 'train ticket'] },
  { id: 'health', label: 'Health / medical', points: 0, risky: false, words: ['doctor', 'hospital', 'symptoms', 'treatment', 'clinic', 'pharmacy', 'medicine', 'appointment'] }
];

// pirated-streaming and similar sites often show their nature in the domain itself
const HOST_HINTS = [['piracy', ['movie', 'movies', 'film', 'flix', 'hdhub', 'desi', 'bolly', 'hub4u', 'mkv', 'rockers', 'filmy', 'tamil', 'torrent', 'stream', 'watch', 'serial']],
  ['adult', ['porn', 'xxx', 'sex', 'nude']], ['gambling', ['casino', 'bet', 'satta', 'slots', 'rummy']], ['crack', ['crack', 'keygen', 'apkmod', 'modapk', 'nulled']]];

const AD_NETWORKS = ['popads', 'popcash', 'propellerads', 'adsterra', 'exoclick', 'juicyads', 'onclickads', 'clickadu', 'hilltopads',
  'trafficjunky', 'adcash', 'revenuehits', 'ad-maven', 'admaven', 'monetag', 'richpush', 'pushwhy', 'a-ads', 'bidvertiser', 'mgid'];

function classifySite({ host = '', url = '', title = '', reading = null, adNetworkHits = [] }) {
  const strong = `${title} ${reading?.description || ''} ${(reading?.headings || []).join(' ')} ${reading?.siteName || ''}`.toLowerCase();
  const body = (reading?.textSnippet || '').toLowerCase();
  const hostText = `${host} ${url}`.toLowerCase();

  const scored = CATEGORIES.map((c) => {
    const matched = new Set();
    let score = 0;
    c.words.forEach((w) => {
      if (strong.includes(w)) { score += 3; matched.add(w); }
      else if (body.includes(w)) { score += 1; matched.add(w); }
    });
    const hint = HOST_HINTS.find(([id]) => id === c.id);
    if (hint && hint[1].some((h) => hostText.includes(h))) { score += 2; matched.add('domain name'); }
    return { c, score, matched: [...matched] };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);

  // A heavy ad-network load on an entertainment-style site strengthens the piracy/adult/gambling reading
  const adHeavy = adNetworkHits.length >= 1;
  if (adHeavy) {
    const risky = scored.find((x) => x.c.risky);
    if (risky) risky.score += 2;
  }

  const hasText = !!(strong.trim() || body.trim());
  if (!scored.length || scored[0].score < 2) {
    return {
      primary: { id: 'unknown', label: hasText ? 'General website (type not clear)' : 'Unknown (page content could not be read)', confidence: 0 },
      secondary: [], matched: [], risky: false, points: 0, adNetworks: adNetworkHits,
      explanation: hasText ? 'The text on the page did not clearly match a known type of website.' : 'The page could not be read, so its type is unknown.'
    };
  }
  const top = scored[0];
  const total = scored.reduce((s, x) => s + x.score, 0);
  const confidence = Math.max(35, Math.min(95, Math.round((top.score / total) * 70 + Math.min(top.score, 10) * 3)));
  return {
    primary: { id: top.c.id, label: top.c.label, confidence },
    secondary: scored.slice(1, 3).map((x) => ({ id: x.c.id, label: x.c.label })),
    matched: top.matched.slice(0, 6),
    risky: top.c.risky,
    points: top.c.risky ? top.c.points : 0,
    adNetworks: adNetworkHits,
    explanation: top.c.risky ? top.c.why : `This looks like a ${top.c.label.toLowerCase()} site.`
  };
}

const findAdNetworks = (html) => AD_NETWORKS.filter((a) => html.toLowerCase().includes(a));

module.exports = { classifySite, findAdNetworks, AD_NETWORKS };

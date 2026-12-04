// Static pages for search engines: one landing page per game and topic, in English and Arabic.
'use strict';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PAGES = {
  '/games/same-brain': { lang: 'en', emoji: '🧠', title: 'Same Brain: the "do we think alike?" game you play with friends',
    desc: 'Play Same Brain online: answer five funny questions with a friend or someone nearby and get a match score. Free, no sign up, works on any phone.',
    h1: 'Same Brain: do you two think alike?',
    body: ['Same Brain is a quick two-player game. You both answer the same five questions, like "pineapple on pizza?" or "your role in a zombie apocalypse", and see how many answers match.',
      'Send a challenge link on WhatsApp, play a friend, or match with someone nearby or in your country. Each of you plays when you have a minute; the result appears when both are done.',
      'Score 100% and you are officially the same brain.'], alt: '/ar/games/same-brain' },
  '/games/mind-meld': { lang: 'en', emoji: '🪢', title: 'Mind Meld: pick the same word as your friend',
    desc: 'Mind Meld is a free online telepathy game: same category, twelve words, and you score when you both pick the same one.',
    h1: 'Mind Meld: can you pick the same word?',
    body: ['You and your opponent see the same category, for example "a Lebanese dish" or "something in your bag", and twelve words.',
      'Each of you secretly picks the word you think the other will pick. Five rounds, one score: how much your minds meld.'], alt: '/ar/games/mind-meld' },
  '/games/brain-sprint': { lang: 'en', emoji: '⚡', title: 'Brain Sprint: quick puzzles, one on one',
    desc: 'Race a friend or a stranger through five quick puzzles: maths, sequences, odd one out and counting. Most right answers wins.',
    h1: 'Brain Sprint: five puzzles, who is faster?',
    body: ['Quick maths, what comes next, odd one out, biggest number and quick counting. Twenty seconds each.',
      'Most right answers wins, and speed breaks a tie. Play the free Daily Brain too: the same five puzzles for everyone, every day.'], alt: '/ar/games/brain-sprint' },
  '/games/guess-me': { lang: 'en', emoji: '🔮', title: 'Guess Me: how well do you know each other?',
    desc: 'Answer for yourself, then guess what your friend answered. A fun online game for friends and couples.',
    h1: 'Guess Me: can you read their mind?',
    body: ['Every round has two steps: pick your own answer, then guess theirs. They do the same for you.',
      'Whoever guesses more wins. Great for friends, couples and colleagues.'], alt: '/ar/games/guess-me' },
  '/games/shou-hayda': { lang: 'en', emoji: '🎭', title: 'Shou Hayda?! Lebanese charades on your phone',
    desc: 'A party charades game for family nights: act it, describe it, draw it or say one word. Two teams, one phone, Lebanese and Arabic cards.',
    h1: 'Shou Hayda?! Charades for your living room',
    body: ['Split into two teams, pass the phone, and get your team to guess the card before the timer runs out.',
      'Every card comes with a twist: act it without talking, describe it without saying the words, draw it on the screen, or use only one word.',
      'Cards in English and Arabic, full of Lebanese food, places and everyday life.'], alt: '/ar/games/shou-hayda' },
  '/brain-hour': { lang: 'en', emoji: '📺', title: 'Brain Hour: a live quiz every evening at 9 pm',
    desc: 'Join Brain Hour, a free live quiz every evening at 9 pm Beirut time. Ten questions, everyone at once, results by area.',
    h1: 'Brain Hour: live every evening at 9',
    body: ['Every evening at 9 pm (Beirut time) everybody plays the same ten questions at the same moment.',
      'Half are quick puzzles, half are "think like the crowd": you score when you pick what most players pick. Results by player and by area.'], alt: '/ar/brain-hour' },
  '/play-with-people-nearby': { lang: 'en', emoji: '📡', title: 'Play games with people nearby',
    desc: 'Find people near you who are playing right now and challenge them to a quick mind game. Your location is never shown, only a rough distance.',
    h1: 'Play mind games with people nearby',
    body: ['Turn on the radar to see who is playing within your radius, from 1 to 100 km, and challenge them to a game.',
      'Nobody sees where you are: other players only see a rough distance. You can block or report anyone.',
      'Area Wars: every game earns points for your neighbourhood, and the top area wins the week.'], alt: '/ar/play-with-people-nearby' },
  '/ar': { lang: 'ar', emoji: '🧠', title: 'نفس المخ؟ ألعاب ذكاء مع أصحابك والناس القراب',
    desc: 'ألعاب ذكاء مجانية بالعربي والإنكليزي: نفس المخ، توارد أفكار، سباق المخ، حزّرني، وشو هيدا؟! بلا تسجيل.',
    h1: 'نفس المخ؟ ألعاب ذكاء مجانية',
    body: ['خمس جولات سريعة: بتفكّروا متل بعض؟ بتعرف تقرا أفكار صاحبك؟ مين الأسرع؟',
      'إلعب مع أصحابك برابط عالواتساب، أو مع حدا قريب منك، أو مع حدا من بلدك. كل ليلة الساعة ٩ في ساعة المخ المباشرة.'], alt: '/' },
  '/ar/games/same-brain': { lang: 'ar', emoji: '🧠', title: 'نفس المخ: لعبة بتعرّفك إذا بتفكّروا متل بعض', desc: 'جاوبوا على نفس الأسئلة المضحكة وشوفوا قدّيش في تطابق. مجانية وبلا تسجيل.',
    h1: 'نفس المخ: بتفكّروا متل بعض؟', body: ['خمس أسئلة خفيفة متل "أناناس عالبيتزا؟" وبتشوفوا قدّيش أجوبتكن متطابقة.', 'ابعت رابط تحدّي عالواتساب أو إلعب مع حدا قريب منك.'], alt: '/games/same-brain' },
  '/ar/games/mind-meld': { lang: 'ar', emoji: '🪢', title: 'توارد أفكار: اختار نفس الكلمة', desc: 'نفس الفئة و١٢ كلمة، وبتربحوا لما تختاروا نفس الكلمة.',
    h1: 'توارد أفكار: بتختاروا نفس الكلمة؟', body: ['فئة متل "أكلة لبنانية" و١٢ كلمة. كل واحد بيختار الكلمة يلّي بيفكّر إنو التاني رح يختارها.'], alt: '/games/mind-meld' },
  '/ar/games/brain-sprint': { lang: 'ar', emoji: '⚡', title: 'سباق المخ: ألغاز سريعة وجهاً لوجه', desc: 'خمس ألغاز سريعة: حساب، تسلسل، مين مش من الجماعة. الأكتر صح بيربح.',
    h1: 'سباق المخ: مين الأسرع؟', body: ['حساب سريع، شو بيجي بعدها، مين مش من الجماعة، أكبر رقم، وعدّ سريع.', 'وكل يوم في مخ اليوم: نفس الألغاز للكل.'], alt: '/games/brain-sprint' },
  '/ar/games/guess-me': { lang: 'ar', emoji: '🔮', title: 'حزّرني: قدّيش بتعرفوا بعض؟', desc: 'جاوب عن حالك وبعدين حزّر جواب صاحبك. لعبة للأصحاب والأحبّة.',
    h1: 'حزّرني: بتعرف تقرا أفكارو؟', body: ['كل جولة إلها خطوتين: جوابك، وتحزيرك لجوابو.', 'يلّي بيحزّر أكتر بيربح.'], alt: '/games/guess-me' },
  '/ar/games/shou-hayda': { lang: 'ar', emoji: '🎭', title: 'شو هيدا؟! لعبة تمثيل وتحزير للسهرات', desc: 'مثّلها، إشرحها، ارسمها أو قول كلمة وحدة. فريقين وتلفون واحد، كروت لبنانية.',
    h1: 'شو هيدا؟! تمثيل وتحزير بالسهرة', body: ['انقسموا لفريقين ومرّقوا التلفون. خلّي فريقك يحزّر الكرت قبل ما يخلص الوقت.', 'كل كرت إلو تحدّي: تمثيل بلا حكي، شرح بلا الكلمات، رسم عالشاشة، أو كلمة وحدة بس.'], alt: '/games/shou-hayda' },
  '/ar/brain-hour': { lang: 'ar', emoji: '📺', title: 'ساعة المخ: مسابقة مباشرة كل ليلة الساعة ٩', desc: 'كل ليلة الساعة ٩ بتوقيت بيروت: عشر أسئلة للكل بنفس الوقت ونتايج حسب المنطقة.',
    h1: 'ساعة المخ: مباشر كل ليلة الساعة ٩', body: ['الكل بيلعب نفس العشر أسئلة بنفس اللحظة.', 'نصّها ألغاز ونصّها "فكّر متل الأكترية": بتربح إذا اخترت متل أغلب الناس.'], alt: '/brain-hour' },
  '/ar/play-with-people-nearby': { lang: 'ar', emoji: '📡', title: 'إلعب مع ناس قراب منك', desc: 'شوف مين عم يلعب حدّك هلّق وتحدّاه. موقعك ما بيبيّن، بس مسافة تقريبية.',
    h1: 'إلعب ألعاب ذكاء مع ناس قراب منك', body: ['شغّل الرادار وشوف مين عم يلعب ضمن المسافة يلّي بتختارها.', 'حرب المناطق: كل لعبة بتجيب نقاط لمنطقتك، والمنطقة الأولى بتربح الأسبوع.'], alt: '/play-with-people-nearby' }
};

const has = (p) => Object.prototype.hasOwnProperty.call(PAGES, p);
function render(p, site, verify) {
  const pg = PAGES[p], ar = pg.lang === 'ar';
  const links = Object.keys(PAGES).filter((k) => PAGES[k].lang === pg.lang && k !== p)
    .map((k) => '<a href="' + k + '">' + PAGES[k].emoji + ' ' + esc(PAGES[k].h1.split(':')[0]) + '</a>').join('');
  const ld = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Same Brain?', url: site + '/', applicationCategory: 'GameApplication',
    operatingSystem: 'Any (web browser)', inLanguage: ['en', 'ar'], offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, description: pg.desc };
  return '<!DOCTYPE html><html lang="' + pg.lang + '" dir="' + (ar ? 'rtl' : 'ltr') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + esc(pg.title) + '</title><meta name="description" content="' + esc(pg.desc) + '"><link rel="canonical" href="' + site + p + '">' +
    '<link rel="alternate" hreflang="' + pg.lang + '" href="' + site + p + '"><link rel="alternate" hreflang="' + (ar ? 'en' : 'ar') + '" href="' + site + pg.alt + '">' +
    '<meta property="og:title" content="' + esc(pg.title) + '"><meta property="og:description" content="' + esc(pg.desc) + '"><meta property="og:url" content="' + site + p + '"><meta property="og:type" content="website">' +
    (verify ? '<meta name="google-site-verification" content="' + esc(verify) + '">' : '') +
    '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 100 100%27%3E%3Ctext y=%27.9em%27 font-size=%2790%27%3E%F0%9F%A7%A0%3C/text%3E%3C/svg%3E">' +
    '<script type="application/ld+json">' + JSON.stringify(ld) + '</script>' +
    '<style>body{margin:0;background:#FFC93C;color:#1D1A3A;font-family:system-ui,"Segoe UI",Tahoma,sans-serif;line-height:1.55}main{max-width:720px;margin:0 auto;padding:28px 18px 60px}' +
    'header a{color:#1D1A3A;font-weight:800;text-decoration:none;font-size:20px}.card{background:#FFF8E4;border:3px solid #1D1A3A;border-radius:18px;box-shadow:5px 5px 0 #1D1A3A;padding:22px;margin:18px 0}' +
    'h1{font-size:32px;line-height:1.15;margin:8px 0 14px}.e{font-size:56px}.cta{display:inline-block;background:#FF5D5D;color:#1D1A3A;font-weight:800;font-size:18px;padding:14px 22px;border:3px solid #1D1A3A;border-radius:14px;box-shadow:3px 3px 0 #1D1A3A;text-decoration:none}' +
    'nav{display:flex;flex-wrap:wrap;gap:8px}nav a{background:#fff;border:2px solid #1D1A3A;border-radius:999px;padding:6px 12px;color:#1D1A3A;text-decoration:none;font-weight:700;font-size:14px}footer{font-size:14px}</style></head><body><main>' +
    '<header><a href="' + (ar ? '/ar' : '/') + '">🧠 Same Brain?</a></header><div class="card"><div class="e">' + pg.emoji + '</div><h1>' + esc(pg.h1) + '</h1>' +
    pg.body.map((t) => '<p>' + esc(t) + '</p>').join('') + '<p><a class="cta" href="/">' + (ar ? 'إلعب هلّق، ببلاش' : 'Play now, free') + '</a></p></div>' +
    '<h2>' + (ar ? 'ألعاب تانية' : 'More games') + '</h2><nav>' + links + '</nav>' +
    '<footer><p><a href="' + pg.alt + '">' + (ar ? 'English' : 'العربية') + '</a></p></footer></main></body></html>';
}
function sitemap(site) {
  const urls = ['/'].concat(Object.keys(PAGES));
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.map((u) => '<url><loc>' + site + u + '</loc></url>').join('') + '</urlset>\n';
}
const robots = (site) => 'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nDisallow: /c/\nDisallow: /g/\nDisallow: /verify\nDisallow: /reset\nSitemap: ' + site + '/sitemap.xml\n';

module.exports = { has, render, sitemap, robots, PAGES };

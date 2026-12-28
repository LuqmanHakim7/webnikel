/**
 * Vercel Serverless Function: /api/live-news
 * Mengambil berita & informasi terbaru secara real-time terkait aktivitas tambang,
 * perizinan IUP, dan penindakan tambang ilegal di Sulawesi Tengah & Sulawesi Tenggara
 * melalui feed RSS Google News Bahasa Indonesia (gratis, tanpa API key).
 */

const FEEDS = [
  {
    id: "sulteng",
    url: "https://news.google.com/rss/search?q=tambang+(%22Sulawesi+Tengah%22+OR+Morowali+OR+Poboya+OR+%22Parigi+Moutong%22)&hl=id&gl=ID&ceid=ID:id"
  },
  {
    id: "sultra",
    url: "https://news.google.com/rss/search?q=tambang+(%22Sulawesi+Tenggara%22+OR+Konawe+OR+Kolaka+OR+Buton+OR+Bombana)&hl=id&gl=ID&ceid=ID:id"
  },
  {
    id: "ilegal",
    url: "https://news.google.com/rss/search?q=(%22tambang+ilegal%22+OR+PETI+OR+%22Satgas+PKH%22+OR+%22IUP+dicabut%22)+Sulawesi&hl=id&gl=ID&ceid=ID:id"
  }
];

function decodeXml(str) {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function getTag(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? decodeXml(m[1]) : "";
}

function classifyNews(title) {
  const t = title.toLowerCase();
  let provinsi = "Sulteng & Sultra";
  if (/morowali|palu|poboya|parigi|donggala|poso|banggai|buol|tolitoli|sulteng|sulawesi tengah/.test(t)) {
    provinsi = "Sulawesi Tengah";
  } else if (/konawe|kolaka|buton|bombana|wawonii|kendari|baubau|muna|sultra|sulawesi tenggara/.test(t)) {
    provinsi = "Sulawesi Tenggara";
  }

  let komoditas = "Umum";
  if (/nikel|smelter|imip|vdni|gni|ore/.test(t)) komoditas = "Nikel";
  else if (/emas|peti|tromol|poboya|cpm|buranga|rarowatu/.test(t)) komoditas = "Emas";
  else if (/aspal|buton|bitumen/.test(t)) komoditas = "Aspal";
  else if (/batuan|pasir|galian|silika|marmer|mblb|crusher/.test(t)) komoditas = "Batuan / MBLB";
  else if (/bauksit|tembaga|galena|kromit|mangan/.test(t)) komoditas = "Mineral Lainnya";

  let kategori = "Berita Tambang";
  if (/ilegal|peti|segel|tangkap|sita|tersangka|korupsi|pidana|satgas pkh|gakkum|tipikor|dicabut|denda/.test(t)) {
    kategori = "Penindakan / Ilegal";
  } else if (/izin|iup|rkab|ppkh|esdm|modi|momi|kontrak karya/.test(t)) {
    kategori = "Perizinan IUP";
  } else if (/banjir|longsor|limbah|cemar|hutan|lingkungan|reklamasi|das/.test(t)) {
    kategori = "Lingkungan";
  }

  return { provinsi, komoditas, kategori };
}

function formatWita(date) {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      dateStyle: "medium",
      timeStyle: "medium"
    }).format(date) + " WITA";
  } catch {
    return date.toISOString();
  }
}

async function fetchFeed(feed) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      headers: { "User-Agent": "WebNikel-Sulawesi-Monitor/1.0" }
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const rawItems = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    return rawItems.slice(0, 12).map((itemXml) => {
      const fullTitle = getTag(itemXml, "title");
      const source = getTag(itemXml, "source") || "Media Publik";
      const cleanTitle = fullTitle.replace(/\s+-\s+[^-]+$/, "").trim() || fullTitle;
      const link = getTag(itemXml, "link");
      const pubDate = getTag(itemXml, "pubDate");
      const ts = pubDate ? Date.parse(pubDate) : 0;
      const tags = classifyNews(cleanTitle);
      return {
        title: cleanTitle,
        source,
        link,
        pubDate: pubDate || "",
        timestamp: Number.isFinite(ts) ? ts : 0,
        feedGroup: feed.id,
        ...tags
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");

  try {
    const batches = await Promise.all(FEEDS.map(fetchFeed));
    const merged = batches.flat();
    const seen = new Set();
    const deduped = [];
    for (const it of merged) {
      const key = it.title.toLowerCase().slice(0, 70);
      if (!it.title || seen.has(key)) continue;
      seen.add(key);
      deduped.push(it);
    }
    deduped.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    const now = new Date();

    res.status(200).json({
      ok: true,
      realtimeSource: "Google News RSS (Bahasa Indonesia)",
      fetchedAt: now.toISOString(),
      witaTime: formatWita(now),
      count: Math.min(deduped.length, 30),
      items: deduped.slice(0, 30)
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: "Gagal mengambil umpan berita real-time",
      detail: String(err?.message || err)
    });
  }
};

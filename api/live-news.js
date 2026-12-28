/**
 * Vercel Serverless Function: GET /api/live-news
 * Mengambil umpan berita publik terkait pertambangan multi-komoditas, perizinan,
 * lingkungan, dan penegakan hukum di Sulawesi Tengah & Sulawesi Tenggara via Google News RSS.
 */

const { setSecurityHeaders, fetchWithRetry } = require("./_lib/auth");

const FEEDS = [
  {
    id: "sulteng",
    url: "https://news.google.com/rss/search?q=tambang+(%22Sulawesi+Tengah%22+OR+Morowali+OR+Poboya+OR+%22Parigi+Moutong%22+OR+Banggai+OR+Poso+OR+Donggala)&hl=id&gl=ID&ceid=ID:id"
  },
  {
    id: "sultra",
    url: "https://news.google.com/rss/search?q=tambang+(%22Sulawesi+Tenggara%22+OR+Konawe+OR+Kolaka+OR+Buton+OR+Bombana+OR+Kendari+OR+Muna)&hl=id&gl=ID&ceid=ID:id"
  },
  {
    id: "penegakan",
    url: "https://news.google.com/rss/search?q=(%22tambang+ilegal%22+OR+PETI+OR+%22Satgas+PKH%22+OR+%22IUP+dicabut%22+OR+Gakkum)+Sulawesi&hl=id&gl=ID&ceid=ID:id"
  },
  {
    id: "energi_esdm",
    url: "https://news.google.com/rss/search?q=(ESDM+OR+Minerba+OR+%22panas+bumi%22+OR+migas+OR+aspal+OR+silika)+(%22Sulawesi+Tengah%22+OR+%22Sulawesi+Tenggara%22)&hl=id&gl=ID&ceid=ID:id"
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
  if (/morowali|palu|poboya|parigi|donggala|poso|banggai|buol|tolitoli|sigi|tojo una|sulteng|sulawesi tengah/.test(t)) {
    provinsi = "Sulawesi Tengah";
  } else if (/konawe|kolaka|buton|bombana|wawonii|kendari|baubau|muna|wakatobi|sultra|sulawesi tenggara/.test(t)) {
    provinsi = "Sulawesi Tenggara";
  }

  let komoditas = "Multi-Komoditas / Umum";
  if (/nikel|smelter|imip|vdni|gni|ore|laterit/.test(t)) komoditas = "Mineral Logam (Nikel)";
  else if (/emas|peti|tromol|poboya|cpm|buranga|rarowatu|tembaga|besi|mangan|kromit/.test(t)) komoditas = "Mineral Logam (Emas/Lainnya)";
  else if (/aspal|buton|bitumen|batubara/.test(t)) komoditas = "Batubara & Bitumen Padat";
  else if (/silika|kuarsa|gamping|dolomit|kaolin|bentonit/.test(t)) komoditas = "MBL Jenis Tertentu";
  else if (/batuan|pasir|galian|marmer|mblb|andesit|granit|sirtu/.test(t)) komoditas = "Batuan / MBLB";
  else if (/panas bumi|geothermal|migas|senoro|matindok|bbm/.test(t)) komoditas = "Energi Non-Minerba";

  let kategori = "Berita Pertambangan";
  if (/ilegal|peti|segel|tangkap|sita|tersangka|korupsi|pidana|satgas pkh|gakkum|tipikor|dicabut|denda|polisi|kejagung|kejati/.test(t)) {
    kategori = "Penegakan Hukum";
  } else if (/izin|iup|wiup|rkab|ppkh|esdm|modi|momi|kontrak karya|regulasi|permen/.test(t)) {
    kategori = "Perizinan & Regulasi";
  } else if (/banjir|longsor|limbah|cemar|hutan|lingkungan|reklamasi|das|ekologi/.test(t)) {
    kategori = "Lingkungan & Reklamasi";
  }

  return { provinsi, komoditas, kategori };
}

function formatWita(date) {
  try {
    return (
      new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Makassar",
        dateStyle: "medium",
        timeStyle: "medium"
      }).format(date) + " WITA"
    );
  } catch {
    return date.toISOString();
  }
}

async function fetchFeed(feed) {
  try {
    const res = await fetchWithRetry(feed.url, {}, { retries: 1, timeoutMs: 5500 });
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
  }
}

module.exports = async (req, res) => {
  setSecurityHeaders(res, "s-maxage=300, stale-while-revalidate=600");
  if (req.method === "OPTIONS") return res.status(200).end();

  try {
    const batches = await Promise.all(FEEDS.map(fetchFeed));
    const merged = batches.flat();
    const seen = new Set();
    const deduped = [];
    for (const it of merged) {
      const key = it.title.toLowerCase().slice(0, 72);
      if (!it.title || seen.has(key)) continue;
      seen.add(key);
      deduped.push(it);
    }
    deduped.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    const now = new Date();

    return res.status(200).json({
      ok: true,
      sourceName: "Google News RSS (Bahasa Indonesia — Polling Berkala)",
      updateMode: "Polling RSS berkala (cache 5 menit)",
      fetchedAt: now.toISOString(),
      witaTime: formatWita(now),
      count: Math.min(deduped.length, 36),
      items: deduped.slice(0, 36)
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: "Gagal mengambil umpan berita RSS",
      detail: String(err?.message || err)
    });
  }
};

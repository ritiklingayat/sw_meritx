import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isUsableKey(val) {
  return Boolean(val && typeof val === 'string' && val.trim() && !/^your_/i.test(val.trim()));
}

export class WebSearchService {
  static async searchTavily(query, maxResults = 5) {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: env.TAVILY_API_KEY.trim(),
        query,
        search_depth: 'basic',
        max_results: maxResults,
        include_answer: false
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) {
      throw new Error(`Tavily HTTP ${res.status}`);
    }
    const data = await res.json();
    const results = (data?.results || []).slice(0, maxResults).map((r) => ({
      title: String(r.title || '').trim(),
      url: String(r.url || '').trim(),
      snippet: String(r.content || '').trim().slice(0, 450),
      source: 'Tavily Web Search',
      publishedAt: r.published_date || null
    })).filter((r) => r.title && r.url);
    return { provider: 'tavily', results };
  }

  static async searchSerper(query, maxResults = 5) {
    const res = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-KEY': env.SERPER_API_KEY.trim()
      },
      body: JSON.stringify({ q: query, num: maxResults, gl: 'in' }),
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) {
      throw new Error(`Serper HTTP ${res.status}`);
    }
    const data = await res.json();
    const results = (data?.organic || []).slice(0, maxResults).map((r) => ({
      title: String(r.title || '').trim(),
      url: String(r.link || '').trim(),
      snippet: String(r.snippet || '').trim().slice(0, 450),
      source: 'Google Search',
      publishedAt: r.date || null
    })).filter((r) => r.title && r.url);
    return { provider: 'serper', results };
  }

  static async searchGoogleNewsRss(query, maxResults = 5) {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SmartMeritX/1.0' },
      signal: AbortSignal.timeout(7000)
    });
    if (!res.ok) {
      throw new Error(`Google News RSS HTTP ${res.status}`);
    }
    const xml = await res.text();
    const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    const results = [];
    for (const item of items.slice(0, maxResults)) {
      const title = decodeHtmlEntities((item.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
      const link = decodeHtmlEntities((item.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '');
      const pubDate = decodeHtmlEntities((item.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '');
      const source = decodeHtmlEntities((item.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || 'Google News');
      const desc = decodeHtmlEntities((item.match(/<description>([\s\S]*?)<\/description>/) || [])[1] || '');
      if (title && link) {
        results.push({
          title,
          url: link,
          snippet: desc && desc !== title ? desc.slice(0, 350) : `${title} (${source}${pubDate ? `, ${pubDate}` : ''})`,
          source,
          publishedAt: pubDate || null
        });
      }
    }
    return results;
  }

  static async searchWikipedia(query, maxResults = 3) {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&utf8=1&srlimit=${maxResults}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SmartMeritX/1.0 (Educational Assistant)' },
      signal: AbortSignal.timeout(7000)
    });
    if (!res.ok) {
      throw new Error(`Wikipedia HTTP ${res.status}`);
    }
    const data = await res.json();
    const hits = data?.query?.search || [];
    return hits.map((h) => ({
      title: String(h.title || '').trim(),
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(String(h.title || '').replace(/\s+/g, '_'))}`,
      snippet: decodeHtmlEntities(h.snippet || '').slice(0, 400),
      source: 'Wikipedia',
      publishedAt: h.timestamp || null
    })).filter((r) => r.title && r.url);
  }

  static async searchDuckDuckGoInstant(query) {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SmartMeritX/1.0' },
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) {
      throw new Error(`DuckDuckGo IA HTTP ${res.status}`);
    }
    const data = await res.json();
    const results = [];
    if (data?.AbstractText && data?.AbstractURL) {
      results.push({
        title: data.Heading || query,
        url: data.AbstractURL,
        snippet: String(data.AbstractText).slice(0, 450),
        source: data.AbstractSource || 'DuckDuckGo',
        publishedAt: null
      });
    }
    const topics = Array.isArray(data?.RelatedTopics) ? data.RelatedTopics : [];
    for (const t of topics) {
      if (results.length >= 4) break;
      if (t?.FirstURL && t?.Text) {
        results.push({
          title: String(t.Text).split(' - ')[0].slice(0, 120),
          url: t.FirstURL,
          snippet: String(t.Text).slice(0, 350),
          source: 'DuckDuckGo',
          publishedAt: null
        });
      }
    }
    return results;
  }

  static async search(query, { maxResults = 6 } = {}) {
    const cleanQuery = String(query || '').trim().slice(0, 300);
    const searchedAtIST = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    if (!cleanQuery) {
      return {
        available: false,
        query: cleanQuery,
        searchedAtIST,
        results: [],
        note: 'Search query was empty.'
      };
    }

    try {
      if (isUsableKey(env.TAVILY_API_KEY)) {
        const tavily = await this.searchTavily(cleanQuery, maxResults);
        if (tavily.results.length > 0) {
          return {
            available: true,
            provider: tavily.provider,
            query: cleanQuery,
            searchedAtIST,
            results: tavily.results
          };
        }
      }

      if (isUsableKey(env.SERPER_API_KEY)) {
        const serper = await this.searchSerper(cleanQuery, maxResults);
        if (serper.results.length > 0) {
          return {
            available: true,
            provider: serper.provider,
            query: cleanQuery,
            searchedAtIST,
            results: serper.results
          };
        }
      }

      const [newsRes, wikiRes, ddgRes] = await Promise.allSettled([
        this.searchGoogleNewsRss(cleanQuery, 4),
        this.searchWikipedia(cleanQuery, 3),
        this.searchDuckDuckGoInstant(cleanQuery)
      ]);

      const combined = [];
      const seenUrls = new Set();
      const pushUnique = (items) => {
        for (const item of items) {
          if (!item?.url || seenUrls.has(item.url)) continue;
          seenUrls.add(item.url);
          combined.push(item);
          if (combined.length >= maxResults) break;
        }
      };

      // Prioritize news for recency, then DDG instant answer, then Wikipedia
      if (ddgRes.status === 'fulfilled') pushUnique(ddgRes.value);
      if (newsRes.status === 'fulfilled') pushUnique(newsRes.value);
      if (wikiRes.status === 'fulfilled') pushUnique(wikiRes.value);

      if (combined.length === 0) {
        return {
          available: false,
          provider: 'multi-source',
          query: cleanQuery,
          searchedAtIST,
          results: [],
          note: 'No live web results were returned for this query. Clearly inform the student if live information may not be up to date.'
        };
      }

      return {
        available: true,
        provider: 'live-web-search',
        query: cleanQuery,
        searchedAtIST,
        results: combined
      };
    } catch (err) {
      logger.warn('[SmartMeritX WebSearch] Search failed', { query: cleanQuery, error: err.message });
      return {
        available: false,
        provider: 'unavailable',
        query: cleanQuery,
        searchedAtIST,
        results: [],
        note: 'Live web search is currently unavailable. Do not fabricate URLs or sources, and inform the student that information may not be up to date.'
      };
    }
  }
}

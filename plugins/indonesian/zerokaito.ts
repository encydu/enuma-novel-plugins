import { load as parseHTML } from 'cheerio';
import { fetchApi } from '@libs/fetch';
import { sanitizeContent } from '@libs/sanitize';
import { Plugin } from '@/types/plugin';
import { NovelStatus } from '@libs/novelStatus';
import {
  assertNoChallenge,
  checkResponse,
  createPluginError,
  isPluginError,
  PluginError,
} from '@libs/pluginError';

const SITE = 'https://zerokaito.blogspot.com';
const LIST_PAGE = 30;
// Blogger answers a feed request with ~10 entries whatever max-results says,
// but its label and search pages render up to 150 posts.
const FEED_FIELDS = 'entry(title,link,category,published,media$thumbnail)';
const LISTING_PAGE = 150;
const MAX_LISTING_PAGES = 20;

const collapse = (text: string) => text.replace(/\s+/g, ' ').trim();

// Feed thumbnails are 72px; Blogger serves a bigger rendition of the same file.
const hdCover = (url?: string) =>
  url ? url.replace(/\/(?:s|w)\d+(?:-[^/]*)?\/([^/]+)$/, '/s640/$1') : '';

type FeedEntry = {
  title: { $t: string };
  published?: { $t: string };
  link: Array<{ rel: string; href: string }>;
  category?: Array<{ term: string }>;
  media$thumbnail?: { url: string };
};

type FeedJson = {
  feed?: {
    entry?: FeedEntry[];
    'openSearch$totalResults'?: { $t: string | number };
  };
};

type Post = {
  title: string;
  path: string;
  label?: string;
  date?: string;
  cover?: string;
};

const entryPath = (entry: FeedEntry): string =>
  (entry.link.find(l => l.rel === 'alternate')?.href || '').replace(SITE, '');

const entryLabel = (entry: FeedEntry): string =>
  (entry.category || [])[0]?.term || '';

const toDate = (text?: string): string | undefined => {
  if (!text) return undefined;
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return undefined;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// The theme renders every label/search hit as an <article> card, so one page
// exposes far more posts than the JSON feed does.
const olderPageUrl = (url: string, posts: Post[]): string => {
  const oldest = posts
    .map(post => post.date)
    .filter((date): date is string => Boolean(date))
    .sort()[0];
  if (!oldest) return '';
  const date = new Date(oldest);
  if (Number.isNaN(date.getTime())) return '';
  date.setSeconds(date.getSeconds() - 1);
  // Blogger accepts seconds but not the milliseconds toISOString() adds.
  const boundary = date.toISOString().replace(/\.\d{3}Z$/, 'Z');
  return `${url}&updated-max=${encodeURIComponent(boundary)}`;
};

const catalogue = {
  items: [] as Plugin.NovelItem[],
  names: new Set<string>(),
  start: 1,
  done: false,
};

class ZeroKaitoPlugin implements Plugin.PluginBase {
  id = 'zerokaito.blogspot.com';
  name = 'Kaito Novel';
  // Query keeps the icon URL stable per artwork: the app caches bitmaps by URL.
  icon = 'src/id/zerokaito/icon.png?v=4';
  site = SITE;
  version = '1.0.4';

  private async fetchHtml(url: string, isSearch = false): Promise<string> {
    // A cold connection to Blogger sometimes dies before the TLS handshake
    // finishes; one retry is enough to hide that.
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetchApi(url);
        checkResponse(res, { search: isSearch });
        const text = await res.text();
        assertNoChallenge(text);
        return text;
      } catch (error) {
        if (attempt >= 2 || isPluginError(error)) throw error;
      }
    }
  }

  private async fetchFeed(url: string, isSearch = false): Promise<FeedEntry[]> {
    const text = await this.fetchHtml(url, isSearch);
    let json: FeedJson;
    try {
      json = JSON.parse(text) as FeedJson;
    } catch {
      throw createPluginError(PluginError.InvalidResponse, { url });
    }
    return json.feed?.entry || [];
  }

  private feedUrl(params: string): string {
    return `${SITE}/feeds/posts/default?${params}`;
  }

  private async listing(baseUrl: string): Promise<Post[]> {
    const separator = baseUrl.includes('?') ? '&' : '?';
    const first = `${baseUrl}${separator}max-results=${LISTING_PAGE}`;
    const posts = new Map<string, Post>();
    let url = first;
    for (let page = 0; page < MAX_LISTING_PAGES && url; page++) {
      const body = await this.fetchHtml(url);
      const $ = parseHTML(body);
      const found: Post[] = [];
      $('article.blog-post').each((_, el) => {
        const card = $(el);
        const link = card.find('a.entry-title-link').first();
        const path = (link.attr('href') || '').replace(SITE, '').split('?')[0];
        const title = collapse(link.text());
        if (!path || !title) return;
        found.push({
          title,
          path,
          label: collapse(card.find('.entry-tag').first().text()) || undefined,
          date: card.find('time').attr('datetime'),
          cover: hdCover(card.find('.entry-thumb').attr('data-image')),
        });
      });
      let added = 0;
      for (const post of found) {
        if (posts.has(post.path)) continue;
        posts.set(post.path, post);
        added++;
      }
      if (found.length < LISTING_PAGE || !added) break;
      const next = olderPageUrl(
        `${baseUrl}${separator}max-results=${LISTING_PAGE}`,
        found,
      );
      url = next;
    }
    return [...posts.values()];
  }

  private seriesItems(entries: FeedEntry[]): Plugin.NovelItem[] {
    const seen = new Set<string>();
    const items: Plugin.NovelItem[] = [];
    for (const entry of entries) {
      const label = entryLabel(entry);
      if (!label || seen.has(label)) continue;
      seen.add(label);
      items.push({
        name: label,
        path: entryPath(entry),
        cover: hdCover(entry.media$thumbnail?.url),
      });
    }
    return items;
  }

  private postItems(posts: Post[]): Plugin.NovelItem[] {
    const seen = new Set<string>();
    const items: Plugin.NovelItem[] = [];
    for (const post of posts) {
      if (!post.label || seen.has(post.label)) continue;
      seen.add(post.label);
      items.push({ name: post.label, path: post.path, cover: post.cover });
    }
    return items;
  }

  // One feed page holds ~10 entries, so the catalogue grows page by page and
  // keeps its place instead of jumping 150 entries ahead.
  private async extendCatalogue(): Promise<void> {
    const entries = await this.fetchFeed(
      this.feedUrl(
        `alt=json&max-results=50&start-index=${catalogue.start}` +
          `&fields=${FEED_FIELDS}`,
      ),
    );
    if (!entries.length) {
      catalogue.done = true;
      return;
    }
    catalogue.start += entries.length;
    for (const item of this.seriesItems(entries)) {
      if (catalogue.names.has(item.name)) continue;
      catalogue.names.add(item.name);
      catalogue.items.push(item);
    }
  }

  async popularNovels(
    pageNo: number,
    _options: Plugin.PopularNovelsOptions,
  ): Promise<Plugin.NovelItem[]> {
    const offset = (pageNo - 1) * LIST_PAGE;
    while (!catalogue.done && catalogue.items.length < offset + LIST_PAGE) {
      await this.extendCatalogue();
    }
    return catalogue.items.slice(offset, offset + LIST_PAGE);
  }

  async parseNovel(novelPath: string): Promise<Plugin.SourceNovel> {
    const cleanPath = novelPath.split('?')[0];

    // Posts carry no label widget; the path= feed resolves this exact entry,
    // while q= can miss a post that sits below the first page of hits.
    const self = (
      await this.fetchFeed(
        this.feedUrl(
          `path=${encodeURIComponent(cleanPath)}&alt=json&fields=${FEED_FIELDS}`,
        ),
      )
    )[0];
    const label = self ? entryLabel(self) : '';
    if (!label) {
      throw createPluginError(PluginError.NovelNotFound, {
        url: this.resolveUrl(novelPath, true),
      });
    }

    const posts = await this.listing(
      `${SITE}/search/label/${encodeURIComponent(label)}`,
    );
    const chapters: Plugin.ChapterItem[] = posts
      .map(post => {
        const num =
          post.title.match(/chapter\s*(\d+)/i)?.[1] ||
          post.path.match(/chapter-(\d+)/i)?.[1];
        return {
          name: collapse(post.title),
          path: post.path,
          chapterNumber: num ? parseInt(num, 10) : undefined,
          releaseTime: toDate(post.date),
        };
      })
      .reverse();

    return {
      name: label,
      path: novelPath,
      cover: posts[0]?.cover || '',
      status: NovelStatus.Ongoing,
      chapters,
    };
  }

  async parseChapter(chapterPath: string): Promise<string> {
    const url = this.resolveUrl(chapterPath);
    const body = await this.fetchHtml(url);
    const $ = parseHTML(body);
    const content = $('.post-body.entry-content').first();
    if (!content.length) {
      throw createPluginError(PluginError.ChapterNotFound, { url });
    }
    const html = sanitizeContent($, content, {
      baseUrl: url,
      remove: 'ins.adsbygoogle, .adsbygoogle',
    });
    if (!html) {
      throw createPluginError(PluginError.EmptyContent, { url });
    }
    return html;
  }

  async searchNovels(
    searchTerm: string,
    pageNo: number,
  ): Promise<Plugin.NovelItem[]> {
    const term = searchTerm.trim();
    if (!term) return [];
    const posts = await this.listing(
      `${SITE}/search?q=${encodeURIComponent(term)}`,
    );
    const offset = (pageNo - 1) * LIST_PAGE;
    return this.postItems(posts).slice(offset, offset + LIST_PAGE);
  }

  resolveUrl = (path: string, _isNovel?: boolean): string => {
    if (path.startsWith('http')) return path;
    return `${SITE}${path.startsWith('/') ? '' : '/'}${path}`;
  };
}

export default new ZeroKaitoPlugin();

import { fetchText } from '@libs/fetch';
import { NovelStatus } from '@libs/novelStatus';
import { Plugin } from '@/types/plugin';
import { load as parseHTML } from 'cheerio';

interface DreamySeriesEntry {
  id: number;
  title: string;
  slug: string;
  short_synopsis?: string;
  genres?: string[];
  author?: string;
  completed?: boolean;
  view_count?: number;
}

export class DreamyTranslationsPlugin implements Plugin.PluginBase {
  id = 'dreamytranslations';
  name = 'Dreamy Translations';
  icon = 'src/en/dreamytranslations/icon.png';
  site = 'https://dreamy-translations.com/';
  version = '1.0.0';

  private cachedSeries?: DreamySeriesEntry[];

  private toPath(href?: string): string {
    if (!href) return '';
    return href.replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+/, '');
  }

  private coverUrl(id: number): string {
    return `https://supabase.dreamy-translations.com/storage/v1/object/public/covers/${id}/cover.webp`;
  }

  private extractSeriesFromHtml(html: string): DreamySeriesEntry[] {
    const marker = '\\"id\\":';
    const results: DreamySeriesEntry[] = [];
    const seen = new Set<string>();
    const unescaped = html.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    const regex =
      /\{"id":(\d+),"title":"((?:[^"\\]|\\.)*)","slug":"([a-z0-9-]+)"[^}]*?"view_count":(\d+)[^}]*\}/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(unescaped)) !== null) {
      const slug = match[3];
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      const block = match[0];
      const id = parseInt(match[1], 10);
      const title = match[2].replace(/\\u0026/g, '&');
      const viewCount = parseInt(match[4], 10);
      const authorMatch = block.match(/"author":"((?:[^"\\]|\\.)*)"/);
      const completedMatch = block.match(/"completed":(true|false)/);
      const genresMatch = block.match(/"genres":\[([^\]]*)\]/);
      const genres = genresMatch
        ? genresMatch[1]
            .split(',')
            .map(g => g.replace(/"/g, '').trim())
            .filter(Boolean)
        : [];
      results.push({
        id,
        title,
        slug,
        author: authorMatch ? authorMatch[1] : '',
        completed: completedMatch ? completedMatch[1] === 'true' : false,
        genres,
        view_count: viewCount,
      });
    }
    if (results.length === 0 && html.includes(marker)) {
      return [];
    }
    return results;
  }

  private async getAllSeries(): Promise<DreamySeriesEntry[]> {
    if (this.cachedSeries && this.cachedSeries.length > 0) {
      return this.cachedSeries;
    }
    const html = await fetchText(`${this.site}series`);
    const list = this.extractSeriesFromHtml(html);
    if (list.length > 0) {
      this.cachedSeries = list;
    }
    return list;
  }

  async popularNovels(
    pageNo: number,
    { showLatestNovels }: Plugin.PopularNovelsOptions,
  ): Promise<Plugin.NovelItem[]> {
    const pageSize = 24;
    if (showLatestNovels) {
      if (pageNo > 1) return [];
      const html = await fetchText(`${this.site}latest`);
      const $ = parseHTML(html);
      const novels: Plugin.NovelItem[] = [];
      const seen = new Set<string>();
      $('a[href^="/novel/"]').each((_, el) => {
        const a = $(el);
        const href = a.attr('href') || '';
        if (!/^\/novel\/[^/]+$/.test(href)) return;
        const path = this.toPath(href);
        if (seen.has(path)) return;
        const name = a.text().trim();
        if (!name) return;
        seen.add(path);
        const card = a.closest('div').parent();
        const cover =
          card.find('img').first().attr('src') ||
          a.closest('div').find('img').first().attr('src') ||
          '';
        novels.push({ name, path, cover });
      });
      return novels;
    }

    const all = await this.getAllSeries();
    const sorted = [...all].sort(
      (a, b) => (b.view_count || 0) - (a.view_count || 0),
    );
    const start = (pageNo - 1) * pageSize;
    return sorted.slice(start, start + pageSize).map(item => ({
      name: item.title,
      path: `novel/${item.slug}`,
      cover: this.coverUrl(item.id),
    }));
  }

  async parseNovel(novelPath: string): Promise<Plugin.SourceNovel> {
    const cleanPath = this.toPath(novelPath);
    const slug = cleanPath.replace(/^novel\//, '').split('/')[0];
    const html = await fetchText(`${this.site}${cleanPath}`);
    const $ = parseHTML(html);

    const name = $('h1').first().text().trim() || 'Untitled';
    const cover =
      $('main img, img[src*="/covers/"]').first().attr('src') || '';
    const summary =
      $('meta[name="description"]').attr('content')?.trim() || '';

    const seriesMatch = this.extractSeriesFromHtml(html).find(
      s => s.slug === slug,
    );
    const author = seriesMatch?.author || '';
    const genres = seriesMatch?.genres?.join(', ') || '';
    const status = seriesMatch?.completed
      ? NovelStatus.Completed
      : NovelStatus.Ongoing;

    const chapters: Plugin.ChapterItem[] = [];
    const seenPaths = new Set<string>();
    const prefix = `/novel/${slug}/chapter/`;

    $(`a[href^="${prefix}"]`).each((_, el) => {
      const a = $(el);
      const href = a.attr('href') || '';
      const chPath = this.toPath(href);
      if (!chPath || seenPaths.has(chPath)) return;
      const rawText = a.text().trim();
      if (!rawText || /^start reading$/i.test(rawText)) return;
      seenPaths.add(chPath);

      const numSpan = a.find('span.font-medium').first().text().trim();
      const subTitle = a.find('p').first().text().trim();
      const chName = [numSpan, subTitle].filter(Boolean).join(' - ') || rawText;
      const numMatch = chPath.match(/\/chapter\/([\d.]+)$/);
      const chapterNumber = numMatch
        ? parseFloat(numMatch[1])
        : chapters.length + 1;

      chapters.push({
        name: chName,
        path: chPath,
        chapterNumber,
      });
    });

    chapters.sort((a, b) => (a.chapterNumber || 0) - (b.chapterNumber || 0));

    return {
      path: cleanPath,
      name,
      cover,
      author,
      summary,
      status,
      genres,
      chapters,
    };
  }

  async parseChapter(chapterPath: string): Promise<string> {
    const cleanPath = this.toPath(chapterPath);
    const html = await fetchText(`${this.site}${cleanPath}`);
    const $ = parseHTML(html);

    const parts: string[] = [];
    $('.paragraph').each((_, el) => {
      const block = $(el);
      block.find('script, style, button').remove();
      const inner = block.html()?.trim();
      if (inner) parts.push(inner);
    });

    if (parts.length > 0) {
      return parts.join('\n');
    }

    // Fallback: main prose paragraphs excluding site notices
    const fallback: string[] = [];
    $('main p').each((_, el) => {
      const t = $(el).text().trim();
      if (
        !t ||
        t.startsWith('Sign in to access') ||
        t.includes('suggest an edit')
      ) {
        return;
      }
      fallback.push(`<p>${t}</p>`);
    });
    return fallback.join('\n');
  }

  async searchNovels(
    searchTerm: string,
    pageNo: number,
  ): Promise<Plugin.NovelItem[]> {
    const pageSize = 24;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    const all = await this.getAllSeries();
    const filtered = all.filter(
      item =>
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        (item.author || '').toLowerCase().includes(q),
    );
    const start = (pageNo - 1) * pageSize;
    return filtered.slice(start, start + pageSize).map(item => ({
      name: item.title,
      path: `novel/${item.slug}`,
      cover: this.coverUrl(item.id),
    }));
  }
}

export default new DreamyTranslationsPlugin();

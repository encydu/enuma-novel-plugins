import { load as parseHTML } from 'cheerio';
import { fetchApi } from '@libs/fetch';
import { sanitizeContent } from '@libs/sanitize';
import { Plugin } from '@/types/plugin';
import { Filters, FilterTypes } from '@libs/filterInputs';
import { NovelStatus } from '@libs/novelStatus';
import {
  checkResponse,
  PluginError,
  createPluginError,
} from '@libs/pluginError';

/**
 * Template plugin Bahasa Indonesia untuk LNReader.
 * Ganti `id`, `name`, `site`, `icon`, dan selector CSS sesuai situs novel target Anda.
 */
class ContohNovelPlugin implements Plugin.PluginBase {
  id = 'contohNovel.id';
  name = 'Contoh Novel (Template)';
  icon = 'src/id/contohNovel/icon.png';
  site = 'https://example.com';
  version = '1.0.0';

  filters = {
    sort: {
      label: 'Urutkan',
      value: 'popular',
      type: FilterTypes.Picker,
      options: [
        { label: 'Populer', value: 'popular' },
        { label: 'Terbaru', value: 'latest' },
      ],
    },
  } satisfies Filters;

  private async fetchHtml(url: string, isSearch = false): Promise<string> {
    const res = await fetchApi(url);
    checkResponse(res, { search: isSearch });
    return await res.text();
  }

  async popularNovels(
    pageNo: number,
    {
      showLatestNovels,
      filters,
    }: Plugin.PopularNovelsOptions<typeof this.filters>,
  ): Promise<Plugin.NovelItem[]> {
    const sort = showLatestNovels
      ? 'latest'
      : filters?.sort?.value || 'popular';
    const url = `${this.site}/novels?sort=${sort}&page=${pageNo}`;
    const body = await this.fetchHtml(url);
    const $ = parseHTML(body);

    const novels: Plugin.NovelItem[] = [];
    $('.novel-item').each((_, el) => {
      const name = $(el).find('.novel-title').text().trim();
      const href = $(el).find('a').attr('href') || '';
      const cover = $(el).find('img').attr('src') || '';
      if (!name || !href) return;

      novels.push({
        name,
        path: href.replace(this.site, ''),
        cover: cover.startsWith('http') ? cover : `${this.site}${cover}`,
      });
    });

    return novels;
  }

  async parseNovel(novelPath: string): Promise<Plugin.SourceNovel> {
    const url = this.resolveUrl(novelPath, true);
    const body = await this.fetchHtml(url);
    const $ = parseHTML(body);

    const novel: Plugin.SourceNovel = {
      path: novelPath,
      name: $('h1.novel-title').text().trim() || 'Tanpa Judul',
      cover: $('img.novel-cover').attr('src') || '',
      author: $('.novel-author').text().trim(),
      summary: $('.novel-synopsis').text().trim(),
      status: NovelStatus.Ongoing,
      genres: $('.novel-genres a')
        .map((_, el) => $(el).text().trim())
        .get()
        .join(', '),
      chapters: [],
    };

    const chapters: Plugin.ChapterItem[] = [];
    $('.chapter-list a').each((idx, el) => {
      const name = $(el).text().trim();
      const href = $(el).attr('href') || '';
      if (!name || !href) return;

      chapters.push({
        name,
        path: href.replace(this.site, ''),
        chapterNumber: idx + 1,
      });
    });

    novel.chapters = chapters;
    return novel;
  }

  async parseChapter(chapterPath: string): Promise<string> {
    const url = this.resolveUrl(chapterPath, false);
    const body = await this.fetchHtml(url);
    const $ = parseHTML(body);

    // Bersihkan elemen iklan/navigasi sebelum mengambil HTML konten
    const content = $('.chapter-content');
    const html = sanitizeContent($, content, { baseUrl: url, remove: '.ads' });
    if (!html) {
      throw createPluginError(PluginError.EmptyContent, { url });
    }
    return html;
  }

  async searchNovels(
    searchTerm: string,
    pageNo: number,
  ): Promise<Plugin.NovelItem[]> {
    const url = `${this.site}/search?q=${encodeURIComponent(searchTerm)}&page=${pageNo}`;
    const body = await this.fetchHtml(url, true);
    const $ = parseHTML(body);

    const novels: Plugin.NovelItem[] = [];
    $('.novel-item').each((_, el) => {
      const name = $(el).find('.novel-title').text().trim();
      const href = $(el).find('a').attr('href') || '';
      const cover = $(el).find('img').attr('src') || '';
      if (!name || !href) return;

      novels.push({
        name,
        path: href.replace(this.site, ''),
        cover: cover.startsWith('http') ? cover : `${this.site}${cover}`,
      });
    });

    return novels;
  }

  resolveUrl = (path: string, _isNovel?: boolean): string => {
    if (path.startsWith('http')) return path;
    return `${this.site}${path.startsWith('/') ? '' : '/'}${path}`;
  };
}

export default new ContohNovelPlugin();

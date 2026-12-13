import { fetchText } from '@libs/fetch';
import { FilterTypes, Filters } from '@libs/filterInputs';
import { NovelStatus } from '@libs/novelStatus';
import { Plugin } from '@/types/plugin';
import { load as parseHTML } from 'cheerio';

export class LightNovelWorldPlugin implements Plugin.PluginBase {
  id = 'lightnovelworld';
  name = 'LightNovelWorld';
  icon = 'src/en/lightnovelworld/icon.png';
  site = 'https://lightnovelworld.net/';
  version = '2.0.0';

  filters = {
    order: {
      label: 'Sort By',
      value: 'popular',
      options: [
        { label: 'Popular', value: 'popular' },
        { label: 'Latest Update', value: 'update' },
        { label: 'New', value: 'latest' },
        { label: 'A-Z', value: 'title' },
        { label: 'Rating', value: 'rating' },
      ],
      type: FilterTypes.Picker,
    },
    status: {
      label: 'Status',
      value: '',
      options: [
        { label: 'All', value: '' },
        { label: 'Ongoing', value: 'ongoing' },
        { label: 'Completed', value: 'completed' },
        { label: 'Hiatus', value: 'hiatus' },
      ],
      type: FilterTypes.Picker,
    },
  } satisfies Filters;

  private toPath(href?: string): string {
    if (!href) return '';
    return href
      .replace(/^https?:\/\/[^/]+/i, '')
      .replace(/^\/+/, '');
  }

  private parseCards(html: string): Plugin.NovelItem[] {
    const $ = parseHTML(html);
    const novels: Plugin.NovelItem[] = [];
    $('.listupd article.maindet').each((_, el) => {
      const card = $(el);
      const link = card.find('h2 a, .mdinfo a, a').first();
      const path = this.toPath(link.attr('href'));
      const name =
        link.attr('title')?.trim() ||
        card.find('h2').first().text().trim() ||
        link.text().trim();
      const img = card.find('img').first();
      const cover =
        img.attr('data-src') || img.attr('data-lazy-src') || img.attr('src') || '';
      if (name && path) {
        novels.push({ name, path, cover });
      }
    });
    return novels;
  }

  async popularNovels(
    pageNo: number,
    { showLatestNovels, filters }: Plugin.PopularNovelsOptions<typeof this.filters>,
  ): Promise<Plugin.NovelItem[]> {
    const params = new URLSearchParams();
    params.set('page', String(pageNo));
    const order = showLatestNovels ? 'update' : filters?.order?.value || 'popular';
    params.set('order', order);
    if (filters?.status?.value) {
      params.set('status', filters.status.value);
    }
    const url = `${this.site}novel/?${params.toString()}`;
    const html = await fetchText(url);
    return this.parseCards(html);
  }

  async parseNovel(novelPath: string): Promise<Plugin.SourceNovel> {
    const cleanPath = this.toPath(novelPath);
    const html = await fetchText(`${this.site}${cleanPath}`);
    const $ = parseHTML(html);

    const name = $('h1.entry-title').first().text().trim() || 'Untitled';
    const coverEl = $('.sertothumb img, img.ts-post-image, .thumbook img').first();
    const cover =
      coverEl.attr('data-src') ||
      coverEl.attr('data-lazy-src') ||
      coverEl.attr('src') ||
      '';

    const genres = $('.sertogenre a, .mgen a')
      .map((_, el) => $(el).text().trim())
      .get()
      .filter(Boolean)
      .join(', ');

    const summary = $('.entry-content p')
      .map((_, el) => $(el).text().trim())
      .get()
      .filter(Boolean)
      .join('\n\n');

    let author = '';
    $('.serl').each((_, el) => {
      const label = $(el).find('.sername').text().trim().toLowerCase();
      if (label.includes('author')) {
        author = $(el).find('.serval').text().trim();
      }
    });

    const rawStatus = $('.sertostat span').first().text().trim().toLowerCase();
    let status: string = NovelStatus.Unknown;
    if (rawStatus.includes('completed')) status = NovelStatus.Completed;
    else if (rawStatus.includes('ongoing')) status = NovelStatus.Ongoing;
    else if (rawStatus.includes('hiatus')) status = NovelStatus.OnHiatus;

    const chapters: Plugin.ChapterItem[] = [];
    const items = $('.eplister li a').toArray().reverse();
    items.forEach((el, idx) => {
      const a = $(el);
      const chPath = this.toPath(a.attr('href'));
      if (!chPath) return;
      const numText = a.find('.epl-num').text().trim();
      const titleText = a.find('.epl-title').text().trim();
      const chName = [numText, titleText].filter(Boolean).join(' - ') || a.text().trim();
      const releaseTime = a.find('.epl-date').text().trim() || undefined;
      const numMatch = numText.match(/Ch\.?\s*([\d.]+)/i);
      const chapterNumber = numMatch ? parseFloat(numMatch[1]) : idx + 1;
      chapters.push({
        name: chName,
        path: chPath,
        releaseTime,
        chapterNumber,
      });
    });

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
    const content = $('.epcontent').first();
    content.find('script, style, ins, .ads, .code-block').remove();
    return content.html()?.trim() || '';
  }

  async searchNovels(
    searchTerm: string,
    pageNo: number,
  ): Promise<Plugin.NovelItem[]> {
    const q = encodeURIComponent(searchTerm.trim());
    const url =
      pageNo <= 1
        ? `${this.site}?s=${q}`
        : `${this.site}page/${pageNo}/?s=${q}`;
    const html = await fetchText(url);
    return this.parseCards(html);
  }
}

export default new LightNovelWorldPlugin();

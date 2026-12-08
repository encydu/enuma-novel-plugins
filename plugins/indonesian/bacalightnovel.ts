import { load } from 'cheerio';
import { Parser } from 'htmlparser2';
import { fetchApi } from '@libs/fetch';
import { sanitizeContent } from '@libs/sanitize';
import { Plugin } from '@/types/plugin';
import { NovelStatus } from '@libs/novelStatus';
import { Filters, FilterTypes } from '@libs/filterInputs';
import {
  PluginError,
  assertNoChallenge,
  checkResponse,
  createPluginError,
  type PluginErrorCode,
} from '@libs/pluginError';

class BacaLightNovelPlugin implements Plugin.PluginBase {
  id = 'bacalightnovel';
  name = 'Baca Light Novel';
  icon = 'src/id/bacalightnovel/icon.png?v=4';
  site = 'https://bacalightnovel.co/';
  version = '1.1.17';
  imageRequestInit: Plugin.ImageRequestInit = {
    headers: {
      Referer: this.site,
    },
  };

  private async resolveCoverAsDataUri(url: string): Promise<string> {
    if (!url || !url.startsWith('http') || url.startsWith('data:')) return url;
    let timeout: ReturnType<typeof setTimeout> | null = null;
    try {
      const controller =
        typeof AbortController !== 'undefined' ? new AbortController() : null;
      timeout = controller ? setTimeout(() => controller.abort(), 4000) : null;
      const res = await fetchApi(url, {
        headers: { Referer: this.site },
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (!res.ok) return url;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) return url;
      const blob = await res.blob();
      return await new Promise<string>(resolve => {
        const FileReaderClass =
          typeof FileReader !== 'undefined'
            ? FileReader
            : (globalThis as unknown as { FileReader?: typeof FileReader })
                .FileReader;
        if (!FileReaderClass) return resolve(url);
        const fr = new FileReaderClass();
        fr.onloadend = () => {
          resolve(typeof fr.result === 'string' ? fr.result : url);
        };
        fr.onerror = () => resolve(url);
        fr.readAsDataURL(blob);
      });
    } catch {
      return url;
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  private async resolveNovelsCovers(
    novels: Plugin.NovelItem[],
  ): Promise<Plugin.NovelItem[]> {
    await Promise.all(
      novels.map(async novel => {
        if (novel.cover && novel.cover.startsWith('http')) {
          novel.cover = await this.resolveCoverAsDataUri(novel.cover);
        }
      }),
    );
    return novels;
  }

  private toAbsoluteUrl(path: string): string {
    if (/^https?:\/\//i.test(path)) return path;
    return this.site + path.replace(/^\/+/, '');
  }

  private async safeFetch(
    url: string,
    options?: { search?: boolean; notFoundCode?: PluginErrorCode },
  ): Promise<string> {
    const res = await fetchApi(url);
    const html = await res.text();
    assertNoChallenge(html, url, res.url);
    checkResponse(res, options);
    return html;
  }

  private extractCover(
    image: ReturnType<ReturnType<typeof load>>,
  ): string | undefined {
    const candidates = [
      image.attr('data-lazy-src'),
      image.attr('data-src'),
      image.attr('data-cfsrc'),
      image.attr('data-srcset')?.split(' ')[0],
      image.attr('data-lazy-srcset')?.split(' ')[0],
      image.attr('srcset')?.split(' ')[0],
      image.attr('src'),
    ];
    for (const raw of candidates) {
      const candidate = raw?.trim();
      if (!candidate || candidate.startsWith('data:')) continue;
      if (candidate.startsWith('//')) return `https:${candidate}`;
      if (/^https?:\/\//i.test(candidate)) return candidate;
      try {
        return new URL(candidate, this.site).href;
      } catch {
        continue;
      }
    }
    return undefined;
  }

  private parseNovels(html: string): Plugin.NovelItem[] {
    const $ = load(html);
    const novels: Plugin.NovelItem[] = [];
    const seen = new Set<string>();

    $('article').each((_, el) => {
      const $el = $(el);
      const anchor = $el.find('a[title]').first().length
        ? $el.find('a[title]').first()
        : $el.find('a[href]').first();
      const novelUrl = anchor.attr('href')?.trim() || '';
      const novelName =
        anchor.attr('title')?.trim() ||
        $el.find('.tt, .ntitle, h2, h3').first().text().trim();

      if (!novelName || !novelUrl) return;

      let novelPath: string;
      if (novelUrl.includes(this.site)) {
        novelPath = novelUrl.replace(this.site, '');
      } else {
        const novelParts = novelUrl.split('/');
        novelParts.shift();
        novelParts.shift();
        novelParts.shift();
        novelPath = novelParts.join('/');
      }

      if (!novelPath || seen.has(novelPath)) return;
      seen.add(novelPath);

      novels.push({
        name: novelName,
        cover: this.extractCover($el.find('img').first()),
        path: novelPath,
      });
    });

    return novels;
  }

  async popularNovels(
    pageNo: number,
    {
      filters,
      showLatestNovels,
    }: Plugin.PopularNovelsOptions<typeof this.filters>,
  ): Promise<Plugin.NovelItem[]> {
    let url = `${this.site}series/?page=${pageNo}`;
    const activeFilters = filters ?? this.filters;
    if (showLatestNovels) url += '&order=latest';

    for (const [key, filter] of Object.entries(activeFilters)) {
      if (Array.isArray(filter.value)) {
        for (const value of filter.value) {
          if (value) url += `&${key}=${encodeURIComponent(value)}`;
        }
      } else if (filter.value) {
        url += `&${key}=${encodeURIComponent(String(filter.value))}`;
      }
    }

    const html = await this.safeFetch(url);
    return await this.resolveNovelsCovers(this.parseNovels(html));
  }

  async parseNovel(novelPath: string): Promise<Plugin.SourceNovel> {
    const html = await this.safeFetch(this.toAbsoluteUrl(novelPath), {
      notFoundCode: PluginError.NovelNotFound,
    });

    const novel: Plugin.SourceNovel = {
      path: novelPath,
      name: '',
      genres: '',
      summary: '',
      author: '',
      artist: '',
      status: '',
      chapters: [],
    };

    let isParsingGenres = false;
    let isReadingGenre = false;
    let isReadingSummary = 0;
    let isParsingInfo = false;
    let isReadingInfo = false;
    let isReadingAuthor = false;
    let isReadingArtist = false;
    let isReadingStatus = false;
    let isParsingChapterList = false;
    let isReadingChapter = false;
    let isReadingChapterInfo = 0;
    let isPaidChapter = false;
    let hasLockItemOnChapterNum = false;
    const chapters: Plugin.ChapterItem[] = [];
    let tempChapter = {} as Plugin.ChapterItem;

    const parser = new Parser({
      onopentag: (name, attribs) => {
        if (!novel.cover && attribs['class']?.includes('ts-post-image')) {
          novel.name = attribs['title'] || '';
          const candidate =
            attribs['data-lazy-src'] || attribs['data-src'] || attribs['src'];
          if (candidate && !candidate.startsWith('data:')) {
            novel.cover = candidate.startsWith('//')
              ? `https:${candidate}`
              : candidate;
          }
        } else if (
          attribs['class'] === 'genxed' ||
          attribs['class'] === 'sertogenre'
        ) {
          isParsingGenres = true;
        } else if (isParsingGenres && name === 'a') {
          isReadingGenre = true;
        } else if (
          name === 'div' &&
          (attribs['class'] === 'entry-content' ||
            attribs['itemprop'] === 'description')
        ) {
          isReadingSummary++;
        } else if (attribs['class'] === 'spe' || attribs['class'] === 'serl') {
          isParsingInfo = true;
        } else if (isParsingInfo && name === 'span') {
          isReadingInfo = true;
        } else if (name === 'div' && attribs['class'] === 'sertostat') {
          isParsingInfo = true;
          isReadingInfo = true;
          isReadingStatus = true;
        } else if (attribs['class'] && attribs['class'].includes('eplister')) {
          isParsingChapterList = true;
        } else if (isParsingChapterList && name === 'li') {
          isReadingChapter = true;
        } else if (isReadingChapter) {
          if (name === 'a' && tempChapter.path === undefined) {
            tempChapter.path = (attribs['href'] || '')
              .replace(this.site, '')
              .trim();
          } else if (attribs['class'] === 'epl-num') {
            isReadingChapterInfo = 1;
          } else if (attribs['class'] === 'epl-title') {
            isReadingChapterInfo = 2;
          } else if (attribs['class'] === 'epl-date') {
            isReadingChapterInfo = 3;
          } else if (attribs['class'] === 'epl-price') {
            isReadingChapterInfo = 4;
          }
        } else if (isReadingSummary && (name === 'div' || name === 'script')) {
          isReadingSummary++;
        }
      },
      ontext: data => {
        if (isParsingGenres) {
          if (isReadingGenre) {
            novel.genres += data + ', ';
          }
        } else if (isReadingSummary === 1 && data.trim()) {
          novel.summary += data;
        } else if (isParsingInfo) {
          if (isReadingInfo) {
            const detailName = data.toLowerCase().replace(':', '').trim();

            if (isReadingAuthor) {
              novel.author += data || 'Unknown';
            } else if (isReadingArtist) {
              novel.artist += data || 'Unknown';
            } else if (isReadingStatus) {
              switch (detailName) {
                case 'completed':
                case 'tamat':
                  novel.status = NovelStatus.Completed;
                  break;
                case 'ongoing':
                  novel.status = NovelStatus.Ongoing;
                  break;
                case 'hiatus':
                  novel.status = NovelStatus.OnHiatus;
                  break;
                default:
                  novel.status = NovelStatus.Unknown;
                  break;
              }
            }

            switch (detailName) {
              case 'author':
              case 'penulis':
                isReadingAuthor = true;
                break;
              case 'status':
                isReadingStatus = true;
                break;
              case 'artist':
                isReadingArtist = true;
                break;
            }
          }
        } else if (isParsingChapterList && isReadingChapter) {
          if (isReadingChapterInfo === 1) {
            if (data.includes('🔒')) {
              isPaidChapter = true;
              hasLockItemOnChapterNum = true;
            } else if (hasLockItemOnChapterNum) {
              isPaidChapter = false;
            }
            extractChapterNumber(data, tempChapter);
          } else if (isReadingChapterInfo === 2) {
            const escapedName = novel.name.replace(
              /[.*+?^${}()|[\]\\]/g,
              '\\$&',
            );
            tempChapter.name =
              data.match(RegExp(`^${escapedName}\\s*(.+)`))?.[1]?.trim() ||
              data.trim();
            if (!tempChapter.chapterNumber) {
              extractChapterNumber(data, tempChapter);
            }
          } else if (isReadingChapterInfo === 3) {
            tempChapter.releaseTime = data;
          } else if (isReadingChapterInfo === 4) {
            const detailName = data.toLowerCase().trim();
            isPaidChapter = detailName !== 'free' && detailName !== '';
          }
        }
      },
      onclosetag: name => {
        if (isParsingGenres) {
          if (isReadingGenre) {
            isReadingGenre = false;
          } else {
            isParsingGenres = false;
            novel.genres = novel.genres?.slice(0, -2);
          }
        } else if (isReadingSummary) {
          if (name === 'p') {
            novel.summary += '\n\n';
          } else if (name === 'br') {
            novel.summary += '\n';
          } else if (name === 'div' || name === 'script') {
            isReadingSummary--;
          }
        } else if (isParsingInfo) {
          if (isReadingInfo) {
            if (name === 'span') {
              isReadingInfo = false;
              if (isReadingAuthor && novel.author) {
                isReadingAuthor = false;
              } else if (isReadingArtist && novel.artist) {
                isReadingArtist = false;
              } else if (isReadingStatus && novel.status !== '') {
                isReadingStatus = false;
              }
            }
          } else if (name === 'div') {
            isParsingInfo = false;
            novel.author = novel.author?.trim();
            novel.artist = novel.artist?.trim();
          }
        } else if (isParsingChapterList) {
          if (isReadingChapter) {
            if (isReadingChapterInfo >= 1 && isReadingChapterInfo <= 4) {
              isReadingChapterInfo = 0;
            } else if (name === 'li') {
              isReadingChapter = false;
              if (!tempChapter.chapterNumber) tempChapter.chapterNumber = 0;
              if (isPaidChapter) tempChapter.name = '🔒 ' + tempChapter.name;
              chapters.push(tempChapter);
              tempChapter = {} as Plugin.ChapterItem;
            }
          } else if (name === 'ul') {
            isParsingChapterList = false;
          }
        }
      },
    });

    parser.write(html);
    parser.end();

    if (chapters.length) {
      chapters.reverse();
      novel.chapters = chapters;
    }

    if (novel.cover && novel.cover.startsWith('http')) {
      novel.cover = await this.resolveCoverAsDataUri(novel.cover);
    }
    novel.summary = novel.summary?.trim();
    return novel;
  }

  async parseChapter(chapterPath: string): Promise<string> {
    const pageUrl = this.toAbsoluteUrl(chapterPath);
    const data = await this.safeFetch(pageUrl, {
      notFoundCode: PluginError.ChapterNotFound,
    });

    const $ = load(data);
    const content = $('.epcontent').first();
    if (!content.length) {
      throw createPluginError(PluginError.EmptyContent, { url: pageUrl });
    }

    content.find('img').each((_, el) => {
      const img = $(el);
      const src = img.attr('src');
      if (src && !src.startsWith('data:')) return;
      const lazy = img.attr('data-lazy-src') || img.attr('data-src');
      if (lazy) img.attr('src', lazy);
    });

    sanitizeContent($, content, { baseUrl: pageUrl });

    const blocks: string[] = [];
    content.find('p, img').each((_, el) => {
      const node = $(el);
      if (node.is('img')) {
        if (!node.parents('p').length) blocks.push($.html(node));
      } else if (node.text().trim() || node.find('img').length) {
        blocks.push($.html(node));
      }
    });

    const chapterText = blocks.join('\n');
    if (!chapterText.trim()) {
      throw createPluginError(PluginError.EmptyContent, { url: pageUrl });
    }
    return chapterText;
  }

  async searchNovels(
    searchTerm: string,
    page: number,
  ): Promise<Plugin.NovelItem[]> {
    const url = `${this.site}page/${page}/?s=${encodeURIComponent(searchTerm)}`;
    const html = await this.safeFetch(url, { search: true });
    return await this.resolveNovelsCovers(this.parseNovels(html));
  }

  filters = {
    'genre[]': {
      type: FilterTypes.CheckboxGroup,
      label: 'Genre',
      value: [],
      options: [
        { label: 'Action', value: 'action' },
        { label: 'Adult', value: 'adult' },
        { label: 'Adventure', value: 'adventure' },
        { label: 'Antihero', value: 'antihero' },
        { label: 'Comedy', value: 'comedy' },
        { label: 'Drama', value: 'drama' },
        { label: 'Ecchi', value: 'ecchi' },
        { label: 'Fantasy', value: 'fantasy' },
        { label: 'Gender Bender', value: 'gender-bender' },
        { label: 'Harem', value: 'harem' },
        { label: 'Historical', value: 'historical' },
        { label: 'Horror', value: 'horror' },
        { label: 'Isekai', value: 'isekai' },
        { label: 'Josei', value: 'josei' },
        { label: 'Martial Arts', value: 'martial-arts' },
        { label: 'Mature', value: 'mature' },
        { label: 'Mecha', value: 'mecha' },
        { label: 'Mystery', value: 'mystery' },
        { label: 'Psychological', value: 'psychological' },
        { label: 'Romance', value: 'romance' },
        { label: 'School Life', value: 'school-life' },
        { label: 'Sci-fi', value: 'sci-fi' },
        { label: 'Seinen', value: 'seinen' },
        { label: 'Shoujo', value: 'shoujo' },
        { label: 'Shoujo Ai', value: 'shoujo-ai' },
        { label: 'Shounen', value: 'shounen' },
        { label: 'Shounen Ai', value: 'shounen-ai' },
        { label: 'Slice of Life', value: 'slice-of-life' },
        { label: 'Sports', value: 'sports' },
        { label: 'Superhero', value: 'superhero' },
        { label: 'Supernatural', value: 'supernatural' },
        { label: 'Tragedy', value: 'tragedy' },
        { label: 'Wuxia', value: 'wuxia' },
        { label: 'Xianxia', value: 'xianxia' },
        { label: 'Xuanhuan', value: 'xuanhuan' },
        { label: 'Yaoi', value: 'yaoi' },
        { label: 'Yuri', value: 'yuri' },
      ],
    },
    'type[]': {
      type: FilterTypes.CheckboxGroup,
      label: 'Tipe',
      value: [],
      options: [
        { label: 'Manga', value: 'manga' },
        { label: 'Novel', value: 'novel' },
      ],
    },
    status: {
      type: FilterTypes.Picker,
      label: 'Status',
      value: '',
      options: [
        { label: 'All', value: '' },
        { label: 'Ongoing', value: 'ongoing' },
        { label: 'Hiatus', value: 'hiatus' },
        { label: 'Completed', value: 'completed' },
      ],
    },
    order: {
      type: FilterTypes.Picker,
      label: 'Urutkan',
      value: '',
      options: [
        { label: 'Default', value: '' },
        { label: 'A-Z', value: 'title' },
        { label: 'Z-A', value: 'titlereverse' },
        { label: 'Baru diperbarui', value: 'update' },
        { label: 'Baru ditambahkan', value: 'latest' },
        { label: 'Terpopuler', value: 'popular' },
        { label: 'Rating', value: 'rating' },
      ],
    },
  } satisfies Filters;
}

function extractChapterNumber(data: string, tempChapter: Plugin.ChapterItem) {
  const tempChapterNumber = data.match(/(\d+)$/);
  if (tempChapterNumber && tempChapterNumber[0]) {
    tempChapter.chapterNumber = parseInt(tempChapterNumber[0], 10);
  }
}

export default new BacaLightNovelPlugin();

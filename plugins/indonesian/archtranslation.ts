import { fetchApi } from '@libs/fetch';
import { sanitizeHtml } from '@libs/sanitize';
import { Plugin } from '@/types/plugin';
import { NovelStatus } from '@libs/novelStatus';
import { Filters, FilterTypes } from '@libs/filterInputs';
import {
  PluginError,
  checkResponse,
  createPluginError,
} from '@libs/pluginError';

const SITE = 'https://archtranslation.com';
const API = `${SITE}/wp-json/archnovel/v1`;

type ApiNovel = {
  id: string;
  slug: string;
  title: string;
  author?: string;
  artist?: string;
  synopsis?: string;
  coverImage?: string;
  status?: string;
  storyStatus?: string;
  releaseYear?: string;
  country?: string;
  format?: string;
  rating?: number;
  genres?: string[];
  isAdult?: boolean;
  volumes?: ApiVolume[];
};

type ApiVolume = {
  volumeName?: string;
  chapters?: ApiChapter[];
};

type ApiChapter = {
  id: string;
  slug: string;
  title?: string;
  subTitle?: string;
  chapterNumber?: string;
  sort?: number;
  releaseDate?: string;
  isFree?: boolean;
};

type ApiChapterDetail = ApiChapter & {
  novelSlug?: string;
  novelTitle?: string;
  volumeName?: string;
  content?: string;
};

const PAGE_SIZE = 24;

class ArchivesNovelPlugin implements Plugin.PluginBase {
  id = 'archtranslation';
  name = 'Archives Novel';
  icon = 'src/id/archtranslation/icon.png?v=4';
  site = `${SITE}/`;
  version = '1.0.1';

  private catalogCache?: Promise<ApiNovel[]>;

  private async fetchJson<T>(url: string): Promise<T> {
    const res = await fetchApi(url);
    const text = await res.text();
    checkResponse(res, { notFoundCode: PluginError.NotFound });
    try {
      return JSON.parse(text) as T;
    } catch {
      throw createPluginError(PluginError.InvalidResponse, { url });
    }
  }

  private getCatalog(): Promise<ApiNovel[]> {
    if (!this.catalogCache) {
      this.catalogCache = this.fetchJson<ApiNovel[]>(
        `${API}/novels?per_page=1000`,
      ).catch(error => {
        this.catalogCache = undefined;
        throw error;
      });
    }
    return this.catalogCache;
  }

  private coverUrl(novel: ApiNovel): string | undefined {
    if (!novel.coverImage) return undefined;
    return novel.coverImage.startsWith('/')
      ? SITE + novel.coverImage
      : novel.coverImage;
  }

  private toItem(novel: ApiNovel): Plugin.NovelItem {
    return {
      name: novel.title,
      cover: this.coverUrl(novel),
      path: `novel/${novel.slug}`,
    };
  }

  private statusOf(novel: ApiNovel): string {
    const status = (novel.storyStatus || novel.status || '').toLowerCase();
    if (status.includes('ongoing')) return NovelStatus.Ongoing;
    if (status.includes('completed') || status.includes('tamat'))
      return NovelStatus.Completed;
    if (status.includes('hiatus')) return NovelStatus.OnHiatus;
    if (status.includes('cancel') || status.includes('dropped'))
      return NovelStatus.Cancelled;
    return NovelStatus.Unknown;
  }

  async popularNovels(
    pageNo: number,
    {
      filters,
      showLatestNovels,
    }: Plugin.PopularNovelsOptions<typeof this.filters>,
  ): Promise<Plugin.NovelItem[]> {
    const page = Math.max(1, pageNo || 1);
    const novels = await this.getCatalog();

    const genre = (filters?.genre?.value || '').toLowerCase();
    const status = filters?.status?.value || '';
    const country = filters?.country?.value || '';
    const sort = showLatestNovels ? '' : filters?.sort?.value || '';

    let list = novels.filter(novel => {
      if (
        genre &&
        !(novel.genres || []).some(g => g.toLowerCase().includes(genre))
      )
        return false;
      if (status && this.statusOf(novel) !== status) return false;
      if (country && novel.country !== country) return false;
      return true;
    });

    if (sort === 'az') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    } else if (sort === 'rating') {
      list = [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }

    const start = (page - 1) * PAGE_SIZE;
    return list
      .slice(start, start + PAGE_SIZE)
      .map(novel => this.toItem(novel));
  }

  async parseNovel(novelPath: string): Promise<Plugin.SourceNovel> {
    const slug = novelPath.replace(/^novel\//, '').replace(/\/+$/, '');
    const novel = await this.fetchJson<ApiNovel>(`${API}/novels/${slug}`);

    const chapters: Plugin.ChapterItem[] = [];
    for (const volume of novel.volumes || []) {
      for (const chapter of volume.chapters || []) {
        chapters.push({
          name:
            (volume.volumeName ? `${volume.volumeName} — ` : '') +
            (chapter.chapterNumber || chapter.title || ''),
          path: `novel/${novel.slug}/chapter/${chapter.slug}`,
          chapterNumber: chapter.sort,
          releaseTime: chapter.releaseDate || undefined,
        });
      }
    }

    return {
      path: `novel/${novel.slug}`,
      name: novel.title,
      cover: this.coverUrl(novel),
      author: novel.author || undefined,
      artist: novel.artist || undefined,
      summary: novel.synopsis || undefined,
      genres: (novel.genres || []).join(', ') || undefined,
      status: this.statusOf(novel),
      rating:
        typeof novel.rating === 'number' && novel.rating > 0
          ? novel.rating
          : undefined,
      info: [
        { label: 'Asal', value: novel.country || '' },
        { label: 'Format', value: novel.format || '' },
        { label: 'Rilis', value: novel.releaseYear || '' },
      ].filter(item => Boolean(item.value)),
      chapters,
    };
  }

  async parseChapter(chapterPath: string): Promise<string> {
    const match = chapterPath.match(/^novel\/([^/]+)\/chapter\/([^/]+)\/?$/);
    if (!match) {
      throw createPluginError(PluginError.InvalidResponse, {
        url: chapterPath,
      });
    }
    const [, novelSlug, chapterSlug] = match;
    const chapter = await this.fetchJson<ApiChapterDetail>(
      `${API}/novels/${novelSlug}/chapters/${chapterSlug}`,
    );

    if (!chapter.content) {
      throw createPluginError(PluginError.EmptyContent, {
        url: `${API}/novels/${novelSlug}/chapters/${chapterSlug}`,
      });
    }
    const chapterText = sanitizeHtml(chapter.content, { baseUrl: SITE });
    if (!chapterText) {
      throw createPluginError(PluginError.EmptyContent, {
        url: `${API}/novels/${novelSlug}/chapters/${chapterSlug}`,
      });
    }
    return chapterText;
  }

  async searchNovels(
    searchTerm: string,
    pageNo: number,
  ): Promise<Plugin.NovelItem[]> {
    const page = Math.max(1, pageNo || 1);
    const novels = await this.getCatalog();
    const term = searchTerm.toLowerCase();

    const list = novels.filter(
      novel =>
        novel.title.toLowerCase().includes(term) ||
        (novel.synopsis || '').toLowerCase().includes(term) ||
        (novel.author || '').toLowerCase().includes(term),
    );

    const start = (page - 1) * PAGE_SIZE;
    return list
      .slice(start, start + PAGE_SIZE)
      .map(novel => this.toItem(novel));
  }

  resolveUrl = (path: string): string => {
    if (path.startsWith('http')) return path;
    return `${SITE}/${path.replace(/^\/+/, '')}`;
  };

  filters = {
    sort: {
      label: 'Urutkan',
      value: '',
      type: FilterTypes.Picker,
      options: [
        { label: 'Terbaru', value: '' },
        { label: 'A-Z', value: 'az' },
        { label: 'Rating Tertinggi', value: 'rating' },
      ],
    },
    genre: {
      label: 'Genre',
      value: '',
      type: FilterTypes.TextInput,
    },
    status: {
      label: 'Status',
      value: '',
      type: FilterTypes.Picker,
      options: [
        { label: 'Semua', value: '' },
        { label: 'Ongoing', value: NovelStatus.Ongoing },
        { label: 'Completed', value: NovelStatus.Completed },
        { label: 'On Hiatus', value: NovelStatus.OnHiatus },
        { label: 'Cancelled', value: NovelStatus.Cancelled },
      ],
    },
    country: {
      label: 'Asal',
      value: '',
      type: FilterTypes.Picker,
      options: [
        { label: 'Semua', value: '' },
        { label: 'Jepang', value: 'JP' },
        { label: 'Korea', value: 'KR' },
        { label: 'China', value: 'CN' },
        { label: 'Indonesia', value: 'ID' },
      ],
    },
  } satisfies Filters;
}

export default new ArchivesNovelPlugin();

import path from 'path';
import fs from 'fs';
import { pathToFileURL } from 'url';
import esbuild from 'esbuild';

const args = process.argv.slice(2);
const targetFile = args.find(arg => !arg.startsWith('--'));
const searchTermArg = args.find(arg => arg.startsWith('--search='));
const novelPathArg = args.find(arg => arg.startsWith('--novel='));
const chapterPathArg = args.find(arg => arg.startsWith('--chapter='));
const offlineCheck = args.includes('--offline');

if (!targetFile) {
  console.error(
    'Pemakaian: npm run test:plugin -- <path-ke-plugin.ts> [--offline] [--search=kata] [--novel=path] [--chapter=path]',
  );
  process.exit(1);
}

const absPluginPath = path.resolve(process.cwd(), targetFile);
if (!fs.existsSync(absPluginPath)) {
  console.error(`File tidak ditemukan: ${absPluginPath}`);
  process.exit(1);
}

const repoRoot = process.cwd();
const tmpBundlePath = path.join(
  repoRoot,
  '.js',
  `.test-bundle-${process.pid}.mjs`,
);
fs.mkdirSync(path.dirname(tmpBundlePath), { recursive: true });

await esbuild.build({
  entryPoints: [absPluginPath],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: tmpBundlePath,
  packages: 'external',
  alias: {
    '@libs': path.join(repoRoot, 'src', 'libs'),
    '@': path.join(repoRoot, 'src'),
  },
});

try {
  const mod = await import(
    `${pathToFileURL(tmpBundlePath).href}?t=${Date.now()}`
  );
  const plugin = mod.default;

  if (!plugin || typeof plugin !== 'object') {
    throw new Error('Plugin harus memiliki `export default new NamaPlugin()`');
  }

  console.log('=== Metadata Plugin ===');
  console.log({
    id: plugin.id,
    name: plugin.name,
    version: plugin.version,
    site: plugin.site,
    icon: plugin.icon,
    hasFilters: Boolean(plugin.filters),
  });

  for (const field of ['id', 'name', 'version', 'site', 'icon']) {
    if (!plugin[field]) {
      throw new Error(`Field wajib '${field}' masih kosong.`);
    }
  }

  for (const method of [
    'popularNovels',
    'parseNovel',
    'parseChapter',
    'searchNovels',
  ]) {
    if (typeof plugin[method] !== 'function') {
      throw new Error(`Method wajib '${method}' tidak ditemukan.`);
    }
  }

  if (offlineCheck) {
    console.log('\n✅ Offline contract check lulus.');
    process.exit(0);
  }

  console.log('\n=== Testing popularNovels(1) ===');
  const popular = await plugin.popularNovels(1, {
    showLatestNovels: false,
    filters: plugin.filters
      ? Object.fromEntries(
          Object.entries(plugin.filters).map(([k, v]) => [
            k,
            { type: v.type, value: v.value },
          ]),
        )
      : undefined,
  });
  console.log(`Jumlah novel: ${popular.length}`);
  if (popular.length > 0) {
    console.log('Contoh item pertama:', popular[0]);
  }

  const novelToTest = novelPathArg
    ? novelPathArg.slice('--novel='.length)
    : popular[0]?.path;

  if (novelToTest) {
    console.log(`\n=== Testing parseNovel("${novelToTest}") ===`);
    const novel = await plugin.parseNovel(novelToTest);
    console.log({
      name: novel.name,
      author: novel.author,
      status: novel.status,
      genres: novel.genres,
      chaptersCount: novel.chapters?.length ?? 0,
      firstChapter: novel.chapters?.[0],
    });

    const chapterToTest = chapterPathArg
      ? chapterPathArg.slice('--chapter='.length)
      : novel.chapters?.[0]?.path;

    if (chapterToTest) {
      console.log(`\n=== Testing parseChapter("${chapterToTest}") ===`);
      const chapterHtml = await plugin.parseChapter(chapterToTest);
      console.log(`Panjang HTML chapter: ${chapterHtml.length} karakter`);
      console.log(
        'Cuplikan:',
        chapterHtml.replace(/\s+/g, ' ').slice(0, 180) + '...',
      );
    }
  }

  if (searchTermArg) {
    const term = searchTermArg.slice('--search='.length);
    console.log(`\n=== Testing searchNovels("${term}", 1) ===`);
    const found = await plugin.searchNovels(term, 1);
    console.log(`Hasil pencarian: ${found.length}`, found.slice(0, 3));
  }

  console.log('\n✅ Live test selesai.');
} finally {
  fs.rmSync(tmpBundlePath, { force: true });
}

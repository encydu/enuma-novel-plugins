import path from 'path';
import fs from 'fs';
import { execSync } from 'child_process';
import languages from './languages.js';
import { minify } from './terser.js';

function getGitValue(command) {
  try {
    return execSync(command, { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .replace(/[\s\n]/g, '');
  } catch {
    return '';
  }
}

function resolveUserContentBase() {
  if (process.env.USER_CONTENT_BASE) {
    return process.env.USER_CONTENT_BASE.replace(/\/+$/, '');
  }
  const remote = getGitValue('git remote get-url origin');
  const currentBranch = getGitValue('git branch --show-current') || 'main';
  const branch = process.env.BRANCH || currentBranch;
  const matched = remote.match(/([^:/]+?)\/([^/.]+)(\.git)?$/);
  if (!matched) {
    console.warn(
      '⚠️  Git remote "origin" belum disetel; URL manifest menggunakan fallback http://localhost:3000 untuk pengujian lokal.',
    );
    return 'http://localhost:3000';
  }
  const username = matched[1];
  const repo = matched[2];
  return `https://raw.githubusercontent.com/${username}/${repo}/${branch}`;
}

const USER_CONTENT_LINK = resolveUserContentBase();
const STATIC_LINK = `${USER_CONTENT_LINK}/public/static`;
// Legacy .js/src/plugins path required by LNReader v3.0.x clients
const PLUGIN_LINK = `${USER_CONTENT_LINK}/.js/src/plugins`;

const DIST_DIR = '.dist';
const COMPILED_PLUGIN_DIR = './.js/plugins';
const LEGACY_PLUGIN_DIR = './.js/src/plugins';

if (!fs.existsSync(DIST_DIR)) {
  fs.mkdirSync(DIST_DIR, { recursive: true });
}

const jsonPath = path.join(DIST_DIR, 'plugins.json');
const jsonMinPath = path.join(DIST_DIR, 'plugins.min.json');

const createRecursiveProxy = () => {
  const target = {};
  const handler = {
    get(obj, prop) {
      if (prop === 'get') {
        return a => a;
      }
      if (!obj[prop]) {
        obj[prop] = createRecursiveProxy();
      }
      return obj[prop];
    },
  };
  return new Proxy(target, handler);
};

const proxy = createRecursiveProxy();
const _require = () => proxy;

const json = [];
const pluginSet = new Set();
const pluginsPerLanguage = {};
const pluginsWithFiltersPerLanguage = {};

for (const language of Object.keys(languages)) {
  const langKey = language.toLowerCase();
  const langPath = path.join(COMPILED_PLUGIN_DIR, langKey);
  if (!fs.existsSync(langPath)) continue;

  const plugins = fs
    .readdirSync(langPath)
    .filter(f => !f.startsWith('.') && f.endsWith('.js'));
  if (plugins.length === 0) continue;

  console.log(
    ` ${language} `
      .padStart(Math.floor((language.length + 32) / 2), '=')
      .padEnd(30, '='),
  );

  pluginsPerLanguage[language] = 0;
  pluginsWithFiltersPerLanguage[language] = 0;

  for (const plugin of plugins) {
    const compiledPath = path.join(langPath, plugin);
    minify(compiledPath);
    const rawCode = fs.readFileSync(compiledPath, 'utf-8');
    const instance = Function(
      'require',
      'module',
      `const exports = module.exports = {};
      ${rawCode};
      return exports.default;`,
    )(_require, {});

    if (!instance || !instance.id) {
      throw new Error(`Invalid plugin export in ${compiledPath}`);
    }

    const { id, name, site, version, icon, customJS, customCSS, filters } =
      instance;
    const normalisedName = String(name).replace(/\[.*\]/, '');

    if (pluginSet.has(id)) {
      throw new Error(`Duplicate plugin id detected: ${id}`);
    }
    pluginSet.add(id);

    const info = {
      id,
      name: normalisedName,
      site,
      lang: languages[language],
      version,
      url: `${PLUGIN_LINK}/${langKey}/${plugin}`,
      iconUrl: `${STATIC_LINK}/${icon || 'siteNotAvailable.png'}`,
      customJS: customJS ? `${STATIC_LINK}/${customJS}` : undefined,
      customCSS: customCSS ? `${STATIC_LINK}/${customCSS}` : undefined,
    };

    json.push(info);
    pluginsPerLanguage[language] += 1;
    if (filters !== undefined) {
      pluginsWithFiltersPerLanguage[language] += 1;
    }

    console.log(
      '   ',
      String(name).padEnd(25),
      `(${id})`,
      filters === undefined ? '✅' : '✅🔍',
    );
  }
}

json.sort((a, b) => {
  if (a.lang === b.lang) return a.id.localeCompare(b.id);
  return a.lang.localeCompare(b.lang);
});

fs.writeFileSync(jsonMinPath, JSON.stringify(json));
fs.writeFileSync(jsonPath, JSON.stringify(json, null, '\t'));

// Copy .js/plugins -> .js/src/plugins for LNReader client compatibility
if (fs.existsSync(COMPILED_PLUGIN_DIR)) {
  fs.rmSync(LEGACY_PLUGIN_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(LEGACY_PLUGIN_DIR), { recursive: true });
  fs.cpSync(COMPILED_PLUGIN_DIR, LEGACY_PLUGIN_DIR, { recursive: true });
}

const totalPlugins = Object.values(pluginsPerLanguage).reduce(
  (a, b) => a + b,
  0,
);
fs.writeFileSync(
  'total.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="20" role="img" aria-label="Plugins: ${totalPlugins}">
  <title>Plugins: ${totalPlugins}</title>
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <clipPath id="r"><rect width="80" height="20" rx="3" fill="#fff"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="49" height="20" fill="#555"/>
    <rect x="49" width="31" height="20" fill="#007ec6"/>
    <rect width="80" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="110">
    <text x="255" y="140" transform="scale(.1)" fill="#fff" textLength="390">plugins</text>
    <text x="635" y="140" transform="scale(.1)" fill="#fff" textLength="210">${totalPlugins}</text>
  </g>
</svg>\n`,
);

console.log(
  `\nGenerated ${jsonPath} & ${jsonMinPath} (${totalPlugins} plugin)`,
);

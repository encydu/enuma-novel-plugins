import { minify_sync } from 'terser';
import ts from 'typescript';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const config = {
  compress: {
    arrows: false,
  },
  mangle: {},
  ecma: 5,
  enclose: false,
  module: true,
  toplevel: true,
};

const PLUGIN_ERROR_REQUIRE_RE = /require\(\s*["']@libs\/pluginError["']\s*\)/g;
const PLUGIN_ERROR_INJECTED_RE =
  /require\(\s*["']@libs\/pluginError["']\s*\)\s*\|\|/;

let cachedPluginErrorFallbackHelper;

function getPluginErrorFallbackHelper() {
  if (cachedPluginErrorFallbackHelper) {
    return cachedPluginErrorFallbackHelper;
  }
  const constantsSource = fs.readFileSync(
    path.join(REPO_ROOT, 'src/types/constants.ts'),
    'utf8',
  );
  const pluginErrorSource = fs
    .readFileSync(path.join(REPO_ROOT, 'src/libs/pluginError.ts'), 'utf8')
    .replace(
      /^\s*import\s+\{\s*PluginError\s*\}\s+from\s+['"]\.\.\/types\/constants['"];?\r?\n?/m,
      '',
    );
  const combinedSource = `${constantsSource}\n${pluginErrorSource}`;

  const transpiled = ts.transpileModule(combinedSource, {
    compilerOptions: {
      target: ts.ScriptTarget.ES5,
      module: ts.ModuleKind.CommonJS,
      removeComments: true,
      alwaysStrict: false,
    },
  }).outputText;

  cachedPluginErrorFallbackHelper = `var __pluginErrorFallback = (function () {\nvar exports = {};\n${transpiled}\nreturn exports;\n})();`;

  return cachedPluginErrorFallbackHelper;
}

function injectPluginErrorFallback(code) {
  PLUGIN_ERROR_REQUIRE_RE.lastIndex = 0;
  if (
    code.indexOf('__pluginErrorFallback') !== -1 ||
    PLUGIN_ERROR_INJECTED_RE.test(code) ||
    !PLUGIN_ERROR_REQUIRE_RE.test(code)
  ) {
    return code;
  }
  PLUGIN_ERROR_REQUIRE_RE.lastIndex = 0;
  const helper = getPluginErrorFallbackHelper();
  const rewritten = code.replace(
    PLUGIN_ERROR_REQUIRE_RE,
    '(require("@libs/pluginError")||__pluginErrorFallback)',
  );
  if (/^["']use strict["'];?/.test(rewritten)) {
    return rewritten.replace(/^(["']use strict["'];?)/, `$1\n${helper}\n`);
  }
  return `${helper}\n${rewritten}`;
}

const SANITIZE_REQUIRE_RE = /require\(\s*["']@libs\/sanitize["']\s*\)/g;
const SANITIZE_INJECTED_RE = /require\(\s*["']@libs\/sanitize["']\s*\)\s*\|\|/;

let cachedSanitizeFallbackHelper;

function getSanitizeFallbackHelper() {
  if (cachedSanitizeFallbackHelper) {
    return cachedSanitizeFallbackHelper;
  }
  const sanitizeSource = fs.readFileSync(
    path.join(REPO_ROOT, 'src/libs/sanitize.ts'),
    'utf8',
  );
  const transpiled = ts.transpileModule(sanitizeSource, {
    compilerOptions: {
      target: ts.ScriptTarget.ES5,
      module: ts.ModuleKind.CommonJS,
      removeComments: true,
      alwaysStrict: false,
    },
  }).outputText;

  cachedSanitizeFallbackHelper = `var __sanitizeFallback = (function () {\nvar exports = {};\n${transpiled}\nreturn exports;\n})();`;

  return cachedSanitizeFallbackHelper;
}

function injectSanitizeFallback(code) {
  SANITIZE_REQUIRE_RE.lastIndex = 0;
  if (
    code.indexOf('__sanitizeFallback') !== -1 ||
    SANITIZE_INJECTED_RE.test(code) ||
    !SANITIZE_REQUIRE_RE.test(code)
  ) {
    return code;
  }
  SANITIZE_REQUIRE_RE.lastIndex = 0;
  const helper = getSanitizeFallbackHelper();
  const rewritten = code.replace(
    SANITIZE_REQUIRE_RE,
    '(require("@libs/sanitize")||__sanitizeFallback)',
  );
  if (/^["']use strict["'];?/.test(rewritten)) {
    return rewritten.replace(/^(["']use strict["'];?)/, `$1\n${helper}\n`);
  }
  return `${helper}\n${rewritten}`;
}

export const minify = function (filePath) {
  const code = injectSanitizeFallback(
    injectPluginErrorFallback(fs.readFileSync(filePath, 'utf8')),
  );
  const result = minify_sync(code, config);
  if (!result.code) {
    throw new Error(`Terser failed to minify ${filePath}`);
  }
  fs.writeFileSync(filePath, result.code);
};

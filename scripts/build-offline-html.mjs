import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

async function main() {
  process.env.VITE_SINGLE_FILE = 'true';
  await build({
    root: rootDir,
    logLevel: 'warn',
  });

  const distSingleDir = path.join(rootDir, 'dist-single');
  const indexPath = path.join(distSingleDir, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf-8');

  // Inline all local CSS stylesheets
  html = html.replace(
    /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["'](\/assets\/[^"']+)["'][^>]*>/gi,
    (_match, href) => {
      const cssFile = path.join(distSingleDir, href.replace(/^\//, ''));
      const css = fs.readFileSync(cssFile, 'utf-8').replace(/<\/style>/gi, '<\\/style>');
      return `<style>${css}</style>`;
    }
  );

  // Inline SVG icon as data URI and remove external apple-touch-icon / manifest links for file:// portability
  const iconSvgPath = path.join(rootDir, 'public', 'icon.svg');
  if (fs.existsSync(iconSvgPath)) {
    const svg = fs.readFileSync(iconSvgPath, 'utf-8').trim();
    const encodedSvg = encodeURIComponent(svg);
    html = html.replace(
      /<link\b[^>]*href=["']\/icon\.svg["'][^>]*>/gi,
      () => `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodedSvg}" />`
    );
  }
  html = html.replace(/<link\b[^>]*href=["']\/apple-touch-icon\.png["'][^>]*>\s*/gi, '');
  html = html.replace(/<link\b[^>]*rel=["']manifest["'][^>]*>\s*/gi, '');
  html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>\s*/gi, '');

  // Extract local module scripts and append right before </body> so #root exists cleanly in any viewer
  const inlineScripts = [];
  html = html.replace(
    /<script\b([^>]*)src=["'](\/assets\/[^"']+)["']([^>]*)><\/script>\s*/gi,
    (_match, beforeAttrs, src, afterAttrs) => {
      const jsFile = path.join(distSingleDir, src.replace(/^\//, ''));
      const js = fs.readFileSync(jsFile, 'utf-8').replace(/<\/script/gi, '<\\/script');
      const attrs = `${beforeAttrs} ${afterAttrs}`.replace(/\bcrossorigin\b/gi, '').trim();
      inlineScripts.push(`<script ${attrs}>${js}</script>`);
      return '';
    }
  );

  if (inlineScripts.length > 0) {
    html = html.replace('</body>', () => `${inlineScripts.join('\n')}\n</body>`);
  }

  const rootOutputPath = path.join(rootDir, 'Lala-Lock-Ledger.html');
  fs.writeFileSync(rootOutputPath, html, 'utf-8');

  const oldPublicFile = path.join(rootDir, 'public', 'lala-lock-ledger-offline.html');
  if (fs.existsSync(oldPublicFile)) {
    fs.rmSync(oldPublicFile, { force: true });
  }

  fs.rmSync(distSingleDir, { recursive: true, force: true });
  const sizeKb = (Buffer.byteLength(html, 'utf-8') / 1024).toFixed(1);
  console.log(`Generated standalone project HTML: Lala-Lock-Ledger.html (${sizeKb} KB)`);
}

main().catch((err) => {
  console.error('Failed to build offline HTML:', err);
  process.exit(1);
});

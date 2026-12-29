import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const indexPath = path.join(here, '..', 'index.html');

// Extrai os blocos <script id="nonograma-data"> e <script id="nonograma-logic"> de index.html
// e devolve os identificadores listados em LOGIC_EXPORTS (declarado no fim do bloco de lógica).
export function loadLogic() {
  const html = readFileSync(indexPath, 'utf8');
  const grab = id => {
    const open = '<script id="' + id + '">';
    const start = html.indexOf(open);
    if (start < 0) throw new Error('bloco <script id="' + id + '"> não encontrado em index.html');
    return html.slice(start + open.length, html.indexOf('</script>', start));
  };
  const code = grab('nonograma-data') + grab('nonograma-logic');
  return new Function(code + '\n;return Object.fromEntries(LOGIC_EXPORTS.map(n => [n, eval(n)]));')();
}

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const indexPath = path.join(here, '..', 'index.html');

// Extrai o bloco <script id="termo-logic"> de termo/index.html e devolve
// os identificadores listados em LOGIC_EXPORTS (declarado no fim do bloco).
// Roda no mesmo realm do teste (new Function), então objetos e Maps devolvidos
// pelas funções passam em assert/strict. Declarações ficam no escopo da função,
// sem vazar para globalThis.
export function loadLogic() {
  const html = readFileSync(indexPath, 'utf8');
  const match = html.match(/<script id="termo-logic">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('bloco <script id="termo-logic"> não encontrado em termo/index.html');
  const code = match[1];
  return new Function(code + '\n;return Object.fromEntries(LOGIC_EXPORTS.map(n => [n, eval(n)]));')();
}

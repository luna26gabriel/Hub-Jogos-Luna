import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const indexPath = path.join(here, '..', 'index.html');

// Extrai o bloco <script id="termo-logic"> de termo/index.html e devolve
// os identificadores listados em LOGIC_EXPORTS (declarado no fim do bloco).
export function loadLogic() {
  const html = readFileSync(indexPath, 'utf8');
  const match = html.match(/<script id="termo-logic">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('bloco <script id="termo-logic"> não encontrado em termo/index.html');
  const code = match[1];
  const ctx = vm.createContext({});
  const exported = vm.runInContext(
    code + ';Object.fromEntries(LOGIC_EXPORTS.map(n => [n, eval(n)]))',
    ctx,
  );
  return toHostRealm(exported);
}

// Objetos e arrays criados dentro do contexto vm têm protótipos de outro realm,
// e assert/strict (deepStrictEqual) os rejeita. Recria-os no realm do teste.
// Funções são repassadas como estão.
function toHostRealm(value) {
  if (Array.isArray(value)) return value.map(toHostRealm);
  if (Object.prototype.toString.call(value) === '[object Object]') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toHostRealm(v)]));
  }
  return value;
}

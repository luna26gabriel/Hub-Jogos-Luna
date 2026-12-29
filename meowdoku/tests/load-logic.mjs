import { readFileSync } from 'node:fs';

export function loadLogic() {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const block = html.match(/<script id="meowdoku-logic">([\s\S]*?)<\/script>/);
  if (!block) throw new Error('Bloco <script id="meowdoku-logic"> não encontrado em meowdoku/index.html');
  return new Function(block[1] + '\n;return Object.fromEntries(LOGIC_EXPORTS.map(n => [n, eval(n)]));')();
}

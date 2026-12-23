// Prepara o código do jogador: confere a escrita, marca cada linha executada e corta laço sem fim. O JavaScript em si é o do próprio navegador.
import { parse } from '../../vendor/acorn/acorn.mjs';
export const LIMITE = 150000;
export class Fim extends Error {}
const filhos = n => Object.entries(n).flatMap(([k, v]) => (k === 'loc' ? [] : Array.isArray(v) ? v : [v])).filter(v => v && typeof v.type === 'string');
const andar = (n, f) => { f(n); for (const q of filhos(n)) andar(q, f); };
const TIPOS = {
  variavel: n => n.type === 'VariableDeclaration', funcao: n => /Function/.test(n.type), seta: n => n.type === 'ArrowFunctionExpression', objeto: n => n.type === 'ObjectExpression', laco: n => /^(For|While|DoWhile)/.test(n.type), espera: n => n.type === 'AwaitExpression',
};
const atende = (n, r) => { const [t, nome] = r.split(':'); return t === 'metodo' ? n.type === 'CallExpression' && n.callee.property?.name === nome : t === 'chama' ? n.type === 'CallExpression' && n.callee.name === nome : TIPOS[t](n); };

export function traduzir(e) {
  const m = String(e?.message ?? e); let d = '';
  const n = /^(?:Can't find variable: )?([\w$]+) is not defined/.exec(m) || /^Can't find variable: ([\w$]+)/.exec(m);
  if (e instanceof Fim || e?.nosso) return { motivo: m };
  if (n) d = `O JavaScript não conhece ${n[1]}. Confira a escrita, as maiúsculas, e se faltou const ou let.`;
  else if (/constant variable|assign to const|readonly|invalid assignment to const/i.test(m)) d = 'Um const não pode receber outro valor. Se ele precisa mudar, use let.';
  else if (/before initialization|uninitialized/.test(m)) d = 'A variável foi usada antes da linha que cria ela.';
  else if (/is not a function/.test(m)) d = 'Isso não é uma função. Confira o nome antes dos parênteses.';
  else if (/undefined|null/.test(m) && e instanceof TypeError) d = 'Você tentou usar algo que está vazio (undefined). O nome ou a busca pode estar errado.';
  else if (e instanceof RangeError) d = 'A função chamou a si mesma sem parar.';
  else if (/JSON/.test(m)) d = 'Esse texto não é um JSON válido.';
  return { erro: `${e?.name || 'Erro'}: ${m}`, dica: d };
}
const SINTAXE = [[/Unterminated string/, 'Faltou fechar as aspas.'], [/Unterminated template/, 'Faltou fechar a crase `.'], [/has already been declared/, 'Esse nome já existe. Para mudar o valor, não repita let ou const.'], [/Assigning to rvalue/, 'Para comparar, use === (três iguais). Um só guarda um valor.'], [/Unexpected token/, 'O JavaScript não esperava isso aqui. Confira parênteses, chaves e vírgulas, nesta linha e na de cima.']];

// Devolve { fn } ou { motivo | erro, dica, linha }. fn(ambiente) devolve uma promessa.
export function compilar(codigo, { exige = [], expor = [], nomes = [] } = {}) {
  if (codigo.includes('___')) return { motivo: 'Troque os espaços ___ pelo que falta.', linha: codigo.split('\n').findIndex(l => l.includes('___')) + 1 };
  let arv; try { arv = parse(codigo, { ecmaVersion: 'latest', allowAwaitOutsideFunction: true, locations: true }); } catch (e) {
    const fim = e.pos >= codigo.trimEnd().length; return { erro: `SyntaxError: ${e.message.replace(/ \(\d+:\d+\)$/, '')}`, dica: fim && /Unexpected token/.test(e.message) ? 'O código acabou antes da hora. Falta fechar uma chave } ou um parêntese ).' : SINTAXE.find(([r]) => r.test(e.message))?.[1] || 'O JavaScript não entendeu esta linha.', linha: Math.min(e.loc?.line || 1, codigo.trimEnd().split('\n').length) };
  }
  for (const [nome, r] of exige) { let ok = false; andar(arv, n => { ok ||= r.split('|').some(q => atende(n, q)); }); if (!ok) return { motivo: `Esta aula é para treinar ${nome}. Use no seu código.` }; }
  const pos = []; const antes = (p, t) => pos.push([p, t]);
  andar(arv, n => {
    const corpo = n.type === 'Program' || n.type === 'BlockStatement' ? n.body : n.type === 'SwitchCase' ? n.consequent : null; if (corpo) for (const q of corpo) if (q.type !== 'EmptyStatement' && !q.directive) antes(q.start, `__l(${q.loc.start.line});`);
    if (/^(For|While|DoWhile)/.test(n.type)) { if (n.body.type === 'BlockStatement') antes(n.body.start + 1, `__l(${n.loc.start.line});`); else { antes(n.body.start, `{__l(${n.loc.start.line});`); antes(n.body.end, '}'); } }
  });
  let t = codigo; pos.map((q, i) => [...q, i]).sort((a, b) => b[0] - a[0] || b[2] - a[2]).forEach(([p, x]) => { t = t.slice(0, p) + x + t.slice(p); });
  const Assinc = (async () => {}).constructor; let fn; try { fn = new Assinc(...nomes, '__l', '__fim', `"use strict";\n${t}\n;__fim({${expor.map(n => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join()}});`); } catch (e) { return { ...traduzir(e), linha: 1 }; }
  return { fn };
}

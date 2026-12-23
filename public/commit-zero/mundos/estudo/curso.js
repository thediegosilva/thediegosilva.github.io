// O caderno do aluno: aulas feitas, rascunhos e a lista de aulas. Serve para todo mundo que ensina com 7 aulas de 3 passos e uma prova.
const ler = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) ?? p; } catch { return p; } }, gravar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } };
export function criarCurso({ chave, AULAS, prova, abrir }) {
  const K = `gdr.${chave}.`, feitas = new Set(ler(`${K}aulas`, [])), rascunhos = ler(`${K}codigo`, {}), FIM = AULAS.length, lista = document.getElementById('lista');
  const C = {
    feitas, id: (a, p) => (a === FIM ? 'prova' : `${a}.${p}`), falta: () => FIM * 3 - [...feitas].filter(x => x !== 'prova').length,
    proxima() { for (let i = 0; i < FIM; i++) for (let k = 0; k < 3; k++) if (!feitas.has(`${i}.${k}`)) return [i, k]; return [FIM, 0]; },
    concluir(id) { feitas.add(id); gravar(`${K}aulas`, JSON.stringify([...feitas])); if (id === 'prova') gravar(`${K}livre`, '1'); C.pintar(); },
    rascunho: id => rascunhos[id], guardar(id, t) { if (t === null) delete rascunhos[id]; else rascunhos[id] = t.slice(0, 6000); gravar(`${K}codigo`, JSON.stringify(rascunhos)); },
    pintar() {
      const bt = (t, i, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.className = feitas.has(C.id(i, k)) ? 'feito' : ''; b.onclick = () => abrir(i, k); return b; }, linha = (t, ...b) => { const s = document.createElement('section'), n = document.createElement('b'); n.textContent = t; s.append(n, ...b); return s; };
      const ultima = bt(prova, FIM, 0); ultima.classList.add('prova'); lista.replaceChildren(...AULAS.map((q, i) => linha(`${i + 1}. ${q.nome}`, ...['Ver', 'Completar', 'Sozinho'].map((t, k) => bt(t, i, k)))), linha('Prova final', ultima));
    },
  }; return C;
}

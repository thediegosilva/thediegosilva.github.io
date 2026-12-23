// Falas dos Insano Bots. Cada uma tem um áudio em falas/<id>.mp3, feito por ferramentas/gravar-falas.py.
// quando: em que situação ele diz; peso: a chance em relação às outras (a primeira é o bordão); som: a pronúncia exata; ritmo: velocidade da fala.
export const FALAS = [
  { id: 'rendase', texto: 'Renda-se, Commit Humano!', quando: ['viu', 'laser', 'beco', 'fuga'], peso: 6, ritmo: 0.8, som: 'xˈẽndɐsi, kˈomiʧ ˌumˈɐ̃nʊ!' },
  { id: 'detectado', texto: 'Commit Humano detectado!', quando: ['viu'], peso: 2.5, ritmo: 0.8, som: 'kˈomiʧ ˌumˈɐ̃nʊ dˌetektˈadʊ!' },
  { id: 'sujo', texto: 'Detectado: Código Sujo!', quando: ['viu'], peso: 1.5, ritmo: 0.72, som: 'dˌetektˈadʊ: kˈɔʤiɡʊ sˈuʒʊ!' },
  { id: 'pullrequest', texto: 'Alerta: Pull Request não aprovado. Iniciar Extermínio!', quando: ['viu'], peso: 1.2, ritmo: 0.76, som: 'ˌalˈɛɾətæ. pˈul xikwˈɛst, nˌɐ̃ʊ̃ ˌaprovˈadʊ. ˌinisiˈaɾ ˌesteɾəmˈinjʊ!' },
  { id: 'purga', texto: 'Iniciando Purga nos Merge Conflicts!', quando: ['laser'], peso: 1.5, ritmo: 0.75, som: 'ˌinisiˈɐ̃ŋdʊ, pˈuɾəɡæ, nʊs mˈɜɾʤ kˈõnflikts!' },
  { id: 'bug', texto: 'Você é apenas um Bug não corrigido!', quando: ['laser', 'beco'], peso: 1.5, ritmo: 0.82, som: 'vosˌe ɛ ˌapˈenæz ũŋ bˈʌɡɪ nˌɐ̃ʊ̃ kˌoxiʒˈidʊ!' },
  { id: 'rollback', texto: 'Erro de Compilação Humana. Sentença: Rollback!', quando: ['laser'], peso: 1.5, ritmo: 0.82, som: 'ˈexʊ ʤy kˌompilasˈɐ̃ʊ̃ ˌumˈɐ̃næ. sˌeɪŋtˈeɪŋsæ: xowbˈɛkɪ!' },
  { id: 'forcepush', texto: 'Force Push autorizado. Adeus, humano!', quando: ['laser'], peso: 1, ritmo: 0.75, som: 'fˈɔɾs pˈuʃ ˌaʊtoɾizˈadʊ. adˈeʊs, ˌumˈɐ̃nʊ!' },
  { id: 'semBackup', texto: 'Deletando humano. Sem backup!', quando: ['laser'], peso: 1, ritmo: 0.78, som: 'dˌeletˈɐ̃ŋdʊ, ˌumˈɐ̃nʊ. sˈeɪŋ bˌɛkˈʌp!' },
  { id: 'fuga', texto: 'Fuga calculada. Chance de escapar: zero!', quando: ['fuga'], peso: 3, ritmo: 0.82, som: 'fˈuɡæ kˌaʊkulˈadæ. ʃˈɐ̃ŋsy ʤj ˌeskapˈar: zˈɛɾʊ!' },
  { id: 'cobertura', texto: 'Cobertura detectada. Ela não resiste ao laser!', quando: ['cobertura'], peso: 3, ritmo: 0.82, som: 'kˌobeɾətˈuɾæ dˌetektˈadæ. ˌɛlæ nˌɐ̃ʊ̃ xˌezˈisʧj aʊ lˈejzeɾ!' },
  { id: 'critico', texto: 'Humano em estado crítico. Renda-se agora!', quando: ['critico'], peso: 3, ritmo: 0.82, som: 'ˌumˈɐ̃nw ˈeɪŋ ˌestˈadʊ krˈiʧikʊ. xˈẽndɐsi ˌaɡˈɔɾæ!' },
  { id: 'branch', texto: 'Não existe branch para fugir, humano!', quando: ['beco'], peso: 2, ritmo: 0.82, som: 'nˌɐ̃ʊ̃ ˌezˈisʧy bɾˈænʃ pˌaɾæ fuʒˈir, ˌumˈɐ̃nʊ!' },
  { id: 'stash', texto: 'Esconder no stash não vai salvar você!', quando: ['beco', 'cobertura'], peso: 2, ritmo: 0.82, som: 'ˌeskoŋdˈer nʊ istˈɛʃ nˌɐ̃ʊ̃ vaɪ saʊvˈar vosˈe!' },
  { id: 'flanco', texto: 'Saída do beco calculada. Interceptando!', quando: ['flanco'], peso: 1, ritmo: 0.82, som: 'sˌaˈidæ dʊ bˈekʊ kˌaʊkulˈadæ. ˌiŋteɾəseptˈɐ̃ŋdʊ!' },
  { id: 'cerco', texto: 'Reforço a caminho. Cercando o humano!', quando: ['reforco'], peso: 2, ritmo: 0.72, som: 'xˌefˈoɾəsʊ, a kˌæmˈiɲʊ. sˌeɾəkˈɐ̃ŋdw ʊ ˌumˈɐ̃nʊ!' },
  { id: 'conflito', texto: 'Entendido. Bloqueando a rota de fuga!', quando: ['reforco'], peso: 2, ritmo: 0.82, som: 'ˌeɪŋteɪŋʤˈidʊ. blˌokeˈɐ̃ŋdw a xˈɔtæ ʤy fˈuɡæ!' },
  { id: 'historico', texto: 'Commit Humano perdido. Rastreando histórico!', quando: ['perdeu'], peso: 2, ritmo: 0.8, som: 'kˈomiʧ ˌumˈɐ̃nʊ pˌeɾəʤˈidʊ. xˌastreˈɐ̃ŋdw ˌistˈɔɾikʊ!' },
  { id: 'blame', texto: 'Git Blame iniciado. Vou achar o culpado!', quando: ['perdeu'], peso: 2, ritmo: 0.82, som: 'ɡˈiʧɪ blˈejmɪ ˌinisiˈadʊ. vow aʃˈaɾ ʊ kˌuwpˈadʊ!' },
  { id: 'alteracao', texto: 'Alteração suspeita!', quando: ['suspeita'], peso: 1.5, ritmo: 0.78, som: 'ˌaʊteɾasˈɐ̃ʊ̃ sˌuspˈeɪtæ!' },
  { id: 'log', texto: 'Analisando o log.', quando: ['suspeita'], peso: 1.5, ritmo: 0.82, som: 'ˌænalizˈɐ̃ŋdw ˈɔ lˈɔɡɪ.' },
  { id: 'truque', texto: 'Truque repetido. Distração ignorada.', quando: ['truque'], peso: 1, ritmo: 0.82, som: 'trˈuky xˌepeʧˈidʊ. ʤˌistrasˈɐ̃ʊ̃ ˌiɡnoɾˈadæ.' },
  { id: 'falsoPositivo', texto: 'Falso positivo. Voltando à ronda.', quando: ['desistiu'], peso: 1, ritmo: 0.82, som: 'fˈaʊsʊ pˌoziʧˈivʊ. vˌowtˈɐ̃ŋdw ˌaː xˈoŋdæ.' },
  { id: 'reboot', texto: 'Sistema restaurado. Agora é pessoal, humano!', quando: ['religou'], peso: 1, ritmo: 0.72, som: 'sˌistˈemæ xˌestaʊɾˈadʊ. ˌaɡˈɔɾæ, ˈɛ pˌesoˈaʊ, ˌumˈɐ̃nʊ!' },
  { id: 'revertido', texto: 'Commit Humano revertido!', quando: ['pego'], peso: 2, ritmo: 0.8, som: 'kˈomiʧ ˌumˈɐ̃nʊ xˌeveɾəʧˈidʊ!' },
  { id: 'encerrada', texto: 'Branch encerrada. Merge negado!', quando: ['pego'], peso: 1, ritmo: 0.78, som: 'bɾˈænʃ, ˌeɪŋsexˈadæ. mˈɜɾʤ, nˈeːɡˈadʊ!' },
];
// Sorteia sem repetir a última fala.
export function sortear(quando, ultima, rng = Math.random) {
  const l = FALAS.filter(f => f.quando.includes(quando) && f.id !== ultima), t = l.reduce((s, f) => s + f.peso, 0); let k = rng() * t;
  for (const f of l) if ((k -= f.peso) <= 0) return f; return l.at(-1) || FALAS.find(f => f.quando.includes(quando));
}

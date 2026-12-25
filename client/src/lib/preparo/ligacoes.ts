import { FEATURES, type FeatureFlags } from '../features'
import { LUGARES, gravarNoPreparo, lerDoPreparo, type DocumentoLido } from './disco'
import { compararTitulos, idNovo } from './enciclopedia'
import { estaNaLixeira } from './lixeira'
import { ARQUIVO_DAS_LIGACOES, type Ligacao, type Ligacoes, type TipoDeVerbete, type Verbete } from './tipos'

/**
 * AS LIGAÇÕES ENTRE VERBETES (`preparo/ligacoes.json`), as mesmas no verbete, no
 * quadro e na Teia:
 *
 * - as de um verbete, para a página dele, e criar, mudar e apagar uma
 *   (`ligacoesDoVerbete`, `comLigacao`, `comLigacaoMudada`, `semLigacao`);
 * - as setas que o quadro deve ter entre os cartões que estão nele, uma por par
 *   de verbetes, como o Grimório (`ligacoesCanvas.ts`): a direção da primeira
 *   ligação, os tipos juntos no rótulo ("aliado de · deve favor a"), e a seta
 *   do lugar dentro de lugar (pai → filho, sem rótulo) quando o par não tem
 *   ligação;
 * - a ligação nova que nasce de uma seta desenhada entre dois cartões. Ela nasce
 *   sem `origem` (a reimportação do Grimório não toca) e não revelada: nenhuma
 *   ligação vai ao jogador sem o mestre revelar (`pacoteDoJogador.ts`).
 */

/** Os que se ligam entre si: a página da Escrita e a sessão são texto do mestre, não alguém do mundo. */
export const TIPOS_QUE_SE_LIGAM: readonly TipoDeVerbete[] = ['personagem', 'faccao', 'lugar', 'item']

/** Os tipos que o Grimório sugeria (`lib/vinculos.ts`); o campo aceita qualquer texto. */
export const TIPOS_SUGERIDOS: readonly string[] = [
  'conhece',
  'aliado de',
  'inimigo de',
  'família de',
  'mentor de',
  'deve favor a',
  'mora em',
  'frequenta',
  'protege',
  'teme',
  'carrega',
  'guarda',
  'procura',
  'forjou',
]

/** Juntam os tipos de um mesmo par no rótulo da seta. */
const SEPARADOR_DOS_TIPOS = ' · '

export function lerLigacoes(flags: Readonly<FeatureFlags> = FEATURES): Promise<DocumentoLido<Ligacoes>> {
  return lerDoPreparo(ARQUIVO_DAS_LIGACOES, LUGARES.ligacoes(), flags)
}

export function gravarLigacoes(ligacoes: Ligacoes, flags: Readonly<FeatureFlags> = FEATURES): Promise<void> {
  return gravarNoPreparo(ARQUIVO_DAS_LIGACOES, LUGARES.ligacoes(), ligacoes, flags)
}

/** O arquivo que ainda não existe: nenhuma ligação. */
export function ligacoesVazias(): Ligacoes {
  return { formato: ARQUIVO_DAS_LIGACOES.formato, ligacoes: [] }
}

/** A ligação criada no Prelúdio (da seta do quadro, do verbete ou da Teia): sem notas, ainda não revelada. */
export function ligacaoNova(de: string, para: string, tipo: string, segredo = false): Ligacao {
  return { id: idNovo('lg'), de, para, tipo: tipo.trim(), notas: '', segredo }
}

/** Já há ligação entre os dois verbetes, em qualquer direção? */
export function haLigacaoEntre(ligacoes: readonly Ligacao[], a: string, b: string): boolean {
  return ligacoes.some((ligacao) => (ligacao.de === a && ligacao.para === b) || (ligacao.de === b && ligacao.para === a))
}

const mesmoTipo = (a: string, b: string): boolean => a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR')

/** Com a ligação nova. A mesma frase (de, tipo, para) não entra duas vezes: nada muda, volta a mesma lista. */
export function comLigacao(ligacoes: readonly Ligacao[], nova: Ligacao): readonly Ligacao[] {
  return ligacoes.some((cada) => cada.de === nova.de && cada.para === nova.para && mesmoTipo(cada.tipo, nova.tipo)) ? ligacoes : [...ligacoes, nova]
}

/** Muda o tipo, os lados ou o segredo de uma ligação. Tipo vazio fica o de antes; nada mudou = a mesma lista. */
export function comLigacaoMudada(ligacoes: readonly Ligacao[], id: string, mudanca: Partial<Pick<Ligacao, 'de' | 'para' | 'tipo' | 'segredo'>>): readonly Ligacao[] {
  const atual = ligacoes.find((cada) => cada.id === id)
  if (atual === undefined) return ligacoes
  const nova = { ...atual, ...mudanca, tipo: mudanca.tipo?.trim() || atual.tipo }
  if (nova.de === atual.de && nova.para === atual.para && nova.tipo === atual.tipo && nova.segredo === atual.segredo) return ligacoes
  return ligacoes.map((cada) => (cada.id === id ? nova : cada))
}

export function semLigacao(ligacoes: readonly Ligacao[], id: string): readonly Ligacao[] {
  return ligacoes.some((cada) => cada.id === id) ? ligacoes.filter((cada) => cada.id !== id) : ligacoes
}

/** Uma ligação vista de um dos lados. */
export interface LigacaoDoVerbete {
  readonly ligacao: Ligacao
  /** O verbete do outro lado. */
  readonly outro: Verbete
  /** A frase começa neste verbete ("Vela, mentor de, Brasa" na página de Vela). */
  readonly sai: boolean
}

/** As ligações de um verbete, pelo nome do outro lado. Quem sumiu ou está na Lixeira não aparece (e volta ao ser restaurado). */
export function ligacoesDoVerbete(ligacoes: readonly Ligacao[], id: string, verbetes: ReadonlyMap<string, Verbete>): LigacaoDoVerbete[] {
  const saida: LigacaoDoVerbete[] = []
  for (const ligacao of ligacoes) {
    if ((ligacao.de !== id && ligacao.para !== id) || ligacao.de === ligacao.para) continue
    const sai = ligacao.de === id
    const outro = verbetes.get(sai ? ligacao.para : ligacao.de)
    if (outro !== undefined && !estaNaLixeira(outro)) saida.push({ ligacao, outro, sai })
  }
  return saida.sort((a, b) => compararTitulos(a.outro.titulo, b.outro.titulo) || a.ligacao.tipo.localeCompare(b.ligacao.tipo, 'pt-BR'))
}

/** Os tipos para o campo: os já usados (o mais usado primeiro) e depois os do Grimório, sem repetir. */
export function tiposParaSugerir(ligacoes: readonly Ligacao[]): string[] {
  const usos = new Map<string, number>()
  for (const { tipo } of ligacoes) {
    const limpo = tipo.trim()
    if (limpo !== '') usos.set(limpo, (usos.get(limpo) ?? 0) + 1)
  }
  const usados = [...usos].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).map(([tipo]) => tipo)
  return [...usados, ...TIPOS_SUGERIDOS.filter((tipo) => !usos.has(tipo))]
}

export interface SetaPlanejada {
  /** Verbete de onde a seta sai. */
  readonly de: string
  /** Verbete aonde ela chega. */
  readonly para: string
  /** Os tipos das ligações do par; vazio na seta do lugar dentro de lugar. */
  readonly rotulo: string
}

const chaveDoPar = (a: string, b: string): string => (a < b ? `${a}\n${b}` : `${b}\n${a}`)

/**
 * Lugar dentro de lugar: um é o pai do outro e os dois são lugares. O quadro
 * desenha a seta desse par sozinho (pai → filho, sem rótulo); ela é a
 * hierarquia, não uma ligação, e por isso não oferece criar uma. Página dentro
 * de página é da Escrita e não entra.
 */
export function ehLugarDentroDeLugar(a: Verbete, b: Verbete): boolean {
  const dentro = (filho: Verbete, pai: Verbete) => filho.paiId === pai.id && filho.tipo === 'lugar' && pai.tipo === 'lugar'
  return dentro(a, b) || dentro(b, a)
}

/**
 * As setas que o quadro deve ter entre os verbetes que estão nele (`noQuadro`).
 * Com `so`, só os pares que tocam aquele verbete (o cartão que acabou de chegar).
 * A ligação vem antes do lugar dentro de lugar: o par que tem as duas fica com o
 * rótulo da ligação, como no Grimório.
 */
export function setasDasLigacoes(ligacoes: readonly Ligacao[], noQuadro: ReadonlySet<string>, verbetes: ReadonlyMap<string, Verbete>, so?: string): SetaPlanejada[] {
  const toca = (a: string, b: string) => a !== b && noQuadro.has(a) && noQuadro.has(b) && (so === undefined || a === so || b === so)
  const porPar = new Map<string, { de: string; para: string; tipos: string[] }>()
  for (const { de, para, tipo } of ligacoes) {
    if (!toca(de, para)) continue
    const chave = chaveDoPar(de, para)
    const limpo = tipo.trim()
    const par = porPar.get(chave)
    if (par === undefined) porPar.set(chave, { de, para, tipos: limpo === '' ? [] : [limpo] })
    else if (limpo !== '' && !par.tipos.includes(limpo)) par.tipos.push(limpo)
  }
  for (const id of noQuadro) {
    const filho = verbetes.get(id)
    const paiId = filho?.paiId
    if (filho === undefined || paiId === undefined || !toca(paiId, id)) continue
    const pai = verbetes.get(paiId)
    if (pai === undefined || !ehLugarDentroDeLugar(pai, filho)) continue
    const chave = chaveDoPar(paiId, id)
    if (!porPar.has(chave)) porPar.set(chave, { de: paiId, para: id, tipos: [] })
  }
  return [...porPar.values()].map(({ de, para, tipos }) => ({ de, para, rotulo: tipos.join(SEPARADOR_DOS_TIPOS) }))
}

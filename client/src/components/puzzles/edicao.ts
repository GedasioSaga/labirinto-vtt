import { aceitaMolduraPorta, PADROES_DOS_MODELOS, PESO_DA_TROCA_PADRAO, POSICAO_DA_TROCA_PADRAO, puzzleAbrePorta, puzzleDoModelo, TEXTO_DO_DESFECHO_PADRAO } from '../../puzzles/padroes'
import { combinacaoDoPuzzle, combinacaoPadrao } from '../../puzzles/combinacao'
import { giratoriasDoPuzzle, giratoriasPadrao } from '../../puzzles/giratorias/giratorias'
import { comPecaQueFalta, deslizantesDoPuzzle, deslizantesPadrao, ENCAIXE_DA_PECA_QUE_FALTA } from '../../puzzles/deslizantes/deslizantes'
import type { BalancaDoPuzzle, BarcoDoPuzzle, BolinhaDoPuzzle, CaixaDeMusicaDoPuzzle, EstatuasDoPuzzle, DeslizantesDoPuzzle, EspelhosDoPuzzle, FiosDoPuzzle, OlharesDoPuzzle, SombraDoPuzzle } from '../../puzzles/tipos'
import { sombraDoPuzzle, sombraPadrao } from '../../puzzles/sombra/sombra'
import { bolinhaDoPuzzle, bolinhaPadrao } from '../../puzzles/bolinha/bolinha'
import { comEspelhoQueFalta, espelhosDoPuzzle, espelhosPadrao } from '../../puzzles/espelhos/espelhos'
import { comFusivelQueFalta, fiosDoPuzzle, fiosPadrao } from '../../puzzles/fios/fios'
import { caixaDeMusicaDoPuzzle, caixaDeMusicaPadrao } from '../../puzzles/caixaDeMusica/caixaDeMusica'
import { estatuasDoPuzzle, estatuasPadrao } from '../../puzzles/estatuas/estatuas'
import { xadrezDoPuzzle, xadrezPadrao } from '../../puzzles/xadrez/xadrez'
import { olharesDoPuzzle, olharesPadrao } from '../../puzzles/olhares/olhares'
import { balancaDoPuzzle, balancaPadrao } from '../../puzzles/balanca/balanca'
import { barcoDoPuzzle, barcoPadrao } from '../../puzzles/barco/barco'
import { interruptoresDoPuzzle, interruptoresPadrao } from '../../puzzles/interruptores/interruptores'
import { comFusivelDoPainel } from '../../puzzles/interruptores/fusivel'
import { cooperacaoDoPuzzle, cooperacaoPadrao } from '../../puzzles/cooperacao/cooperacao'
import { misturaDoPuzzle, misturaPadrao } from '../../puzzles/mistura/mistura'
import { camadasDoPuzzle, camadasPadrao, comAsCamadas, quantasLaminas, sementeNova as sementeNovaDasCamadas } from '../../puzzles/camadas/camadas'
import { comVisualDoRelevo } from '../../puzzles/relevo/relevo'
import { comNomeDaEscolha } from './nomeDaEscolha'
import { LAMINAS_PADRAO, type CamadasDoPuzzle, type MisturaDoPuzzle } from '../../puzzles/tipos'
import { ENCAIXES_MAX, ESCALA_DO_CONTROLE_MAX, ESCALA_DO_CONTROLE_MIN, TAMANHO_DO_ENCAIXE_MAX, TAMANHO_DO_ENCAIXE_MIN } from '../../puzzles/tipos'
import type { CombinacaoDoPuzzle, CooperacaoDoPuzzle, EncaixeDoPuzzle, FormaDaCombinacao, GiratoriasDoPuzzle, InterruptoresDoPuzzle, IdDaPecaDesenhada, ModeloDoPuzzle, Puzzle, VisualDoPuzzle, VisualDoRelevo } from '../../puzzles/tipos'

/**
 * AS CONTAS DO EDITOR DO PUZZLE, puras: cada uma recebe o puzzle do editor e
 * devolve um puzzle novo (nunca muda o de entrada), para o Desfazer guardar o
 * de antes. Os números são os do protótipo aprovado (`novoEncaixe`,
 * `teclaEditor`, `aplicarModeloEd`).
 */

/** Passo das setas no encaixe escolhido, em % do quadro; com Shift, o passo largo. */
export const PASSO_DA_SETA = 0.5
export const PASSO_LARGO_DA_SETA = 2
/** Passo do + e do − no tamanho do encaixe, em % da largura. */
export const PASSO_DO_TAMANHO = 0.5
/** O encaixe novo nasce deste tamanho (v2). */
const TAMANHO_DO_ENCAIXE_NOVO = 9
/** A margem do encaixe novo na imagem: ele nunca nasce cortado pela borda. */
const MARGEM_DO_NOVO = 8

export function limitar(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor))
}

/** Uma casa decimal: o arquivo não guarda 37,0400000001. */
export function umaCasa(valor: number): number {
  return Math.round(valor * 10) / 10
}

/** O visual (ou a mecânica) mudou: o desfecho só abre porta se o puzzle ainda puder abrir (o de porta e o medalhão, como o leitor). */
function comPortaCoerente(puzzle: Puzzle): Puzzle {
  if (!puzzle.desfecho.abrePorta || puzzleAbrePorta(puzzle)) return puzzle
  return { ...puzzle, desfecho: { ...puzzle.desfecho, abrePorta: false } }
}

/** Escolheu outro tipo ou outro visual: o nome que ninguém mexeu acompanha. */
function comNomeNovo(antes: Puzzle, depois: Puzzle): Puzzle {
  return comNomeDaEscolha({ puzzle: antes, mecanica: mecanicaDoEditor(antes) }, { puzzle: depois, mecanica: mecanicaDoEditor(depois) })
}

export function comVisual(puzzle: Puzzle, visual: VisualDoPuzzle): Puzzle {
  return comNomeNovo(puzzle, comPortaCoerente({ ...puzzle, visual }))
}

/** O painel em relevo escolhido (a cena de fábrica ou a imagem do mestre). */
export function comRelevo(puzzle: Puzzle, visual: VisualDoRelevo): Puzzle {
  return comNomeNovo(puzzle, comVisualDoRelevo(puzzle, visual))
}

/**
 * "Começar de um modelo": a arte, as cores, a inscrição, a regra, os encaixes,
 * a mecânica e os controles do modelo; a dica, o desfecho e o castigo ficam. A
 * moldura Porta escolhida fica, se o modelo novo a aceita. Os nomes acompanham
 * só se ainda eram os do app (`nomeDaEscolha.ts`).
 */
export function comModelo(puzzle: Puzzle, modelo: ModeloDoPuzzle, pecas: Partial<Record<IdDaPecaDesenhada, string>>): Puzzle {
  const base = puzzleDoModelo(modelo, pecas)
  const molduraAntes = puzzle.visual.tipo === 'modelo' ? puzzle.visual.moldura : 'original'
  const moldura = aceitaMolduraPorta(modelo) ? molduraAntes : 'original'
  const visual: VisualDoPuzzle = base.visual.tipo === 'modelo' ? { ...base.visual, moldura } : base.visual
  // A mecânica vem junto: o Cofre traz as rodas; os outros tiram a combinação (e só ela: a de uma leva futura não chega ao editor).
  const { futuro: _mecanicaDeAntes, ...semMecanica } = puzzle
  const proximo: Puzzle = { ...semMecanica, regra: base.regra, visual, encaixes: base.encaixes, controle: base.controle }
  if (base.futuro !== undefined) proximo.futuro = base.futuro
  return comNomeNovo(puzzle, comPortaCoerente(proximo))
}

/** A mecânica do seletor do editor (v2): Encaixe, Ordem certa, um dos 4 tipos de combinação, as Peças giratórias, os Interruptores ou a Cooperação (28/11). */
export type MecanicaDoEditor = 'encaixe' | 'ordem' | FormaDaCombinacao | 'giratorias' | 'interruptores' | 'cooperacao' | 'mistura' | 'camadas' | 'deslizantes' | 'sombra' | 'bolinha' | 'espelhos' | 'fios' | 'caixaDeMusica' | 'estatuas' | 'xadrez' | 'olhares' | 'balanca' | 'barco'

export function mecanicaDoEditor(puzzle: Puzzle): MecanicaDoEditor {
  if (olharesDoPuzzle(puzzle) !== null) return 'olhares'
  if (balancaDoPuzzle(puzzle) !== null) return 'balanca'
  if (barcoDoPuzzle(puzzle) !== null) return 'barco'
  if (xadrezDoPuzzle(puzzle) !== null) return 'xadrez'
  if (estatuasDoPuzzle(puzzle) !== null) return 'estatuas'
  if (caixaDeMusicaDoPuzzle(puzzle) !== null) return 'caixaDeMusica'
  if (fiosDoPuzzle(puzzle) !== null) return 'fios'
  if (espelhosDoPuzzle(puzzle) !== null) return 'espelhos'
  if (bolinhaDoPuzzle(puzzle) !== null) return 'bolinha'
  if (sombraDoPuzzle(puzzle) !== null) return 'sombra'
  if (deslizantesDoPuzzle(puzzle) !== null) return 'deslizantes'
  if (camadasDoPuzzle(puzzle) !== null) return 'camadas'
  if (misturaDoPuzzle(puzzle) !== null) return 'mistura'
  if (giratoriasDoPuzzle(puzzle) !== null) return 'giratorias'
  if (interruptoresDoPuzzle(puzzle) !== null) return 'interruptores'
  if (cooperacaoDoPuzzle(puzzle) !== null) return 'cooperacao'
  const combinacao = combinacaoDoPuzzle(puzzle)
  if (combinacao !== null) return combinacao.forma
  return puzzle.regra === 'ordem' ? 'ordem' : 'encaixe'
}

/**
 * Troca a mecânica. Os encaixes ficam guardados (voltar ao Encaixe os traz de
 * volta); a combinação nova nasce com a resposta do v2, o medalhão com 4 anéis
 * e um embaralho novo, e a mesma mecânica não muda. Sair do medalhão para uma
 * mecânica que não abre porta desliga a porta ligada.
 */
export function comMecanica(puzzle: Puzzle, mecanica: MecanicaDoEditor): Puzzle {
  const depois = trocarMecanica(puzzle, mecanica)
  return depois === puzzle ? puzzle : comTextoDaMecanica(comNomeNovo(puzzle, depois), mecanica)
}

const TEXTO_DO_BARCO_PRONTO = 'O barco desce para a água e flutua.'

/** O texto do desfecho acompanha a mecânica só enquanto é o que veio pronto: o do mestre fica. */
function comTextoDaMecanica(puzzle: Puzzle, mecanica: MecanicaDoEditor): Puzzle {
  const [veio, vai] = mecanica === 'barco' ? [TEXTO_DO_DESFECHO_PADRAO, TEXTO_DO_BARCO_PRONTO] : [TEXTO_DO_BARCO_PRONTO, TEXTO_DO_DESFECHO_PADRAO]
  return puzzle.desfecho.texto === veio ? { ...puzzle, desfecho: { ...puzzle.desfecho, texto: vai } } : puzzle
}

function trocarMecanica(puzzle: Puzzle, mecanica: MecanicaDoEditor): Puzzle {
  const antes = mecanicaDoEditor(puzzle)
  if (mecanica === antes) return puzzle
  // As lâminas são encaixes empilhados no meio: fora da mesa de luz, não servem para nada (o Desfazer as traz de volta).
  if (antes === 'camadas') {
    const { futuro: _camadas, ...semCamadas } = puzzle
    return trocarMecanica({ ...semCamadas, encaixes: [] }, mecanica)
  }
  // A peça que falta é a casa vazia do tabuleiro: fora dele, não serve para nada (o Desfazer a traz de volta).
  // O mesmo com o espelho e o fusível que faltam: são casas da grade deles.
  if ((antes === 'deslizantes' || antes === 'espelhos' || antes === 'fios') && puzzle.encaixes.some((encaixe) => encaixe.id === ENCAIXE_DA_PECA_QUE_FALTA)) {
    return trocarMecanica({ ...puzzle, encaixes: puzzle.encaixes.filter((encaixe) => encaixe.id !== ENCAIXE_DA_PECA_QUE_FALTA) }, mecanica)
  }
  if (mecanica === 'encaixe' || mecanica === 'ordem') {
    const { futuro: _combinacao, ...semCombinacao } = puzzle
    return comPortaCoerente({ ...semCombinacao, regra: mecanica === 'ordem' ? 'ordem' : puzzle.regra === 'ordem' ? 'lugarCerto' : puzzle.regra })
  }
  // A mesa de luz nasce com 3 lâminas e um corte novo; os encaixes de antes viram as lâminas.
  if (mecanica === 'camadas') return comAsCamadas(puzzle, camadasPadrao(sementeNovaDasCamadas()), LAMINAS_PADRAO)
  if (mecanica === 'giratorias') return { ...puzzle, futuro: giratoriasPadrao() }
  if (mecanica === 'deslizantes') return { ...puzzle, futuro: deslizantesPadrao() }
  if (mecanica === 'sombra') return { ...puzzle, futuro: sombraPadrao() }
  if (mecanica === 'bolinha') return { ...puzzle, futuro: bolinhaPadrao() }
  if (mecanica === 'espelhos') return { ...puzzle, futuro: espelhosPadrao() }
  if (mecanica === 'fios') return { ...puzzle, futuro: fiosPadrao() }
  if (mecanica === 'caixaDeMusica') return { ...puzzle, futuro: caixaDeMusicaPadrao() }
  // A sala não usa encaixes (29/11, 4ª leva): os do modelo de partida saem (o Desfazer os traz de volta).
  if (mecanica === 'estatuas') return { ...puzzle, encaixes: [], futuro: estatuasPadrao() }
  if (mecanica === 'xadrez') return { ...puzzle, encaixes: [], futuro: xadrezPadrao() }
  if (mecanica === 'olhares') return { ...puzzle, encaixes: [], futuro: olharesPadrao() }
  if (mecanica === 'balanca') return { ...puzzle, encaixes: [], futuro: balancaPadrao() }
  if (mecanica === 'barco') return { ...puzzle, encaixes: [], futuro: barcoPadrao() }
  if (mecanica === 'interruptores') return { ...puzzle, futuro: interruptoresPadrao() }
  if (mecanica === 'cooperacao') return { ...puzzle, futuro: cooperacaoPadrao() }
  if (mecanica === 'mistura') return { ...puzzle, futuro: misturaPadrao() }
  return comPortaCoerente({ ...puzzle, futuro: combinacaoPadrao(mecanica) })
}

/** O medalhão do editor trocado pelo que `mudar` devolver (só quando o puzzle é de peças giratórias). */
export function comGiratorias(puzzle: Puzzle, mudar: (giratorias: GiratoriasDoPuzzle) => GiratoriasDoPuzzle): Puzzle {
  const giratorias = giratoriasDoPuzzle(puzzle)
  return giratorias === null ? puzzle : { ...puzzle, futuro: mudar(giratorias) }
}

/** O tabuleiro do editor trocado pelo que `mudar` devolver (só quando o puzzle é de peças deslizantes). */
export function comDeslizantes(puzzle: Puzzle, mudar: (deslizantes: DeslizantesDoPuzzle) => DeslizantesDoPuzzle): Puzzle {
  const deslizantes = deslizantesDoPuzzle(puzzle)
  // O encaixe da peça que falta acompanha o tabuleiro (a figura, o material e a grade mudam o item dela).
  return deslizantes === null ? puzzle : comPecaQueFalta({ ...puzzle, futuro: mudar(deslizantes) })
}

/** A bancada da sombra trocada pelo que `mudar` devolver (só quando o puzzle é de sombra projetada). */
export function comSombra(puzzle: Puzzle, mudar: (sombra: SombraDoPuzzle) => SombraDoPuzzle): Puzzle {
  const sombra = sombraDoPuzzle(puzzle)
  return sombra === null ? puzzle : { ...puzzle, futuro: mudar(sombra) }
}

/** A caixa da bolinha trocada pelo que `mudar` devolver (só quando o puzzle é o labirinto da bolinha). */
export function comBolinha(puzzle: Puzzle, mudar: (bolinha: BolinhaDoPuzzle) => BolinhaDoPuzzle): Puzzle {
  const bolinha = bolinhaDoPuzzle(puzzle)
  return bolinha === null ? puzzle : { ...puzzle, futuro: mudar(bolinha) }
}

/** O tabuleiro dos espelhos trocado pelo que `mudar` devolver (só quando o puzzle é de espelhos e feixe de luz). */
export function comEspelhos(puzzle: Puzzle, mudar: (espelhos: EspelhosDoPuzzle) => EspelhosDoPuzzle): Puzzle {
  const espelhos = espelhosDoPuzzle(puzzle)
  // O encaixe do espelho que falta acompanha a grade (o metal muda o item; a peça na grade tira o encaixe).
  return espelhos === null ? puzzle : comEspelhoQueFalta({ ...puzzle, futuro: mudar(espelhos) })
}

/** A caixa de música trocada pelo que `mudar` devolver (só quando o puzzle é a caixa de música). */
export function comCaixaDeMusica(puzzle: Puzzle, mudar: (caixa: CaixaDeMusicaDoPuzzle) => CaixaDeMusicaDoPuzzle): Puzzle {
  const caixa = caixaDeMusicaDoPuzzle(puzzle)
  return caixa === null ? puzzle : { ...puzzle, futuro: mudar(caixa) }
}

/** A sala das estátuas trocada pelo que `mudar` devolver (só quando o puzzle é de empurrar estátuas). */
export function comEstatuas(puzzle: Puzzle, mudar: (estatuas: EstatuasDoPuzzle) => EstatuasDoPuzzle): Puzzle {
  const estatuas = estatuasDoPuzzle(puzzle)
  return estatuas === null ? puzzle : { ...puzzle, futuro: mudar(estatuas) }
}

/** O barco trocado pelo que `mudar` devolver (só quando o puzzle é desse tipo). */
export function comBarco(puzzle: Puzzle, mudar: (barco: BarcoDoPuzzle) => BarcoDoPuzzle): Puzzle {
  const barco = barcoDoPuzzle(puzzle)
  return barco === null ? puzzle : { ...puzzle, futuro: mudar(barco) }
}

/** A Balança trocada pelo que `mudar` devolver (só quando o puzzle é desse tipo). */
export function comBalanca(puzzle: Puzzle, mudar: (balanca: BalancaDoPuzzle) => BalancaDoPuzzle): Puzzle {
  const balanca = balancaDoPuzzle(puzzle)
  return balanca === null ? puzzle : { ...puzzle, futuro: mudar(balanca) }
}

/** O painel de "Cada um vê uma parte" trocado pelo que `mudar` devolver (só quando o puzzle é desse tipo). */
export function comOlhares(puzzle: Puzzle, mudar: (olhares: OlharesDoPuzzle) => OlharesDoPuzzle): Puzzle {
  const olhares = olharesDoPuzzle(puzzle)
  return olhares === null ? puzzle : { ...puzzle, futuro: mudar(olhares) }
}

/** A placa dos fios trocada pelo que `mudar` devolver (só quando o puzzle é de fios e conexões). */
export function comFios(puzzle: Puzzle, mudar: (fios: FiosDoPuzzle) => FiosDoPuzzle): Puzzle {
  const fios = fiosDoPuzzle(puzzle)
  // O encaixe do fusível que falta acompanha a placa (o metal, o modo e a placa mudam o soquete).
  return fios === null ? puzzle : comFusivelQueFalta({ ...puzzle, futuro: mudar(fios) })
}

/** O painel do editor trocado pelo que `mudar` devolver (só quando o puzzle é de interruptores). */
export function comInterruptores(puzzle: Puzzle, mudar: (interruptores: InterruptoresDoPuzzle) => InterruptoresDoPuzzle): Puzzle {
  const interruptores = interruptoresDoPuzzle(puzzle)
  // O encaixe do fusível que falta acompanha o painel (o metal, o tamanho e a plaqueta mudam a caixa).
  return interruptores === null ? puzzle : comFusivelDoPainel({ ...puzzle, futuro: mudar(interruptores) })
}

/** A bancada da mistura trocada pelo que `mudar` devolver (só quando o puzzle é de mistura). */
export function comMistura(puzzle: Puzzle, mudar: (mistura: MisturaDoPuzzle) => MisturaDoPuzzle): Puzzle {
  const mistura = misturaDoPuzzle(puzzle)
  return mistura === null ? puzzle : { ...puzzle, futuro: mudar(mistura) }
}

/** A mesa de luz trocada pelo que `mudar` devolver (só quando o puzzle é de camadas); as lâminas (os encaixes) acompanham. */
export function comCamadas(puzzle: Puzzle, mudar: (camadas: CamadasDoPuzzle) => CamadasDoPuzzle, quantas: number = quantasLaminas(puzzle)): Puzzle {
  const camadas = camadasDoPuzzle(puzzle)
  return camadas === null ? puzzle : comAsCamadas(puzzle, mudar(camadas), quantas)
}

/** Os pontos da cooperação trocados pelo que `mudar` devolver (só quando o puzzle é de cooperação). */
export function comCooperacao(puzzle: Puzzle, mudar: (cooperacao: CooperacaoDoPuzzle) => CooperacaoDoPuzzle): Puzzle {
  const cooperacao = cooperacaoDoPuzzle(puzzle)
  return cooperacao === null ? puzzle : { ...puzzle, futuro: mudar(cooperacao) }
}

/** A combinação do editor trocada pela que `mudar` devolver (só quando o puzzle é de combinação). */
export function comCombinacao(puzzle: Puzzle, mudar: (combinacao: CombinacaoDoPuzzle) => CombinacaoDoPuzzle): Puzzle {
  const combinacao = combinacaoDoPuzzle(puzzle)
  return combinacao === null ? puzzle : { ...puzzle, futuro: mudar(combinacao) }
}

/** O controle movido ou de outro tamanho (o arrasto e as setas do quadro, a faixa "Tamanho"). */
export function comControle(puzzle: Puzzle, controle: Partial<Puzzle['controle']>): Puzzle {
  const proximo = { ...puzzle.controle, ...controle }
  return {
    ...puzzle,
    controle: { x: umaCasa(limitar(proximo.x, 0, 100)), y: umaCasa(limitar(proximo.y, 0, 100)), s: Math.round(limitar(proximo.s, ESCALA_DO_CONTROLE_MIN, ESCALA_DO_CONTROLE_MAX) * 100) / 100 },
  }
}

/** "Voltar às cores do modelo". */
export function comCoresDoModelo(puzzle: Puzzle): Puzzle {
  if (puzzle.visual.tipo !== 'modelo') return puzzle
  return { ...puzzle, visual: { ...puzzle.visual, cores: { ...PADROES_DOS_MODELOS[puzzle.visual.modelo].cores } } }
}

function novoIdDeEncaixe(encaixes: readonly EncaixeDoPuzzle[]): string {
  const usados = new Set(encaixes.map((encaixe) => encaixe.id))
  for (let n = encaixes.length + 1; ; n++) {
    const id = `e${n}`
    if (!usados.has(id)) return id
  }
}

/** "Adicionar encaixe": no meio da imagem, em fila (como o v2), com a forma do último. `null` = já há o teto. */
export function comEncaixeNovo(puzzle: Puzzle): { puzzle: Puzzle; id: string } | null {
  const n = puzzle.encaixes.length
  if (n >= ENCAIXES_MAX) return null
  const id = novoIdDeEncaixe(puzzle.encaixes)
  const forma = puzzle.encaixes.at(-1)?.forma ?? 'redondo'
  const encaixe: EncaixeDoPuzzle = {
    id,
    x: limitar(30 + (n % 5) * 10, MARGEM_DO_NOVO, 100 - MARGEM_DO_NOVO),
    y: limitar(35 + Math.floor(n / 5) * 14, MARGEM_DO_NOVO, 100 - MARGEM_DO_NOVO),
    t: TAMANHO_DO_ENCAIXE_NOVO,
    forma,
    jeito: 'peca',
    itemId: null,
  }
  return { puzzle: { ...puzzle, encaixes: [...puzzle.encaixes, encaixe] }, id }
}

export function semEncaixe(puzzle: Puzzle, id: string): Puzzle {
  return { ...puzzle, encaixes: puzzle.encaixes.filter((encaixe) => encaixe.id !== id) }
}

/** Troca o encaixe `id` pelo que `mudar` devolver. */
export function comEncaixe(puzzle: Puzzle, id: string, mudar: (encaixe: EncaixeDoPuzzle) => EncaixeDoPuzzle): Puzzle {
  return { ...puzzle, encaixes: puzzle.encaixes.map((encaixe) => (encaixe.id === id ? mudar(encaixe) : encaixe)) }
}

export function encaixeMovido(encaixe: EncaixeDoPuzzle, x: number, y: number): EncaixeDoPuzzle {
  return { ...encaixe, x: umaCasa(limitar(x, 0, 100)), y: umaCasa(limitar(y, 0, 100)) }
}

export function encaixeDoTamanho(encaixe: EncaixeDoPuzzle, t: number): EncaixeDoPuzzle {
  return { ...encaixe, t: umaCasa(limitar(t, TAMANHO_DO_ENCAIXE_MIN, TAMANHO_DO_ENCAIXE_MAX)) }
}

/**
 * "Peça certa": no encaixe de uma peça, a peça; no das metades, a primeira
 * metade vazia (as duas cheias: troca a segunda, a última que o mestre pôs).
 */
export function encaixeComPeca(encaixe: EncaixeDoPuzzle, itemId: string): EncaixeDoPuzzle {
  if (encaixe.jeito === 'peca') return { ...encaixe, itemId }
  const [a, b] = encaixe.metades
  return { ...encaixe, metades: a === null ? [itemId, b] : [a, itemId] }
}

/** O nome da peça inteira de um encaixe novo de duas metades (v1). */
export const NOME_DA_PECA_INTEIRA = 'Peça inteira'

/**
 * As metades `metades` são um par desenhado que vira `vira`: o encaixe com
 * essas mesmas metades ganha o nome e a imagem da peça inteira, a não ser que
 * o mestre tenha dado um nome dele (`nomesAutomaticos` = os que o editor escreve).
 */
export function encaixeComViraDoPar(encaixe: EncaixeDoPuzzle, metades: readonly [string | null, string | null], vira: { nome: string; imagem: string | null }, nomesAutomaticos: ReadonlySet<string>): EncaixeDoPuzzle {
  if (encaixe.jeito !== 'metades' || encaixe.metades[0] !== metades[0] || encaixe.metades[1] !== metades[1]) return encaixe
  const nome = encaixe.vira.nome.trim()
  const doMestre = nome !== '' && nome !== NOME_DA_PECA_INTEIRA && !nomesAutomaticos.has(nome)
  if (doMestre || (encaixe.vira.nome === vira.nome && encaixe.vira.imagem === vira.imagem)) return encaixe
  return { ...encaixe, vira: { ...vira } }
}

/** Uma peça só ou duas metades: a peça certa vira a primeira metade, e volta dela. */
export function encaixeDoJeito(encaixe: EncaixeDoPuzzle, jeito: EncaixeDoPuzzle['jeito']): EncaixeDoPuzzle {
  if (encaixe.jeito === jeito) return encaixe
  const { id, x, y, t, forma } = encaixe
  if (jeito === 'metades') {
    const primeira = encaixe.jeito === 'peca' ? encaixe.itemId : null
    return { id, x, y, t, forma, jeito: 'metades', metades: [primeira, null], vira: { nome: NOME_DA_PECA_INTEIRA, imagem: null } }
  }
  return { id, x, y, t, forma, jeito: 'peca', itemId: encaixe.jeito === 'metades' ? encaixe.metades[0] : null }
}

/** A troca de peso ligada com a peça guardada `guarda` (a do v1: o pedestal pede 4, ao lado direito). */
export function comTroca(puzzle: Puzzle, guarda: string | null): Puzzle {
  if (guarda === null) return { ...puzzle, troca: null }
  if (puzzle.troca !== null) return { ...puzzle, troca: { ...puzzle.troca, guarda } }
  return { ...puzzle, troca: { guarda, peso: PESO_DA_TROCA_PADRAO, pesos: {}, x: POSICAO_DA_TROCA_PADRAO.x, y: POSICAO_DA_TROCA_PADRAO.y } }
}

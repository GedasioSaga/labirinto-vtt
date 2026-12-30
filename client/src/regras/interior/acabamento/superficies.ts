import { cantosDoRetangulo, type RetanguloGirado } from '../../posicaoValida'
import type { RegionPoint, TipoMobilia } from '../../../types/map'
import type { PecaPosta } from '../colocacao'

/*
 * OS TAMPOS (22/12/2026, item 15): onde cabe uma coisa em cima de cada móvel do catálogo. É medida do DESENHO visto de
 * cima, não palpite pela forma: na estante só a tábua de cima serve (a frente mostra os livros), no balcão a beira do
 * freguês tem a barra de latão, na mesa de pátio os bancos ficam de fora. Medido na folha das peças a 88 px por casa.
 */

/** O jeito de arrumar o que vai em cima (`emCima.ts`). */
export type JeitoDoTampo =
  /** Mesa: um lugar na frente de cada cadeira e o resto no meio. */
  | 'mesa'
  /** Balcão, bancada, estante e aparador: em fila, com folgas desiguais. */
  | 'balcao'
  | 'bancada'
  | 'estante'
  | 'aparador'
  /** Caixa e barril: apoio de passagem, uma coisa às vezes. */
  | 'baixo'

/** O pedaço livre do tampo, em frações da pegada sem giro (0 a 1, da esquerda e do fundo). */
export interface Tampo {
  readonly jeito: JeitoDoTampo
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
  /** O tampo é redondo: vale a elipse dentro do retângulo. */
  readonly redondo?: true
  /** O que o desenho já deixou solto no tampo (o livro vermelho da estante), nas mesmas frações: nada cai em cima. */
  readonly jaTem?: Pick<Tampo, 'x1' | 'y1' | 'x2' | 'y2'>
}

const tampo = (jeito: JeitoDoTampo, x1: number, y1: number, x2: number, y2: number, resto: Pick<Tampo, 'redondo' | 'jaTem'> = {}): Tampo => ({ jeito, x1, y1, x2, y2, ...resto })

/** Os móveis de tampo livre. */
const TAMPOS: Readonly<Partial<Record<TipoMobilia, Tampo>>> = {
  mesa: tampo('mesa', 0.05, 0.08, 0.95, 0.92),
  mesaQuadrada: tampo('mesa', 0.07, 0.07, 0.93, 0.93),
  mesaRedonda: tampo('mesa', 0.04, 0.04, 0.96, 0.96, { redondo: true }),
  // Vem com as 6 cadeiras desenhadas: o tampo é o disco do meio.
  mesaRedondaDeSeis: tampo('mesa', 0.18, 0.18, 0.82, 0.82, { redondo: true }),
  mesaDeFerro: tampo('mesa', 0.04, 0.08, 0.96, 0.92),
  // Os dois bancos presos ficam em cima e embaixo: o tampo é a tábua do meio.
  mesaDePatio: tampo('mesa', 0.04, 0.35, 0.96, 0.69),
  // Entre os dois bancos desenhados; os molhos ficam na ponta de cima.
  mesaDeLanchonete: tampo('mesa', 0.34, 0.26, 0.66, 0.9),
  // O vidro inteiro, menos a beira (28/12/2026).
  mesaDeCentroDeVidro: tampo('aparador', 0.05, 0.08, 0.95, 0.92),
  balcao: tampo('balcao', 0.03, 0.05, 0.97, 0.72),
  // A serra e o cabo da banca ocupam do meio para a direita; na B, o esquadro e a tábua.
  bancaDeCarpinteiro: tampo('bancada', 0.03, 0.07, 0.35, 0.74),
  bancaDeCarpinteiroB: tampo('bancada', 0.03, 0.07, 0.24, 0.74),
  // Os aparelhos embutidos enchem o fundo; a faixa da frente é a tábua do operador (29/12/2026).
  bancadaDeRadio: tampo('bancada', 0.03, 0.42, 0.97, 0.97),
  // A tábua de cima e um dedo da frente: o que está em pé nela cobre a ponta das lombadas e dos potes.
  estanteDeLivros: tampo('estante', 0.03, 0.02, 0.97, 0.66, { jaTem: { x1: 0.17, y1: 0.12, x2: 0.3, y2: 0.44 } }),
  prateleiraDeDeposito: tampo('estante', 0.03, 0.02, 0.97, 0.56),
  estanteModerna: tampo('estante', 0.03, 0.02, 0.97, 0.68),
  armario: tampo('estante', 0.05, 0.03, 0.95, 0.66),
  guardaRoupa: tampo('aparador', 0.04, 0.04, 0.96, 0.62),
  aparador: tampo('aparador', 0.03, 0.05, 0.97, 0.74),
  // O vaso já desenhado fica no canto esquerdo; a toalha, do meio para a direita.
  armarioDeBanheiro: tampo('aparador', 0.3, 0.08, 0.95, 0.92),
  prateleiraDeToalhas: tampo('aparador', 0.05, 0.08, 0.42, 0.92),
  caixa: tampo('baixo', 0.1, 0.1, 0.9, 0.9),
  barril: tampo('baixo', 0.12, 0.12, 0.88, 0.88, { redondo: true }),
}

/**
 * Os móveis de tampo que JÁ VÊM com coisas em cima no próprio desenho (os pratos da mesa de banquete, as ferramentas da
 * bancada, o livro da escrivaninha): pôr outra por cima taparia o que está desenhado.
 */
const JA_VEM_CHEIO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'mesaDeBanquete', 'mesaDeCaixote', 'mesaDeCentro', 'mesaDeCorte', 'mesaComTapete', 'mesinhaDeCela', 'mesaDoCarcereiro', 'barrilMesa',
  'mesaDeGuerra', 'reservadoMedieval', 'escrivaninha', 'escrivaninhaAlta', 'penteadeiraComBanquinho', 'mesaDeJogo', 'mesaComComputador',
  'mesaDeQuedaDeBraco', 'mesinhaComAbajur', 'mesaDeBanhoDoBebe', 'criadoMudo', 'criadoMudoModerno', 'criadoMudoModernoEspelhado',
  'balcaoDeTaverna', 'balcaoVitrine', 'balcaoVitrineB', 'bancadaDeFerramentas', 'bancadaModular', 'bancadaModularB', 'bancadaDeCanto',
  'estanteDePocoes', 'estanteDeAdega', 'prateleiraDeGarrafas', 'prateleiraDePotes', 'prateleiraDeFrascos', 'nichoDeCopos',
  'gaveteiroDeBoticario', 'armarioVitrine', 'armarioDeFerro', 'aparadorDeBaixela', 'comoda', 'comodaComEspelho', 'tvComRack', 'altar',
  'altarRedondo', 'lavatorioComJarro', 'pedestalComLivro', 'mesaDeEscritorio', 'mesaDeInterrogatorio', 'balcaoDeAtendimento', 'gaveteiroDeArquivo',
  'armarioDeEvidencias', 'balcaoComCaixa', 'mesaDeCirurgia', 'carrinhoDeEmergencia', 'armarioDeRemedios',
  'mesaDeLuz', 'estanteDeReagentes', 'armarioDeInflamaveis', 'mesaDeMapas', 'consoleDeControle', 'mesaDeComando', 'bancadaDeInventor', 'estanteDeRolos',
])

/** O tampo livre do móvel, ou `undefined` (não tem tampo, ou já vem com coisas desenhadas). */
export const tampoDe = (peca: Pick<PecaPosta, 'tipo'>): Tampo | undefined => TAMPOS[peca.tipo]

/** O móvel é mesa, estante, bancada ou balcão, livre ou já cheio. A caixa e o barril não contam. */
export const ehMovelDeApoio = (tipo: TipoMobilia): boolean => JA_VEM_CHEIO.has(tipo) || (TAMPOS[tipo] !== undefined && TAMPOS[tipo].jeito !== 'baixo')

/** O tampo no mundo: o centro, o giro do móvel e os meios lados, em px. */
export interface TampoNoMundo {
  readonly jeito: JeitoDoTampo
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly meioLargura: number
  readonly meiaAltura: number
  readonly redondo: boolean
  /** O que o desenho já tem ali, no mundo. */
  readonly jaTem: readonly RetanguloGirado[]
}

/** Do quadro do tampo (centro na origem, sem giro) para o mundo. */
export function doTampoAoMundo(t: Pick<TampoNoMundo, 'x' | 'y' | 'giro'>, p: RegionPoint): RegionPoint {
  const a = (t.giro * Math.PI) / 180
  return { x: t.x + p.x * Math.cos(a) - p.y * Math.sin(a), y: t.y + p.x * Math.sin(a) + p.y * Math.cos(a) }
}

/** Do mundo para o quadro do tampo. */
export function doMundoAoTampo(t: Pick<TampoNoMundo, 'x' | 'y' | 'giro'>, p: RegionPoint): RegionPoint {
  const a = (-t.giro * Math.PI) / 180
  const dx = p.x - t.x
  const dy = p.y - t.y
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) }
}

/** O tampo livre da peça posta, no mundo. */
export function tampoNoMundo(peca: Pick<PecaPosta, 'tipo' | 'x' | 'y' | 'giro' | 'largura' | 'altura'>): TampoNoMundo | null {
  const t = tampoDe(peca)
  if (t === undefined) return null
  const noMundo = (r: Pick<Tampo, 'x1' | 'y1' | 'x2' | 'y2'>): RetanguloGirado => ({
    ...doTampoAoMundo(peca, { x: ((r.x1 + r.x2) / 2 - 0.5) * peca.largura, y: ((r.y1 + r.y2) / 2 - 0.5) * peca.altura }),
    largura: (r.x2 - r.x1) * peca.largura,
    altura: (r.y2 - r.y1) * peca.altura,
    giro: peca.giro,
  })
  const livre = noMundo(t)
  return { jeito: t.jeito, x: livre.x, y: livre.y, giro: peca.giro, meioLargura: livre.largura / 2, meiaAltura: livre.altura / 2, redondo: t.redondo === true, jaTem: t.jaTem === undefined ? [] : [noMundo(t.jaTem)] }
}

/** O móvel inteiro, de beira a beira, no lugar do tampo livre: para a peça tão funda quanto ele. */
export function tampoInteiro(peca: Pick<PecaPosta, 'tipo' | 'x' | 'y' | 'giro' | 'largura' | 'altura'>): TampoNoMundo | null {
  const tampo = tampoNoMundo(peca)
  return tampo === null ? null : { ...tampo, x: peca.x, y: peca.y, meioLargura: peca.largura / 2, meiaAltura: peca.altura / 2 }
}

/** Folga de conta, em px: a beira em cima da beira conta como dentro. */
const EPS = 1e-6

/** A peça inteira em cima do tampo: os quatro cantos dela, girados, dentro dele. */
export function dentroDoTampo(t: TampoNoMundo, r: RetanguloGirado): boolean {
  return cantosDoRetangulo(r).every((canto) => {
    const p = doMundoAoTampo(t, canto)
    if (t.redondo) return (p.x / t.meioLargura) ** 2 + (p.y / t.meiaAltura) ** 2 <= 1 + EPS
    return Math.abs(p.x) <= t.meioLargura + EPS && Math.abs(p.y) <= t.meiaAltura + EPS
  })
}

/** O ponto cai na pegada girada da peça (a do catálogo, não só o tampo). */
export function naPegada(peca: Pick<PecaPosta, 'x' | 'y' | 'giro' | 'largura' | 'altura'>, ponto: RegionPoint): boolean {
  const p = doMundoAoTampo(peca, ponto)
  return Math.abs(p.x) <= peca.largura / 2 + EPS && Math.abs(p.y) <= peca.altura / 2 + EPS
}

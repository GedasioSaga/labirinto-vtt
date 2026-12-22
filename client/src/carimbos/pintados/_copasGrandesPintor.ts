/**
 * O PINTOR DA COPA GRANDE (não é carimbo): a ordem das camadas, a mesma na verde e na nevada. Vai de cima para baixo: a
 * neve, a massa de folhas, as que sobram na beira, os galhos e o escuro de trás.
 */
import { misturar, type Rgb } from '../../texturas/ruido'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { galhada, texturaDaCasca, type CoresDaCasca } from './_copasAbertasGalhos'
import { crescerArvore, type Arvore, type FolhaPosta, type Plano } from './_copasGrandes'
import type { PlacasDeNeve } from './_copasGrandesNeve'
import { escondida, pecaDaTela, pintarFolha, pintarMancha, pintarPeca, sombrear, sombrearForma, type PinturaNaTela, type SombraNaTela, type Tela } from './_copasGrandesTela'
import { tomDaEscada } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

export interface CoresDaCopaGrande {
  /** As folhas da massa, da que está no vinco à que pega sol em cheio. */
  readonly escada: readonly Rgb[]
  /** O tom diferente de umas poucas folhas no sol. */
  readonly quente: Rgb
  /** As folhas do andar do fundo, as que sobram na beira: da mais escura à mais clara. */
  readonly beira: readonly [Rgb, Rgb]
  /** O escuro atrás delas: o do rasgo e o que fecha a massa. */
  readonly fundo: Rgb
  readonly casca: CoresDaCasca
  /** O chão embaixo da copa, no vão. */
  readonly vao: Rgb
}

export interface CopaGrande {
  /** Em px do motor (56 por casa): a ponta da folha mais comprida encosta nele. */
  readonly raio: number
  readonly cores: CoresDaCopaGrande
  readonly plano: Plano
  readonly espelho?: boolean
  readonly neve?: (arvore: Arvore, semente: number, giro: number) => PlacasDeNeve
}

/** A folha da massa é calma; a do sol tem mais dobra e mais sombra. */
const DA_MASSA: PinturaNaTela = { bisel: 1.3, contorno: 0.1, dobra: 0.055, nervura: 0.03, pe: 0.13 }
const DO_SOL: PinturaNaTela = { bisel: 1.2, contorno: 0.13, dobra: 0.08, nervura: 0.05, pe: 0.13 }
const DO_FUNDO: PinturaNaTela = { bisel: 1.2, contorno: 0.12, dobra: 0.06, nervura: 0.03, pe: 0.12 }
const SOMBRA_DA_MASSA: SombraNaTela = { dist: 2, forca: 0.2, suave: 1.5 }
const SOMBRA_DO_SOL: SombraNaTela = { dist: 3, forca: 0.26, suave: 1.9 }
/** A sombra larga de um lóbulo no de baixo: a soma das sombras das folhas da beira dele. */
const SOMBRA_DO_LOBULO: SombraNaTela = { dist: 9, forca: 0.19, suave: 5 }
const SOMBRA_DA_NEVE: SombraNaTela = { dist: 4, forca: 0.34, suave: 2.4 }
/** O tom da folha mais clara do andar do fundo, em degraus da escada. */
const TOM_DA_BEIRA = 1.1
/** Uma em cada tantas folhas no sol é amarelada. */
const UMA_QUENTE_EM = 6

/** Põe as folhas, da última da lista (a de cima) à primeira. */
function porFolhas(tela: Tela, folhas: readonly FolhaPosta[], cor: (f: FolhaPosta) => Rgb, como: (f: FolhaPosta) => PinturaNaTela, sombra: (f: FolhaPosta) => SombraNaTela): void {
  for (let i = folhas.length - 1; i >= 0; i -= 1) {
    const f = folhas[i]
    if (escondida(tela, f.folha)) continue
    pintarFolha(tela, f.folha, cor(f), como(f))
    sombrear(tela, f.folha, sombra(f))
  }
}

function pintarArvore(c: ContextoDoCarimbo, tela: Tela, arvore: Arvore, cores: CoresDaCopaGrande, neve: PlacasDeNeve | undefined): void {
  const daMassa = (f: FolhaPosta): Rgb => {
    const tom = tomDaEscada(cores.escada, f.tom)
    return f.noSol && f.semente % UMA_QUENTE_EM === 0 ? misturar(tom, cores.quente, 0.5) : tom
  }
  const daBeira = (f: FolhaPosta): Rgb => misturar(cores.beira[0], cores.beira[1], f.tom / TOM_DA_BEIRA)
  if (neve !== undefined) {
    porFolhas(tela, neve.furam, daMassa, () => DA_MASSA, () => SOMBRA_DA_MASSA)
    pintarPeca(tela, c.peca(neve.forma, { classe: 'liso', rgb: [0, 0, 0] }, { bisel: 0, contorno: 0.08, textura: neve.textura }))
    sombrearForma(tela, neve.forma, SOMBRA_DA_NEVE)
  }
  for (const folhas of [...arvore.daMassa].reverse()) {
    porFolhas(tela, folhas, daMassa, (f) => (f.noSol ? DO_SOL : DA_MASSA), (f) => (f.noSol ? SOMBRA_DO_SOL : SOMBRA_DA_MASSA))
    for (const f of folhas) if (f.naBeira) sombrear(tela, f.folha, SOMBRA_DO_LOBULO)
  }
  porFolhas(tela, arvore.doFundo, daBeira, () => DO_FUNDO, () => SOMBRA_DA_MASSA)
  if (arvore.galhos.length > 0) {
    const { forma, perto } = galhada(arvore.galhos)
    pintarPeca(tela, c.peca(forma, { classe: 'liso', rgb: cores.casca.meio }, { bisel: 1.6, contorno: 0.26, textura: texturaDaCasca(perto, cores.casca, arvore.tronco) }))
  }
  porFolhas(tela, arvore.sobOsGalhos, daBeira, () => DO_FUNDO, () => SOMBRA_DA_MASSA)
  // O escuro que fecha a massa: um círculo por lóbulo, outros no rasgo e um pingo no pé de cada folha da beira, para ela não furar.
  for (const l of arvore.lobulos) pintarMancha(tela, l.x, l.y, l.raio * 0.94, cores.fundo, 1, 1.5)
  for (const { folha } of arvore.doFundo) pintarMancha(tela, folha.x - Math.cos(folha.rumo) * 2, folha.y - Math.sin(folha.rumo) * 2, 7, cores.fundo, 1, 1.5)
  for (const { pontos, largo } of arvore.rasgos) for (const [x, y] of pontos) pintarMancha(tela, x, y, largo * 1.5, cores.fundo, 1, 1.5)
  const { vao } = arvore
  if (vao !== undefined) pintarMancha(tela, vao.em[0], vao.em[1], vao.raio, cores.vao, 0.42, vao.raio * vao.suave)
}

/** Monta a copa numa peça só da cena. */
export function porCopaGrande(c: ContextoDoCarimbo, cena: Cena, copa: CopaGrande): void {
  const arvore = crescerArvore(copa.plano, c.semente, c.giro, copa.raio, copa.espelho)
  const neve = copa.neve?.(arvore, c.semente, c.giro)
  cena.partes.push(pecaDaTela(c, copa.raio, 1, (tela) => pintarArvore(c, tela, arvore, copa.cores, neve)))
}

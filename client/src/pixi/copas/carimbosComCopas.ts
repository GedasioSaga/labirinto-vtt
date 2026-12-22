import { AlphaFilter, Container } from 'pixi.js'
import { estaNoAr } from '../../regras/carimbosDeCima'
import { ehCopa, fichasSobAsCopas } from '../../regras/copas'
import type { Carimbo, RegionPoint } from '../../types/map'
import type { CoberturasDoMapa } from '../../types/mapa/coberturas'
import { createCarimbosRenderer, type CarimbosRenderer, type EntradaDosCarimbos, type OpcoesDosCarimbos } from '../drawCarimbos'
import { criarClareiras } from './clareiras'

export interface EntradaComCopas extends EntradaDosCarimbos {
  /** `MapData.coberturas.copa`. Ausente ou desligada = todo carimbo no chão, como antes. */
  copa?: CoberturasDoMapa['copa']
}

export interface OpcoesDasCopas extends OpcoesDosCarimbos {
  /** Onde a ficha está desenhada agora: a clareira acompanha o deslize. Ausente = o ponto dado em `abrir`. */
  ondeEstaAFicha?: (tokenId: string) => RegionPoint | null
  /** Avisado quando passa a haver copa ou algo no ar (ou nada): o jogador esconde junto o contêiner com a máscara do conhecido. */
  aoMudarAsCopas?: (visivel: boolean) => void
}

/** Quem pode abrir clareira: a ficha e o ponto dela no mapa. */
export interface FichaQueAbre {
  readonly id: string
  readonly x: number
  readonly y: number
}

export interface CarimbosComCopas extends Omit<CarimbosRenderer, 'atualizar'> {
  /** As copas e o que está no ar, acima dos móveis e das paredes. Escondido enquanto não há nenhum. */
  readonly copas: Container
  atualizar: (entrada: EntradaComCopas | null) => void
  /** As fichas que podem abrir clareira. `visao` (jogador) limita o furo ao que ela enxerga. Lista vazia = copa inteira, na hora (a foto do mapa). */
  abrir: (fichas: readonly FichaQueAbre[], visao?: readonly (readonly RegionPoint[])[]) => void
}

/** Do lado da casa: o corpo da ficha que já encosta na folhagem abre a copa antes de o meio dela entrar. */
const FOLGA_DA_FICHA = 0.3
/** Com menos falta que isto, a copa está cheia: o filtro (uma passada de tela a mais por quadro) fica desligado. */
const CHEIA = 0.999

/**
 * OS CARIMBOS E AS COPAS (22/12/2026, item 20): o desenhista de sempre, mais a camada em que a copa da árvore cobre o que
 * está embaixo e abre em volta da ficha.
 *
 * São três desenhistas. O do chão recebe todos (das copas ficam a sombra e um corpo fraco, `fantasmas`); o de cima, só
 * as copas, sem sombra. Força e clareira valem para o conjunto das copas de uma vez: sem o filtro em volta, uma copa a
 * 60% por cima de outra ficaria mais forte no cruzamento, e o vão apagaria o mapa inteiro em vez da folhagem. O terceiro
 * é o do que está no ar (`estaNoAr`): mora na mesma faixa, mas fora do filtro, porque a nuvem não abre em volta de ninguém.
 */
export function createCarimbosComCopas(opcoes: OpcoesDasCopas = {}): CarimbosComCopas {
  const { ondeEstaAFicha, aoMudarAsCopas, ...doChao } = opcoes
  let temCopa = false
  let temNoAr = false
  let haviaNoAr = false
  let temPrevia = false
  let forca = 1
  let cena: string | null = null
  let raioDaClareira = 0
  let folga = 0
  /** As copas de agora; vazia com a copa desligada. */
  let arvores: readonly Carimbo[] = []
  let ligada = false
  let fichas: readonly FichaQueAbre[] = []
  let visao: readonly (readonly RegionPoint[])[] | undefined

  const base = createCarimbosRenderer(doChao)
  const { ladoDaArte, texelsDoPedaco, assar, pintarPedaco, movimento } = opcoes
  const deCima = { ladoDaArte, texelsDoPedaco, assar, pintarPedaco, movimento }
  const cima = createCarimbosRenderer({
    ...deCima,
    aoMudarVisibilidade: (visivel) => {
      temCopa = visivel
      mostrarOuEsconder()
    },
  })
  const ar = createCarimbosRenderer({
    ...deCima,
    aoMudarVisibilidade: (visivel) => {
      temNoAr = visivel
      mostrarOuEsconder()
    },
  })
  const clareiras = criarClareiras({ ondeEstaAFicha, movimento })
  const filtro = new AlphaFilter({ alpha: 1, resolution: 'inherit' })
  filtro.enabled = false
  const palco = new Container()
  palco.addChild(cima.camada, clareiras.camada)
  palco.filters = [filtro]
  const copas = new Container()
  copas.label = 'copas'
  copas.eventMode = 'none'
  copas.interactiveChildren = false
  copas.visible = false
  copas.addChild(palco, ar.camada)

  function mostrarOuEsconder(): void {
    const agora = temCopa || temNoAr || temPrevia
    if (copas.visible === agora) return
    copas.visible = agora
    aoMudarAsCopas?.(agora)
  }

  // "Copas transparentes" e a camada esmaecida põem a opacidade no contêiner de fora, e ela desceria árvore por árvore.
  // Aqui ela sai dos filhos e entra no filtro, junto com a força.
  copas.onRender = () => {
    const deFora = copas.alpha
    const total = forca * deFora
    filtro.enabled = total < CHEIA || clareiras.abertas()
    filtro.alpha = total
    palco.alpha = filtro.enabled && deFora > 0 ? 1 / deFora : 1
  }

  function reabrir(): void {
    if (fichas.length === 0) return clareiras.esconder()
    clareiras.definir({ alvos: fichasSobAsCopas(fichas, arvores, folga), raio: raioDaClareira, visao })
  }

  return {
    ...base,
    copas,
    atualizar(toda) {
      const noAr = (toda?.carimbos ?? []).filter((c) => estaNoAr(c.tipo))
      if (toda !== null && noAr.length > 0) ar.atualizar({ ...toda, carimbos: noAr, sombras: false })
      // Só ao esvaziar: o `null` leva junto a prévia do spray que estiver aberta.
      else if (haviaNoAr) ar.atualizar(null)
      haviaNoAr = noAr.length > 0
      const entrada = toda === null || noAr.length === 0 ? toda : { ...toda, carimbos: toda.carimbos?.filter((c) => !estaNoAr(c.tipo)) }
      const copa = entrada?.copa
      ligada = copa?.ligada === true
      const antes = arvores
      arvores = ligada ? (entrada?.carimbos ?? []).filter(ehCopa) : []
      if (entrada === null || copa === undefined || arvores.length === 0) {
        base.atualizar(entrada)
        // Mapa sem copa ligada não paga nada pelo segundo desenhista.
        if (antes.length > 0) cima.atualizar(null)
      } else {
        base.atualizar({ ...entrada, fantasmas: new Set(arvores.map((c) => c.id)) })
        cima.atualizar({ ...entrada, carimbos: arvores, sombras: false })
        forca = copa.forca / 100
        folga = FOLGA_DA_FICHA * entrada.mapa.grid
        raioDaClareira = copa.clareira * entrada.mapa.grid
      }
      if ((entrada?.cena ?? null) !== cena) {
        cena = entrada?.cena ?? null
        // As fichas da cena anterior não abrem nada nesta: quem chama manda as novas em seguida.
        fichas = []
        clareiras.esquecer()
      } else if (antes.length > 0 || arvores.length > 0) reabrir()
    },
    abrir(novas, novaVisao) {
      fichas = novas
      visao = novaVisao
      reabrir()
    },
    // A árvore do spray já nasce por cima das outras, como vai ficar; a nuvem e o facho, por cima de tudo.
    mostrarPrevia(novos, apagando, importados) {
      const noAr = novos.filter((c) => estaNoAr(c.tipo))
      const copasNovas = ligada ? novos.filter((c) => !estaNoAr(c.tipo) && ehCopa(c)) : []
      const emCima = new Set([...noAr, ...copasNovas])
      base.mostrarPrevia(emCima.size === 0 ? novos : novos.filter((c) => !emCima.has(c)), apagando, importados)
      cima.mostrarPrevia(copasNovas, apagando, importados)
      ar.mostrarPrevia(noAr, apagando, importados)
      temPrevia = emCima.size > 0
      mostrarOuEsconder()
    },
    limparPrevia() {
      base.limparPrevia()
      cima.limparPrevia()
      ar.limparPrevia()
      temPrevia = false
      mostrarOuEsconder()
    },
    destruir() {
      copas.onRender = null
      clareiras.destruir()
      base.destruir()
      cima.destruir()
      ar.destruir()
      filtro.destroy()
      copas.destroy({ children: true })
    },
  }
}

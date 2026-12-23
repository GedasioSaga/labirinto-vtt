/**
 * A SOMBRA DO CHÃO (22/12/2026, itens 1 e 2): a faixa do pé e a sombra que o sol joga, cada uma com os blocos dela
 * (`blocosDaSombra.ts`) e as mesmas peças. A mesma peça serve ao editor, à tela da jogadora e à imagem exportada.
 *
 * O SOL QUE MUDA: a sombra nova é pintada inteira por trás, e só então as duas se cruzam. Trocar bloco a bloco mostraria
 * o mapa em retalhos, metade com o sol da manhã. O sol que muda de novo no meio (o controle arrastado, a hora que corre)
 * espera a vez: a que está quase pronta sempre chega à tela.
 */
import { Container } from 'pixi.js'
import { mesmoSol, type SolDaCena } from '../../regras/sombra/sol'
import type { Prop, Wall } from '../../types/map'
import type { Vista } from '../mapaDeLuz'
import { criarBlocosDaSombra, type BlocosDaSombra, type CenaDosBlocos } from './blocosDaSombra'
import type { LugaresDaCena } from './lugarDaPeca'
import type { MedidasDasSombras } from './medidas'
import { carregarSilhuetas, criarLeitorDasPecas, tracoDaCena, type PecasDaCena } from './pecasDaSombra'
import type { TelhadoNaCena } from './telhadosDaCena'

/** Quanto a sombra de antes e a nova levam para se cruzar. */
const CRUZAMENTO_MS = 260
/** Sobrou menos que isto do quadro: o sol espera o próximo. */
const SOBRA_MINIMA_MS = 1

export interface CenaDoChao {
  /** Mudou = outro mapa ou outro piso: nada se aproveita. */
  readonly chave: string
  readonly paredes: readonly Wall[]
  readonly objetos: readonly Prop[]
  /** As casas com telhado (`telhadosDaCena`); a mesma referência enquanto nada muda. */
  readonly telhados: readonly TelhadoNaCena[]
  /** A altura de cada um na pilha de camadas; a mesma referência enquanto nada muda. */
  readonly lugares: LugaresDaCena
  readonly grid: number
  /** Em casas. */
  readonly larguraDoMapa: number
  readonly alturaDoMapa: number
  /** A largura da faixa, em casas, e a força, de 0 a 1. */
  readonly pe: { readonly largura: number; readonly forca: number }
  /** `null` = sem sol. */
  readonly sol: SolDaCena | null
}

export interface SombraDoChao {
  readonly no: Container
  readonly noTapete: Container
  readonly deBaixo: Container
  /** Troca a cena; barato quando nada mudou (compara as listas pela referência). `null` = sem sombra. */
  definir(cena: CenaDoChao | null): void
  /** Pinta o que falta à vista até gastar `orcamentoMs`. `true` = ficou coisa para o próximo quadro. */
  pintar(vista: Vista, orcamentoMs: number): boolean
  /** Algum tapete à vista recebe sombra? Sem ele, `noTapete` não precisa estar em cena. */
  temTapete(): boolean
  destruir(): void
}

interface CamadaDoSol {
  sol: SolDaCena
  readonly blocos: BlocosDaSombra
}

interface PecasLidas {
  readonly cena: CenaDoChao
  readonly traco: string
  readonly pecas: PecasDaCena
}

/** Os mesmos blocos servem? A força é só a opacidade. */
const mesmosBlocos = (a: SolDaCena, b: SolDaCena): boolean => mesmoSol(a, { ...b, forca: a.forca })

export function criarSombraDoChao(ctx: { readonly pedir: () => void; readonly medidas: MedidasDasSombras; readonly aoMedir?: () => void }): SombraDoChao {
  const grupo = (nome: string): Container => {
    const no = new Container()
    no.label = nome
    no.eventMode = 'none'
    no.interactiveChildren = false
    return no
  }
  const saidas = { no: grupo('sombraDoChao'), noTapete: grupo('sombraDoChaoNoTapete'), deBaixo: grupo('sombraDoChaoDeBaixo') }

  function novosBlocos(nome: string): BlocosDaSombra {
    const blocos = criarBlocosDaSombra(nome, ctx)
    saidas.no.addChild(blocos.no)
    saidas.noTapete.addChild(blocos.noTapete)
    saidas.deBaixo.addChild(blocos.deBaixo)
    return blocos
  }

  const doPe = novosBlocos('sombraDoPe')
  let doSol: CamadaDoSol | null = null
  /** A que está sendo pintada por trás, ou já cruzando com a de antes. */
  let proximo: CamadaDoSol | null = null
  let cruzandoDesde: number | null = null
  let ler = criarLeitorDasPecas()
  let lidas: PecasLidas | null = null

  function lerPecas(cena: CenaDoChao): PecasLidas {
    const traco = tracoDaCena(cena.grid)
    const mesma = lidas !== null && lidas.traco === traco && lidas.cena.chave === cena.chave && lidas.cena.grid === cena.grid
    if (lidas !== null && mesma && lidas.cena.paredes === cena.paredes && lidas.cena.objetos === cena.objetos && lidas.cena.telhados === cena.telhados && lidas.cena.lugares === cena.lugares) return lidas
    // O contorno guardado é do desenho de antes: o mesmo móvel sai noutro com o estilo trocado.
    if (lidas !== null && lidas.traco !== traco) ler = criarLeitorDasPecas()
    return { cena, traco, pecas: ler(cena.paredes, cena.objetos, cena.telhados, cena.grid, cena.lugares) }
  }

  function largarOSol(): void {
    doSol?.blocos.destruir()
    proximo?.blocos.destruir()
    doSol = null
    proximo = null
    cruzandoDesde = null
  }

  function definirOSol(sol: SolDaCena | null): void {
    if (sol === null || sol.forca <= 0 || sol.comprimento <= 0) {
      largarOSol()
      return
    }
    if (doSol === null) doSol = { sol, blocos: novosBlocos('sombraDoSol') }
    else if (proximo !== null && mesmosBlocos(proximo.sol, sol)) proximo.sol = sol
    else if (mesmosBlocos(doSol.sol, sol)) {
      doSol.sol = sol
      // Voltou ao de antes antes de a outra aparecer: ela não é mais precisa.
      if (proximo !== null && cruzandoDesde === null) {
        proximo.blocos.destruir()
        proximo = null
      }
    } else if (proximo === null) {
      proximo = { sol, blocos: novosBlocos('sombraDoSol') }
      proximo.blocos.esmaecer(0)
    }
  }

  /** O cruzamento das duas. `true` = ainda anda. */
  function cruzar(): boolean {
    if (doSol === null || proximo === null || cruzandoDesde === null) return false
    const t = Math.min(1, (performance.now() - cruzandoDesde) / CRUZAMENTO_MS)
    const quanto = t * t * (3 - 2 * t)
    proximo.blocos.esmaecer(quanto)
    doSol.blocos.esmaecer(1 - quanto)
    if (t < 1) return true
    doSol.blocos.destruir()
    doSol = proximo
    proximo = null
    cruzandoDesde = null
    // Mais um quadro: o sol pode ter mudado de novo enquanto elas se cruzavam.
    return true
  }

  function pintarOSol(vista: Vista, orcamentoMs: number): boolean {
    if (doSol === null) return false
    const inicio = performance.now()
    let faltou = doSol.blocos.pintar(vista, orcamentoMs)
    if (proximo !== null) {
      const sobra = orcamentoMs - (performance.now() - inicio)
      const falta = sobra <= SOBRA_MINIMA_MS || proximo.blocos.pintar(vista, sobra)
      if (cruzandoDesde === null && !falta) cruzandoDesde = performance.now()
      faltou = true
    }
    return cruzar() || faltou
  }

  return {
    ...saidas,
    definir(cena) {
      if (cena === null) {
        doPe.definir(null)
        largarOSol()
        ler = criarLeitorDasPecas()
        lidas = null
        return
      }
      if (lidas !== null && lidas.cena.chave !== cena.chave) largarOSol()
      lidas = lerPecas(cena)
      const { chave, grid, larguraDoMapa, alturaDoMapa, pe } = cena
      const comum: Omit<CenaDosBlocos, 'traco' | 'forca'> = { chave: `${chave}|${lidas.traco}`, pecas: lidas.pecas, grid, larguraDoMapa, alturaDoMapa }
      doPe.definir({ ...comum, traco: { tipo: 'pe', largura: pe.largura }, forca: pe.forca })
      definirOSol(cena.sol)
      for (const camada of [doSol, proximo]) camada?.blocos.definir({ ...comum, traco: { tipo: 'sol', sol: camada.sol }, forca: camada.sol.forca })
    },
    pintar(vista, orcamentoMs) {
      if (lidas === null) return false
      // Pede o pacote dos móveis só quando há móvel com pé.
      if (lidas.cena.objetos.length > 0) carregarSilhuetas()
      const inicio = performance.now()
      const faltaOPe = doPe.pintar(vista, orcamentoMs)
      const sobra = orcamentoMs - (performance.now() - inicio)
      const faltaOSol = sobra > SOBRA_MINIMA_MS ? pintarOSol(vista, sobra) : doSol !== null
      return faltaOPe || faltaOSol
    },
    temTapete: () => doPe.temTapete() || doSol?.blocos.temTapete() === true || proximo?.blocos.temTapete() === true,
    destruir() {
      doPe.destruir()
      largarOSol()
      for (const no of Object.values(saidas)) if (!no.destroyed) no.destroy({ children: true })
    },
  }
}

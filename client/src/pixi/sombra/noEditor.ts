/**
 * AS SOMBRAS NOVAS NO EDITOR (22/12/2026, itens 1, 2 e 4): a do chão (o pé e o sol, embaixo de carimbo, parede e móvel)
 * e a das fichas, cada uma na sua faixa. A do chão é `sombraDoChao.ts`; aqui se decide de que lista ela sai (o que o mestre
 * vê, ou só o que os jogadores veem na prévia), que sol vale agora e onde a parte dos tapetes e a das peças de camada mais
 * baixa entram.
 */
import { Container, type Application } from 'pixi.js'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { MODELO_PADRAO, type ItemPorTipo } from '../../lib/camadas/padrao'
import { visibleProps, visibleRegions, visibleWalls } from '../../lib/layers'
import { definirSolDaCena } from '../../lib/sombra'
import { solDaCena, type QuandoDoSol } from '../../regras/sombra/sol'
import { paredesComVaoDasPortas } from '../../regras/vaoDaPorta'
import type { MapData, Periodo, Prop, Region, Wall } from '../../types/map'
import type { Vista } from '../mapaDeLuz'
import { criarParesDoEditor } from '../paresDoEditor'
import { criarLugarDeBaixo, lugaresDaCena, NO_EDITOR, type LugaresDaCena } from './lugarDaPeca'
import { novasMedidas, publicarMedidas, type MedidasDasSombras } from './medidas'
import { porNoTapete } from './noTapete'
import { criarGastoDaSombra } from './orcamento'
import { criarSombraDoChao, type CenaDoChao, type SombraDoChao } from './sombraDoChao'
import { telhadosDaCena, type TelhadoNaCena } from './telhadosDaCena'

export interface ContextoDasSombrasNoEditor {
  readonly app: Application
  readonly el: HTMLElement
  /** Pede um quadro (`desenho.pedir`). */
  readonly pedir: () => void
}

export interface QuadroNoEditor {
  /** O do piso em edição (`doPiso`). */
  readonly mapa: MapData
  readonly piso: number
  readonly periodo: Periodo
  /** A hora solar do calendário; ausente = a do período. */
  readonly hora?: number
  readonly comoJogador: boolean
  readonly vista: Vista
}

export interface SombrasNoEditor {
  /** A faixa `sombrasDoChao`. */
  readonly chao: Container
  /** A faixa `sombrasDasFichas`. */
  readonly fichas: Container
  /** De onde vem o invólucro da ficha; ligado depois que o desenhista das fichas nasce. */
  ligarFichas(buscar: (tokenId: string) => Container | null): void
  quadro(entrada: QuadroNoEditor): void
  /** Na hora, para a imagem exportada: ela não passa pelo relógio. `null` volta à cena do mestre. `escala` = px da imagem por px do mundo. */
  desenharJa(mapa: MapData | null, quadro?: { x: number; y: number; width: number; height: number }, escala?: number): void
  readonly medidas: MedidasDasSombras
  destruir(): void
}

/**
 * Imagem com a casa menor que isto, em px (a miniatura de um mapa de mais de 64 casas): sai sem a sombra, que ali teria
 * 1 ou 2 px. Pintada na hora e no mapa inteiro, ela parava o app do mestre de 2 a 4 s por miniatura (24/12/2026).
 */
const CASA_SEM_SOMBRA_NA_IMAGEM = 8

/** Uma camada das sombras: sem clique, e escondida enquanto não tem nada (máscara à vista paga o stencil a cada quadro). */
export function camadaDeSombra(nome: string): Container {
  const camada = new Container()
  camada.label = nome
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  camada.visible = false
  return camada
}

interface QuemAparece {
  readonly paredes: readonly Wall[]
  readonly objetos: readonly Prop[]
  readonly telhados: readonly TelhadoNaCena[]
  readonly lugares: LugaresDaCena
}

/** As listas de quem aparece, guardadas: filtrar centenas de objetos a cada quadro parado seria à toa. */
function criarFiltro(): (mapa: MapData, comoJogador: boolean) => QuemAparece {
  let antes: (QuemAparece & { chave: readonly unknown[] }) | null = null
  const paresDe = criarParesDoEditor()
  return (mapa, comoJogador) => {
    const chave = [mapa.walls, mapa.props, mapa.regions, mapa.predios, mapa.hiddenLayers, mapa.ocultasDoJogador, mapa.opacidadeDasCamadas, mapa.modeloCamadas, mapa.versaoDasCamadas, comoJogador]
    if (antes !== null && antes.chave.every((v, i) => v === chave[i])) return antes
    const camadas = contextoDeCamadas(mapa)
    const aparece = <K extends 'parede' | 'objeto'>(tipo: K, item: ItemPorTipo[K]): boolean =>
      camadas.alfa(camadas.camadaDe(tipo, item)) > 0 && (!comoJogador || camadas.jogadorVeItem(tipo, item))
    const paredes = visibleWalls(paredesComVaoDasPortas(mapa.walls), mapa).filter((w) => aparece('parede', w))
    // O objeto secreto sai como fantasma no editor, e fantasma não tem pé; para os jogadores ele nem existe.
    const objetos = visibleProps(mapa.props, mapa).filter((p) => p.secret !== true && aparece('objeto', p))
    // O telhado que o mestre escondeu, ou que os jogadores não veem, não joga sombra; as paredes da casa seguem com a delas.
    const alfaDoTelhado = (r: Region): number => {
      const camada = camadas.camadaDe('telhado', r)
      const some = !camadas.mestreVe(camada) || (comoJogador && (r.secret === true || !camadas.jogadorVeItem('telhado', r)))
      return some ? 0 : camadas.alfa(camada)
    }
    const telhados = telhadosDaCena(visibleRegions(mapa.regions, mapa), mapa.walls, alfaDoTelhado, mapa.predios, mapa.grid)
    const entrada = { modelo: mapa.modeloCamadas ?? MODELO_PADRAO, alfa: camadas.alfa, pares: paresDe(mapa) }
    antes = { chave, paredes, objetos, telhados, lugares: lugaresDaCena(NO_EDITOR, entrada, camadas.camadaDe, paredes, objetos) }
    return antes
  }
}

export function criarSombrasNoEditor(ctx: ContextoDasSombrasNoEditor): SombrasNoEditor {
  const chao = camadaDeSombra('sombrasDoChao')
  const fichas = camadaDeSombra('sombrasDasFichas')
  const medidas = novasMedidas()
  const gastar = criarGastoDaSombra()
  const filtrar = criarFiltro()
  const doPalco = criarSombraDoChao({ pedir: ctx.pedir, medidas, aoMedir: () => publicarMedidas(ctx.el, medidas) })
  chao.addChild(doPalco.no)
  const lugarDeBaixo = criarLugarDeBaixo(chao)
  let daImagem: SombraDoChao | null = null
  /** A hora do último quadro: a imagem exportada sai com o sol que está na tela. */
  let agora: QuandoDoSol = { periodo: 'dia' }

  function cenaDe(mapa: MapData, piso: number, comoJogador: boolean): CenaDoChao | null {
    if (mapa.sombras?.ligado !== true) return null
    const { paredes, objetos, telhados, lugares } = filtrar(mapa, comoJogador)
    return { chave: `${mapa.id}|${piso}`, paredes, objetos, telhados, lugares, grid: mapa.grid, larguraDoMapa: mapa.width, alturaDoMapa: mapa.height, pe: mapa.sombras.pe, sol: solDaCena(mapa.sombras, agora) }
  }

  function largarImagem(): void {
    daImagem?.destruir()
    daImagem = null
    doPalco.no.visible = true
    doPalco.noTapete.visible = true
    doPalco.deBaixo.visible = true
  }

  return {
    chao,
    fichas,
    ligarFichas: () => undefined,
    quadro({ mapa, piso, periodo, hora, comoJogador, vista }) {
      agora = { periodo, hora }
      const cena = cenaDe(mapa, piso, comoJogador)
      // O carimbo, que tem a sombra dele, segue o mesmo sol.
      definirSolDaCena(cena === null ? null : cena.sol)
      doPalco.definir(cena)
      chao.visible = cena !== null
      lugarDeBaixo.por(doPalco.deBaixo, chao.parent, cena === null ? null : cena.lugares)
      if (cena === null) {
        porNoTapete(chao.parent, doPalco, false)
        return
      }
      if (gastar((ms) => doPalco.pintar(vista, ms))) ctx.pedir()
      porNoTapete(chao.parent, doPalco, doPalco.temTapete())
    },
    desenharJa(mapa, quadro, escala = 1) {
      largarImagem()
      if (mapa === null) return
      // O mapa da imagem já vem filtrado para quem ela é (`mapForImageExport`).
      const cena = cenaDe(mapa, 0, false)
      doPalco.no.visible = false
      doPalco.noTapete.visible = false
      doPalco.deBaixo.visible = false
      if (cena === null || quadro === undefined || escala * cena.grid < CASA_SEM_SOMBRA_NA_IMAGEM) return
      const daVez = criarSombraDoChao({ pedir: () => undefined, medidas: novasMedidas() })
      daImagem = daVez
      daVez.definir(cena)
      // Na escala da imagem: a miniatura não precisa da nitidez de perto.
      daVez.pintar({ x: -quadro.x * escala, y: -quadro.y * escala, escala, largura: quadro.width * escala, altura: quadro.height * escala }, Infinity)
      chao.addChild(daVez.no)
      chao.visible = true
      porNoTapete(chao.parent, daVez, daVez.temTapete())
      lugarDeBaixo.por(daVez.deBaixo, chao.parent, cena.lugares)
    },
    medidas,
    destruir() {
      largarImagem()
      doPalco.destruir()
      if (!chao.destroyed) chao.destroy({ children: true })
      if (!fichas.destroyed) fichas.destroy({ children: true })
    },
  }
}

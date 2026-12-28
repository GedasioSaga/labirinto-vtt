/**
 * OS PRÉDIOS NA TELA DA JOGADORA (Cidade viva, A5): o mesmo desenhista do mestre, com o que o recorte dela trouxe. Aqui ninguém abre
 * prédio: quem entra recebe a sala sem o telhado (`lib/nevoa/predioParaJogador.ts`), e o corte é a saída dela da lista. O prédio só
 * fica translúcido por uma ficha que está no pacote; a escondida não o muda, senão ele a entregaria.
 */
import type { Container, Renderer } from 'pixi.js'
import { criarPrediosRenderer, type PredioParaDesenhar, type PrediosRenderer } from '../../pixi/predios/prediosRenderer'
import { prediosParaDesenhar } from '../../pixi/predios/prediosDaCena'
import { subirPara } from '../../pixi/predios/texturasDosPredios'
import type { MovimentoDosTelhados } from '../../pixi/telhadosRenderer'
import { portaCoberta } from '../../regras/predio'
import { type EstadoDoPredio, estadosDosPredios } from '../../regras/predioNaCena'
import type { MapData, Region, Wall } from '../../types/map'
import { EFEITOS_DOS_PREDIOS_PADRAO } from '../../types/mapa/predios'

type MapaDosPredios = Pick<MapData, 'id' | 'grid' | 'walls' | 'predios' | 'epoca'>

export interface PrediosNaCena extends Pick<PrediosRenderer, 'camadaDoTelhado' | 'camadaDaTorre' | 'guardarFoto' | 'destruir'> {
  /** Os prédios destas salas de telhado fechado. Só junta: nada muda na tela. */
  juntar: (mapa: MapaDosPredios, telhados: readonly Region[], camadaDe: (sala: Region) => Container) => PredioParaDesenhar[]
  desenhar: (mapa: MapaDosPredios, lista: PredioParaDesenhar[]) => void
  /** Quem está atrás de quê. Antes das portas sobre o telhado: elas perguntam aqui quem as cobre. */
  ajustar: (mapa: Pick<MapData, 'grid' | 'tokens' | 'predios'>) => void
  /**
   * Um prédio cobre esta porta: a dos fundos dele, sempre, e a de outra casa, enquanto ele está cheio. Translúcido, há uma ficha ali
   * atrás, e quem está na rua dos fundos precisa ver por onde entrar.
   */
  cobreAPorta: (parede: Wall) => boolean
}

const NENHUM: ReadonlySet<string> = new Set()
const SEM_ESTADO: ReadonlyMap<string, EstadoDoPredio> = new Map()

export function criarPrediosNaCena(ctx: { readonly movimento: MovimentoDosTelhados; readonly el: HTMLElement; readonly renderer: Renderer }): PrediosNaCena {
  const { movimento, el } = ctx
  const renderer = criarPrediosRenderer({ movimento, subir: subirPara(ctx.renderer) })
  let desenhados: PredioParaDesenhar[] = []
  let grade = 0
  let estados = SEM_ESTADO
  return {
    camadaDoTelhado: renderer.camadaDoTelhado,
    camadaDaTorre: renderer.camadaDaTorre,
    guardarFoto: renderer.guardarFoto,
    juntar: prediosParaDesenhar,
    desenhar(mapa, lista) {
      desenhados = lista
      grade = mapa.grid
      renderer.desenhar(lista, mapa.id, mapa.grid, mapa.predios)
      // Para o e2e: canvas não é legível pelo DOM.
      el.dataset.predios = String(lista.length)
    },
    ajustar(mapa) {
      if (desenhados.length === 0) return
      estados = estadosDosPredios(
        desenhados.map((d) => d.predio),
        { pontosQueAbrem: [], abertosAMao: NENHUM, fichas: mapa.tokens, todosVelados: false, veuLigado: (mapa.predios?.veu ?? EFEITOS_DOS_PREDIOS_PADRAO.veu).ligado },
        mapa.grid,
      )
      renderer.definirEstados(estados)
      el.dataset.prediosVelados = String([...estados.values()].filter((estado) => estado === 'velado').length)
    },
    cobreAPorta: (parede) =>
      desenhados.some(({ predio }) => {
        const coberta = portaCoberta(predio, parede, grade)
        return coberta === 'fundos' || (coberta === 'atras' && estados.get(predio.salaId) !== 'velado')
      }),
    destruir: renderer.destruir,
  }
}

/** O que faz o desenho dos prédios mudar além do contorno das salas, para a chave de quem repinta. */
export function chaveDosPredios(lista: readonly PredioParaDesenhar[], efeitos: MapData['predios']): unknown {
  if (lista.length === 0) return null
  return [efeitos ?? null, lista.map((d) => [d.predio.salaId, d.material, d.moderna ?? null, d.corDaParede, d.placa, d.predio.andares, d.predio.alturaDoAndar, d.predio.portas.map((p) => [p.aresta, p.deX, p.ateX, p.parede.door?.cor ?? null])])]
}

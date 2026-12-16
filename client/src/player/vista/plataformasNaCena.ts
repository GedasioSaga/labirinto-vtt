import { Container, Graphics, type Ticker } from 'pixi.js'
import { criarDesenhoDasPlataformas } from '../../pixi/plataformasDoMapa'
import { criarFichasNaPlataforma, type FichaNaCena } from '../../pixi/fichasNaPlataforma'
import type { PlataformaVista } from '../../types/mapa/plataformas'

/** A camada das plataformas na cena da jogadora: repinta quando o recorte muda e anima só a viagem. */
export interface PlataformasNaCena {
  /** `fichas`: as do recorte; a que está em cima de uma plataforma que anda vai na pose dela (`pixi/fichasNaPlataforma.ts`). */
  atualizar: (lista: readonly PlataformaVista[] | undefined, grid: number, animar: boolean, fichas?: readonly FichaNaCena[]) => void
}

/** O que a cena empresta para a ficha ir na pose da plataforma: o invólucro de cada ficha e o relógio do desenho. */
export interface FichasDaCena {
  buscar: (tokenId: string) => Container | null
  relogio: Pick<Ticker, 'add' | 'remove'>
}

/**
 * O `inicio` da viagem vem no relógio do mestre: vale se o relógio dela concorda com o dele até aqui (a rede mais a
 * folga, o mesmo número da enchente); mais longe, um dos dois está errado e a viagem conta da chegada da tela.
 */
const RELOGIO_CONFIAVEL_MS = 5_000

/**
 * PLATAFORMAS E ELEVADORES na tela da jogadora (mecânica 3b, `types/mapa/plataformas.ts`), num módulo ao lado do
 * `montarCena.ts` (camada nova não entra dentro dele). Só o que o recorte trouxe (`lib/nevoa/plataformasParaJogador.ts`:
 * a plataforma do piso dela ou o vão, sem as paradas), sob a máscara do conhecido como as poças, com o mesmo desenho
 * do editor (`pixi/plataformasDoMapa.ts`). A viagem conta do instante do mestre; a mesma viagem reenviada (outra
 * mudança do mapa no meio dela) não recomeça. Com movimento reduzido, pula para o fim.
 *
 * Quem chama põe `plataformasMask` e `plataformasContainer` nas faixas de mesmo nome (`FAIXAS_JOGADOR` em
 * `lib/camadas/ordem.ts`) e chama `atualizar` no redesenho. `data-plataformas` e `data-plataforma-andando` no canvas
 * contam as desenhadas e dizem se alguma anda; `data-plataforma-estados` diz, de cada uma, `aqui` ou `vao`.
 */
export function montarPlataformasNaCena(el: HTMLElement, knownMask: Graphics, fichasDaCena: FichasDaCena) {
  const plataformasMask = new Graphics(knownMask.context)
  const plataformasContainer = new Container()
  plataformasContainer.label = 'plataformas'
  plataformasContainer.eventMode = 'none'
  plataformasContainer.interactiveChildren = false
  const corpo = new Graphics()
  plataformasContainer.addChild(corpo)
  plataformasContainer.mask = plataformasMask
  const desenho = criarDesenhoDasPlataformas(corpo, (quantas, andando) => {
    el.dataset.plataformas = String(quantas)
    el.dataset.plataformaAndando = andando ? '1' : '0'
  })
  const naPlataforma = criarFichasNaPlataforma(fichasDaCena)
  plataformasContainer.on('destroyed', () => {
    desenho.destruir()
    naPlataforma.destruir()
  })
  /** O instante do mestre de cada viagem → o instante dela em que a animação começa. */
  const inicios = new Map<number, number>()
  let ultima: readonly PlataformaVista[] | undefined
  /** A última lista no relógio dela (a que o desenho recebeu): a ficha anda no mesmo instante que a plataforma. */
  let ultimaLocal: readonly PlataformaVista[] | undefined
  let ultimaGrade = 0
  let ultimoAnimar: boolean | null = null

  const inicioDela = (inicio: number, agora: number): number => {
    const ja = inicios.get(inicio)
    if (ja !== undefined) return ja
    const dela = Number.isFinite(inicio) && Math.abs(agora - inicio) <= RELOGIO_CONFIAVEL_MS ? inicio : agora
    inicios.set(inicio, dela)
    return dela
  }

  const plataformas: PlataformasNaCena = {
    atualizar(lista, grid, animar, fichas = []) {
      if (lista !== ultima || grid !== ultimaGrade || animar !== ultimoAnimar) repintar(lista, grid, animar)
      naPlataforma.mostrar(ultimaLocal, fichas, animar)
    },
  }

  function repintar(lista: readonly PlataformaVista[] | undefined, grid: number, animar: boolean): void {
    ultima = lista
    ultimaGrade = grid
    ultimoAnimar = animar
    const agora = Date.now()
    const vivas = new Set<number>()
    const local = lista?.map((p) => {
      if (p.viagem === undefined) return p
      vivas.add(p.viagem.inicio)
      return { ...p, viagem: { ...p.viagem, inicio: inicioDela(p.viagem.inicio, agora) } }
    })
    for (const inicio of inicios.keys()) if (!vivas.has(inicio)) inicios.delete(inicio)
    el.dataset.plataformaEstados = (lista ?? []).map((p) => p.estado).join(',')
    ultimaLocal = local
    desenho.mostrar(local, grid, { animar })
  }
  return { plataformasMask, plataformasContainer, plataformas }
}

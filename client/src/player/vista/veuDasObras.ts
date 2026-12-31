import { Container, Graphics } from 'pixi.js'
import { amostrasNosAneis, boxRings, boxTouchesAny } from '../../lib/nevoa/caixas'
import { obrasDoMapa } from '../../regras/cidade/imperio/obrasDePe'
import { dentroDoPredio, type PredioDaObra } from '../../regras/cidade/imperio/tetosDasObras'
import { vistoDeCima, type Pedacos } from '../../regras/cidade/imperio/vistoDeCima'
import { contornoVisto, lugarDaVista } from '../../regras/cidade/modelos'
import type { MapData, RegionPoint } from '../../types/map'
import type { CasaVista, ObraDaCapital } from '../../types/mapa/cidade'

const NENHUMA: ReadonlySet<ObraDaCapital> = new Set()

/**
 * O VÉU DOS MONUMENTOS LEMBRADOS (P57): o mesmo véu das casas (`veuDosTelhados.ts`), no contorno de cada parte. Uma parte fica em cima da
 * outra (o palácio na plataforma dele), e o véu multiplica: por isso cada uma só escurece o pedaço em que é ela a de cima (`vistoDeCima`).
 * O prédio de telhado aberto não tem véu: ali se vê o chão, e o chão já tem a névoa dele.
 */
export interface VeuDasObras {
  readonly no: Container
  /** `jaEsta`: a cena que abre, ou o menos movimento, já nasce no tom certo. */
  atualizar: (map: MapData, visao: RegionPoint[][], abertos: readonly PredioDaObra[], cor: number, jaEsta: boolean) => void
  destruir: () => void
}

const contornos = new WeakMap<CasaVista, { readonly grade: number; readonly pontos: ReturnType<typeof contornoVisto> }>()
/** Guardado por parte: a visão muda a cada passo, e o contorno não. */
function contornoDaParte(parte: CasaVista, grade: number): ReturnType<typeof contornoVisto> {
  const antes = contornos.get(parte)
  if (antes !== undefined && antes.grade === grade) return antes.pontos
  const pontos = contornoVisto(lugarDaVista(parte), grade)
  contornos.set(parte, { grade, pontos })
  return pontos
}

/** As partes que ela só lembra: nenhum ponto do contorno à vista, pela régua do recorte, e o telhado fechado. */
export function obrasSoLembradas(map: MapData, visao: RegionPoint[][], abertos: readonly PredioDaObra[]): ReadonlySet<ObraDaCapital> {
  const aneis = boxRings(visao)
  const grade = map.gradeDasCasas ?? map.grid
  return new Set((map.casasVistas ?? []).flatMap((parte) => {
    const { o, c: [x, y] } = parte
    if (o === undefined || abertos.some((p) => dentroDoPredio(p, { x: x * grade, y: y * grade }))) return []
    const pontos = contornoDaParte(parte, grade)
    return boxTouchesAny(pontos, aneis) && amostrasNosAneis(pontos, aneis).length > 0 ? [] : [o]
  }))
}

const TROCA_MS = 180

export function criarVeuDasObras(pedir: () => void): VeuDasObras {
  const no = new Container({ label: 'veuDasObras' })
  // Com a capital inteira revelada são mais de mil: num grupo, andar com a câmera não refaz a conta de cada um.
  no.enableRenderGroup()
  /** Um desenho por parte escura: o que muda a cada passo dela é só a opacidade de poucas. */
  const veus = new Map<ObraDaCapital, { readonly g: Graphics; readonly pedacos: Pedacos; readonly cor: number }>()
  let desenhado: readonly unknown[] = []
  let quadro: number | null = null

  function parar(): void {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
  }

  function tirar(parte: ObraDaCapital): void {
    veus.get(parte)?.g.destroy()
    veus.delete(parte)
  }

  /** O véu desta parte, com a opacidade em que já estava. Outro pedaço à mostra, ou outra cor, é outro desenho. */
  function por(parte: ObraDaCapital, pedacos: Pedacos, cor: number): void {
    const antes = veus.get(parte)
    if (antes !== undefined && antes.cor === cor && antes.pedacos.length === pedacos.length && pedacos.every((p, i) => p === antes.pedacos[i])) return
    const g = new Graphics({ blendMode: 'multiply', alpha: antes?.g.alpha ?? 0 })
    for (const pedaco of pedacos) g.poly(pedaco.flat()).fill(cor)
    tirar(parte)
    no.addChild(g)
    veus.set(parte, { g, pedacos, cor })
  }

  function levar(escuras: ReadonlySet<ObraDaCapital>, jaEsta: boolean): void {
    const mudam = [...veus].map(([parte, { g }]) => ({ parte, g, de: g.alpha, ate: escuras.has(parte) ? 1 : 0 })).filter((m) => m.de !== m.ate)
    if (mudam.length === 0) return
    const comeco = performance.now()
    const passo = (): void => {
      const t = jaEsta ? 1 : Math.min(1, (performance.now() - comeco) / TROCA_MS)
      for (const { g, de, ate } of mudam) g.alpha = de + (ate - de) * (1 - (1 - t) ** 3)
      if (t === 1) for (const { parte, ate } of mudam) if (ate === 0) tirar(parte)
      pedir()
      quadro = t < 1 ? requestAnimationFrame(passo) : null
    }
    passo()
  }

  return {
    no,
    atualizar(map, visao, abertos, cor, jaEsta) {
      const obras = obrasDoMapa(map)
      const agora = [obras, visao, abertos, map.gradeDasCasas ?? map.grid, cor]
      if (agora.every((v, i) => v === desenhado[i])) return
      desenhado = agora
      parar()
      const escuras = obras.length === 0 ? NENHUMA : obrasSoLembradas(map, visao, abertos)
      const visto = vistoDeCima(obras)
      // A que saiu do mapa dela leva o véu junto; a que clareia guarda o dela até sumir.
      for (const parte of [...veus.keys()]) if (!visto.has(parte)) tirar(parte)
      for (const parte of [...escuras, ...veus.keys()]) {
        const pedacos = visto.get(parte)
        if (pedacos !== undefined && pedacos.length > 0) por(parte, pedacos, cor)
      }
      levar(escuras, jaEsta)
    },
    destruir: parar,
  }
}

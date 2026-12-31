import { Container, Graphics } from 'pixi.js'
import { brilhoDoClarao, duraOClarao } from '../../regras/atmosfera/raios'
import { sorteioDoFogo } from '../../regras/sorteioDoFogo'
import type { RegionPoint } from '../../types/map'
import { criarCamadaDePinga } from '../erupcao/particulasDaErupcao'

/**
 * O RAIO NO PALCO (31/12/2026): o tronco desce do alto da vista até o ponto, quebrado, com galhos que morrem no ar; três traços um por cima do
 * outro (o halo violeta, o meio e o miolo branco), a faísca na batida e a marca no chão, que esfria em seis segundos. Só desenha: quem decide que
 * esta tela vê o lugar é o host.
 */

const HALO = 0x7a4dff
const MEIO = 0xb9a2ff
const MIOLO = 0xffffff
/** De fora para dentro: largura em casas, o mínimo em px de tela, cor e opacidade. */
const TRACOS = [
  { casas: 1.5, px: 22, cor: HALO, alfa: 0.05 },
  { casas: 0.85, px: 13, cor: HALO, alfa: 0.09 },
  { casas: 0.42, px: 7, cor: HALO, alfa: 0.22 },
  { casas: 0.2, px: 3.6, cor: MEIO, alfa: 0.6 },
  { casas: 0.085, px: 1.7, cor: MIOLO, alfa: 1 },
] as const
const ALTO_EM_CASAS = [14, 20] as const
const MARCA_S = 6
const FAISCA_S = 0.4
/** Raios na tela ao mesmo tempo: o mestre clicando sem parar não enche a placa. */
const NO_MAXIMO = 6

interface RaioNoAr {
  readonly no: Container
  readonly galhos: Graphics
  readonly inicio: number
  readonly forca: number
  readonly x: number
  readonly y: number
  readonly semente: number
}

/** Um caminho de `a` a `b` dobrado ao meio `dobras` vezes, cada dobra menor que a anterior. */
function quebrado(a: RegionPoint, b: RegionPoint, sortear: () => number, dobras: number, torto: number): RegionPoint[] {
  let pontos = [a, b]
  let desvio = Math.hypot(b.x - a.x, b.y - a.y) * torto
  for (let d = 0; d < dobras; d += 1) {
    const novos: RegionPoint[] = [pontos[0]]
    for (let i = 1; i < pontos.length; i += 1) {
      const [p, q] = [pontos[i - 1], pontos[i]]
      const longe = Math.hypot(q.x - p.x, q.y - p.y) || 1
      const lado = (sortear() - 0.5) * 2 * desvio
      novos.push({ x: (p.x + q.x) / 2 - ((q.y - p.y) / longe) * lado, y: (p.y + q.y) / 2 + ((q.x - p.x) / longe) * lado }, q)
    }
    pontos = novos
    desvio *= 0.54
  }
  return pontos
}

interface TracoDoRaio {
  readonly pontos: readonly RegionPoint[]
  readonly grosso: number
}

/** O tronco e os galhos do raio desta semente. Exportado para a miniatura e a folha de quadros. */
export function formaDoRaio(alvo: RegionPoint, grid: number, semente: number): { readonly tronco: TracoDoRaio; readonly galhos: readonly TracoDoRaio[] } {
  let vez = 0
  const sortear = (): number => sorteioDoFogo(semente, (vez += 1), 71)
  const alto = (ALTO_EM_CASAS[0] + (ALTO_EM_CASAS[1] - ALTO_EM_CASAS[0]) * sortear()) * grid
  const topo = { x: alvo.x + (sortear() - 0.5) * alto * 0.7, y: alvo.y - alto }
  const tronco = quebrado(topo, alvo, sortear, 5, 0.13)
  const galhos: TracoDoRaio[] = []
  const quantos = 4 + Math.floor(sortear() * 4)
  const brotar = (de: readonly RegionPoint[], i: number, tamanho: number, grosso: number): RegionPoint[] => {
    const [p, q] = [de[i], de[Math.min(de.length - 1, i + 3)]]
    const rumo = Math.atan2(q.y - p.y, q.x - p.x) + (sortear() < 0.5 ? -1 : 1) * (0.35 + 0.6 * sortear())
    const pontos = quebrado(p, { x: p.x + Math.cos(rumo) * tamanho, y: p.y + Math.sin(rumo) * tamanho }, sortear, 4, 0.16)
    galhos.push({ pontos, grosso })
    return pontos
  }
  for (let k = 0; k < quantos; k += 1) {
    const i = Math.floor((0.08 + 0.66 * ((k + sortear()) / quantos)) * (tronco.length - 1))
    const galho = brotar(tronco, i, alto * (0.2 + 0.26 * sortear()), 0.55)
    if (sortear() < 0.6) brotar(galho, 5 + Math.floor(sortear() * 5), alto * 0.13, 0.35)
  }
  return { tronco: { pontos: tronco, grosso: 1 }, galhos }
}

function riscar(g: Graphics, tracos: readonly TracoDoRaio[], grid: number, umPx: number): void {
  for (const { casas, px, cor, alfa } of TRACOS) {
    for (const { pontos, grosso } of tracos) {
      g.moveTo(pontos[0].x, pontos[0].y)
      for (let i = 1; i < pontos.length; i += 1) g.lineTo(pontos[i].x, pontos[i].y)
      g.stroke({ width: Math.max(casas * grid, px * umPx) * grosso, color: cor, alpha: alfa * (0.4 + 0.6 * grosso), cap: 'round', join: 'round' })
    }
  }
}

export interface RaiosNoPalco {
  /** Por cima de tudo o que é do mapa. */
  readonly ar: Container
  /** No chão, embaixo das fichas. */
  readonly chao: Container
  cair: (raio: { readonly x: number; readonly y: number; readonly forca: number; readonly semente: number }, t: number) => void
  /** Só o queimado no chão, sem luz: o raio que não coube na fila. */
  marcar: (ponto: { readonly x: number; readonly y: number; readonly semente: number }, t: number) => void
  /** Anda um quadro. Devolve o raio mais novo ainda aceso, para o céu clarear em volta dele. */
  quadro: (t: number, semMovimento: boolean) => { readonly x: number; readonly y: number; readonly forca: number } | null
  readonly vivo: (t: number, semMovimento: boolean) => boolean
  destruir: () => void
}

export function criarRaiosNoPalco({ grid, umPx }: { readonly grid: () => number; readonly umPx: () => number }): RaiosNoPalco {
  const marcas = criarCamadaDePinga('marcasDoRaio')
  const calor = criarCamadaDePinga('calorDoRaio', true)
  const faiscas = criarCamadaDePinga('faiscasDoRaio', true)
  const chao = new Container({ label: 'raioNoChao', eventMode: 'none', interactiveChildren: false })
  chao.addChild(marcas.no, calor.no)
  const ar = new Container({ label: 'raioNoAr', eventMode: 'none', interactiveChildren: false })
  ar.addChild(faiscas.no)
  let acesos: RaioNoAr[] = []
  let marcados: { x: number; y: number; t: number; semente: number }[] = []

  function faiscar({ x, y, inicio, forca, semente }: RaioNoAr, t: number, casa: number): void {
    const s = t - inicio
    if (s >= FAISCA_S) return
    const vida = 1 - s / FAISCA_S
    faiscas.pingar({ celula: 'brilho', x, y, largura: casa * (2.6 + s * 5) * (0.6 + 0.4 * forca), cor: MEIO, alfa: 0.75 * vida })
    faiscas.pingar({ celula: 'brilho', x, y, largura: casa * 1.1, cor: MIOLO, alfa: vida })
    for (let k = 0; k < 9; k += 1) {
      const angulo = (k + sorteioDoFogo(semente, k, 81)) * 0.7
      const longe = casa * (2 + 3.4 * sorteioDoFogo(semente, k, 82)) * (s / FAISCA_S) * (1.6 - 0.6 * (s / FAISCA_S))
      faiscas.pingar({ celula: 'brilho', x: x + Math.cos(angulo) * longe, y: y + Math.sin(angulo) * longe * 0.75, largura: casa * 0.28 * (0.4 + vida), cor: MIOLO, alfa: vida })
    }
  }

  function marcar({ x, y, semente }: { readonly x: number; readonly y: number; readonly semente: number }, t: number): void {
    marcados = [...marcados.slice(-11), { x, y, t, semente }]
  }

  return {
    ar,
    chao,
    marcar,
    cair({ x, y, forca, semente }, t) {
      if (acesos.length >= NO_MAXIMO) acesos.shift()?.no.destroy({ children: true })
      const casa = grid()
      const forma = formaDoRaio({ x, y }, casa, semente)
      const [no, tronco, galhos] = [new Container({ blendMode: 'add' }), new Graphics(), new Graphics()]
      riscar(galhos, forma.galhos, casa, umPx())
      riscar(tronco, [forma.tronco], casa, umPx())
      no.addChild(galhos, tronco)
      ar.addChildAt(no, 0)
      acesos.push({ no, galhos, inicio: t, forca, x, y, semente })
      marcar({ x, y, semente }, t)
    },
    quadro(t, semMovimento) {
      const dura = duraOClarao(semMovimento)
      for (const r of acesos) if (t - r.inicio > dura) r.no.destroy({ children: true })
      acesos = acesos.filter((r) => t - r.inicio <= dura)
      const casa = grid()
      for (const c of [marcas, calor, faiscas]) c.comecar()
      let ultimo: { x: number; y: number; forca: number } | null = null
      for (const r of acesos) {
        const s = t - r.inicio
        // Sem movimento o risco aparece e some devagar, na mesma subida do céu.
        const brilho = semMovimento ? Math.min(1, brilhoDoClarao(s, true) * 3) : brilhoDoClarao(s)
        r.no.alpha = brilho * (0.7 + 0.3 * r.forca)
        // A segunda descarga só acende o tronco.
        r.galhos.alpha = semMovimento || s < 0.17 ? 1 : 0.25
        if (!semMovimento) faiscar(r, t, casa)
        ultimo = { x: r.x, y: r.y, forca: brilho * r.forca }
      }
      marcados = marcados.filter((m) => t - m.t < MARCA_S)
      for (const { x, y, t: quando, semente } of marcados) {
        const k = (t - quando) / MARCA_S
        marcas.pingar({ celula: 'marca', x, y, largura: casa * 1.7, cor: 0xffffff, alfa: 0.8 * (1 - k * k), giro: semente })
        calor.pingar({ celula: 'brilho', x, y, largura: casa * 0.9, cor: 0xff9a5c, alfa: 0.8 * Math.max(0, 1 - k * 2.4) ** 1.6 })
      }
      for (const c of [marcas, calor, faiscas]) c.fechar()
      return ultimo
    },
    vivo: (t, semMovimento) => acesos.some((r) => t - r.inicio <= duraOClarao(semMovimento)) || marcados.some((m) => t - m.t < MARCA_S),
    destruir() {
      acesos = []
      marcados = []
      for (const no of [ar, chao]) if (!no.destroyed) no.destroy({ children: true })
    },
  }
}

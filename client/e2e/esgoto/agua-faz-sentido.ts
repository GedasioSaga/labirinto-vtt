/**
 * A ÁGUA FAZ SENTIDO? (ordem do dono, 19/12/2026: "toda água tem origem e destino"). Conferência pura, sem Pixi,
 * sobre o MapData montado. Acusa:
 *   (i)   rio em ciclo fechado (`anel` ou o 1º ponto igual ao último): a água não vem de lugar nenhum nem vai;
 *   (ii)  ponta de rio sem fonte nem sumidouro a 1 casa (outra água, peça de boca/ralo/bueiro, borda do mapa);
 *   (iii) o traço do rio cruzando uma parede sem porta e sem peça de abertura (arco, grade, bueiro) a 1 casa;
 *   (iv)  comporta fora de canal, ou com o lado comprido PARALELO à correnteza (o certo é atravessada);
 *   (v)   cascata em degraus que não cai num canal.
 * Coordenadas dos achados em casas. Só o traço do meio do rio entra na conta da parede (PALPITE: a margem de um
 * rio largo pode raspar a quina do vão sem acusar).
 */
import { curvaGuardada, pontoMaisPerto, pontoNaAgua } from '../../src/lib/agua/forma'
import type { Agua, MapData, Prop, Wall } from '../../src/types/map'

const CASA = 64

export type RegraDaAgua = 'ciclo' | 'ponta' | 'parede' | 'comporta' | 'cascata'
export interface AchadoDaAgua {
  regra: RegraDaAgua
  id: string
  x: number
  y: number
  texto: string
}

/** Peças que valem como boca de onde a água sai ou ralo por onde ela some. */
export const BOCAS = new Set(['bueiro', 'saidaDeEsgoto', 'raloDeMasmorra', 'cano', 'fonteDeParede', 'gradeDeCorredor'])
/** Peças que mostram a abertura de uma parede por onde a água passa (a comporta na parede é a eclusa). */
export const ABERTURAS = new Set(['arcoDoPortao', 'gradeDeCorredor', 'bueiro', 'saidaDeEsgoto', 'comporta'])

const emCasas = (v: number): number => Math.round((v / CASA) * 10) / 10
const largura = (a: Agua): number => a.largura ?? 2

function pontaDoRio(rio: Agua, qual: 'inicio' | 'fim'): { x: number; y: number } {
  return qual === 'inicio' ? rio.pontos[0] : rio.pontos[rio.pontos.length - 1]
}

function emCiclo(rio: Agua): boolean {
  const a = rio.pontos[0]
  const b = rio.pontos[rio.pontos.length - 1]
  return rio.anel === true || (rio.pontos.length > 2 && Math.hypot(a.x - b.x, a.y - b.y) < 1)
}

/** Distância (px) do ponto ao retângulo girado da peça (0 dentro). */
function distanciaAPeca(p: Prop, x: number, y: number): number {
  const giro = ((p.rotation ?? 0) * Math.PI) / 180
  const dx = x - p.x
  const dy = y - p.y
  const u = Math.abs(dx * Math.cos(giro) + dy * Math.sin(giro)) - p.width / 2
  const v = Math.abs(-dx * Math.sin(giro) + dy * Math.cos(giro)) - p.height / 2
  return Math.hypot(Math.max(u, 0), Math.max(v, 0))
}

/** O que há na ponta do rio (texto) ou `null` se não há nada a 1 casa. */
export function oQueHaNaPonta(mapa: MapData, rio: Agua, qual: 'inicio' | 'fim'): string | null {
  const p = pontaDoRio(rio, qual)
  const folga = CASA + (largura(rio) * CASA) / 2
  for (const outra of mapa.aguas ?? []) {
    if (outra.id === rio.id) continue
    if (pontoNaAgua(outra, CASA, p.x, p.y)) return `${outra.tipo} ${outra.id}`
    if (outra.tipo === 'rio') {
      const perto = pontoMaisPerto(curvaGuardada(outra, CASA), p.x, p.y)
      if (perto && perto.distancia <= folga + (largura(outra) * CASA) / 2 - CASA) return `rio ${outra.id}`
    }
  }
  const boca = mapa.props.find((o) => BOCAS.has(o.mobilia ?? '') && distanciaAPeca(o, p.x, p.y) <= folga)
  if (boca) return `${boca.mobilia} ${boca.id}`
  if (p.x <= CASA || p.y <= CASA || p.x >= (mapa.width - 1) * CASA || p.y >= (mapa.height - 1) * CASA) return 'borda do mapa'
  return null
}

function cruza(ax: number, ay: number, bx: number, by: number, w: Wall): { x: number; y: number } | null {
  const rx = bx - ax
  const ry = by - ay
  const sx = w.x2 - w.x1
  const sy = w.y2 - w.y1
  const den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-9) return null
  const t = ((w.x1 - ax) * sy - (w.y1 - ay) * sx) / den
  const u = ((w.x1 - ax) * ry - (w.y1 - ay) * rx) / den
  if (t < 0 || t > 1 || u <= 0.001 || u >= 0.999) return null
  return { x: ax + rx * t, y: ay + ry * t }
}

export interface Cruzamento {
  x: number
  y: number
  por: string | null
}

/** Onde o traço do rio corta parede (sem porta) e a peça de abertura que há ali, se houver. */
export function cruzamentosComParede(mapa: MapData, rio: Agua): Cruzamento[] {
  const xy = curvaGuardada(rio, CASA)
  const saida: Cruzamento[] = []
  const solidas = mapa.walls.filter((w) => !w.door)
  for (let i = 0; i + 3 < xy.length; i += 2) {
    for (const w of solidas) {
      const c = cruza(xy[i], xy[i + 1], xy[i + 2], xy[i + 3], w)
      if (!c || saida.some((s) => Math.hypot(s.x - c.x, s.y - c.y) < CASA / 2)) continue
      const abertura = mapa.props.find((o) => ABERTURAS.has(o.mobilia ?? '') && distanciaAPeca(o, c.x, c.y) <= CASA)
      saida.push({ ...c, por: abertura ? `${abertura.mobilia} ${abertura.id}` : null })
    }
  }
  return saida
}

/** O rio mais perto do centro da peça (até `alcance` px) e a direção da correnteza ali. */
function rioDaPeca(mapa: MapData, p: Prop, alcance: number): { rio: Agua; tx: number; ty: number } | null {
  let melhor: { rio: Agua; tx: number; ty: number; d: number } | null = null
  for (const rio of mapa.aguas ?? []) {
    if (rio.tipo !== 'rio') continue
    const xy = curvaGuardada(rio, CASA)
    const perto = pontoMaisPerto(xy, p.x, p.y)
    if (!perto || perto.distancia > Math.max(alcance, (largura(rio) * CASA) / 2)) continue
    const i = Math.min(Math.floor(perto.indice), xy.length / 2 - 2)
    const tx = xy[2 * i + 2] - xy[2 * i]
    const ty = xy[2 * i + 3] - xy[2 * i + 1]
    if (!melhor || perto.distancia < melhor.d) melhor = { rio, tx, ty, d: perto.distancia }
  }
  return melhor
}

export function conferirAgua(mapa: MapData): AchadoDaAgua[] {
  const achados: AchadoDaAgua[] = []
  const rios = (mapa.aguas ?? []).filter((a) => a.tipo === 'rio')
  for (const rio of rios) {
    const p0 = rio.pontos[0]
    if (emCiclo(rio)) {
      achados.push({ regra: 'ciclo', id: rio.id, x: emCasas(p0.x), y: emCasas(p0.y), texto: 'rio em ciclo fechado, sem fonte nem sumidouro' })
    } else {
      for (const qual of ['inicio', 'fim'] as const) {
        if (oQueHaNaPonta(mapa, rio, qual)) continue
        const p = pontaDoRio(rio, qual)
        achados.push({ regra: 'ponta', id: rio.id, x: emCasas(p.x), y: emCasas(p.y), texto: qual === 'inicio' ? 'nasce do nada (sem fonte a 1 casa)' : 'acaba no nada (sem sumidouro a 1 casa)' })
      }
    }
    for (const c of cruzamentosComParede(mapa, rio)) {
      if (!c.por) achados.push({ regra: 'parede', id: rio.id, x: emCasas(c.x), y: emCasas(c.y), texto: 'cruza parede sem abertura' })
    }
  }
  for (const p of mapa.props) {
    if (p.mobilia === 'comporta') {
      const achou = rioDaPeca(mapa, p, CASA / 2)
      if (!achou) {
        achados.push({ regra: 'comporta', id: p.id, x: emCasas(p.x), y: emCasas(p.y), texto: 'comporta fora de canal' })
        continue
      }
      const giro = (((p.rotation ?? 0) + (p.width >= p.height ? 0 : 90)) * Math.PI) / 180
      const cos = Math.abs(Math.cos(giro) * achou.tx + Math.sin(giro) * achou.ty) / Math.hypot(achou.tx, achou.ty)
      if (cos > Math.SQRT1_2) achados.push({ regra: 'comporta', id: p.id, x: emCasas(p.x), y: emCasas(p.y), texto: `comporta deitada ao longo de ${achou.rio.id} (deve atravessar)` })
    }
    if (p.mobilia === 'cascataEmDegraus' && !rioDaPeca(mapa, p, Math.max(p.width, p.height) / 2)) {
      achados.push({ regra: 'cascata', id: p.id, x: emCasas(p.x), y: emCasas(p.y), texto: 'cascata sem canal de destino' })
    }
  }
  return achados
}

/** Uma linha por água: de onde vem, para onde vai, por onde cruza parede. */
export function descreverAguas(mapa: MapData): string[] {
  return (mapa.aguas ?? []).map((a) => {
    const nome = `${a.id} (${a.tipo}${a.nome ? `, ${a.nome}` : ''})`
    if (a.tipo !== 'rio') return `${nome}: corpo parado/cheio, recebe e entrega pelos rios que tocam nele`
    if (emCiclo(a)) return `${nome}: CICLO FECHADO`
    const de = oQueHaNaPonta(mapa, a, 'inicio') ?? 'NADA'
    const para = oQueHaNaPonta(mapa, a, 'fim') ?? 'NADA'
    const cruz = cruzamentosComParede(mapa, a).map((c) => `(${emCasas(c.x)}, ${emCasas(c.y)}) por ${c.por ?? 'NADA'}`)
    return `${nome}: vem de ${de}; vai para ${para}; cruza parede: ${cruz.join('; ') || 'nenhuma'}`
  })
}

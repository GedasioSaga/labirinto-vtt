import type { MaterialDaParede, Region, RegionPoint, Wall, WallThicknessPreset } from '../../types/map'
import { sorteioDaSemente } from './arranjo'
import { girar, type MapaDaGrade } from './gradeDaSala'

/*
 * SALAS DE PROVA dos interiores (só para teste e para a folha de contato): retângulo, L, redonda e girada, com
 * portas (a secreta inclusive) cortando as paredes do contorno, como a ferramenta Sala e a porta fazem no app.
 */

export const GRADE_DE_PROVA = 64
const ORIGEM: RegionPoint = { x: 3 * GRADE_DE_PROVA, y: 2 * GRADE_DE_PROVA }

export interface PortaDeProva {
  /** A aresta do contorno (índice do ponto de partida). */
  readonly aresta: number
  /** Casas desde o começo da aresta até a porta. */
  readonly casa: number
  readonly secreta?: boolean
}

export interface SalaDeProva {
  readonly mapa: MapaDaGrade
  readonly salaId: string
  readonly nome: string
}

export interface FormaDeProva {
  readonly nome: string
  /** O contorno em casas, a partir da origem. */
  readonly pontos: readonly RegionPoint[]
  readonly portas: readonly PortaDeProva[]
  /** Giro da sala inteira, em graus. */
  readonly giro?: number
}

export function retangulo(largura: number, altura: number): RegionPoint[] {
  return [
    { x: 0, y: 0 },
    { x: largura, y: 0 },
    { x: largura, y: altura },
    { x: 0, y: altura },
  ]
}

/** O L: o retângulo sem o canto de baixo à direita. */
export function formaDeL(largura: number, altura: number): RegionPoint[] {
  const w2 = Math.max(2, Math.ceil(largura / 2))
  const h2 = Math.max(2, Math.ceil(altura / 2))
  return [
    { x: 0, y: 0 },
    { x: largura, y: 0 },
    { x: largura, y: h2 },
    { x: w2, y: h2 },
    { x: w2, y: altura },
    { x: 0, y: altura },
  ]
}

/** A redonda: um polígono de `lados` lados no círculo de `raio` casas. */
export function redonda(raio: number, lados = 24): RegionPoint[] {
  const out: RegionPoint[] = []
  for (let k = 0; k < lados; k += 1) {
    const a = (2 * Math.PI * k) / lados
    out.push({ x: raio + raio * Math.cos(a), y: raio + raio * Math.sin(a) })
  }
  return out
}

/** O estilo das paredes de prova: com material, o corpo tem 12, 20 ou 32 px (a 64 por casa). Ausente = a linha de antes. */
export interface EstiloDaParedeDeProva {
  readonly material: MaterialDaParede
  readonly thickness: WallThicknessPreset
}

function parede(id: string, a: RegionPoint, b: RegionPoint, porta: false | { secreta: boolean }, estilo?: EstiloDaParedeDeProva): Wall {
  return {
    id,
    x1: a.x,
    y1: a.y,
    x2: b.x,
    y2: b.y,
    blocksLight: true,
    blocksMove: true,
    door: porta === false ? null : { open: false, locked: false, kind: 'normal', ...(porta.secreta ? { secret: true } : {}) },
    ...(estilo === undefined || porta !== false ? {} : { material: estilo.material, thickness: estilo.thickness }),
  }
}

/** A sala de prova no mapa: o contorno, as paredes cortadas pelas portas (porta de 1 casa) e o giro. */
export function salaDeProva(forma: FormaDeProva, estilo?: EstiloDaParedeDeProva): SalaDeProva {
  const g = GRADE_DE_PROVA
  const emPx = forma.pontos.map((p) => ({ x: ORIGEM.x + p.x * g, y: ORIGEM.y + p.y * g }))
  let cx = 0
  let cy = 0
  for (const p of emPx) {
    cx += p.x
    cy += p.y
  }
  const centro = { x: cx / emPx.length, y: cy / emPx.length }
  const gira = (p: RegionPoint): RegionPoint => girar(p, centro, forma.giro ?? 0)
  const walls: Wall[] = []
  emPx.forEach((a, e) => {
    const b = emPx[(e + 1) % emPx.length]
    const comprimento = Math.hypot(b.x - a.x, b.y - a.y)
    const ux = (b.x - a.x) / comprimento
    const uy = (b.y - a.y) / comprimento
    const ponto = (t: number): RegionPoint => gira({ x: a.x + ux * t, y: a.y + uy * t })
    const portas = forma.portas.filter((p) => p.aresta === e).sort((p, q) => p.casa - q.casa)
    let t = 0
    let n = 0
    // A porta tem 1 casa; na aresta mais curta que isso (a sala redonda), a aresta inteira.
    const vao = Math.min(g, comprimento)
    for (const p of portas) {
      const de = Math.max(0, Math.min(comprimento - vao, p.casa * g))
      if (de < t - 1e-6) continue
      if (de > t + 1e-6) walls.push(parede(`p${e}-${n++}`, ponto(t), ponto(de), false, estilo))
      walls.push(parede(`porta${e}-${n++}`, ponto(de), ponto(de + vao), { secreta: p.secreta === true }))
      t = de + vao
    }
    if (comprimento > t + 1e-6) walls.push(parede(`p${e}-${n++}`, ponto(t), ponto(comprimento), false, estilo))
  })
  const sala: Region = {
    id: 'sala',
    points: emPx.map(gira),
    tag: '',
    fillColor: '#888888',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'polygon', name: forma.nome },
  }
  return { mapa: { grid: g, regions: [sala], walls, props: [] }, salaId: 'sala', nome: forma.nome }
}

/** As arestas com pelo menos uma casa inteira de comprimento. */
function arestasLongas(pontos: readonly RegionPoint[]): { aresta: number; casas: number }[] {
  const out: { aresta: number; casas: number }[] = []
  pontos.forEach((a, e) => {
    const b = pontos[(e + 1) % pontos.length]
    const casas = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) + 1e-6)
    if (casas >= 1) out.push({ aresta: e, casas })
  })
  return out
}

/** De 1 a 4 portas sorteadas nas arestas do contorno, sem repetir casa. */
function portasSorteadas(s: () => number, pontos: readonly RegionPoint[]): PortaDeProva[] {
  const arestas = arestasLongas(pontos)
  const nPortas = 1 + Math.floor(s() * 4)
  const portas: PortaDeProva[] = []
  for (let k = 0; k < nPortas; k += 1) {
    const a = arestas[Math.floor(s() * arestas.length)]
    const casa = Math.floor(s() * a.casas)
    if (!portas.some((p) => p.aresta === a.aresta && p.casa === casa)) portas.push({ aresta: a.aresta, casa })
  }
  return portas
}

/** A sala sorteada do teste 1: de 3x3 a 20x20, às vezes em L, com 1 a 4 portas. */
export function salaSorteada(semente: number): SalaDeProva {
  const s = sorteioDaSemente(semente * 7919 + 13)
  const largura = 3 + Math.floor(s() * 18)
  const altura = 3 + Math.floor(s() * 18)
  const emL = largura >= 5 && altura >= 5 && s() < 0.35
  const pontos = emL ? formaDeL(largura, altura) : retangulo(largura, altura)
  const portas = portasSorteadas(s, pontos)
  return salaDeProva({ nome: `${emL ? 'L' : 'sala'} ${largura}x${altura}, ${portas.length} porta(s)`, pontos, portas })
}

/**
 * A sala de um anexo da planta (P4b, 18/12/2026): o retângulo que a planta dá ao cômodo, da sala ideal até o teto de 1,5
 * vez ela (`maximoDoComodo`), com lado maior até o dobro do menor, de 4 casas para cima, e 1 ou 2 portas (a do corredor e,
 * às vezes, a do quintal).
 */
export function salaDoAnexo(semente: number, ideal: readonly [number, number], nome: string): SalaDeProva {
  const s = sorteioDaSemente(semente * 6151 + 29)
  const [de, ate] = [ideal[0] * ideal[1], Math.floor(1.5 * ideal[0] * ideal[1])]
  const formas: [number, number][] = []
  for (let w = 4; w <= ate; w += 1) for (let h = 4; h <= w * 2 && w * h <= ate; h += 1) if (w * h >= de && w <= h * 2) formas.push([w, h])
  const [largura, altura] = formas[Math.floor(s() * formas.length)]
  const pontos = retangulo(largura, altura)
  const portas = portasSorteadas(s, pontos).slice(0, 2)
  return salaDeProva({ nome: `${nome} ${largura}x${altura}, ${portas.length} porta(s)`, pontos, portas })
}

/** As espessuras do aceite da posição válida (19/12/2026): 12, 20 e 32 px de corpo. */
export const ESPESSURAS_DE_PROVA: readonly WallThicknessPreset[] = ['thin', 'medium', 'thick']
/** As sobras do tamanho quebrado: inteiro, x,25 e x,6 casas (a casa da Vila de 31,25 x 15,13 não cabe em casas inteiras). */
export const SOBRAS_DE_PROVA: readonly number[] = [0, 0.25, 0.6]

/**
 * A sala do aceite da posição válida: a do teste 1 (de 3x3 a 20x20, às vezes em L, 1 a 4 portas), com as paredes de
 * madeira na espessura da vez e, conforme a semente, a largura e a altura quebradas pela sobra da vez.
 */
export function salaComParede(semente: number, espessura: WallThicknessPreset, sobra: number): SalaDeProva {
  const s = sorteioDaSemente(semente * 7919 + 13)
  const largura = 3 + Math.floor(s() * 18) + sobra
  const altura = 3 + Math.floor(s() * 18) + sobra
  const emL = largura >= 5 && altura >= 5 && s() < 0.35
  const pontos = emL ? formaDeL(largura, altura) : retangulo(largura, altura)
  const portas = portasSorteadas(s, pontos)
  return salaDeProva({ nome: `${emL ? 'L' : 'sala'} ${largura}x${altura}, ${portas.length} porta(s), ${espessura}`, pontos, portas }, { material: 'madeira', thickness: espessura })
}

/** A sala grande da Casa inteira com parede de corpo e sobra (o aceite da posição válida). */
export function salaGrandeComParede(semente: number, espessura: WallThicknessPreset, sobra: number): SalaDeProva {
  const s = sorteioDaSemente(semente * 104729 + 7)
  const largura = 10 + Math.floor(s() * 22) + sobra
  const altura = 10 + Math.floor(s() * 10) + sobra
  const pontos = retangulo(largura, altura)
  const portas = portasSorteadas(s, pontos)
  return salaDeProva({ nome: `casa ${largura}x${altura}, ${portas.length} porta(s), ${espessura}`, pontos, portas }, { material: 'madeira', thickness: espessura })
}

/** A menor sala da Casa inteira, em casas (`CASAS_PARA_A_CASA_INTEIRA`, repetido aqui para a fixture não importar a regra). */
const CASAS_DA_CASA_INTEIRA = 96

/**
 * A sala da Casa inteira no teste 1: de 96 casas para cima (10x10 a 31x19), às vezes em L, com 1 a 4 portas; a cada 10
 * sementes, a casa de 13x19 da Vila Tasmaturi com a porta à esquerda.
 */
export function salaGrandeSorteada(semente: number): SalaDeProva {
  if (semente % 10 === 0) return salaDeProva({ nome: '13x19, porta à esquerda', pontos: retangulo(13, 19), portas: [{ aresta: 3, casa: 9 }] })
  const s = sorteioDaSemente(semente * 104729 + 7)
  const largura = 10 + Math.floor(s() * 22)
  const altura = 10 + Math.floor(s() * 10)
  const areaDoL = largura * altura - Math.floor(largura / 2) * Math.floor(altura / 2)
  const emL = s() < 0.35 && areaDoL >= CASAS_DA_CASA_INTEIRA
  const pontos = emL ? formaDeL(largura, altura) : retangulo(largura, altura)
  const portas = portasSorteadas(s, pontos)
  return salaDeProva({ nome: `${emL ? 'L' : 'casa'} ${largura}x${altura}, ${portas.length} porta(s)`, pontos, portas })
}

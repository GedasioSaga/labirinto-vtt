/**
 * CADA PEÇA NA BORDA DO MAPA (29/12/2026): o que sobra dela do lado de dentro. A parede, a Sala e o desenho vão até a borda; a
 * ficha, o pino e o que mais tem um lugar só vale pelo centro, inteiro ou nada. A lista que ninguém cortou volta a MESMA, e a
 * peça cortada também, enquanto ela e o tamanho não mudam: é por elas que as contas do recorte ficam guardadas.
 */
import { type BordaDoMapa, type Caixa, anelNaBorda, dentroDaBorda, ladoDaCaixa, trechoNaBorda, tracoNaBorda } from '../../regras/bordaDoMapa'
import type { Desafio, Drawing, FloorPiece, MapData, MapLine, OutroLugarDoDesafio, PinceladaDeTextura, Prop, Region, RegionPoint, Stair, Wall } from '../../types/map'
import { flattenCurve } from '../dashPattern'
import { pieceBounds } from '../floorSdf'
import { rotationTrig } from '../roomRotation'
import { stairMidpoint } from '../stairCurve'
import { wallMidpoint } from './amostras'
import { idOpaco } from './idOpaco'

/** O polígono em que vira o círculo que a borda corta sai no máximo isto do redondo, em px: o traço de dentro não muda de lugar. */
const DESVIO_DO_CIRCULO = 0.25
/** A curva que a borda corta vira traçado aberto, a no máximo isto da curva, em px, por mais longe que os pontos fiquem um do outro. */
export const DESVIO_DA_CURVA = 0.1
const LADOS_DO_CIRCULO = { minimo: 48, maximo: 720 }

/** Quantos lados cabem no desvio: a flecha de cada lado é `raio × (1 − cos(π / lados))`. */
const ladosDoCirculo = (raio: number): number =>
  Math.min(LADOS_DO_CIRCULO.maximo, Math.max(LADOS_DO_CIRCULO.minimo, Math.ceil(Math.PI / Math.acos(Math.max(0, 1 - DESVIO_DO_CIRCULO / raio)))))

type Cortar<T> = (peca: T, borda: BordaDoMapa) => T[]

/** O corte guardado por peça: só a que a borda corta entra aqui, e são poucas. */
function guardado<T extends object>(cortar: Cortar<T>): Cortar<T> {
  const cortadas = new WeakMap<T, { readonly borda: BordaDoMapa; readonly saida: T[] }>()
  return (peca, borda) => {
    const antes = cortadas.get(peca)
    if (antes !== undefined && antes.borda.largura === borda.largura && antes.borda.altura === borda.altura) return antes.saida
    const saida = cortar(peca, borda)
    if (saida.length !== 1 || saida[0] !== peca) cortadas.set(peca, { borda, saida })
    return saida
  }
}

/** A lista com cada peça cortada na borda; a mesma lista quando nada mudou. */
function listaCortada<T>(lista: T[], cortar: (peca: T) => T[]): T[] {
  const saida = lista.flatMap(cortar)
  return saida.length === lista.length && saida.every((peca, i) => peca === lista[i]) ? lista : saida
}

/** A mesma referência quando nada saiu. */
export function soAsDeDentro<T>(lista: T[], fica: (peca: T) => boolean): T[] {
  return lista.every(fica) ? lista : lista.filter(fica)
}

/** O primeiro pedaço é a peça de sempre; os outros são peças novas, e o id delas não conta de qual vieram. */
const idDoPedaco = (id: string, i: number): string => (i === 0 ? id : idOpaco(`${id}|borda|${i}`))

// A porta vale pelo meio: com ele do lado de fora, não há por onde passar.
const paredeNaBorda = guardado<Wall>((parede, borda) => {
  if (parede.door !== null && !dentroDaBorda(borda, wallMidpoint(parede))) return []
  const trecho = trechoNaBorda(borda, parede)
  if (trecho === null) return []
  return trecho === parede ? [parede] : [{ ...parede, x1: trecho.x1, y1: trecho.y1, x2: trecho.x2, y2: trecho.y2 }]
})

/** As paredes até a borda. Saem também as de `semEstas` (a Sala e a casa que ficaram inteiras do lado de fora) e as dessas Salas. */
export function paredesNaBorda(paredes: Wall[], borda: BordaDoMapa, semEstas: { readonly salas: ReadonlySet<string>; readonly paredes: ReadonlySet<string> }): Wall[] {
  return listaCortada(paredes, (parede) =>
    semEstas.paredes.has(parede.id) || (parede.regionId !== undefined && semEstas.salas.has(parede.regionId)) ? [] : paredeNaBorda(parede, borda),
  )
}

const salaNaBorda = guardado<Region>((sala, borda) => {
  // O contorno com ponto que não é número não tem lado: segue inteiro, e as fases do teto a fecham.
  if (!sala.points.every((p) => Number.isFinite(p.x + p.y))) return [sala]
  const points = anelNaBorda(borda, sala.points)
  if (points === sala.points) return [sala]
  return points.length === 0 ? [] : [{ ...sala, points }]
})

export const salasNaBorda = (salas: Region[], borda: BordaDoMapa): Region[] => listaCortada(salas, (sala) => salaNaBorda(sala, borda))

/** O contorno da elipse, com lados bastantes para o traço não mudar de lugar. */
export const emRedor = (cx: number, cy: number, rx: number, ry: number): RegionPoint[] => {
  const lados = ladosDoCirculo(Math.max(rx, ry))
  return Array.from({ length: lados }, (_, i) => {
    const volta = (2 * Math.PI * i) / lados
    return { x: cx + Math.cos(volta) * rx, y: cy + Math.sin(volta) * ry }
  })
}

const caixaDaElipse = (cx: number, cy: number, rx: number, ry: number): Caixa => ({ minX: cx - rx, minY: cy - ry, maxX: cx + rx, maxY: cy + ry })

const desenhoNaBorda = guardado<Drawing>((d, borda) => {
  switch (d.kind) {
    case 'text':
      return dentroDaBorda(borda, d) ? [d] : []
    case 'line': {
      const trecho = trechoNaBorda(borda, d)
      if (trecho === null) return []
      return trecho === d ? [d] : [{ ...d, x1: trecho.x1, y1: trecho.y1, x2: trecho.x2, y2: trecho.y2 }]
    }
    case 'curve': {
      if (d.points.every((p) => dentroDaBorda(borda, p))) return [d]
      // Cortar os pontos de controle mudaria a curva inteira: corta-se o traçado já aberto, que segue o mesmo do lado de dentro.
      return tracoNaBorda(borda, flattenCurve(d.points, DESVIO_DA_CURVA)).map((points, i) => ({ ...d, id: idDoPedaco(d.id, i), points }))
    }
    case 'freehand':
    case 'path': {
      const pedacos = tracoNaBorda(borda, d.points)
      return pedacos[0] === d.points ? [d] : pedacos.map((points, i) => ({ ...d, id: idDoPedaco(d.id, i), points }))
    }
    case 'polygon': {
      const points = anelNaBorda(borda, d.points)
      if (points === d.points) return [d]
      return points.length === 0 ? [] : [{ ...d, points }]
    }
    case 'rect': {
      const caixa = { minX: Math.min(d.x, d.x + d.w), minY: Math.min(d.y, d.y + d.h), maxX: Math.max(d.x, d.x + d.w), maxY: Math.max(d.y, d.y + d.h) }
      const lado = ladoDaCaixa(borda, caixa)
      if (lado !== 'cortada') return lado === 'dentro' ? [d] : []
      const [x, y] = [Math.max(0, caixa.minX), Math.max(0, caixa.minY)]
      return [{ ...d, x, y, w: Math.min(borda.largura, caixa.maxX) - x, h: Math.min(borda.altura, caixa.maxY) - y }]
    }
    case 'circle': {
      const lado = ladoDaCaixa(borda, caixaDaElipse(d.cx, d.cy, d.radius, d.radius))
      if (lado !== 'cortada') return lado === 'dentro' ? [d] : []
      const { kind: _circulo, cx, cy, radius, ...resto } = d
      const points = anelNaBorda(borda, emRedor(cx, cy, radius, radius))
      return points.length === 0 ? [] : [{ ...resto, kind: 'polygon', points }]
    }
    case 'ellipse': {
      const lado = ladoDaCaixa(borda, caixaDaElipse(d.cx, d.cy, d.rx, d.ry))
      if (lado !== 'cortada') return lado === 'dentro' ? [d] : []
      const { kind: _elipse, cx, cy, rx, ry, ...resto } = d
      const points = anelNaBorda(borda, emRedor(cx, cy, rx, ry))
      return points.length === 0 ? [] : [{ ...resto, kind: 'polygon', points }]
    }
  }
})

export const desenhosNaBorda = (desenhos: Drawing[], borda: BordaDoMapa): Drawing[] => listaCortada(desenhos, (d) => desenhoNaBorda(d, borda))

// O contorno fechado abre na borda: fechado de novo, o risco correria por cima dela.
const linhaNaBorda = guardado<MapLine>((linha, borda) => {
  if (linha.points.length === 0 || linha.points.every((p) => dentroDaBorda(borda, p))) return [linha]
  const pontos = linha.closed ? [...linha.points, linha.points[0]] : linha.points
  return tracoNaBorda(borda, pontos).map((points, i) => ({ ...linha, id: idDoPedaco(linha.id, i), points, closed: false }))
})

export const linhasNaBorda = (linhas: MapLine[], borda: BordaDoMapa): MapLine[] => listaCortada(linhas, (linha) => linhaNaBorda(linha, borda))

const texturaNaBorda = guardado<PinceladaDeTextura>((passo, borda) => {
  if ((passo.tipo !== 'balde' && passo.tipo !== 'esvaziar') || passo.alvo.tipo !== 'area') return [passo]
  const pontos = anelNaBorda(borda, passo.alvo.pontos)
  if (pontos === passo.alvo.pontos) return [passo]
  return pontos.length === 0 ? [] : [{ ...passo, alvo: { tipo: 'area', pontos } }]
})

/** Só a área cheia pelo balde: o pincel já sai ponto a ponto do que ela conhece (`texturasParaJogador`). */
export const texturasNaBorda = (texturas: PinceladaDeTextura[], borda: BordaDoMapa): PinceladaDeTextura[] => listaCortada(texturas, (passo) => texturaNaBorda(passo, borda))

/** A peça de chão com um pedaço no mapa fica inteira: a tela dela acaba na borda. */
export const chaoNaBorda = (chao: FloorPiece[], borda: BordaDoMapa): FloorPiece[] => soAsDeDentro(chao, (peca) => ladoDaCaixa(borda, pieceBounds(peca)) !== 'fora')

/** O objeto com uma ponta no mapa fica, e a visão decide o resto; sai o que está inteiro do lado de fora. */
function objetoNoMapa(objeto: Prop, borda: BordaDoMapa): boolean {
  if (dentroDaBorda(borda, objeto)) return true
  const { cos, sin } = rotationTrig(objeto.rotation ?? 0)
  const meiaLargura = (Math.abs(objeto.width * cos) + Math.abs(objeto.height * sin)) / 2
  const meiaAltura = (Math.abs(objeto.width * sin) + Math.abs(objeto.height * cos)) / 2
  return ladoDaCaixa(borda, caixaDaElipse(objeto.x, objeto.y, meiaLargura, meiaAltura)) !== 'fora'
}

export const objetosNaBorda = (objetos: Prop[], borda: BordaDoMapa): Prop[] => soAsDeDentro(objetos, (objeto) => objetoNoMapa(objeto, borda))

export const escadasNaBorda = (escadas: Stair[], borda: BordaDoMapa): Stair[] =>
  soAsDeDentro(escadas, (escada) => {
    const meio = stairMidpoint(escada)
    return meio === null || dentroDaBorda(borda, meio)
  })

export const marcadoresNaBorda = (marcadores: MapData['markers'], borda: BordaDoMapa): MapData['markers'] =>
  soAsDeDentro(marcadores, (m) => dentroDaBorda(borda, { x: m.cx, y: m.cy }))

/** O que tem um ponto só: carimbo, poça, bilhete. */
export const pontosNaBorda = <T extends RegionPoint>(lista: T[], borda: BordaDoMapa): T[] => soAsDeDentro(lista, (peca) => dentroDaBorda(borda, peca))

/** O lugar de um papel ou de um selo: só o que está num ponto tem borda. */
const lugarNoMapa = (lugar: Desafio['lugar'], borda: BordaDoMapa): boolean => lugar.tipo !== 'ponto' || dentroDaBorda(borda, lugar)

export const papeisNaBorda = <T extends { lugar: Desafio['lugar'] }>(papeis: T[], borda: BordaDoMapa): T[] => soAsDeDentro(papeis, (papel) => lugarNoMapa(papel.lugar, borda))

/** O outro ponto do puzzle de cooperação que está do lado de fora fica sem lugar: os números dos pontos não andam. */
const seloNaBorda = guardado<Desafio>((desafio, borda) => {
  if (!lugarNoMapa(desafio.lugar, borda)) return []
  if (desafio.outrosLugares === undefined || desafio.outrosLugares.every((outro) => lugarNoMapa(outro.lugar, borda))) return [desafio]
  return [{ ...desafio, outrosLugares: desafio.outrosLugares.map((outro): OutroLugarDoDesafio => (lugarNoMapa(outro.lugar, borda) ? outro : { lugar: { tipo: 'nenhum' } })) }]
})

export const selosNaBorda = (desafios: Desafio[], borda: BordaDoMapa): Desafio[] => listaCortada(desafios, (desafio) => seloNaBorda(desafio, borda))

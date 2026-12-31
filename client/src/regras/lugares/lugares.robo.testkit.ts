import { describe, expect, it } from 'vitest'
import { aguaQueBarraNoPonto } from '../../lib/agua/regra'
import { buildRegionFromPoints, buildRoomEdgeWalls } from '../../lib/drawingFactory'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { criarMovel } from '../../lib/mobilia'
import { obstaculosDeObjeto } from '../../lib/obstaculosDeObjeto'
import type { MapData, Wall } from '../../types/map'
import { CORES_DO_LUGAR, ENTRADAS_DO_LUGAR, TAMANHOS_DO_LUGAR, type EscolhasDoLugar, type LugarNoMapa, type TipoDeLugar } from '../../types/mapa/lugares'
import { caixasSeTocam, distanciaAoTrecho, type Caixa } from '../cidade/contas'
import { caixasDoMestre } from '../cidade/pronta/coisasDoMestre'
import { comOLugar, foiMexido, plantaDoLugar, refeito, virarPonto } from './montar'
import { semOsLugares } from './tirar'

/**
 * O ROBÔ DOS LUGARES PRONTOS (as provas moram aqui; cada metade dos lugares tem o arquivo de teste dela, para as duas correrem juntas): cada lugar, em cada tamanho, com três sementes, num mapa em que já há coisa do mestre no meio. O que é dele não muda
 * nem fica embaixo; nada que barra nasce dentro de outra coisa que barra; e uma ficha de uma casa anda da entrada até cada ponto de visita, com as
 * portas abertas: a conta anda de quarto em quarto de casa, a uma distância das paredes que o corpo da ficha cabe.
 */

const GRADE = 50
const contador = (): (() => string) => {
  let n = 0
  return () => `id-${(n += 1)}`
}

/** Um mapa com uma casa, um armário, uma árvore e um lago bem no meio, onde o mestre está olhando. */
function mapaOcupado(): MapData {
  const cantos = [{ x: 1800, y: 1500 }, { x: 2300, y: 1500 }, { x: 2300, y: 1900 }, { x: 1800, y: 1900 }]
  const vazio = createEmptyMap('ocupado', 'Ocupado', 90, 80, GRADE)
  return {
    ...vazio,
    regions: [buildRegionFromPoints('casa', cantos)],
    walls: buildRoomEdgeWalls('casa', cantos, ['p0', 'p1', 'p2', 'p3']),
    props: [criarMovel('armario', { x: 2600, y: 1700 }, GRADE, 'armario')],
    carimbos: [{ id: 'arvore', tipo: 'copa-redonda', x: 2100, y: 2200, tamanho: 150, giro: 0 }],
    aguas: [{ id: 'lago', tipo: 'lago', cor: '#2f6f8f', pontos: [{ x: 1500, y: 2300 }, { x: 1900, y: 2300 }, { x: 1700, y: 2600 }] }],
  }
}

const daCaixa = (pontos: readonly { x: number; y: number }[]): Caixa => [Math.min(...pontos.map((p) => p.x)), Math.min(...pontos.map((p) => p.y)), Math.max(...pontos.map((p) => p.x)), Math.max(...pontos.map((p) => p.y))]

/** O que há de errado num lugar posto; vazio = nada. */
function defeitos(antes: MapData, escolhas: EscolhasDoLugar): string[] {
  const posto = comOLugar(antes, 0, escolhas, { alvo: { x: 2050, y: 1700 } }, contador())
  if (posto === null) return ['não coube']
  const { map, lugar } = posto
  const erros: string[] = []
  for (const lista of ['walls', 'regions', 'props', 'carimbos', 'aguas'] as const) {
    if ((antes[lista] ?? []).some((item, i) => map[lista]?.[i] !== item)) erros.push(`mudou ${lista} do mestre`)
  }
  const doLugar: Caixa = [lugar.x / GRADE, lugar.y / GRADE, (lugar.x + lugar.largura) / GRADE, (lugar.y + lugar.altura) / GRADE]
  if (caixasDoMestre(antes, GRADE).some((c) => caixasSeTocam(c, doLugar))) erros.push('nasceu por cima do que é do mestre')

  const novas = new Set(lugar.pecas.map((p) => p.id))
  // O que se lê não vira com a entrada.
  for (const { mobilia, rotation = 0 } of map.props.filter((p) => novas.has(p.id))) {
    if ((mobilia === 'portalDoPasseio' || mobilia === 'placarDoEstadio') && rotation > 90 && rotation < 270) erros.push(`${mobilia} de cabeça para baixo`)
    if (mobilia === 'torreDoRelogio' && rotation !== 0) erros.push('o 12 do relógio fora do alto')
  }
  const solidos = obstaculosDeObjeto(map.props.filter((p) => novas.has(p.id)), GRADE, 0)
  const paredes = map.walls.filter((w) => novas.has(w.id))
  // Peça que barra contra parede do lugar: amostra o contorno da parede de meia em meia casa.
  for (const s of solidos) {
    for (const w of paredes) {
      const passos = Math.max(1, Math.ceil(Math.hypot(w.x2 - w.x1, w.y2 - w.y1) / 10))
      for (let i = 0; i <= passos; i += 1) {
        const p = { x: w.x1 + ((w.x2 - w.x1) * i) / passos, y: w.y1 + ((w.y2 - w.y1) * i) / passos }
        if (dentro(s.contorno, p)) {
          erros.push(`${s.prop.mobilia} dentro de uma parede`)
          break
        }
      }
    }
  }
  for (let i = 0; i < solidos.length; i += 1) {
    for (let j = i + 1; j < solidos.length; j += 1) {
      const [a, b] = [solidos[i], solidos[j]]
      if (caixasSeTocam(daCaixa(a.contorno), daCaixa(b.contorno)) && (a.contorno.some((p) => dentro(b.contorno, p)) || b.contorno.some((p) => dentro(a.contorno, p)))) erros.push(`${a.prop.mobilia} em cima de ${b.prop.mobilia}`)
    }
  }

  const planta = plantaDoLugar(escolhas)
  const no = (p: readonly [number, number]): { x: number; y: number } => {
    const [x, y] = virarPonto(planta, escolhas.entrada, p)
    return { x: lugar.x + x * GRADE, y: lugar.y + y * GRADE }
  }
  const chegou = ondeAFichaChega(map, no(planta.entrada), [...map.walls.filter((w) => w.door === null), ...solidos.flatMap((s) => s.paredes)], doLugar)
  for (const visita of planta.visitas) if (!chegou(no(visita))) erros.push(`não chega em ${visita.map((v) => v.toFixed(1)).join(', ')}`)
  return erros
}

const PASSO = GRADE / 4
/** Meio corpo da ficha de uma casa, com a folga do vão da porta. */
const CORPO = GRADE * 0.4

/** Espalha a partir de `de` por onde o corpo passa; a resposta diz se um ponto ficou a até meia casa de onde ela chegou. */
function ondeAFichaChega(map: MapData, de: { x: number; y: number }, muros: readonly Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>[], [x0, y0, x1, y1]: Caixa): (p: { x: number; y: number }) => boolean {
  const [ox, oy] = [(x0 - 1) * GRADE, (y0 - 1) * GRADE]
  const [L, A] = [(x1 - x0 + 2) * 4, (y1 - y0 + 2) * 4]
  const fechado = new Uint8Array(L * A)
  for (const w of muros) {
    const de = (v: number, o: number): number => Math.max(0, Math.floor((v - CORPO - o) / PASSO))
    for (let l = de(Math.min(w.y1, w.y2), oy); l <= Math.min(A - 1, (Math.max(w.y1, w.y2) + CORPO - oy) / PASSO); l += 1) {
      for (let c = de(Math.min(w.x1, w.x2), ox); c <= Math.min(L - 1, (Math.max(w.x1, w.x2) + CORPO - ox) / PASSO); c += 1) {
        if (distanciaAoTrecho(ox + c * PASSO, oy + l * PASSO, w.x1, w.y1, w.x2, w.y2) < CORPO) fechado[l * L + c] = 1
      }
    }
  }
  const naAgua = aguaQueBarraNoPonto(map, 0)
  const indice = (p: { x: number; y: number }): number => Math.round((p.y - oy) / PASSO) * L + Math.round((p.x - ox) / PASSO)
  const chegou = new Uint8Array(L * A)
  const beira = [indice(de)]
  chegou[beira[0]] = 1
  for (let q = beira.pop(); q !== undefined; q = beira.pop()) {
    const c = q % L
    for (const n of [c > 0 ? q - 1 : -1, c < L - 1 ? q + 1 : -1, q - L, q + L]) {
      if (n < 0 || n >= L * A || chegou[n] === 1 || fechado[n] === 1 || naAgua({ x: ox + (n % L) * PASSO, y: oy + Math.floor(n / L) * PASSO }) !== null) continue
      chegou[n] = 1
      beira.push(n)
    }
  }
  return (p) => {
    const meio = indice(p)
    for (let l = -2; l <= 2; l += 1) for (let c = -2; c <= 2; c += 1) if (chegou[meio + l * L + c] === 1) return true
    return false
  }
}

function dentro(contorno: readonly { x: number; y: number }[], p: { x: number; y: number }): boolean {
  let d = false
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i, i += 1) {
    const [a, b] = [contorno[i], contorno[j]]
    if (a.y > p.y !== b.y > p.y && p.x < b.x + ((p.y - b.y) * (a.x - b.x)) / (a.y - b.y)) d = !d
  }
  return d
}

/** O que o mestre faz no lugar com as ferramentas de sempre: uma mudança por vez, e cada uma tem de contar. */
const MAO_DO_MESTRE: Readonly<Record<string, (map: MapData, dele: (id: string) => boolean) => MapData>> = {
  'objeto apagado': (map, dele) => ({ ...map, props: map.props.filter((p) => p.id !== map.props.find((q) => dele(q.id))?.id) }),
  'objeto de outra cor': (map, dele) => ({ ...map, props: map.props.map((p) => (dele(p.id) ? { ...p, tint: '#123456' } : p)) }),
  'porta trancada': (map, dele) => ({ ...map, walls: map.walls.map((w) => (dele(w.id) && w.door ? { ...w, door: { ...w.door, locked: true } } : w)) }),
  'sala com outro nome': (map, dele) => ({ ...map, regions: map.regions.map((r) => (dele(r.id) && r.room ? { ...r, room: { ...r.room, name: 'Do mestre' } } : r)) }),
  'chão de outro material': (map, dele) => ({ ...map, floor: map.floor.map((p) => (dele(p.id) ? { ...p, material: 'lama' } : p)) }),
  'água de outra cor': (map, dele) => ({ ...map, aguas: map.aguas?.map((a) => (dele(a.id) ? { ...a, cor: '#aa0000' } : a)) }),
  'mais gente': (map, dele) => ({ ...map, gente: map.gente?.map((a) => (dele(a.id) ? { ...a, quantidade: a.quantidade + 3 } : a)) }),
}

/** O mapa salvo e aberto de novo, como o do dono no dia seguinte. */
const doDisco = (map: MapData): MapData => deserializeMap(serializeMap(map))

export const provarOsLugares = (nome: string, TIPOS: readonly TipoDeLugar[]): void => { describe(nome, () => {
  it('cabem em volta do que é do mestre, sem peça dentro de peça, e uma ficha chega a cada visita', { timeout: 120_000 }, () => {
    const ocupado = mapaOcupado()
    const ruins: string[] = []
    TIPOS.forEach((tipo, t) => TAMANHOS_DO_LUGAR.forEach((tamanho, m) => [7, 1234, 90210].forEach((semente, s) => {
      // A entrada e a cor rodam junto, para as quatro voltas e as seis cores passarem por aqui.
      const escolhas: EscolhasDoLugar = { tipo, tamanho, semente, cor: CORES_DO_LUGAR[(t + m + s) % 6], entrada: ENTRADAS_DO_LUGAR[(t + m + s) % 4], gente: 'media' }
      for (const erro of defeitos(ocupado, escolhas)) ruins.push(`${tipo} ${tamanho} ${semente} entrada ${escolhas.entrada}: ${erro}`)
    })))
    expect(ruins).toEqual([])
  })

  it('a mesma semente repete o lugar; refazer troca só o que é dele, e tirar devolve o mapa de antes', () => {
    const ocupado = mapaOcupado()
    for (const tipo of TIPOS) {
      const escolhas: EscolhasDoLugar = { tipo, tamanho: 'pequeno', semente: 41, cor: 'azul', entrada: 0, gente: 'pouca' }
      const novoId = contador()
      const posto = comOLugar(ocupado, 0, escolhas, { alvo: { x: 2050, y: 1700 } }, novoId)
      if (posto === null) throw new Error(`${tipo}: não coube`)
      expect(plantaDoLugar(escolhas), tipo).toEqual(plantaDoLugar(escolhas))
      expect(plantaDoLugar({ ...escolhas, semente: 42 }), tipo).not.toEqual(plantaDoLugar(escolhas))
      const outro = refeito(posto.map, posto.lugar.id, { semente: 42, cor: 'verde' }, novoId)
      expect(outro?.map.lugares, tipo).toHaveLength(1)
      const { width: _w, height: _h, gente: _g, ...limpo } = semOsLugares(outro?.map ?? posto.map, outro?.map.lugares ?? [])
      const { width: _w2, height: _h2, ...esperado } = ocupado
      expect(limpo, tipo).toEqual(esperado)
    }
  })

  it('salvo e aberto de novo, o lugar é o que nasceu; a porta aberta no jogo não conta, e cada mudança do mestre conta', () => {
    const quantas = new Map<string, number>()
    let noParque = 0
    TIPOS.forEach((tipo, t) => TAMANHOS_DO_LUGAR.forEach((tamanho, m) => {
      const escolhas: EscolhasDoLugar = { tipo, tamanho, semente: 77 + m, cor: CORES_DO_LUGAR[(t + m) % 6], entrada: ENTRADAS_DO_LUGAR[(t + m) % 4], gente: 'media' }
      const posto = comOLugar(createEmptyMap('lugar', 'Lugar', 90, 80, GRADE), 0, escolhas, { alvo: { x: 2050, y: 1700 } }, contador(), { zona: 'parque-da-cidade' })
      if (posto === null) throw new Error(`${tipo}: não coube`)
      // Só quem passeia segue os horários do Parque: a plateia assiste.
      expect((posto.map.gente ?? []).filter((a) => a.zona !== undefined && a.fazer !== 'passeia'), `${tipo}: a plateia pararia de assistir`).toEqual([])
      noParque += (posto.map.gente ?? []).filter((a) => a.zona === 'parque-da-cidade').length
      const map = doDisco(posto.map)
      const lugar: LugarNoMapa | undefined = map.lugares?.[0]
      if (lugar === undefined) throw new Error(`${tipo}: o lugar não voltou do arquivo`)
      expect(foiMexido(map, lugar), `${tipo} ${tamanho} do disco`).toBe(false)
      const ids = new Set(lugar.pecas.map((p) => p.id))
      const jogando: MapData = { ...map, walls: map.walls.map((w) => (ids.has(w.id) && w.door ? { ...w, door: { ...w.door, open: !w.door.open } } : w)) }
      expect(foiMexido(jogando, lugar), `${tipo} ${tamanho} com a porta aberta`).toBe(false)
      for (const [mudanca, fazer] of Object.entries(MAO_DO_MESTRE)) {
        const mudado = fazer(map, (id) => ids.has(id))
        if (JSON.stringify(mudado) === JSON.stringify(map)) continue
        quantas.set(mudanca, (quantas.get(mudanca) ?? 0) + 1)
        expect(foiMexido(mudado, lugar), `${tipo} ${tamanho}: ${mudanca}`).toBe(true)
      }
    }))
    expect(noParque, 'ninguém passeia pelo Parque da cidade').toBeGreaterThan(0)
    expect([...quantas.keys()].sort(), 'alguma mudança não foi provada em lugar nenhum').toEqual(Object.keys(MAO_DO_MESTRE).sort())
  })
}) }

import { describe, expect, it } from 'vitest'
import { aguaQueBarraNoPonto } from '../../lib/agua/regra'
import { buildRegionFromPoints, buildRoomEdgeWalls } from '../../lib/drawingFactory'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { criarMovel } from '../../lib/mobilia'
import { obstaculosDeObjeto } from '../../lib/obstaculosDeObjeto'
import { mapaDoPiso } from '../../lib/pisos'
import type { MapData } from '../../types/map'
import { CORES_DO_LUGAR, ENTRADAS_DO_LUGAR, ESTADOS_DO_LUGAR, TAMANHOS_DO_LUGAR, TIPOS_DO_DIESELPUNK, type EscolhasDoLugar } from '../../types/mapa/lugares'
import { distanciaAoTrecho } from '../cidade/contas'
import { comOLugar, foiMexido, plantaDoLugar, virarPonto } from '../lugares/montar'
import { semOsLugares } from '../lugares/tirar'

/**
 * O ROBÔ DOS LUGARES DO DIESELPUNK: 60 sementes por lugar, com o tamanho, a entrada, o estado e as chaminés rodando juntos. Nada do mestre muda;
 * nenhuma peça que barra nasce em outra nem numa parede; a ficha vai da entrada a cada ponto de visita de cada andar, por porta e escada; e tirar
 * o lugar devolve o mapa. Em 1 de cada 6, o mapa salvo e aberto não parece mexido, e cada mudança do mestre conta.
 */

const GRADE = 50
const SEMENTES = 60
const PASSO = GRADE / 4
/** Meio corpo da ficha de uma casa, com a folga do vão da porta. */
const CORPO = GRADE * 0.4

type Xy = { readonly x: number; readonly y: number }

function mapaDoMestre(): MapData {
  const cantos = [{ x: 1800, y: 1500 }, { x: 2300, y: 1500 }, { x: 2300, y: 1900 }, { x: 1800, y: 1900 }]
  const vazio = createEmptyMap('ocupado', 'Ocupado', 100, 90, GRADE)
  return { ...vazio, regions: [buildRegionFromPoints('casa', cantos)], walls: buildRoomEdgeWalls('casa', cantos, ['p0', 'p1', 'p2', 'p3']), props: [criarMovel('armario', { x: 2600, y: 1700 }, GRADE, 'armario')] }
}

function dentro(contorno: readonly Xy[], p: Xy): boolean {
  let d = false
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i, i += 1) {
    const [a, b] = [contorno[i], contorno[j]]
    if (a.y > p.y !== b.y > p.y && p.x < b.x + ((p.y - b.y) * (a.x - b.x)) / (a.y - b.y)) d = !d
  }
  return d
}

/** O que o mestre faz no lugar com as ferramentas de sempre: cada mudança tem de contar. */
const MAO_DO_MESTRE: Readonly<Record<string, (map: MapData, dele: (id: string) => boolean) => MapData>> = {
  'máquina desligada': (map, dele) => ({ ...map, props: map.props.map((p) => (dele(p.id) ? { ...p, efeitos: { giro: { desligado: true }, agua: { valor: 7 } } } : p)) }),
  'objeto apagado': (map, dele) => ({ ...map, props: map.props.filter((p) => p.id !== map.props.find((q) => dele(q.id))?.id) }),
  'telhado de outra forma': (map, dele) => ({ ...map, regions: map.regions.map((r) => (dele(r.id) && r.room ? { ...r, room: { ...r.room, telhado: { forma: 'jardim' } } } : r)) }),
  'escada mais larga': (map, dele) => ({ ...map, stairs: map.stairs.map((s) => (dele(s.id) ? { ...s, stepWidth: s.stepWidth + 20 } : s)) }),
  'linha apagada': (map, dele) => ({ ...map, trilhos: map.trilhos?.filter((t) => !dele(t.id)) }),
}

function defeitos(antes: MapData, escolhas: EscolhasDoLugar, comDisco: boolean): string[] {
  let n = 0
  const posto = comOLugar(antes, 0, escolhas, { alvo: { x: 2050, y: 1700 } }, () => `id-${(n += 1)}`)
  if (posto === null) return ['não coube']
  const { map, lugar } = posto
  const planta = plantaDoLugar(escolhas)
  const erros: string[] = []
  for (const lista of ['walls', 'regions', 'props'] as const) if (antes[lista].some((item, i) => map[lista][i] !== item)) erros.push(`mudou ${lista} do mestre`)
  if ((planta.trem === undefined ? 0 : 1) !== (map.trens ?? []).length) erros.push('o trem não coube na linha')

  const novas = new Set(lugar.pecas.map((p) => p.id))
  const no = (p: readonly [number, number]): Xy => {
    const [x, y] = virarPonto(planta, escolhas.entrada, p)
    return { x: lugar.x + x * GRADE, y: lugar.y + y * GRADE }
  }
  const [ox, oy] = [lugar.x - GRADE, lugar.y - GRADE]
  const [L, A] = [Math.round(lugar.largura / GRADE + 2) * 4, Math.round(lugar.altura / GRADE + 2) * 4]
  const indice = (p: Xy): number => Math.round((p.y - oy) / PASSO) * L + Math.round((p.x - ox) / PASSO)

  const andares = [{ desnivel: 0, visitas: planta.visitas }, ...(planta.andares ?? [])]
  const fechados = new Map<number, Uint8Array>()
  for (const { desnivel } of andares) {
    const daqui = mapaDoPiso(map, desnivel)
    const paredes = daqui.walls.filter((w) => novas.has(w.id))
    const solidos = obstaculosDeObjeto(daqui.props.filter((p) => novas.has(p.id)), GRADE, desnivel)
    solidos.forEach((s, i) => {
      const naParede = paredes.some((w) => {
        const passos = Math.max(1, Math.ceil(Math.hypot(w.x2 - w.x1, w.y2 - w.y1) / 10))
        return Array.from({ length: passos + 1 }, (_, k) => ({ x: w.x1 + ((w.x2 - w.x1) * k) / passos, y: w.y1 + ((w.y2 - w.y1) * k) / passos })).some((p) => dentro(s.contorno, p))
      })
      if (naParede) erros.push(`andar ${desnivel}: ${s.prop.mobilia} dentro de uma parede`)
      for (const outro of solidos.slice(i + 1)) if (s.contorno.some((p) => dentro(outro.contorno, p)) || outro.contorno.some((p) => dentro(s.contorno, p))) erros.push(`andar ${desnivel}: ${s.prop.mobilia} em cima de ${outro.prop.mobilia}`)
    })
    const fechado = new Uint8Array(L * A)
    for (const w of [...paredes.filter((x) => x.door === null), ...solidos.flatMap((s) => s.paredes)]) {
      const de = (v: number, o: number): number => Math.max(0, Math.floor((v - CORPO - o) / PASSO))
      for (let l = de(Math.min(w.y1, w.y2), oy); l <= Math.min(A - 1, (Math.max(w.y1, w.y2) + CORPO - oy) / PASSO); l += 1) {
        for (let c = de(Math.min(w.x1, w.x2), ox); c <= Math.min(L - 1, (Math.max(w.x1, w.x2) + CORPO - ox) / PASSO); c += 1) if (distanciaAoTrecho(ox + c * PASSO, oy + l * PASSO, w.x1, w.y1, w.x2, w.y2) < CORPO) fechado[l * L + c] = 1
      }
    }
    const naAgua = aguaQueBarraNoPonto(daqui, desnivel)
    if ((daqui.aguas ?? []).length > 0) for (let q = 0; q < fechado.length; q += 1) if (naAgua({ x: ox + (q % L) * PASSO, y: oy + Math.floor(q / L) * PASSO }) !== null) fechado[q] = 1
    fechados.set(desnivel, fechado)
  }

  // Da entrada a tudo o que se alcança; a escada pisada abre o andar do outro lado, no mesmo ponto.
  const chegou = new Map(andares.map(({ desnivel }) => [desnivel, new Set<number>()]))
  const perto = (desnivel: number, p: Xy): number[] => [-2, -1, 0, 1, 2].flatMap((l) => [-2, -1, 0, 1, 2].map((c) => indice(p) + l * L + c)).filter((q) => fechados.get(desnivel)?.[q] === 0)
  const espalhar = (desnivel: number, comeco: readonly number[]): void => {
    const [fechado, ja] = [fechados.get(desnivel), chegou.get(desnivel)]
    if (fechado === undefined || ja === undefined) return
    const beira = comeco.filter((q) => !ja.has(q))
    beira.forEach((q) => ja.add(q))
    for (let q = beira.pop(); q !== undefined; q = beira.pop()) {
      const c = q % L
      for (const v of [c > 0 ? q - 1 : -1, c < L - 1 ? q + 1 : -1, q - L, q + L]) {
        if (v < 0 || v >= L * A || fechado[v] === 1 || ja.has(v)) continue
        ja.add(v)
        beira.push(v)
      }
    }
  }
  const alcanca = (desnivel: number, p: Xy): boolean => perto(desnivel, p).some((q) => chegou.get(desnivel)?.has(q) === true)
  espalhar(0, perto(0, no(planta.entrada)))
  // Uma volta por escada basta: cada uma abre no máximo um andar novo.
  for (let volta = 0; volta < (planta.escadas ?? []).length; volta += 1) {
    for (const { de, noAndar, leva } of planta.escadas ?? []) if (alcanca(noAndar, no(de))) espalhar(leva, perto(leva, no(de)))
  }
  for (const { desnivel, visitas } of andares) for (const v of visitas) if (!alcanca(desnivel, no(v))) erros.push(`andar ${desnivel}: não chega em ${v.map((x) => x.toFixed(1)).join(', ')}`)

  // As listas que nascem com o lugar ficam no mapa, vazias.
  const { width: _w, height: _h, gente: _g, aguas: _a, ...limpo } = semOsLugares(map, map.lugares ?? [])
  const { width: _w2, height: _h2, ...esperado } = antes
  if (JSON.stringify(limpo) !== JSON.stringify(esperado)) erros.push('tirar não devolve o mapa de antes')

  if (comDisco) {
    const aberto = deserializeMap(serializeMap(map))
    const dele = aberto.lugares?.[0]
    if (dele === undefined || foiMexido(aberto, dele)) return [...erros, 'salvo e aberto parece mexido']
    const doLugar = new Set(dele.pecas.map((p) => p.id))
    for (const [nome, mao] of Object.entries(MAO_DO_MESTRE)) {
      const mudado = mao(aberto, (id) => doLugar.has(id))
      if (JSON.stringify(mudado) !== JSON.stringify(aberto) && !foiMexido(mudado, dele)) erros.push(`${nome} não conta como mexido`)
    }
  }
  return erros
}

describe('os lugares do dieselpunk', () => {
  it('cabem, deixam a ficha chegar a todo andar e saem sem rastro, em 60 sementes por lugar', { timeout: 180_000 }, () => {
    const mestre = mapaDoMestre()
    const ruins: string[] = []
    for (const tipo of TIPOS_DO_DIESELPUNK) {
      for (let s = 0; s < SEMENTES; s += 1) {
        const escolhas: EscolhasDoLugar = {
          tipo, semente: 97 * s + 5, tamanho: TAMANHOS_DO_LUGAR[s % 3], cor: CORES_DO_LUGAR[s % 6], entrada: ENTRADAS_DO_LUGAR[s % 4], gente: 'media',
          estado: ESTADOS_DO_LUGAR[Math.floor(s / 3) % 3], hora: s % 2 === 0 ? 'dia' : 'noite', ...(s % 5 === 0 ? { chamines: 6 } : {}),
        }
        for (const erro of defeitos(mestre, escolhas, s % 6 === 0)) ruins.push(`${tipo} ${escolhas.tamanho} ${escolhas.estado} semente ${escolhas.semente} entrada ${escolhas.entrada}: ${erro}`)
      }
    }
    expect(ruins).toEqual([])
  })
})

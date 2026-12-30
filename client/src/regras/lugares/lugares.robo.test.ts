import { describe, expect, it } from 'vitest'
import { aguaQueBarraNoPonto } from '../../lib/agua/regra'
import { acharCaminhoNaMalha } from '../../lib/caminhamento/busca'
import { montarMalha } from '../../lib/caminhamento/marcos'
import { buildRegionFromPoints, buildRoomEdgeWalls } from '../../lib/drawingFactory'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import { obstaculosDeObjeto } from '../../lib/obstaculosDeObjeto'
import type { MapData, Wall } from '../../types/map'
import { CORES_DO_LUGAR, ENTRADAS_DO_LUGAR, TAMANHOS_DO_LUGAR, TIPOS_DE_LUGAR, type EscolhasDoLugar } from '../../types/mapa/lugares'
import { caixasSeTocam, type Caixa } from '../cidade/contas'
import { caixasDoMestre } from '../cidade/pronta/coisasDoMestre'
import { comOLugar, foiMexido, plantaDoLugar, refeito, virarPonto } from './montar'
import { semOsLugares } from './tirar'

/**
 * O ROBÔ DOS LUGARES PRONTOS: cada lugar, em cada tamanho, com três sementes, num mapa em que já há coisa do mestre no meio. O que é dele não muda
 * nem fica embaixo; nada que barra nasce dentro de outra coisa que barra; e uma ficha de uma casa anda da entrada até cada ponto de visita, com as
 * portas abertas, pela mesma busca de caminho do jogo.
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

const abertas = (walls: readonly Wall[]): Wall[] => walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, open: true } }))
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
  const muros = [...abertas(map.walls), ...solidos.flatMap((s) => s.paredes)]
  const malha = montarMalha({ walls: muros, grid: GRADE, width: map.width * GRADE, height: map.height * GRADE }, GRADE * 0.4)
  const naAgua = aguaQueBarraNoPonto(map, 0)
  const mascara = (x: number, y: number): boolean => naAgua({ x, y }) === null
  for (const visita of planta.visitas) {
    const { ok } = acharCaminhoNaMalha(malha, muros, { de: no(planta.entrada), para: no(visita), fichas: [], mascara })
    if (!ok) erros.push(`não chega em ${visita.map((v) => v.toFixed(1)).join(', ')}`)
  }
  return erros
}

function dentro(contorno: readonly { x: number; y: number }[], p: { x: number; y: number }): boolean {
  let d = false
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i, i += 1) {
    const [a, b] = [contorno[i], contorno[j]]
    if (a.y > p.y !== b.y > p.y && p.x < b.x + ((p.y - b.y) * (a.x - b.x)) / (a.y - b.y)) d = !d
  }
  return d
}

describe('os lugares prontos', () => {
  it('cabem em volta do que é do mestre, sem peça dentro de peça, e uma ficha chega a cada visita', { timeout: 300_000 }, () => {
    const ocupado = mapaOcupado()
    const ruins: string[] = []
    TIPOS_DE_LUGAR.forEach((tipo, t) => TAMANHOS_DO_LUGAR.forEach((tamanho, m) => [7, 1234, 90210].forEach((semente, s) => {
      // A entrada e a cor rodam junto, para as quatro voltas e as seis cores passarem por aqui.
      const escolhas: EscolhasDoLugar = { tipo, tamanho, semente, cor: CORES_DO_LUGAR[(t + m + s) % 6], entrada: ENTRADAS_DO_LUGAR[(t + m + s) % 4], gente: 'media' }
      for (const erro of defeitos(ocupado, escolhas)) ruins.push(`${tipo} ${tamanho} ${semente} entrada ${escolhas.entrada}: ${erro}`)
    })))
    expect(ruins).toEqual([])
  })

  it('a mesma semente repete o lugar; refazer troca só o que é dele, e tirar devolve o mapa de antes', () => {
    const ocupado = mapaOcupado()
    for (const tipo of TIPOS_DE_LUGAR) {
      const escolhas: EscolhasDoLugar = { tipo, tamanho: 'pequeno', semente: 41, cor: 'azul', entrada: 0, gente: 'pouca' }
      const novoId = contador()
      const posto = comOLugar(ocupado, 0, escolhas, { alvo: { x: 2050, y: 1700 } }, novoId)
      if (posto === null) throw new Error(`${tipo}: não coube`)
      expect(plantaDoLugar(escolhas), tipo).toEqual(plantaDoLugar(escolhas))
      expect(plantaDoLugar({ ...escolhas, semente: 42 }), tipo).not.toEqual(plantaDoLugar(escolhas))
      expect(foiMexido(posto.map, posto.lugar), tipo).toBe(false)
      const semUma: MapData = { ...posto.map, props: posto.map.props.filter((p) => p.id !== posto.lugar.pecas.find((q) => q.tipo === 'objeto')?.id) }
      expect(foiMexido(semUma, posto.lugar), tipo).toBe(true)
      const outro = refeito(posto.map, posto.lugar.id, { semente: 42, cor: 'verde' }, novoId)
      expect(outro?.map.lugares, tipo).toHaveLength(1)
      const { width: _w, height: _h, gente: _g, ...limpo } = semOsLugares(outro?.map ?? posto.map, outro?.map.lugares ?? [])
      const { width: _w2, height: _h2, ...esperado } = ocupado
      expect(limpo, tipo).toEqual(esperado)
    }
  })
})

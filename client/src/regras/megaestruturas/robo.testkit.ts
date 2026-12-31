/**
 * O ROBÔ DAS MEGAESTRUTURAS: põe uma num mapa que já tem coisas do mestre e anda por ela como a ficha de um jogador, com a parede, o objeto que barra,
 * a água, a beira do poço e o alto da muralha segurando. Devolve o que achou de errado, em frases. Fica fora do `.test.ts` para o desenhista
 * rodar uma semente só e ver a planta.
 */
import { aguaQueBarraNoPonto } from '../../lib/agua/regra'
import { buildRegionFromPoints, buildRoomEdgeWalls } from '../../lib/drawingFactory'
import { espessuraDoMaterial } from '../../lib/faixasDaParede'
import { luzDoObjeto } from '../../lib/luzDoFogo'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { criarMovel } from '../../lib/mobilia'
import { obstaculosDeObjeto, paredesParaAndarDoJogador } from '../../lib/obstaculosDeObjeto'
import { mapaDoPiso } from '../../lib/pisos'
import type { MapData } from '../../types/map'
import type { EscolhasDaMega } from '../../types/mapa/megaestruturas'
import { distanciaAoTrecho } from '../cidade/contas'
import { girarPonto } from './levantar'
import { megaMexida } from './marca'
import { comAMega } from './montar'
import type { PlantaDaMega } from './obra'
import { plantaDaMega } from './planta'
import { semAMega } from './tirar'

export const GRADE = 50
/** Fino o bastante para a porta torta da casa girada ter dois pontos no vão. */
const POR_CASA = 5
const PASSO = GRADE / POR_CASA
/** Meio corpo da ficha de uma casa, com a folga do vão da porta. */
const CORPO = GRADE * 0.4
/** Quanto a peça pode entrar na tinta da parede sem parecer dentro dela, em px. */
const ENCOSTA = 2
/** O que mora por cima do vão, ou no fundo dele. */
const NO_VAO: ReadonlySet<string> = new Set(['ponteDeTrelica', 'sombraDeColosso', 'nuvemSolta', 'geiserDeVapor', 'passarosLonge', 'letreiroDeco'])

type Xy = { readonly x: number; readonly y: number }

export function mapaDoMestre(): MapData {
  const cantos = [{ x: 1800, y: 1500 }, { x: 2300, y: 1500 }, { x: 2300, y: 1900 }, { x: 1800, y: 1900 }]
  const vazio = createEmptyMap('ocupado', 'Ocupado', 60, 50, GRADE)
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

/** Os andares da planta, do dela em diante, com o que se visita em cada um. */
const andaresDe = (planta: PlantaDaMega): readonly { readonly desnivel: number; readonly visitas: PlantaDaMega['visitas'] }[] => [{ desnivel: 0, visitas: planta.visitas }, ...(planta.andares ?? [])]

/** O que o mestre faz nela com as ferramentas de sempre: cada mudança tem de contar para o Refazer perguntar. */
const MAO_DO_MESTRE: Readonly<Record<string, (map: MapData, dela: (id: string) => boolean) => MapData>> = {
  'objeto movido': (map, dela) => ({ ...map, props: map.props.map((p) => (dela(p.id) ? { ...p, x: p.x + 5 } : p)) }),
  'objeto apagado': (map, dela) => ({ ...map, props: map.props.filter((p) => p.id !== map.props.find((q) => dela(q.id))?.id) }),
  'parede de outra cor': (map, dela) => ({ ...map, walls: map.walls.map((w) => (dela(w.id) ? { ...w, color: '#123456' } : w)) }),
}

export interface Andou {
  readonly erros: readonly string[]
  readonly map: MapData | null
}

export function andarNaMega(antes: MapData, escolhas: EscolhasDaMega, comDisco: boolean): Andou {
  let n = 0
  const planta = plantaDaMega(escolhas)
  const posta = comAMega(antes, 0, escolhas, planta, { x: 2050, y: 1700 }, () => `id-${(n += 1)}`)
  if (posta === null) return { erros: ['não coube'], map: null }
  const { map, mega } = posta
  const erros: string[] = []
  for (const lista of ['walls', 'regions', 'props'] as const) if (antes[lista].some((item, i) => map[lista][i] !== item)) erros.push(`mudou ${lista} do mestre`) // as const: três listas do mapa
  if (mega.placa === undefined || map.props.find((p) => p.id === mega.placa)?.luminoso?.texto !== mega.nome) erros.push('nasceu sem o nome na placa')

  const novas = new Set(mega.pecas.map((p) => p.id))
  const no = (p: readonly [number, number]): Xy => {
    const [x, y] = girarPonto(planta, escolhas.entrada, p)
    return { x: mega.x + x * GRADE, y: mega.y + y * GRADE }
  }
  /** Um ponto do mapa de volta às casas da planta, para o erro dizer onde é. */
  const onde = ({ x, y }: Xy): string => {
    const [px, py] = [(x - mega.x) / GRADE, (y - mega.y) / GRADE]
    const [cx, cy] = [mega.largura / GRADE, mega.altura / GRADE]
    const [a, b] = escolhas.entrada === 0 ? [px, py] : escolhas.entrada === 1 ? [py, cx - px] : escolhas.entrada === 2 ? [cx - px, cy - py] : [cy - py, px]
    return `${a.toFixed(1)}, ${b.toFixed(1)}`
  }
  if (escolhas.estado !== 'funcionando') for (const p of map.props) if (novas.has(p.id) && luzDoObjeto(p) !== null) erros.push(`${p.mobilia} aceso`)

  // A luz vem de cima e da esquerda do mapa, seja qual for a entrada: a sombra cai para o outro lado, dentro do terreno dela.
  const parede = map.props.filter((p) => p.mobilia === 'barragemReta')
  const quemFaz: Xy = parede.length === 0 ? { x: mega.x + mega.largura / 2, y: mega.y + mega.altura / 2 } : { x: parede.reduce((s, p) => s + p.x, 0) / parede.length, y: parede.reduce((s, p) => s + p.y, 0) / parede.length }
  for (const p of map.props) {
    if (p.mobilia !== 'sombraDeColosso') continue
    if (p.x <= quemFaz.x || p.y <= quemFaz.y) erros.push('a sombra cai contra a luz')
    if (p.x - p.width / 2 < mega.x || p.y - p.height / 2 < mega.y || p.x + p.width / 2 > mega.x + mega.largura || p.y + p.height / 2 > mega.y + mega.altura) erros.push('a sombra vaza do terreno dela')
  }

  const [ox, oy] = [mega.x - GRADE, mega.y - GRADE]
  const [L, A] = [Math.round(mega.largura / GRADE + 2) * POR_CASA, Math.round(mega.altura / GRADE + 2) * POR_CASA]
  const indice = (p: Xy): number => Math.round((p.y - oy) / PASSO) * L + Math.round((p.x - ox) / PASSO)
  const andares = andaresDe(planta)
  const fechados = new Map<number, Uint8Array>()
  const portas: { readonly desnivel: number; readonly em: Xy }[] = []
  for (const { desnivel } of andares) {
    const daqui = mapaDoPiso(map, desnivel)
    const paredes = daqui.walls.filter((w) => novas.has(w.id))
    for (const w of paredes) if (w.door !== null) portas.push({ desnivel, em: { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 } })
    const delas = daqui.props.filter((p) => novas.has(p.id))
    const solidos = obstaculosDeObjeto(delas, GRADE, desnivel)
    solidos.forEach((s, i) => {
      const naParede = paredes.find((w) => {
        const longo = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
        const passos = Math.max(1, Math.ceil(longo / 10))
        const meia = Math.max(0, espessuraDoMaterial(w, GRADE) / 2 - ENCOSTA)
        const [nx, ny] = [-(w.y2 - w.y1) / longo, (w.x2 - w.x1) / longo]
        return [-meia, 0, meia].some((f) => Array.from({ length: passos + 1 }, (_, k) => ({ x: w.x1 + ((w.x2 - w.x1) * k) / passos + nx * f, y: w.y1 + ((w.y2 - w.y1) * k) / passos + ny * f })).some((p) => dentro(s.contorno, p)))
      })
      if (naParede !== undefined) erros.push(`andar ${desnivel}: ${s.prop.mobilia} dentro de uma parede em ${onde(s.prop)}`)
      for (const outro of solidos.slice(i + 1)) if (outro.prop.id !== s.prop.id && (s.contorno.some((p) => dentro(outro.contorno, p)) || outro.contorno.some((p) => dentro(s.contorno, p)))) erros.push(`andar ${desnivel}: ${s.prop.mobilia} em cima de ${outro.prop.mobilia} em ${onde(s.prop)}`)
    })
    for (const p of delas) if (!NO_VAO.has(p.mobilia ?? '') && (daqui.abismos ?? []).some((a) => dentro(a.pontos, p))) erros.push(`andar ${desnivel}: ${p.mobilia} no vão em ${onde(p)}`)
    const fechado = new Uint8Array(L * A)
    for (const w of paredesParaAndarDoJogador(daqui.walls, daqui, desnivel, null)) {
      if ((w.door ?? null) !== null) continue
      const de = (v: number, o: number): number => Math.max(0, Math.floor((v - CORPO - o) / PASSO))
      for (let l = de(Math.min(w.y1, w.y2), oy); l <= Math.min(A - 1, (Math.max(w.y1, w.y2) + CORPO - oy) / PASSO); l += 1) {
        for (let c = de(Math.min(w.x1, w.x2), ox); c <= Math.min(L - 1, (Math.max(w.x1, w.x2) + CORPO - ox) / PASSO); c += 1) if (distanciaAoTrecho(ox + c * PASSO, oy + l * PASSO, w.x1, w.y1, w.x2, w.y2) < CORPO) fechado[l * L + c] = 1
      }
    }
    if ((daqui.aguas ?? []).length > 0) {
      const naAgua = aguaQueBarraNoPonto(daqui, desnivel)
      for (let q = 0; q < fechado.length; q += 1) if (naAgua({ x: ox + (q % L) * PASSO, y: oy + Math.floor(q / L) * PASSO }) !== null) fechado[q] = 1
    }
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
  const escadas = planta.escadas ?? []
  for (let volta = 0; volta < escadas.length; volta += 1) {
    for (const { de, ate, noAndar, leva } of escadas) {
      if (alcanca(noAndar, no(de))) espalhar(leva, perto(leva, no(ate)))
      if (alcanca(leva, no(ate))) espalhar(noAndar, perto(noAndar, no(de)))
    }
  }
  for (const { desnivel, visitas } of andares) {
    if (desnivel !== 0 && !escadas.some((e) => e.leva === desnivel || e.noAndar === desnivel)) erros.push(`andar ${desnivel}: sem escada`)
    for (const v of visitas) if (!alcanca(desnivel, no(v))) erros.push(`andar ${desnivel}: não chega em ${v.map((x) => x.toFixed(1)).join(', ')}`)
  }
  for (const { desnivel, em } of portas) if (!alcanca(desnivel, em)) erros.push(`andar ${desnivel}: não chega na porta de ${onde(em)}`)

  // As listas que nascem com ela ficam no mapa, vazias; a hora é da cena, e fica.
  const { gente: _g, aguas: _a, abismos: _b, plataformas: _p, carimbos: _c, alturas: _d, megaestruturas: _m, periodoFixo: _e, ...limpo } = semAMega(map, mega)
  if (JSON.stringify(limpo) !== JSON.stringify(antes)) erros.push('tirar não devolve o mapa de antes')
  if ([_g, _a, _b, _p, _c, _m].some((lista) => (lista ?? []).length > 0)) erros.push('tirar deixa coisa para trás')

  if (comDisco) {
    const aberto = deserializeMap(serializeMap(map))
    const dela = aberto.megaestruturas?.[0]
    if (dela === undefined || megaMexida(aberto, dela)) return { erros: [...erros, 'salva e aberta parece mexida'], map }
    const doLugar = new Set(dela.pecas.map((p) => p.id))
    for (const [nome, mao] of Object.entries(MAO_DO_MESTRE)) if (!megaMexida(mao(aberto, (id) => doLugar.has(id)), dela)) erros.push(`${nome} não conta como mexida`)
  }
  return { erros, map }
}

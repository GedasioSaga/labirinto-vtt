/**
 * A CIDADE LEMBRADA FICA COMO ELA A VIU: a tabela inteira. Nas linhas, o que o mestre muda na cidade com mar; nas colunas, onde ela
 * está: longe do que já conhece, olhando, e de volta lá. A cidade é outra a cada volta: a ilha nunca mexida, a já levada uma vez, e a
 * que ela viu sair do lugar.
 *
 * A régua: de longe, as mensagens são, letra por letra, as de um mapa que não mudou. Olhando e ao voltar, o que está à vista é o que
 * veria quem chegou agora.
 */
import { describe, expect, it } from 'vitest'
import { chavesDasCelulas } from '../lib/agua/celulasDoRecorte'
import { cenaDoMapa, comACidade, contaDoGesto, gestoNoMapa } from '../regras/cidade/noMapa'
import { dentroDoContorno, distanciaDaLinha, type Ponto } from '../regras/cidade/contas'
import type { GestoPedido } from '../regras/cidade/gestos'
import { cidadeErguida, comIlhas, GRADE as G } from '../regras/cidade/mar/mar.testkit'
import { terrasDaTela } from '../regras/cidade/mar/ilhas/noMapa'
import { beiraDaTerra, pontoNaTerra, type Terra, type TerrasDoMar } from '../regras/cidade/mar/ilhas/terras'
import { MURALHA_PADRAO } from '../regras/cidade/muralha'
import type { FloorPiece, MapData, Token } from '../types/map'
import { createHostSession } from './hostSession'

const RAIO = 12
/** Da borda da vista para dentro, em casas: ali as duas telas têm de ser iguais. */
const DENTRO_DA_VISTA = 3
/** Meia casa e um pouco: o ponto conta quando a casa inteira dele está à vista. */
const FOLGA = 0.6
/** Quantos gestos mudaram mesmo a cidade: a tabela não pode passar por não ter mexido em nada. */
const MUDANCAS_NO_MINIMO = 45
const longeDe = ([ax, ay]: Ponto, [bx, by]: Ponto): number => Math.hypot(ax - bx, ay - by)

function fazer(map: MapData, pedido: GestoPedido): MapData {
  const gesto = gestoNoMapa(map, pedido)
  return gesto === null ? map : comACidade(map, contaDoGesto(cenaDoMapa(map), gesto))
}

const ficha = (id: string, [x, y]: Ponto): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null })
const com = (map: MapData, onde: Ponto): MapData => ({ ...map, offFloor: 'free', tokens: [ficha('ana', onde)] })

interface NoFio { readonly textos: readonly string[]; readonly tela: MapData; readonly vista: readonly (readonly Ponto[])[] }

/** O que chega a ela, passo a passo, em texto, o último mapa que ela recebeu e o que ela via nele, em casas. */
function fio(mapas: readonly MapData[]): NoFio {
  let n = 0
  const s = createHostSession({ code: 'CD12AB', visionRadius: RAIO * G, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 1e9 })
  const [oi] = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapas[0]).outbound.map((o) => o.msg)
  if (oi?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(oi.playerId, 'ana')
  let tela: MapData | null = null
  let vista: readonly (readonly Ponto[])[] = []
  const textos = mapas.map((m) => {
    const dela = s.broadcast(m).outbound.filter((o) => o.clientId === 'ana').map((o) => o.msg)
    for (const msg of dela) if (msg.type === 'snapshot') [tela, vista] = [msg.map, msg.vision.map((p) => p.map(({ x, y }): Ponto => [x / G, y / G]))]
    return JSON.stringify(dela)
  })
  if (tela === null) throw new Error('ela não recebeu tela')
  return { textos, tela, vista }
}

const cabe = (terras: TerrasDoMar, terra: Terra, [dx, dy]: Ponto): boolean => terras.cabeAli(terra, beiraDaTerra(terra).map(([x, y]): Ponto => [x + dx, y + dy]))
const PASSOS = [16, 12, 9, 6].flatMap((d): Ponto[] => [[d, 0], [0, d], [-d, 0], [0, -d]])

interface Ilha { readonly em: Ponto; readonly passo: Ponto; readonly longe: Ponto; readonly outra: Ponto }

/** As ilhas desta cidade que têm para onde ir, com um lugar de outra bem longe de cada uma. */
function ilhasQueAndam(map: MapData): Ilha[] {
  const terras = terrasDaTela(map)
  const ilhas = terras?.todas.filter((t) => t.ehIlha) ?? []
  if (terras === null) return []
  return ilhas.flatMap((terra): Ilha[] => {
    const em = pontoNaTerra(terras, terra)
    const passo = PASSOS.find((p) => cabe(terras, terra, p))
    const outras = ilhas.filter((t) => t !== terra).map((t) => pontoNaTerra(terras, t)).sort((a, b) => longeDe(a, em) - longeDe(b, em))
    const longe = outras.at(-1)
    return passo === undefined || longe === undefined || longeDe(longe, em) < 60 ? [] : [{ em, passo, longe, outra: outras[0] }]
  })
}

/** O que o mestre faz com a ilha e em volta dela. */
function gestos(map: MapData, { em, passo: [dx, dy], outra }: Ilha): readonly (readonly [string, MapData])[] {
  const cidade = map.cidade
  if (cidade === undefined) throw new Error('sem cidade')
  const perto = cidade.bairros.map((b) => ({ b, d: longeDe(em, b.contorno[0]) })).sort((a, b) => a.d - b.d)[0]?.b
  const terra = terrasDaTela(map)?.donoDe(em[0], em[1])
  const beira = terra === undefined || terra === null ? em : beiraDaTerra(terra)[0]
  const fora: Ponto = [beira[0] + (beira[0] - em[0]) * 0.4, beira[1] + (beira[1] - em[1]) * 0.4]
  const pincel: Extract<GestoPedido, { tipo: 'puxarABeira' }> = { tipo: 'puxarABeira', traco: [em], faz: 'agua', jeito: 'pincel', tamanho: 8, beira: 'praia' }
  const ruaDaIlha = map.floor.find((p) => p.obra === undefined && p.shape.kind === 'corridor' && p.shape.points.some(({ x, y }) => longeDe([x / G, y / G], em) < 6))
  const muralha: Ponto[] = [[em[0] - 7, em[1] - 4], [em[0], em[1] - 6], [em[0] + 7, em[1] - 4]]
  return [
    ['levar', fazer(map, { tipo: 'moverIlha', em, dx, dy })],
    ['levar 3 casas', fazer(map, { tipo: 'moverIlha', em, dx: Math.sign(dx) * 3, dy: Math.sign(dy) * 3 })],
    ['girar', fazer(map, { tipo: 'moverIlha', em, dx: 0, dy: 0, giro: 40 })],
    ['redimensionar', fazer(map, { tipo: 'refazerIlha', em, muda: { r: 9 } })],
    ['refazer com vila', fazer(map, { tipo: 'refazerIlha', em, muda: { tem: 'vila' } })],
    ['refazer com ruína', fazer(map, { tipo: 'refazerIlha', em, muda: { tem: 'ruina' } })],
    ['apagar', fazer(map, { tipo: 'apagarIlha', em })],
    ['mar pintado', fazer(map, pincel)],
    ['terra pintada', fazer(map, { ...pincel, traco: [fora], faz: 'terra' })],
    ['cais', fazer(map, { tipo: 'puxarRua', id: 'cais-novo', traco: [beira, em], largura: 4, chao: 'paralelepipedo', feitio: 'cais' })],
    ['píer', fazer(map, { tipo: 'puxarRua', id: 'pier-novo', traco: [beira, fora], largura: 2.5, chao: 'paralelepipedo', feitio: 'pier' })],
    ['ponte', fazer(map, { tipo: 'puxarRua', id: 'ponte-nova', traco: [em, outra], largura: 2.5, chao: 'paralelepipedo', travessia: 'pedra' })],
    ['rua apagada', ruaDaIlha === undefined ? map : fazer(map, { tipo: 'apagarRua', id: ruaDaIlha.id })],
    ['muralha', perto === undefined ? map : fazer(map, { tipo: 'puxarMuralha', traco: muralha, medidas: MURALHA_PADRAO })],
    ['praça', perto === undefined ? map : fazer(map, { tipo: 'escolhas', bairro: perto.id, muda: { praca: perto.escolhas.praca !== true } })],
    ['bairro sorteado', perto === undefined ? map : fazer(map, { tipo: 'sortear', bairro: perto.id, semente: 77 })],
    ['luzes', { ...map, cidade: { ...cidade, luzes: cidade.luzes === undefined ? 0.7 : 0.2 } }],
  ]
}

/** As ruas perto dela que uma tela tem e a outra não, em casas. */
function ruasQueFaltam(uma: MapData, outra: MapData, seVe: (p: Ponto) => boolean): number {
  const linhas = (map: MapData): { readonly cara: string; readonly p: readonly Ponto[] }[] => map.floor.flatMap((f: FloorPiece) => (f.shape.kind !== 'corridor' ? [] : [{ cara: `${f.material}|${f.obra?.trechos[0]?.[0] ?? ''}|${Math.round(f.shape.points[0].width)}`, p: f.shape.points.map(({ x, y }): Ponto => [x / G, y / G]) }]))
  const delas = linhas(outra)
  let faltam = 0
  for (const { cara, p } of linhas(uma)) {
    for (let i = 1; i < p.length; i += 1) {
      const passos = Math.max(1, Math.ceil(longeDe(p[i - 1], p[i])))
      for (let k = 0; k <= passos; k += 1) {
        const q: Ponto = [p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / passos, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / passos]
        if (seVe(q) && !delas.some((d) => d.cara === cara && distanciaDaLinha(d.p, q[0], q[1]) < 0.3)) faltam += 1
      }
    }
  }
  return faltam
}

/** O que a luz da cidade muda na tela dela: o estilo, que é um só para todas as casas, e a lanterna do cais que ela conhece. */
const DA_LUZ = ['estiloDasCasas', 'lanternas']
const semALuz = (map: MapData): string => JSON.stringify(map, (campo, valor: unknown) => (DA_LUZ.includes(campo) ? undefined : valor))

/** O pedaço em que dois textos deixam de ser iguais. */
function ondeDifere(a: string, b: string): string {
  let i = 0
  while (i < a.length && a[i] === b[i]) i += 1
  return `${a.slice(Math.max(0, i - 60), i + 40)} | ${b.slice(Math.max(0, i - 60), i + 40)}`
}

function meioDaCelula(chave: string): Ponto {
  const [coluna, linha] = chave.split(',').map(Number)
  return [coluna + 0.5, linha + 0.5]
}

/** O que difere entre duas telas no que ela está vendo: atrás de uma casa vale a lembrança, e quem chegou agora não tem nenhuma. */
function diferencas({ tela: uma }: NoFio, { tela: outra, vista }: NoFio, onde: Ponto): string[] {
  const perto = ([x, y]: Ponto): boolean => longeDe([x, y], onde) < RAIO - DENTRO_DA_VISTA
  const seVe = ([x, y]: Ponto): boolean => perto([x, y]) && [[0, 0], [FOLGA, 0], [-FOLGA, 0], [0, FOLGA], [0, -FOLGA]].every(([u, v]) => vista.some((p) => dentroDoContorno(p, x + u, y + v)))
  const mar = (map: MapData): Set<string> => new Set((map.aguas ?? []).flatMap((a) => (a.recorte === undefined ? [] : [...chavesDasCelulas(a.recorte)])))
  const casas = (map: MapData): string => JSON.stringify((map.casasVistas ?? []).filter((c) => perto([c.c[0], c.c[1]])).map((c) => c.id).sort())
  const [aqui, la] = [mar(uma), mar(outra)]
  const molhadas = [...new Set([...aqui, ...la])].filter((k) => aqui.has(k) !== la.has(k) && seVe(meioDaCelula(k)))
  const faltam = ruasQueFaltam(uma, outra, seVe) + ruasQueFaltam(outra, uma, seVe)
  return [...(faltam > 0 ? [`rua em ${faltam} pontos`] : []), ...(molhadas.length > 0 ? [`mar em ${molhadas.length} casas`] : []), ...(casas(uma) === casas(outra) ? [] : ['casas'])]
}

describe('a cidade lembrada', () => {
  it('fica como ela a viu, em toda mudança da cidade', () => {
    const erros: string[] = []
    let mudaram = 0
    for (const semente of [3, 7]) {
      const cidade = cidadeErguida(comIlhas({ quantas: 5, ligacao: 'algumas' }), semente)
      const ilha = ilhasQueAndam(cidade)[0]
      if (ilha === undefined) continue
      const mexida = fazer(cidade, { tipo: 'moverIlha', em: ilha.em, dx: ilha.passo[0], dy: ilha.passo[1] })
      const nova: Ponto = [ilha.em[0] + ilha.passo[0], ilha.em[1] + ilha.passo[1]]
      const daMexida = ilhasQueAndam(mexida).sort((a, b) => longeDe(a.em, nova) - longeDe(b.em, nova))[0]
      const voltas: readonly (readonly [string, MapData, Ilha, readonly MapData[]])[] = [
        ['nunca mexida', cidade, ilha, []],
        ...(daMexida === undefined ? [] : [['já mexida', mexida, daMexida, []], ['ela viu sair do lugar', mexida, daMexida, [com(cidade, ilha.em), com(mexida, ilha.em)]]] as const),
      ]
      // Na segunda cidade basta a volta em que mais coisa se perdia.
      for (const [qual, map, esta, viu] of voltas.filter(([nome]) => semente === 3 || nome === 'já mexida')) {
        const beira: Ponto = [esta.em[0] + (esta.outra[0] - esta.em[0]) * 0.35, esta.em[1] + (esta.outra[1] - esta.em[1]) * 0.35]
        const caminho = [...viu, com(map, esta.em), com(map, beira), com(map, esta.longe)]
        const parada = fio([...caminho, com(map, esta.longe)])
        for (const [gesto, depois] of gestos(map, esta)) {
          const nome = `${semente} ${qual}, ${gesto}`
          if (JSON.stringify(depois.floor) !== JSON.stringify(map.floor) || depois.aguas !== map.aguas || depois.cidade !== map.cidade) mudaram += 1
          const longe = fio([...caminho, com(depois, esta.longe)])
          // A luz é da cidade inteira, também das casas que ela está vendo: só o que é dela pode mudar.
          const [agora, antes] = gesto === 'luzes' ? [semALuz(longe.tela), semALuz(parada.tela)] : [longe.textos.at(-1) ?? '', parada.textos.at(-1) ?? '']
          if (agora !== antes) erros.push(`${nome}, com ela longe: ${ondeDifere(agora, antes)}`)
          const deQuemChegou = fio([com(depois, beira)])
          for (const [onde, passos] of [['olhando', [...caminho.slice(0, -1), com(depois, beira)]], ['de volta', [...caminho, com(depois, esta.longe), com(depois, beira)]]] as const) { // as const: o nome e o caminho de cada coluna
            const falta = diferencas(fio(passos), deQuemChegou, beira)
            if (falta.length > 0) erros.push(`${nome}, ${onde}: ${falta.join(', ')}`)
          }
        }
      }
    }
    expect(erros).toEqual([])
    expect(mudaram).toBeGreaterThanOrEqual(MUDANCAS_NO_MINIMO)
  }, 600_000)
})

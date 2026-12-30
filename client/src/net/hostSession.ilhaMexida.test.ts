/**
 * A ILHA QUE O MESTRE MEXE, NO FIO (P58), com as situações da névoa todas na mesma prova. A lista:
 * 1 levada com ela em cima; 2 levada com ela olhando de perto; 3 com ela longe, que a lembra; 4 longe, sem nunca ter visto; 5 ilha nova em
 * mar já explorado; 6 apagada, e ela volta lá; 7 zona oculta sobre a ilha, antes e depois de levar; 8 duas jogadoras em ilhas
 * diferentes; 9 desfazer com ela na mesa; 10 mesa que abre depois da mudança; 11 tela da mesa; 12 camada Chão escondida; 13 sala secreta
 * na ilha; 14 as anotações do cartão, a semente e a força das luzes.
 *
 * A régua: o que chega a quem não viu a mudança é, letra por letra, o que chegaria se nada tivesse mudado.
 */
import { describe, expect, it } from 'vitest'
import { chavesDasCelulas } from '../lib/agua/celulasDoRecorte'
import { cenaDoMapa, comACidade, contaDoGesto, gestoNoMapa } from '../regras/cidade/noMapa'
import type { Ponto } from '../regras/cidade/contas'
import { ESCOLHAS_PADRAO, PALETA_PADRAO, type GestoPedido } from '../regras/cidade/gestos'
import { cidadeErguida, comIlhas, GRADE as G } from '../regras/cidade/mar/mar.testkit'
import { terrasDaTela } from '../regras/cidade/mar/ilhas/noMapa'
import { beiraDaTerra, pontoNaTerra, type Terra, type TerrasDoMar } from '../regras/cidade/mar/ilhas/terras'
import type { Agua, MapData, Region, Token } from '../types/map'
import { createHostSession, type HostSession } from './hostSession'

const RAIO = 8
const CHAVE_DA_TV = 'chave-da-tela'
const longeDe = ([ax, ay]: Ponto, [bx, by]: Ponto): number => Math.hypot(ax - bx, ay - by)

function fazer(map: MapData, pedido: GestoPedido): MapData {
  const gesto = gestoNoMapa(map, pedido)
  if (gesto === null) throw new Error('sem gesto')
  return comACidade(map, contaDoGesto(cenaDoMapa(map), gesto))
}

const ficha = (id: string, [x, y]: Ponto): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null })
const com = (map: MapData, onde: Ponto, extra: Partial<MapData> = {}): MapData => ({ ...map, offFloor: 'free', ...extra, tokens: [ficha('ana', onde)] })

function abrirMesa(map: MapData, nomes: readonly string[]): HostSession {
  let n = 0
  const s = createHostSession({ code: 'CD12AB', visionRadius: RAIO * G, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 1e9, tableKey: CHAVE_DA_TV })
  for (const nome of nomes) {
    const [welcome] = s.handleMessage(nome, { type: 'join', code: 'CD12AB', name: nome }, map).outbound.map((o) => o.msg)
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, nome)
  }
  return s
}

/** O que sai para cada uma, passo a passo. */
function fio(mapas: readonly MapData[], nomes: readonly string[] = ['ana']): Map<string, string[]> {
  const s = abrirMesa(mapas[0], nomes)
  const saida = new Map<string, string[]>(nomes.map((nome) => [nome, []]))
  for (const m of mapas) {
    const { outbound } = s.broadcast(m)
    for (const nome of nomes) saida.get(nome)?.push(JSON.stringify(outbound.filter((o) => o.clientId === nome).map((o) => o.msg)))
  }
  return saida
}
const daAna = (mapas: readonly MapData[]): string[] => fio(mapas).get('ana') ?? []

/** O último mar que chegou a ela, e se ali ele é água. `null` = ela não conhece o lugar. */
function ehAgua(mensagens: readonly string[], [x, y]: Ponto): boolean | null {
  let mar: Agua | undefined
  for (const texto of mensagens) {
    JSON.parse(texto, (_chave, valor: unknown) => {
      if (typeof valor === 'object' && valor !== null && 'recorte' in valor && 'tipo' in valor && valor.tipo === 'mar') mar = valor as Agua // as: conferido acima; é a água da vista, que a sessão acabou de escrever
      return valor
    })
  }
  if (mar?.recorte === undefined) return null
  return chavesDasCelulas(mar.recorte).has(`${Math.floor(x)},${Math.floor(y)}`)
}

interface Prova {
  readonly antes: MapData
  readonly em: Ponto
  readonly passo: Ponto
  readonly longe: Ponto
  readonly livre: Ponto
}

const cabe = (terras: TerrasDoMar, terra: Terra, [dx, dy]: Ponto): boolean => terras.cabeAli(terra, beiraDaTerra(terra).map(([x, y]): Ponto => [x + dx, y + dy]))

/** Um arquipélago com uma ilha que tem para onde ir, um ponto de outra ilha bem longe dela, e um lugar do mar para uma ilha nova. */
function montar(): Prova {
  for (let semente = 1; semente < 30; semente += 1) {
    const antes = cidadeErguida(comIlhas({ quantas: 5, ligacao: 'nada' }), semente)
    const terras = terrasDaTela(antes)
    if (terras === null) continue
    const ilhas = terras.todas.filter((t) => t.ehIlha)
    for (const terra of ilhas) {
      const em = pontoNaTerra(terras, terra)
      const passo = [18, 14, 12].flatMap((d): Ponto[] => [[d, 0], [0, d], [-d, 0], [0, -d]]).find((p) => cabe(terras, terra, p) && terra.area < 900)
      const longe = ilhas.map((t) => pontoNaTerra(terras, t)).find((p) => longeDe(p, em) > 60)
      if (passo === undefined || longe === undefined) continue
      for (let y = 20; y < antes.height - 20; y += 3) {
        for (let x = 20; x < antes.width - 20; x += 3) {
          const volta = Array.from({ length: 16 }, (_, k): Ponto => [x + Math.cos((k * Math.PI) / 8) * 17, y + Math.sin((k * Math.PI) / 8) * 17])
          if (longeDe([x, y], longe) > 45 && terras.donoDe(x, y, 9) === null && terras.cabeAli(null, volta)) return { antes, em, passo, longe, livre: [x, y] }
        }
      }
    }
  }
  throw new Error('nenhuma cidade serve à prova')
}

describe('a ilha mexida só muda para quem a vê', () => {
  it('levada, nova, apagada e desfeita, com a jogadora em cada lugar', () => {
    const { antes, em, passo, longe, livre } = montar()
    const [dx, dy] = passo
    const levada = fazer(antes, { tipo: 'moverIlha', em, dx, dy })
    const apagada = fazer(antes, { tipo: 'apagarIlha', em })
    const comNova = fazer(antes, { tipo: 'contornar', contorno: [[-7, -7], [7, -7], [7, 7], [-7, 7]].map(([x, y]): Ponto => [livre[0] + x, livre[1] + y]), semente: 5, escolhas: ESCOLHAS_PADRAO, paleta: PALETA_PADRAO })
    for (const [nome, mapa] of Object.entries({ levada, apagada, comNova })) expect([nome, mapa.aguas === antes.aguas]).toEqual([nome, false])
    const novoEm: Ponto = [em[0] + dx, em[1] + dy]
    const erros: string[] = []
    const iguais = (qual: string, a: readonly string[], b: readonly string[]): void => {
      if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(qual)
    }
    const espera = (qual: string, tem: boolean | null, quer: boolean): void => {
      if (tem !== quer) erros.push(`${qual}: água ${tem}, e não ${quer}`)
    }

    // 1: ela vai junto, e o chão debaixo dela é terra no lugar novo.
    const emCima = daAna([com(antes, em), com(levada, novoEm)])
    espera('1 levada com ela em cima', ehAgua(emCima, novoEm), false)
    // 2: do lado, ela vê a ilha chegar e sair.
    espera('2 levada com ela olhando de perto', ehAgua(daAna([com(antes, em), com(levada, em)]), em), true)
    // 3 e 6: de longe, quem a viu não percebe nada; de volta lá, vê como está.
    const lembra = [com(antes, em), com(antes, longe)]
    for (const [qual, depois] of [['3 levada', levada], ['6 apagada', apagada], ['5 ilha nova longe', comNova]] as const) { // as const: o nome e o mapa de cada caso
      iguais(`${qual}, com ela longe, que a lembra`, daAna([...lembra, com(depois, longe)]), daAna([...lembra, com(antes, longe)]))
      iguais(`4 ${qual}, sem ela nunca ter visto`, daAna([com(antes, longe), com(depois, longe)]), daAna([com(antes, longe), com(antes, longe)]))
    }
    espera('3 levada, e ela volta ao lugar velho', ehAgua(daAna([...lembra, com(levada, longe), com(levada, em)]), em), true)
    espera('6 apagada, e ela volta lá', ehAgua(daAna([...lembra, com(apagada, longe), com(apagada, em)]), em), true)
    // 5: a ilha nova em mar que ela navegou.
    const navegou = [com(antes, livre), com(antes, longe)]
    iguais('5 ilha nova em mar explorado, com ela longe', daAna([...navegou, com(comNova, longe)]), daAna([...navegou, com(antes, longe)]))
    espera('5 ilha nova, e ela volta lá', ehAgua(daAna([...navegou, com(comNova, longe), com(comNova, livre)]), livre), false)
    // 7: a zona oculta esconde a ilha antes e depois, também de quem está perto dela.
    const zonaEm = ([x, y]: Ponto): Pick<MapData, 'concealZones'> => ({ concealZones: [{ id: 'z', name: 'Zona', revealed: false, points: [[-26, -26], [26, -26], [26, 26], [-26, 26]].map(([u, v]) => ({ x: (x + u) * G, y: (y + v) * G })) }] })
    const comZona = { ...antes, ...zonaEm(em) }
    const zonaLevada = fazer(comZona, { tipo: 'moverIlha', em, dx, dy })
    const [canto, cantoLevado] = [comZona.concealZones[0].points[0], zonaLevada.concealZones[0].points[0]]
    if (Math.hypot(cantoLevado.x - canto.x - dx * G, cantoLevado.y - canto.y - dy * G) > 0.1) erros.push('7 a zona não foi com a ilha')
    iguais('7 levada debaixo da zona', daAna([com(comZona, longe), com(zonaLevada, longe)]), daAna([com(comZona, longe), com(comZona, longe)]))
    iguais('7 levada debaixo da zona, com ela lembrando a ilha', daAna([com(antes, em), com(comZona, longe), com(zonaLevada, longe)]), daAna([com(antes, em), com(comZona, longe), com(comZona, longe)]))
    // 8: uma na ilha, a outra longe.
    const duas = (map: MapData, daUma: Ponto): MapData => ({ ...map, offFloor: 'free', tokens: [ficha('ana', daUma), ficha('bia', longe)] })
    iguais('8 a outra jogadora', fio([duas(antes, em), duas(levada, novoEm)], ['ana', 'bia']).get('bia') ?? [], fio([duas(antes, em), duas(antes, em)], ['ana', 'bia']).get('bia') ?? [])
    // 9: desfeito, tudo volta a ser o que era, e nada passou no fio.
    iguais('9 desfazer com ela longe', daAna([...lembra, com(levada, longe), com(antes, longe)]), daAna([...lembra, com(antes, longe), com(antes, longe)]))
    // 10: quem abre a mesa depois da mudança recebe o mar de agora.
    espera('10 mesa aberta depois', ehAgua(daAna([com(levada, em)]), em), true)
    // 12: com a camada Chão escondida, água nenhuma.
    const semChao: Partial<MapData> = { versaoDasCamadas: 2, ocultasDoJogador: ['chao'] }
    if (daAna([com(antes, em, semChao), com(levada, em, semChao)]).join().includes('"recorte"')) erros.push('12 a camada Chão escondida mandou água')
    // 11: a tela da mesa não tem lembrança própria: do que o grupo nunca viu, nada muda nela.
    const naTela = (mapas: readonly MapData[]): string => {
      const s = abrirMesa(mapas[0], ['ana'])
      const mundo = (map: MapData) => ({ open: { sceneId: 'c', name: 'Mar', map }, background: [] })
      s.handleMessage('tv', { type: 'join', code: 'CD12AB', name: 'Tela', role: 'table', tableKey: CHAVE_DA_TV }, mundo(mapas[0]))
      s.setTableScene('c')
      return JSON.stringify(mapas.map((m) => s.broadcast(mundo(m)).outbound.filter((o) => o.clientId === 'tv').map((o) => o.msg)))
    }
    const daTela = naTela([com(antes, longe), com(levada, longe)])
    if (daTela.length < 100) erros.push('11 a tela da mesa não recebeu nada')
    if (daTela !== naTela([com(antes, longe), com(antes, longe)])) erros.push('11 a tela da mesa mudou de longe')
    // 13: a sala secreta que vai junto não aparece para quem está na ilha.
    const quinas = [[0, 0], [2, 0], [2, 2], [0, 2]].map(([u, v]) => ({ x: (Math.round(em[0]) + 1 + u) * G, y: (Math.round(em[1]) + 1 + v) * G }))
    const sala: Region = { id: 'segredo', points: quinas, tag: 'NOME-DO-SEGREDO', fillColor: '#888888', fillPattern: 'solid', data: {}, secret: true }
    const comSala = { ...antes, regions: [sala] }
    const salaLevada = fazer(comSala, { tipo: 'moverIlha', em, dx, dy })
    if (salaLevada.regions[0].points[0].x !== quinas[0].x + dx * G) erros.push('13 a sala não foi com a ilha')
    if (daAna([com(comSala, em), com(salaLevada, novoEm)]).join().includes('SEGREDO')) erros.push('13 a sala secreta apareceu')
    // 14: nada do cartão do mestre vai no fio.
    const refeita = fazer(antes, { tipo: 'refazerIlha', em, muda: { forma: 'atol', tem: 'vila' } })
    if (refeita.cidade?.mar?.terras === undefined) erros.push('14 a anotação da ilha não ficou no mapa')
    const doMestre = refeita.cidade === undefined ? refeita : { ...refeita, cidade: { ...refeita.cidade, luzes: 0.7 } }
    for (const segredo of ['terras', '"atol"', '"tem"', '"luzes"', '"semente"']) if (daAna([com(doMestre, longe)]).join().includes(segredo)) erros.push(`14 foi no fio: ${segredo}`)
    expect(erros).toEqual([])
  }, 300_000)
})

/**
 * CADA ILHA DO SEU JEITO (P58): em cidades de 1, 9 e 24 ilhas, uma delas é levada, girada, refeita em todas as formas e com tudo o que
 * pode haver nela, e apagada; e no mar nasce uma ilha nova. As outras ilhas não mudam um número; nenhuma casa fica na água, na rua ou em cima de outra;
 * a ponte que ligava continua ligando; e a ficha, a sala, o objeto com cadeado, a ficha do andar de cima, a poça, o elevador, a pintura e
 * a zona oculta vão junto. A ilha grande não cai em cima da pequena, a mata pedida nasce, e o caminho do mestre e a anotação não somem.
 * E o mar e a terra que ele pinta: a cidade se acerta com a costa nova, e o cais tem a largura pedida.
 */
import { describe, expect, it } from 'vitest'
import type { FloorPiece, MapData, Prop, Region, Token, Wall } from '../../../../types/map'
import type { ConteudoDaIlha, FormaDaIlha } from '../../../../types/mapa/cidadeDoMar'
import { conferir } from '../../conferir.testkit'
import { lerBlocoDoQuintal } from '../../blocoDoQuintal'
import { comprimento, dentroDoContorno, type Ponto } from '../../contas'
import { ESCOLHAS_PADRAO, PALETA_PADRAO, type GestoPedido } from '../../gestos'
import { X, Y, cantosDaCasa, naPonte } from '../../modelos'
import { cenaDoMapa, cenaEmTexto, comACidade, contaDoGesto, gestoNoMapa } from '../../noMapa'
import { ruasDaTela } from '../../ruas'
import type { CenaDaCidade } from '../../terreno'
import { aguaEm } from '../campo'
import { campoDaCena, campoSemCais } from '../campoDaCena'
import { FORMAS_DE_UMA_ILHA, O_QUE_HA_NA_ILHA } from '../escolhas'
import { COSTEIRA, GRADE as G, branca, cidadeErguida, comIlhas } from '../mar.testkit'
import type { PuxarABeira } from '../acomodar'
import { ilhaDaTela, pintadoQueFica, terrasDaTela } from './noMapa'
import { beiraDaTerra, pontoNaTerra, type Terra } from './terras'

/** Como na mesa: a cena vai ao worker em texto, e a resposta volta em cópia. */
function fazer(map: MapData, pedido: GestoPedido): MapData {
  const gesto = gestoNoMapa(map, pedido)
  if (gesto === null) throw new Error('sem gesto')
  const cena: CenaDaCidade = JSON.parse(cenaEmTexto(map))
  return comACidade(map, structuredClone(contaDoGesto(cena, structuredClone(gesto))))
}

const terrasDe = (map: MapData): readonly Terra[] => terrasDaTela(map)?.todas ?? []
const ilhasDe = (map: MapData): Terra[] => terrasDe(map).filter((t) => t.ehIlha)
function pontoDela(map: MapData, terra: Terra): Ponto {
  const terras = terrasDaTela(map)
  if (terras === null) throw new Error('sem mar')
  return pontoNaTerra(terras, terra)
}

/** A areia molhada debaixo da beira do telhado: a casa da margem já nasce assim. */
const PERDAO = 1.3

/** As faltas de uma cidade: tudo zero e ela está de pé. A casa de cima da ponte é da ponte, e não se confere aqui. */
function faltas(map: MapData): { readonly sobrepostas: number; readonly naRua: number; readonly naAgua: number } {
  const cena = cenaDoMapa(map)
  const emTerra = { ...cena, casas: cena.casas.filter((c) => !naPonte(c)) }
  const { sobrepostas, naRua } = conferir(emTerra)
  const campo = campoDaCena(cena)
  return { sobrepostas, naRua, naAgua: campo === null ? -1 : emTerra.casas.filter((c) => [[c[X], c[Y]], ...cantosDaCasa(c)].some(([x, y]) => aguaEm(campo, x, y) > PERDAO)).length }
}

/** Quantas terras cada rua do mar toca. */
const ligadas = (map: MapData): Map<string, number> => new Map(ruasDaTela(map).flatMap(({ rua }) => {
  const terras = terrasDaTela(map)
  if (terras === null || rua.obra === undefined) return []
  const donos = new Set(rua.linha.map(([x, y]) => terras.donoDe(x, y, 3)?.qual))
  donos.delete(undefined)
  return donos.size > 1 ? [[rua.id, donos.size] as const] : [] // as const: o par do Map
}))

/** Os anéis das outras ilhas, que gesto nenhum pode tocar. */
const dasOutras = (map: MapData, terra: Terra): string[] => {
  const dela = new Set([terra.qual, ...terra.lagoas])
  return (map.aguas?.[0].ilhas ?? []).filter((_, k) => !dela.has(k)).map((a) => JSON.stringify(a))
}

const ficha = (id: string, [x, y]: Ponto, mais: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...mais })

/** A ilha com as coisas do mestre: fichas em dois andares, um objeto com cadeado e a zona que esconde tudo. Com `sala`, também uma sala de quatro paredes. */
function comAsCoisasDele(map: MapData, terra: Terra, sala: boolean): { readonly map: MapData; readonly em: Ponto } {
  const em = pontoDela(map, terra)
  const [x, y] = [Math.round(em[0]) * G, Math.round(em[1]) * G]
  const quinas = [{ x, y }, { x: x + G, y }, { x: x + G, y: y + G }, { x, y: y + G }]
  const regiao: Region = { id: 'sala', points: quinas, tag: 'Sala', fillColor: '#888888', fillPattern: 'solid', data: {} }
  const paredes = quinas.map((q, i): Wall => ({ id: `sala-${i}`, x1: q.x, y1: q.y, x2: quinas[(i + 1) % 4].x, y2: quinas[(i + 1) % 4].y, blocksLight: true, blocksMove: true, door: null, regionId: 'sala' }))
  const cofre: Prop = { id: 'cofre', src: '', x: em[0] * G, y: em[1] * G, width: G, height: G, linkedMapPath: null, mobilia: 'mesa', locked: true }
  const [x0, y0, x1, y1] = terra.caixa.map((v) => v * G)
  return {
    em,
    map: {
      ...map, tokens: [ficha('embaixo', em), ficha('em-cima', em, { piso: 1 })], props: [...map.props, cofre],
      pocas: [{ id: 'poca', x: em[0] * G, y: em[1] * G, raio: 20, liquido: 'agua' }], texturas: [{ id: 'pintura', tipo: 'pincel', textura: 'areia', forca: 1, raio: 20, pontos: [{ x: em[0] * G, y: em[1] * G }] }],
      ...(sala ? { plataformas: [{ id: 'elevador', x: em[0] * G - 32, y: em[1] * G - 32, largura: 64, altura: 64, paradas: [0, 1], atual: 0, segundos: 3, aparencia: 'metal' }] } : {}),
      concealZones: [{ id: 'zona', name: 'Névoa', revealed: false, points: [{ x: x0 - G, y: y0 - G }, { x: x1 + G, y: y0 - G }, { x: x1 + G, y: y1 + G }, { x: x0 - G, y: y1 + G }] }],
      ...(sala ? { regions: [regiao], walls: [...map.walls, ...paredes] } : {}),
    },
  }
}

/** O primeiro lugar em que ela cabe, em quadrados inteiros. */
function ondeCabe(map: MapData, terra: Terra): Ponto | null {
  const beira = beiraDaTerra(terra)
  for (const d of [12, 8, 6, 4, 3, 2]) for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (terrasDaTela(map)?.cabeAli(terra, beira.map(([x, y]): Ponto => [x + u * d, y + v * d])) === true) return [u * d, v * d]
  return null
}

const QUANTAS = [1, 9, 24] as const // as const: as três quantidades exatas
const lugarDe = (map: MapData, id: string): string => {
  const quem = [...map.tokens, ...map.props].find((t) => t.id === id)
  return quem === undefined ? 'sumiu' : `${Math.round(quem.x)},${Math.round(quem.y)}`
}

describe('uma ilha muda, e só ela', () => {
  it('levada, girada, refeita, apagada e nova, em 12 cidades de 1, 9 e 24 ilhas', () => {
    const erros: string[] = []
    let [levadas, giradas, refeitas, novas] = [0, 0, 0, 0]
    const formas: FormaDaIlha[] = FORMAS_DE_UMA_ILHA.map((f) => f.id)
    const conteudos: ConteudoDaIlha[] = O_QUE_HA_NA_ILHA.map((c) => c.id)
    for (let semente = 1; semente <= 12; semente += 1) {
      const quantas = QUANTAS[semente % 3]
      const pronta = cidadeErguida(semente % 2 === 0 ? branca(comIlhas({ quantas, ligacao: 'pontes' }), 3) : comIlhas({ quantas }), semente)
      const base = faltas(pronta)
      const ilhas = ilhasDe(pronta)
      if (ilhas.length < quantas) erros.push(`${semente}: nasceram ${ilhas.length} ilhas de ${quantas}`)
      // A partir da ilha da vez, a primeira que tem para onde ir.
      const daVez = ilhas.map((_, k) => ilhas[(semente + k) % ilhas.length])
      const terra = daVez.find((t) => ondeCabe(pronta, t) !== null) ?? daVez[0]
      const conferirTudo = (qual: string, depois: MapData, ilhasDepois: number): void => {
        const nome = `semente ${semente}, ${qual}`
        const agora = faltas(depois)
        if (agora.sobrepostas > 0 || agora.naRua > base.naRua || agora.naAgua > base.naAgua) erros.push(`${nome}: ${JSON.stringify(agora)}, antes ${JSON.stringify(base)}`)
        const aneis = new Set((depois.aguas?.[0].ilhas ?? []).map((a) => JSON.stringify(a)))
        const mudaram = dasOutras(pronta, terra).filter((a) => !aneis.has(a)).length
        if (mudaram > 0) erros.push(`${nome}: ${mudaram} margens de outras ilhas mudaram`)
        if (ilhasDe(depois).length !== ilhasDepois) erros.push(`${nome}: ficaram ${ilhasDe(depois).length} ilhas, e não ${ilhasDepois}`)
      }
      const eraLigada = ligadas(pronta)
      const semLigacao = (depois: MapData): number => [...eraLigada.keys()].filter((id) => !ligadas(depois).has(id)).length

      const { map, em } = comAsCoisasDele(pronta, terra, true)
      const passo = ondeCabe(map, terra)
      if (passo !== null) {
        levadas += 1
        const depois = fazer(map, { tipo: 'moverIlha', em, dx: passo[0], dy: passo[1] })
        conferirTudo('levada', depois, ilhas.length)
        const andou = ([x, y]: Ponto): string => `${Math.round((x + passo[0]) * G)},${Math.round((y + passo[1]) * G)}`
        for (const id of ['embaixo', 'em-cima', 'cofre']) if (lugarDe(depois, id) !== andou(em)) erros.push(`semente ${semente}, levada: ${id} foi a ${lugarDe(depois, id)}, e não a ${andou(em)}`)
        const pintado = depois.texturas?.[0]
        const [poca, elevador] = [depois.pocas?.[0], depois.plataformas?.[0]]
        const onde = [poca, elevador === undefined ? undefined : { x: elevador.x + 32, y: elevador.y + 32 }, pintado?.tipo === 'pincel' ? pintado.pontos[0] : undefined].map((p) => (p === undefined ? 'sumiu' : `${Math.round(p.x)},${Math.round(p.y)}`))
        if (onde.some((o) => o !== andou(em))) erros.push(`semente ${semente}, levada: a poça, o elevador e a pintura foram a ${onde.join(' e ')}, e não a ${andou(em)}`)
        if (depois.props.find((p) => p.id === 'cofre')?.locked !== true) erros.push(`semente ${semente}: o cadeado do cofre abriu`)
        const [antes, sala] = [map.regions[0].points[0], depois.regions[0].points[0]]
        if (sala.x - antes.x !== passo[0] * G || sala.y - antes.y !== passo[1] * G) erros.push(`semente ${semente}: a sala não foi junto`)
        // A que também tapa a ilha vizinha fica lá, e um pedaço dela segue com esta.
        if (!depois.concealZones.some(({ points }) => dentroDoContorno(points.map((p): Ponto => [p.x, p.y]), (em[0] + passo[0]) * G, (em[1] + passo[1]) * G))) erros.push(`semente ${semente}: a zona que a esconde não foi junto`)
        const portoes = (m: MapData): string => (m.cidade?.muralhas ?? []).flatMap((w) => w.portoes.map(([id]) => id)).sort().join()
        const doFundo = (m: MapData): string => JSON.stringify(m.floor.filter((p) => p.noFundo === true))
        if (doFundo(depois) !== doFundo(map)) erros.push(`semente ${semente}: o chão do mapa inteiro andou com a ilha`)
        if (portoes(depois) !== portoes(map)) erros.push(`semente ${semente}: os portões trocaram`)
        if (semLigacao(depois) > 0) erros.push(`semente ${semente}, levada: ${semLigacao(depois)} pontes não chegam mais`)
        if ((depois.cidade?.casas.length ?? 0) < (map.cidade?.casas.length ?? 0) * 0.85) erros.push(`semente ${semente}, levada: de ${map.cidade?.casas.length} casas ficaram ${depois.cidade?.casas.length}`)
      }

      // A ilha que nasceu com forma escolhida diz qual é no cartão, no meio dela.
      if (semente <= 6) {
        const forma = formas[semente % formas.length]
        const comForma = cidadeErguida(comIlhas({ quantas: 4, forma }), semente)
        const dela = ilhasDe(comForma).map((t) => ilhaDaTela(comForma, pontoDela(comForma, t))?.medida.forma)
        if (dela.some((f) => f !== forma)) erros.push(`semente ${semente}: nasceram ${forma}, e o cartão diz ${dela.join()}`)
      }

      // O abismo de pincel é do quadrado do mapa e não vai: o recado tem de dizer.
      const quadrado = { x: Math.floor(em[0]), y: Math.floor(em[1]) }
      if (pintadoQueFica(pronta, em) !== '' || !pintadoQueFica({ ...pronta, abismoPintado: { quadrado: G, origem: { x: 0, y: 0 }, quadrados: [quadrado] } }, em).includes('o abismo de pincel')) erros.push(`semente ${semente}: o recado não diz que o abismo pintado ficou`)

      // Com uma sala na ilha ela não gira; sem sala, gira com a ficha e a zona.
      if (fazer(map, { tipo: 'moverIlha', em, giroAte: 0.5 }) !== map) erros.push(`semente ${semente}: girou com uma sala dentro`)
      const semSala = comAsCoisasDele(pronta, terra, false)
      const [emX, emY] = [em[0] * G, em[1] * G]
      const comOlhar: MapData = { ...semSala.map, tokens: semSala.map.tokens.map((t) => ({ ...t, vigia: { direcao: 90, abertura: 60, alcance: 6 } })), lights: [...semSala.map.lights, { id: 'facho', x: emX, y: emY, radius: 4 * G, color: '#ffffff', intensity: 1, forma: { cone: 60, giro: 90 } }] }
      const giro = [0.4, -0.3, 0.2, 0.1].find((g) => fazer(semSala.map, { tipo: 'moverIlha', em, giroAte: g }) !== semSala.map)
      if (giro !== undefined) {
        giradas += 1
        const depois = fazer(semSala.map, { tipo: 'moverIlha', em, giroAte: giro })
        conferirTudo('girada', depois, ilhas.length)
        const { x, y } = ilhaDaTela(pronta, em)?.medida ?? { x: 0, y: 0 }
        const longe = (m: MapData): number => comprimento(m.tokens[0].x / G - x, m.tokens[0].y / G - y)
        if (Math.abs(longe(depois) - longe(semSala.map)) > 0.05 || Math.round(depois.tokens[0].rotation ?? 0) !== Math.round((((giro * 180) / Math.PI) + 360) % 360)) erros.push(`semente ${semente}: a ficha não girou com a ilha`)
        const virado = fazer(comOlhar, { tipo: 'moverIlha', em, giroAte: giro })
        const paraOnde = Math.round(90 + (giro * 180) / Math.PI)
        if (Math.round(virado.tokens[0].vigia?.direcao ?? 0) !== paraOnde || virado.lights.find((l) => l.id === 'facho')?.forma?.giro !== paraOnde) erros.push(`semente ${semente}: o olhar do guarda ou o facho da luz não girou com a ilha`)
        if (semLigacao(depois) > 0) erros.push(`semente ${semente}, girada: ${semLigacao(depois)} pontes não chegam mais`)
      }

      for (const muda of [{ forma: formas[semente % formas.length] }, { forma: formas[(semente + 3) % formas.length], r: 14 }, { tem: conteudos[semente % conteudos.length] }, { tem: conteudos[(semente + 4) % conteudos.length] }, { r: 11 }]) {
        const depois = fazer(pronta, { tipo: 'refazerIlha', em, muda })
        if (depois === pronta) continue
        refeitas += 1
        conferirTudo(`refeita ${JSON.stringify(muda)}`, depois, ilhas.length)
        if (semLigacao(depois) > 0) erros.push(`semente ${semente}, refeita ${JSON.stringify(muda)}: ${semLigacao(depois)} pontes não chegam mais`)
        if (muda.tem !== undefined && ilhasDe(depois).every((t) => ilhaDaTela(depois, pontoDela(depois, t))?.tem !== muda.tem)) erros.push(`semente ${semente}: o cartão não diz ${muda.tem}`)
      }

      const apagada = fazer(map, { tipo: 'apagarIlha', em })
      conferirTudo('apagada', apagada, ilhas.length - 1)
      if (apagada.regions.length !== 1 || apagada.tokens.length !== 2 || apagada.props.every((p) => p.id !== 'cofre')) erros.push(`semente ${semente}: apagar a ilha levou o que é do mestre`)

      const livre = lugarLivre(pronta)
      if (livre !== null) {
        novas += 1
        const [x, y] = livre
        const depois = fazer(pronta, { tipo: 'contornar', contorno: [[x - 8, y - 8], [x + 8, y - 8], [x + 8, y + 8], [x - 8, y + 8]], semente, escolhas: ESCOLHAS_PADRAO, paleta: PALETA_PADRAO })
        conferirTudo('com uma ilha nova', depois, ilhas.length + 1)
      }
    }
    expect(erros).toEqual([])
    expect(levadas).toBeGreaterThan(8)
    expect(giradas).toBeGreaterThan(8)
    expect(refeitas).toBeGreaterThan(40)
    expect(novas).toBeGreaterThan(2)
  }, 600_000)
})

describe('o que o mestre põe na ilha não some', () => {
  it('a grande não cai em cima da pequena; a mata nasce; o caminho e a anotação ficam', () => {
    const erros: string[] = []
    let [porCima, medidasDeMata] = [0, 0]
    for (let semente = 1; semente <= 9; semente += 1) {
      const pronta = cidadeErguida(comIlhas({ quantas: semente % 3 === 0 ? 1 : 9 }), semente)
      const ilhas = [...ilhasDe(pronta)].sort((a, b) => a.area - b.area)
      const [menor, maior] = [ilhas[0], ilhas[ilhas.length - 1]]
      const em = pontoDela(pronta, maior)
      if (menor !== maior) {
        const [dx, dy] = [0, 1].map((k) => (menor.caixa[k] + menor.caixa[k + 2] - maior.caixa[k] - maior.caixa[k + 2]) / 2)
        // Só conta quando a pequena some inteira debaixo da grande: a que encosta na margem já era recusada.
        if (menor.p.every(([x, y]) => dentroDoContorno(maior.p, x - dx, y - dy))) porCima += 1
        if (fazer(pronta, { tipo: 'moverIlha', em, dx, dy }) !== pronta) erros.push(`semente ${semente}: a ilha grande caiu em cima da pequena`)
      }
      const copas = (tem: ConteudoDaIlha): number => {
        const depois = fazer(pronta, { tipo: 'refazerIlha', em, muda: { tem } })
        const p = ilhasDe(depois).find((t) => ilhaDaTela(depois, pontoDela(depois, t))?.medida.tem === tem)?.p ?? []
        return (depois.cidade?.quintal ?? []).flatMap((b) => lerBlocoDoQuintal(b)).filter((peca) => peca.tipo === 'objeto' && (peca.peca.startsWith('copa') || peca.peca.startsWith('moita')) && dentroDoContorno(p, peca.x, peca.y)).length
      }
      medidasDeMata += 1
      const [comMata, semNada] = [copas('mata'), copas('nada')]
      if (comMata < 20 || semNada > 0) erros.push(`semente ${semente}: a ilha com mata tem ${comMata} copas, e a sem nada, ${semNada}`)

      // A cidade de uma ilha só, virada em mata, continua cidade depois de o mestre puxar uma rua nela.
      const [x, y] = [em[0] * G, em[1] * G]
      const caminho: FloorPiece = { id: 'caminho', op: 'add', material: 'terra-batida', modifiers: {}, shape: { kind: 'corridor', points: [{ x: x - 200, y, width: 64 }, { x: x + 200, y, width: 64 }] } }
      const comCaminho: MapData = { ...pronta, floor: [...pronta.floor, caminho] }
      const mata = fazer(comCaminho, { tipo: 'refazerIlha', em, muda: { tem: 'mata' } })
      const apagada = fazer(comCaminho, { tipo: 'apagarIlha', em })
      if ([mata, apagada].some((m) => m.floor.every((p) => p.id !== 'caminho'))) erros.push(`semente ${semente}: o caminho do mestre sumiu`)
      const comRua = fazer(mata, { tipo: 'puxarRua', id: 'rua-nova', traco: [[em[0] - 3, em[1]], [em[0] + 3, em[1]]], largura: 2, chao: 'terra-batida' })
      if (comRua.cidade?.mar?.terras?.some((t) => t.tem === 'mata') !== true || comRua.cidade.mar.agua !== pronta.aguas?.[0].id) erros.push(`semente ${semente}: a rua puxada levou a anotação da ilha`)
      const { mar: _mar, ...semMar } = pronta.cidade ?? { grade: G, proximo: 1, bairros: [], casas: [], quintal: [] }
      const anotada = fazer({ ...pronta, cidade: semMar }, { tipo: 'refazerIlha', em, muda: { tem: 'mata' } })
      if (anotada.cidade?.mar?.agua !== pronta.aguas?.[0].id) erros.push(`semente ${semente}: a anotação não diz de que água é, e o arquivo a jogaria fora`)
    }
    expect(erros).toEqual([])
    expect(porCima).toBeGreaterThan(2)
    expect(medidasDeMata).toBe(9)
  }, 300_000)
})

/** A água debaixo de cada ponto, sem contar o que está em cima dela. */
const aguaDo = (map: MapData, [x, y]: Ponto): number => {
  const campo = campoSemCais(cenaDoMapa(map))
  if (campo === null) throw new Error('sem mar')
  return aguaEm(campo, x, y)
}
const pincel = (traco: readonly Ponto[], faz: PuxarABeira['faz'], muda: Partial<PuxarABeira> = {}): PuxarABeira => ({ tipo: 'puxarABeira', traco, faz, jeito: 'pincel', tamanho: 12, beira: 'praia', ...muda })

describe('mar ou terra à mão', () => {
  it('a cidade se acerta com a costa nova em 8 cidades com mar; o cais tem a largura pedida; o farol acende', () => {
    const erros: string[] = []
    let [cais, piers, pracas, nasceram] = [0, 0, 0, 0]
    for (let semente = 1; semente <= 8; semente += 1) {
      const pronta = cidadeErguida(semente % 2 === 0 ? comIlhas({ quantas: 5 }) : COSTEIRA, semente)
      const base = faltas(pronta)
      const conferirTudo = (qual: string, map: MapData): void => {
        const nome = `semente ${semente}, ${qual}`
        const agora = faltas(map)
        if (agora.sobrepostas > 0 || agora.naRua > base.naRua || agora.naAgua > base.naAgua) erros.push(`${nome}: ${JSON.stringify(agora)}, antes ${JSON.stringify(base)}`)
        for (const { rua } of ruasDaTela(map)) {
          const [comeco, fim] = [rua.linha[0], rua.linha[rua.linha.length - 1]]
          const feitio = rua.obra?.feitio
          if ((feitio === 'pier' || feitio === 'quebramar') && Math.max(aguaDo(map, comeco), aguaDo(map, fim)) < 0) erros.push(`${nome}: ${feitio} em terra`)
          if (feitio === 'cais' && rua.linha.every(([x, y]) => Math.abs(aguaDo(map, [x, y])) > rua.largura)) erros.push(`${nome}: um cais longe da margem`)
        }
        for (const { praca } of map.cidade?.bairros ?? []) if (praca !== undefined && aguaDo(map, [praca.x, praca.y]) > -praca.raio) erros.push(`${nome}: a praça ficou na água`)
      }

      // O mar entra pela casa mais perto dele, e pela praça.
      const beirada = [...(pronta.cidade?.casas ?? [])].filter((c) => !naPonte(c)).sort((a, b) => aguaDo(pronta, [b[X], b[Y]]) - aguaDo(pronta, [a[X], a[Y]]))[0]
      const casa: Ponto = [beirada[X], beirada[Y]]
      const avancou = pincel([casa, [casa[0] + 6, casa[1] + 3]], 'agua')
      const comMar = fazer(pronta, avancou)
      conferirTudo('o mar avançou', comMar)
      if (aguaDo(comMar, casa) <= 0) erros.push(`semente ${semente}: o pincel de mar não fez mar`)
      if ((comMar.cidade?.casas.length ?? 0) >= (pronta.cidade?.casas.length ?? 0)) erros.push(`semente ${semente}: a casa que a água alcançou ficou`)
      if (fazer(comMar, avancou) !== comMar) erros.push(`semente ${semente}: pintar mar no mar mudou o mapa`)
      const praca = pronta.cidade?.bairros.find((b) => b.praca !== undefined)?.praca
      if (praca !== undefined) {
        pracas += 1
        conferirTudo('o mar tomou a praça', fazer(pronta, pincel([[praca.x, praca.y]], 'agua', { tamanho: 16, beira: 'falesia' })))
      }

      // A terra volta por cima, e ganha casas.
      const comTerra = fazer(comMar, pincel([casa, [casa[0] + 6, casa[1] + 3]], 'terra', { tamanho: 20 }))
      conferirTudo('a terra voltou', comTerra)
      if (aguaDo(comTerra, casa) >= 0) erros.push(`semente ${semente}: o pincel de terra não fez terra`)
      if ((comTerra.cidade?.casas.length ?? 0) > (comMar.cidade?.casas.length ?? 0)) nasceram += 1
      const livre = lugarLivre(pronta)
      if (livre !== null) {
        const [x, y] = livre
        const contorno = (r: number): PuxarABeira => pincel([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], 'terra', { jeito: 'contorno' })
        const comIlha = fazer(pronta, contorno(8))
        conferirTudo('terra nova no contorno', comIlha)
        if (terrasDe(comIlha).length !== terrasDe(pronta).length + 1) erros.push(`semente ${semente}: o contorno fez ${terrasDe(comIlha).length - terrasDe(pronta).length} terras`)
        if (fazer(pronta, contorno(1.5)) !== pronta) erros.push(`semente ${semente}: um contorno pequeno demais mudou o mapa`)
        // O farol novo fica nela, com a luz; outro no mesmo lugar não entra.
        const comFarol = fazer(comIlha, { tipo: 'porFarol', em: livre })
        if (comFarol.lights.length !== comIlha.lights.length + 1 || comFarol.props.length !== comIlha.props.length + 1) erros.push(`semente ${semente}: o farol não entrou`)
        if (fazer(comFarol, { tipo: 'porFarol', em: livre }) !== comFarol) erros.push(`semente ${semente}: dois faróis no mesmo lugar`)
        if (fazer(comFarol, pincel([livre], 'agua', { tamanho: 24 })).lights.length !== comIlha.lights.length) erros.push(`semente ${semente}: o farol ficou no meio do mar`)
        // O píer sai da ilha para o mar com a largura do cartão.
        const comPier = fazer(comIlha, { tipo: 'puxarRua', id: 'pier-novo', traco: [[x + 5, y], [x + 16, y]], feitio: 'pier', largura: 4, chao: 'terra-batida' })
        const pier = ruasDaTela(comPier).find(({ rua }) => rua.id === 'pier-novo')?.rua
        if (pier !== undefined) {
          piers += 1
          if (Math.abs(pier.largura - 4) > 0.01) erros.push(`semente ${semente}: o píer saiu com ${pier.largura} de largura`)
        }
      }

      // O cais mais largo cresce para dentro da terra: a borda dele continua na água.
      const doCais = ruasDaTela(pronta).find(({ rua }) => rua.obra?.feitio === 'cais')?.rua
      if (doCais !== undefined) {
        cais += 1
        const largo = fazer(pronta, { tipo: 'mudarRua', id: doCais.id, largura: 8 })
        const agora = ruasDaTela(largo).find(({ rua }) => rua.id === doCais.id)?.rua
        if (agora === undefined || Math.abs(agora.largura - 8) > 0.01) erros.push(`semente ${semente}: o cais ficou com ${agora?.largura}`)
        conferirTudo('o cais mais largo', largo)
      }
    }
    expect(erros).toEqual([])
    expect(cais).toBeGreaterThan(3)
    expect(piers).toBeGreaterThan(3)
    expect(pracas).toBeGreaterThan(3)
    expect(nasceram).toBeGreaterThan(3)
  }, 600_000)
})

/** Um ponto do mar com espaço para uma ilha nova em volta. */
function lugarLivre(map: MapData): Ponto | null {
  const terras = terrasDaTela(map)
  if (terras === null) return null
  const longe = 17
  for (let y = longe + 3; y < map.height - longe - 3; y += 3) {
    for (let x = longe + 3; x < map.width - longe - 3; x += 3) {
      const volta = Array.from({ length: 16 }, (_, k): Ponto => [x + Math.cos((k * Math.PI) / 8) * longe, y + Math.sin((k * Math.PI) / 8) * longe])
      if (terras.donoDe(x, y, 9) === null && terras.cabeAli(null, volta)) return [x, y]
    }
  }
  return null
}

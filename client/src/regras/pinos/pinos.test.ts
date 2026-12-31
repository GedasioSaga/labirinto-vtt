/**
 * T1 DO PINO NOVO (31/12/2026): a conta, sem tela. As situações de quem vê, todas numa tabela; o monte que arrastar o mapa não muda; as frases
 * dos sete modelos, palavra por palavra como no protótipo aprovado; e o disco, que devolve o que gravou.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import type { MapData, Pin } from '../../types/map'
import { semAsMarcasDoMestre } from '../../lib/imagemDosJogadores'
import { chegaAsFichas, estaTrancado, estadoDoMestre, estadoPara } from './quemVe'
import { fraseDoPino } from './frases'
import { IDS_DE_INTENCAO } from './intencoes'
import { degrauDoZoom, juntar, leque, raioDoMonte } from './juntar'
import { frasesDoModelo, MODELOS } from './modelos'
import { moldeDaIntencao, pinoDoMolde, virarNovo } from './molde'
import { pinoDeCopia } from './mesa'
import { fiosPara, ligarNaTrilha, novaTrilha, porTrilha } from './trilha'

const pino = (extra: Partial<Pin> = {}): Pin => ({ ...pinoDoMolde(moldeDaIntencao('algo'), 'p1', { x: 10, y: 10 }), ...extra })
const mapaVazio = (): MapData => createEmptyMap('m1', 'Teste', 2000, 2000, 50)

describe('o pino novo, sem tela', () => {
  it('quem vê: as treze situações, com o que cada uma recebe', () => {
    const tabela: readonly (readonly [string, Pin, boolean, string])[] = [
      ['para todos', pino(), true, 'novo'],
      ['pino de antes', { ...pino(), estilo: undefined, regra: { soPara: [] } }, true, 'novo'],
      ['só do mestre', pino({ secret: true }), false, 'meu'],
      ['só para outra', pino({ regra: { soPara: ['outra'] } }), false, 'novo'],
      ['só para ela', pino({ regra: { soPara: ['ela'] } }), true, 'novo'],
      ['pede perícia que ela não tem', pino({ regra: { pedeTer: 'Percepção', podem: ['outra'] } }), false, 'novo'],
      ['pede perícia que ela tem', pino({ regra: { pedeTer: 'Percepção', podem: ['ela'] } }), true, 'novo'],
      ['escondido, só a outra achou', pino({ regra: { escondido: { casas: 2 } }, mesa: { acharam: ['outra'] } }), false, 'novo'],
      ['escondido, ninguém achou', pino({ regra: { escondido: { casas: 2 } } }), false, 'escondido'],
      ['escondido, ela achou', pino({ regra: { escondido: { casas: 2 } }, mesa: { acharam: ['ela'] } }), true, 'novo'],
      ['trancado pelo item', pino({ regra: { pedeItem: 'Chave' } }), true, 'trancado'],
      ['usado que some', pino({ regra: { depois: 'some' }, mesa: { usado: true } }), false, 'usado'],
      ['usado que vira lembrança', pino({ regra: { depois: 'lembranca' }, mesa: { usado: true } }), true, 'usado'],
    ]
    expect(tabela.map(([nome, p]) => [nome, chegaAsFichas(p, ['ela'], undefined), estadoDoMestre(p).palavra])).toEqual(tabela.map(([nome, , chega, palavra]) => [nome, chega, palavra]))
    // A camada desligada para elas, a TV sem ficha nenhuma e o estado de cada uma.
    expect(chegaAsFichas(pino({ regra: { grupo: 'pistas' } }), ['ela'], { grupos: { pistas: { semEles: true } } })).toBe(false)
    expect([pino(), pino({ regra: { soPara: ['ela'] } }), pino({ regra: { escondido: { casas: 1 } }, mesa: { acharam: ['ela'] } })].map((p) => chegaAsFichas(p, [], undefined))).toEqual([true, false, false])
    expect([pino(), pino({ mesa: { abriram: ['ela'] } }), pino({ mesa: { usado: true } }), pino({ regra: { depois: 'lembranca' }, mesa: { usado: true } })].map((p) => estadoPara(p, ['ela']))).toEqual(['novo', 'visto', 'usado', 'lembranca'])
    // O fio só passa pelo que ela abriu, e o número só vai no modo de contar.
    const comTrilha = ['a', 'b', 'c'].reduce((m, id) => ligarNaTrilha(m, 't1', id), porTrilha(mapaVazio(), { ...novaTrilha('t1', 'O sino', 0), mostrar: 'fio' }))
    expect(fiosPara(comTrilha.trilhasDePinos, new Set(['c', 'a']))).toEqual([{ nome: 'O sino', cor: '#b4473d', pontos: ['a', 'c'] }])
    expect(fiosPara(comTrilha.trilhasDePinos?.map((t) => ({ ...t, mostrar: 'conta' as const })), new Set(['b']))).toEqual([{ nome: 'O sino', cor: '#b4473d', pontos: ['b'], total: 3 }])
  })

  it('o monte: arrastar o mapa e trocar a ordem não mudam nada, o aberto fica solto e o leque não encavala', () => {
    const pinos = Array.from({ length: 300 }, (_, i) => ({ id: `p${i}`, x: ((i * 7919) % 400) / 10, y: ((i * 104729) % 240) / 10 }))
    let antes = 0
    for (const escala of [16, 32, 64, 128]) {
      const montes = juntar(pinos, raioDoMonte(degrauDoZoom(escala), 300))
      expect(montes.flatMap(({ ids }) => ids).sort()).toEqual(pinos.map(({ id }) => id).sort())
      expect(juntar([...pinos].reverse(), raioDoMonte(degrauDoZoom(escala), 300))).toEqual(montes)
      expect(montes.length).toBeGreaterThan(antes)
      antes = montes.length
    }
    const cheio = juntar(pinos, 3).find(({ ids }) => ids.length > 2)?.ids[1] ?? ''
    expect(juntar(pinos, 3, new Set([cheio])).some(({ ids }) => ids.length === 1 && ids[0] === cheio)).toBe(true)
    for (const n of [2, 5, 9, 14]) leque(n).forEach(([x, y], i, todos) => todos.slice(i + 1).forEach(([u, v]) => expect(Math.hypot(x - u, y - v), `leque de ${n}`).toBeGreaterThan(36)))
  })

  it('os sete modelos dizem as frases do protótipo, e o disco devolve o pino como ele era', () => {
    const map = mapaVazio()
    expect(Object.fromEntries(MODELOS.map(({ id }) => [id, frasesDoModelo(id).map((f) => fraseDoPino(f, map))]))).toEqual({
      bau: ['Quando alguém tocar no pino, mostrar o cartão, tocar moedas e dar “Bolsa de moedas”, só uma vez.'],
      armadilha: ['Assim que alguém chegar a 1 casa, fazer este pino aparecer, tocar um trovão, mostrar o cartão, começar uma batalha e avisar só a mim, para todos, só uma vez.'],
      carta: ['Quando alguém tocar no pino, contar o texto por partes e guardar no diário.'],
      placa: ['Quando alguém tocar no pino, mostrar o cartão.'],
      conversa: ['Quando alguém tocar no pino, contar o texto por partes e avisar só a mim.'],
      secreta: ['Quando alguém tocar no pino, tocar a porta rangendo, revelar uma área e mostrar o cartão, para todos, só uma vez.'],
      altar: ['Quando alguém tocar no pino, tocar um sussurro e contar o texto por partes.', 'Depois de 10 minutos de jogo, avisar só a mim.'],
    })
    const antigo: Pin = { id: 'velho', x: 5, y: 5, kind: 'viagem', description: 'A escada', image: null, nome: 'Escada', destino: { sceneId: 'c2', pinId: 'q' } }
    const pins = [...IDS_DE_INTENCAO.map((id, i) => ({ ...pinoDoMolde(moldeDaIntencao(id), `p${i}`, { x: i * 10, y: 3 }), mesa: { abriram: ['f1'], usado: true as const, notas: { f1: 'Voltar aqui' } } })), virarNovo(antigo)]
    const comTudo = ligarNaTrilha(porTrilha({ ...map, pins, pinosDoMapa: { grupos: { segredos: { semEles: true } }, semMontes: true } }, novaTrilha('t1', 'Caminho', 1)), 't1', 'p1')
    const volta = deserializeMap(serializeMap(comTudo))
    expect(JSON.parse(serializeMap(comTudo)).versaoDoFormato).toBe(67)
    expect({ pins: JSON.parse(JSON.stringify(volta.pins)), doMapa: volta.pinosDoMapa, trilhas: volta.trilhasDePinos }).toEqual({ pins: JSON.parse(JSON.stringify(pins)), doMapa: comTudo.pinosDoMapa, trilhas: comTudo.trilhasDePinos })
    expect(volta.pins.at(-1)).toMatchObject({ kind: 'viagem', nome: 'Escada', description: 'A escada', destino: antigo.destino, estilo: { intencao: 'passagem' } })
    expect(pinoDeCopia(pins[0]).mesa).toBeUndefined()
    // A regra pela metade segura o pino também depois de reabrir: "Quem tem…" sem nome não é de todos, e "Pede um item" sem nome não abre.
    const [semPericia, semChave] = deserializeMap(serializeMap({ ...map, pins: [pino({ regra: { pedeTer: '' } }), { ...pino({ regra: { pedeItem: '' } }), id: 'p2' }] })).pins
    expect([chegaAsFichas(semPericia, ['ela'], undefined), estaTrancado(semChave)]).toEqual([false, true])
    // O "!" que abria ao chegar segue abrindo ao chegar, e a imagem para as jogadoras não leva o nome que só aparece depois de aberto.
    const sozinho = virarNovo({ id: 'v2', x: 5, y: 5, kind: 'exclamacao', description: 'O sino toca', image: null, quando: 'chegar', chegarCasas: 2 })
    expect([sozinho.quando, sozinho.regra?.frases?.map((f) => fraseDoPino(f, map))]).toEqual([undefined, ['Quando alguém tocar no pino, mostrar o cartão.', 'Assim que alguém chegar a 2 casas, mostrar o cartão.']])
    const mudo = pino({ nome: 'O espião', estilo: { ...moldeDaIntencao('algo').estilo, intencao: 'algo', forma: 'papel', material: 'latao', icone: 'carta', semNome: true } })
    expect(semAsMarcasDoMestre({ ...map, pins: [mudo] }, () => false).pins.map(({ nome }) => nome)).toEqual([undefined])
    // Sem pino novo, o arquivo é o de sempre.
    expect(JSON.parse(serializeMap({ ...map, pins: [antigo] })).versaoDoFormato).toBeUndefined()
  })
})

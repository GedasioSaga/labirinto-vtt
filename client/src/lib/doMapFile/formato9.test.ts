/**
 * O FORMATO 9 DO MAPA (23/12/2026): o som do YouTube na sala e no objeto grava o 9 (a 0.6.59 abre só para leitura, em vez
 * de gravar por cima sem o som) e volta igual; o som pronto, o id torto e o mapa sem som continuam como antes.
 * O rastro "Sempre deixa" da ficha também grava o 9; "Segue a cena" e "Nunca deixa" gravam como antes.
 * O cofre que guarda coisas e a senha do cofre ou do baú, idem; o cofre vazio e o baú sem senha gravam como antes.
 */
import { expect, it } from 'vitest'
import { comRastro, rastroDaFicha } from '../../regras/rastros'
import type { MapData, Prop, Region, Token } from '../../types/map'
import { buildPin, createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'

const OBJETO: Prop = { id: 'sino', src: '', x: 128, y: 128, width: 64, height: 64, linkedMapPath: null, mobilia: 'caixa' }
const SALA: Region = { id: 'sala', points: [{ x: 0, y: 0 }, { x: 256, y: 0 }, { x: 256, y: 256 }], tag: '', fillColor: '#8899aa', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Sala' } }
const mapa = (novos: Partial<MapData>): string => serializeMap({ ...createEmptyMap('m_torre', 'Torre', 640, 640, 64), ...novos })
const formatoGravado = (texto: string): unknown => JSON.parse(texto).versaoDoFormato

it('o som do YouTube na sala e no objeto grava o 9 e volta igual; sem ele, o mapa de antes', () => {
  const video = { fonte: 'youtube:dQw4w9WgXcQ', nome: 'Chuva no telhado', volume: 0.6, alcance: 8, corte: { inicioS: 12, fimS: 40 }, aCada: { min: 8, max: 20 } }
  const casos: Partial<MapData>[] = [{ props: [{ ...OBJETO, som: video }] }, { regions: [{ ...SALA, som: { ...video, abafa: 0.45 } }] }]
  for (const novos of casos) {
    const texto = mapa(novos)
    expect(formatoGravado(texto)).toBe(9)
    expect(deserializeMap(texto)).toMatchObject(novos)
    expect(JSON.parse(serializeMap(deserializeMap(texto))), 'ler e gravar de novo dá o mesmo mapa').toEqual(JSON.parse(texto))
  }
  const pronto = mapa({ props: [{ ...OBJETO, som: { ...video, fonte: 'pronto:maquina', nome: undefined } }] })
  expect(formatoGravado(pronto)).toBeUndefined()
  expect(formatoGravado(mapa({}))).toBeUndefined()
  const torto = deserializeMap(mapa({ props: [{ ...OBJETO, som: { ...video, fonte: 'youtube:<script>' } }] }))
  expect(torto.props[0]?.som, 'id torto não vira som').toBeUndefined()
})

it('o rastro "Sempre deixa" da ficha grava o 9 e volta igual; "Segue a cena" e "Nunca deixa", o mapa de antes', () => {
  const nina: Token = { id: 'nina', characterId: null, name: 'Nina', x: 96, y: 96, size: 1, image: null, npc: true }
  const sempre = mapa({ tokens: [comRastro(nina, 'sempre')] })
  expect(formatoGravado(sempre)).toBe(9)
  expect(deserializeMap(sempre).tokens.map(rastroDaFicha)).toEqual(['sempre'])
  expect(JSON.parse(serializeMap(deserializeMap(sempre))), 'ler e gravar de novo dá o mesmo mapa').toEqual(JSON.parse(sempre))
  expect(formatoGravado(mapa({ tokens: [comRastro(nina, 'nunca')] }))).toBeUndefined()
  // "Só quem eu escolher": a 0.6.59 leria "Só jogadores" e todos eles passariam a deixar.
  const escolhidas = mapa({ rastros: { ligado: true, duracaoMin: 20, pegadas: true, quem: 'escolhidas' } })
  expect(formatoGravado(escolhidas)).toBe(9)
  expect(deserializeMap(escolhidas).rastros?.quem).toBe('escolhidas')
  // Voltou para "Segue a cena": o mesmo arquivo da ficha em que ninguém mexeu.
  expect(mapa({ tokens: [comRastro(comRastro(nina, 'sempre'), 'cena')] })).toBe(mapa({ tokens: [nina] }))
})

it('o aviso de que dá para usar, no objeto, na alavanca ou na chave da cena, grava o 9 e volta igual; o igual ao padrão, o mapa de antes', () => {
  const manivela: Prop = { ...OBJETO, id: 'manivela', mobilia: 'manivelaDeValvula' }
  const alavanca = buildPin('alavanca', { x: 200, y: 200 }, 'alavanca')
  const casos: Partial<MapData>[] = [
    { props: [{ ...manivela, avisoDeUso: { jeito: 'seta', perto: 2 } }] },
    { pins: [{ ...alavanca, avisoDeUso: { jeito: 'contorno', cor: '#7cc8ff' } }] },
    // A chave da cena, com a peça que diz "Nada" e a que um jogador já usou: tudo o que o app do 8 apagaria.
    { avisosDeUso: { jeito: 'ambos', someDepois: true }, props: [{ ...manivela, avisoDeUso: { jeito: 'nada' } }], pins: [{ ...alavanca, avisoUsado: true }] },
  ]
  for (const novos of casos) {
    const texto = mapa(novos)
    expect(formatoGravado(texto)).toBe(9)
    expect(deserializeMap(texto)).toMatchObject(novos)
    expect(JSON.parse(serializeMap(deserializeMap(texto))), 'ler e gravar de novo dá o mesmo mapa').toEqual(JSON.parse(texto))
  }
  // Sem a chave da cena, "Nada" e "Seguir a Cena" são o mesmo que não ter escolhido.
  expect(formatoGravado(mapa({ props: [{ ...manivela, avisoDeUso: { jeito: 'nada' } }] }))).toBeUndefined()
  expect(formatoGravado(mapa({ props: [manivela], pins: [alavanca] }))).toBeUndefined()
})

it('o cofre com coisas dentro e a senha do cofre ou do baú gravam o 9 e voltam iguais; o cofre vazio e o baú sem senha, o mapa de antes', () => {
  const cofre: Prop = { ...OBJETO, id: 'cofre', mobilia: 'cofre' }
  const dentro = { itens: [{ item: { itemId: 'i1', nome: 'Carta lacrada' }, quantidade: 1 }], moedas: 30, armadilha: null }
  const casos: Prop[] = [
    { ...cofre, conteudo: dentro },
    { ...cofre, conteudo: { ...dentro, documentos: ['doc1'], fechadura: { tipo: 'senha', dificuldade: 'normal', senha: 'aurora7', dica: 'A estrela da manhã', travaApos: 3, travaS: 60, erros: 1 } } },
    { ...cofre, conteudo: { itens: [], moedas: 0, armadilha: null, fechadura: { tipo: 'cofre', dificuldade: 'facil', combinacao: [31, 7, 22] } } },
    { ...cofre, mobilia: 'bau', conteudo: { ...dentro, fechadura: { tipo: 'senha', dificuldade: 'facil', senha: '1234' } } },
  ]
  for (const prop of casos) {
    const texto = mapa({ props: [prop] })
    expect(formatoGravado(texto)).toBe(9)
    expect(deserializeMap(texto).props[0]?.conteudo).toEqual(prop.conteudo)
    expect(JSON.parse(serializeMap(deserializeMap(texto))), 'ler e gravar de novo dá o mesmo mapa').toEqual(JSON.parse(texto))
  }
  expect(formatoGravado(mapa({ props: [cofre, { ...cofre, id: 'bau', mobilia: 'bau', conteudo: dentro }] }))).toBeUndefined()
  // A caixa se quebra: senha nela é lixo de arquivo, e some sem levar o resto.
  const torta = deserializeMap(mapa({ props: [{ ...cofre, mobilia: 'caixa', conteudo: { ...dentro, fechadura: { tipo: 'senha', dificuldade: 'facil', senha: '1234' } } }] }))
  expect(torta.props[0]?.conteudo).toEqual(dentro)
})

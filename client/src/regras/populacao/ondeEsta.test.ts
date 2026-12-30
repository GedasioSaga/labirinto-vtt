/**
 * ONDE CADA UM ESTÁ (Cidade viva, parte 2, B8): cada pessoa da cidade aparece uma vez só, no lugar em que está, com o nome e aonde ir; e
 * ninguém some da conta quando o relógio está parado ou a cena não está aberta.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { parede, sala } from '../../lib/perigoPlanta.fixture'
import type { Figurante } from '../../lib/vida/tipos'
import type { MapData, Periodo } from '../../types/map'
import { type Cidade, ENFEITES_DE_FABRICA } from '../../types/populacao'
import { pessoaDoCenso } from './censo'
import { cidadeQueAindaConta } from './eventosNaCena'
import { ondeCadaUmEsta } from './ondeEsta'
import { ondeCadaUmEstaria, resumoDaHora } from './ondeEstaria'
import { censoDasCasas, zonaDasCasas, zonaDasCasasNova } from './quemE'

const cama = (id: string, x: number) => ({ id, x, y: 200, width: 50, height: 100, src: '', linkedMapPath: null, mobilia: 'catre' as const })
/** A casa de quatro e o Largo, na cena aberta. */
const vila: MapData = {
  ...createEmptyMap('vila', 'Vila', 40, 40, 50),
  walls: [parede('n', 100, 100, 500, 100), parede('s', 100, 500, 500, 500), parede('o', 100, 100, 100, 500), parede('l', 500, 100, 500, 500)],
  regions: [sala('c', 'Casa da Rosa', 100, 100, 500, 500), sala('largo', 'Largo', 700, 100, 1500, 900)],
  props: [cama('a', 150), cama('b', 220), cama('d', 290), cama('e', 360)],
  gente: [{ id: 'g', sala: 'largo', quantidade: 2, zona: 'z-largo' }],
  moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 4 }] },
}
const largo = { id: 'z-largo', nome: 'Largo', uso: 'parque' as const, padrao: 'medio' as const, moradores: 50 }
const longe = { ...largo, id: 'z-longe', nome: 'Morro' }
const casas = zonaDasCasasNova(vila)
const conheceu = (zona: string, n: number, oficio: string) => ({ zona, n, oficio, desde: 1, vista: 1, memorias: [] })
/** O número no censo do morador `n` da casa. */
const numeros = censoDasCasas(vila, 'aberta', undefined).numeros
const numero = (n: number): number => numeros.get(`casa-1#${n}`) ?? -1
const cidade: Cidade = {
  id: 'cid', nome: 'Porto', semente: 'casas', epoca: 'medieval', moradores: 300, cenas: ['aberta', 'fundo'], zonas: [largo, longe, casas],
  consultados: [conheceu('z-largo', 7, 'Peixeira'), conheceu('z-longe', 3, 'Pastor'), conheceu(casas.id, numero(1), 'Padeira'), conheceu('z-largo', 9, 'Ferreiro')],
}
/** O Ferreiro é ficha noutra cena, e a cópia dele nesta cena de fundo não o repete. */
const ferreiro = { id: 't-ferreiro', characterId: null, name: 'Bento', x: 300, y: 300, size: 1, image: null, npc: true, censo: { semente: 'casas', zona: 'z-largo', n: 9 } }
const fundo: MapData = { ...createEmptyMap('fundo', 'Forja', 20, 20, 50), tokens: [ferreiro, { ...ferreiro, id: 't-copia' }], regions: [sala('forja', 'Forja', 100, 100, 600, 600)] }

const base: Omit<Figurante, 'id' | 'area' | 'x' | 'y'> = { ang: 0, angAlvo: null, vel: 1, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0 }
const morador = (n: number, x: number, y: number, extra: Partial<NonNullable<Figurante['morador']>>): Figurante => ({
  ...base, id: 10 + n, area: 'casa:casa-1', x, y, morador: { casa: 'casa-1', n, piso: 0, cama: null, meta: 'casa', fase: 'anda', desde: 0, trecho: null, ...extra },
})
const nomeDe = (zona: typeof largo | typeof casas, n: number): string => pessoaDoCenso(cidade, zona, n).nome

it('o ofício guardado de antes combina com quem o tem, menos o da ficha a que o mestre deu outro nome', () => {
  // Uma mulher e um homem do Largo, guardados com o ofício na forma errada.
  const pessoas = Array.from({ length: 20 }, (_, n) => pessoaDoCenso(cidade, largo, n))
  const [ela, ele] = [pessoas.find((p) => p.dela), pessoas.find((p) => !p.dela)]
  if (ela === undefined || ele === undefined) throw new Error('faltou gente no Largo')
  const antiga: Cidade = { ...cidade, consultados: [conheceu('z-largo', ela.n, 'costureiro'), conheceu('z-largo', ele.n, 'costureira')] }
  const populacao = { sessao: 1, cidades: [antiga] }
  const comFicha = (name: string): MapData => ({ ...fundo, tokens: [{ ...ferreiro, name, censo: { semente: 'casas', zona: 'z-largo', n: ele.n } }] })
  const oficios = (map: MapData) => Object.fromEntries(ondeCadaUmEsta(antiga, populacao, [{ sceneId: 'fundo', map, gente: [] }], 'dia').pessoas.map((p) => [p.chave, p.oficio]))
  expect(oficios(comFicha(ele.nome))).toEqual({ [ela.id]: 'costureira', [ele.id]: 'costureiro' })
  expect(oficios(comFicha('Dona Rosa'))).toEqual({ [ela.id]: 'costureira', [ele.id]: 'costureira' })
})

it('cada pessoa aparece uma vez, no lugar certo, com nome e aonde ir; a gente de fundo vira uma linha por sala; ninguém some', () => {
  const populacao = { sessao: 1, cidades: [cidade] }
  // O morador 0 dorme, o 1 volta para casa pela rua, o 2 está em casa; o 3 ainda não apareceu na cena.
  const gente = [morador(0, 150, 177, { meta: 'cama', fase: 'dorme' }), morador(1, 600, 950, {}), morador(2, 400, 400, {}), { ...base, id: 1, area: 'g', x: 800, y: 200 }, { ...base, id: 2, area: 'g', x: 900, y: 300 }]
  const lista = ondeCadaUmEsta(cidade, populacao, [{ sceneId: 'aberta', map: vila, gente }, { sceneId: 'fundo', map: fundo, gente: [] }], 'dia')

  const porNome = new Map(lista.pessoas.map((p) => [p.nome, { oficio: p.conhecida ? p.oficio : null, faz: p.faz, chegou: p.chegou, cena: p.onde?.sceneId ?? null, lugar: p.onde === null ? null : p.onde.lugar.tipo === 'rua' ? 'rua' : p.onde.lugar.tipo === 'sala' ? p.onde.lugar.nome : p.onde.lugar.lugar.nome, destino: p.onde?.destino?.tipo ?? null }]))
  expect(Object.fromEntries(porNome)).toEqual({
    Bento: { oficio: 'Ferreiro', faz: 'ficha', chegou: true, cena: 'fundo', lugar: 'Forja', destino: 'ficha' },
    [nomeDe(casas, numero(0))]: { oficio: null, faz: 'cama', chegou: true, cena: 'aberta', lugar: 'Casa da Rosa', destino: 'morador' },
    [nomeDe(casas, numero(1))]: { oficio: 'Padeira', faz: 'casa', chegou: false, cena: 'aberta', lugar: 'rua', destino: 'morador' },
    [nomeDe(casas, numero(2))]: { oficio: null, faz: 'casa', chegou: true, cena: 'aberta', lugar: 'Casa da Rosa', destino: 'morador' },
    [nomeDe(casas, numero(3))]: { oficio: null, faz: 'casa', chegou: true, cena: 'aberta', lugar: 'Casa da Rosa', destino: 'morador' },
    [nomeDe(largo, 7)]: { oficio: 'Peixeira', faz: 'vive', chegou: true, cena: 'aberta', lugar: 'Largo', destino: 'sala' },
    [nomeDe(longe, 3)]: { oficio: 'Pastor', faz: 'vive', chegou: true, cena: null, lugar: null, destino: null },
  })
  expect(lista.pessoas, 'ninguém aparece duas vezes').toHaveLength(7)
  expect(lista.pessoas.map((p) => p.conhecida), 'quem o grupo conhece vem primeiro').toEqual([true, true, true, true, false, false, false])
  expect(lista.gente.map((g) => [g.nome, g.quantos, g.onde.destino])).toEqual([['Largo', 2, { tipo: 'sala', sala: 'largo', x: 1100, y: 500, piso: 0 }]])

  // Com os NPCs parados desde a abertura não há boneco nenhum: a conta das pessoas é a mesma.
  const parada = ondeCadaUmEsta(cidade, populacao, [{ sceneId: 'aberta', map: vila, gente: [] }, { sceneId: 'fundo', map: fundo, gente: [] }], 'dia')
  expect(parada.pessoas.map((p) => p.chave).sort()).toEqual(lista.pessoas.map((p) => p.chave).sort())
  expect(zonaDasCasas(vila.id)).toBe(casas.id)

  // Duas cidades, e a cena só tem zona da segunda: os eventos já são dela, mas os moradores ainda contam na primeira. A aba avisa, e pôr a
  // cena na cidade traz todos para a lista dela.
  const primeira = { ...cidade, id: 'primeira', semente: 'primeira', cenas: [], zonas: [longe], consultados: [] }
  const segunda = { ...cidade, cenas: [], zonas: [largo], consultados: [] }
  const cena = [{ sceneId: 'aberta', map: vila, gente }]
  const separadas = { sessao: 1, cidades: [primeira, segunda] }
  expect(ondeCadaUmEsta(segunda, separadas, cena, 'dia').pessoas).toEqual([])
  expect(cidadeQueAindaConta(separadas, 'aberta', vila, segunda)?.id).toBe('primeira')
  expect(cidadeQueAindaConta(separadas, 'aberta', vila, primeira)).toBeNull()
  const trazida = { ...segunda, cenas: ['aberta'] }
  const juntas = { sessao: 1, cidades: [primeira, trazida] }
  expect(cidadeQueAindaConta(juntas, 'aberta', vila, trazida)).toBeNull()
  expect(ondeCadaUmEsta(trazida, juntas, cena, 'dia').pessoas).toHaveLength(4)
})

it('noutra hora a lista diz o que cada um faria nela: a festa só de Noite leva metade ao Largo, e o resto dorme', () => {
  const festa = { ligado: true, valor: 50, onde: 'z-largo', enfeites: { ...ENFEITES_DE_FABRICA, horas: ['noite' as const] } }
  const emFesta: Cidade = { ...cidade, zonas: [{ ...largo, porHora: { ligada: true, dia: 100, tarde: 50, noite: 50 } }, longe, casas], consultados: [], eventos: { festa } }
  const populacao = { sessao: 1, cidades: [emFesta] }
  const cenas = [{ sceneId: 'aberta', map: vila }]
  const na = (hora: Periodo) => {
    const lista = ondeCadaUmEstaria(emFesta, populacao, cenas, hora)
    return { faz: lista.pessoas.map((p) => p.faz).sort(), nomes: lista.pessoas.map((p) => p.nome).sort(), gente: lista.gente.map((g) => g.quantos), resumo: resumoDaHora(lista, emFesta, populacao, cenas, hora) }
  }
  const [dia, tarde, noite] = [na('dia'), na('tarde'), na('noite')]
  expect(dia).toMatchObject({ faz: ['casa', 'casa', 'casa', 'casa'], gente: [2], resumo: { pessoas: 6, lojas: 0, eventos: [] } })
  expect(tarde).toMatchObject({ faz: ['casa', 'casa', 'casa', 'casa'], gente: [1], resumo: { eventos: [] } })
  // De noite a festa põe gente no Largo, e ninguém some da lista nem muda de nome.
  expect(noite).toMatchObject({ faz: ['cama', 'cama', 'festa', 'festa'], nomes: dia.nomes, resumo: { eventos: ['festa'] } })
  expect(noite.gente[0] ?? 0).toBeGreaterThan(1)
  const naFesta = ondeCadaUmEstaria(emFesta, populacao, cenas, 'noite').pessoas.find((p) => p.faz === 'festa')
  expect(naFesta?.onde).toMatchObject({ lugar: { tipo: 'sala', nome: 'Largo' }, destino: { tipo: 'sala', sala: 'largo' } })
})

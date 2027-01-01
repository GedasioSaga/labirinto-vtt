/** A GENTE PELA TELA: cada coisa que o mestre faz com um morador ou com um NPC é um Ctrl+Z só, e o nome mudado aqui é o do Censo. */
import { beforeEach, expect, it, vi } from 'vitest'
import { MaoNoMapa } from '../../components/construtor/maoNoMapa'
import { teclar } from '../../components/construtor/tecladoDoConstrutor'
import { createEmptyMap } from '../../lib/mapFactory'
import { numeroNoCenso, quemMora } from '../../regras/construtor/genteDoMapa'
import { chaveDoMorador, type Morador } from '../../regras/construtor/gente'
import type { Casa } from '../../regras/construtor/tipos'
import { pessoaDoCenso } from '../../regras/populacao/censo'
import { useAdventureStore } from '../adventureStore'
import { useMapStore } from '../mapStore'
import { useTelaDaLojaStore } from '../telaDaLojaStore'
import { useConstrutorStore } from './construtorStore'
import { fazerNoConstrutor, genteDoConstrutor } from './fazerNoConstrutor'
import { abrirALoja, apagarNpc, copiarNpc, deOndeVem, moverNpc, mudarQuemMora, porNpcAqui } from './genteDaTela'
import { olharDeAgora } from './gestosDaTela'
import { useMaoDoConstrutor } from './maoDoConstrutor'

// Sem worker, a conta corre aqui mesmo e cada gesto entra na hora.
vi.mock(import('../cidade/fioDaConta'), async (original) => ({ ...(await original()), mandarAoFio: () => false, ouvirOFio: () => undefined }))

const passos = (): number => useMapStore.getState().past.length
const olhar = () => {
  const agora = olharDeAgora()
  if (agora === null) throw new Error('esperava a cidade lida')
  return agora
}
const casas = (): readonly Casa[] => olhar().dados.tabelas.casas
const gente = (casa: Casa): readonly Morador[] => quemMora(olhar(), deOndeVem(), olhar().pega('casas', casa.id) ?? casa)
const nomes = (casa: Casa): readonly string[] => gente(casa).map((p) => p.nome)
const bairro = (): number => useMapStore.getState().map.cidade?.bairros[0]?.id ?? 0
const ctrl = (key: string): boolean => teclar(new KeyboardEvent('keydown', { key, ctrlKey: true }), new MaoNoMapa({ px: () => 1, livre: () => [0, 0, 1, 1] }))

/** Faz uma coisa, confere que foi um passo só e que o Ctrl+Z devolve o mapa de antes. */
function umPasso(faz: () => void, confere: () => void): void {
  const [antes, quantos] = [useMapStore.getState().map, passos()]
  faz()
  expect(passos()).toBe(quantos + 1)
  confere()
  useMapStore.getState().undo()
  expect(useMapStore.getState().map).toBe(antes)
  useMapStore.getState().redo()
  confere()
}

beforeEach(() => {
  useAdventureStore.getState().reset()
  useMapStore.setState({ map: createEmptyMap(`m-${Math.random()}`, 'Mapa', 90, 70, 50), past: [], future: [] })
  useConstrutorStore.getState().escolher([])
  fazerNoConstrutor({ tipo: 'desenharBairro', traco: { como: 'forma', contorno: [[10, 10], [60, 10], [60, 60], [10, 60]] }, jeito: { tipo: 'simples', estilo: 'medieval' } })
})

it('pintar, mudar e levar gente são um Ctrl+Z cada, e o placar acompanha', () => {
  const [casa, outra] = casas()
  const conta = (): number => genteDoConstrutor(useMapStore.getState().map)?.moradores ?? 0
  const [todos, antes] = [conta(), nomes(casa)]
  expect(todos).toBe(casas().reduce((soma, c) => soma + gente(c).length, 0))
  const volta = [[casa.x - 1, casa.y - 1], [casa.x + 1, casa.y - 1], [casa.x + 1, casa.y + 1], [casa.x - 1, casa.y + 1]] as const // as const: pares de números
  umPasso(() => fazerNoConstrutor({ tipo: 'pintarGente', onde: { como: 'forma', contorno: volta }, quanto: 2 }), () => {
    expect(nomes(casa).slice(0, antes.length)).toEqual(antes)
    expect(nomes(casa)).toHaveLength(antes.length + 2)
    expect(genteDoConstrutor(useMapStore.getState().map)?.porCasa.find(([id]) => id === casa.id)?.[1]).toBe(antes.length + 2)
  })
  umPasso(() => mudarQuemMora(casa, gente(casa)[0], { nome: 'Bento Maré' }), () => expect(nomes(casa)[0]).toBe('Bento Maré'))
  umPasso(() => fazerNoConstrutor({ tipo: 'levarMorador', casa: casa.id, chave: chaveDoMorador(gente(casa)[0]), para: outra.id }), () => {
    expect(nomes(casa)).not.toContain('Bento Maré')
    expect(nomes(outra)).toContain('Bento Maré')
  })
})

it('no bairro ligado à População, o nome mudado na casa é o do Censo, e o Ctrl+Z com a Cidade na mão o devolve', () => {
  const cidadeId = useAdventureStore.getState().criarCidade({ nome: 'Vila', semente: 'maré', epoca: 'medieval', moradores: 900 }) ?? ''
  useAdventureStore.getState().criarZona(cidadeId, { nome: 'Cais', uso: 'moradia', padrao: 'medio' })
  const cidade = () => useAdventureStore.getState().adventure?.populacao?.cidades[0]
  const zona = cidade()?.zonas[0].id ?? ''
  umPasso(() => fazerNoConstrutor({ tipo: 'ligarAZona', id: bairro(), zona, porCasa: 3 }), () => expect(useMapStore.getState().map.cidade?.bairros[0].quemMora?.zona).toBe(zona))

  const casa = casas().find((c) => gente(c).length === 3) ?? casas()[0]
  const [pessoa] = gente(casa)
  const noCenso = (): string | undefined => {
    const agora = cidade()
    return agora === undefined ? undefined : pessoaDoCenso(agora, agora.zonas[0], numeroNoCenso(chaveDoMorador(pessoa)) ?? -1).nome
  }
  expect(noCenso()).toBe(pessoa.nome)
  const mapa = passos()
  mudarQuemMora(casa, pessoa, { nome: 'Rosa do Cais', jeito: 'fala baixo', nota: 'deve dinheiro' })
  expect([nomes(casa)[0], noCenso(), passos()]).toEqual(['Rosa do Cais', 'Rosa do Cais', mapa])
  expect(ctrl('z')).toBe(true)
  expect([nomes(casa)[0], noCenso()]).toEqual([pessoa.nome, pessoa.nome])
  expect(ctrl('y')).toBe(true)
  expect(noCenso()).toBe('Rosa do Cais')
})

it('sem abrir a ferramenta, a régua do cartão de antes não solta quem o grupo conhece nem a gente da rua, e a dona da loja guarda o ofício ao mudar de nome', () => {
  const populacao = useAdventureStore.getState()
  const cidadeId = populacao.criarCidade({ nome: 'Vila', semente: 'maré', epoca: 'medieval', moradores: 900 }) ?? ''
  populacao.criarZona(cidadeId, { nome: 'Cais', uso: 'moradia', padrao: 'medio' })
  const zona = useAdventureStore.getState().adventure?.populacao?.cidades[0].zonas[0].id ?? ''
  fazerNoConstrutor({ tipo: 'ligarAZona', id: bairro(), zona, porCasa: 3 })
  fazerNoConstrutor({ tipo: 'genteNaRua', id: bairro(), quanta: 40 })
  const [casa, ...outras] = casas().filter((c) => gente(c).length === 3)
  const daLoja = outras.find((c) => gente(c).slice(0, 2).some((p) => p.idade > 20)) ?? casa
  const n = numeroNoCenso(chaveDoMorador(gente(casa)[2])) ?? -1
  expect(populacao.consultarPessoa(cidadeId, { zona, n })).toMatchObject({ ok: true, nova: true })

  fazerNoConstrutor({ tipo: 'mudarGente', id: bairro(), partes: { porCasa: [2, 2] } })
  expect(gente(casa).map(chaveDoMorador)).toContain(`z${n}`)
  expect(gente(daLoja)).toHaveLength(2)
  expect(useMapStore.getState().map.gente).toMatchObject([{ zona }])

  fazerNoConstrutor({ tipo: 'mudarCasa', id: daLoja.id, partes: { loja: 'ferraria' } })
  const dona = gente(daLoja).find((p) => p.oficio === 'ferreiro')
  if (dona === undefined) throw new Error('esperava a ferreira na loja')
  mudarQuemMora(daLoja, dona, { nome: 'Rosa do Cais' })
  expect(gente(daLoja)).toContainEqual(expect.objectContaining({ nome: 'Rosa do Cais', oficio: 'ferreiro' }))
})

it('a loja nasce na porta, anda com a casa e é sempre a mesma, um Ctrl+Z cada', () => {
  const [{ id }] = casas()
  const casa = (): Casa => casas().find((c) => c.id === id) ?? casas()[0]
  const pinos = () => useMapStore.getState().map.pins
  umPasso(() => abrirALoja(casa()), () => expect(pinos()).toMatchObject([{ secret: true, loja: [] }]))
  const [pino] = pinos()
  expect(useTelaDaLojaStore.getState().pinId).toBe(pino.id)
  const longe = (): number => Math.hypot(pinos()[0].x / 50 - casa().x, pinos()[0].y / 50 - casa().y)
  const naPorta = longe()
  umPasso(() => fazerNoConstrutor({ tipo: 'moverCasa', id, em: [75, 30], giro: 1, solta: true }), () => {
    expect(casa().x).toBeCloseTo(75, 1)
    expect(longe()).toBeCloseTo(naPorta, 5)
  })
  const quantos = passos()
  abrirALoja(casa())
  expect([pinos().length, useTelaDaLojaStore.getState().pinId, passos()]).toEqual([1, pino.id, quantos])
})

it('o NPC solto se põe, se move, se copia e se apaga, um Ctrl+Z cada, e nasce sem nome para os jogadores', () => {
  useMaoDoConstrutor.getState().mexer('gente', { faz: 'npc', nome: 'Guarda Nogueira' })
  const fichas = () => useMapStore.getState().map.tokens
  umPasso(() => porNpcAqui([5, 6]), () => expect(fichas()).toMatchObject([{ name: 'Guarda Nogueira', publicName: null, npc: true, x: 275, y: 325 }]))
  const [{ id }] = fichas()
  umPasso(() => moverNpc(id, [8, 6]), () => expect(fichas()[0]).toMatchObject({ x: 400, y: 300 }))
  umPasso(() => copiarNpc(id), () => expect(fichas().map((t) => [t.name, t.publicName])).toEqual([['Guarda Nogueira', null], ['Guarda Nogueira', null]]))
  umPasso(() => apagarNpc(id), () => expect(fichas()).toHaveLength(1))
})

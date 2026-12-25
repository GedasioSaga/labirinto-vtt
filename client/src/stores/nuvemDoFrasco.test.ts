// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MesaDaBatalha } from '../lib/batalha/mesa'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { combatentesIniciais } from '../lib/batalha/turnos'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { gasParaJogador } from '../lib/nevoa/gasParaJogador'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { comInterruptor } from '../regras/alquimia/livre/ajustes'
import { frascoDaMistura, misturar } from '../regras/alquimia/livre/misturar'
import { porDentroDe } from '../regras/alquimia/livre/porDentro'
import { comPincelada, gasEm, quantasCasas } from '../regras/gas'
import type { MapData } from '../types/map'
import { guardarAlquimiaDoGrupo } from './alquimiaDoGrupoStore'
import { criarBatalhaStore } from './batalhaFabrica'
import { estourarNoMapa } from './nuvemDoFrasco'

const CENA = 'cena_da_batalha'
const LADO = 50
const ATRIBUTOS = { forca: 10, agilidade: 10, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }

/** Uma luta de dois, com um frasco de gás na mochila de quem joga, num mapa de verdade. */
function mesaComOFrasco() {
  const item = frascoDaMistura(misturar([{ id: 'liana', gesto: porDentroDe('liana')?.gesto ?? 'moer' }, { id: 'agua', gesto: 'ferver' }]), 'boa', null)
  const vaga = { id: 'frasco', itemId: item.id, nome: item.nome, descricao: item.descricao, imagem: null, quantidade: 2, efeito: item.efeito }
  const quemJoga = { ...ficha('Quem joga', ATRIBUTOS, { hp: 500, sp: 50, escudo: 0 }, {}), mochila: [vaga] }
  const base = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: quemJoga, lado: 'a' }, { ficha: ficha('Alvo', ATRIBUTOS, { hp: 500, sp: 50, escudo: 0 }, {}), lado: 'b' }]))
  const tokens = base.tokens()
  let mapa: MapData = { ...createEmptyMap('praca', 'Praça', 20, 20, LADO), tokens: tokens.map((t) => ({ id: t.id, characterId: t.characterId, name: t.name, x: t.col * LADO + 25, y: t.row * LADO + 25, size: 1, image: null })) }
  const mesa: MesaDaBatalha = {
    personagens: () => base.personagens(),
    sistema: () => base.sistema(),
    equipes: () => base.equipes(),
    ajustarPersonagem: (id, ajustar) => base.ajustarPersonagem(id, ajustar),
    trocarEquipe: (id, equipe) => base.trocarEquipe(id, equipe),
    nuvemDoFrasco: (_cena, estouro) => estourarNoMapa(mapa, estouro, (transformar) => { mapa = transformar(mapa) }),
  }
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map(({ id }) => id))), regras: null, desempate: 'd20' })
  const joga = (): boolean => {
    for (;;) {
      const turnos = loja.getState().cenas[CENA]?.turnos
      if (turnos === undefined || turnos.vez === null) throw new Error('sem vez')
      const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
      const carta = turnos.cartas.find(({ id }) => id === turnos.vez)
      if (base.personagens().find(({ id }) => id === carta?.personagemId)?.nome === 'Quem joga') {
        const alvo = tokens.find(({ id }) => id !== carta?.tokenId)
        return alvo !== undefined && loja.getState().agir(CENA, { tipo: 'mestre' }, vez, { tipo: 'item', vagaId: 'frasco', alvos: [{ tokenId: alvo.id, dano: null }], ponto: { col: alvo.col, row: alvo.row }, foraDoAlcance: true })
      }
      loja.getState().passarVez(CENA, { tipo: 'mestre' }, vez)
    }
  }
  const alvo = mapa.tokens[1]
  return { joga, alvo, mapa: () => mapa, pinta: (cor: string) => { mapa = { ...mapa, gas: comPincelada(mapa.gas, { casas: [[0, 0]], modo: 'pincel', cor, piso: 0 }, { casa: LADO, largura: 1000, altura: 1000 }, () => 'do-mestre') ?? undefined } } }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

it('o frasco de gás deixa a nuvem nas casas que pegou, só desenho, e ela se desfaz sozinha', () => {
  const { joga, alvo, mapa, pinta } = mesaComOFrasco()
  expect(joga()).toBe(true)
  const { gas } = mapa()
  if (gas === undefined) throw new Error('sem nuvem')
  expect(gas.gases).toHaveLength(1)
  expect(quantasCasas(gas, gas.gases[0], 0)).toBe(9)
  // Quem entra depois não ouve pergunta do gás, e o arquivo do mapa não guarda a nuvem.
  expect(gasEm(gas, alvo, 0)).toBeNull()
  expect(deserializeMap(serializeMap(mapa())).gas).toBeUndefined()
  // Ela só recebe a casa que conhece, com a força e sem o id daqui.
  const dela = gasParaJogador(gas, 0, ({ x }) => x < alvo.x)
  expect(dela?.gases[0]).toMatchObject({ id: 'gas-1', nuvem: 1 })
  expect(dela === undefined ? 0 : quantasCasas(dela, dela.gases[0], 0)).toBe(3)

  // O pincel da mesma cor não entra na nuvem: o gás do mestre fica quando ela some.
  pinta(gas.gases[0].cor)
  vi.advanceTimersByTime(8000)
  expect(mapa().gas?.gases.map(({ nuvem }) => nuvem)).toEqual([0, undefined])
  vi.advanceTimersByTime(2000)
  expect(mapa().gas?.gases.map(({ id }) => id)).toEqual(['do-mestre'])
})

it('com a nuvem desligada nos Números e regras, o golpe sai e o mapa fica como estava', () => {
  guardarAlquimiaDoGrupo({ paginas: [], ajustes: comInterruptor(undefined, 'regra.nuvem', false) })
  const { joga, mapa } = mesaComOFrasco()
  expect(joga()).toBe(true)
  expect(mapa().gas).toBeUndefined()
  guardarAlquimiaDoGrupo({ paginas: [] })
})

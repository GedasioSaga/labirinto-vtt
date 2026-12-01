// @vitest-environment node
/**
 * L3 DO LABORATÓRIO (GUA, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L3, teste 3): a guarda da peça Dano e cura, pela
 * store do app (`criarBatalhaStore`) sobre a mesa em memória do treino. O Bastião põe "Guardado" (100%, 1 casa) na Clériga
 * com a Guarda das personas; o Marinheiro bate 40 nela. No máximo 2 testes por caso.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from './combate'
import type { PosicaoNaGrade } from './mesa'
import type { VezEsperada } from './ponte'
import { combatentesIniciais, type AutorDaAcao } from './turnos'
import { numeroDaFicha, type Personagem } from '../personagem'
import { lutadoresDe, MARINHEIRO } from '../treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../treino/mesaEmMemoria'
import { bastiao, cleriga, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'
import type { MesaDaBatalha } from './mesa'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const GOLPE = 40

interface Mesa {
  loja: LojaDaBatalha
  personagens: () => readonly Personagem[]
}

/** Bastião e Clériga contra o Marinheiro; `casas` = a coluna de cada um no mapa (ausente = a mesa sem mapa do treino). */
function batalha(casas?: Readonly<Record<string, number>>): Mesa {
  const emMemoria = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: bastiao.ficha, lado: 'a' }, { ficha: cleriga.ficha, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]))
  const tokens = emMemoria.tokens()
  const nomeDoToken = new Map(tokens.map((token) => [token.id, token.name]))
  const posicaoDoToken = (_cena: string, tokenId: string): PosicaoNaGrade | null => {
    const col = casas?.[nomeDoToken.get(tokenId) ?? '']
    return col === undefined ? null : { casa: { col, row: 0 }, direcao: null }
  }
  const mesa: MesaDaBatalha = casas === undefined ? emMemoria : { ...emMemoria, posicaoDoToken }
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const combatentes = combatentesIniciais(tokens, emMemoria.personagens(), emMemoria.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA, {}, { combatentes, regras: null, desempate: 'd20' })
  return { loja, personagens: () => emMemoria.personagens() }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function naVezDe(loja: LojaDaBatalha, nome: string): VezEsperada {
  for (let i = 0; i < 6; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === nome) return vez
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

function token(loja: LojaDaBatalha, nome: string): string {
  const achada = cena(loja).turnos.cartas.find((carta) => carta.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada.tokenId
}

function hp({ personagens }: Mesa, nome: string): number {
  const achada = personagens().find((candidato) => candidato.nome === nome)
  if (achada === undefined) throw new Error(`sem ${nome}`)
  return numeroDaFicha(achada.recursos, 'hp')
}

/** O Bastião guarda a Clériga e o Marinheiro bate 40 nela, que não reage. Devolve o id da linha da reação. */
function guardaEGolpe(mesa: Mesa, antesDoGolpe?: () => void): string {
  const { loja } = mesa
  const daGuarda = mesa
    .personagens()
    .flatMap((personagem) => Object.values(personagem.abas).flat())
    .find((cartao) => cartao.nome === 'Guarda')
  if (daGuarda === undefined) throw new Error('o Bastião sem a Guarda')
  const guarda: PedidoDeAcao = { tipo: 'habilidade', cartaoId: daGuarda.id, armaId: null, alvos: [{ tokenId: token(loja, 'Clériga'), dano: null }], surpresa: false, perfurante: false, custo: null, acao: null }
  expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, 'Bastião'), guarda)).toBe(true)
  expect(cena(loja).turnos.selos?.find((selo) => selo.nome === 'Guardado')?.tokenId).toBe(token(loja, 'Clériga'))
  antesDoGolpe?.()
  const ataque: PedidoDeAcao = { tipo: 'atacar', armaId: null, alvos: [{ tokenId: token(loja, 'Clériga'), dano: GOLPE }], surpresa: false, perfurante: false }
  expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, 'Marinheiro'), ataque)).toBe(true)
  const golpeId = cena(loja).turnos.golpes?.[0]?.id
  if (golpeId === undefined) throw new Error('o golpe não esperou a reação')
  expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId, tokenId: token(loja, 'Clériga') })).toBe(true)
  const linha = cena(loja).registro.at(-1)
  if (linha === undefined) throw new Error('sem a linha da reação')
  return linha.id
}

describe('a guarda do Dano e cura (L3, GUA)', () => {
  it('(3) o Bastião guarda a Clériga (100%, 1 casa): o golpe de 40 nela vai inteiro para ele, e o Desfazer volta os dois', () => {
    const mesa = batalha()
    const linhaId = guardaEGolpe(mesa)
    expect(hp(mesa, 'Clériga')).toBe(500)
    expect(hp(mesa, 'Bastião')).toBe(700 - GOLPE)
    expect(cena(mesa.loja).registro.at(-1)?.texto).toContain(`Guardado: ${GOLPE} foi para Bastião (100% de ${GOLPE})`)
    expect(mesa.loja.getState().desfazer(CENA, linhaId, MESTRE)).toBe(true)
    expect([hp(mesa, 'Clériga'), hp(mesa, 'Bastião')]).toEqual([500, 700])
  })

  it('L5e (GUA (g)): o Guardado é positiva, e o selo entra como "buff" (a pílula da Arena pinta pela natureza)', () => {
    const mesa = batalha()
    guardaEGolpe(mesa)
    expect(cena(mesa.loja).turnos.selos?.find((selo) => selo.nome === 'Guardado')?.natureza).toBe('buff')
  })

  it('L5e (GUA (h)): o dano que a guarda manda tira do Bastião o Dormindo (sai com dano) e anima o dano nele; o Desfazer devolve o Dormindo', () => {
    const mesa = batalha()
    const dormindo = () => (cena(mesa.loja).turnos.selos ?? []).some((selo) => selo.tokenId === token(mesa.loja, 'Bastião') && selo.nome === 'Dormindo')
    const linhaId = guardaEGolpe(mesa, () => expect(mesa.loja.getState().porSelo(CENA, token(mesa.loja, 'Bastião'), { nome: 'Dormindo', turnos: 3 })).toBe(true))
    // Dormindo, ele toma mais que os 40 (o corte do selo dele); o número que a animação mostra é o que a ficha perdeu.
    const tomou = 700 - hp(mesa, 'Bastião')
    expect(tomou).toBeGreaterThanOrEqual(GOLPE)
    expect(dormindo()).toBe(false)
    expect((cena(mesa.loja).efeitos ?? []).filter((efeito) => efeito.tipo === 'dano' && efeito.tokenId === token(mesa.loja, 'Bastião')).map((efeito) => (efeito.tipo === 'dano' ? efeito.valor : null))).toEqual([tomou])
    expect(mesa.loja.getState().desfazer(CENA, linhaId, MESTRE)).toBe(true)
    expect(dormindo()).toBe(true)
  })

  it('no mapa, colado nela o Bastião guarda; a 3 casas, não guarda e o golpe fica todo nela', () => {
    const colado = batalha({ Bastião: 2, Clériga: 3, Marinheiro: 4 })
    guardaEGolpe(colado)
    expect([hp(colado, 'Clériga'), hp(colado, 'Bastião')]).toEqual([500, 700 - GOLPE])
    // Borda a borda: Bastião na coluna 0 e Clériga na 3 = 3 casas (a Guarda alcança 3); o Marinheiro colado nela.
    const longe = batalha({ Bastião: 0, Clériga: 3, Marinheiro: 4 })
    guardaEGolpe(longe)
    expect([hp(longe, 'Clériga'), hp(longe, 'Bastião')]).toEqual([500 - GOLPE, 700])
  })
})

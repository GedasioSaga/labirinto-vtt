// @vitest-environment node
/**
 * L3 DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L3, teste 1): o "Devolve o golpe" combinável, pela
 * store do app (`criarBatalhaStore`) sobre a mesa em memória do treino, com o Brakka e o Bastião das personas. O Bastião
 * ataca o Brakka com 40 (o Golpe de Escudo dele) e o Brakka reage com a técnica da vez. No máximo 2 testes por caso.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from './combate'
import type { VezEsperada } from './ponte'
import { combatentesIniciais, type AutorDaAcao } from './turnos'
import { numeroDaFicha, type CartaoDaFicha, type Personagem } from '../personagem'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../treino/mesaEmMemoria'
import { bastiao, brakka, comAs, reacaoQueDevolve, revide, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const GOLPE = 40

interface Mesa {
  loja: LojaDaBatalha
  mesa: MesaEmMemoria
  fila: number[]
}

/** O Brakka só com a reação pedida (sem o Revide das personas, menos no caso dele). */
function brakkaCom(reacao: (dono: Personagem) => CartaoDaFicha): Personagem {
  const semReacoes = { ...brakka.ficha, abas: Object.fromEntries(Object.entries(brakka.ficha.abas).map(([aba, cartoes]) => [aba, cartoes.filter((cartao) => cartao.nome !== 'Revide')])) }
  return comAs(semReacoes, [reacao(semReacoes)])
}

function batalha(doBrakka: Personagem): Mesa {
  const fila: number[] = []
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: bastiao.ficha, lado: 'a' }, { ficha: doBrakka, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => fila.shift() ?? 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  const combatentes = combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA, {}, { combatentes, regras: null, desempate: 'd20' })
  return { loja, mesa, fila }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function naVezDe(loja: LojaDaBatalha, nome: string): VezEsperada {
  for (let i = 0; i < 4; i += 1) {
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

function hp(mesa: MesaEmMemoria, nome: string): number {
  const achada = mesa.personagens().find((candidato) => candidato.nome === nome)
  if (achada === undefined) throw new Error(`sem ${nome}`)
  return numeroDaFicha(achada.recursos, 'hp')
}

function cartaoDe(mesa: MesaEmMemoria, nome: string): string {
  const achado = mesa.personagens().flatMap((personagem) => Object.values(personagem.abas).flat()).find((cartao) => cartao.nome === nome)
  if (achado === undefined) throw new Error(`sem a técnica ${nome}`)
  return achado.id
}

const textos = (loja: LojaDaBatalha): string[] => cena(loja).registro.map((linha) => linha.texto)

/** O Bastião ataca o Brakka com 40; devolve o id do golpe que espera a reação. */
function bastiaoAtaca({ loja }: Mesa): string {
  const ataque: PedidoDeAcao = { tipo: 'atacar', armaId: null, alvos: [{ tokenId: token(loja, 'Brakka'), dano: GOLPE }], surpresa: false, perfurante: false }
  expect(loja.getState().agir(CENA, MESTRE, naVezDe(loja, 'Bastião'), ataque)).toBe(true)
  const golpeId = cena(loja).turnos.golpes?.[0]?.id
  if (golpeId === undefined) throw new Error('o golpe não esperou a reação')
  return golpeId
}

describe('o Devolve o golpe combinável (L3)', () => {
  it('(a) toma inteiro e devolve 100% do golpe: os dois perdem 40', () => {
    const doBrakka = brakkaCom((dono) => reacaoQueDevolve('Troco', dono, { tipo: 'nenhuma' }, { escolha: false, divide: 7, soma: '', porcento: 100, de: 'golpe' }))
    const mesa = batalha(doBrakka)
    const golpeId = bastiaoAtaca(mesa)
    expect(mesa.loja.getState().reagir(CENA, MESTRE, { tipo: 'tecnica', golpeId, tokenId: token(mesa.loja, 'Brakka'), cartaoId: cartaoDe(mesa.mesa, 'Troco'), saida: 'cheio', custo: null })).toBe(true)
    expect(hp(mesa.mesa, 'Brakka')).toBe(600 - GOLPE)
    expect(hp(mesa.mesa, 'Bastião')).toBe(700 - GOLPE)
    expect(textos(mesa.loja).some((texto) => texto.includes(`devolveu ${GOLPE} em Bastião`))).toBe(true)
  })

  it('(b) o Revide rola o d20 "só se desviar": desviou, o golpe volta inteiro; não desviou, toma e nada volta', () => {
    const desviou = batalha(brakkaCom(revide))
    desviou.fila.push(20)
    const golpeId = bastiaoAtaca(desviou)
    expect(desviou.loja.getState().reagir(CENA, MESTRE, { tipo: 'tecnica', golpeId, tokenId: token(desviou.loja, 'Brakka'), cartaoId: cartaoDe(desviou.mesa, 'Revide'), saida: 'rolar', custo: null })).toBe(true)
    expect(hp(desviou.mesa, 'Brakka')).toBe(600)
    expect(hp(desviou.mesa, 'Bastião')).toBe(700 - GOLPE)

    const naoDesviou = batalha(brakkaCom(revide))
    naoDesviou.fila.push(2)
    const outroGolpe = bastiaoAtaca(naoDesviou)
    expect(naoDesviou.loja.getState().reagir(CENA, MESTRE, { tipo: 'tecnica', golpeId: outroGolpe, tokenId: token(naoDesviou.loja, 'Brakka'), cartaoId: cartaoDe(naoDesviou.mesa, 'Revide'), saida: 'rolar', custo: null })).toBe(true)
    expect(hp(naoDesviou.mesa, 'Brakka')).toBe(600 - GOLPE)
    expect(hp(naoDesviou.mesa, 'Bastião')).toBe(700)
  })

  it('(c) fica com 50% e revida com o Atacar: o Brakka ganha o golpe fora da vez e o Bastião reage a ele', () => {
    const doBrakka = brakkaCom((dono) => reacaoQueDevolve('Contra-ofensiva', dono, { tipo: 'fica', porcento: 50 }, { escolha: false, divide: 7, soma: '', revida: true }))
    const mesa = batalha(doBrakka)
    const golpeId = bastiaoAtaca(mesa)
    const doBrakkaNaMesa = token(mesa.loja, 'Brakka')
    expect(mesa.loja.getState().reagir(CENA, MESTRE, { tipo: 'tecnica', golpeId, tokenId: doBrakkaNaMesa, cartaoId: cartaoDe(mesa.mesa, 'Contra-ofensiva'), saida: 'metade', custo: null })).toBe(true)
    expect(hp(mesa.mesa, 'Brakka')).toBe(600 - GOLPE / 2)
    expect(cena(mesa.loja).turnos.contras?.map((contra) => contra.tokenId)).toEqual([doBrakkaNaMesa])
    // O revide: o Atacar fora da vez, com o contraDe; o golpe espera a reação do Bastião.
    const doBastiao = token(mesa.loja, 'Bastião')
    expect(mesa.loja.getState().agir(CENA, MESTRE, null, { tipo: 'atacar', armaId: null, alvos: [{ tokenId: doBastiao, dano: 30 }], surpresa: false, perfurante: false, contraDe: golpeId })).toBe(true)
    const revide = (cena(mesa.loja).turnos.golpes ?? []).find((golpe) => golpe.contraDe === golpeId)
    expect(revide?.alvos.find((alvo) => alvo.tokenId === doBastiao)?.podeReagir).toBe(true)
    mesa.fila.push(5)
    expect(mesa.loja.getState().reagir(CENA, MESTRE, { tipo: 'rolar', golpeId: revide?.id ?? '', tokenId: doBastiao, modificador: 0 })).toBe(true)
  })

  it('(e) L5f DEV (a): 100% do golpe "com a reação de quem atacou": o Bastião não perde na hora, reage ao golpe que volta, e o Desfazer dele devolve a ação', () => {
    const doBrakka = brakkaCom((dono) => reacaoQueDevolve('Troco Lento', dono, { tipo: 'nenhuma' }, { escolha: false, divide: 7, soma: '', porcento: 100, de: 'golpe', comReacao: true }))
    const mesa = batalha(doBrakka)
    const golpeId = bastiaoAtaca(mesa)
    const doBastiao = token(mesa.loja, 'Bastião')
    expect(mesa.loja.getState().reagir(CENA, MESTRE, { tipo: 'tecnica', golpeId, tokenId: token(mesa.loja, 'Brakka'), cartaoId: cartaoDe(mesa.mesa, 'Troco Lento'), saida: 'cheio', custo: null })).toBe(true)
    expect(hp(mesa.mesa, 'Brakka')).toBe(600 - GOLPE)
    expect(hp(mesa.mesa, 'Bastião')).toBe(700)
    const volta = (cena(mesa.loja).turnos.golpes ?? []).find((golpe) => golpe.contraDe === golpeId)
    expect(volta?.alvos.find((alvo) => alvo.tokenId === doBastiao)).toMatchObject({ dano: GOLPE, podeReagir: true })
    // O Bastião não reage (toma inteiro): perde os 40 agora.
    expect(mesa.loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: volta?.id ?? '', tokenId: doBastiao })).toBe(true)
    expect(hp(mesa.mesa, 'Bastião')).toBe(700 - GOLPE)
    // O Desfazer da linha do golpe que voltou: a vida do Bastião volta e a ação fica guardada com o Brakka.
    const linhaDaVolta = cena(mesa.loja).registro.find((linha) => linha.id === volta?.linhaId)
    expect(mesa.loja.getState().desfazer(CENA, linhaDaVolta?.id ?? '', MESTRE)).toBe(true)
    expect(hp(mesa.mesa, 'Bastião')).toBe(700)
    expect(cena(mesa.loja).turnos.contras?.map((contra) => contra.golpeId)).toEqual([golpeId])
  })

  it('(f) L5h ("Ficou da L5g" (d)): a carga do Concentrar de quem reage NÃO multiplica o golpe que volta, e não é gasta nele', () => {
    const doBrakka = brakkaCom((dono) => reacaoQueDevolve('Troco', dono, { tipo: 'nenhuma' }, { escolha: false, divide: 7, soma: '', porcento: 100, de: 'golpe' }))
    const mesa = batalha(doBrakka)
    expect(mesa.loja.getState().agir(CENA, MESTRE, naVezDe(mesa.loja, 'Brakka'), { tipo: 'concentrar' })).toBe(true)
    const doBrakkaId = cena(mesa.loja).turnos.cartas.find((carta) => carta.nome === 'Brakka')?.personagemId ?? ''
    const carga = cena(mesa.loja).turnos.combate?.[doBrakkaId]?.carga
    expect(carga).toBeGreaterThan(0)
    const golpeId = bastiaoAtaca(mesa)
    expect(mesa.loja.getState().reagir(CENA, MESTRE, { tipo: 'tecnica', golpeId, tokenId: token(mesa.loja, 'Brakka'), cartaoId: cartaoDe(mesa.mesa, 'Troco'), saida: 'cheio', custo: null })).toBe(true)
    // A volta é a parte do golpe de quem atacou (100% de 40), não um golpe do Brakka: a carga dele fica para o próximo golpe.
    expect(hp(mesa.mesa, 'Bastião')).toBe(700 - GOLPE)
    expect(textos(mesa.loja).some((texto) => texto.includes(`devolveu ${GOLPE} em Bastião`))).toBe(true)
    expect(cena(mesa.loja).turnos.combate?.[doBrakkaId]?.carga).toBe(carga)
  })

  it('(d) a peça de antes (duas saídas, ÷ 2) lê igual: "Devolver" toma o golpe inteiro e devolve a metade', () => {
    const doBrakka = brakkaCom((dono) => reacaoQueDevolve('Contra-golpe velho', dono, { tipo: 'fica', porcento: 10 }, { escolha: true, divide: 2, soma: '' }))
    const mesa = batalha(doBrakka)
    const golpeId = bastiaoAtaca(mesa)
    expect(mesa.loja.getState().reagir(CENA, MESTRE, { tipo: 'tecnica', golpeId, tokenId: token(mesa.loja, 'Brakka'), cartaoId: cartaoDe(mesa.mesa, 'Contra-golpe velho'), saida: 'contra', custo: null })).toBe(true)
    expect(hp(mesa.mesa, 'Brakka')).toBe(600 - GOLPE)
    expect(hp(mesa.mesa, 'Bastião')).toBe(700 - GOLPE / 2)
    expect(textos(mesa.loja).some((texto) => texto.includes(`devolveu ${GOLPE / 2} em Bastião (${GOLPE} ÷ 2)`))).toBe(true)
  })
})

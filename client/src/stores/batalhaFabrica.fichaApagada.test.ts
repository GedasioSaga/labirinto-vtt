/**
 * Ficha apagada sem querer no meio da luta: o Ctrl+Z a devolvia ao mapa, mas não à ordem, e o golpe que esperava a
 * reação dela e os selos sumiam. E o Desfazer de "saiu da luta" devolvia a carta sem as ações extras do mestre.
 */
import { describe, expect, it } from 'vitest'
import { cartaDaVez, combatentesIniciais, type AutorDaAcao, type CartaDaOrdem } from '../lib/batalha/turnos'
import { LIA, lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE, ze } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const EXTRAS = { simples: 1, bonus: 0, mov: 0, duracao: 'sempre' } as const

/** Lia (Agilidade 70, com a vez), Zé (40) e Marinheiro (30), nesta ordem. */
function batalha() {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: ze(60), lado: 'a' }, { ficha: LIA, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  const todos = new Set(tokens.map((token) => token.id))
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), todos), regras: null, desempate: 'd20' })
  const cena = (): BatalhaDaCena => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('a batalha não ligou')
    return atual
  }
  const cartaDe = (nome: string): CartaDaOrdem => {
    const carta = cena().turnos.cartas.find((candidata) => candidata.nome === nome)
    if (carta === undefined) throw new Error(`${nome} não está na ordem`)
    return carta
  }
  /** O que o mapa diz à batalha: as fichas que estão nele agora. */
  const mapaCom = (ids: ReadonlySet<string>): void => loja.getState().normalizarCena(CENA, ids)
  const sem = (tokenId: string): Set<string> => new Set([...todos].filter((id) => id !== tokenId))
  return { loja: loja.getState, cena, cartaDe, mapaCom, todos, sem }
}

describe('ficha que sai do mapa no meio da luta', () => {
  it('voltou ao mapa (Ctrl+Z): volta ao lugar na ordem, com o golpe que esperava, os selos e as ações extras', () => {
    const { loja, cena, cartaDe, mapaCom, todos, sem } = batalha()
    const lia = cartaDe('Lia')
    const alvo = cena().turnos.cartas[1]
    if (alvo === undefined) throw new Error('faltou o alvo')
    expect(cartaDaVez(cena().turnos)?.id).toBe(lia.id)
    expect(loja().agir(CENA, MESTRE, { cartaId: lia.id, rodada: 1 }, { tipo: 'atacar', armaId: null, alvos: [{ tokenId: alvo.tokenId, dano: 10 }], surpresa: false, perfurante: false })).toBe(true)
    loja().porSelo(CENA, alvo.tokenId, { nome: 'Sangrando', turnos: 3 })
    expect(loja().darAcoesExtras(CENA, alvo.id, EXTRAS)).toBe(true)
    const antes = cena().turnos
    expect(antes.golpes).toHaveLength(1)
    expect(antes.selos).toHaveLength(1)

    mapaCom(sem(alvo.tokenId))
    expect(cena().turnos.cartas.map((carta) => carta.id)).not.toContain(alvo.id)
    expect(cena().turnos.golpes ?? []).toHaveLength(0)
    mapaCom(todos)
    expect(cena().turnos).toMatchObject(antes)

    // Tarde demais para o golpe (a vez andou): a carta, os selos e as extras voltam; o ataque que passou, não.
    mapaCom(sem(alvo.tokenId))
    expect(loja().passarVez(CENA)).toBe(true)
    mapaCom(todos)
    expect(cena().turnos.cartas.map((carta) => carta.id)).toEqual(antes.cartas.map((carta) => carta.id))
    expect(cena().turnos.extras[alvo.id]).toMatchObject(EXTRAS)
    expect(cena().turnos.golpes ?? []).toHaveLength(0)
  })

  it('selo cuja linha foi desfeita enquanto a ficha estava fora não volta com ela', () => {
    const { loja, cena, mapaCom, todos, sem } = batalha()
    const alvo = cena().turnos.cartas[1]
    if (alvo === undefined) throw new Error('faltou o alvo')
    loja().porSelo(CENA, alvo.tokenId, { nome: 'Engano', turnos: 3 })
    const linha = cena().registro.at(-1)?.id ?? ''
    loja().porSelo(CENA, alvo.tokenId, { nome: 'Sangrando', turnos: 3 })
    mapaCom(sem(alvo.tokenId))
    expect(loja().desfazer(CENA, linha, MESTRE)).toBe(true)
    mapaCom(todos)
    expect((cena().turnos.selos ?? []).map((selo) => selo.nome)).toEqual(['Sangrando'])
  })

  it('nada do que uma linha desfeita com a ficha fora tinha dado volta com ela: golpe, ações extras, carta extra e a entrada na luta', () => {
    const { loja, cena, cartaDe, mapaCom, todos, sem } = batalha()
    const lia = cartaDe('Lia')
    const alvo = cena().turnos.cartas[1]
    if (alvo?.nome === undefined) throw new Error('faltou o alvo')
    const nomeDoAlvo = alvo.nome
    const ultimaLinha = (): string => cena().registro.at(-1)?.id ?? ''
    /** Faz `algo`, apaga a ficha do alvo, desfaz a linha de `algo` e devolve a ficha. */
    const desfazerComElaFora = (algo: () => unknown): void => {
      algo()
      const linha = ultimaLinha()
      mapaCom(sem(alvo.tokenId))
      expect(loja().desfazer(CENA, linha, MESTRE)).toBe(true)
      mapaCom(todos)
    }
    // Dada e desfeita ANTES de ela sair: a de agora é a segunda, e fica.
    loja().darAcoesExtras(CENA, alvo.id, { simples: 2, bonus: 0, mov: 0, duracao: 'sempre' })
    loja().desfazer(CENA, ultimaLinha(), MESTRE)
    loja().darAcoesExtras(CENA, alvo.id, EXTRAS)
    const antes = cena().turnos

    desfazerComElaFora(() => loja().agir(CENA, MESTRE, { cartaId: lia.id, rodada: 1 }, { tipo: 'atacar', armaId: null, alvos: [{ tokenId: alvo.tokenId, dano: 10 }], surpresa: false, perfurante: false }))
    expect(cena().turnos.golpes ?? [], 'o golpe desfeito').toHaveLength(0)
    desfazerComElaFora(() => loja().darAcoesExtras(CENA, alvo.id, { simples: 3, bonus: 0, mov: 0, duracao: 'sempre' }))
    expect(cena().turnos.extras[alvo.id], 'as extras de antes da linha desfeita').toMatchObject(EXTRAS)
    desfazerComElaFora(() => loja().adicionarCartaExtra(CENA, alvo.tokenId, 0, 'sempre'))
    expect(cena().turnos.cartas, 'a carta extra desfeita').toEqual(antes.cartas)

    // "Entrou na luta" desfeita com ela fora: volta ao mapa, e não à ordem.
    loja().tirarCombatente(CENA, alvo.tokenId)
    desfazerComElaFora(() => loja().incluirCombatente(CENA, { id: alvo.tokenId, characterId: alvo.personagemId, name: nomeDoAlvo }))
    expect(cena().turnos.cartas.map((carta) => carta.tokenId)).not.toContain(alvo.tokenId)
  })

  it('Desfazer "saiu da luta" devolve as ações extras com a carta', () => {
    const { loja, cena, cartaDe } = batalha()
    const lia = cartaDe('Lia')
    const chefe = cena().turnos.cartas[2]
    if (chefe === undefined) throw new Error('faltou o chefe')
    expect(chefe.id).not.toBe(lia.id)
    loja().darAcoesExtras(CENA, chefe.id, EXTRAS)
    const antes = cena().turnos
    for (const tirar of [() => loja().tirarCombatente(CENA, chefe.tokenId), () => loja().removerCarta(CENA, chefe.id)]) {
      expect(tirar()).toBe(true)
      expect(cena().turnos.extras[chefe.id]).toBeUndefined()
      expect(loja().desfazer(CENA, cena().registro.at(-1)?.id ?? '', MESTRE)).toBe(true)
      expect(cena().turnos).toEqual(antes)
    }
  })
})

// @vitest-environment node
/**
 * Bug do dono (30/11/2026, jogando o Abraço Armado do Juggernaut): a técnica MANTIDA não estava ligada à condição que
 * ela pôs. O alvo saía do Agarrado (pagando, no teste, pela mão do mestre) e o lembrete "a cada turno: 20 SP" seguia
 * aparecendo na vez do Juggernaut. Agora a mantida guarda as condições que pôs; quando todas saíram, ela para sozinha
 * no começo da vez do dono (sem cobrar, a recarga começa como no Parar), com a linha "Abraço Armado parou: Goblin
 * saiu do Agarrado". E o contrário: Parar, ou ficar sem SP para manter, tira do alvo o que ela pôs (com a linha).
 * O Desfazer volta os dois lados. É opção da técnica ("Para quando a condição sair do alvo"): desligada, segue igual
 * a hoje; a técnica gravada antes lê ligada quando a condição é "até tirarem".
 * Fichas e técnica inventadas, pelo Salvar do editor (`tecnica`); o d20 fixo.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { chaveDaSaida } from '../lib/batalha/condicoesNaVez'
import { chaveDoCustoDaForma } from '../lib/batalha/custoPorTurno'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { CAMPO_DO_TEMPO } from '../lib/batalha/leituraDaFicha'
import type { Custo, Efeito } from '../lib/batalha/mecanica/modelo'
import type { VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao, type CartaDaOrdem } from '../lib/batalha/turnos'
import { condicaoDaFabrica } from '../lib/condicoes/fabrica'
import type { CondicaoNaHabilidade, ModoDoPrazo } from '../lib/condicoes/modelo'
import { comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../lib/laboratorio/personas.testkit'
import { numeroDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_mantida_com_condicao'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const ABRACO = 'Abraço Armado'

const ENRAIZADO = condicaoDaFabrica('enraizado')
if (ENRAIZADO === null) throw new Error('sem o Enraizado de fábrica')

/** O Agarrado do cartão do dono: sai pagando 25 SP ou passando em Força CD 12, um alvo por vez. */
function agarrado(modo: ModoDoPrazo): CondicaoNaHabilidade {
  const prazo: CondicaoNaHabilidade['prazo'] = modo === 'turnos' ? { modo, n: 3, deNovo: 'renova', umAlvo: true } : { modo, deNovo: 'renova', umAlvo: true }
  return { nome: 'Agarrado', cor: ENRAIZADO?.cor ?? '#888888', simbolo: ENRAIZADO?.simbolo ?? 'x', tipo: 'negativa', pecas: ENRAIZADO?.pecas ?? [], prazo, saidas: [{ tipo: 'pagar', como: 'ou', paga: 'sp', v: 25, atr: 'forca', cd: 12 }] }
}

interface ComoMonta {
  /** A opção da técnica; ausente = a técnica gravada antes (sem a chave). */
  para?: boolean
  /** O prazo do Agarrado; o padrão é "até tirarem". */
  modo?: ModoDoPrazo
  /** O SP do Juggernaut. */
  sp?: number
}

function juggernaut(como: ComoMonta): Personagem {
  const base = ficha('Juggernaut', { forca: 40, agilidade: 60, resistencia: 40 }, { hp: 900, sp: como.sp ?? 200, escudo: 0 }, {})
  const porTurno: Custo = { recurso: 'sp', quanto: { fixo: 20 }, quando: 'porTurno', ...(como.para === undefined ? {} : { paraComACondicao: como.para }) }
  const modo = como.modo ?? 'ateTirar'
  const efeito: Efeito = { tipo: 'selo', nome: 'Agarrado', duracao: modo === 'turnos' ? 3 : 'ateTirar', propria: agarrado(modo) }
  const cartao = tecnica(ABRACO, base, (golpe) => ({ ...golpe, acao: 'completa', custos: [{ recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' }, porTurno], limite: { recarga: 3 }, teste: { tipo: 'naoErra' }, dano: comDano(golpe, 20), efeitos: [efeito] }))
  // O Salvar do editor escreve o Tempo ("Espera 3 rodadas"); o `tecnica` do laboratório só grava a mecânica.
  return comAs(base, [{ ...cartao, campos: { ...cartao.campos, [CAMPO_DO_TEMPO]: '3' } }])
}

const GOBLIN = ficha('Goblin', { forca: 10, agilidade: 10, resistencia: 10 }, { hp: 900, sp: 100, escudo: 0 }, {})

function batalha(como: ComoMonta = {}) {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: juggernaut(como), lado: 'a' }, { ficha: GOBLIN, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const pessoa = (nome: string): Personagem => {
    const achada = mesa.personagens().find((personagem) => personagem.nome === nome)
    if (achada === undefined) throw new Error(`sem ${nome} na mesa`)
    return achada
  }
  return { loja, pessoa }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function carta(loja: LojaDaBatalha, nome: string): CartaDaOrdem {
  const achada = cena(loja).turnos.cartas.find((candidata) => candidata.nome === nome && candidata.extra === undefined)
  if (achada === undefined || achada.personagemId === null) throw new Error(`sem a carta de ${nome}`)
  return achada
}

function vezDe(loja: LojaDaBatalha, nome: string): VezEsperada {
  for (let i = 0; i < 4; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (turnos.cartas.find((candidata) => candidata.id === turnos.vez)?.nome === nome) return vez
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

const idDoAbraco = (pessoa: (nome: string) => Personagem): string => {
  const cartao = (pessoa('Juggernaut').abas.habilidades ?? []).find((candidato) => candidato.nome === ABRACO)
  if (cartao === undefined) throw new Error('sem o Abraço Armado')
  return cartao.id
}

const combateDe = (loja: LojaDaBatalha, nome: string) => cena(loja).turnos.combate?.[carta(loja, nome).personagemId ?? ''] ?? null
const agarradoNoGoblin = (loja: LojaDaBatalha) => (cena(loja).turnos.selos ?? []).find((selo) => selo.tokenId === carta(loja, 'Goblin').tokenId && selo.nome === 'Agarrado')
const textos = (loja: LojaDaBatalha): string[] => cena(loja).registro.map((linha) => linha.texto)
const lembreteDoManter = (loja: LojaDaBatalha, cartaoId: string) => (combateDe(loja, 'Juggernaut')?.lembretes ?? []).some((lembrete) => lembrete.chave === chaveDoCustoDaForma(cartaoId))

/** O Juggernaut usa o Abraço no Goblin (pega: "não erra"). */
function abracar(loja: LojaDaBatalha, cartaoId: string): void {
  const vez = vezDe(loja, 'Juggernaut')
  const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: carta(loja, 'Goblin').tokenId, dano: null }], surpresa: false, perfurante: false, custo: null, acao: null }
  expect(loja.getState().motivoDoAgir(CENA, MESTRE, vez, pedido)).toBeNull()
  expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
  expect(agarradoNoGoblin(loja)).toBeDefined()
  expect(combateDe(loja, 'Juggernaut')?.mantidas).toContain(cartaoId)
}

/** Na vez do Goblin, ele paga 25 SP e sai do Agarrado. */
function goblinPagaESai(loja: LojaDaBatalha): void {
  vezDe(loja, 'Goblin')
  const selo = agarradoNoGoblin(loja)
  if (selo === undefined) throw new Error('o Goblin não está Agarrado')
  const lembrete = (combateDe(loja, 'Goblin')?.lembretes ?? []).find((candidato) => candidato.chave === chaveDaSaida(selo.id))
  if (lembrete === undefined) throw new Error('o Agarrado não pediu o Tentar sair')
  expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'lembrete', tokenId: carta(loja, 'Goblin').tokenId, cartaoId: lembrete.cartaoId, aplicar: true, sair: 'pagar' })).toBe(true)
  expect(agarradoNoGoblin(loja)).toBeUndefined()
}

describe('a técnica mantida ligada à condição que ela pôs (bug do Abraço Armado)', () => {
  it('o Goblin paga e sai: na vez do Juggernaut o "20 SP" não aparece, a técnica parou sozinha (recarga) e o registro diz', () => {
    const { loja, pessoa } = batalha()
    const abraco = idDoAbraco(pessoa)
    abracar(loja, abraco)
    goblinPagaESai(loja)
    const spAntes = numeroDaFicha(pessoa('Juggernaut').recursos, 'sp')
    vezDe(loja, 'Juggernaut')
    expect(lembreteDoManter(loja, abraco)).toBe(false)
    expect(combateDe(loja, 'Juggernaut')?.mantidas ?? []).not.toContain(abraco)
    expect(combateDe(loja, 'Juggernaut')?.recargas[abraco]).toBe(3)
    expect(numeroDaFicha(pessoa('Juggernaut').recursos, 'sp')).toBe(spAntes)
    expect(textos(loja)).toContain(`${ABRACO} parou: Goblin saiu do Agarrado`)
  })

  it('o Desfazer da linha "parou" volta a técnica mantida; o da saída volta o Agarrado', () => {
    const { loja, pessoa } = batalha()
    const abraco = idDoAbraco(pessoa)
    abracar(loja, abraco)
    goblinPagaESai(loja)
    vezDe(loja, 'Juggernaut')
    const parou = cena(loja).registro.find((linha) => linha.texto === `${ABRACO} parou: Goblin saiu do Agarrado`)
    if (parou === undefined) throw new Error('sem a linha "parou"')
    expect(loja.getState().desfazer(CENA, parou.id, MESTRE)).toBe(true)
    expect(combateDe(loja, 'Juggernaut')?.mantidas).toContain(abraco)
    const saiu = cena(loja).registro.find((linha) => linha.texto.includes('tenta sair de Agarrado'))
    if (saiu === undefined) throw new Error('sem a linha da saída')
    expect(loja.getState().desfazer(CENA, saiu.id, MESTRE)).toBe(true)
    expect(agarradoNoGoblin(loja)).toBeDefined()
  })

  it('o contrário: Parar tira o Agarrado do Goblin, e a linha diz', () => {
    const { loja, pessoa } = batalha()
    const abraco = idDoAbraco(pessoa)
    abracar(loja, abraco)
    vezDe(loja, 'Goblin')
    vezDe(loja, 'Juggernaut')
    expect(lembreteDoManter(loja, abraco)).toBe(true)
    expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'lembrete', tokenId: carta(loja, 'Juggernaut').tokenId, cartaoId: abraco, aplicar: false })).toBe(true)
    expect(agarradoNoGoblin(loja)).toBeUndefined()
    expect(textos(loja).at(-1)).toContain('Goblin saiu do Agarrado')
  })

  it('o contrário: sem SP para manter, o Agarrado sai do Goblin', () => {
    const { loja, pessoa } = batalha({ sp: 40 })
    const abraco = idDoAbraco(pessoa)
    abracar(loja, abraco)
    vezDe(loja, 'Goblin')
    vezDe(loja, 'Juggernaut')
    expect(numeroDaFicha(pessoa('Juggernaut').recursos, 'sp')).toBeLessThan(20)
    expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'lembrete', tokenId: carta(loja, 'Juggernaut').tokenId, cartaoId: abraco, aplicar: true })).toBe(true)
    expect(agarradoNoGoblin(loja)).toBeUndefined()
    expect(textos(loja).at(-1)).toContain('sem SP para manter')
    expect(textos(loja).at(-1)).toContain('Goblin saiu do Agarrado')
  })

  it('a opção desligada: segue igual a hoje (o lembrete aparece depois que o Goblin saiu)', () => {
    const { loja, pessoa } = batalha({ para: false })
    const abraco = idDoAbraco(pessoa)
    abracar(loja, abraco)
    goblinPagaESai(loja)
    vezDe(loja, 'Juggernaut')
    expect(lembreteDoManter(loja, abraco)).toBe(true)
    expect(combateDe(loja, 'Juggernaut')?.mantidas).toContain(abraco)
  })

  it('a técnica gravada antes: com a condição "até tirarem" lê ligada; com prazo em turnos, desligada', () => {
    const ateTirar = batalha({})
    abracar(ateTirar.loja, idDoAbraco(ateTirar.pessoa))
    goblinPagaESai(ateTirar.loja)
    vezDe(ateTirar.loja, 'Juggernaut')
    expect(lembreteDoManter(ateTirar.loja, idDoAbraco(ateTirar.pessoa))).toBe(false)

    const emTurnos = batalha({ modo: 'turnos' })
    abracar(emTurnos.loja, idDoAbraco(emTurnos.pessoa))
    goblinPagaESai(emTurnos.loja)
    vezDe(emTurnos.loja, 'Juggernaut')
    expect(lembreteDoManter(emTurnos.loja, idDoAbraco(emTurnos.pessoa))).toBe(true)
  })
})

// @vitest-environment node
/**
 * Transformações, rodada 2, Conserto 1 (docs/design/transformacoes/PLANO.md, "Rodada 2: bugs consertados"): a forma que
 * sai por outro caminho que não o Desfazer dela (ação livre) deixa para trás o que ela trouxe.
 * - motor-1: sem SP para pagar a vez, o "sai da forma" do lembrete não tirava as ações a mais, os Lobos "enquanto a forma",
 *   nem punha a Fadiga.
 * - motor-2: o Desfazer da forma tirava só os Lobos já no mapa; o "Colocar Lobo" pendente seguia e o Lobo entrava depois.
 * - motor-4: o Desfazer da LINHA que ligou a forma deixava no mapa os Lobos que vieram dos ataques seguintes.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../components/batalha/editor/gravarNoCartao'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { mecanicaDoModeloNovo } from '../lib/batalha/mecanica/modelos'
import { PECA_DE_PARTIDA, type PecaInvocacao, type PecaTransformacao } from '../lib/batalha/mecanica/pecas'
import type { VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { formaMontada, SISTEMA_DO_LABORATORIO } from '../lib/laboratorio/personas.testkit'
import { ABA_DAS_TRANSFORMACOES } from '../lib/livros/catalogo'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_cacada'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const ATRIBUTOS = { forca: 20, agilidade: 30, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }

/** A Caçada montada pelo editor: 20 SP por vez, +1 ação Simples, Fadiga de 50% e o Lobo "enquanto a forma", um por ataque. */
function cacada(dono: Personagem, custoPorVez: number, grupo?: string): CartaoDaFicha {
  const base = mecanicaDoModeloNovo('aCacadaComeca', SISTEMA_DO_LABORATORIO)
  const forma: PecaTransformacao = { ...PECA_DE_PARTIDA.transformacao, dura: 0, acoes: 1, mods: [], naoErra: false, fadiga: true, fadigaPorcento: 50, ...(grupo === undefined ? {} : { grupo }) }
  const lobo: PecaInvocacao = { ...PECA_DE_PARTIDA.invocacao, nome: 'Lobo', vida: 40, dano: 20, casas: 3, max: 3, dura: 'forma', porAtaque: true }
  const custos = custoPorVez === 0 ? [] : [{ recurso: 'sp' as const, quanto: { fixo: custoPorVez }, quando: 'porTurno' as const }]
  const montado = cartaoComAMecanica(novoCartao('A Caçada'), { ...base, uso: 'manter', acao: 'livre', custos, limite: {}, pecas: [forma, lobo] }, 'mestre', { personagem: dono, sistema: SISTEMA_DO_LABORATORIO })
  if (montado === null) throw new Error('o editor recusou A Caçada')
  return montado
}

/** `comOutra`: a Caçada no grupo Caça e a Pele de Ferro no grupo Pele (as duas ficam ligadas juntas). */
function batalha(custoPorVez: number, comOutra = false): { loja: LojaDaBatalha; mesa: MesaEmMemoria; forma: CartaoDaFicha; outra: CartaoDaFicha } {
  const base = ficha('Kael', ATRIBUTOS, { hp: 900, sp: 200, escudo: 0 }, {})
  const forma = cacada(base, custoPorVez, comOutra ? 'Caça' : undefined)
  const outra = formaMontada('Pele de Ferro', base, { grupo: 'Pele' })
  const kael = { ...base, abas: { ...base.abas, [ABA_DAS_TRANSFORMACOES]: comOutra ? [forma, outra] : [forma] } }
  const alvo = ficha('Alvo', { ...ATRIBUTOS, agilidade: 10 }, { hp: 3000, sp: 100, escudo: 0 }, {})
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: kael, lado: 'a' }, { ficha: alvo, lado: 'b' }]), undefined, true)
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  return { loja, mesa, forma, outra }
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

function carta(loja: LojaDaBatalha, nome: string): { id: string; tokenId: string; personagemId: string } {
  const achada = cena(loja).turnos.cartas.find((candidata) => candidata.nome === nome)
  if (achada === undefined || achada.personagemId === null) throw new Error(`sem a carta de ${nome}`)
  return { id: achada.id, tokenId: achada.tokenId, personagemId: achada.personagemId }
}

/** O Kael liga a Caçada (ação livre) e ataca o Alvo: nasce o "Colocar Lobo". */
function ligaEAtaca(loja: LojaDaBatalha, forma: CartaoDaFicha): void {
  const vez = naVezDe(loja, 'Kael')
  expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'transformar', cartaoId: forma.id, acao: 'livre', trocarImagem: false }), 'ligar').toBe(true)
  atacaOAlvo(loja, vez)
}

function atacaOAlvo(loja: LojaDaBatalha, vez: VezEsperada): void {
  const golpe: PedidoDeAcao = { tipo: 'atacar', armaId: null, alvos: [{ tokenId: carta(loja, 'Alvo').tokenId, dano: 10 }], surpresa: false, perfurante: false }
  expect(loja.getState().agir(CENA, MESTRE, vez, golpe), 'atacar').toBe(true)
  const esperando = cena(loja).turnos.golpes?.[0]
  if (esperando !== undefined) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: esperando.id, tokenId: carta(loja, 'Alvo').tokenId })).toBe(true)
}

function colocarOLobo(loja: LojaDaBatalha): void {
  const pendente = cena(loja).turnos.invocacoes?.[0]
  if (pendente === undefined) throw new Error('o ataque não chamou o Lobo')
  expect(loja.getState().colocarInvocado(CENA, pendente.id, { x: 25, y: 25 }), 'colocar').not.toBeNull()
}

/** O que a forma deixou: as ações a mais na carta, os Lobos no mapa e esperando, e os selos no dono. */
function sobras(loja: LojaDaBatalha): { extras: number; lobos: number; pendentes: number; selos: number } {
  const kael = carta(loja, 'Kael')
  const { turnos } = cena(loja)
  return {
    extras: turnos.extras[kael.id]?.simples ?? 0,
    lobos: (turnos.invocados ?? []).filter((invocado) => invocado.donoPersonagemId === kael.personagemId).length,
    pendentes: (turnos.invocacoes ?? []).length,
    selos: (turnos.selos ?? []).filter((selo) => selo.tokenId === kael.tokenId).length,
  }
}

describe('Rodada 2 (Conserto 1): o que a forma trouxe sai com ela', () => {
  it('motor-1: sem SP para a vez, "sai da forma" tira a ação a mais e o Lobo e põe a Fadiga (como o Desfazer)', () => {
    const { loja, mesa, forma } = batalha(20)
    ligaEAtaca(loja, forma)
    colocarOLobo(loja)
    const ligada = sobras(loja)
    const kael = carta(loja, 'Kael')
    expect(mesa.ajustarPersonagem(kael.personagemId, (atual) => ({ ...atual, recursos: { ...atual.recursos, sp: 5 } }))).toBe(true)
    naVezDe(loja, 'Alvo')
    naVezDe(loja, 'Kael')
    expect(loja.getState().passiva(CENA, MESTRE, { tipo: 'lembrete', tokenId: kael.tokenId, cartaoId: forma.id, aplicar: true }), 'aplicar sem SP').toBe(true)
    const saiu = cena(loja).registro.some((linha) => linha.texto.includes('sai da forma'))
    expect([ligada.extras, ligada.lobos, saiu, sobras(loja)]).toEqual([1, 1, true, { extras: 0, lobos: 0, pendentes: 0, selos: 2 }])
  })

  it('motor-2: o Desfazer da forma tira também o "Colocar Lobo" que esperava; o Desfazer da linha o devolve', () => {
    const { loja, forma } = batalha(0)
    ligaEAtaca(loja, forma)
    const vez = naVezDe(loja, 'Kael')
    expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'destransformar', cartaoId: forma.id }), 'desfazer a forma').toBe(true)
    const depois = sobras(loja).pendentes
    const linha = cena(loja).registro.find((candidata) => candidata.texto.includes('desfaz A Caçada'))
    expect(loja.getState().desfazer(CENA, linha?.id ?? '', MESTRE), 'desfazer a linha').toBe(true)
    expect([depois, sobras(loja).pendentes]).toEqual([0, 1])
  })

  it('motor-4: desfeita a linha que ligou a forma, o Lobo do ataque seguinte sai do mapa na mesma linha de Desfazer', () => {
    const { loja, forma } = batalha(0)
    ligaEAtaca(loja, forma)
    colocarOLobo(loja)
    const antes = sobras(loja).lobos
    const ligou = cena(loja).registro.find((candidata) => candidata.tipo === 'transformacao' && candidata.texto.includes('A Caçada'))
    expect(loja.getState().desfazer(CENA, ligou?.id ?? '', MESTRE), 'desfazer a linha que ligou').toBe(true)
    expect([antes, sobras(loja).lobos]).toEqual([1, 0])
  })

  it('motor-3: com a Caçada e a Pele de Ferro (outro grupo) ligadas, o ataque segue chamando o Lobo e a vez do Kael não o tira', () => {
    const { loja, mesa, forma, outra } = batalha(0, true)
    ligaEAtaca(loja, forma)
    colocarOLobo(loja)
    const vez = naVezDe(loja, 'Kael')
    expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'transformar', cartaoId: outra.id, acao: 'livre', trocarImagem: false }), 'ligar a Pele').toBe(true)
    atacaOAlvo(loja, vez)
    const depoisDoAtaque = sobras(loja)
    naVezDe(loja, 'Alvo')
    naVezDe(loja, 'Kael')
    const ligadas = mesa.personagens().find((personagem) => personagem.nome === 'Kael')?.cartoesAtivos
    expect([ligadas, depoisDoAtaque.pendentes, sobras(loja).lobos]).toEqual([[forma.id, outra.id], 1, 1])
  })
})

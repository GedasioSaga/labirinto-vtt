// @vitest-environment node
/**
 * B9 DO BALANCEADOR (docs/design/balanceador-completo/PLANO.md §6, B9): a Estratégia Esperta (`roboEsperto.ts`) contra a
 * Simples, nos 3 casos do plano: (1) dois inimigos, um a 1 golpe de cair: a Esperta o derruba, a Simples bate no mais
 * ferido em %; (2) o alvo que anula o tipo do golpe forte (Cortante; o Fogo, ver o caso): a Esperta usa o outro golpe;
 * (3) mesma semente + mesmas opções = mesmo resumo
 * (e a Esperta joga outra luta que a Simples). Sem mapa: os casos medem a escolha, não o andar.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { REGRA_DE_PARTIDA } from '../batalha/mecanica/modelo'
import type { SeloDaBatalha } from '../batalha/combate'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta, lutaAutomatica, type PedidoDeLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type EstrategiaDoRobo, type OpcoesDoRobo } from './opcoesDoRobo'
import { golpesDoRobo } from './robo'

const SEMENTE = 9
const opcoesCom = (estrategia: EstrategiaDoRobo): OpcoesDoRobo => ({ ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia })

/** A ficha com a vida de agora abaixo do máximo. */
function ferida(nome: string, hp: number, maximo: number): Personagem {
  const inteira = ficha(nome, { forca: 10, agilidade: 5 }, { hp: maximo, sp: 0, escudo: 0 }, {})
  return { ...inteira, recursos: { ...inteira.recursos, hp } }
}

/** Quem bate primeiro (Agilidade alta) com as técnicas dadas. */
function atacante(tecnicas: (dono: Personagem) => CartaoDaFicha[]): Personagem {
  const base = ficha('Atacante', { forca: 10, agilidade: 90 }, { hp: 500, sp: 100, escudo: 0 }, {})
  return { ...base, abas: { ...base.abas, habilidades: tecnicas(base) } }
}

const golpeDe = (nome: string, dano: number, mudar: (golpe: MecanicaV1) => MecanicaV1 = (golpe) => golpe) => (dono: Personagem): CartaoDaFicha =>
  tecnica(nome, dono, (golpe) => mudar({ ...golpe, custos: [], dano: comDano(golpe, dano) }))

/** O 1º golpe que o robô tenta na 1ª vez do Atacante: o nome do alvo e o cartão. */
function primeiroGolpe(pedido: PedidoDeLuta, selos: (tokenDe: (nome: string) => string) => SeloDaBatalha[] = () => []): { alvo: string; cartaoId: string | null } {
  const luta = comecarLuta(pedido)
  const mesa = luta.mesa()
  const personagens = mesa.personagens()
  const vagas = mesa.vagas()
  const tokenDe = (nome: string): string => {
    const copia = personagens.find((personagem) => personagem.nome === nome)
    const vaga = vagas.find((uma) => uma.personagemId === copia?.id)
    if (vaga === undefined) throw new Error(`sem vaga para ${nome}`)
    return vaga.tokenId
  }
  const cena = luta.cena()
  const turnos = { ...cena.turnos, selos: [...(cena.turnos.selos ?? []), ...selos(tokenDe)] }
  const carta = turnos.cartas.find((uma) => uma.tokenId === tokenDe('Atacante'))
  if (carta === undefined) throw new Error('o Atacante não tem carta')
  const golpe = golpesDoRobo({ turnos, regras: cena.regras ?? null, vagas, personagens, sistema: SISTEMA_DO_TESTE, golpesNaVez: 0 }, carta, pedido.opcoes).find((um) => um.tipo === 'habilidade' || um.tipo === 'atacar')
  if (golpe === undefined || (golpe.tipo !== 'habilidade' && golpe.tipo !== 'atacar')) throw new Error('o robô não bateu')
  const alvo = vagas.find((vaga) => vaga.tokenId === golpe.alvos[0]?.tokenId)
  return { alvo: personagens.find((personagem) => personagem.id === alvo?.personagemId)?.nome ?? '?', cartaoId: golpe.tipo === 'habilidade' ? golpe.cartaoId : null }
}

describe('B9: a Estratégia Esperta', () => {
  it('(1) abate: com o Tanque a 20% e a Frágil a 1 golpe de cair, a Esperta derruba a Frágil e a Simples bate no Tanque', () => {
    const lutadores = lutadoresDe([
      { ficha: atacante((dono) => [golpeDe('Estocada', 80)(dono)]), lado: 'a' },
      { ficha: ferida('Tanque', 1000, 5000), lado: 'b' },
      { ficha: ferida('Frágil', 60, 100), lado: 'b' },
    ])
    const pedido = (estrategia: EstrategiaDoRobo): PedidoDeLuta => ({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: opcoesCom(estrategia) })
    expect(primeiroGolpe(pedido('esperta')).alvo).toBe('Frágil')
    expect(primeiroGolpe(pedido('simples')).alvo).toBe('Tanque')
  })

  // O plano dizia "anula fogo"; o motor de antes não dava o tipo Fogo ao golpe pela Queimadura que ele causa, então o caso
  // usa o tipo de como o golpe bate. Desde a L8f do laboratório (B9b (h)) o Fogo pela Queimadura vale: é o caso (2b).
  it('(2) o alvo que anula Cortante: a Esperta troca a Lâmina (150, Cortante) pelo Soco (60, Impacto); a Simples manda a Lâmina', () => {
    const lamina = golpeDe('Lâmina', 150, (golpe) => ({ ...golpe, golpe: { bate: { tipo: 'cortante', regra: REGRA_DE_PARTIDA.cortante } } }))
    const soco = golpeDe('Soco', 60, (golpe) => ({ ...golpe, golpe: { bate: { tipo: 'impacto', regra: REGRA_DE_PARTIDA.impacto } } }))
    const quem = atacante((dono) => [lamina(dono), soco(dono)])
    const lutadores = lutadoresDe([
      { ficha: quem, lado: 'a' },
      { ficha: ferida('Golem', 500, 500), lado: 'b' },
    ])
    const pedra = (tokenDe: (nome: string) => string): SeloDaBatalha[] => [{ id: 'selo_pedra', tokenId: tokenDe('Golem'), nome: 'Pele de Pedra', turnos: null, total: null, regras: { condId: 'cond_pele_de_pedra', tipo: 'positiva', deNovo: 'renova', danoPorTipo: [{ tipo: 'cortante', porcento: -100 }] } }]
    const pedido = (estrategia: EstrategiaDoRobo): PedidoDeLuta => ({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: opcoesCom(estrategia) })
    const nomeDo = (cartaoId: string | null): string | undefined => quem.abas.habilidades?.find((cartao) => cartao.id === cartaoId)?.nome
    expect(nomeDo(primeiroGolpe(pedido('esperta'), pedra).cartaoId)).toBe('Soco')
    expect(nomeDo(primeiroGolpe(pedido('simples'), pedra).cartaoId)).toBe('Lâmina')
  })

  it('(2b) L8f (B9b (h)): o alvo que anula Fogo: a Lâmina que causa Queimadura (150) bate Fogo, e a Esperta troca pelo Soco (60); a Simples manda a Lâmina', () => {
    const lamina = golpeDe('Lâmina', 150, (golpe) => ({ ...golpe, golpe: { causa: [{ tipo: 'queimadura', regra: { ...REGRA_DE_PARTIDA.queimadura, quando: 'sempre' } }] } }))
    const soco = golpeDe('Soco', 60, (golpe) => ({ ...golpe, golpe: { bate: { tipo: 'impacto', regra: REGRA_DE_PARTIDA.impacto } } }))
    const quem = atacante((dono) => [lamina(dono), soco(dono)])
    const lutadores = lutadoresDe([
      { ficha: quem, lado: 'a' },
      { ficha: ferida('Golem', 500, 500), lado: 'b' },
    ])
    const igneo = (tokenDe: (nome: string) => string): SeloDaBatalha[] => [{ id: 'selo_igneo', tokenId: tokenDe('Golem'), nome: 'Pele Ígnea', turnos: null, total: null, regras: { condId: 'cond_pele_ignea', tipo: 'positiva', deNovo: 'renova', danoPorTipo: [{ tipo: 'fogo', porcento: -100 }] } }]
    const pedido = (estrategia: EstrategiaDoRobo): PedidoDeLuta => ({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: opcoesCom(estrategia) })
    const nomeDo = (cartaoId: string | null): string | undefined => quem.abas.habilidades?.find((cartao) => cartao.id === cartaoId)?.nome
    expect([nomeDo(primeiroGolpe(pedido('esperta'), igneo).cartaoId), nomeDo(primeiroGolpe(pedido('simples'), igneo).cartaoId)]).toEqual(['Soco', 'Lâmina'])
  })

  it('(3) mesma semente e mesmas opções = mesmo resumo, e a Esperta joga outra luta que a Simples', () => {
    const lutadores = lutadoresDe([
      { ficha: atacante((dono) => [golpeDe('Estocada', 80)(dono)]), lado: 'a' },
      { ficha: ferida('Tanque', 1000, 5000), lado: 'b' },
      { ficha: ferida('Frágil', 60, 100), lado: 'b' },
    ])
    const luta = (estrategia: EstrategiaDoRobo) => lutaAutomatica({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: opcoesCom(estrategia) })
    const esperta = luta('esperta')
    expect(luta('esperta')).toEqual(esperta)
    expect(esperta.registro).not.toEqual(luta('simples').registro)
  })
})

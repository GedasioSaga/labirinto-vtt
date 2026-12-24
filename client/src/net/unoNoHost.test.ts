/**
 * O UNO NO HOST (24/12/2026): o embaralhar que ninguém refaz pelo que viaja, o lance que sai junto com o de outro,
 * a partida que segue sem quem saiu e a oferta que a página antiga ainda lê.
 */
import { describe, expect, it } from 'vitest'
import type { LanceUno, VisaoUno } from '../lib/jogosDeMesa/uno'
import { uno } from '../lib/jogosDeMesa/uno'
import type { JogoDeMesa } from '../lib/jogosDeMesa/contrato'
import { criarJogoDeMesaNoHost, type PessoaNaMesa, type SaidaDoJogoDeMesa } from './jogoDeMesaNoHost'
import { jogosDaOferta, parseJogoDeMesaHostMessage } from './protocoloDoJogoDeMesa'

const NOMES = ['bia', 'caio', 'davi'] as const
const pessoa = (nome: string): PessoaNaMesa => ({ tipo: 'jogador', playerId: nome, nome })
const motor: JogoDeMesa<unknown, unknown, unknown> = uno

function mesa(randomId: () => string = () => crypto.randomUUID()) {
  const conexoes = new Map<string, string>(NOMES.map((n) => [n, `c-${n}`]))
  const host = criarJogoDeMesaNoHost({ conexaoDe: (id) => conexoes.get(id) ?? null, randomId, catalogo: { uno: motor } })
  const { resultado } = host.desafiar({ propId: 'm', jogo: 'uno', quem: pessoa('bia'), convidados: [pessoa('caio'), pessoa('davi')] })
  if (!resultado.ok) throw new Error(resultado.motivo)
  host.responder(pessoa('caio'), resultado.convite, true)
  let saidas = host.responder(pessoa('davi'), resultado.convite, true)
  const vista = (nome: string, de: readonly SaidaDoJogoDeMesa[] = saidas) => {
    const msg = de.find((s) => s.clientId === `c-${nome}`)?.msg
    if (msg?.type !== 'jogoDeMesa.estado') throw new Error(`${nome} devia receber o estado`)
    // A visão e os lances são os do motor de Uno: o host só repassa.
    return { ...msg, visao: msg.visao as VisaoUno, lances: (msg.lances ?? []) as LanceUno[] }
  }
  const lance = (nome: string, versao: number, indice: number) => {
    const r = host.lance(pessoa(nome), resultado.convite, versao, indice)
    if (r.length > 0) saidas = r
    return r
  }
  return { host, conexoes, partida: resultado.convite, vista, lance }
}

/** Joga pela mesa, sem ninguém gritar, até `achou` devolver algo. */
function jogarAte<T>(m: ReturnType<typeof mesa>, achou: () => T | undefined): T {
  for (let i = 0; i < 4000; i += 1) {
    const achado = achou()
    if (achado !== undefined) return achado
    const { vez } = m.vista('bia')
    const nome = NOMES[vez ?? 0] ?? 'bia'
    const v = m.vista(nome)
    m.lance(nome, v.versao, v.lances.findIndex((l) => l.tipo !== 'gritar' && l.tipo !== 'acusar'))
  }
  throw new Error('a situação não apareceu em 4000 lances')
}

describe('uno no host', () => {
  it('o id que viaja não refaz o embaralhar: a mesma partida, com outro sorteio guardado no mestre, dá outras mãos', () => {
    const maoCom = (segredo: string) => {
      const ids = ['partida-1', segredo]
      const m = mesa(() => ids.shift() ?? 'sobra')
      expect(m.partida).toBe('partida-1')
      return m.vista('bia').visao.minhaMao
    }
    expect(maoCom('a')).not.toEqual(maoCom('b'))
    expect(maoCom('a')).toEqual(maoCom('a'))
  })

  it('a acusação e a jogada que saem no mesmo instante valem as duas; o clique duplo e a versão que passou da própria jogada morrem', () => {
    const m = mesa()
    // Alguém ficou devendo o grito, e a vez é de outro que tem uma carta para jogar.
    const { daVez, acusador } = jogarAte(m, () => {
      const { visao, vez } = m.vista('bia')
      const [devedor] = visao.devendo
      if (devedor === undefined || vez === null || visao.devendo.includes(vez)) return undefined
      const daVez = NOMES[vez] ?? 'bia'
      const acusador = NOMES.find((_, l) => l !== vez && l !== devedor) ?? 'bia'
      return m.vista(daVez).lances.some((l) => l.tipo === 'jogar') ? { daVez, acusador } : undefined
    })
    const [dela, dele] = [m.vista(daVez), m.vista(acusador)]
    const jogada = dela.lances.findIndex((l) => l.tipo === 'jogar')
    expect(m.lance(acusador, dele.versao, dele.lances.findIndex((l) => l.tipo === 'acusar'))).not.toEqual([])
    // A versão da jogada é a de antes da acusação, e a carta é a mesma que ela via.
    expect(m.lance(daVez, dela.versao, jogada)).not.toEqual([])
    expect(m.vista(daVez).visao.minhaMao).toHaveLength((dela.visao.minhaMao?.length ?? 0) - 1)
    expect(m.lance(daVez, dela.versao, jogada)).toEqual([])
    expect(m.lance(acusador, dele.versao, dele.lances.findIndex((l) => l.tipo === 'acusar'))).toEqual([])
  })

  it('quem sai deixa a partida seguir; o mestre só tira quem caiu; com um só na mesa ela acaba', () => {
    const m = mesa()
    expect(m.host.tirarDaPartida(m.partida, 2)).toEqual([])
    m.conexoes.delete('davi')
    const semDavi = m.host.tirarDaPartida(m.partida, 2)
    expect(m.vista('bia', semDavi).visao.sairam).toEqual([false, false, true])
    // Ele volta depois: não tem mais lugar, só o recado de que saiu.
    m.conexoes.set('davi', 'c-davi')
    expect(m.host.entrou('davi').map((s) => s.msg.type)).toEqual(['jogoDeMesa.fim'])
    const fim = m.host.desistir(pessoa('caio'), m.partida).map((s) => s.msg)
    expect(fim).toContainEqual(expect.objectContaining({ type: 'jogoDeMesa.fim', resultado: expect.objectContaining({ vencedores: [0] }) }))
  })

  it('a oferta deixa o Uno fora da lista que a página antiga lê, e a nova soma as duas, sem cair por um jogo que não conhece', () => {
    const oferta = mesa().host.mesa('outra', pessoa('bia'), [], true)
    expect(oferta.jogos).toEqual([])
    const lida = parseJogoDeMesaHostMessage({ ...oferta, novos: [...(oferta.novos ?? []), { id: 'jogo-do-futuro', nome: 'X', min: 2, max: 2 }] })
    if (lida?.type !== 'jogoDeMesa.mesa') throw new Error('a oferta devia passar')
    expect(jogosDaOferta(lida).map((j) => j.id)).toEqual(['uno'])
  })
})

// @vitest-environment node
/**
 * B34 (28/12/2026): "Usar mesmo assim" num golpe de ÁREA. A tela avisava "fora da explosão", a pergunta citava só um dos dois
 * de fora, e o golpe tirava 30 deles. Agora a pergunta cita todos, e quem está fora não perde vida nem ganha a condição: a
 * confirmação serve para gastar o golpe. No golpe de ALVO ESCOLHIDO, confirmar o alvo longe continua valendo nele (22/11/2026).
 */
import { describe, expect, it } from 'vitest'
import { golpesDeHabilidade, type AlvoNaMira, type GolpeNaTela } from '../../components/batalha/dadosDoMenu'
import { foraDaMira, textoDoForaDoAlcance, todosQueSaemAoMandar } from '../../components/batalha/regraDaMira'
import type { Casa } from '../../lib/batalha/area'
import type { PedidoDeAcao } from '../../lib/batalha/combate'
import type { MesaDaBatalha } from '../../lib/batalha/mesa'
import { combatentesIniciais, type AutorDaAcao } from '../../lib/batalha/turnos'
import { brakka, comAs, comDano, rosa, SISTEMA_DO_LABORATORIO, tecnica } from '../../lib/laboratorio/personas.testkit'
import { novoCartao, numeroDaFicha, type Personagem } from '../../lib/personagem'
import { lutadoresDe } from '../../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../../lib/treino/mesaEmMemoria'
import { criarBatalhaStore } from '../batalhaFabrica'

const CENA = 'cena_da_area'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const GRANADA = 'Granada de Teste'
const TIRO = 'Tiro Curto'
const LINHA = 'Corte em Linha'
const DANO = 30
const LUGARES: Readonly<Record<string, Casa>> = { Rosa: { col: 2, row: 5 }, Cabo: { col: 6, row: 5 }, Espectro: { col: 10, row: 5 }, 'Capanga A': { col: 12, row: 5 } }
const NO_CABO = { col: 6, row: 5 }
const NO_VAZIO = { col: 6, row: 1 }

const fichaDaRosa: Personagem = comAs({ ...rosa.ficha, tipo: 'jogador' }, [
  tecnica(GRANADA, rosa.ficha, (golpe) => ({ ...golpe, alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 1, centro: 'ponto' }, alcance: 6 }, dano: comDano(golpe, DANO), efeitos: [{ tipo: 'selo', nome: 'Atordoado', duracao: 2 }] })),
  tecnica(TIRO, rosa.ficha, (golpe) => ({ ...golpe, alvo: { ...golpe.alvo, alcance: 3 }, dano: comDano(golpe, DANO) })),
  // Só com o alcance em linha, sem as peças: o golpe não tem área, e vale em quem foi escolhido.
  { ...novoCartao(LINHA), campos: { acao: 'Ação Simples', custo: '-', dano: String(DANO) }, alcance: { tipo: 'linha', ate: 4 } },
])
const capanga = (nome: string): Personagem => ({ ...brakka.ficha, id: `ficha_${nome}`, nome, tipo: 'npc' })

function luta() {
  const base = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: fichaDaRosa, lado: 'a' }, ...['Cabo', 'Espectro', 'Capanga A'].map((nome) => ({ ficha: capanga(nome), lado: 'b' as const }))])) // as const: o literal do lado, não conversão
  const tokens = base.tokens()
  const nomePorToken = new Map(tokens.map((token) => [token.id, token.name]))
  const mesa: MesaDaBatalha = {
    ...base,
    posicaoDoToken: (_cena, tokenId) => {
      const casa = LUGARES[nomePorToken.get(tokenId) ?? '']
      return casa === undefined ? null : { casa, direcao: null }
    },
  }
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const cena = () => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('a batalha não ligou')
    return atual
  }
  const tokenDe = (nome: string): string => tokens.find((token) => token.name === nome)?.id ?? ''
  const recurso = (nome: string, chave: string): number => numeroDaFicha(mesa.personagens().find((personagem) => personagem.nome === nome)?.recursos ?? {}, chave)
  /** `true` = saiu; senão, o motivo do host. */
  const golpear = (tecnicaPedida: string, alvos: readonly string[], ponto: Casa | null): true | string => {
    const { turnos } = cena()
    const daRosa = turnos.cartas.find((carta) => carta.nome === 'Rosa')
    if (daRosa === undefined || turnos.vez !== daRosa.id) throw new Error('a vez não é da Rosa')
    const cartao = Object.values(fichaDaRosa.abas).flat().find((candidato) => candidato.nome === tecnicaPedida)
    if (cartao === undefined) throw new Error(`a Rosa não tem ${tecnicaPedida}`)
    // Com Surpresa ninguém reage: o dano cai na hora.
    const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: cartao.id, armaId: null, alvos: alvos.map((nome) => ({ tokenId: tokenDe(nome), dano: DANO })), surpresa: true, perfurante: false, custo: null, acao: null, foraDoAlcance: true, ...(ponto === null ? {} : { ponto }) }
    const vez = { cartaId: daRosa.id, rodada: turnos.rodada }
    return loja.getState().agir(CENA, MESTRE, vez, pedido) || (loja.getState().motivoDoAgir(CENA, MESTRE, vez, pedido) ?? 'recusado')
  }
  const perderam = (antes: Readonly<Record<string, number>>): string[] => Object.keys(antes).filter((nome) => recurso(nome, 'hp') < (antes[nome] ?? 0))
  const vidas = (): Record<string, number> => Object.fromEntries(['Cabo', 'Espectro', 'Capanga A'].map((nome) => [nome, recurso(nome, 'hp')]))
  const comSelo = (): string[] => [...new Set((cena().turnos.selos ?? []).map((selo) => nomePorToken.get(selo.tokenId) ?? ''))]
  return { cena, tokenDe, recurso, golpear, perderam, vidas, comSelo }
}

/** O golpe da Rosa e as fichas do mapa, como a mira os lê. */
function naMira(tecnicaPedida: string): { golpe: GolpeNaTela; alvos: AlvoNaMira[] } {
  const golpe = golpesDeHabilidade(fichaDaRosa, SISTEMA_DO_LABORATORIO, undefined, null, null).find((candidato) => candidato.nome === tecnicaPedida)
  if (golpe === undefined) throw new Error(`o menu não trouxe ${tecnicaPedida}`)
  const naGrade = (nome: string) => ({ ficha: { ...(LUGARES[nome] ?? NO_VAZIO), tamanho: 1 }, deQuemAge: { ...(LUGARES.Rosa ?? NO_VAZIO), tamanho: 1 }, frente: null })
  const alvos = Object.keys(LUGARES).map((nome): AlvoNaMira => ({ tokenId: nome, nome, lado: nome === 'Rosa' ? 'eu' : 'outro', caiu: false, naGrade: naGrade(nome) }))
  return { golpe, alvos }
}

/** A pergunta "usar mesmo assim?" como a mira da Rosa a escreve. */
function pergunta(tecnicaPedida: string, marcados: readonly string[], ponto: Casa | null): string {
  const { golpe, alvos } = naMira(tecnicaPedida)
  const fora = todosQueSaemAoMandar(golpe, alvos, { marcados, direcao: null, ponto, centroId: null })
  return textoDoForaDoAlcance(fora, alvos, golpe, marcados)
}

/** O que a linha do alvo diz na mira, no lugar do "chega N". */
function naLinhaDoAlvo(tecnicaPedida: string, nome: string, ponto: Casa | null): string | undefined {
  const { golpe, alvos } = naMira(tecnicaPedida)
  return foraDaMira(golpe, alvos, { marcados: [nome], direcao: 'leste', ponto, centroId: null }).get(nome)
}

describe('B34: "usar mesmo assim" num golpe de área', () => {
  it('um dentro e dois fora: só o de dentro perde vida e ganha a condição, e a pergunta cita os dois de fora', () => {
    const { cena, tokenDe, golpear, perderam, vidas, comSelo } = luta()
    const antes = vidas()
    expect(golpear(GRANADA, ['Cabo', 'Espectro', 'Capanga A'], NO_CABO)).toBe(true)
    expect(perderam(antes)).toEqual(['Cabo'])
    expect(comSelo()).toEqual(['Cabo'])

    const linha = cena().registro.find((candidata) => candidata.tipo === 'habilidade')
    expect(linha?.texto).toContain('(Surpresa, fora da área: Espectro e Capanga A)')
    // Quem não vê uma das fichas de fora não recebe a linha com o nome dela.
    expect(linha?.envolve.tokenIds).toEqual(['Rosa', 'Cabo', 'Espectro', 'Capanga A'].map(tokenDe))
    expect(pergunta(GRANADA, ['Cabo', 'Espectro', 'Capanga A'], NO_CABO)).toBe('Espectro e Capanga A estão fora da explosão: o golpe não chega lá. Ele sai só para quem está dentro.')
  })

  it('todos fora: o golpe gasta a ação e o custo e não pega ninguém, e a pergunta diz isso', () => {
    const { cena, recurso, golpear, perderam, vidas, comSelo } = luta()
    const antes = vidas()
    const spAntes = recurso('Rosa', 'sp')
    expect(golpear(GRANADA, ['Espectro', 'Capanga A'], NO_VAZIO)).toBe(true)
    expect(perderam(antes)).toEqual([])
    expect(comSelo()).toEqual([])
    expect(recurso('Rosa', 'sp')).toBeLessThan(spAntes)
    expect(Object.values(cena().turnos.gastos).map((gasto) => gasto.simples)).toEqual([1])
    expect(pergunta(GRANADA, ['Espectro', 'Capanga A'], NO_VAZIO)).toBe('Espectro e Capanga A estão fora da explosão: o golpe não chega lá. O golpe sai, gasta a ação e não pega ninguém.')
  })

  it('no golpe de alvo escolhido, confirmar o alvo longe continua valendo nele, e a pergunta diz que vale', () => {
    const { cena, golpear, perderam, vidas } = luta()
    const antes = vidas()
    expect(golpear(TIRO, ['Espectro'], null)).toBe(true)
    expect(perderam(antes)).toEqual(['Espectro'])
    expect(cena().registro.find((candidata) => candidata.tipo === 'habilidade')?.texto).toContain('fora do alcance')
    expect(pergunta(TIRO, ['Espectro'], null)).toBe('Espectro está fora das casas acesas. O golpe sai e vale mesmo assim; o registro anota "(fora do alcance)".')
  })

  it('a linha do alvo diz o mesmo que o golpe: "fora da explosão" onde ele não pega, "fora do alcance" onde ele vale mesmo assim', () => {
    const { golpear, perderam, vidas } = luta()
    const antes = vidas()
    expect(golpear(LINHA, ['Espectro'], null)).toBe(true)
    expect(perderam(antes)).toEqual(['Espectro'])
    expect([naLinhaDoAlvo(LINHA, 'Espectro', null), naLinhaDoAlvo(LINHA, 'Cabo', null)]).toEqual(['fora do alcance', undefined])
    expect(naLinhaDoAlvo(GRANADA, 'Espectro', NO_CABO)).toBe('fora da explosão')
  })
})

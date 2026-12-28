// @vitest-environment node
/**
 * B34 (28/12/2026): a linha do golpe pode ter dois textos: o inteiro, de quem tem a ficha do alvo (o mestre, a Arena), e o de
 * quem não a tem, com o que aconteceu ("tomou 0 de dano").
 */
import { describe, expect, it } from 'vitest'
import { ANULA_DE_PARTIDA } from '../../lib/batalha/anulaODano'
import { REGISTRO_TEXTO_MAX, registroParaJogador } from '../../lib/batalha/registro'
import { combatentesIniciais, type AutorDaAcao } from '../../lib/batalha/turnos'
import { brakka, comAPeleDePedra, comAs, passivaComGatilho, rosa, SISTEMA_DO_LABORATORIO } from '../../lib/laboratorio/personas.testkit'
import type { Personagem } from '../../lib/personagem'
import { lutadoresDe } from '../../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../../lib/treino/mesaEmMemoria'
import { criarBatalhaStore } from '../batalhaFabrica'

const CENA = 'cena_do_registro'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const DANO = 40
const CORPO = 'Corpo de Neblina'
const npc = (nome: string): Personagem => ({ ...brakka.ficha, id: `ficha_${nome}`, nome, tipo: 'npc' })
const queAnula = (dono: Personagem): Personagem => comAs(dono, [passivaComGatilho(CORPO, dono, { quando: 'aoSerAtingido', efeitos: [{ tipo: 'anula', ...ANULA_DE_PARTIDA }] })])
const quePergunta = (dono: Personagem): Personagem => comAs(dono, [passivaComGatilho('Alerta do Vulto', dono, { quando: 'aoReceber', pergunta: true, efeitos: [{ tipo: 'recuperar', recurso: 'hp', valor: 10, turnos: 1 }] })])

/** A Rosa bate nos `alvos` (com Surpresa: o dano cai na hora); a linha do golpe do mestre e a mesma linha como a jogadora a lê. */
function linhas(alvos: readonly Personagem[], fichasAVista: 'soAsDela' | 'todas' = 'soAsDela'): { doMestre: string; dela: string } {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: { ...rosa.ficha, tipo: 'jogador' }, lado: 'a' }, ...alvos.map((ficha) => ({ ficha, lado: 'b' as const }))])) // as const: o literal do lado, não conversão
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const cena = () => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('a batalha não ligou')
    return atual
  }
  const { turnos } = cena()
  const daRosa = turnos.cartas.find((carta) => carta.nome === 'Rosa')
  if (daRosa === undefined || turnos.vez !== daRosa.id) throw new Error('a vez não é da Rosa')
  const noAlvo = turnos.cartas.filter((carta) => carta.id !== daRosa.id).map((carta) => ({ tokenId: carta.tokenId, dano: DANO }))
  expect(loja.getState().agir(CENA, MESTRE, { cartaId: daRosa.id, rodada: turnos.rodada }, { tipo: 'atacar', armaId: null, alvos: noAlvo, surpresa: true, perfurante: false })).toBe(true)

  const { registro } = cena()
  const doGolpe = registro.find((linha) => linha.tipo === 'golpe')
  const fichas = mesa.personagens()
  const visiveis = fichas.filter((ficha) => fichasAVista === 'todas' || ficha.tipo === 'jogador').map((ficha) => ficha.id)
  const recorte = registroParaJogador(registro, { playerId: 'jog_bia', minhaVez: true, tokensNoRecorte: new Set(tokens.map((token) => token.id)), personagensVisiveis: new Set(visiveis), npcs: new Set(fichas.filter((ficha) => ficha.tipo === 'npc').map((ficha) => ficha.id)) })
  return { doMestre: doGolpe?.texto ?? '', dela: recorte.find((linha) => linha.id === doGolpe?.id)?.texto ?? '' }
}

describe('B34: o registro diz o que aconteceu, e cada um lê os nomes das fichas que são dele', () => {
  it('a passiva que anula: "tomou 0 de dano" para ela, com o nome só para o mestre (e para quem vê a ficha toda, na Arena)', () => {
    const { doMestre, dela } = linhas([queAnula(npc('Vulto'))])
    expect(doMestre).toContain(`Intangível: Vulto tomou 0 de dano (${CORPO})`)
    expect(dela).toContain('Intangível: Vulto tomou 0 de dano')
    expect(dela).not.toContain(CORPO)
    // Na Arena todas as fichas são de quem olha: a linha sai inteira.
    expect(linhas([queAnula(npc('Vulto'))], 'todas').dela).toContain(CORPO)
    // A passiva da ficha de JOGADOR continua com o nome.
    expect(linhas([queAnula({ ...npc('Lia'), tipo: 'jogador' })]).dela).toContain(CORPO)
  })

  it('a forma que o golpe liga e a passiva que pergunta: a forma aparece, a passiva não', () => {
    const daPele = linhas([comAPeleDePedra(npc('Vulto'))])
    expect(daPele.doMestre).toContain('Pele de Pedra: Pedra ligou')
    expect(daPele.dela).toContain('Pedra ligou')
    expect(daPele.dela).not.toContain('Pele de Pedra')

    const daPergunta = linhas([quePergunta(npc('Vulto'))])
    expect(daPergunta.doMestre).toContain('Alerta do Vulto pergunta: Ativar?')
    expect(daPergunta.dela).toContain('sem reação')
    expect(daPergunta.dela).not.toMatch(/Alerta|Ativar/)
  })

  it('na linha comprida, a troca vem antes do corte: nenhum pedaço do nome sobra no fim', () => {
    const vultos = ['Vulto', 'Sombra', 'Bruma', 'Espectro'].map((nome) => queAnula(npc(nome)))
    const { doMestre, dela } = linhas(vultos)
    expect([doMestre.length, dela.length]).toEqual([REGISTRO_TEXTO_MAX, REGISTRO_TEXTO_MAX])
    // O corte cai no meio do nome da passiva: "(C…".
    expect(doMestre).toMatch(/\(C[a-z]*…$/)
    expect(dela).not.toMatch(/\(C|Corpo|Neblina/)
  })
})

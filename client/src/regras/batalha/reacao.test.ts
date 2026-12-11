/**
 * FASE 2, ITEM 6 DA ARRUMAÇÃO (docs/planos/arrumacao-2026-12/FASE-2-MAPA.md §6, "Reação de quem rebate" e "Esquiva"):
 * a caixa REAÇÃO do jogador acende só o que o host aceita.
 * - Quem rebate de perto (`por`, o Aplauso da May) Silenciado depois do golpe: o host recusa a técnica, a caixa dela
 *   também a apaga.
 * - A condição criada pelo mestre com "Não desvia" na ficha do alvo: o host tira a Esquiva e o Contra-ataque, a caixa
 *   também (a regra da criada chega à tela pelo fio, `cartasComAsCriadas`).
 * A tela é a de verdade (`reacoesDaCaixa`), sobre o recorte que passou pelo fio. Fichas e nomes inventados.
 */
import { describe, expect, it } from 'vitest'
import { reacoesDaCaixa } from '../../components/batalha/BatalhaDoJogador'
import type { Casa } from '../../lib/batalha/area'
import type { GolpeDaBatalha, PedidoDeAcao, SeloDaBatalha } from '../../lib/batalha/combate'
import { saidasTiradas } from '../../lib/batalha/condicoes'
import { ficha, HIBRIDO, jimboy, may, SAI_DAI_RIN } from '../../lib/batalha/fichasDaFatiaB.testkit'
import type { MesaDaBatalha } from '../../lib/batalha/mesa'
import { selosDoToken } from '../../lib/batalha/selos'
import { combatentesIniciais, turnosVazios, type AutorDaAcao, type TurnosDaCena } from '../../lib/batalha/turnos'
import { vistaParaJogador, type ContextoDoJogador } from '../../lib/batalha/vistaDoJogador'
import { montarCondicao } from '../../lib/condicoes/montadaDaAntiga'
import { traduzirCondicao } from '../../lib/condicoes/traducao'
import { rosa, SISTEMA_DO_LABORATORIO, yume } from '../../lib/laboratorio/personas.testkit'
import type { Personagem } from '../../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../../lib/treino/mesaEmMemoria'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'
import type { CondicaoPropria } from '../../types/map'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const DA_MAY: AutorDaAcao = { tipo: 'jogador', playerId: 'jog_may', nome: 'Bia' }
const NOME_DO_JIMBOY = 'Jimboy Segundo'
const NOME_DA_MAY = 'May D. Ark'
const NOME_DO_ALIADO = 'Aliado da May'

/** O recorte, pelo fio de verdade (o leitor recusa o que o fio recusa). */
function peloFio(vista: unknown) {
  const lido = lerEstadoParaJogador(JSON.parse(JSON.stringify(vista)))
  if (lido === null) throw new Error('o fio recusou o recorte')
  return lido
}

function cenaDa(loja: LojaDaBatalha): BatalhaDaCena {
  const cena = loja.getState().cenas[CENA]
  if (cena === undefined) throw new Error('a batalha não ligou')
  return cena
}

const vezDe = (turnos: TurnosDaCena) => ({ cartaId: turnos.vez ?? '', rodada: turnos.rodada })

/**
 * O "perto" do Aplauso (a cena do teste da fatia B): Jimboy no Híbrido lança o Sai Dai Rin (Overload) no aliado da May,
 * que está no 6x6 dela; a May pode rebater no lugar dele. `silenciada` = o mestre põe Silenciado na May DEPOIS do golpe.
 * Devolve, por técnica da caixa dela, se acende na tela e se o host aceita.
 */
function aplausoPeloAliado(silenciada: boolean) {
  const atacante = { ...jimboy, recursos: { ...jimboy.recursos, sp: 300 }, maximos: { ...jimboy.maximos, sp: 300 }, cartoesAtivos: [HIBRIDO.id] }
  const aliado = ficha(NOME_DO_ALIADO, { forca: 10 }, { hp: 500, sp: 0, escudo: 0 }, {})
  const memoria = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: atacante, lado: 'a' }, { ficha: may, lado: 'b' }, { ficha: aliado, lado: 'b' }]))
  const nomeDoToken = new Map(memoria.tokens().map((token) => [token.id, token.name]))
  const tokenDe = (nome: string): string => [...nomeDoToken].find(([, candidato]) => candidato === nome)?.[0] ?? ''
  const casas = new Map<string, Casa>([[NOME_DA_MAY, { col: 5, row: 5 }], [NOME_DO_ALIADO, { col: 3, row: 5 }], [NOME_DO_JIMBOY, { col: 10, row: 1 }]])
  const comPosicoes: MesaDaBatalha = {
    ...memoria,
    posicaoDoToken: (_cena, tokenId) => {
      const casa = casas.get(nomeDoToken.get(tokenId) ?? '')
      return casa === undefined ? null : { casa, direcao: null }
    },
  }
  const loja = criarBatalhaStore(comPosicoes, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = memoria.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, memoria.personagens(), memoria.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const daVez = () => cenaDa(loja).turnos.cartas.find((carta) => carta.id === cenaDa(loja).turnos.vez)?.nome
  for (let passadas = 0; passadas < 4 && daVez() !== NOME_DO_JIMBOY; passadas += 1) expect(loja.getState().passarVez(CENA, MESTRE, vezDe(cenaDa(loja).turnos))).toBe(true)
  const saiDaiRin: PedidoDeAcao = { tipo: 'habilidade', cartaoId: SAI_DAI_RIN.id, armaId: null, alvos: [{ tokenId: tokenDe(NOME_DO_ALIADO), dano: 257 }], surpresa: false, perfurante: false, custo: null, acao: null }
  expect(loja.getState().agir(CENA, MESTRE, vezDe(cenaDa(loja).turnos), saiDaiRin)).toBe(true)
  if (silenciada) expect(loja.getState().porSelo(CENA, tokenDe(NOME_DA_MAY), { nome: 'Silenciado', turnos: 2 })).toBe(true)
  const cena = cenaDa(loja)
  const golpe = cena.turnos.golpes?.[0]
  const daMay = memoria.personagens().find((personagem) => personagem.nome === NOME_DA_MAY)
  if (golpe === undefined || daMay === undefined) throw new Error('sem o golpe ou sem a May')
  expect(golpe.alvos[0]?.porPerto).toEqual([tokenDe(NOME_DA_MAY)])
  const ctx: ContextoDoJogador = { playerId: 'jog_may', meusTokens: new Set([tokenDe(NOME_DA_MAY)]), tokensNoRecorte: nomeDoToken, meusPersonagens: new Set([daMay.id]), aliados: new Set(), equipes: undefined, personagens: memoria.personagens(), sistema: memoria.sistema() }
  const caixa = reacoesDaCaixa(peloFio(vistaParaJogador(cena, ctx)), [daMay], memoria.sistema(), (tokenId) => nomeDoToken.get(tokenId) ?? 'Ficha').find((reacao) => reacao.por !== undefined)
  const naTela = (caixa?.tecnicas ?? []).map((tecnica) => ({ cartaoId: tecnica.cartao.id, acesa: tecnica.motivo === null }))
  const noHost = naTela.map(({ cartaoId }) => ({
    cartaoId,
    acesa: loja.getState().motivoDoReagir(CENA, DA_MAY, { tipo: 'tecnica', golpeId: golpe.id, tokenId: tokenDe(NOME_DO_ALIADO), cartaoId, saida: 'contra', custo: null, por: tokenDe(NOME_DA_MAY) }) === null,
  }))
  return { naTela, noHost }
}

/** A condição do mestre que prende os pés: "Não desvia" (sem Esquiva nem Contra-ataque). */
const PES_PRESOS: CondicaoPropria = { id: 'cond_pes_presos', nome: 'Pés Presos', cor: '#665544', simbolo: 'xis', tipo: 'negativa', pecas: [{ tipo: 'bloqueio', itens: { naoDesvia: true } }] }

describe('a caixa REAÇÃO do jogador acende o que o host aceita', () => {
  it('quem rebate de perto (a May pelo aliado): livre, o Aplauso acende nos dois; Silenciada depois do golpe, apaga nos dois', () => {
    const livre = aplausoPeloAliado(false)
    const silenciada = aplausoPeloAliado(true)
    expect({ livre: livre.naTela, silenciada: silenciada.naTela }).toEqual({ livre: livre.noHost, silenciada: silenciada.noHost })
    expect([livre.noHost.some((tecnica) => tecnica.acesa), silenciada.noHost.length > 0, silenciada.noHost.some((tecnica) => tecnica.acesa)]).toEqual([true, true, false])
  })

  it('a Esquiva: com a criada "Não desvia" na ficha do alvo, a caixa tira as mesmas saídas que o host', () => {
    const ROSA = 'p_rosa'
    const NPC = 'p_npc'
    const traduzido = traduzirCondicao(montarCondicao(PES_PRESOS))
    const pesPresos: SeloDaBatalha = { id: 'selo_pes', tokenId: `tok_${ROSA}`, nome: traduzido.nome, turnos: null, total: null, ...(traduzido.regras === undefined ? {} : { regras: traduzido.regras }) }
    const daRosa: Personagem = { ...rosa.ficha, id: ROSA, tipo: 'jogador' }
    const doNpc: Personagem = { ...yume.ficha, id: NPC, tipo: 'npc' }
    const golpe: GolpeDaBatalha = { id: 'golpe_1', linhaId: 'linha_1', cartaId: `carta_${NPC}`, rodada: 1, atacanteTokenId: `tok_${NPC}`, atacantePersonagemId: NPC, autor: MESTRE, nome: 'Mão nua', surpresa: false, overload: false, perfurante: false, alvos: [{ tokenId: `tok_${ROSA}`, personagemId: ROSA, dano: 50, podeReagir: true }] }
    const cartas = [NPC, ROSA].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))
    const turnos: TurnosDaCena = { ...turnosVazios(), cartas, vez: `carta_${NPC}`, golpes: [golpe], selos: [pesPresos] }
    const ctx: ContextoDoJogador = { playerId: 'jog_bia', meusTokens: new Set([`tok_${ROSA}`]), tokensNoRecorte: new Map([[`tok_${NPC}`, 'Yume'], [`tok_${ROSA}`, 'Rosa']]), meusPersonagens: new Set([ROSA]), aliados: new Set(), equipes: undefined, personagens: [daRosa, doNpc], sistema: SISTEMA_DO_LABORATORIO, condicoesCriadas: [PES_PRESOS] }
    const caixa = reacoesDaCaixa(peloFio(vistaParaJogador({ turnos, registro: [], regras: null }, ctx)), [daRosa], SISTEMA_DO_LABORATORIO, () => 'Ficha')
    const noHost = saidasTiradas(selosDoToken(turnos.selos, `tok_${ROSA}`))
    expect({ hostTiraAEsquiva: noHost.includes('esquiva'), tela: [...(caixa[0]?.semSaidas ?? [])].sort() }).toEqual({ hostTiraAEsquiva: true, tela: [...noHost].sort() })
  })
})

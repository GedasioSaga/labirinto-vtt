import type { BonusDaBatalha, CombateDoPersonagem } from '../../lib/batalha/combate'
import { fraseDasCondicoes, fraseDoFimDoDePe, fraseDosTurnosDePe } from '../../lib/batalha/mecanica/doResumo/frasesDoDePe'
import { primeiraMaiuscula } from '../../lib/batalha/mecanica/doResumo/numerosNaFrase'
import { temCondicao } from '../../lib/batalha/mecanica/pecas'
import { bonusDaBatalhaNaCena, comOBonusDasPassivas } from '../../lib/batalha/passivaEnquanto'
import { atributosDaQueda, cansaNaQueda, custoNaQueda, motivoDeNaoPagarAQueda, perguntasDaQueda, tecnicasDaQueda, type TecnicaDaQueda } from '../../lib/batalha/queda'
import { nomesDosSelos } from '../../lib/batalha/requisitos/montar'
import { bonusDaBatalha, type SeloQueSoma } from '../../lib/batalha/selos'
import type { CombateParaJogador } from '../../lib/batalha/vistaDoJogador'
import type { Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import type { NoChao } from '../../pixi/impactoNasFichas'
import { combateDoJogador } from './dadosDoMenu'
import { nomeDaFicha, type MesaDoMestre } from './mesaDoMestre'

/**
 * A pergunta da queda ("Você caiu. Ativar X?") pronta para a tela: a do jogador lê o recorte dele, a do mestre lê a cena.
 * As duas saem da mesma conta (`tecnicaNaTela`), com as frases que a carta da habilidade usa. Puro.
 */

/**
 * Quem está no chão agora: a carta com a vida à vista em 0, menos quem segura a queda ("De pé"). A da vez vai à parte: a vez
 * levanta a ficha que já estava a 0, mas quem cai na própria vez fica no chão, e quem viu a ficha cair foi o mapa. A ficha sem
 * vida nesta tela (`null`) não entra: a tela não conta o que ela não sabe. `fichas`: as da tela, com carta ou sem. Quem saiu da
 * luta caído continua no chão, e só levanta quem esta tela sabe que voltou a ter vida.
 */
export function quemEstaNoChao(
  cartas: readonly { tokenId: string; bando?: unknown }[],
  daVez: string | null,
  vidaDe: (tokenId: string) => { atual: number; maximo: number } | null,
  segura: (tokenId: string) => boolean,
  fichas: readonly string[] = [],
): NoChao {
  const caidas = new Set<string>()
  for (const { tokenId, bando } of cartas) {
    if (bando !== undefined || segura(tokenId)) continue
    const vida = vidaDe(tokenId)
    if (vida !== null && vida.maximo > 0 && vida.atual <= 0) caidas.add(tokenId)
  }
  const comCarta = new Set(cartas.map(({ tokenId }) => tokenId))
  return {
    deitadas: [...caidas].filter((tokenId) => tokenId !== daVez).sort(),
    daVez: daVez !== null && caidas.has(daVez) ? daVez : null,
    naLuta: [...comCarta].sort(),
    foraDePe: fichas.filter((tokenId) => !comCarta.has(tokenId) && (vidaDe(tokenId)?.atual ?? 0) > 0).sort(),
  }
}

export interface TecnicaNaQueda {
  cartaoId: string
  nome: string
  linhas: { rotulo: string; texto: string }[]
  /** Por que o Ativar está apagado ("SP insuficiente"); `null` = pode. */
  motivo: string | null
}

export interface QuedaNaTela {
  tokenId: string
  /** O nome de quem caiu; `null` = "Você". */
  quem: string | null
  tecnicas: TecnicaNaQueda[]
}

function precoDaTecnica({ leitura }: TecnicaDaQueda): string {
  const custo = custoNaQueda(leitura.custo)
  return custo.tipo === 'valor' && custo.valor > 0 ? `${custo.valor} ${custo.recurso.toUpperCase()}` : 'de graça'
}

function tecnicaNaTela(tecnica: TecnicaDaQueda, { personagem, sistema, combate, bonus, quem }: QuemCaiu): TecnicaNaQueda {
  const { cartao, peca } = tecnica
  const atributos = atributosDaQueda(personagem, sistema, bonus)
  const linhas = [
    { rotulo: 'Preço', texto: precoDaTecnica(tecnica) },
    ...(temCondicao(peca.entrada) ? [{ rotulo: 'Para ativar', texto: primeiraMaiuscula(fraseDasCondicoes(peca.entrada, atributos.nomeDe)) }] : []),
    { rotulo: 'Ganha', texto: fraseDosTurnosDePe(peca) },
    ...(temCondicao(peca.cadaTurno) ? [{ rotulo: 'A cada turno', texto: `${primeiraMaiuscula(fraseDasCondicoes(peca.cadaTurno, atributos.nomeDe, quem === null ? 'na sua vez' : undefined))}; se falhar, cai` }] : []),
    { rotulo: 'Depois', texto: primeiraMaiuscula(fraseDoFimDoDePe(peca)) },
    ...(cansaNaQueda(tecnica, personagem, sistema) ? [{ rotulo: 'Cansaço', texto: 'Atributos pela metade até o fim da batalha, como todo Overload' }] : []),
  ]
  return { cartaoId: cartao.id, nome: cartao.nome.trim() || 'a técnica', linhas, motivo: motivoDeNaoPagarAQueda(tecnica, personagem, sistema, combate, atributos) }
}

interface QuemCaiu {
  tokenId: string
  quem: string | null
  /** As técnicas abertas naquela hora, que o host mandou. */
  abertas: readonly string[]
  personagem: Personagem
  sistema: SistemaDeRpg
  combate: CombateDoPersonagem | undefined
  bonus: BonusDaBatalha | undefined
}

function quedaNaTela(caiu: QuemCaiu): QuedaNaTela {
  const { tokenId, quem, abertas, personagem, sistema, combate } = caiu
  const tecnicas = tecnicasDaQueda(personagem, sistema, combate).filter((tecnica) => abertas.includes(tecnica.cartao.id))
  return { tokenId, quem, tecnicas: tecnicas.map((tecnica) => tecnicaNaTela(tecnica, caiu)) }
}

export interface RecorteDaQueda {
  combates: readonly CombateParaJogador[] | undefined
  meus: readonly Personagem[]
  /** As fichas que a tela tem sem serem dele: a do companion que caiu vem aqui, junto da pergunta. */
  emprestadas?: readonly Personagem[]
  sistema: SistemaDeRpg | null
  selos: readonly SeloQueSoma[]
  nomeDe: (tokenId: string) => string
  /** Diz o nome de quem caiu no lugar de "Você" (quem tem mais de uma ficha, e o mestre na Arena). O companion sempre tem nome. */
  comNome: boolean
}

/** As perguntas que esperam o jogador, uma por ficha dele que caiu (a dele, ou a do companion dele). */
export function quedasDoRecorte({ combates, meus, emprestadas = [], sistema, selos, nomeDe, comNome }: RecorteDaQueda): QuedaNaTela[] {
  if (sistema === null) return []
  return (combates ?? []).flatMap((meu): QuedaNaTela[] => {
    const { queda } = meu
    const daPessoa = meus.find((candidato) => candidato.id === meu.personagemId)
    const personagem = daPessoa ?? emprestadas.find((candidato) => candidato.id === meu.personagemId)
    if (queda === undefined || personagem === undefined) return []
    const combate = combateDoJogador(meu, null)
    const bonus = comOBonusDasPassivas(bonusDaBatalha(selos, queda.tokenId), personagem, sistema, combate, nomesDosSelos(selos, queda.tokenId))
    return [quedaNaTela({ tokenId: queda.tokenId, quem: comNome || daPessoa === undefined ? nomeDe(queda.tokenId) : null, abertas: queda.tecnicas, personagem, sistema, combate, bonus })]
  })
}

/** As perguntas da cena na tela do mestre: as dos NPCs (ele responde) ou as dos jogadores (ele pode responder por eles). */
export function quedasDaCena(mesa: MesaDoMestre, de: 'npc' | 'jogador'): QuedaNaTela[] {
  const { sistema } = mesa
  const turnos = mesa.cena?.turnos
  if (turnos === undefined || sistema === null) return []
  return perguntasDaQueda(turnos).flatMap(({ personagemId, queda }): QuedaNaTela[] => {
    const personagem = mesa.personagens.find((candidato) => candidato.id === personagemId)
    if (personagem === undefined || (personagem.tipo === 'npc') !== (de === 'npc')) return []
    const { tokenId } = queda
    return [quedaNaTela({ tokenId, quem: nomeDaFicha(mesa, tokenId), abertas: queda.tecnicas ?? [], personagem, sistema, combate: turnos.combate?.[personagemId], bonus: bonusDaBatalhaNaCena(turnos, tokenId, personagem, sistema) })]
  })
}

/**
 * Os tipos do golpe: o contexto que o golpe lê (`ContextoDoGolpe`), o golpe lançado (`GolpeLancado`),
 * o contexto da mesa e a sugestão do NPC, os ids de cada parte e a técnica pedida. Saíram de `golpe.ts`
 * no corte da Fase 3; a fachada reexporta os públicos, então importe de lá, como sempre.
 */

import type { Ajuste } from '../../ajusteDaFicha'
import type { Personagem, CartaoDaFicha } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import type { GolpeDaBatalha, AlvoDoGolpe, CombateDoPersonagem, ContraAtaque, AcaoDaTecnica } from '../combate'
import type { MapaDoAlcance } from '../alcance/quemEntra'
import type { Equipe } from '../equipes'
import type { LeituraDoCusto, lerTempo } from '../leituraDaFicha'
import type { PegadaNaGrade, Direcao, Casa } from '../area'
import type { RegrasDaBatalha } from '../regrasDoCampo'
import type { TipoDaHabilidade } from '../tiposDaHabilidade'
import type { TurnosDaCena, CartaDaOrdem, AutorDaAcao, GastoDaVez } from '../turnos'

/** O que a regra do golpe precisa saber de quem age e da mesa. */
export interface ContextoDoGolpe {
  turnos: TurnosDaCena
  /** A carta de quem age: a da vez, ou (contra-ataque, Q6) uma carta da ficha que ganhou a ação. */
  carta: CartaDaOrdem
  /** O personagem da carta; `null` = ficha sem personagem (só Atacar, sem custo). */
  personagem: Personagem | null
  sistema: SistemaDeRpg | null
  regras: RegrasDaBatalha | null
  autor: AutorDaAcao
  personagens: readonly Personagem[]
  /** tokenId → personagemId de cada ficha da cena (os alvos possíveis); `null` = ficha sem personagem; `undefined` = fora da cena. */
  personagemDoToken: (tokenId: string) => string | null | undefined
  /**
   * Invocação (decisão 8 de docs/planos/batalha-invocacao-plano.md): a ficha
   * nunca reage (o invocado): o golpe nela vai direto ao dano, sem caixa de
   * reação. Ausente = todo alvo reage como sempre.
   */
  semReacao?: (tokenId: string) => boolean
  /**
   * Conserto das fichas F1 ("Overload não erra; o alvo só se defende com
   * outra Overload"): a ficha tem técnica Overload de reação disponível. Com
   * ela, o golpe Overload espera a reação (a caixa só aceita Overload). Ausente
   * = ninguém reage a Overload (o golpe sai resolvido, como antes).
   */
  reageAOverload?: (tokenId: string) => boolean
  /**
   * F2 (revisão da fatia E, Recuperação de forças: "vale também contra
   * Surpresa"): a ficha tem técnica de reação que vale contra Surpresa
   * disponível. Com ela, o golpe Surpresa espera a reação (o d20 não defende;
   * só essa técnica). Ausente = ninguém reage a Surpresa (como antes).
   */
  reageASurpresa?: (tokenId: string) => boolean
  /**
   * F2 (fatia B, o "perto" do Aplauso): os tokens das fichas que podem rebater
   * o golpe Overload em `tokenId` (ele está na área delas). Com alguém, o alvo
   * espera a pergunta. Ausente = ninguém (a mesa sem mapa).
   */
  quemRebatePor?: (tokenId: string) => readonly string[]
  /**
   * Fase 6: a ficha do token na grade do mapa (a casa de cima e à esquerda e o
   * lado), para o host conferir o alcance e a área longe. `null` = fora do
   * mapa. Ausente = a mesa sem mapa (o Testar): só o centro é pedido.
   */
  pegadaDoToken?: (tokenId: string) => PegadaNaGrade | null
  /** Laboratório L4 (o "pelas costas"): para onde a ficha olha (`null` = sem frente); ausente = a mesa não sabe. */
  frenteDoToken?: (tokenId: string) => Direcao | null
  /**
   * Fase C do alcance (ALCANCE.md §5): as paredes e a grade da conta das casas, no piso de quem
   * usa. Para a ficha de um jogador, só as paredes que ESSE jogador vê (o recorte dele): a recusa
   * não conta que existe parede secreta. Ausente (ou `null`) com `pegadaDoToken` = sem parede, só a
   * distância (a Arena).
   */
  mapaDoAlcance?: () => MapaDoAlcance | null
  /**
   * L7h do laboratório (fila nº 14e (a)): as casas dos objetos Metálicos do mapa no piso de quem usa, para o "há metal
   * ali?" (`motivoDoMetal`). Ausente = só as fichas contam como metal (a Arena, o treino sem a grade de ferro).
   */
  casasDeMetal?: () => readonly Casa[]
  /**
   * U3 (plano de 10/11): a regra única de "quem pode ajudar quem". Os ids de
   * personagem ALIADOS de quem age NA LUTA (`aliadosNaLuta`: quem está do lado
   * dele, a equipe ou, sem equipes, o tipo; jogador ou NPC; o invocado conta
   * como o dono; nunca ele mesmo), a mesma regra da mira do mestre. Toda
   * técnica lê daqui: a peça "nos aliados", a cura e a limpeza (montadas, de
   * texto e à mão) e A Luz do Sol (o selo só nos aliados, sem dano neles).
   * Antes a de texto e a à mão liam `aliadosDe`, que nunca põe NPC.
   * Ausente = ninguém é aliado.
   */
  aliados?: ReadonlySet<string>
  /**
   * U2: o cheio do Escudo do personagem nesta batalha (`escudoMaisAlto`: o
   * maior que ele teve; o Escudo não tem máximo na ficha). A recusa da cura em
   * quem está de vida cheia diz que o Escudo segurou o golpe. Ausente ou 0 = a
   * frase de sempre (`MOTIVO_SEM_FERIDO`).
   */
  escudoCheio?: (personagemId: string) => number
  /**
   * REQUISITOS D (H1, H2): o resultado dos testes dos requisitos que o HOST rolou para este pedido (id
   * do requisito → passou). Ausente = ninguém rolou: o portão recusa com "o mestre rola" (o caminho que
   * não rola nunca deixa passar sem o dado).
   */
  testesDosRequisitos?: Readonly<Record<string, boolean>>
  /**
   * REQUISITOS E (G1, G2): o aliado do `ajudaDe` do pedido aceitou. Só a store põe, ao rodar o pedido
   * congelado no aceite (`stores/batalha/ajuda.ts`); nunca vem do fio.
   */
  ajudaAceita?: boolean
  /**
   * REQUISITOS J2: o mestre aprovou o "o mestre decide" do pedido. Só a store põe, ao rodar o pedido
   * congelado na aprovação (`stores/batalha/ajuda.ts`); nunca vem do fio.
   */
  mestreDeixou?: boolean
  /** REQUISITOS E5: a ficha está na luz (o host mede no mapa, `MesaDaBatalha.naLuz`). Ausente = não sei. */
  naLuz?: (tokenId: string) => boolean | null
  /** REQUISITOS E: o treino do Lobby (sem mestre nem relógio): o que espera alguém fica "Só na mesa". */
  noTreino?: boolean
}

/** O que `lancarGolpe` devolve para a store aplicar. */
export interface GolpeLancado {
  /**
   * O golpe inteiro (para a linha e os efeitos), com os alvos resolvidos e os
   * que esperam; `null` = Concentrar ou Mover. A store o guarda nos
   * pendentes só se `golpePendente`.
   */
  golpe: GolpeDaBatalha | null
  /** Os alvos já resolvidos (sem reação: Surpresa, Overload, golpe sem dano), para a store aplicar o dano agora. */
  resolvidos: readonly AlvoDoGolpe[]
  /** O gasto novo da carta; `null` = não gastou ação da vez (contra-ataque). */
  gasto: GastoDaVez | null
  /** O combate novo do personagem; `null` = não mudou. */
  combate: CombateDoPersonagem | null
  /** O custo de quem age (SP ou HP), para `aplicarAjustes`. */
  custo: readonly Ajuste[]
  /** Q6: o contra-ataque que este pedido gastou; `null` = nenhum. */
  contraUsado: ContraAtaque | null
  /** A ação que o golpe gastou (para o texto); `null` = nenhuma (contra-ataque, Mover). */
  acao: AcaoDaTecnica | null
  /** A carga que o golpe usou (0 = nenhuma). */
  cargaUsada: number
  /**
   * F2b (revisão): a TÉCNICA em si é Overload, e o Cansaço do Overload vem
   * agora. O golpe que é Overload só porque a forma está ligada (A Caçada
   * Começa: `golpe.overload` sem a técnica ser) não cansa: a lei põe o
   * cansaço no FIM da forma (`desligarAForma`). Ausente = não cansa.
   */
  gastaOOverload?: true
  /**
   * Construtor C5 (revisão): a técnica é de ajuda (a montada "em si" ou "nos
   * aliados"; a de texto, o Tipo Buff). O selo montado "até o próximo golpe"
   * não sai com ela (`selosQueSaemNoGolpe`). Ausente = golpe de verdade.
   */
  ajuda?: true
  /**
   * F2 (fatia B): a 2ª parte do golpe (Rapid Dash), com a própria linha, o
   * próprio perfurante e a própria reação; só quando a store passa os ids dela.
   * Os alvos já resolvidos dela vão em `resolvidosDoSegundo`.
   */
  segundo?: GolpeDaBatalha
  resolvidosDoSegundo?: readonly AlvoDoGolpe[]
  /** F2 (fatia C): as partes depois da 2ª (o 3º golpe do Atacar da Aira com a Bênção), cada uma com os alvos já resolvidos. */
  seguintes?: readonly { golpe: GolpeDaBatalha; resolvidos: readonly AlvoDoGolpe[] }[]
  /**
   * MUNIÇÃO (pedido de 16/11/2026): a bala ligada à mochila que o tiro usou.
   * A store tira 1 dela da mochila de quem atirou (`gastarMunicaoDaFicha`).
   * Ausente = sem bala, ou bala só de texto (o app não conta). L10e: `n` = as balas do tiro e as da resposta da Pergunta
   * ("+2 balas" = 3); ausente = 1.
   */
  municao?: { armaId: string; balaId: string; n?: number }
}

/** O que a sugestão do NPC precisa: a mesa inteira. */
export interface ContextoDaMesa {
  personagens: readonly Personagem[]
  sistema: SistemaDeRpg | null
  equipes: readonly Equipe[] | undefined
  /** Os tokens com vida 0 (não são alvo). */
  caidos: ReadonlySet<string>
}

export interface SugestaoDoNpc {
  cartaoId: string | null
  armaId: string | null
  alvoTokenId: string | null
}

/** A leitura da técnica com o que a tela confirmou (custo e ação). */
export interface TecnicaPedida {
  cartao: CartaoDaFicha
  custo: LeituraDoCusto
  acao: AcaoDaTecnica | 'passiva' | null
  tempo: ReturnType<typeof lerTempo>
  overload: boolean
  transformacao: boolean
  /** Tipos de habilidade F2: Buff não pede reação; Debuff pede mesmo sem dano. */
  tipo: TipoDaHabilidade
  /** Tipos de habilidade F4: o uso evoluído sem "Evolui para" (o registro diz "(evoluída)"). */
  evoluida: boolean
}

/** Os ids de uma parte do golpe (o golpe e a linha dela no registro). */
export interface IdsDaParte {
  golpe: string
  linha: string
}

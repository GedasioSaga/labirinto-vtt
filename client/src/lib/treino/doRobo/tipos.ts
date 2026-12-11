/** Os tipos do robô do treino (a vista, o mapa, o andar, a jogada, o lutador, a vez e o golpe candidato), tirado de robo.ts na Fase 3 da arrumação. */
import { type AcoesDaVez } from '../../batalha/acoes'
import { type BonusDaBatalha, type CombateDoPersonagem, type PedidoDeAcao, type PedidoDeReacao } from '../../batalha/combate'
import { type ArmaDaFicha } from '../../batalha/leituraDaFicha'
import type { VezEsperada } from '../../batalha/ponte'
import type { RegrasDaBatalha } from '../../batalha/regrasDoCampo'
import { type CartaDaOrdem, type TurnosDaCena } from '../../batalha/turnos'
import { type Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import type { CondicaoPropria } from '../../../types/map'
import { type VidaDaFicha } from '../../vidaDaFicha'
import { type VagaDaLuta } from '../mesaEmMemoria'
import { type OpcoesDoRobo } from '../opcoesDoRobo'
import type { RespostasDoPedido } from '../../batalha/perguntaNaHora'
import { type ItemDoRobo, type TecnicaDoRobo } from '../roboDosItens'
import type { FormaDoAlcance } from '../../batalha/alcance/forma'
import { type MapaDoAlcance } from '../../batalha/alcance/quemEntra'
import { type Casa, type PegadaNaGrade } from '../../batalha/area'
import type { ParedeDoPasso } from '../../batalha/blocos'
import { type AliadoNaArea, type OndeDaArea } from '../movimentoDoRobo'

/** O que o robô lê da luta agora. */
export interface VistaDoRobo {
  turnos: TurnosDaCena
  regras: RegrasDaBatalha | null
  vagas: readonly VagaDaLuta[]
  personagens: readonly Personagem[]
  sistema: SistemaDeRpg | null
  /** Quantos golpes a carta da vez já deu nesta vez (quem executa conta). */
  golpesNaVez: number
  /**
   * L3 (GUA): o catálogo do mestre que a mesa oferece (`catalogoDeCondicoes`), para o robô ler a condição que a técnica põe
   * como a store a lê (a guarda). Ausente = só as de fábrica e as criadas na técnica.
   */
  catalogo?: readonly CondicaoPropria[]
  /**
   * B7 (`mapa`): onde cada ficha está na grade da luta de teste e o mapa do alcance (a grade, sem paredes). Ausente = a
   * luta sem mapa: o golpe sai sem conferir alcance e ninguém anda, como antes.
   */
  mapa?: MapaDaVista
}

/** B7: o mapa como o robô o lê. */
export interface MapaDaVista {
  /** A ficha inteira na grade (`null` = fora da grade). */
  pegada(tokenId: string): PegadaNaGrade | null
  /** Outra ficha (de pé ou caída) está nesta casa; a de `menos` não conta. */
  ocupada(casa: Casa, menos: string): boolean
  /**
   * Bloco 18 (opção `contornar`): a `ocupada` do andar, em que a casa de quem caiu não tapa (o robô anda por ela e para
   * nela, como o mestre arrastaria o corpo para o lado). Ausente = o andar lê a `ocupada`.
   */
  ocupadaNoAndar?(casa: Casa, menos: string): boolean
  alcance: MapaDoAlcance
  /** L7 (MUR): as paredes da Muralha agora (1 unidade por casa), para o andar dar a volta. Ausente = sem paredes. */
  readonly paredes?: readonly ParedeDoPasso[]
  /** L7h (fila nº 14e (b)): as casas dos objetos Metálicos do mapa (a grade de ferro), para o "há metal ali?". Ausente = nenhuma. */
  readonly casasDeMetal?: readonly Casa[]
}

/** B7: o andar da vez: de onde, para onde, e se o limite veio do teto de quem não tem rank de Agilidade. */
export interface AndarDoRobo {
  tokenId: string
  de: Casa
  para: Casa
  semLimite: boolean
}

/** O que o robô lê para as passivas (fora da vez). */
export type VistaDasPassivas = Pick<VistaDoRobo, 'turnos' | 'vagas' | 'personagens' | 'sistema'>

/**
 * A próxima jogada. "reagir": um pedido de reação de uma vaga. "vez": a carta
 * da vez e o que tentar, na ordem; lista vazia (ou nenhum aceito) = passar a
 * vez com `esperado`.
 */
export type JogadaDoRobo =
  | { tipo: 'reagir'; pedido: PedidoDeReacao }
  /** B7: `andar` = antes dos golpes, a ficha anda (a luta faz o passo de andar e o robô relê a vez na casa nova). */
  | { tipo: 'vez'; tokenId: string; esperado: VezEsperada; golpes: readonly PedidoDeAcao[]; andar?: AndarDoRobo }

/** Uma vaga de pé na luta, com a cópia e a vida dela. */
export interface Lutador {
  vaga: VagaDaLuta
  copia: Personagem
  /** `null` = sem vida legível. */
  vida: VidaDaFicha | null
  /** A parte da vida de agora (0 a 1); sem vida legível, 1: no fim da fila do alvo. */
  proporcao: number
}

/**
 * Para que o robô usa a técnica: curar o lado dele, ajudar (Buff), enfraquecer sem dano (Debuff), dissipar (B9b, a Esperta),
 * mexer no terreno (B10, a Esperta: trocar de lugar, puxar o aliado, erguer a Muralha; `terrenos`) ou bater.
 */
export type PapelDaTecnica = 'cura' | 'ajuda' | 'debuff' | 'dissipa' | 'terreno' | 'golpe'

/** As técnicas do menu lidas com uma arma (`null` = sem arma). */
export interface MenuComArma {
  arma: ArmaDaFicha | null
  /** B5: com `custoPerguntado`, a de custo perguntado vem com o valor de partida (`comOCustoDePartida`). */
  tecnicas: readonly TecnicaDoRobo[]
}

/** A vez de uma carta do robô, já lida. */
export interface VezDoRobo {
  turnos: TurnosDaCena
  sistema: SistemaDeRpg
  carta: CartaDaOrdem
  personagem: Personagem
  combate: CombateDoPersonagem | undefined
  /** `null` = o contra-ataque (Q6, B6): fora da vez, a ação da vez não conta (como em `podeAgir`). */
  acoes: AcoesDaVez | null
  /** O que os selos de quem age somam. */
  bonus: BonusDaBatalha
  /** Um menu por arma utilizável; sem arma, um só (sem arma). */
  menus: readonly MenuComArma[]
  /** Ele mesmo; `undefined` = fora da ordem (não deveria). */
  eu: Lutador | undefined
  /** Os de pé do lado dele (ele inclusive), do mais ferido ao menos. */
  aliados: readonly Lutador[]
  /** Os de pé dos outros lados, do mais ferido ao menos. */
  inimigos: readonly Lutador[]
  golpesNaVez: number
  /** O catálogo do mestre que a mesa oferece (`VistaDoRobo.catalogo`; vazio = só as de fábrica e as criadas na técnica). */
  catalogo: readonly CondicaoPropria[]
  /** O que o robô considera (B3); as leituras do B5 abaixo já vêm vazias com a opção desligada. */
  opcoes: OpcoesDoRobo
  /** B5 (`consumiveis`): os itens de usar na batalha da mochila, lidos como técnica. */
  itens: readonly ItemDoRobo[]
  /** B5 (`reviver`): os aliados caídos (vida 0), na ordem das vagas. */
  caidos: readonly Lutador[]
  /** L6 (LAD, `reviver`): os inimigos caídos, para o Erguer. */
  caidosInimigos: readonly Lutador[]
  /** B5 (`imbuir`): a resposta do "Imbuir?" que vai em cada golpe; `undefined` = "Não" (sem resposta). */
  imbuir: RespostasDoPedido | undefined
  /** B7: o mapa, só com a opção `mapa` ligada e a mesa com mapa; `null` = a luta sem posição. */
  mapa: MapaDaVista | null
  /** B9 (a), a Esperta: há um inimigo que cai com um golpe nesta vez (`vezDoRobo`); ausente = não olhou ou não há. */
  abate?: boolean
}

/** B7: o alcance do golpe no mapa: a forma que vale agora, o alvo escolhido e como a área trata o aliado dentro dela (B7c (d)). */
export interface AlcanceDoCandidato {
  forma: FormaDoAlcance
  alvo: string
  aliado: AliadoNaArea
}

export interface GolpeCandidato {
  dano: number
  /**
   * B9b (j), B10g-2: o peso só no alvo principal (o golpe de "vários (até N)" soma os alvos em `dano`, que superestima o
   * abate dele). Ausente = o mesmo que `dano` (um alvo só, o Atacar).
   */
  noPrincipal?: number
  pedido: PedidoDeAcao
  /** Técnica: o cartão (a mesma técnica com outra arma não repete). `null` = o Atacar. */
  cartaoId: string | null
  armaId: string | null
  /** B7: o alcance com o mapa; `null` = sem mapa ou sem alcance definido (sai sem conferir, como o host). */
  alcance?: AlcanceDoCandidato | null
  /** B7: a técnica de área refeita nos alvos que a colocação pega, com o centro e a direção. Ausente = o Atacar. */
  naArea?: (alvos: readonly Lutador[], onde: OndeDaArea) => Pick<GolpeCandidato, 'dano' | 'pedido'> | null
  /**
   * B10 (L8a (c)): o 2º golpe que salta da técnica (a parte do dano, as casas e os saltos). Ausente = não salta. B10b (L8c
   * (d)): `escolhe` = "quem usa escolhe para quem salta" (a Esperta manda os `saltos` que rendem, `pedidoComOsSaltos`).
   */
  salta?: { fracao: number; casas: number; saltos: number; escolhe?: true }
  /**
   * B10b ("Ficou da L9" (e)), a Esperta: um requisito para usar falta agora, como o menu o apaga (`barradoNoMenu`). Fica na
   * lista (o preparo da L9 o procura), mas depois dos que saem, e não conta no abate.
   */
  barrado?: true
}

/** B9 (a): o inimigo que cai com um golpe desta vez, com os golpes nele (crus e em ordem, da casa de agora). */
export interface AbateDaVez {
  quem: Lutador
  crus: GolpeCandidato[]
  golpes: GolpeCandidato[]
}

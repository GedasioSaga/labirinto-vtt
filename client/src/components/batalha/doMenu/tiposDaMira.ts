/**
 * OS TIPOS DA MIRA: o alvo como a mira o mostra (`AlvoNaMira`), a vida, a grade, as fichas com posição, as posições da
 * tela, o recorte do jogador, a abertura e a escolha no alcance. Saíram de `dadosDoMenu.ts` no corte da Fase 3; a
 * fachada reexporta tudo, então importe de lá, como sempre.
 */

import type { PassivaQueAnula } from '../../../lib/batalha/anulacaoNoGolpe'
import type { SeloComARegra } from '../../../lib/batalha/condicoes'
import type { CategoriaDoTeste } from '../../../lib/batalha/mecanica/pecas'
import type { ResistenciaNoTeste } from '../../../lib/batalha/resiste'
import type { Casa, Direcao, LadoDaMira, PegadaNaGrade } from '../../../lib/batalha/area'
import type { SeloQueMudaOAlcance } from '../../../lib/batalha/alcance/condicoes'
import type { MapaDoAlcance } from '../../../lib/batalha/alcance/quemEntra'
import type { SeloQueMarca } from '../../../lib/batalha/marca'
import type { ReducaoDoDano } from '../../../lib/batalha/reducaoDoDano'
import type { CartaParaJogador, CombateParaJogador } from '../../../lib/batalha/vistaDoJogador'
import type { Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import type { CortesDoDano } from '../../../regras/batalha/cortesDoDano'
import type { RegraDaFicha } from '../../../regras/batalha/regraDaFicha'
import type { AlvoNoContexto } from '../../../lib/batalha/requisitos/contexto'
import type { Token } from '../../../types/map'

/** O selo do alvo como a mira o recebe: o do host, ou o do recorte com a regra que mora numa técnica (B34, `regraDaFicha`). */
export type SeloNaMira = SeloComARegra & SeloQueMarca & { regraDaFicha?: RegraDaFicha }

/** B34: a condição que mexe no dano do golpe, para a mira. `incerta` = a tela não tem a regra dela: nenhum número é certo. */
export type SeloDoDano = SeloComARegra & { incerta?: true }

/** B33: o que a ficha do alvo faz no dano, para quem a tem na mão. */
export interface DanoDaFichaNaMira {
  /** A forma ligada, a raça e a Determinação, como o golpe as lê. */
  reducoes: readonly ReducaoDoDano[]
  /** As passivas "Anula o dano" que podem valer agora, na ordem da ficha. */
  passivas: readonly PassivaQueAnula[]
  /** A forma que o próprio golpe vai ligar antes do dano: o corte dela só se sabe depois. */
  ligaForma?: string
}

/**
 * Uma ficha que pode ser alvo, como a mira a lista. Unificação do combate U1
 * (10/11/2026): a mesma forma em toda entrada (o mestre no mapa, o jogador
 * por LAN, a Arena e o site), montada por `alvoDaMira`.
 */
export interface AlvoNaMira {
  tokenId: string
  nome: string
  /** O lado NA LUTA em relação a quem age: 'eu' = a ficha que age (só ela); 'aliado' = luta do lado dela, jogador ou NPC; 'outro' = o outro lado. */
  lado: 'eu' | 'aliado' | 'outro'
  /** A vida chegou a 0. Sem a vida na mão (a ficha do outro lado na tela do jogador), só o que o recorte diz. */
  caiu: boolean
  /** U1: a vida não está cheia (o caído também conta). Só vem junto da `vida`: ausente = quem olha não vê a vida deste alvo. */
  ferido?: boolean
  /** Presente = não pode ser alvo (ficha sem personagem), com a frase. */
  motivo?: string | null
  /**
   * Rework das condições (D10): os selos do alvo com o bloqueio "Não pode ser alvo" (o Invisível). Vale no golpe de alvo
   * escolhido; a área e a ajuda pegam, a não ser que a condição as desligue (`alvoMas`, LC item 1; `motivoDoAlvoNaTecnica`).
   * Ausente = pode, ou quem monta não sabe os selos dele.
   */
  selosDoNaoAlvo?: readonly SeloComARegra[]
  /** B27, B33: as condições à vista nesta ficha que mexem no dano de um golpe, para a mira dizer quanto chega (`cortesNaMira`). Ausente = nenhuma. */
  selosDoDano?: readonly SeloDoDano[]
  /** B33: o que a ficha dele faz no dano. Ausente = nada, ou quem olha não a tem (e a mira não avisa). */
  daFicha?: DanoDaFichaNaMira
  /** B33: a forma ligada que a carta mostra a quem não tem a ficha: a mira não sabe o que ela faz, corte ela ou não. */
  formaAVista?: string
  /** B33: a marca que o golpe de quem age aproveita nesta ficha. Sem as `vezes` = só o golpe pronto diz se ela vale nele. */
  marca?: { nome: string; vezes?: number }
  /** B33: a parte do dano que vai para quem pôs a guarda. Ausente = ninguém guarda, ou quem olha não sabe (a condição avisa). */
  guarda?: CortesDoDano['guarda']
  /** Kit magnético (lacuna 4): os nomes dos selos do alvo, para o "só em quem tem o selo ou a etiqueta". Ausente = não sei. */
  nomesDosSelos?: readonly string[]
  /**
   * L6 do laboratório (PRO): quem age está provocado por outra ficha ("Provocado: só mira Bastião"): o golpe de alvo
   * escolhido que não é de ajuda não marca este alvo (`motivoDoAlvoNaTecnica`). Ausente = a mira livre.
   */
  provocado?: string
  /** Kit magnético (lacuna 4): as etiquetas da ficha do alvo (com os itens equipados). Ausente = quem olha não vê a ficha. */
  etiquetas?: readonly string[]
  /** L4 (ACU 2, nº 9b): a Resiste que vale agora no alvo, por categoria (a Âncora com Carga 1 ou mais). Ausente = quem olha não vê a ficha. */
  resistencias?: Partial<Record<CategoriaDoTeste, ResistenciaNoTeste>>
  /** A miniatura: a imagem da forma, a foto do token ou o retrato (referência ou embutida, como na faixa); ausente = as iniciais. */
  imagem?: string | null
  /** A cor da equipe, no anel da miniatura; ausente = o anel neutro. */
  cor?: string | null
  /** F2 (fatia F): a casa do alvo em relação a quem age (colunas e linhas); ausente = sem posição ou sem o tamanho da casa. */
  deslocamento?: Casa
  /** Construtor C3: a ficha do alvo e a de quem age na grade, inteiras (token grande), e para onde quem age olha; ausente = sem posição. */
  naGrade?: GradeDaMira
  /**
   * Pedido de 09/11 (a Bolha): a vida do alvo, para a mira da cura marcar os feridos e mostrar quanto falta.
   * U1: vem sempre que quem olha pode ver: o mestre e a Arena veem todos; o jogador, a dele e a dos aliados
   * jogadores (a regra do recorte: número de NPC não sai). Ausente = quem olha não vê.
   */
  vida?: VidaNaMira
}

/** A vida de um alvo na mira, nos pontos da ficha. */
export interface VidaNaMira {
  atual: number
  maximo: number
  /** B27: o Escudo de agora, só da ficha que quem olha tem; ausente = sem Escudo (ou não sabe). */
  escudo?: number
}

/** A cura num alvo da mira: o número, o "sem cura" do lado, ou `null` (quem olha não vê a vida, ou a conta não fecha). */
export type CuraNoAlvoDaMira = { tipo: 'cura'; valor: number } | { tipo: 'foraDoLado'; texto: string } | null

/** U1: o que cada entrada sabe de uma ficha antes de ela virar alvo da mira. */
export interface DadosDoAlvo {
  tokenId: string
  nome: string
  lado: AlvoNaMira['lado']
  /** Quem monta já sabe que caiu (a carta do recorte, `tokensCaidos`). Com a vida na mão, a vida em 0 também vale. */
  caiu?: boolean
  /** De pé com 0 de vida pela peça "De pé" (ou esperando a pergunta da queda): a vida em 0 não o derruba na mira. */
  segura?: boolean
  motivo?: string | null
  imagem?: string | null
  cor?: string | null
  /** Só quando quem olha pode ver. */
  vida?: VidaNaMira
  /** Rework das condições (D10): os selos do alvo (o nome basta: vale a de fábrica), para o "Não pode ser alvo". Ausente = não sei. */
  selos?: readonly SeloNaMira[]
  /** Kit magnético (lacuna 4): as etiquetas da ficha do alvo, com os itens equipados (`etiquetasDaFicha`). Ausente = não sei. */
  etiquetas?: readonly string[]
  /** L6 (PRO): o motivo do Provocar de quem age, quando este alvo não é quem provocou. */
  provocado?: string
  /** L4 (ACU 2): a Resiste que vale agora no alvo (`resistenciasDaFicha`). Ausente = não sei. */
  resistencias?: Partial<Record<CategoriaDoTeste, ResistenciaNoTeste>>
  /** B33: o que a ficha dele faz no dano (`danoDaFichaNaMira`). Ausente = nada, ou não sei. */
  daFicha?: DanoDaFichaNaMira
  /** B33: a forma que a carta mostra, sem a ficha na mão. */
  formaAVista?: string
  /** B33: o personagem que bate, para a marca que só o dono dela aproveita. Ausente = não sei. */
  quemBate?: string | null
  /** B33: a guarda que vale agora no golpe de quem bate (`guardaNoAlvo`). Ausente = nenhuma, ou não sei. */
  guarda?: CortesDoDano['guarda']
}

/** U1: o que a mira do recorte precisa para listar os alvos. */
export interface MiraDoRecorte {
  cartas: readonly CartaParaJogador[]
  /** A carta de quem age (a da vez, a do contra-ataque guardado, o dono do lembrete); `null` = ninguém age: o lado fica o do recorte. */
  quemAge: CartaParaJogador | null
  /** As fichas que quem olha tem inteiras: as dele e as dos aliados (na Arena, todas as cópias). É daqui que sai a vida. */
  personagens: readonly Personagem[]
  sistema: SistemaDeRpg | null
  nomeDe: (tokenId: string) => string
  imagemDe: (tokenId: string) => string | null
  /**
   * A vida que TODOS podem ver, por ficha (o site, onde a ficha é pública): entra só onde a ficha inteira e a carta não
   * trazem a vida. Não muda o lado de ninguém. Ausente = sem vida pública (a mesa por LAN).
   */
  vidaPublica?: (tokenId: string) => VidaNaMira | null
  /**
   * L4 (ACU 2, nº 9b): o combate das fichas de quem olha (`estado.meus`: na Arena, todas as cópias; na LAN, só as dele),
   * para a Resiste que vale agora no alvo (a Âncora com Carga 1 ou mais). Ausente = não sei.
   */
  combates?: readonly CombateParaJogador[]
}

/** U1: o que a mira sabe a mais ao abrir. */
export interface AberturaDaMira {
  /** A sugestão do app (a vez do NPC): `undefined` = sem sugestão (vale a regra); `null` = a sugestão é não marcar ninguém. */
  sugerido?: string | null
  /** Quem está na área, quando quem monta já calculou; ausente = a conta daqui (a grade, ou a casa de cada alvo). */
  daArea?: readonly string[]
  /** Para onde a área montada aponta; ausente = a frente de quem age (`direcaoDaAreaAoAbrir`). */
  direcao?: LadoDaMira
}

/** Construtor C3: onde o alvo e quem age estão na grade (a ficha inteira de cada um). */
export interface GradeDaMira {
  ficha: PegadaNaGrade
  deQuemAge: PegadaNaGrade
  /** Para onde quem age olha (a rotação do token); `null` = o mestre nunca deu frente. */
  frente: Direcao | null
  /**
   * Fase C do alcance: as paredes e a grade da conta das casas (`mapaDoAlcance`, do mapa que a tela
   * tem: o mestre, o inteiro; o jogador, o recorte). Ausente = sem parede (a Arena), só a distância.
   */
  mapa?: MapaDoAlcance
  /**
   * Fase E do alcance: os selos de quem age que mudam o alcance (Ofuscado, Mira Firme), na ordem da
   * carta, para a mira contar como o host (`alcanceComCondicoes`). Ausente = nenhum.
   */
  condicoes?: readonly SeloQueMudaOAlcance[]
}

/** Uma ficha do mapa como a ordem da mira a lê: a posição (px do mundo); sem posição, vai para o fim do lado dela. */
export interface FichaComPosicao extends Pick<Token, 'piso' | 'movimento' | 'naPonte'> {
  id: string
  x?: number
  y?: number
  /** Construtor C3: casas por lado (o token grande ocupa várias); ausente = 1. */
  size?: number
  /** Construtor C3: a rotação do token (graus, 0 = para cima), para a frente de quem age. */
  rotation?: number
}

/** Onde cada ficha está na grade e para onde olha, como a tela as tem. */
export interface PosicoesDaTela {
  pegadaDoToken: (tokenId: string) => PegadaNaGrade | null
  /** `null` = a ficha nunca ganhou frente (sem `rotation`) ou não está na tela. */
  frenteDoToken: (tokenId: string) => Direcao | null
}

/** O que a tela de quem joga sabe de um alvo para o "Só se" (o nome, os selos e, só com a barra à vista, a vida). */
export type AlvoDoSoSeNaTela = Pick<AlvoNoContexto, 'nome' | 'barraVisivel' | 'vida' | 'selos' | 'tipo'>

/** O que a mira escolheu, para a conferência do alcance. `direcao` `null` = a forma não olha para um lado escolhido. */
export interface EscolhaNoAlcance {
  marcados: readonly string[]
  direcao: LadoDaMira | null
  ponto: Casa | null
  centroId: string | null
}

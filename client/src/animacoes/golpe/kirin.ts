import type * as Three from 'three'
import type { CenaTransicao, CriarCena, KitDeSom, OpcoesDaCena, ThreeModule } from '../../transicoes/tipos'
import { semente } from '../../transicoes/texturas'
import { clamp01, easeInOutSine, easeOutCubic, span } from '../../transicoes/curvas'

/**
 * Bola de raio (antes, o Kirin): a cena avulsa de 14 s para o trailer, em `golpe/kirin`. Etapa A1 de 3 (17/11/2026):
 * o Kirin saiu da cena inteira e no lugar dele nasce uma BOLA MASSIVA DE ELETRICIDADE. Núcleo preto (silhueta preta por
 * dentro, o gosto aprovado), borda ciano pelo ângulo de visão, filamentos de plasma correndo na superfície e raios ciano
 * que convergem para ela enquanto cresce e chicoteiam para fora quando ela está carregada.
 *
 * Roteiro (os tempos do Kirin, `ROTEIRO_DO_KIRIN`): 0 a 3 s tempestade; 3,0 s o bolsão abre; 3,5 s uma faísca acende
 * onde ficava o olho; 3,6 a 7,0 s os raios convergem para o ponto e a bola cresce sem pausa, sugando os arcos (cada arco
 * que chega acende a borda: `pulso`). De 7 a 14 s, nesta etapa, um provisório que não quebra: a bola segura carregada
 * até 9,5 s (as rajadas do roteiro viram chicotes para fora), recua, cai em linha pelo eixo da coluna e o centro toca o
 * chão em 10,3 s. Dali em diante tudo segue como estava: branco que segura, impact frame, anel, cratera, céu abrindo,
 * preto em 14 s. A etapa A2 fez a carga máxima, os painéis de mangá e a queda de verdade; a A3, o som da bola (ignição,
 * arcos convergindo, zumbido e crepitar da carga no ritmo do pulso, sucção e whoosh da queda).
 *
 * Nomes na cena: malhas `fundo`, `relampagos`, `serras`, `faiscasDoBolsao`, `arcosDaBola`, `bola`, `veu`, `chuva` (nesta
 * ordem de desenho: a bola passa na frente das serras e os fiapos de nuvem passam na frente dela), mais as do impacto
 * (`coluna`, `ramosDaColuna`, `fumaca`, `anel`, `respingo`, `destrocos`, `branco`, grupo `impacto`) e o papel do impact
 * frame (`painel`, no grupo `paineis`). Uniforms da bola: `uCentro`, `uRaio`, `uCarga`, `uPulso`, `uFaisca`, `uBrilho`,
 * `uTempo`, `uSalto`, `uAlcance`. O céu é o mesmo e divide os MESMOS objetos de uniform entre fundo, fiapos e serras:
 * `uLuzes` (4 luzes de relâmpago: xy onde, z raio, w força), `uClarao` (a luz da bola nas nuvens), `uKirin` (xy centro
 * da luz, z alcance: o nome ficou, quem acende agora é a bola), `uBolsao` (xy centro, z raio, w abertura) e `uTempo`; os
 * fiapos têm `uRasgo`, que abre a partir do centro da bola.
 *
 * Segurança de clarão: relâmpago de céu é luz local que sobe em rampa (nunca num quadro só). Clarão de tela cheia tem de
 * entrar em `JANELAS_DE_CLARAO_DO_KIRIN`.
 *
 * Tudo é função pura de `t` (sementes fixas, nada criado por quadro, sem relógio). A cena só entrega `scene` e `camera`:
 * não há pós-processamento, o brilho é do shader. O campo do traço que o Kirin 3D arquivado usa mudou para
 * `_campoDoKirin.ts`.
 */

// ── Roteiro ──────────────────────────────────────────────────────────────────

/**
 * Roteiro em segundos, com TODAS as batidas dos 14 s (plano de 11/11/2026; os tempos ficaram quando a bola de raio
 * tomou o lugar do Kirin, 17/11/2026). `fim` é o do .json (o teste confere). Os nomes das batidas são os do Kirin
 * (o som e o Kirin 3D arquivado usam os mesmos): `olhosAcendem` é a faísca, `desenhoInicio` o nascer da bola.
 */
export const ROTEIRO_DO_KIRIN = {
  cortinaFim: 0.25,
  // 0,0 a 3,0 s · Tempestade: céu noturno, nuvens em camadas, chuva fina.
  tempestadeInicio: 0.0,
  nuvemAcende: 0.6,
  raioNaNuvem1: 1.4,
  raioNaNuvem2: 2.1,
  ramoNaSerra: 2.6,
  // 3,0 a 7,0 s · Formação: o bolsão abre, uma faísca acende e a bola cresce sem pausa, sugando arcos.
  bolsaoInicio: 3.0,
  olhosAcendem: 3.5,
  desenhoInicio: 3.6,
  desenhoFim: 5.0,
  cresceInicio: 3.5,
  cresceFim: 7.0,
  // 7,0 a 9,5 s · Carga máxima: a bola pulsa e crepita, arcos descem até as serras; 3 painéis de mangá (closes).
  rugidoInicio: 7.0,
  bocaAbre: 7.15,
  painel1: 7.3,
  painel2: 7.75,
  painel3: 8.2,
  rugidoFim: 9.5,
  // 9,5 a 11,5 s · Queda e impacto: recua, cai em linha pelo eixo da coluna de raio; branco que segura.
  recuoInicio: 9.5,
  mergulhoInicio: 9.8,
  impacto: 10.3,
  // O branco segura 0,55 s (33 quadros a 60 fps); dele sai o impact frame (3 quadros de silhueta + 4 de negativo) e só então o anel.
  brancoFim: 10.85,
  negativoFim: 10.958,
  anelInicio: 10.958,
  // 11,5 a 14,0 s · Céu abre: nuvens se dispersam, estrelas, cratera, some em preto.
  ceuAbreInicio: 11.5,
  estrelasInicio: 11.9,
  chuvaFim: 12.4,
  somePretoInicio: 13.2,
  fim: 14.0,
} as const
const R = ROTEIRO_DO_KIRIN

/** A coluna de raio do mergulho cai inclinada (etapa 3). */
export const INCLINACAO_DA_COLUNA_GRAUS = 15

// ── Medidas da vista ─────────────────────────────────────────────────────────

const FOV = 30
const TAN_MEIO_FOV = Math.tan((FOV * Math.PI) / 360)
/** Altura do mundo à vista na distância padrão. */
export const VISTA_ALTURA = 10
/** Em tela estreita a câmera recua até caber essa largura (a bola cheia inteira, com folga). */
export const VISTA_LARGURA = 12.6
const DISTANCIA_PADRAO = VISTA_ALTURA / 2 / TAN_MEIO_FOV

// ── Crepitar em degraus ──────────────────────────────────────────────────────

/** A eletricidade crepita em degraus, como os quadros do anime (20 por segundo). O Kirin 3D arquivado usa os mesmos. */
export const DEGRAU_DO_TREMOR_S = 0.05
/** Movimento reduzido: ainda crepita, mas devagar. */
export const DEGRAU_DO_TREMOR_REDUZIDO_S = 0.2
/** O brilho da bola pisca por degrau (±7%): pouco, porque a borda acesa é grande na tela. */
const PISCA_DA_BORDA = 0.14

/** Acaso determinístico de um número (0 a 1): o mesmo em toda execução. */
function acaso(n: number): number {
  const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453
  return s - Math.floor(s)
}

// ── Estado puro ──────────────────────────────────────────────────────────────

/** A bola de raio num instante (mundo: a vista padrão tem VISTA_ALTURA de altura). */
export interface BolaDeRaio {
  /** Raio da esfera (mundo). 0 = não há bola: antes de 3,6 s e do toque no chão em diante. */
  raio: number
  /** Centro (mundo). Fica no eixo da coluna de raio: a queda é em linha por ele. */
  centro: { x: number; y: number }
  /** Carga, 0 a 1: a força da borda, dos filamentos, do halo e da luz que ela joga nas nuvens. */
  carga: number
  /** Pulso, 0 a 1: a borda acende cada vez que um arco chega nela (a bola engole o arco). */
  pulso: number
  /** A faísca que acende em 3,5 s onde ficava o olho, 0 a 1 (some enquanto a bola cresce). */
  faisca: number
}

/** Os parâmetros da cena num instante. Tudo o que a GPU recebe sai daqui. */
export interface EstadoDoKirin {
  /** 0 = cena visível, 1 = tela preta. */
  fade: number
  /** A bola de raio (no lugar do Kirin). */
  bola: BolaDeRaio
  /** Degrau do crepitar (inteiro): troca a cada DEGRAU_DO_TREMOR_S. */
  degrau: number
  /** Brilho da bola neste degrau (1 = normal): pisca por degrau e junta luz no recuo. */
  brilho: number
  /** A luz da bola nas nuvens e nas serras (0 = apagada); na queda cresce com a coluna e depois do toque é a da cratera. */
  clarao: number
  /** Tremor de câmera (mundo). Movimento reduzido: sempre 0. */
  cameraX: number
  cameraY: number
  /** Tempo das nuvens e da chuva (s): o céu anda devagar. */
  nuvens: number
  /** A nuvem acesa por dentro antes de qualquer raio (luz 0 de LUZES_DO_CEU), 0 a 1. */
  nuvemAcesa: number
  /** A luz de cada relâmpago nas nuvens e nas serras (luzes 1, 2 e 3), 0 a 1. */
  relampago1: number
  relampago2: number
  relampagoDaSerra: number
  /** O bolsão escuro na nuvem: abertura (0 a 1) e raio em fração da altura da vista. O centro é o da bola. */
  bolsao: number
  raioDoBolsao: number
  /** Luz dos raios finos na beira do bolsão, 0 a 1. */
  bordaDoBolsao: number
  /** Fiapos de nuvem na frente da bola: 1 = fechados, 0 = abertos. */
  veu: number
  /** Raio do rasgo que abre nos fiapos a partir do centro da bola, em fração da altura da vista. */
  rasgo: number
  /** Força da chuva, 0 a 1. */
  chuva: number
  /** A luz das rajadas de chicotes da bola carregada nas nuvens e na borda das serras, 0 a 1 (sobe em rampa). */
  rajada: number
  /** Recuo antes da queda (a antecipação), 0 a 1, sem parar: a bola compacta, sobe pelo eixo, treme, acende e o céu em volta escurece. */
  recuo: number
  /** Painel de mangá em cena: índice em PAINEIS_DA_BOLA (-1 = nenhum) e fase (0 nenhuma, 1 quadro branco, 2 negativo). */
  painel: number
  faseDoPainel: number
  /** A luz na crista onde um arco que desce da bola toca a serra: dois focos (os arcos se alternam), x em mundo e força 0 a 1. */
  toqueAX: number
  toqueA: number
  toqueBX: number
  toqueB: number
  /** Os filamentos vivos da carga máxima, 0 a 1 (só perto da borda: o miolo segue preto). */
  fervura: number
  /** Na queda: a bola estica pelo eixo (fração do raio) e as speed lines correm em volta dela (0 a 1). Movimento reduzido: 0. */
  estica: number
  riscos: number
  /** Queda, 0 a 1: de `mergulhoInicio` ao toque no chão. */
  mergulho: number
  /** A coluna de raio que a bola deixa na queda: força (0 = não há), ponta (fração do eixo: 1 = chão, o toque) e largura (fração da largura cheia). */
  coluna: number
  pontaDaColuna: number
  larguraDaColuna: number
  /** O branco do impacto, 0 a 1: tela cheia enquanto segura. Movimento reduzido: um véu que sobe e desce devagar e nunca enche. */
  branco: number
  /** No fim do branco as serras e os destroços já se adivinham nele: alfa do vulto, 0 a 1. */
  vultoNoBranco: number
  /** Impact frame de mangá que sai do branco: 0 nenhum, 1 silhueta preta sobre branco, 2 negativo. Movimento reduzido: sempre 0. */
  faseDoImpacto: number
  /** Anel de choque: raio (fração da altura da vista) e força. */
  anel: number
  forcaDoAnel: number
  /** Tempo desde que os destroços saltaram (s); 0 antes. */
  destrocos: number
  /** A cratera aberta na crista, 0 a 1, e a brasa dela (a luz que deixa nas nuvens, na borda das serras, na fumaça e nos destroços). */
  cratera: number
  brasaDaCratera: number
  /** Fumaça subindo da cratera, 0 a 1. */
  fumaca: number
  /** Cobertura de nuvens, 1 a 0: fica em 1 até o céu abrir (11,5 s) e daí em diante só diminui. */
  nuvensNoCeu: number
  /** Estrelas no céu limpo, 0 a 1. */
  estrelas: number
}

type Curva = readonly (readonly [number, number])[]

/** Valor de uma curva de pontos (tempo, valor), suave de um ponto ao outro. Toda curva começa e acaba em 0; fora dela, 0. */
function curva(pontos: Curva, t: number): number {
  if (t <= pontos[0][0]) return 0
  for (let i = 1; i < pontos.length; i++) {
    if (t > pontos[i][0]) continue
    const [t0, v0] = pontos[i - 1]
    const [t1, v1] = pontos[i]
    const f = (t - t0) / (t1 - t0)
    return v0 + (v1 - v0) * f * f * (3 - 2 * f)
  }
  return 0
}

/**
 * A luz de um relâmpago na nuvem: sobe em 60 ms, falha, reacende e apaga. A subida em rampa é a segurança de clarão:
 * a luz é local e nunca cresce mais que ~42% por quadro a 60 fps, então a luma média da tela não salta.
 */
const LUZ_DO_RELAMPAGO: Curva = [
  [0, 0],
  [0.06, 1],
  [0.14, 0.5],
  [0.2, 0.92],
  [0.32, 0.42],
  [0.6, 0],
]
/** Movimento reduzido: a nuvem só clareia e escurece, devagar, sem falhar. */
const LUZ_DO_RELAMPAGO_SUAVE: Curva = [
  [0, 0],
  [0.28, 0.5],
  [0.85, 0],
]
/** A nuvem que acende por dentro (0,6 s): pulsa duas vezes, carregando, e entrega para o primeiro raio. */
const LUZ_DA_NUVEM_ACESA: Curva = [
  [0, 0],
  [0.16, 0.8],
  [0.34, 0.32],
  [0.5, 0.62],
  [0.66, 0.2],
  [0.8, 0.36],
  [1.0, 0],
]
const LUZ_DA_NUVEM_ACESA_SUAVE: Curva = [
  [0, 0],
  [0.4, 0.42],
  [1.0, 0],
]
/** O segundo raio reacende um instante antes de o ramo descer na serra, mais fraco. */
const REACENDE_ANTES_DO_RAMO_S = 0.02
const FORCA_DO_REACENDER = 0.6

/** O bolsão abre em meio segundo, com este raio (fração da altura), e depois cresce com a bola, mais devagar que ela. */
const ABERTURA_DO_BOLSAO_S = 0.5
const RAIO_DO_BOLSAO = 0.19
const CRESCE_DO_BOLSAO = 0.3
/** Os fiapos na frente da bola levam isto para abrir, a partir do nascimento dela; o rasgo começa deste tamanho (fração da altura). */
const ABERTURA_DO_VEU_S = 2.0
const RASGO_NA_FAISCA = 0.03
/** Com os fiapos abertos o rasgo passa da bola: em diâmetros dela. */
const RASGO_ALEM_DA_BOLA = 1.1

/**
 * Impact frame de mangá: o quadro branco e depois o negativo. Os tempos são os do padrão aprovado em
 * logo/mascara-caveira.ts: caem em quadros inteiros (3 brancos + 4 negativos a 60 fps), longe das bordas.
 */
export const PAINEL_BRANCO_S = 0.042
export const PAINEL_NEGATIVO_S = 0.066
const PAINEL_S = PAINEL_BRANCO_S + PAINEL_NEGATIVO_S

export type ParteDoPainel = 'nucleo' | 'serra' | 'bolaDeBaixo'
export interface PainelDaBola {
  quando: number
  /** O close: o núcleo preto rachado, a serra rachando sob os raios ou a bola enorme vista de baixo. */
  parte: ParteDoPainel
  /** Inclinação do quadrinho (rad). */
  inclina: number
}
/** Os 3 painéis da carga máxima (os tempos e a inclinação dos do Kirin): um close por vez, a 0,45 s um do outro. */
export const PAINEIS_DA_BOLA: readonly PainelDaBola[] = [
  { quando: R.painel1, parte: 'nucleo', inclina: 0.1 },
  { quando: R.painel2, parte: 'serra', inclina: -0.085 },
  { quando: R.painel3, parte: 'bolaDeBaixo', inclina: 0.065 },
]

/** O painel em cena em `t`: índice em PAINEIS_DA_BOLA (-1 = nenhum) e fase (0 nenhuma, 1 quadro branco, 2 negativo). Movimento reduzido: nunca. */
export function painelEm(t: number, reduzir: boolean): { indice: number; fase: 0 | 1 | 2 } {
  if (!reduzir) {
    for (let k = 0; k < PAINEIS_DA_BOLA.length; k++) {
      // 1e-6: o painel não pode depender do arredondamento de k/60 (7,3 s é o quadro 438).
      const desde = t - PAINEIS_DA_BOLA[k].quando + 1e-6
      if (desde >= 0 && desde < PAINEL_S) return { indice: k, fase: desde < PAINEL_BRANCO_S ? 1 : 2 }
    }
  }
  return { indice: -1, fase: 0 }
}

/**
 * As rajadas de raios radiais do rugido: quando e quantos raios. A primeira sai com a boca abrindo; cada painel
 * devolve a cena numa rajada (sem pausa morta entre as batidas).
 */
const RAJADAS_DO_RUGIDO: readonly (readonly [number, number])[] = [
  [R.bocaAbre + 0.03, 9],
  [R.painel1 + PAINEL_S + 0.012, 7],
  [7.58, 5],
  [R.painel2 + PAINEL_S + 0.012, 7],
  [8.03, 5],
  [R.painel3 + PAINEL_S + 0.012, 8],
  [8.52, 6],
  [8.72, 6],
  [8.92, 5],
  [9.1, 4],
]
const RAIOS_NA_MAIOR_RAJADA = 9
/** A luz de uma rajada nas nuvens e na borda das serras: sobe em 70 ms (em rampa: a luma média não salta), falha e apaga. */
const LUZ_DA_RAJADA: Curva = [
  [0, 0],
  [0.07, 1],
  [0.15, 0.55],
  [0.22, 0.85],
  [0.42, 0],
]
const LUZ_DA_RAJADA_SUAVE: Curva = [
  [0, 0],
  [0.25, 0.45],
  [0.7, 0],
]
/** Quanto a rajada soma à luz do Kirin nas nuvens e nas serras. */
const LUZ_DA_RAJADA_NAS_NUVENS = 0.55

// Mergulho, impacto e céu abrindo (9,5 a 14 s), etapa 3b.

/** Onde a coluna toca o chão (mundo): na crista do horizonte, à direita do meio (o eixo inclinado passa pelo Kirin recolhido). */
export const PONTO_DO_IMPACTO_DO_KIRIN = { x: 1.25, y: -3.6 } as const
const SENO_DA_COLUNA = Math.sin((INCLINACAO_DA_COLUNA_GRAUS * Math.PI) / 180)
const COSSENO_DA_COLUNA = Math.cos((INCLINACAO_DA_COLUNA_GRAUS * Math.PI) / 180)
/** O eixo da coluna vai do alto (dentro da nuvem, acima da vista) ao ponto de impacto: comprimento em mundo. */
const COMPRIMENTO_DA_COLUNA = 11
/** Meia largura da coluna cheia na base (mundo): a coluna inteira dá perto de um quarto da largura da tela. */
const MEIA_LARGURA_DA_COLUNA = 2.1
/** A ponta da coluna nasce dentro do Kirin (nesta fração do eixo) e acelera até o chão (expoente). */
const PONTA_NO_KIRIN = 0.5
const ACELERA_A_COLUNA = 2.4
/** No recuo a bola compacta isto (fração do raio) e sobe isto (fração da altura da vista); acende e as nuvens em volta perdem a luz dela. */
const ENCOLHE_NO_RECUO = 0.24
const SOBE_NO_RECUO = 0.09
const BRILHA_NO_RECUO = 0.3
const ESCURECE_NO_RECUO = 0.6
/** No mergulho a luz dele nas nuvens e nas serras cresce até isto (o horizonte acende antes do toque); a cratera começa daqui. */
const LUZ_DO_MERGULHO = 2.4
const LUZ_DA_CRATERA = 2.6
/** A câmera ronca com a coluna descendo e leva o tranco quando a cena volta do impact frame (mundo); o tranco decai neste tempo. */
const TREMOR_DA_CAMERA_NO_MERGULHO = 0.05
const TREMOR_DA_CAMERA_NO_IMPACTO = 0.2
const DECAI_O_TRANCO_S = 0.3
const TRANCO_S = 1.1
/**
 * Movimento reduzido: o branco é um véu que sobe e desce devagar e nunca enche a tela (a luma média não salta). Nasce
 * no recuo (etapa A2): somado à luz da coluna na queda, nascendo em 9,95 s ele subia 21% da luma em 1/6 s.
 */
const VEU_DO_IMPACTO_SUAVE: Curva = [
  [9.6, 0],
  [10.55, 0.55],
  [11.6, 0],
]
/** O vulto das serras aparece no branco neste tempo antes de ele acabar, até este alfa. */
const VULTO_S = 0.2
const VULTO_NO_BRANCO = 0.2
/** A coluna residual: da volta da cena em diante afina desta fração da largura cheia até sumir neste instante. */
const LARGURA_DA_COLUNA_RESIDUAL = 0.4
const COLUNA_SOME_S = 11.45
/** Anel de choque: abre até este raio (em alturas da vista: passa de todos os cantos) neste tempo. */
const RAIO_DO_ANEL = 1.9
const ANEL_S = 0.75
/** Os destroços saltam um pouco antes de o branco acabar (no impact frame já estão no ar) e voam este tempo. */
const DESTROCOS_SALTAM_S = R.brancoFim - 0.14
const VOO_DOS_DESTROCOS_S = 2.4
/** A cratera: meia largura e piso (mundo). Abre neste tempo a partir do toque (o branco esconde); a brasa decai e deixa um resto. */
const MEIA_LARGURA_DA_CRATERA = 1.25
const PISO_DA_CRATERA = -3.85
const CRATERA_ABRE_S = 0.25
const DECAI_A_BRASA_S = 0.75
const RESTO_DA_BRASA = 0.3
/** O céu acaba de abrir aqui (as nuvens se dispersam em anel a partir da coluna); as estrelas entram neste tempo. */
const CEU_ABERTO_S = 13.1
const ESTRELAS_ENTRAM_S = 1.0
/** Com o céu abrindo os fiapos da frente são empurrados para fora da tela: o rasgo deles cresce isto (alturas da vista). */
const ABRE_OS_FIAPOS = 2.4

/** O impact frame em `t`: 0 nenhum, 1 silhueta preta sobre branco, 2 negativo (os tempos do painel de mangá). Movimento reduzido: nunca. */
export function impactoEm(t: number, reduzir: boolean): 0 | 1 | 2 {
  if (reduzir) return 0
  // 1e-6: como no painel, não pode depender do arredondamento de k/60 (10,85 s é o quadro 651).
  const desde = t - R.brancoFim + 1e-6
  return desde >= 0 && desde < PAINEL_S ? (desde < PAINEL_BRANCO_S ? 1 : 2) : 0
}

/** Um ponto do eixo da coluna (mundo): `ao` vai de 0 (o alto) a 1 (o impacto); `lado` em mundo, para a direita. */
function noEixoDaColuna(ao: number, lado = 0): [number, number] {
  const s = (1 - ao) * COMPRIMENTO_DA_COLUNA
  return [PONTO_DO_IMPACTO_DO_KIRIN.x - SENO_DA_COLUNA * s + COSSENO_DA_COLUNA * lado, PONTO_DO_IMPACTO_DO_KIRIN.y + COSSENO_DA_COLUNA * s + SENO_DA_COLUNA * lado]
}

/** Quando a ponta da coluna passa por `ao` (fração do eixo). */
function pontaPassaEm(ao: number): number {
  return R.mergulhoInicio + (R.impacto - R.mergulhoInicio) * Math.pow(clamp01((ao - PONTA_NO_KIRIN) / (1 - PONTA_NO_KIRIN)), 1 / ACELERA_A_COLUNA)
}

/** A câmera ronca enquanto a bola cresce (mundo): cresce de 4,6 a 6,8 s e assenta quando ela chega ao tamanho cheio. */
const TREMOR_DA_CAMERA = 0.04
const RONCO_INICIO_S = 4.6
const RONCO_CHEIO_S = 6.8
/** Carregada (7,0 a 9,5 s) a câmera zune mais rápido, de leve, e mais forte em cada rajada (mundo). Provisório da etapa A1. */
const TREMOR_DA_CAMERA_NA_CARGA = 0.035

// ── A bola de raio ───────────────────────────────────────────────────────────

/** Onde ficava o olho do Kirin em 3,5 s (altura no mundo): a faísca acende ali, no eixo da coluna (o eixo passava pelo olho). */
const Y_DO_OLHO_DO_KIRIN = 0.7
/** O ponto do eixo da coluna (fração: 0 o alto, 1 o chão) onde a faísca acende e a bola cresce e segura. */
const AO_DA_BOLA = 1 - (Y_DO_OLHO_DO_KIRIN - PONTO_DO_IMPACTO_DO_KIRIN.y) / (COSSENO_DA_COLUNA * COMPRIMENTO_DA_COLUNA)
/** O raio (mundo) com que a bola nasce em 3,6 s e o dela cheia em 7,0 s: 66% da altura da vista de diâmetro (massiva, como o Kirin era). */
export const RAIO_DA_BOLA_NASCENDO = 0.035
export const RAIO_DA_BOLA_CHEIA = 3.3
/** A curva do crescimento: arranca da faísca (expoente da partida), corre no meio e só assenta no fim (expoente da chegada). Nunca para. */
const PARTIDA_DA_BOLA = 1.5
const CHEGADA_DA_BOLA = 1.8
/** A faísca acende em 80 ms (de uma vez, mas não num quadro só), estoura e assenta; some enquanto a bola cresce entre estes raios (mundo). */
const ACENDER_DA_FAISCA_S = 0.08
const ESTOURO_DA_FAISCA = 0.6
const ESTOURO_DA_FAISCA_S = 0.3
const FAISCA_SOME_DE = 0.25
const FAISCA_SOME_ATE = 1.1
/** Cada arco que chega acende a borda com este peso e o pulso decai neste tempo (s). */
const PESO_DO_PULSO = 0.45
const PULSO_DO_ARCO_S = 0.09
/** A carga parte daqui quando a faísca acende e chega a 1 com a bola cheia. */
const CARGA_NA_FAISCA = 0.25
/** A luz da bola nas nuvens parte desta fração e cresce com ela; acende neste tempo. */
const LUZ_NA_FAISCA = 0.3
const LUZ_ACENDE_S = 0.2
/** Na queda a bola se aperta até sobrar esta fração do raio (a energia junta na ponta do golpe). */
const ENCOLHE_NA_QUEDA = 0.55
/** No recuo ela sobe isto pelo eixo (fração do eixo). */
const SOBE_PELO_EIXO_NO_RECUO = (SOBE_NO_RECUO * VISTA_ALTURA) / COMPRIMENTO_DA_COLUNA

// Carga máxima, recuo e queda (7,0 a 10,3 s), etapa A2.

/** Carga máxima: a bola pulsa num ritmo que acelera, de 1,6 batida por segundo em 7,0 s a 3,2 em 9,5 s (sobe sem pausa até o recuo). */
const PULSO_DA_CARGA_HZ_INICIO = 1.6
const PULSO_DA_CARGA_HZ_FIM = 3.2
/** O pulso entra neste tempo a partir de 7,0 s: a bola acabou de chegar cheia, sem salto. */
const PULSO_DA_CARGA_ENTRA_S = 0.35
/** Entre duas batidas a carga cai até 1 menos isto (a borda e a luz no céu respiram); movimento reduzido: a metade. */
const VALE_DA_CARGA = 0.22
/** Entre duas batidas a bola se contrai esta fração do raio; ao longo da carga ela incha esta (junta energia). */
const RESPIRA_O_RAIO = 0.04
const INCHA_NA_CARGA = 0.04
/** Os filamentos ficam vivos neste tempo a partir de 7,0 s. */
const FERVURA_ENTRA_S = 0.4
/** No recuo a bola treme por degrau, até isto (mundo); o tremor cresce no primeiro quarto do recuo. */
const TREMOR_DO_RECUO = 0.07
/** Na queda a bola estica pelo eixo até esta fração do raio, e as speed lines entram neste tempo. */
const ESTICA_NA_QUEDA = 0.45
const RISCOS_ENTRAM_S = 0.25

/** A batida da carga em `t` (1 = pico) e a força do pulso: entra em 7,0 s, segura e apaga no recuo (fora disso, 0). */
function batidaDaCarga(t: number): { batida: number; forca: number } {
  const desde = Math.max(0, t - R.rugidoInicio)
  const carga = R.recuoInicio - R.rugidoInicio
  // A frequência sobe em reta: a fase é a integral dela.
  const voltas = PULSO_DA_CARGA_HZ_INICIO * desde + ((PULSO_DA_CARGA_HZ_FIM - PULSO_DA_CARGA_HZ_INICIO) * desde * desde) / (2 * carga)
  const batida = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * voltas), 2)
  const forca = easeOutCubic(span(t, R.rugidoInicio, R.rugidoInicio + PULSO_DA_CARGA_ENTRA_S)) * Math.pow(1 - span(t, R.recuoInicio, R.mergulhoInicio), 2)
  return { batida, forca }
}

/** O raio da bola (mundo) sem recuo nem queda: 0 até 3,6 s, cresce sem pausa até 7,0 s e daí segura. */
export function raioDaBolaEm(t: number): number {
  if (t < R.desenhoInicio) return 0
  const u = span(t, R.desenhoInicio, R.cresceFim)
  const f = 1 - Math.pow(1 - Math.pow(u, PARTIDA_DA_BOLA), CHEGADA_DA_BOLA)
  return RAIO_DA_BOLA_NASCENDO + (RAIO_DA_BOLA_CHEIA - RAIO_DA_BOLA_NASCENDO) * f
}

/** O raio do bolsão em `t` (fração da altura da vista): abre em meio segundo e cresce com a bola, mais devagar que ela. */
function raioDoBolsaoEm(t: number): number {
  const abertura = easeOutCubic(span(t, R.bolsaoInicio, R.bolsaoInicio + ABERTURA_DO_BOLSAO_S))
  return RAIO_DO_BOLSAO * (0.3 + 0.7 * abertura) + CRESCE_DO_BOLSAO * (raioDaBolaEm(t) / RAIO_DA_BOLA_CHEIA)
}

/** A borda acesa pelos arcos que acabaram de chegar (0 a 1): cada chegada soma um pulso que decai. */
function pulsoEm(t: number): number {
  let soma = 0
  for (const chegada of CHEGADAS_DOS_ARCOS) {
    const desde = t - chegada
    if (desde >= 0 && desde < 8 * PULSO_DO_ARCO_S) soma += PESO_DO_PULSO * Math.exp(-desde / PULSO_DO_ARCO_S)
  }
  return Math.min(1, soma)
}

export function estadoDoKirin(t: number, reduzir: boolean): EstadoDoKirin {
  const tt = Math.min(R.fim, Math.max(0, t))
  // 1e-6: o degrau não pode depender do arredondamento de k/60 ou k/30.
  const degrau = Math.floor(tt / (reduzir ? DEGRAU_DO_TREMOR_REDUZIDO_S : DEGRAU_DO_TREMOR_S) + 1e-6)
  const pisca = reduzir ? 0 : acaso(degrau * 7.13 + 1.7) - 0.5

  // A bola: a faísca acende em 3,5 s, a bola nasce em 3,6 s e cresce sem pausa até 7,0 s. Carregada (7,0 a 9,5 s) ela
  // pulsa num ritmo que acelera: a carga respira, o raio se contrai entre as batidas e incha devagar. No recuo (9,5 a
  // 9,8 s) ela compacta sem parar, sobe um pouco pelo eixo e treme por degrau; daí cai acelerando por ele e o centro toca
  // o chão em 10,3 s. Do toque em diante não há bola. Movimento reduzido: sem recuo, sem tremor e sem o raio respirando
  // (a bola inteira se mexendo é o movimento que se poupa); a carga respira pela metade.
  const recuando = span(tt, R.recuoInicio, R.mergulhoInicio)
  // O recuo anda de 1,4 a 0,6 vezes a velocidade média: nunca para (nem na emenda com a queda).
  const recuo = reduzir ? 0 : recuando * (1.4 - 0.4 * recuando)
  // A subida chega no alto com velocidade 0: a queda parte dali, do eixo.
  const sobe = reduzir ? 0 : 1 - (1 - recuando) * (1 - recuando)
  const cai = span(tt, R.mergulhoInicio, R.impacto)
  // 1e-6: o toque não pode depender do arredondamento de k/60 (10,3 s é o quadro 618).
  const noChao = tt >= R.impacto - 1e-6
  const cresceu = raioDaBolaEm(tt)
  const cheia = cresceu / RAIO_DA_BOLA_CHEIA
  const aoNoRecuo = AO_DA_BOLA - SOBE_PELO_EIXO_NO_RECUO * sobe
  const ao = noChao ? 1 : aoNoRecuo + (1 - aoNoRecuo) * Math.pow(cai, ACELERA_A_COLUNA)
  const [bolaX, bolaY] = noEixoDaColuna(ao)
  const treme = reduzir || tt <= R.recuoInicio || tt >= R.mergulhoInicio - 1e-6 ? 0 : TREMOR_DO_RECUO * span(recuando, 0, 0.25)
  const acesa = tt >= R.olhosAcendem - 1e-6 && !noChao
  const acende = easeOutCubic(span(tt, R.olhosAcendem, R.olhosAcendem + ACENDER_DA_FAISCA_S))
  const estouro = 1 + ESTOURO_DA_FAISCA * (1 - span(tt, R.olhosAcendem, R.olhosAcendem + ESTOURO_DA_FAISCA_S))
  const { batida, forca: pulsoDaCarga } = batidaDaCarga(tt)
  const vale = (reduzir ? 0.5 : 1) * VALE_DA_CARGA * (1 - batida) * pulsoDaCarga
  const incha = 1 + INCHA_NA_CARGA * easeInOutSine(span(tt, R.rugidoInicio, R.recuoInicio))
  const respira = reduzir ? 1 : 1 - RESPIRA_O_RAIO * (1 - batida) * pulsoDaCarga
  const bola: BolaDeRaio = {
    raio: noChao ? 0 : cresceu * incha * respira * (1 - ENCOLHE_NO_RECUO * recuo) * (1 - ENCOLHE_NA_QUEDA * cai),
    centro: { x: bolaX + treme * (2 * acaso(degrau * 9.31 + 0.7) - 1), y: bolaY + treme * (2 * acaso(degrau * 6.17 + 2.3) - 1) },
    carga: acesa ? (CARGA_NA_FAISCA + (1 - CARGA_NA_FAISCA) * Math.pow(cheia, 0.7)) * (1 - vale) : 0,
    pulso: acesa ? (reduzir ? 0.5 : 1) * pulsoEm(tt) : 0,
    faisca: acesa ? acende * estouro * (1 - easeInOutSine(span(cresceu, FAISCA_SOME_DE, FAISCA_SOME_ATE))) : 0,
  }

  // Céu: cada luz tem a sua curva; com movimento reduzido, só clareia e escurece.
  const luzDoRaio = reduzir ? LUZ_DO_RELAMPAGO_SUAVE : LUZ_DO_RELAMPAGO
  const abertura = easeOutCubic(span(tt, R.bolsaoInicio, R.bolsaoInicio + ABERTURA_DO_BOLSAO_S))
  // Os fiapos abrem depressa no começo: o rasgo chega antes dos arcos (senão eles nascem debaixo dos fiapos e leem cinza).
  const rasga = easeOutCubic(span(tt, R.desenhoInicio, R.desenhoInicio + ABERTURA_DO_VEU_S))
  // Carregada, cada rajada de chicotes acende o céu em rampa.
  let rajada = 0
  for (const [quando, quantos] of RAJADAS_DO_RUGIDO) rajada = Math.max(rajada, (quantos / RAIOS_NA_MAIOR_RAJADA) * curva(reduzir ? LUZ_DA_RAJADA_SUAVE : LUZ_DA_RAJADA, tt - quando))
  // As faíscas da beira do bolsão estalam por degrau.
  const estalo = reduzir ? 0.5 : 0.55 + 0.45 * acaso(degrau * 3.71 + 0.9)
  const luzDaBola = span(tt, R.olhosAcendem, R.olhosAcendem + LUZ_ACENDE_S) * (LUZ_NA_FAISCA + (1 - LUZ_NA_FAISCA) * cheia)

  // Câmera: ronca enquanto a bola chega, zune carregada, sacode na queda e leva o tranco do impacto (trechos que não se cruzam).
  const ronco = reduzir ? 0 : TREMOR_DA_CAMERA * span(tt, RONCO_INICIO_S, RONCO_CHEIO_S) * (1 - span(tt, RONCO_CHEIO_S, R.cresceFim))
  const zune = reduzir ? 0 : TREMOR_DA_CAMERA_NA_CARGA * (0.35 + 0.65 * rajada) * span(tt, R.cresceFim, R.cresceFim + 0.3) * (1 - span(tt, R.recuoInicio - 0.2, R.recuoInicio))
  const desdeAVolta = tt - R.negativoFim
  const tranco = reduzir || desdeAVolta < 0 ? 0 : TREMOR_DA_CAMERA_NO_IMPACTO * Math.exp(-desdeAVolta / DECAI_O_TRANCO_S) * (1 - span(desdeAVolta, 0, TRANCO_S))
  const sacode = Math.max(reduzir || noChao ? 0 : TREMOR_DA_CAMERA_NO_MERGULHO * cai * cai, tranco)
  const voltas = 2 * Math.PI * tt
  // Dois senos fora de compasso por eixo; amplitude 0 não soma nada (e o + 0 do fim tira o zero negativo).
  const onda = (amplitude: number, f1: number, f2: number, fase1: number, fase2: number) => (amplitude > 0 ? amplitude * (0.6 * Math.sin(voltas * f1 + fase1) + 0.4 * Math.sin(voltas * f2 + fase2)) : 0)

  // Do toque em diante, como a etapa 3b do Kirin deixou: branco que segura, impact frame, anel, cratera e céu abrindo.
  const noBranco = noChao && tt < R.brancoFim - 1e-6
  const ceuAberto = easeInOutSine(span(tt, R.ceuAbreInicio, CEU_ABERTO_S))
  // O bolsão de onde a bola saiu é o começo do céu limpo: apaga enquanto o anel abre a partir dele.
  const fechaOBolsao = 1 - span(tt, R.ceuAbreInicio, R.ceuAbreInicio + 0.6)
  // A brasa da cratera: cheia enquanto o branco segura, decai quando a cena volta e deixa um resto que some com o fim.
  const brasa = noChao ? Math.max(Math.exp(-Math.max(tt - R.negativoFim, 0) / DECAI_A_BRASA_S), RESTO_DA_BRASA) * (1 - 0.6 * span(tt, 12.5, 13.8)) : 0
  // Os arcos que descem até as serras se alternam entre dois focos de luz na crista; cada foco é o do arco mais aceso.
  const luzDoToque = reduzir ? LUZ_DA_RAJADA_SUAVE : LUZ_DA_RAJADA
  const toques = [
    { luz: 0, x: DESCIDAS_ATE_A_SERRA[0][1] },
    { luz: 0, x: DESCIDAS_ATE_A_SERRA[1][1] },
  ]
  DESCIDAS_ATE_A_SERRA.forEach(([quando, x], k) => {
    const luz = curva(luzDoToque, tt - quando - DESCIDA_CRESCE_S)
    if (luz > toques[k % 2].luz) toques[k % 2] = { luz, x }
  })
  const painel = painelEm(tt, reduzir)
  return {
    fade: Math.max(1 - easeOutCubic(span(tt, 0, R.cortinaFim)), easeInOutSine(span(tt, R.somePretoInicio, R.fim))),
    bola,
    degrau,
    brilho: (1 + PISCA_DA_BORDA * pisca) * (1 + BRILHA_NO_RECUO * recuo),
    // A luz da bola nas nuvens: cresce com ela, soma as rajadas, perde força no recuo (as nuvens em volta escurecem) e
    // cresce na queda (o horizonte acende antes do toque); depois do toque, é a brasa da cratera.
    clarao: noChao ? LUZ_DA_CRATERA * brasa : luzDaBola * (1 - 0.5 * vale) * (1 + LUZ_DA_RAJADA_NAS_NUVENS * rajada) * (1 - ESCURECE_NO_RECUO * recuo) + LUZ_DO_MERGULHO * cai * cai,
    cameraX: onda(ronco, 8.3, 13.7, 1.3, 4.1) + onda(zune, 11.3, 17.9, 0.7, 2.9) + onda(sacode, 12.1, 18.7, 0.5, 2.2) + 0,
    cameraY: onda(ronco, 9.1, 14.9, 2.6, 0.4) + onda(zune, 12.7, 19.3, 3.4, 1.1) + onda(sacode, 13.3, 20.9, 2.9, 0.8) + 0,
    nuvens: tt,
    nuvemAcesa: curva(reduzir ? LUZ_DA_NUVEM_ACESA_SUAVE : LUZ_DA_NUVEM_ACESA, tt - R.nuvemAcende),
    relampago1: curva(luzDoRaio, tt - R.raioNaNuvem1),
    relampago2: Math.max(curva(luzDoRaio, tt - R.raioNaNuvem2), FORCA_DO_REACENDER * curva(luzDoRaio, tt - (R.ramoNaSerra - REACENDE_ANTES_DO_RAMO_S))),
    relampagoDaSerra: curva(luzDoRaio, tt - R.ramoNaSerra),
    bolsao: abertura * fechaOBolsao,
    raioDoBolsao: raioDoBolsaoEm(tt),
    // As faíscas da beira rareiam quando a bola já tomou o céu.
    bordaDoBolsao: abertura * estalo * (1 - 0.65 * span(tt, R.desenhoFim, R.cresceFim)) * fechaOBolsao,
    veu: 1 - rasga,
    rasgo: RASGO_NA_FAISCA + ((2 * cresceu * RASGO_ALEM_DA_BOLA) / VISTA_ALTURA + 0.1) * rasga + ABRE_OS_FIAPOS * ceuAberto,
    chuva: 1 - easeInOutSine(span(tt, R.ceuAbreInicio, R.chuvaFim)),
    rajada,
    recuo,
    painel: painel.indice,
    faseDoPainel: painel.fase,
    toqueAX: toques[0].x,
    toqueA: toques[0].luz,
    toqueBX: toques[1].x,
    toqueB: toques[1].luz,
    // + 0: easeInOutSine(0) devolve zero negativo.
    fervura: acesa ? easeInOutSine(span(tt, R.rugidoInicio, R.rugidoInicio + FERVURA_ENTRA_S)) + 0 : 0,
    estica: reduzir || noChao ? 0 : ESTICA_NA_QUEDA * Math.pow(cai, 1.5),
    riscos: reduzir || noChao ? 0 : easeOutCubic(span(tt, R.mergulhoInicio, R.mergulhoInicio + RISCOS_ENTRAM_S)),
    mergulho: cai,
    // Na queda a coluna acende do alto da nuvem até a bola (a ponta é o centro dela) e engrossa; depois do toque afina,
    // falha por degrau e some.
    coluna: tt < R.mergulhoInicio ? 0 : noChao ? (1 - span(tt, COLUNA_SOME_S - 0.15, COLUNA_SOME_S)) * (reduzir ? 1 : 0.82 + 0.18 * acaso(degrau * 4.3 + 1.1)) : span(tt, R.mergulhoInicio, R.mergulhoInicio + 0.08),
    pontaDaColuna: ao,
    larguraDaColuna: noChao
      ? Math.max(0.04, 1 - (1 - LARGURA_DA_COLUNA_RESIDUAL) * easeOutCubic(span(tt, R.impacto, R.negativoFim)) - (LARGURA_DA_COLUNA_RESIDUAL - 0.04) * easeOutCubic(span(tt, R.negativoFim, COLUNA_SOME_S)))
      : 0.1 + 0.9 * Math.pow(cai, 1.5),
    branco: reduzir ? curva(VEU_DO_IMPACTO_SUAVE, tt) : noBranco ? 1 : 0,
    vultoNoBranco: !reduzir && noBranco ? VULTO_NO_BRANCO * span(tt, R.brancoFim - VULTO_S, R.brancoFim) : 0,
    faseDoImpacto: impactoEm(tt, reduzir),
    anel: RAIO_DO_ANEL * easeOutCubic(span(tt, R.anelInicio, R.anelInicio + ANEL_S)),
    forcaDoAnel: tt < R.anelInicio - 1e-6 ? 0 : Math.pow(1 - span(tt, R.anelInicio + 0.1, R.anelInicio + ANEL_S), 1.5),
    destrocos: Math.max(0, tt - DESTROCOS_SALTAM_S),
    cratera: span(tt, R.impacto, R.impacto + CRATERA_ABRE_S),
    brasaDaCratera: brasa,
    fumaca: easeOutCubic(span(tt, R.negativoFim, R.negativoFim + 1.4)),
    nuvensNoCeu: 1 - ceuAberto,
    estrelas: easeOutCubic(span(tt, R.estrelasInicio, R.estrelasInicio + ESTRELAS_ENTRAM_S)),
  }
}

// ── Céu de tempestade ────────────────────────────────────────────────────────

/** A linha (mundo) onde o teto de nuvens encontra o horizonte. As serras ficam na frente dela. */
const HORIZONTE_Y = -4.0
/** Do horizonte ao alto da vista padrão. */
const TETO_DO_CEU = VISTA_ALTURA / 2 - HORIZONTE_Y

/** Uma luz de relâmpago dentro da nuvem (mundo). As nuvens, os fiapos e as serras recebem as quatro; a do Kirin vai à parte. */
export interface LuzDoCeu {
  x: number
  y: number
  raio: number
}

export const LUZES_DO_CEU: readonly LuzDoCeu[] = [
  // 0: a nuvem que acende por dentro (0,6 s), onde o primeiro raio vai nascer.
  { x: -3.5, y: 2.35, raio: 2.0 },
  // 1: o primeiro raio na nuvem (1,4 s).
  { x: -3.4, y: 2.4, raio: 2.5 },
  // 2: o segundo (2,1 s), do outro lado; reacende quando o ramo desce.
  { x: 4.2, y: 2.8, raio: 2.7 },
  // 3: o pé do ramo que desce atrás da serra distante (2,6 s).
  { x: 6.3, y: -2.6, raio: 2.3 },
]

/**
 * Janelas de clarão de TELA CHEIA (a luma média mudando mais de 20%), em segundos. Regra: no máximo 3 em qualquer
 * janela de 1 s e pelo menos 0,34 s entre o começo de uma e o da outra. Fora delas a luma média não pode saltar mais
 * de 7,65 (em 255) de um quadro para o outro a 60 fps: é o que os testes e a medida final conferem.
 * De 0 a 7 s não há nenhuma: relâmpago de céu é luz local em rampa. No rugido, cada painel de mangá é uma janela
 * (quadro branco + negativo); os raios radiais são luz local. A etapa 3b (impacto) acrescenta a dela aqui.
 */
export interface JanelaDeClarao {
  inicio: number
  fim: number
}
/** A janela do toque começa um quadro antes dele (a coluna acaba de chegar) e a do impact frame cobre a volta da cena. */
const ANTES_DO_TOQUE_S = 0.02
const BRANCO_ENTRA_S = 0.05
const VOLTA_DA_CENA_S = 0.06
/**
 * Os 3 painéis da carga máxima (quadro branco e negativo) e as 2 do impacto: o branco que entra seco no toque (10,3 s)
 * e, 0,55 s depois, o impact frame que sai dele (silhueta, negativo e a volta da cena). Entre uma e outra o branco só segura.
 */
export const JANELAS_DE_CLARAO_DO_KIRIN: readonly JanelaDeClarao[] = [
  ...PAINEIS_DA_BOLA.map((p) => ({ inicio: p.quando, fim: p.quando + PAINEL_S })),
  { inicio: R.impacto - ANTES_DO_TOQUE_S, fim: R.impacto + BRANCO_ENTRA_S },
  { inicio: R.brancoFim, fim: R.negativoFim + VOLTA_DA_CENA_S },
]

/** As janelas que valem: com movimento reduzido não há painel, branco seco nem impact frame, então nenhuma. */
export function janelasDeClarao(reduzir: boolean): readonly JanelaDeClarao[] {
  return reduzir ? [] : JANELAS_DE_CLARAO_DO_KIRIN
}

/** Um relâmpago do céu: um caminho em zigue-zague que nasce, estala e apaga. */
export interface RelampagoDoCeu {
  /** O caminho (x, y seguidos): unidades do mundo; nas faíscas do bolsão, unidades do bolsão (raio 1). */
  pontos: number[]
  inicio: number
  vida: number
  /** Quanto a ponta leva da origem ao fim (s). */
  cresce: number
  /** Meia largura da tira (com o halo), em unidades do mundo. */
  largura: number
  semente: number
}

/** Quebra um segmento em zigue-zague pelo ponto médio: cada nível dobra os pontos e encolhe o desvio (em fração do pedaço). */
function ziguezague(rnd: () => number, ax: number, ay: number, bx: number, by: number, desvio: number, niveis: number): number[] {
  let pontos = [ax, ay, bx, by]
  let d = desvio
  for (let nivel = 0; nivel < niveis; nivel++) {
    const novos: number[] = []
    for (let i = 0; i + 3 < pontos.length; i += 2) {
      const dx = pontos[i + 2] - pontos[i]
      const dy = pontos[i + 3] - pontos[i + 1]
      const ao = 0.35 + rnd() * 0.3
      const lado = (rnd() * 2 - 1) * d
      novos.push(pontos[i], pontos[i + 1], pontos[i] + dx * ao - dy * lado, pontos[i + 1] + dy * ao + dx * lado)
    }
    novos.push(pontos[pontos.length - 2], pontos[pontos.length - 1])
    pontos = novos
    d *= 0.62
  }
  return pontos
}

const VIDA_DO_RELAMPAGO_S = 0.56
/** O raio na nuvem é fino e quase horizontal: pouco desvio. O que desce e os galhos quebram mais. */
const DESVIO_DO_RAIO_NA_NUVEM = 0.11
const DESVIO_DO_GALHO = 0.22

/** Os relâmpagos da tempestade (0 a 3 s), por semente: dois raios finos na nuvem, que depois ramificam, e o ramo na serra. */
function roteiroDosRelampagos(): RelampagoDoCeu[] {
  const rnd = semente(2611)
  const lista: RelampagoDoCeu[] = []
  /** Galhos que saem de um caminho, para baixo, um instante depois dele ("depois ramificam"). */
  const galhos = (tronco: number[], quando: number, quantos: number, comprimento: number, largura: number) => {
    const n = tronco.length / 2
    for (let g = 0; g < quantos; g++) {
      const k = Math.min(n - 2, Math.max(1, Math.floor(((g + 0.2 + rnd() * 0.6) / quantos) * n)))
      const ox = tronco[2 * k]
      const oy = tronco[2 * k + 1]
      const angulo = -Math.PI / 2 + (rnd() * 2 - 1) * 0.8
      const c = comprimento * (0.55 + rnd() * 0.9)
      const atraso = 0.08 + rnd() * 0.1
      const galho = ziguezague(rnd, ox, oy, ox + Math.cos(angulo) * c, oy + Math.sin(angulo) * c * 0.75, DESVIO_DO_GALHO, 3)
      lista.push({ pontos: galho, inicio: quando + atraso, vida: VIDA_DO_RELAMPAGO_S - atraso, cresce: 0.05, largura: largura * 0.72, semente: rnd() })
      if (rnd() < 0.55) {
        const m = 2 * (2 + Math.floor(rnd() * 4))
        const virada = angulo + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5)
        const c2 = c * (0.35 + rnd() * 0.3)
        const ramo = ziguezague(rnd, galho[m], galho[m + 1], galho[m] + Math.cos(virada) * c2, galho[m + 1] + Math.sin(virada) * c2 * 0.75, DESVIO_DO_GALHO, 2)
        lista.push({ pontos: ramo, inicio: quando + atraso + 0.05, vida: VIDA_DO_RELAMPAGO_S - atraso - 0.05, cresce: 0.04, largura: largura * 0.55, semente: rnd() })
      }
    }
  }
  // 1,4 s: fino e horizontal dentro da nuvem (ref-06).
  const primeiro = ziguezague(rnd, -5.7, 2.62, -1.25, 2.2, DESVIO_DO_RAIO_NA_NUVEM, 5)
  lista.push({ pontos: primeiro, inicio: R.raioNaNuvem1, vida: VIDA_DO_RELAMPAGO_S, cresce: 0.08, largura: 0.085, semente: rnd() })
  galhos(primeiro, R.raioNaNuvem1, 3, 1.0, 0.085)
  // 2,1 s: outro, maior, do outro lado; ramifica mais.
  const segundo = ziguezague(rnd, 1.5, 3.1, 7.0, 2.5, DESVIO_DO_RAIO_NA_NUVEM, 5)
  lista.push({ pontos: segundo, inicio: R.raioNaNuvem2, vida: VIDA_DO_RELAMPAGO_S, cresce: 0.08, largura: 0.095, semente: rnd() })
  galhos(segundo, R.raioNaNuvem2, 4, 1.25, 0.095)
  // 2,6 s: o segundo reacende e um ramo desce dele até atrás da serra distante (a serra cobre o pé; a borda dela acende).
  lista.push({ pontos: segundo, inicio: R.ramoNaSerra - REACENDE_ANTES_DO_RAMO_S, vida: 0.4, cresce: 0.03, largura: 0.08, semente: rnd() })
  const saida = 2 * Math.floor((segundo.length / 2) * 0.62)
  const pe = LUZES_DO_CEU[3]
  const ramo = ziguezague(rnd, segundo[saida], segundo[saida + 1], pe.x, HORIZONTE_Y - 0.5, 0.13, 5)
  lista.push({ pontos: ramo, inicio: R.ramoNaSerra, vida: VIDA_DO_RELAMPAGO_S, cresce: 0.1, largura: 0.12, semente: rnd() })
  galhos(ramo, R.ramoNaSerra, 3, 0.9, 0.1)
  return lista
}

export const RELAMPAGOS_DO_CEU: readonly RelampagoDoCeu[] = roteiroDosRelampagos()

/** O bolsão é uma oval deitada: meio eixo horizontal e vertical, em raios dele. A beira segue o relevo da nuvem. */
const OVAL_DO_BOLSAO: readonly [number, number] = [1.35, 0.9]

/**
 * Os raios finos na beira do bolsão (ref-07), em unidades do bolsão: cada um corre um arco da beira e some em
 * 120 a 260 ms; um em cada três escapa num fio para o lado. A malha cresce com o bolsão; a espessura não.
 */
function roteiroDasFaiscasDoBolsao(): RelampagoDoCeu[] {
  const rnd = semente(3307)
  const lista: RelampagoDoCeu[] = []
  const PONTOS_DO_ARCO = 18
  let quando = R.bolsaoInicio - 0.02
  while (quando < R.cresceFim) {
    const de = rnd() * 2 * Math.PI
    const arco = (0.3 + rnd() * 0.7) * (rnd() < 0.5 ? -1 : 1)
    const pontos: number[] = []
    for (let i = 0; i <= PONTOS_DO_ARCO; i++) {
      const a = de + (arco * i) / PONTOS_DO_ARCO
      const raio = 0.98 + (rnd() - 0.5) * 0.12
      pontos.push(Math.cos(a) * OVAL_DO_BOLSAO[0] * raio, Math.sin(a) * OVAL_DO_BOLSAO[1] * raio)
    }
    if (rnd() < 0.35) {
      // O fio que escapa: sai da ponta do arco para fora, quase deitado.
      const x = pontos[pontos.length - 2]
      const y = pontos[pontos.length - 1]
      const lado = x < 0 ? -1 : 1
      const fio = ziguezague(rnd, x, y, x + lado * (0.3 + rnd() * 0.6), y + (rnd() - 0.5) * 0.3, DESVIO_DO_GALHO, 2)
      pontos.push(...fio.slice(2))
    }
    lista.push({ pontos, inicio: quando, vida: 0.12 + rnd() * 0.14, cresce: 0.05, largura: 0.05 + rnd() * 0.03, semente: rnd() })
    // Estalam juntas quando o bolsão abre e rareiam quando o Kirin já tomou o céu.
    quando += 0.035 + rnd() * 0.05 + 0.07 * span(quando, R.desenhoFim, R.cresceFim)
  }
  return lista
}

export const FAISCAS_DO_BOLSAO: readonly RelampagoDoCeu[] = roteiroDasFaiscasDoBolsao()

/** Os arcos vêm de toda volta da bola, mas a tela é larga: o leque dos que convergem é achatado na vertical. */
const ACHATA_OS_ARCOS = 0.8
/** Entre um arco que converge e o próximo: este intervalo com a bola nascendo e aquele com ela cheia (s), mais um acaso de até ACASO_DO_INTERVALO_S. */
const INTERVALO_DOS_ARCOS_S = 0.15
const INTERVALO_DOS_ARCOS_CHEIA_S = 0.05
const ACASO_DO_INTERVALO_S = 0.04
/** Os chicotes para fora começam aqui (a bola já é grande); carregada, o crepitar solto entre as rajadas sai neste intervalo médio (s). */
const CHICOTES_DESDE_S = 5.4
const CREPITAR_DA_CARGA_S = 0.16

/**
 * Os arcos da bola, em mundo a partir do centro dela (a malha anda com a bola), por semente. Ficam ATRÁS da bola: o
 * núcleo preto tapa o pedaço que entraria nela.
 *  - Os que convergem (3,6 a 7,0 s): nascem longe, na beira do bolsão, e a ponta corre PARA a bola (o caminho vai de
 *    fora para dentro). Ficam mais juntos e mais grossos conforme ela cresce; a chegada de cada um vai para
 *    `CHEGADAS_DOS_ARCOS` (a borda acende: `pulso`). Um em três ganha um galho que cai junto.
 *  - Os chicotes: saem da borda para fora e viram para o lado. Poucos no fim da formação, uma leva em cada rajada do
 *    roteiro (7,2 a 9,1 s) e um crepitar solto entre elas, até o recuo.
 */
function roteiroDosArcosDaBola(): { arcos: RelampagoDoCeu[]; chegadas: number[] } {
  const rnd = semente(5179)
  const arcos: RelampagoDoCeu[] = []
  const chegadas: number[] = []
  let quando = R.desenhoInicio + 0.01
  while (quando < R.cresceFim - 0.1) {
    const cresce = 0.06 + rnd() * 0.05
    const raio = raioDaBolaEm(quando + cresce)
    const cheia = raio / RAIO_DA_BOLA_CHEIA
    const angulo = rnd() * 2 * Math.PI
    const cx = Math.cos(angulo)
    const cy = Math.sin(angulo) * ACHATA_OS_ARCOS
    const de = Math.max(raio * 1.4 + 1.0, raioDoBolsaoEm(quando) * VISTA_ALTURA * (0.75 + rnd() * 0.5))
    const ate = raio * 0.7
    const tronco = ziguezague(rnd, cx * de, cy * de, cx * ate, cy * ate, 0.2, 4)
    const largura = 0.08 + 0.18 * cheia + rnd() * 0.05
    arcos.push({ pontos: tronco, inicio: quando, vida: cresce + 0.08 + rnd() * 0.1, cresce, largura, semente: rnd() })
    chegadas.push(quando + cresce)
    if (rnd() < 0.35) {
      // O galho sai do primeiro terço do tronco: fora da bola, onde se vê (do meio para dentro o núcleo o tapa).
      const k = 2 * (2 + Math.floor(rnd() * 4))
      const virada = angulo + (rnd() < 0.5 ? -1 : 1) * (0.25 + rnd() * 0.35)
      const galho = ziguezague(rnd, tronco[k], tronco[k + 1], Math.cos(virada) * ate, Math.sin(virada) * ate * ACHATA_OS_ARCOS, 0.24, 3)
      const atraso = (k / tronco.length) * cresce
      arcos.push({ pontos: galho, inicio: quando + atraso, vida: cresce + 0.05, cresce: cresce * 0.8, largura: largura * 0.6, semente: rnd() })
    }
    quando += INTERVALO_DOS_ARCOS_S + (INTERVALO_DOS_ARCOS_CHEIA_S - INTERVALO_DOS_ARCOS_S) * Math.sqrt(cheia) + rnd() * ACASO_DO_INTERVALO_S
  }
  // Um chicote: sai de dentro da borda (o núcleo tapa o começo), corre para fora e vira para o lado em dois trechos.
  const chicote = (quando: number, forca: number) => {
    const raio = raioDaBolaEm(quando)
    const angulo = rnd() * 2 * Math.PI
    const vira = (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.7)
    const comprimento = raio * (0.35 + rnd() * 0.5) * (0.6 + 0.4 * forca) + 0.4
    const ax = Math.cos(angulo) * raio * 0.94
    const ay = Math.sin(angulo) * raio * 0.94
    const mx = ax + Math.cos(angulo + vira * 0.35) * comprimento * 0.55
    const my = ay + Math.sin(angulo + vira * 0.35) * comprimento * 0.55
    const fx = mx + Math.cos(angulo + vira) * comprimento * 0.5
    const fy = my + Math.sin(angulo + vira) * comprimento * 0.5
    const pontos = [...ziguezague(rnd, ax, ay, mx, my, 0.22, 3), ...ziguezague(rnd, mx, my, fx, fy, 0.26, 3).slice(2)]
    arcos.push({ pontos, inicio: quando, vida: 0.12 + rnd() * 0.12, cresce: 0.05 + rnd() * 0.03, largura: 0.12 + 0.18 * forca, semente: rnd() })
  }
  for (let q = CHICOTES_DESDE_S; q < R.cresceFim; q += 0.3 - 0.16 * span(q, CHICOTES_DESDE_S, R.cresceFim) + rnd() * 0.08) chicote(q, 0.45)
  // Carregada: uma leva em cada rajada (espalhada em 70 ms: a luz sobe em rampa) e o crepitar solto entre elas.
  for (const [quando, quantos] of RAJADAS_DO_RUGIDO) for (let i = 0; i < quantos; i++) chicote(quando + rnd() * 0.07, quantos / RAIOS_NA_MAIOR_RAJADA)
  // O último chicote apaga antes do recuo (vive até 0,24 s): a malha dos arcos sai de cena em 9,5 s.
  for (let q = R.cresceFim; q < R.recuoInicio - 0.25; q += CREPITAR_DA_CARGA_S * (0.6 + 0.8 * rnd())) chicote(q, 0.35)
  return { arcos, chegadas }
}

const ROTEIRO_DOS_ARCOS = roteiroDosArcosDaBola()
export const ARCOS_DA_BOLA: readonly RelampagoDoCeu[] = ROTEIRO_DOS_ARCOS.arcos
/** Quando a ponta de cada arco que converge chega na bola (s), em ordem de tempo. */
export const CHEGADAS_DOS_ARCOS: readonly number[] = ROTEIRO_DOS_ARCOS.chegadas

/**
 * O crepitar da bola carregada (7,0 a 9,5 s), em mundo a partir do centro dela: arcos curtos que correm pela beira
 * (entre 0,88 e 0,98 do raio cheio), um em três com uma ponta que escapa para fora. Ficam NA FRENTE da bola, mas só na
 * beira: o miolo segue preto.
 */
function roteiroDoCrepitar(): RelampagoDoCeu[] {
  const rnd = semente(7411)
  const lista: RelampagoDoCeu[] = []
  const PONTOS_DO_ARCO = 9
  for (let quando = R.rugidoInicio + 0.02; quando < R.recuoInicio - 0.2; quando += 0.045 + rnd() * 0.05) {
    const de = rnd() * 2 * Math.PI
    const arco = (0.16 + rnd() * 0.3) * (rnd() < 0.5 ? -1 : 1)
    const pontos: number[] = []
    for (let i = 0; i <= PONTOS_DO_ARCO; i++) {
      const a = de + (arco * i) / PONTOS_DO_ARCO
      const r = RAIO_DA_BOLA_CHEIA * (0.93 + (rnd() - 0.5) * 0.1)
      pontos.push(Math.cos(a) * r, Math.sin(a) * r)
    }
    if (rnd() < 0.33) {
      const a = de + arco * 1.3
      const fio = ziguezague(rnd, pontos[pontos.length - 2], pontos[pontos.length - 1], Math.cos(a) * RAIO_DA_BOLA_CHEIA * 1.13, Math.sin(a) * RAIO_DA_BOLA_CHEIA * 1.13, 0.2, 2)
      pontos.push(...fio.slice(2))
    }
    lista.push({ pontos, inicio: quando, vida: 0.07 + rnd() * 0.09, cresce: 0.03, largura: 0.05 + rnd() * 0.04, semente: rnd() })
  }
  return lista
}

export const ARCOS_NA_SUPERFICIE: readonly RelampagoDoCeu[] = roteiroDoCrepitar()

/**
 * Os arcos que descem da bola carregada até as serras: quando nascem e onde o pé deles cai (x, mundo), um lado de cada
 * vez. O primeiro sai logo com a carga; os outros devolvem a cena depois de cada painel e seguem até o recuo.
 */
const DESCIDAS_ATE_A_SERRA: readonly (readonly [number, number])[] = [
  [7.04, -5.6],
  [7.44, 5.3],
  [7.88, -3.8],
  [8.33, 6.5],
  [8.76, -6.9],
  [9.14, 3.4],
]
/** A ponta corre da bola até atrás da crista neste tempo; o pé fica abaixo da crista mais baixa (a serra o tapa). */
const DESCIDA_CRESCE_S = 0.07
const PE_DA_DESCIDA_Y = -4.4
const VIDA_DA_DESCIDA_S = 0.34
/** A luz do toque na crista: nesta altura (mundo), com este alcance. */
const ALTURA_DO_TOQUE = -3.3
const ALCANCE_DO_TOQUE = 1.7

/**
 * Os arcos que descem até as serras (mundo), ATRÁS delas: nascem dentro da bola (o núcleo tapa o começo), descem em
 * zigue-zague e somem atrás da crista, que acende onde eles tocam (`toqueA`, `toqueB`). Cada tronco ganha dois galhos.
 */
function roteiroDasDescidas(): { troncos: RelampagoDoCeu[]; galhos: RelampagoDoCeu[] } {
  const rnd = semente(8123)
  const troncos: RelampagoDoCeu[] = []
  const galhos: RelampagoDoCeu[] = []
  const [cx, cy] = noEixoDaColuna(AO_DA_BOLA)
  for (const [quando, x] of DESCIDAS_ATE_A_SERRA) {
    const dx = x - cx
    const dy = PE_DA_DESCIDA_Y - cy
    const d = Math.hypot(dx, dy)
    const tronco = ziguezague(rnd, cx + (dx / d) * RAIO_DA_BOLA_CHEIA * 0.85, cy + (dy / d) * RAIO_DA_BOLA_CHEIA * 0.85, x, PE_DA_DESCIDA_Y, 0.16, 5)
    troncos.push({ pontos: tronco, inicio: quando, vida: VIDA_DA_DESCIDA_S, cresce: DESCIDA_CRESCE_S, largura: 0.15, semente: rnd() })
    for (let g = 0; g < 2; g++) {
      const k = 2 * Math.floor((tronco.length / 2) * (0.45 + 0.25 * g + rnd() * 0.12))
      const lado = rnd() < 0.5 ? -1 : 1
      const galho = ziguezague(rnd, tronco[k], tronco[k + 1], tronco[k] + lado * (0.5 + rnd() * 0.8), tronco[k + 1] - (0.4 + rnd() * 0.7), 0.24, 3)
      const atraso = (k / tronco.length) * DESCIDA_CRESCE_S
      galhos.push({ pontos: galho, inicio: quando + atraso, vida: VIDA_DA_DESCIDA_S - atraso, cresce: 0.04, largura: 0.09, semente: rnd() })
    }
  }
  return { troncos, galhos }
}

const DESCIDAS = roteiroDasDescidas()
/** Os troncos dos arcos que descem até as serras (os galhos só vão para a malha). */
export const ARCOS_ATE_A_SERRA: readonly RelampagoDoCeu[] = DESCIDAS.troncos

/**
 * Os ramos finos que saem dos lados da coluna de raio (mundo): na descida nascem onde a ponta acabou de passar e seguem
 * estalando até o toque; depois do impact frame, menos e menores, na coluna residual.
 */
function roteiroDosRamosDaColuna(): RelampagoDoCeu[] {
  const rnd = semente(6143)
  const lista: RelampagoDoCeu[] = []
  const ramo = (ao: number, quando: number, tamanho: number) => {
    const lado = rnd() < 0.5 ? -1 : 1
    const [ox, oy] = noEixoDaColuna(ao, lado * MEIA_LARGURA_DA_COLUNA * (0.3 + 0.4 * ao) * tamanho)
    // Sai para o lado e para baixo, como galho de raio: `abre` é o ângulo com o eixo.
    const abre = 0.5 + rnd() * 0.9
    const c = (0.9 + rnd() * 2.2) * tamanho
    const dx = COSSENO_DA_COLUNA * lado * Math.sin(abre) + SENO_DA_COLUNA * Math.cos(abre)
    const dy = SENO_DA_COLUNA * lado * Math.sin(abre) - COSSENO_DA_COLUNA * Math.cos(abre)
    lista.push({ pontos: ziguezague(rnd, ox, oy, ox + dx * c, oy + dy * c, DESVIO_DO_GALHO, 3), inicio: quando, vida: 0.1 + rnd() * 0.12, cresce: 0.04, largura: 0.09 + rnd() * 0.07, semente: rnd() })
  }
  for (let k = 0; k < 26; k++) {
    const ao = 0.2 + rnd() * 0.78
    const passa = pontaPassaEm(ao)
    ramo(ao, passa + rnd() * Math.max(0.02, R.impacto - passa - 0.1), 1)
  }
  for (let quando = R.negativoFim + 0.01; quando < COLUNA_SOME_S - 0.1; quando += 0.03 + rnd() * 0.05) ramo(0.35 + rnd() * 0.6, quando, 0.55)
  return lista
}

export const RAMOS_DA_COLUNA: readonly RelampagoDoCeu[] = roteiroDosRamosDaColuna()

/**
 * O respingo de raio rasteiro (ref-02 e ref-05), mundo: quando a cena volta do impact frame, raios correm rente ao chão
 * para os dois lados a partir do ponto de impacto, com línguas que sobem deles; uma segunda leva, mais fraca, vem atrás.
 */
function roteiroDoRespingo(): RelampagoDoCeu[] {
  const rnd = semente(7331)
  const lista: RelampagoDoCeu[] = []
  const impacto = PONTO_DO_IMPACTO_DO_KIRIN
  const levas: readonly (readonly [number, number, number])[] = [
    [R.anelInicio, 7, 1],
    [R.anelInicio + 0.26, 4, 0.7],
  ]
  for (const [quando, quantos, tamanho] of levas) {
    for (const lado of [-1, 1]) {
      for (let k = 0; k < quantos; k++) {
        const alcance = (3.5 + rnd() * 8.5) * tamanho
        const y = impacto.y + 0.25 + rnd() * 0.3
        const tronco = ziguezague(rnd, impacto.x + lado * (0.3 + rnd() * 0.6), y, impacto.x + lado * alcance, y + 0.1 + (rnd() - 0.4) * 0.9, 0.07, 5)
        const inicio = quando + rnd() * 0.16
        const vida = 0.2 + rnd() * 0.2
        const largura = (0.16 + rnd() * 0.14) * tamanho
        lista.push({ pontos: tronco, inicio, vida, cresce: 0.1 + rnd() * 0.08, largura, semente: rnd() })
        const linguas = 1 + Math.floor(rnd() * 2.2)
        for (let g = 0; g < linguas; g++) {
          const m = 2 * (3 + Math.floor(rnd() * 20))
          // Para cima e para fora.
          const sobe = Math.PI / 2 - lado * (0.25 + rnd() * 0.8)
          const c = 0.5 + rnd() * 1.5
          const atraso = 0.02 + (m / tronco.length) * 0.1
          lista.push({ pontos: ziguezague(rnd, tronco[m], tronco[m + 1], tronco[m] + Math.cos(sobe) * c, tronco[m + 1] + Math.sin(sobe) * c, DESVIO_DO_GALHO, 2), inicio: inicio + atraso, vida: Math.max(0.08, vida - atraso), cresce: 0.04, largura: largura * 0.6, semente: rnd() })
        }
      }
    }
  }
  return lista
}

export const RESPINGO_DO_KIRIN: readonly RelampagoDoCeu[] = roteiroDoRespingo()

/** As faíscas da cratera param de estalar aqui. */
const FAISCAS_DA_CRATERA_ATE_S = 13.1

/** As faíscas residuais da cratera (mundo): arcos curtos que estalam e somem em 80 a 180 ms, juntos no começo e rareando até parar. */
function roteiroDasFaiscasDaCratera(): RelampagoDoCeu[] {
  const rnd = semente(8521)
  const lista: RelampagoDoCeu[] = []
  let quando = R.anelInicio + 0.3
  while (quando < FAISCAS_DA_CRATERA_ATE_S) {
    const x = PONTO_DO_IMPACTO_DO_KIRIN.x + (rnd() * 2 - 1) * (MEIA_LARGURA_DA_CRATERA + 0.1)
    const y = PISO_DA_CRATERA + 0.1 + rnd() * 0.5
    const angulo = Math.PI / 2 + (rnd() * 2 - 1) * 1.1
    const c = 0.35 + rnd() * 0.85
    lista.push({ pontos: ziguezague(rnd, x, y, x + Math.cos(angulo) * c, y + Math.sin(angulo) * c, 0.28, 3), inicio: quando, vida: 0.08 + rnd() * 0.1, cresce: 0.03, largura: 0.07 + rnd() * 0.05, semente: rnd() })
    quando += 0.05 + rnd() * 0.08 + 0.42 * Math.pow(span(quando, R.anelInicio, FAISCAS_DA_CRATERA_ATE_S), 1.5)
  }
  return lista
}

export const FAISCAS_DA_CRATERA: readonly RelampagoDoCeu[] = roteiroDasFaiscasDaCratera()

/** Um destroço: um caco de quatro cantos que salta do ponto de impacto, gira e cai (balística pura do tempo). */
export interface DestrocoDoKirin {
  /** De onde salta (mundo). */
  x: number
  y: number
  /** Velocidade de saída (mundo por segundo) e giro (rad por segundo). */
  vx: number
  vy: number
  giro: number
  /** Salta este tanto depois de DESTROCOS_SALTAM_S. */
  atraso: number
  /** Os quatro cantos em volta do centro (x, y seguidos, mundo). */
  cantos: number[]
}

const N_DESTROCOS = 44
/** Os cacos são do tamanho de casas: caem devagar na tela (mundo por segundo ao quadrado). */
const GRAVIDADE_DOS_DESTROCOS = 11

function roteiroDosDestrocos(): DestrocoDoKirin[] {
  const rnd = semente(9041)
  const lista: DestrocoDoKirin[] = []
  for (let i = 0; i < N_DESTROCOS; i++) {
    const lado = rnd() < 0.5 ? -1 : 1
    // Ângulo com a vertical: poucos sobem a pique, a maioria abre em leque.
    const angulo = (Math.PI / 2) * (0.1 + 0.78 * rnd())
    const v = 4.5 + rnd() * 5
    // Muitos pequenos, poucos grandes.
    const tamanho = 0.07 + 0.3 * Math.pow(rnd(), 2.2)
    const cantos: number[] = []
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * 2 * Math.PI + (rnd() - 0.5) * 0.9
      const r = tamanho * (0.55 + 0.75 * rnd())
      cantos.push(Math.cos(a) * r, Math.sin(a) * r * (0.6 + 0.6 * rnd()))
    }
    lista.push({
      x: PONTO_DO_IMPACTO_DO_KIRIN.x + (rnd() - 0.5) * 1.8,
      y: PONTO_DO_IMPACTO_DO_KIRIN.y + 0.1 + rnd() * 0.3,
      vx: lado * Math.sin(angulo) * v,
      vy: Math.cos(angulo) * v * (0.75 + 0.5 * rnd()),
      giro: (rnd() * 2 - 1) * 7,
      atraso: rnd() * 0.1,
      cantos,
    })
  }
  return lista
}

export const DESTROCOS_DO_KIRIN: readonly DestrocoDoKirin[] = roteiroDosDestrocos()

// ── Cores e shaders ──────────────────────────────────────────────────────────

type Cor = readonly [number, number, number]
const hex = (c: number): Cor => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]
/** Paleta medida nos quadros (referencias/kirin-sasuke/notas.md). */
const BORDA_DO_TRACO = hex(0xf4ffff)
const HALO_PERTO = hex(0x6feff8)
const HALO_LONGE = hex(0x38d2f0)
const CEU_ALTO = hex(0x070d22)
const CEU_BAIXO = hex(0x0e1a3a)
const NUVEM_SOMBRA = hex(0x1b2630)
const NUVEM_MEIO = hex(0x34434e)
const BORDA_ACESA = hex(0x8fe6e0)
/** A camada de nuvem mais distante puxa para o azul da noite (o ar no meio). */
const NEVOA_DO_CEU = hex(0x121b30)
/** A luz que o Kirin joga nas nuvens e nas serras: entre o halo e o azul do corpo. */
const LUZ_DO_KIRIN = hex(0x35bfee)
const FUNDO_DO_BOLSAO = hex(0x010204)
const COR_DA_CHUVA = hex(0xa8c4e0)
/** O clarão do impacto: branco no meio e esta cor na borda (notas.md). É também a cor do anel de choque e da brasa da cratera. */
const BORDA_DO_CLARAO = hex(0xbff6ff)
/** Estrelas do céu limpo: células por unidade de mundo (uma estrela por célula, nem todas acesas). */
const ESTRELAS_POR_UNIDADE = 3
const N_LUZES = LUZES_DO_CEU.length
const glsl = (c: Cor) => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`
const num = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v))

/** Acaso de um par (0 a 1), sem seno: não perde a conta com número grande (o degrau chega a 280). */
const ACASO = /* glsl */ `
float acaso(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`

const RUIDO = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * ruido(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
float fbmGrave(vec2 p) {
  return (0.5 * ruido(p) + 0.25 * ruido(p * 2.03 + vec2(1.7, 9.2))) / 0.75 * 0.9375;
}`

/** Os planos do céu (fundo, fiapos, serras, chuva) trabalham em posição do MUNDO: o que um vê o outro vê no mesmo lugar. */
const VERTICE_FUNDO = /* glsl */ `
varying vec2 vPos;
void main() {
  vPos = (modelMatrix * vec4(position, 1.0)).xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

/**
 * Oitavas do ruído: no fundo, 5 nas duas camadas de nuvem de perto e 3 na de trás (miúda e envolta em névoa: as duas
 * oitavas finas não se liam); 4 nos fiapos. Cortes de custo da etapa 3a, junto com: camada tapada pela da frente não
 * entra na conta, luz apagada não entra na conta e abaixo do horizonte (as serras cobrem) o céu nem é calculado.
 */
const OITAVAS_DA_NUVEM = 5
const OITAVAS_DA_NUVEM_LONGE = 3
const OITAVAS_DO_VEU = 4
/** A soma das amplitudes de 5 oitavas sobre a de 3: com menos oitavas, a camada de trás mantém a mesma cobertura. */
const GANHO_DA_NUVEM_LONGE = (1 - 0.5 ** OITAVAS_DA_NUVEM) / (1 - 0.5 ** OITAVAS_DA_NUVEM_LONGE)
/** O rugido abre a chuva em leque a partir da cabeça (tangente a mais na borda da tela) e seca uma bolha em volta dela (raio, mundo). */
const LEQUE_DA_CHUVA = 0.45
const RAIO_DO_SOPRO = 4.6
/** O relevo sai das oitavas graves: cada oitava pesa isto da anterior na inclinação (senão o relevo vira areia). */
const RELEVO_POR_OITAVA = 0.82
const RELEVO_DA_NUVEM = 1.7
/**
 * Quanta luz um relâmpago põe nas nuvens (com 1 o miolo estoura em branco). Segurança de clarão: junto com o raio
 * das luzes e a rampa de LUZ_DO_RELAMPAGO, é o que segura o salto da luma média abaixo de 7,65 por quadro.
 */
const FORCA_DA_LUZ_NA_NUVEM = 0.75
/** Quanto da luz do Kirin chega às nuvens (com 1 o céu inteiro vira ciano e ele some no próprio clarão). */
const LUZ_DO_KIRIN_NAS_NUVENS = 0.4
/** A chuva cai levemente inclinada (tangente do ângulo: ~8 graus), para o lado em que o vento leva as nuvens. */
const INCLINACAO_DA_CHUVA = -0.14
/** A borda acesa das serras: a luz morre nesta distância para dentro (mundo). Por dentro é sempre preto. */
const BORDA_DA_SERRA = 0.035

/** Ruído com a inclinação junto (x = valor, yz = derivada): o relevo da nuvem sai da mesma conta, sem amostra extra. */
const fbmComRelevo = (nome: string, oitavas: number) => /* glsl */ `
vec3 ${nome}(vec2 p) {
  float v = 0.0;
  vec2 d = vec2(0.0);
  float a = 0.5;
  float relevo = 1.0;
  // Cada oitava gira 37 graus e dobra a frequência; a matriz acumulada leva a derivada de volta para p.
  mat2 m = mat2(1.0, 0.0, 0.0, 1.0);
  for (int i = 0; i < ${oitavas}; i++) {
    vec3 n = ruidoD(m * p + float(i) * vec2(17.3, 9.1));
    v += a * n.x;
    d += (a * relevo) * (n.yz * m);
    a *= 0.5;
    relevo *= ${num(RELEVO_POR_OITAVA)};
    m = mat2(1.62, 1.22, -1.22, 1.62) * m;
  }
  return vec3(v, d);
}`

/**
 * O que as nuvens do fundo e os fiapos da frente dividem: o ruído com relevo e a luz. A luz mora DENTRO da nuvem:
 * perto ilumina, o relevo virado para ela acende mais e a beira fina deixa passar (a "borda acesa" da referência).
 */
const NUVENS = /* glsl */ `
uniform vec4 uLuzes[${N_LUZES}];
uniform float uClarao;
uniform vec3 uKirin;
${ACASO}
vec3 ruidoD(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = acaso(i);
  float b = acaso(i + vec2(1.0, 0.0));
  float c = acaso(i + vec2(0.0, 1.0));
  float d = acaso(i + vec2(1.0, 1.0));
  float k1 = b - a;
  float k2 = c - a;
  float k4 = a - b - c + d;
  return vec3(a + k1 * u.x + k2 * u.y + k4 * u.x * u.y, du * vec2(k1 + k4 * u.y, k2 + k4 * u.x));
}
${fbmComRelevo('fbmNuvem', OITAVAS_DA_NUVEM)}
${fbmComRelevo('fbmVeu', OITAVAS_DO_VEU)}
float luzNaNuvem(vec2 p, vec3 normal, float fina, vec2 onde, vec2 raio) {
  vec2 a = (onde - p) / raio;
  vec3 paraLuz = normalize(vec3(onde - p, 0.8 * raio.y));
  return exp(-dot(a, a)) * (0.2 + 0.55 * max(dot(normal, paraLuz), 0.0) + 0.6 * fina);
}
// Toda a luz num ponto de nuvem: os relâmpagos (ciano claro, deitados como o raio) e o Kirin (ciano fundo, do tamanho dele).
vec3 luzDasNuvens(vec2 p, vec3 normal, float fina) {
  vec3 luz = vec3(0.0);
  for (int i = 0; i < ${N_LUZES}; i++) {
    if (uLuzes[i].w > 0.0) luz += ${glsl(BORDA_ACESA)} * (uLuzes[i].w * ${num(FORCA_DA_LUZ_NA_NUVEM)} * luzNaNuvem(p, normal, fina, uLuzes[i].xy, uLuzes[i].z * vec2(1.5, 1.0)));
  }
  // Menos que o relâmpago: o céu em volta dele tem de ficar escuro para o traço branco se ler.
  luz += ${glsl(LUZ_DO_KIRIN)} * (uClarao * ${num(LUZ_DO_KIRIN_NAS_NUVENS)} * luzNaNuvem(p, normal, fina, uKirin.xy, uKirin.z * vec2(0.7, 0.5)));
  return luz;
}`

/**
 * O céu: noite em degradê, neblina rente ao horizonte e o teto de nuvens em 3 camadas. Cada camada é o mesmo ruído
 * projetado num teto (o que está no alto da tela está perto e é grande; rente ao horizonte, longe e achatado), com
 * tamanho, vento e cobertura próprios: é a paralaxe. Por último, o bolsão: um buraco escuro com a beira rasgada.
 */
const FRAG_CEU = /* glsl */ `
uniform float uTempo;
uniform vec4 uBolsao;
uniform float uBordaDoBolsao;
// Etapa 3b. uAberto: o céu abrindo (xy = centro, z = raio, w = brilho da beira). uBrasa: o clarão da cratera (xy = onde,
// z = raio, w = força). uEstrelas: estrelas no céu limpo.
uniform vec4 uAberto;
uniform vec4 uBrasa;
uniform float uEstrelas;
varying vec2 vPos;
${NUVENS}
${fbmComRelevo('fbmNuvemLonge', OITAVAS_DA_NUVEM_LONGE)}
float gDensidade;
float gFina;
// forma: x = tamanho de lado, y = tamanho em fundura, z = quão longe do olho fica o teto (mais = menos perspectiva).
// massa: x = limiar da cobertura, y = quanto fecha para o alto, z = quanto da luz dos relâmpagos recebe.
vec4 camada(vec2 p, vec3 forma, vec2 vento, vec3 massa, float longe) {
  float yy = max(p.y - (${num(HORIZONTE_Y)}), 0.0) + forma.z;
  float z = (${num(TETO_DO_CEU)} + forma.z) / yy;
  float dz = -z / yy;
  vec2 q = vec2(p.x * z * forma.x, z * forma.y) + vento;
  vec3 n;
  // A camada de trás (longe = 1) usa menos oitavas; o ganho devolve a ela a mesma cobertura.
  if (longe > 0.9) n = fbmNuvemLonge(q) * ${num(GANHO_DA_NUVEM_LONGE)};
  else n = fbmNuvem(q);
  vec2 g = vec2(n.y * z * forma.x, n.y * p.x * dz * forma.x + n.z * dz * forma.y);
  float densidade = n.x + massa.y * (clamp((p.y - (${num(HORIZONTE_Y)})) / ${num(TETO_DO_CEU)}, 0.0, 1.2) - 0.5);
  float cobre = smoothstep(massa.x, massa.x + 0.06, densidade);
  float fina = 1.0 - smoothstep(massa.x, massa.x + 0.28, densidade);
  vec3 normal = normalize(vec3(-g * ${num(RELEVO_DA_NUVEM)}, 1.0));
  // Sem relâmpago: um resto de luz fria vinda do alto modela os rolos; o miolo grosso e a barriga de cada um ficam na sombra.
  float claro = clamp(dot(normal, vec3(-0.3, 0.62, 0.72)) * 1.25 - 0.45 + 0.4 * fina, 0.0, 1.0);
  vec3 cor = mix(${glsl(NUVEM_SOMBRA)} * 0.38, ${glsl(NUVEM_MEIO)} * 1.15, claro);
  cor = mix(cor, ${glsl(NEVOA_DO_CEU)}, longe * 0.6);
  cor += luzDasNuvens(p, normal, fina) * massa.z;
  gDensidade = densidade - massa.x;
  gFina = fina;
  // O céu abrindo: dentro do anel a camada some. A beira é a própria nuvem rasgada (a parte rala cede primeiro) e acende
  // de leve enquanto é consumida; a camada de trás abre depois da da frente.
  float raio = uAberto.z * (1.0 - 0.22 * longe);
  if (raio > 0.0) {
    float fora = smoothstep(raio - 1.1, raio + 1.1, length((p - uAberto.xy) * vec2(1.0, 1.2)) - (densidade - massa.x) * 6.0);
    cor += ${glsl(BORDA_ACESA)} * (uAberto.w * fora * (1.0 - fora));
    cobre *= fora;
  }
  return vec4(cor * cobre, cobre);
}
void main() {
  vec2 p = vPos;
  // Abaixo do pé da serra de trás o céu está sempre coberto pelas serras (pretas, opacas): nem faz a conta.
  if (p.y < ${num(HORIZONTE_Y - 0.1)}) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  float altura = clamp(p.y / ${num(VISTA_ALTURA)} + 0.5, 0.0, 1.0);
  vec3 cor = mix(${glsl(CEU_BAIXO)}, ${glsl(CEU_ALTO)}, smoothstep(0.0, 0.9, altura));
  // Neblina rente ao horizonte: é contra ela que as serras pretas se recortam; relâmpago e Kirin acendem.
  float rente = exp(-max(p.y - (${num(HORIZONTE_Y)}), 0.0) * 0.8);
  vec3 luzRente = ${glsl(LUZ_DO_KIRIN)} * (uClarao * 0.1);
  for (int i = 0; i < ${N_LUZES}; i++) {
    vec2 a = (p - uLuzes[i].xy) / (uLuzes[i].z * 2.2);
    luzRente += ${glsl(BORDA_ACESA)} * (uLuzes[i].w * 0.4 * exp(-dot(a, a)));
  }
  cor += (${glsl(CEU_BAIXO)} * 0.25 + luzRente) * rente;
  // A brasa da cratera: um clarão baixo atrás das serras (a crista aberta e a fumaça se recortam contra ele).
  if (uBrasa.w > 0.0) {
    vec2 daBrasa = (p - uBrasa.xy) / (uBrasa.z * vec2(1.7, 1.0));
    cor += ${glsl(BORDA_DO_CLARAO)} * (uBrasa.w * exp(-dot(daBrasa, daBrasa)));
  }
  // Estrelas no céu limpo: uma por célula, muitas fracas e poucas fortes, piscando de leve. As nuvens passam por cima.
  if (uEstrelas > 0.0) {
    vec2 celula = p * ${num(ESTRELAS_POR_UNIDADE)};
    vec2 c = floor(celula);
    float sorte = acaso(c + 3.7);
    float forte = pow(acaso(c + 71.1), 5.0);
    vec2 onde = c + 0.2 + 0.6 * vec2(acaso(c + 17.3), acaso(c + 41.9));
    float pisca = 0.82 + 0.18 * sin(uTempo * (1.5 + 4.0 * sorte) + sorte * 40.0);
    float estrela = (1.0 - smoothstep(0.0, 0.045 + 0.085 * forte, length(celula - onde))) * (0.2 + 0.8 * forte) * pisca * step(0.3, sorte);
    cor += vec3(0.82, 0.9, 1.0) * (estrela * uEstrelas * (1.0 - 0.8 * rente));
  }
  // A camada da frente (grande, rápida, escura e rasgada) é calculada primeiro: a beira do bolsão segue o relevo dela
  // (rasgada, não oval), e bem dentro do bolsão as duas de trás nem entram na conta (é metade da tela no fim da saída).
  vec4 frente = camada(p, vec3(0.13, 5.0, 6.5), vec2(uTempo * 0.045 + 5.1, uTempo * 0.05 + 13.3), vec3(0.5, 0.3, 0.55), 0.0);
  float fina = gFina;
  vec2 b = (p - uBolsao.xy) / (uBolsao.z * vec2(${num(OVAL_DO_BOLSAO[0])}, ${num(OVAL_DO_BOLSAO[1])}));
  float lb = length(b);
  float rb = 9.0;
  float rasgada = 1.0;
  if (uBolsao.w > 0.0 && lb < 3.2) {
    // A beira é rasgada, não oval (conserto da etapa 2): a nuvem cede mais de um lado que do outro (lobos largos, que
    // mudam devagar) e solta fiapos puxados para fora (garras estreitas). O ruído é lido num círculo: só depende do ângulo.
    vec2 dir = b / max(lb, 1e-4);
    float lobo = ruidoD(dir * 1.3 + vec2(31.7 + uTempo * 0.03, 5.2)).x - 0.5;
    float garra = max(ruidoD(dir * 5.3 + vec2(3.3, 47.1 - uTempo * 0.04)).x - 0.6, 0.0) * 2.5;
    rb = lb * (1.0 - 0.55 * lobo) - 0.5 * garra * garra - gDensidade * 2.4;
    rasgada = 0.3 + 1.6 * max(lobo + 0.25, 0.0) + 2.0 * garra;
  }
  float dentro = (1.0 - smoothstep(0.78, 1.0, rb)) * uBolsao.w;
  // A beira é uma faixa estreita e só acende onde a nuvem é fina e rasgada: fiapos acesos em volta do buraco, não um anel.
  float beira = smoothstep(0.8, 1.0, rb) * (1.0 - smoothstep(1.0, 1.28, rb)) * uBolsao.w * rasgada;
  if (dentro < 0.995 && frente.a < 0.995) {
    // As duas de trás só entram na conta onde a da frente deixa ver (tapadas, não mudam o pixel); a de trás, só onde a do meio deixa.
    vec4 meio = camada(p, vec3(0.21, 7.6, 5.0), vec2(uTempo * 0.04 + 11.3, uTempo * 0.04 + 1.9), vec3(0.47, 0.22, 1.0), 0.45);
    if (meio.a < 0.995) {
      // A de trás é miúda, lenta e quase fechada.
      vec4 c = camada(p, vec3(0.34, 11.5, 3.5), vec2(uTempo * 0.035 + 3.1, uTempo * 0.03 + 7.7), vec3(0.4, 0.26, 0.6), 1.0);
      cor = cor * (1.0 - c.a) + c.rgb;
    }
    cor = cor * (1.0 - meio.a) + meio.rgb;
  }
  cor = cor * (1.0 - frente.a) + frente.rgb;
  cor = mix(cor, cor * 0.08 + ${glsl(FUNDO_DO_BOLSAO)}, dentro);
  cor += (${glsl(BORDA_ACESA)} * (uBordaDoBolsao * 0.3) + ${glsl(LUZ_DO_KIRIN)} * (uClarao * 0.4)) * (beira * (0.05 + 0.95 * fina));
  // Um grão mínimo: sem ele o degradê escuro faz faixas.
  cor += (acaso(floor(p * 70.0)) - 0.5) * 0.006;
  gl_FragColor = vec4(cor, 1.0);
}`

/**
 * Os fiapos na frente do Kirin: uma camada rala do mesmo teto, mais perto. Sobre o bolsão eles fecham mais; o rasgo
 * abre a partir do olho, empurra os fiapos para fora e o Kirin os acende por trás (a beira fina brilha, o miolo fica escuro).
 */
const FRAG_VEU = /* glsl */ `
uniform float uTempo;
uniform vec4 uBolsao;
uniform vec4 uRasgo;
varying vec2 vPos;
${NUVENS}
void main() {
  vec2 p = vPos;
  vec2 doRasgo = p - uRasgo.xy;
  float noBolsao = exp(-dot(doRasgo, doRasgo) / (uBolsao.z * uBolsao.z * 3.0 + 0.5)) * uBolsao.w;
  // Enquanto o rasgo abre, o desenho dos fiapos perto dele estica para fora: eles são empurrados, não apagados.
  // Bem dentro do rasgo não há fiapo nenhum: nem faz a conta do ruído (no fim da saída é um terço da tela).
  float doOlho = length(doRasgo * vec2(0.85, 1.2));
  if (doOlho < uRasgo.z * 0.45) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec2 q = p - doRasgo * (0.38 * (1.0 - uRasgo.w) * noBolsao);
  float yy = max(q.y - (${num(HORIZONTE_Y)}), 0.0) + 8.0;
  float z = (${num(TETO_DO_CEU)} + 8.0) / yy;
  float dz = -z / yy;
  vec3 n = fbmVeu(vec2(q.x * z * 0.1, z * 5.4) + vec2(uTempo * 0.05 + 23.0, uTempo * 0.06 + 4.4));
  vec2 g = vec2(n.y * z * 0.1, n.y * q.x * dz * 0.1 + n.z * dz * 5.4);
  float limiar = mix(0.57, 0.46, noBolsao * uRasgo.w);
  float cobre = smoothstep(limiar, limiar + 0.12, n.x);
  float fina = 1.0 - smoothstep(limiar, limiar + 0.3, n.x);
  float r = doOlho + (n.x - 0.5) * uRasgo.z * 0.7;
  float fora = smoothstep(uRasgo.z * 0.8, uRasgo.z * 1.3 + 0.05, r);
  // Fiapo nunca tapa tudo: o que está atrás (raio na nuvem, Kirin) aparece através dele.
  float alfa = cobre * fora * (0.72 - 0.3 * fina);
  vec3 normal = normalize(vec3(-g * ${num(RELEVO_DA_NUVEM)}, 1.0));
  vec3 cor = mix(${glsl(NUVEM_SOMBRA)} * 0.45, ${glsl(NUVEM_MEIO)} * 0.8, clamp(0.25 + 0.5 * normal.y + 0.35 * fina, 0.0, 1.0));
  cor += luzDasNuvens(p, normal, fina) * 0.8;
  // Contraluz do Kirin: a beira fina do fiapo deixa a luz dele passar.
  vec2 k = (uKirin.xy - p) / (uKirin.z * vec2(0.8, 0.6));
  cor += ${glsl(LUZ_DO_KIRIN)} * (uClarao * 0.6 * fina * exp(-dot(k, k)));
  gl_FragColor = vec4(cor * alfa, alfa);
}`

/**
 * As serras: três cristas em silhueta, a de trás mais alta e miúda. Por dentro é preto o tempo todo (gosto do
 * usuário); só a borda acende, e só do lado virado para a luz (relâmpago ou Kirin). Sem luz as três são um preto só,
 * recortado contra o céu: é o relâmpago que mostra uma crista atrás da outra. Ficam ATRÁS do Kirin: ele vem na direção
 * da câmera e passa na frente delas (a 115%, patas e boca cobrem a serra).
 */
const FRAG_SERRAS = /* glsl */ `
uniform vec4 uLuzes[${N_LUZES}];
uniform float uClarao;
uniform vec3 uKirin;
// Etapa A2: os dois focos onde os arcos que descem da bola tocam a crista (x, y, alcance, força).
uniform vec4 uToque[2];
varying vec2 vPos;
${ACASO}
// Perfil de serra: linha reta entre um sorteio e o outro (crista em ângulo, não morro redondo), 4 oitavas.
float perfil(float x, float s) {
  float h = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    float c = floor(x);
    h += a * mix(acaso(vec2(c, s)), acaso(vec2(c + 1.0, s)), x - c);
    x = x * 2.17 + 7.3;
    a *= 0.5;
  }
  return h;
}
vec3 luzNaBorda(vec2 p, vec2 normal) {
  vec3 luz = vec3(0.0);
  for (int i = 0; i < ${N_LUZES}; i++) {
    vec2 a = uLuzes[i].xy - p;
    float r = uLuzes[i].z * 2.4;
    luz += ${glsl(BORDA_ACESA)} * (uLuzes[i].w * 1.6 * exp(-dot(a, a) / (r * r)) * (0.25 + 0.75 * max(dot(normal, normalize(a)), 0.0)));
  }
  vec2 k = uKirin.xy - p;
  float rk = uKirin.z * 0.9 + 1.5;
  luz += ${glsl(LUZ_DO_KIRIN)} * (uClarao * 1.5 * exp(-dot(k, k) / (rk * rk)) * (0.3 + 0.7 * max(dot(normal, normalize(k)), 0.0)));
  for (int i = 0; i < 2; i++) {
    vec2 a = uToque[i].xy - p;
    float r = uToque[i].z;
    luz += ${glsl(HALO_PERTO)} * (uToque[i].w * 2.2 * exp(-dot(a, a) / (r * r)) * (0.35 + 0.65 * max(dot(normal, normalize(a)), 0.0)));
  }
  return luz;
}
// forma: x = base, y = altura, z = frequência, w = semente. acende: quanto a borda desta crista acende (a do horizonte, inteira).
// Etapa 3b. uCratera: x = centro, y = meia largura, z = piso (mundo), w = quanto abriu (0 a 1). uTinta: 0 = serra viva,
// 1 = chapada em preto (impact frame sobre branco), 2 = preta com o contorno branco (negativo). uAlfa: o vulto no branco.
uniform vec4 uCratera;
uniform float uTinta;
uniform float uAlfa;
// A altura da crista em x (mundo). A cratera é um talho na crista de trás (a do horizonte: acende inteira), de piso
// quebrado e beiras levantadas; as cristas da frente só saem da frente dele.
float alturaDaSerra(float xm, vec4 forma, float acende) {
  float h = forma.x + forma.y * perfil(xm * forma.z + forma.w * 37.0, forma.w);
  float u = abs(xm - uCratera.x) / uCratera.y;
  if (uCratera.w > 0.0 && u < 1.7) {
    float bacia = (1.0 - smoothstep(0.45, 1.0, u)) * uCratera.w;
    if (acende > 0.9) {
      float piso = uCratera.z + 0.16 * (perfil(xm * 2.7 + 3.1, 9.0) - 0.5) + 0.12 * u * u;
      float aba = 0.22 * uCratera.w * exp(-(u - 1.08) * (u - 1.08) / 0.03) * (0.5 + perfil(xm * 3.9, 5.0));
      h = mix(h, piso, bacia) + aba;
    } else {
      h = mix(h, min(h, uCratera.z - 0.14), bacia);
    }
  }
  return h;
}
vec4 serra(vec4 atras, vec2 p, vec4 forma, float acende) {
  float h = alturaDaSerra(p.x, forma, acende);
  float inclinacao = (alturaDaSerra(p.x + 0.02, forma, acende) - h) / 0.02;
  float d = h - p.y;
  float pixel = fwidth(p.y);
  float dentro = smoothstep(-pixel, pixel, d);
  // A borda mede a distância à crista de frente (não na vertical): na encosta íngreme ela não engrossa.
  // Um fio vivo colado na crista e uma luz rasante que morre logo abaixo: lê como aresta acesa, não como linha solta.
  float fundo = max(d, 0.0) / sqrt(1.0 + inclinacao * inclinacao);
  float borda = 0.7 * exp(-fundo / ${num(BORDA_DA_SERRA)}) + 0.3 * exp(-fundo / ${num(BORDA_DA_SERRA * 4)});
  vec3 luz = luzNaBorda(vec2(p.x, h), normalize(vec2(-inclinacao, 1.0))) * (borda * acende);
  // Impact frame: preto chapado; no negativo, um fio branco na crista (silhueta preta por dentro, sempre).
  if (uTinta > 0.5) luz = ${glsl(BORDA_DO_TRACO)} * (step(1.5, uTinta) * (1.0 - smoothstep(0.03, 0.045, fundo)));
  return mix(atras, vec4(luz, 1.0), dentro);
}
void main() {
  // De trás para a frente: a crista da frente cobre a de trás. A do horizonte acende inteira; as da frente, menos
  // (senão viram curvas de nível acesas no meio do preto).
  vec4 cor = vec4(0.0);
  cor = serra(cor, vPos, vec4(-4.1, 1.3, 0.5, 1.0), 1.0);
  cor = serra(cor, vPos, vec4(-4.55, 1.15, 0.36, 2.0), 0.5);
  cor = serra(cor, vPos, vec4(-5.15, 1.05, 0.22, 3.0), 0.35);
  gl_FragColor = cor * uAlfa;
}`

/**
 * A chuva: três planos de fios finos (longe miúdo e lento, perto comprido e rápido), na frente de tudo. Cada coluna
 * tem a sua sorte (velocidade, onde cai); a gota é uma cabeça com cauda que some para cima. Só soma luz (alfa 0) e
 * clareia quando o céu acende.
 */
const FRAG_CHUVA = /* glsl */ `
uniform float uTempo;
uniform float uForca;
uniform float uLuz;
varying vec2 vPos;
${ACASO}
// forma: x = colunas por unidade de mundo, y = comprimento da gota, z = velocidade (mundo por segundo).
uniform vec4 uSopro;
float fios(vec2 p, vec3 forma, float s) {
  // O rugido sopra a chuva para fora: os fios abrem em leque a partir da cabeça (uSopro: xy = cabeça, z = força, w = raio da bolha seca).
  float leque = uSopro.z * ${num(LEQUE_DA_CHUVA)} * clamp((p.x - uSopro.x) / 7.0, -1.0, 1.0);
  float x = (p.x + p.y * ${num(INCLINACAO_DA_CHUVA)} + (p.y - uSopro.y) * leque) * forma.x;
  float coluna = floor(x);
  float sorte = acaso(vec2(coluna, s));
  float y = (p.y + uTempo * forma.z * (0.85 + 0.3 * sorte)) / forma.y + sorte * 61.0;
  float gota = floor(y);
  float f = y - gota;
  float existe = step(0.62, acaso(vec2(coluna + s * 31.0, gota)));
  float centro = 0.2 + 0.6 * acaso(vec2(gota, coluna + s * 17.0));
  // Chuva fina: o fio tem a largura de um pixel (nunca menos, senão pisca).
  float fio = 1.0 - smoothstep(0.0, max(0.025, fwidth(x) * 0.9), abs(x - coluna - centro));
  return fio * existe * smoothstep(0.0, 0.05, f) * pow(1.0 - f, 1.5);
}
void main() {
  float c = 0.5 * fios(vPos, vec3(7.0, 0.55, 9.0), 1.0) + 0.75 * fios(vPos, vec3(4.2, 0.9, 14.0), 2.0) + fios(vPos, vec3(2.4, 1.4, 21.0), 3.0);
  // Em volta da cabeça que ruge a chuva não chega: é empurrada para fora da bolha.
  float seca = mix(1.0, smoothstep(uSopro.w * 0.5, uSopro.w * 1.25, length(vPos - uSopro.xy)), uSopro.z);
  gl_FragColor = vec4(${glsl(COR_DA_CHUVA)} * (c * seca * uForca * (0.11 + 0.18 * uLuz)), 0.0);
}`

/** Os relâmpagos do céu estalam: a cada tanto a luz falha um pouco e o caminho sai do lugar. */
const TREMULA_DO_RELAMPAGO_S = 0.034

/**
 * Relâmpagos do céu e faíscas do bolsão: a malha tem TODOS os caminhos do roteiro e o shader só mostra o que está
 * vivo em uTempo (a ponta corre da origem ao fim, a luz falha a cada estalo e apaga no fim). Função pura do tempo.
 * `uEscala` é a escala da malha: a espessura é em mundo e não cresce com o bolsão.
 */
const VERTICE_RELAMPAGO = /* glsl */ `
attribute vec3 aNormal;
attribute vec4 aRaio;
attribute vec3 aSemente;
uniform float uTempo;
uniform float uForca;
uniform float uEscala;
uniform float uTremula;
varying float vAtraves;
varying float vForca;
${ACASO}
void main() {
  float idade = uTempo - aRaio.x;
  float estalo = floor(idade / ${num(TREMULA_DO_RELAMPAGO_S)});
  float vivo = step(0.0, idade) * step(idade, aRaio.y) * step(aRaio.z, idade);
  float falha = mix(1.0, 0.4 + 0.6 * acaso(vec2(aSemente.x * 4096.0, estalo)), uTremula);
  float apaga = 1.0 - smoothstep(0.5, 1.0, idade / aRaio.y);
  vec2 desvio = (vec2(acaso(vec2(aSemente.y * 4096.0, estalo)), acaso(vec2(aSemente.y * 4096.0 + 7.0, estalo + 3.0))) - 0.5) * (aRaio.w * 0.9 * uTremula);
  vec2 p = position.xy + (desvio + aNormal.xy * (aNormal.z * aRaio.w * aSemente.z)) / uEscala;
  vAtraves = aNormal.z;
  vForca = vivo * falha * apaga * uForca;
  // Raio morto: a tira inteira vai para um ponto só (não desenha nada).
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vForca > 0.0 ? p : position.xy, 0.0, 1.0);
}`

/** O plasma: quantas células do ruído cabem no raio, onde o ruído cruza o meio (o filete) e a meia largura do filete. */
const CELULAS_DO_PLASMA = 2.6
const MEIO_DO_RUIDO = 0.47
const LARGURA_DO_FILETE = 0.04
/** Os filetes pesam isto no meio da bola e aquilo perto da borda (o miolo fica preto). */
const REDE_NO_MEIO = 0.06
const REDE_NA_BORDA = 0.85
/** A borda: força da luz de lado (ela satura em ciano quase branco na beira) e quanto um arco que chega a acende. */
const FORCA_DA_BORDA = 2.8
const PULSO_NA_BORDA = 0.45

/**
 * A bola de raio: um quadro em volta dela (mundo) e a esfera feita no shader. Dentro, preta: só a borda acende, pelo
 * ângulo de visão (de frente a esfera é preta, de lado a superfície acende), e os filamentos de plasma correm na
 * superfície (o ruído é lido em projeção estereográfica: as células apertam na beira, como numa bola de verdade), fracos
 * no meio e fortes perto da borda. Fora, o halo curto e forte colado na borda e o brilho largo, que cresce com a carga.
 * Por cima, a faísca de 3,5 s: um ponto quente com quatro agulhas, em mundo (não cresce com a bola). Alfa
 * pré-multiplicado: dentro cobre (o núcleo preto tapa os arcos e as nuvens atrás), fora só soma luz.
 */
const FRAG_BOLA = /* glsl */ `
uniform vec2 uCentro;
uniform float uRaio;
uniform float uCarga;
uniform float uPulso;
uniform float uFaisca;
uniform float uBrilho;
uniform float uTempo;
uniform vec2 uSalto;
uniform float uAlcance;
uniform float uFervura;
uniform vec3 uEstica;
varying vec2 vPos;
${RUIDO}
float filete(vec2 p) {
  return 1.0 - smoothstep(0.0, ${num(LARGURA_DO_FILETE)}, abs(fbm(p) - ${num(MEIO_DO_RUIDO)}));
}
void main() {
  // Na queda a bola estica pelo eixo (uEstica.xy, unitário) e vira uma gota de luz; parada, q é só a distância ao centro.
  vec2 q0 = vPos - uCentro;
  vec2 q = q0 + uEstica.xy * (dot(q0, uEstica.xy) * (1.0 / (1.0 + uEstica.z) - 1.0));
  float existe = step(1e-3, uRaio);
  float r = max(uRaio, 1e-3);
  float distancia = length(q);
  float d = distancia / r;
  float aa = max(fwidth(d), 1e-4);
  float dentro = (1.0 - smoothstep(1.0 - aa, 1.0, d)) * existe;
  float carga = 0.45 + 0.55 * uCarga;
  float acende = uBrilho * (1.0 + ${num(PULSO_NA_BORDA)} * uPulso);
  float dd = min(d, 1.0);
  float z = sqrt(max(1.0 - dd * dd, 0.0));
  float lado = 1.0 - z;
  float borda = pow(lado, 2.2) * ${num(FORCA_DA_BORDA)};
  vec2 s = q / r / (1.0 + z) * ${num(CELULAS_DO_PLASMA)} + uSalto;
  float rede = max(filete(s + vec2(uTempo * 0.31, -uTempo * 0.17)), 0.7 * filete(s * 1.45 + vec2(5.3 - uTempo * 0.23, 1.9 + uTempo * 0.29)));
  // Carregada, a beira ferve: uma terceira rede, mais fina e mais rápida, e os filetes mais fortes, só perto da borda.
  float beiraViva = uFervura * smoothstep(0.6, 0.93, dd);
  if (beiraViva > 0.0) rede = max(rede, beiraViva * 0.9 * filete(s * 2.3 + vec2(-uTempo * 0.83, 3.7 + uTempo * 0.61)));
  float pesoDaRede = mix(${num(REDE_NO_MEIO)}, ${num(REDE_NA_BORDA)}, smoothstep(0.35, 0.95, dd)) * (1.0 + 0.8 * beiraViva);
  vec3 cor = (${glsl(HALO_PERTO)} * (borda + rede * pesoDaRede) * carga + ${glsl(BORDA_DO_TRACO)} * pow(lado, 12.0)) * acende;
  // Fora (só soma luz): o halo curto e forte e o brilho largo; apagam antes da beira do quadro (sem quina).
  float fora = max(distancia - r, 0.0);
  vec2 a = abs(q);
  float beira = 1.0 - smoothstep(0.7, 1.0, max(a.x, a.y) / (r + uAlcance));
  float halo = (0.75 * exp(-fora / (0.06 + 0.06 * uCarga)) + 0.3 * exp(-fora / (0.45 + 0.9 * uCarga))) * existe * carga * acende * (1.0 - dentro);
  float faisca = uFaisca * (2.0 * exp(-distancia / 0.035) + exp(-a.y / 0.012) * exp(-a.x / 0.55) + 0.8 * exp(-a.x / 0.012) * exp(-a.y / 0.4) + 0.35 * exp(-distancia / 0.25));
  vec3 luz = (${glsl(HALO_LONGE)} * halo + mix(${glsl(HALO_PERTO)}, vec3(1.0), 0.6) * faisca) * beira;
  gl_FragColor = vec4(cor * dentro + luz, dentro);
}`

/** O papel do painel de mangá (quadro branco) e a tinta: o negativo troca um pelo outro. */
const BRANCO_DO_PAINEL = hex(0xf6fbff)
const TINTA_DO_PAINEL = hex(0x03050b)
/** Meia espessura do fio da moldura (mundo). */
const FIO_DA_MOLDURA = 0.07

/** A moldura do quadrinho: um retângulo inclinado em volta do meio da vista. Negativo dentro, positivo fora (mundo). */
const QUADRO = /* glsl */ `
uniform vec4 uQuadro;
uniform vec2 uMeioQuadro;
float foraDoQuadro(vec2 p) {
  vec2 q = p - uQuadro.xy;
  vec2 d = abs(vec2(q.x * uQuadro.z + q.y * uQuadro.w, q.y * uQuadro.z - q.x * uQuadro.w)) - uMeioQuadro;
  return max(d.x, d.y);
}`

/**
 * O papel do painel de mangá: no quadro branco, papel claro com as speed lines e a moldura em tinta; no negativo, o
 * contrário. As speed lines (agulhas que nascem longe do meio e engrossam para fora) são as de logo/mascara-caveira.ts.
 * Fora da moldura inclinada fica a calha, sempre preta.
 */
const FRAG_PAPEL = /* glsl */ `
uniform float uFase;
uniform float uSemente;
uniform float uMeiaAltura;
varying vec2 vPos;
${ACASO}
${QUADRO}
float agulhas(vec2 d) {
  float r = length(d);
  float x = (atan(d.y, d.x) / 6.2831853 + 0.5) * 110.0;
  float i = floor(x);
  float h1 = acaso(vec2(i, uSemente));
  float h2 = acaso(vec2(i + 17.0, uSemente));
  float h3 = acaso(vec2(i + 41.0, uSemente));
  float h4 = acaso(vec2(i + 73.0, uSemente));
  float dist = abs(x - (i + 0.3 + 0.4 * h1)) * (6.2831853 / 110.0) * r;
  float inicio = 0.5 * uMeiaAltura * (0.8 + 0.9 * h2);
  float meia = r * (0.0025 + 0.0075 * h3) * smoothstep(inicio, inicio + 0.14 * uMeiaAltura, r);
  float aa = max(fwidth(dist), 1e-5);
  return (1.0 - smoothstep(meia - aa, meia + aa, dist)) * step(0.4, h4) * step(inicio, r);
}
void main() {
  float fora = foraDoQuadro(vPos);
  float aa = max(fwidth(fora), 1e-5);
  float negativo = step(1.5, uFase);
  vec3 papel = mix(${glsl(BRANCO_DO_PAINEL)}, ${glsl(TINTA_DO_PAINEL)}, negativo);
  vec3 tinta = mix(${glsl(TINTA_DO_PAINEL)}, ${glsl(BRANCO_DO_PAINEL)}, negativo);
  vec3 cor = mix(papel, tinta, agulhas(vPos - uQuadro.xy));
  cor = mix(cor, tinta, 1.0 - smoothstep(${num(FIO_DA_MOLDURA)} - aa, ${num(FIO_DA_MOLDURA)} + aa, abs(fora + ${num(FIO_DA_MOLDURA)})));
  cor = mix(cor, ${glsl(TINTA_DO_PAINEL)}, smoothstep(-aa, aa, fora));
  gl_FragColor = vec4(cor, 1.0);
}`

/** O ciano dos painéis da bola: a borda e as rachaduras no papel chapado. */
const CIANO_DO_PAINEL = hex(0x40e2ff)
/** O quadrinho: meia largura em meias larguras da vista (passa da tela dos lados) e meia altura em meias alturas (calha preta em cima e embaixo). */
const LARGURA_DO_QUADRO = 1.3
const ALTURA_DO_QUADRO = 0.86

/**
 * O close dos painéis da carga, chapado em preto, branco e ciano, em coordenadas do quadrinho (meias alturas da vista).
 * uQual 0: o núcleo preto em close, com rachaduras ciano que saem de um foco quente; 1: a serra rachando sob o raio
 * que cai nela; 2: a bola enorme vista de baixo, com os chicotes descendo e os picos da serra no primeiro plano.
 * Quadro branco: papel claro, tinta preta, ciano nas rachaduras e na borda. Negativo: papel preto, o contorno vira
 * branco e o ciano fica. Recortado por dentro do fio da moldura. Alfa pré-multiplicado.
 */
const FRAG_CLOSE = /* glsl */ `
uniform float uFase;
uniform float uQual;
uniform float uMeiaAltura;
varying vec2 vPos;
${ACASO}
${QUADRO}
float tri(float x) {
  return abs(fract(x) - 0.5) * 2.0;
}
// Rachaduras: a distância entre as duas sementes mais perto (Voronoi), perto de 0 na fronteira entre duas células.
float rachas(vec2 x) {
  vec2 i = floor(x);
  vec2 f = fract(x);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int a = -1; a <= 1; a++) {
    for (int b = -1; b <= 1; b++) {
      vec2 g = vec2(float(a), float(b));
      vec2 o = vec2(acaso(i + g), acaso(i + g + 31.7));
      float d = length(g + o - f);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return d2 - d1;
}
// 1 onde d < meia, com a beira antisserrilhada.
float linha(float d, float meia) {
  float aa = max(fwidth(d), 1e-5);
  return 1.0 - smoothstep(meia - aa, meia + aa, d);
}
// A crista chapada: reta entre sorteios, duas oitavas (como as serras da cena).
float crista(float x, float s) {
  float c = floor(x * 1.7);
  float c2 = floor(x * 4.3);
  float h = mix(acaso(vec2(c, s)), acaso(vec2(c + 1.0, s)), x * 1.7 - c);
  return 0.65 * h + 0.35 * mix(acaso(vec2(c2, s + 5.0)), acaso(vec2(c2 + 1.0, s + 5.0)), x * 4.3 - c2);
}
void main() {
  vec2 q = vPos - uQuadro.xy;
  vec2 p = vec2(q.x * uQuadro.z + q.y * uQuadro.w, q.y * uQuadro.z - q.x * uQuadro.w) / uMeiaAltura;
  float negativo = step(1.5, uFase);
  vec3 tinta = ${glsl(TINTA_DO_PAINEL)};
  vec3 claro = ${glsl(BRANCO_DO_PAINEL)};
  vec3 ciano = ${glsl(CIANO_DO_PAINEL)};
  vec3 contorno = mix(tinta, claro, negativo);
  vec3 cor = vec3(0.0);
  float alfa = 0.0;
  if (uQual < 0.5) {
    // O núcleo: um disco preto maior que o quadro, a beira ciano e as rachaduras saindo de um foco quente.
    vec2 c0 = vec2(0.42, -0.2);
    float r0 = 1.3;
    float d = length(p - c0) / r0;
    float dentro = linha(d, 1.0);
    cor = mix(cor, tinta, dentro);
    alfa = mix(alfa, 1.0, dentro);
    vec2 foco = c0 + vec2(-0.5, 0.3);
    float perto = 1.0 - smoothstep(0.1, 1.1, length(p - foco));
    float r = rachas((p - c0) * 3.4);
    float zona = smoothstep(0.03, 0.3, perto) * dentro;
    cor = mix(cor, ciano * 0.45, linha(r, 0.12 + 0.1 * perto) * zona * 0.7);
    cor = mix(cor, mix(ciano, claro, 0.25 + 0.35 * negativo), linha(r, 0.03 + 0.06 * perto) * zona);
    cor = mix(cor, ciano, smoothstep(0.84, 0.99, d) * dentro * (0.8 + 0.2 * negativo));
    float fio = linha(abs(d - 1.0) * r0, 0.012);
    cor = mix(cor, contorno, fio);
    alfa = mix(alfa, 1.0, fio);
    cor = mix(cor, claro, exp(-dot(p - foco, p - foco) / 0.006) * dentro);
  } else if (uQual < 1.5) {
    // A serra: a rocha preta, um pico onde o raio cai, a rocha rachando em volta dele e o clarão do golpe.
    vec2 alvo = vec2(0.18, 0.28);
    float h = max(-0.35 + 0.55 * crista(p.x + 3.0, 4.0), alvo.y - 1.15 * abs(p.x - alvo.x));
    float rocha = linha(p.y - h, 0.0);
    cor = mix(cor, tinta, rocha);
    alfa = mix(alfa, 1.0, rocha);
    float fioDaCrista = linha(abs(p.y - h), 0.012) * negativo;
    cor = mix(cor, claro, fioDaCrista);
    alfa = mix(alfa, 1.0, fioDaCrista);
    vec2 v = p - alvo;
    float perto = 1.0 - smoothstep(0.0, 0.9, length(v * vec2(0.75, 1.0)));
    float r = rachas(v * 4.2 + 7.0);
    float zona = smoothstep(0.02, 0.3, perto) * rocha;
    cor = mix(cor, ciano * 0.45, linha(r, 0.12 + 0.1 * perto) * zona * 0.7);
    cor = mix(cor, mix(ciano, claro, 0.3), linha(r, 0.03 + 0.07 * perto) * zona);
    // O raio: um zigue-zague grosso do alto até o pico (o zigue-zague morre perto da ponta: ele acerta o pico).
    float acima = smoothstep(alvo.y - 0.01, alvo.y + 0.03, p.y);
    float xb = alvo.x + (0.17 * (tri(p.y * 1.9 + 0.3) - 0.5) + 0.07 * (tri(p.y * 5.3 + 0.7) - 0.5)) * smoothstep(alvo.y, alvo.y + 0.3, p.y);
    float larg = 0.03 + 0.035 * smoothstep(alvo.y, 0.9, p.y);
    float db = abs(p.x - xb);
    float borda = linha(db, larg + 0.024) * acima;
    cor = mix(cor, mix(tinta, ciano, negativo), borda);
    alfa = mix(alfa, 1.0, borda);
    cor = mix(cor, mix(ciano, claro, negativo), linha(db, larg) * acima);
    float estrela = exp(-length(v) / 0.05) + pow(abs(cos(atan(v.y, v.x) * 4.0)), 24.0) * exp(-length(v) / 0.2);
    float clarao = clamp(estrela, 0.0, 1.0);
    cor = mix(cor, claro, clarao);
    alfa = mix(alfa, 1.0, clarao);
  } else {
    // A bola vista de baixo: o disco toma o alto do quadro, os chicotes descem da beira e dois picos sobem no primeiro plano.
    vec2 c2 = vec2(-0.1, 2.05);
    float r2 = 2.25;
    vec2 v = p - c2;
    float rr = length(v);
    float d = rr / r2;
    float ang = atan(v.y, v.x);
    float n = 26.0;
    float k = floor((ang + 3.14159265) / 6.2831853 * n);
    float h1 = acaso(vec2(k, 2.0));
    float h2 = acaso(vec2(k, 5.0));
    float h3 = acaso(vec2(k, 9.0));
    float aK = (k + 0.25 + 0.5 * h1) / n * 6.2831853 - 3.14159265;
    float comprimento = r2 * (0.18 + 0.35 * h2);
    float ao = rr - r2;
    float lateral = (ang - aK) * rr + 0.05 * (tri(ao * 5.0 + h3 * 3.0) - 0.5) * smoothstep(0.0, 0.1, ao);
    float vivo = step(0.4, h3) * step(-2.95, ang) * step(ang, -0.2);
    float meia = 0.022 * (1.0 - 0.7 * clamp(ao / comprimento, 0.0, 1.0));
    float chicote = linha(abs(lateral), meia) * step(0.0, ao) * (1.0 - smoothstep(0.85 * comprimento, comprimento, ao)) * vivo;
    cor = mix(cor, mix(tinta, claro, negativo), chicote);
    alfa = mix(alfa, 1.0, chicote);
    float halo = exp(-max(ao, 0.0) / 0.06) * step(0.0, ao) * 0.8;
    cor = mix(cor, ciano, halo);
    alfa = mix(alfa, 1.0, halo);
    float dentro = linha(d, 1.0);
    cor = mix(cor, tinta, dentro);
    alfa = mix(alfa, 1.0, dentro);
    cor = mix(cor, ciano, smoothstep(0.9, 0.995, d) * dentro);
    float fio = linha(abs(ao), 0.014);
    cor = mix(cor, contorno, fio);
    alfa = mix(alfa, 1.0, fio);
    float hPico = -0.86 + max(0.0, 0.42 - 1.6 * abs(p.x + 1.15)) + max(0.0, 0.3 - 1.9 * abs(p.x - 1.35)) + 0.06 * crista(p.x + 9.0, 7.0);
    float pico = linha(p.y - hPico, 0.0);
    cor = mix(cor, tinta, pico);
    alfa = mix(alfa, 1.0, pico);
    float fioDoPico = linha(abs(p.y - hPico), 0.01) * negativo;
    cor = mix(cor, claro, fioDoPico);
    alfa = mix(alfa, 1.0, fioDoPico);
  }
  // Recorte por dentro do fio da moldura (o papel desenha o fio; o close não o cobre).
  float fora = foraDoQuadro(vPos);
  float aa = max(fwidth(fora), 1e-5);
  float recorte = 1.0 - smoothstep(${num(-2 * FIO_DA_MOLDURA)} - aa, ${num(-2 * FIO_DA_MOLDURA)} + aa, fora);
  gl_FragColor = vec4(cor * recorte, alfa * recorte);
}`

/** As speed lines da queda: largura de cada faixa e período em que os riscos de uma faixa se repetem (mundo). */
const FAIXA_DOS_RISCOS = 0.13
const PERIODO_DOS_RISCOS = 9

/**
 * As speed lines da queda (mundo): riscos finos paralelos ao eixo, dos lados e atrás da bola, correndo para o alto (o
 * ar passando por ela). Uma faixa em duas tem risco, cada uma com a sua velocidade, comprimento e espessura. Não
 * desenha por cima da bola (o núcleo segue preto) nem na frente dela. Só soma luz.
 */
const FRAG_RISCOS = /* glsl */ `
uniform float uRiscos;
uniform vec2 uCentro;
uniform float uRaio;
uniform float uEstica;
uniform vec2 uEixo;
uniform float uTempo;
varying vec2 vPos;
${ACASO}
void main() {
  vec2 q = vPos - uCentro;
  // atras: ao longo do eixo, para o alto (de onde a bola vem); lado: de lado (mundo).
  float atras = dot(q, uEixo);
  float lado = dot(q, vec2(-uEixo.y, uEixo.x));
  float faixa = floor(lado / ${num(FAIXA_DOS_RISCOS)});
  float h1 = acaso(vec2(faixa, 3.1));
  float h2 = acaso(vec2(faixa, 7.7));
  float h3 = acaso(vec2(faixa, 11.3));
  float comprimento = 1.2 + 2.6 * h3;
  float m = mod(atras - uTempo * (34.0 + 22.0 * h2) + h1 * ${num(PERIODO_DOS_RISCOS)}, ${num(PERIODO_DOS_RISCOS)});
  float risco = step(m, comprimento) * m / comprimento;
  float meio = abs(fract(lado / ${num(FAIXA_DOS_RISCOS)}) - 0.5) * ${num(FAIXA_DOS_RISCOS)};
  float meia = 0.006 + 0.012 * h3;
  float aa = max(fwidth(lado), 1e-5);
  float fio = 1.0 - smoothstep(meia - aa, meia + aa, meio);
  float largura = uRaio * 1.1 + 3.5;
  float perto = (1.0 - smoothstep(largura * 0.6, largura, abs(lado))) * smoothstep(-uRaio * 0.3, uRaio * 0.4, atras);
  float foraDaBola = smoothstep(1.02, 1.2, length(vec2(lado, atras / (1.0 + uEstica))) / uRaio);
  float luz = risco * fio * perto * foraDaBola * step(0.45, h2) * uRiscos;
  gl_FragColor = vec4(mix(${glsl(HALO_PERTO)}, ${glsl(BORDA_DO_TRACO)}, 0.5) * (luz * 0.7), 0.0);
}`

const VERTICE_CORPO = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

/** O raio fino: miolo quase branco e halo ciano curto, só soma luz. É o dos relâmpagos do céu e dos arcos da bola. */
const FRAG_RAIO = /* glsl */ `
varying float vAtraves;
varying float vForca;
void main() {
  float a = vAtraves;
  float nucleo = exp(-a * a / 0.03);
  float halo = exp(-a * a / 0.32) * (1.0 - smoothstep(0.6, 1.0, abs(a)));
  gl_FragColor = vec4((${glsl(BORDA_DO_TRACO)} * nucleo * 1.1 + ${glsl(HALO_PERTO)} * halo * 0.55) * vForca, 0.0);
}`

// ── Mergulho, impacto e céu abrindo (etapa 3b): shaders ──────────────────────

/** O quadro da coluna cobre a largura cheia com a borda tremendo e o halo, e passa do ponto de impacto (as serras tapam o pé). */
const MEIA_LARGURA_DO_QUADRO_DA_COLUNA = MEIA_LARGURA_DA_COLUNA * 1.9
const COMPRIMENTO_DO_QUADRO_DA_COLUNA = COMPRIMENTO_DA_COLUNA + 0.9

/**
 * A coluna de raio (ref-02, ref-05 e ref-06): miolo branco que cobre, borda ciano que treme por degrau (onda larga e
 * dente fino, cada lado com o seu ruído), riscos de velocidade correndo para o chão e um halo que só soma luz. Mais
 * fina dentro da nuvem, larga na base; a ponta que desce é uma lança e estoura em branco. Alfa pré-multiplicado.
 */
const FRAG_COLUNA = /* glsl */ `
uniform float uPonta;
uniform float uLargura;
uniform float uForca;
uniform float uDegrau;
uniform float uTempo;
varying vec2 vUv;
${RUIDO}
void main() {
  // ao = distância do alto do eixo; lado = distância do eixo (mundo).
  float ao = (1.0 - vUv.y) * ${num(COMPRIMENTO_DO_QUADRO_DA_COLUNA)};
  float lado = (vUv.x - 0.5) * ${num(2 * MEIA_LARGURA_DO_QUADRO_DA_COLUNA)};
  float falta = uPonta - ao;
  if (uForca <= 0.0 || falta < -0.1) {
    gl_FragColor = vec4(0.0);
    return;
  }
  float perfil = mix(0.42, 1.0, smoothstep(0.0, ${num(COMPRIMENTO_DA_COLUNA)}, ao));
  float lanca = smoothstep(0.0, 1.8, falta);
  float s = lado > 0.0 ? 17.0 : 0.0;
  float treme = 0.7 + 0.42 * ruido(vec2(ao * 0.8 + uDegrau * 7.3, s + uDegrau * 1.7)) + 0.4 * (ruido(vec2(ao * 4.3 - uDegrau * 3.1, s + 5.0)) - 0.5);
  float meia = max(uLargura * perfil * (0.12 + 0.88 * lanca) * treme, 1e-3);
  float x = abs(lado) / meia;
  float miolo = 1.0 - smoothstep(0.4, 0.62, x);
  float borda = 1.0 - smoothstep(0.7, 1.0, x);
  float halo = exp(-max(x - 0.9, 0.0) * 2.4) * (1.0 - smoothstep(${num(MEIA_LARGURA_DO_QUADRO_DA_COLUNA * 0.7)}, ${num(MEIA_LARGURA_DO_QUADRO_DA_COLUNA)}, abs(lado)));
  float fios = ruido(vec2(lado * 7.0, ao * 0.3 - uTempo * 14.0 + s));
  float cabeca = exp(-falta * falta / 1.4);
  float visivel = smoothstep(-0.1, 0.1, falta);
  vec3 cor = ${glsl(BORDA_DO_TRACO)} * max(miolo, cabeca * borda) + ${glsl(HALO_PERTO)} * (borda * (1.0 - miolo) * (0.55 + 0.7 * fios)) + ${glsl(HALO_LONGE)} * (halo * (1.0 - borda) * 0.4);
  float alfa = max(miolo, borda * 0.55);
  gl_FragColor = vec4(cor * (uForca * visivel), alfa * min(uForca, 1.0) * visivel);
}`

/** O anel de choque é uma elipse deitada (lê como onda no chão, não como bolha): altura sobre largura. */
const ACHATA_O_ANEL = 0.6

/** Anel de onda de choque (o de logo/katana-em-chamas.ts, em mundo): uma frente fina que abre e um rastro que apaga para dentro. Só soma luz. */
const FRAG_ANEL = /* glsl */ `
uniform vec2 uCentro;
uniform float uRaio;
uniform float uForca;
varying vec2 vPos;
void main() {
  float r = length((vPos - uCentro) * vec2(1.0, ${num(1 / ACHATA_O_ANEL)}));
  float a = (r - uRaio) / (0.1 + 0.045 * uRaio);
  float rastro = step(r, uRaio) * exp(-(uRaio - r) / (0.5 + 0.22 * uRaio)) * 0.3;
  gl_FragColor = vec4(${glsl(BORDA_DO_CLARAO)} * ((exp(-a * a) + rastro) * uForca), 0.0);
}`

/**
 * O branco do impacto: branco em volta do ponto de impacto e a cor da borda do clarão nos cantos. Enquanto segura, a
 * borda fecha devagar para dentro (uVida): não é um quadro parado. Cobre a cena (alfa = uBranco).
 */
const FRAG_BRANCO = /* glsl */ `
uniform float uBranco;
uniform float uVida;
uniform vec2 uCentro;
uniform float uMeiaAltura;
varying vec2 vPos;
void main() {
  float r = length((vPos - uCentro) / uMeiaAltura * vec2(0.6, 1.0));
  float borda = smoothstep(0.7 - 0.3 * uVida, 2.3 - 0.7 * uVida, r);
  gl_FragColor = vec4(mix(vec3(1.0), ${glsl(BORDA_DO_CLARAO)}, borda) * uBranco, uBranco);
}`

/** A pluma de fumaça sobe até esta altura acima da cratera (mundo), num quadro deste tamanho. */
const ALTURA_DA_FUMACA = 6
const LARGURA_DO_QUADRO_DA_FUMACA = 9
const ALTURA_DO_QUADRO_DA_FUMACA = 8.5

/**
 * A fumaça da cratera: uma pluma estreita embaixo que abre para cima e é levada pelo vento (o mesmo que leva as nuvens
 * e inclina a chuva). Silhueta escura; só a beira fina pega a luz da cratera, mais acesa perto dela.
 */
const FRAG_FUMACA = /* glsl */ `
uniform float uTempo;
uniform float uFumaca;
uniform float uBrasa;
uniform vec2 uCentro;
varying vec2 vPos;
${RUIDO}
void main() {
  vec2 q = vPos - uCentro;
  float sobe = q.y;
  float altura = 1.6 + ${num(ALTURA_DA_FUMACA)} * uFumaca;
  float deriva = -(0.18 * sobe + 0.025 * sobe * sobe);
  float x = (q.x - deriva) / (0.7 + 0.4 * max(sobe, 0.0));
  if (uFumaca <= 0.0 || sobe < -0.5 || sobe > altura || abs(x) > 1.0) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec2 n = vec2((q.x - deriva * 0.6) * 0.85, sobe * 0.6 - uTempo * 0.5);
  float f = fbm(n + 0.7 * vec2(fbmGrave(n * 1.6 + vec2(3.0, uTempo * 0.1)), fbmGrave(n * 1.6 + vec2(11.0, -uTempo * 0.08))));
  float envelope = (1.0 - smoothstep(0.35, 1.0, abs(x))) * smoothstep(-0.5, 0.2, sobe) * (1.0 - smoothstep(altura * 0.5, altura, sobe));
  float densidade = f * 2.3 * envelope;
  float alfa = smoothstep(0.3, 0.56, densidade) * 0.92 * smoothstep(0.0, 0.15, uFumaca);
  float fina = 1.0 - smoothstep(0.3, 0.7, densidade);
  vec3 cor = vec3(0.012, 0.018, 0.03) + ${glsl(LUZ_DO_KIRIN)} * (uBrasa * fina * exp(-max(sobe, 0.0) * 0.35) * 2.4);
  gl_FragColor = vec4(cor * alfa, alfa);
}`

/** Os destroços: cada caco voa por balística a partir de uTempo (s desde o salto), girando. Antes de saltar não desenha nada. */
const VERTICE_DESTROCOS = /* glsl */ `
attribute vec2 aCanto;
attribute vec4 aVoo;
attribute vec2 aQuina;
uniform float uTempo;
varying vec2 vQuina;
varying vec2 vMundo;
varying float vVivo;
void main() {
  float tau = uTempo - aVoo.w;
  vVivo = step(1e-4, tau);
  float giro = aVoo.z * tau;
  vec2 canto = vec2(aCanto.x * cos(giro) - aCanto.y * sin(giro), aCanto.x * sin(giro) + aCanto.y * cos(giro));
  vec2 p = position.xy + aVoo.xy * tau + vec2(0.0, ${num(-0.5 * GRAVIDADE_DOS_DESTROCOS)} * tau * tau) + canto;
  vQuina = aQuina;
  vMundo = p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vVivo > 0.0 ? p : position.xy, 0.0, 1.0);
}`

/**
 * Caco em silhueta: preto por dentro; só a beira pega a luz da cratera, e apaga quando ele cai atrás da crista. No
 * impact frame (uTinta, como nas serras) é preto chapado e, no negativo, preto com o contorno branco.
 */
const FRAG_DESTROCOS = /* glsl */ `
uniform float uBrasa;
uniform vec2 uCentro;
uniform float uTinta;
uniform float uAlfa;
varying vec2 vQuina;
varying vec2 vMundo;
varying float vVivo;
void main() {
  float beira = max(abs(vQuina.x), abs(vQuina.y));
  vec3 luz = ${glsl(LUZ_DO_KIRIN)} * (1.5 * uBrasa * smoothstep(0.5, 1.0, beira) * exp(-length(vMundo - uCentro) / 4.0) * smoothstep(-4.3, -3.4, vMundo.y));
  if (uTinta > 0.5) luz = ${glsl(BRANCO_DO_PAINEL)} * (step(1.5, uTinta) * smoothstep(0.7, 0.78, beira));
  float alfa = vVivo * uAlfa;
  gl_FragColor = vec4(luz * alfa, alfa);
}`

/** A malha dos destroços: 4 vértices por caco (o centro de onde salta, o canto, o voo e a quina, que dá a beira). */
function montarMalhaDosDestrocos(destrocos: readonly DestrocoDoKirin[]) {
  const QUINAS = [1, 1, -1, 1, -1, -1, 1, -1]
  const posicoes: number[] = []
  const cantos: number[] = []
  const voos: number[] = []
  const quinas: number[] = []
  const indices: number[] = []
  destrocos.forEach((d, i) => {
    for (let k = 0; k < 4; k++) {
      posicoes.push(d.x, d.y, 0)
      cantos.push(d.cantos[2 * k], d.cantos[2 * k + 1])
      voos.push(d.vx, d.vy, d.giro, d.atraso)
      quinas.push(QUINAS[2 * k], QUINAS[2 * k + 1])
    }
    indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  })
  return { posicoes: new Float32Array(posicoes), cantos: new Float32Array(cantos), voos: new Float32Array(voos), quinas: new Float32Array(quinas), indices: new Uint16Array(indices) }
}

/** O céu limpo abre até este raio (mundo): passa de todos os cantos, mesmo na camada de trás, que abre por último. */
const RAIO_DO_CEU_ABERTO = 21
/** Onde o anel do céu nasce: o ponto do eixo da coluna dentro da nuvem (fração do eixo). */
const COLUNA_NA_NUVEM = 0.45
/** A luz da coluna e da cratera nas nuvens e na borda das serras tem este tamanho (mundo), e o clarão da cratera no céu, este raio e esta força. */
const RAIO_DA_LUZ_DO_IMPACTO = 6.5
const RAIO_DA_BRASA_NO_CEU = 2.2
const BRASA_NO_CEU = 0.55
/** No impact frame o papel não tem moldura nem calha: o meio quadro vai para longe da tela (mundo). O mesmo valor põe as speed lines fora dela. */
const MOLDURA_FORA_DA_TELA = 1000

// ── Montagem da cena ─────────────────────────────────────────────────────────

interface Descartavel {
  dispose(): void
}

/** Ao longo do caminho o raio afina até esta fração na ponta. */
const PONTA_DO_RELAMPAGO = 0.4
/** As faíscas da beira do bolsão apagam enquanto a bola cresce entre estas frações do raio cheio (num bolsão enorme virariam riscos compridos). */
const FAISCAS_SOMEM_DE = 0.3
const FAISCAS_SOMEM_ATE = 0.6
/** O alcance da luz da bola nas nuvens (mundo): o da faísca, mais isto por unidade de raio dela (cheia, ~12: o do Kirin a 115%). */
const ALCANCE_DA_LUZ_NA_FAISCA = 2.0
const ALCANCE_DA_LUZ_POR_RAIO = 2.9
/** O quadro da bola passa da borda por isto (mundo): o halo cresce com a carga; enquanto há faísca, as agulhas dela mandam. */
const ALCANCE_DO_HALO = 1.0
const ALCANCE_DO_HALO_NA_CARGA = 3.0
const ALCANCE_DA_FAISCA = 2.6
/** Movimento reduzido: o plasma corre a esta fração da velocidade e não salta por degrau. */
const FLUXO_REDUZIDO = 0.4
/** O plasma salta de leve a cada degrau do crepitar (unidades do ruído): o "boil" do anime, como o traço do Kirin fazia. */
const SALTO_DO_PLASMA = 0.12
/** A crista mais alta das serras fica abaixo disto (mundo). */
const TOPO_DAS_SERRAS_Y = -2.7

/** A malha dos relâmpagos: dois vértices por ponto de cada caminho (um de cada lado), tudo o que o shader precisa em atributos. */
function montarMalhaDosRelampagos(raios: readonly RelampagoDoCeu[]) {
  const posicoes: number[] = []
  const normais: number[] = []
  const dados: number[] = []
  const sementes: number[] = []
  const indices: number[] = []
  let vertices = 0
  for (const r of raios) {
    const n = r.pontos.length / 2
    const ao = [0]
    for (let i = 1; i < n; i++) ao.push(ao[i - 1] + Math.hypot(r.pontos[2 * i] - r.pontos[2 * i - 2], r.pontos[2 * i + 1] - r.pontos[2 * i - 1]))
    const total = ao[n - 1] || 1
    for (let i = 0; i < n; i++) {
      // Normal pela direção entre o ponto de antes e o de depois: a tira dobra sem abrir no canto.
      const antes = Math.max(0, i - 1)
      const depois = Math.min(n - 1, i + 1)
      const dx = r.pontos[2 * depois] - r.pontos[2 * antes]
      const dy = r.pontos[2 * depois + 1] - r.pontos[2 * antes + 1]
      const d = Math.hypot(dx, dy) || 1
      const s = ao[i] / total
      const sorte = acaso(r.semente * 977 + i * 3.17)
      for (const lado of [-1, 1]) {
        posicoes.push(r.pontos[2 * i], r.pontos[2 * i + 1], 0)
        normais.push(-dy / d, dx / d, lado)
        // A ponta chega a este vértice `s * cresce` segundos depois de o raio nascer.
        dados.push(r.inicio, r.vida, s * r.cresce, r.largura)
        sementes.push(r.semente, sorte, 1 - (1 - PONTA_DO_RELAMPAGO) * s)
      }
      if (i > 0) {
        const a = vertices + (i - 1) * 2
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
    vertices += n * 2
  }
  return { posicoes: new Float32Array(posicoes), normais: new Float32Array(normais), dados: new Float32Array(dados), sementes: new Float32Array(sementes), indices: new Uint16Array(indices) }
}

export function criarCenaDoKirin(THREE: ThreeModule, opcoes: OpcoesDaCena): CenaTransicao {
  const reduzir = opcoes.reduzirMovimento
  const lixo: Descartavel[] = []
  const guardar = <X extends Descartavel>(x: X): X => {
    lixo.push(x)
    return x
  }
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 120)
  scene.add(camera)
  let distancia = DISTANCIA_PADRAO
  let aspecto = 16 / 9

  const material = (vertexShader: string, fragmentShader: string, uniforms: Record<string, Three.IUniform>) =>
    guardar(
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        transparent: true,
        // Pré-multiplicado em tudo: alfa 0 soma luz (halo, raio), alfa 1 cobre (corpo, meio do traço, olho).
        premultipliedAlpha: true,
        blending: THREE.NormalBlending,
        // As tiras viram de lado conforme o traço dobra: sem descarte por face.
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: false,
      }),
    )
  const pendurar = (malha: Three.Mesh, nome: string, ordem: number, pai: Three.Object3D) => {
    malha.name = nome
    malha.renderOrder = ordem
    malha.frustumCulled = false
    pai.add(malha)
    return malha
  }
  const plano = guardar(new THREE.PlaneGeometry(1, 1))

  // O céu. Fundo, fiapos e serras dividem os MESMOS objetos de uniform: o que acende numa nuvem acende na serra.
  const luzes = LUZES_DO_CEU.map((l) => new THREE.Vector4(l.x, l.y, l.raio, 0))
  const uLuzes = { value: luzes }
  const uClarao = { value: 0 }
  const uKirinNoCeu = { value: new THREE.Vector3(0, 0, VISTA_ALTURA) }
  const uBolsao = { value: new THREE.Vector4(0, 0, 1, 0) }
  const uTempoDoCeu = { value: 0 }
  const planoDoCeu = guardar(new THREE.PlaneGeometry(90, 60))
  const uFundo = {
    uTempo: uTempoDoCeu,
    uLuzes,
    uClarao,
    uKirin: uKirinNoCeu,
    uBolsao,
    uBordaDoBolsao: { value: 0 },
    uAberto: { value: new THREE.Vector4(0, 0, 0, 0) },
    uBrasa: { value: new THREE.Vector4(PONTO_DO_IMPACTO_DO_KIRIN.x, PISO_DA_CRATERA + 0.2, RAIO_DA_BRASA_NO_CEU, 0) },
    uEstrelas: { value: 0 },
  }
  pendurar(new THREE.Mesh(planoDoCeu, material(VERTICE_FUNDO, FRAG_CEU, uFundo)), 'fundo', 0, scene)

  // Relâmpagos da tempestade (mundo) e faíscas da beira do bolsão (unidades do bolsão: a malha cresce com ele).
  const malhaDeRelampagos = (raios: readonly RelampagoDoCeu[], nome: string, ordem: number) => {
    const dados = montarMalhaDosRelampagos(raios)
    const geometria = guardar(new THREE.BufferGeometry())
    geometria.setAttribute('position', new THREE.BufferAttribute(dados.posicoes, 3))
    geometria.setAttribute('aNormal', new THREE.BufferAttribute(dados.normais, 3))
    geometria.setAttribute('aRaio', new THREE.BufferAttribute(dados.dados, 4))
    geometria.setAttribute('aSemente', new THREE.BufferAttribute(dados.sementes, 3))
    geometria.setIndex(new THREE.BufferAttribute(dados.indices, 1))
    // Movimento reduzido: o raio não estala (nem falha nem sai do lugar) e é mais fraco.
    const uniforms = { uTempo: { value: 0 }, uForca: { value: reduzir ? 0.55 : 1 }, uEscala: { value: 1 }, uTremula: { value: reduzir ? 0 : 1 } }
    return { malha: pendurar(new THREE.Mesh(geometria, material(VERTICE_RELAMPAGO, FRAG_RAIO, uniforms)), nome, ordem, scene), uniforms }
  }
  const relampagos = malhaDeRelampagos(RELAMPAGOS_DO_CEU, 'relampagos', 1)
  const faiscas = malhaDeRelampagos(FAISCAS_DO_BOLSAO, 'faiscasDoBolsao', 3)
  // Os arcos que descem da bola carregada até as serras (mundo): atrás delas, que tapam o pé.
  const arcosNaSerra = malhaDeRelampagos([...DESCIDAS.troncos, ...DESCIDAS.galhos], 'arcosNaSerra', 1.95)

  // A bola: um quadro em volta dela, em mundo (o shader faz a esfera, o halo e a faísca). Os arcos ficam atrás dela,
  // na frente das serras; o crepitar da carga, na frente dela, só na beira.
  const arcos = malhaDeRelampagos(ARCOS_DA_BOLA, 'arcosDaBola', 3.5)
  const crepitar = malhaDeRelampagos(ARCOS_NA_SUPERFICIE, 'crepitar', 4.5)
  const uBola = {
    uCentro: { value: new THREE.Vector2() },
    uRaio: { value: 0 },
    uCarga: { value: 0 },
    uPulso: { value: 0 },
    uFaisca: { value: 0 },
    uBrilho: { value: 1 },
    uTempo: { value: 0 },
    uSalto: { value: new THREE.Vector2() },
    uAlcance: { value: ALCANCE_DO_HALO },
    uFervura: { value: 0 },
    // xy: o eixo da queda (unitário, para baixo); z: quanto a bola estica por ele.
    uEstica: { value: new THREE.Vector3(SENO_DA_COLUNA, -COSSENO_DA_COLUNA, 0) },
  }
  const bola = pendurar(new THREE.Mesh(plano, material(VERTICE_FUNDO, FRAG_BOLA, uBola)), 'bola', 4, scene)

  // Atrás do Kirin, as serras; na frente dele, os fiapos de nuvem e, por cima de tudo, a chuva.
  const uVeu = { uTempo: uTempoDoCeu, uLuzes, uClarao, uKirin: uKirinNoCeu, uBolsao, uRasgo: { value: new THREE.Vector4(0, 0, 1, 1) } }
  pendurar(new THREE.Mesh(planoDoCeu, material(VERTICE_FUNDO, FRAG_VEU, uVeu)), 'veu', 8, scene)
  // As speed lines da queda: na frente dos fiapos, atrás da chuva.
  const uRiscos = {
    uRiscos: { value: 0 },
    uCentro: { value: new THREE.Vector2() },
    uRaio: { value: 1 },
    uEstica: { value: 0 },
    uEixo: { value: new THREE.Vector2(-SENO_DA_COLUNA, COSSENO_DA_COLUNA) },
    uTempo: { value: 0 },
  }
  const riscosDaQueda = pendurar(new THREE.Mesh(planoDoCeu, material(VERTICE_FUNDO, FRAG_RISCOS, uRiscos)), 'riscosDaQueda', 8.5, scene)
  // As serras só ocupam a faixa de baixo: o plano vai do alto da crista mais alta até bem abaixo da vista.
  const planoDasSerras = guardar(new THREE.PlaneGeometry(90, 30))
  const uCratera = { value: new THREE.Vector4(PONTO_DO_IMPACTO_DO_KIRIN.x, MEIA_LARGURA_DA_CRATERA, PISO_DA_CRATERA, 0) }
  const uToque = { value: [new THREE.Vector4(0, ALTURA_DO_TOQUE, ALCANCE_DO_TOQUE, 0), new THREE.Vector4(0, ALTURA_DO_TOQUE, ALCANCE_DO_TOQUE, 0)] }
  const serras = pendurar(new THREE.Mesh(planoDasSerras, material(VERTICE_FUNDO, FRAG_SERRAS, { uLuzes, uClarao, uKirin: uKirinNoCeu, uToque, uCratera, uTinta: { value: 0 }, uAlfa: { value: 1 } })), 'serras', 2, scene)
  serras.position.y = TOPO_DAS_SERRAS_Y - 15

  // Etapa 3b, na cena viva. Atrás das serras (o pé some atrás da crista e elas seguem pretas por dentro): a coluna de
  // raio, os ramos dela, a fumaça da cratera e o anel de choque. Na frente delas: o respingo rasteiro com as faíscas da
  // cratera e, por cima do Kirin, os destroços.
  const uColuna = { uPonta: { value: 0 }, uLargura: { value: 0 }, uForca: { value: 0 }, uDegrau: { value: 0 }, uTempo: { value: 0 } }
  const coluna = pendurar(new THREE.Mesh(plano, material(VERTICE_CORPO, FRAG_COLUNA, uColuna)), 'coluna', 1.5, scene)
  const meioDaColuna = noEixoDaColuna(COMPRIMENTO_DO_QUADRO_DA_COLUNA / COMPRIMENTO_DA_COLUNA / 2)
  coluna.position.set(meioDaColuna[0], meioDaColuna[1], 0)
  coluna.scale.set(2 * MEIA_LARGURA_DO_QUADRO_DA_COLUNA, COMPRIMENTO_DO_QUADRO_DA_COLUNA, 1)
  // O quadro deita com o eixo: o lado de cima dele aponta para o alto da coluna.
  coluna.rotation.z = (INCLINACAO_DA_COLUNA_GRAUS * Math.PI) / 180
  const ramosDaColuna = malhaDeRelampagos(RAMOS_DA_COLUNA, 'ramosDaColuna', 1.7)
  const centroDoImpacto = new THREE.Vector2(PONTO_DO_IMPACTO_DO_KIRIN.x, PONTO_DO_IMPACTO_DO_KIRIN.y)
  const uFumaca = { uTempo: { value: 0 }, uFumaca: { value: 0 }, uBrasa: { value: 0 }, uCentro: { value: new THREE.Vector2(PONTO_DO_IMPACTO_DO_KIRIN.x, PISO_DA_CRATERA + 0.15) } }
  const fumaca = pendurar(new THREE.Mesh(plano, material(VERTICE_FUNDO, FRAG_FUMACA, uFumaca)), 'fumaca', 1.8, scene)
  fumaca.scale.set(LARGURA_DO_QUADRO_DA_FUMACA, ALTURA_DO_QUADRO_DA_FUMACA, 1)
  // O vento leva a pluma para a esquerda: o quadro vai deslocado para lá.
  fumaca.position.set(PONTO_DO_IMPACTO_DO_KIRIN.x - 1.8, PISO_DA_CRATERA - 0.4 + ALTURA_DO_QUADRO_DA_FUMACA / 2, 0)
  const uAnel = { uCentro: { value: centroDoImpacto }, uRaio: { value: 0 }, uForca: { value: 0 } }
  const anel = pendurar(new THREE.Mesh(planoDoCeu, material(VERTICE_FUNDO, FRAG_ANEL, uAnel)), 'anel', 1.9, scene)
  const respingo = malhaDeRelampagos([...RESPINGO_DO_KIRIN, ...FAISCAS_DA_CRATERA], 'respingo', 2.5)
  const malhaDosDestrocos = montarMalhaDosDestrocos(DESTROCOS_DO_KIRIN)
  const geometriaDosDestrocos = guardar(new THREE.BufferGeometry())
  geometriaDosDestrocos.setAttribute('position', new THREE.BufferAttribute(malhaDosDestrocos.posicoes, 3))
  geometriaDosDestrocos.setAttribute('aCanto', new THREE.BufferAttribute(malhaDosDestrocos.cantos, 2))
  geometriaDosDestrocos.setAttribute('aVoo', new THREE.BufferAttribute(malhaDosDestrocos.voos, 4))
  geometriaDosDestrocos.setAttribute('aQuina', new THREE.BufferAttribute(malhaDosDestrocos.quinas, 2))
  geometriaDosDestrocos.setIndex(new THREE.BufferAttribute(malhaDosDestrocos.indices, 1))
  const uDestrocos = { uTempo: { value: 0 }, uBrasa: { value: 0 }, uCentro: { value: centroDoImpacto }, uTinta: { value: 0 }, uAlfa: { value: 1 } }
  const destrocos = pendurar(new THREE.Mesh(geometriaDosDestrocos, material(VERTICE_DESTROCOS, FRAG_DESTROCOS, uDestrocos)), 'destrocos', 7.6, scene)
  const centroDoCeuAberto = noEixoDaColuna(COLUNA_NA_NUVEM)
  const uChuva = { uTempo: uTempoDoCeu, uForca: { value: 1 }, uLuz: { value: 0 }, uSopro: { value: new THREE.Vector4(0, 0, 0, RAIO_DO_SOPRO) } }
  pendurar(new THREE.Mesh(planoDoCeu, material(VERTICE_FUNDO, FRAG_CHUVA, uChuva)), 'chuva', 9, scene)

  // Tudo o que é da cena viva vai para um grupo: o painel de mangá troca a cena inteira por um quadro chapado.
  const vivo = new THREE.Group()
  vivo.name = 'vivo'
  for (const objeto of scene.children.filter((filho) => filho !== camera)) vivo.add(objeto)
  scene.add(vivo)

  // Painéis de mangá: o papel (com as speed lines e a moldura), a tinta e o traço chapado, num close do próprio desenho.
  const uQuadro = { value: new THREE.Vector4(0, 0, 1, 0) }
  const uMeioQuadro = { value: new THREE.Vector2(1, 1) }
  const uFase = { value: 0 }
  const paineis = new THREE.Group()
  paineis.name = 'paineis'
  scene.add(paineis)
  const uPapel = { uFase, uQuadro, uMeioQuadro, uSemente: { value: 0 }, uMeiaAltura: { value: VISTA_ALTURA / 2 } }
  pendurar(new THREE.Mesh(planoDoCeu, material(VERTICE_FUNDO, FRAG_PAPEL, uPapel)), 'painel', 20, paineis)
  // O close da bola chapado por cima do papel, só nos painéis da carga (no impact frame, não).
  const uClose = { uFase, uQuadro, uMeioQuadro, uQual: { value: 0 }, uMeiaAltura: { value: VISTA_ALTURA / 2 } }
  const closeDoPainel = pendurar(new THREE.Mesh(planoDoCeu, material(VERTICE_FUNDO, FRAG_CLOSE, uClose)), 'closeDoPainel', 21, paineis)
  // O branco do impacto (por cima da cena viva) e o impact frame que sai dele: o papel é o do painel de mangá (speed
  // lines a partir do ponto de impacto, moldura fora da tela), com as serras e os destroços chapados por cima. As mesmas
  // malhas chapadas, quase transparentes, são o vulto que se adivinha no fim do branco.
  const uBranco = { uBranco: { value: 0 }, uVida: { value: 0 }, uCentro: { value: centroDoImpacto }, uMeiaAltura: { value: VISTA_ALTURA / 2 } }
  const branco = pendurar(new THREE.Mesh(planoDoCeu, material(VERTICE_FUNDO, FRAG_BRANCO, uBranco)), 'branco', 10, scene)
  const impacto = new THREE.Group()
  impacto.name = 'impacto'
  scene.add(impacto)
  const uSerrasDoImpacto = { uLuzes, uClarao, uKirin: uKirinNoCeu, uToque, uCratera, uTinta: { value: 1 }, uAlfa: { value: 1 } }
  const serrasDoImpacto = pendurar(new THREE.Mesh(planoDasSerras, material(VERTICE_FUNDO, FRAG_SERRAS, uSerrasDoImpacto)), 'serrasDoImpacto', 23, impacto)
  serrasDoImpacto.position.copy(serras.position)
  const uDestrocosDoImpacto = { uTempo: uDestrocos.uTempo, uBrasa: uDestrocos.uBrasa, uCentro: uDestrocos.uCentro, uTinta: uSerrasDoImpacto.uTinta, uAlfa: uSerrasDoImpacto.uAlfa }
  pendurar(new THREE.Mesh(geometriaDosDestrocos, material(VERTICE_DESTROCOS, FRAG_DESTROCOS, uDestrocosDoImpacto)), 'destrocosDoImpacto', 24, impacto)

  function atualizar(t: number) {
    const e = estadoDoKirin(t, reduzir)
    const tt = Math.min(R.fim, Math.max(0, t))
    const { raio, centro, carga } = e.bola
    const cx = centro.x
    const cy = centro.y

    // Céu: as luzes dos relâmpagos, a da bola (ela acende nuvens e serras conforme cresce) e o bolsão em volta dela.
    uTempoDoCeu.value = e.nuvens
    luzes[0].w = e.nuvemAcesa
    luzes[1].w = e.relampago1
    luzes[2].w = e.relampago2
    luzes[3].w = e.relampagoDaSerra
    // A luz da bola nas nuvens e na borda das serras anda com ela (na queda o horizonte acende antes do toque) e, depois
    // do toque, é a brasa da cratera.
    let luzX = cx
    let luzY = cy
    let luzRaio = ALCANCE_DA_LUZ_NA_FAISCA + ALCANCE_DA_LUZ_POR_RAIO * raio
    if (e.cratera > 0) {
      luzX = PONTO_DO_IMPACTO_DO_KIRIN.x
      luzY = PONTO_DO_IMPACTO_DO_KIRIN.y + 0.5
      luzRaio = RAIO_DA_LUZ_DO_IMPACTO
    } else if (e.mergulho > 0) {
      luzY += 0.5 * e.mergulho
      luzRaio += (RAIO_DA_LUZ_DO_IMPACTO - luzRaio) * e.mergulho
    }
    uClarao.value = e.clarao
    uKirinNoCeu.value.set(luzX, luzY, luzRaio)
    const raioDoBolsao = e.raioDoBolsao * VISTA_ALTURA
    uBolsao.value.set(cx, cy, raioDoBolsao, e.bolsao)
    uFundo.uBordaDoBolsao.value = e.bordaDoBolsao
    relampagos.uniforms.uTempo.value = tt
    faiscas.uniforms.uTempo.value = tt
    faiscas.uniforms.uEscala.value = raioDoBolsao
    faiscas.malha.scale.setScalar(raioDoBolsao)
    faiscas.malha.position.set(cx, cy, 0)
    faiscas.uniforms.uForca.value = (reduzir ? 0.55 : 1) * e.bolsao * (1 - span(raio / RAIO_DA_BOLA_CHEIA, FAISCAS_SOMEM_DE, FAISCAS_SOMEM_ATE))
    faiscas.malha.visible = faiscas.uniforms.uForca.value > 0
    // Os fiapos abrem a partir do centro da bola (onde a faísca acende).
    uVeu.uRasgo.value.set(cx, cy, e.rasgo * VISTA_ALTURA, e.veu)
    uChuva.uForca.value = e.chuva
    // A chuva pega a luz do céu: clareia com o relâmpago e com a bola.
    uChuva.uLuz.value = Math.min(1.5, 0.4 * e.nuvemAcesa + e.relampago1 + e.relampago2 + e.relampagoDaSerra + 0.8 * uClarao.value)
    uChuva.uSopro.value.set(cx, cy, 0, RAIO_DO_SOPRO)

    // A bola e os arcos dela (o tempo dos arcos é o da cena: quem nasce e quem some sai do roteiro, não de um relógio).
    uBola.uCentro.value.set(cx, cy)
    uBola.uRaio.value = raio
    uBola.uCarga.value = carga
    uBola.uPulso.value = e.bola.pulso
    uBola.uFaisca.value = e.bola.faisca
    uBola.uBrilho.value = e.brilho
    uBola.uTempo.value = reduzir ? tt * FLUXO_REDUZIDO : tt
    uBola.uSalto.value.set(reduzir ? 0 : SALTO_DO_PLASMA * acaso(e.degrau * 3.17 + 0.3), reduzir ? 0 : SALTO_DO_PLASMA * acaso(e.degrau * 5.41 + 2.1))
    const alcance = Math.max(ALCANCE_DO_HALO + ALCANCE_DO_HALO_NA_CARGA * carga, e.bola.faisca > 0 ? ALCANCE_DA_FAISCA : 0)
    uBola.uAlcance.value = alcance
    uBola.uFervura.value = e.fervura
    uBola.uEstica.value.z = e.estica
    // Esticada, a bola passa do raio pelo eixo: o quadro cresce junto.
    const meioQuadroDaBola = raio * (1 + e.estica) + alcance
    bola.scale.set(2 * meioQuadroDaBola, 2 * meioQuadroDaBola, 1)
    bola.position.set(cx, cy, 0)
    bola.visible = raio > 0 || e.bola.faisca > 0
    arcos.uniforms.uTempo.value = tt
    arcos.malha.position.set(cx, cy, 0)
    arcos.malha.visible = tt >= R.desenhoInicio && tt < R.recuoInicio
    // Carga máxima: o crepitar na beira anda com a bola; os arcos que descem até as serras acendem a crista onde tocam.
    crepitar.uniforms.uTempo.value = tt
    crepitar.malha.position.set(cx, cy, 0)
    crepitar.malha.visible = tt >= R.rugidoInicio && tt < R.recuoInicio
    arcosNaSerra.uniforms.uTempo.value = tt
    arcosNaSerra.malha.visible = tt >= R.rugidoInicio && tt < R.mergulhoInicio
    uToque.value[0].set(e.toqueAX, ALTURA_DO_TOQUE, ALCANCE_DO_TOQUE, e.toqueA)
    uToque.value[1].set(e.toqueBX, ALTURA_DO_TOQUE, ALCANCE_DO_TOQUE, e.toqueB)
    // A queda: as speed lines correm em volta da bola (não por cima dela).
    uRiscos.uRiscos.value = e.riscos
    uRiscos.uCentro.value.set(cx, cy)
    uRiscos.uRaio.value = Math.max(raio, 1e-3)
    uRiscos.uEstica.value = e.estica
    uRiscos.uTempo.value = tt
    riscosDaQueda.visible = e.riscos > 0

    // A coluna de raio, os ramos, o respingo, o anel, a fumaça, os destroços e a cratera: o tempo deles é o da cena.
    uColuna.uPonta.value = e.pontaDaColuna * COMPRIMENTO_DA_COLUNA + (e.pontaDaColuna >= 1 ? COMPRIMENTO_DO_QUADRO_DA_COLUNA - COMPRIMENTO_DA_COLUNA : 0)
    uColuna.uLargura.value = e.larguraDaColuna * MEIA_LARGURA_DA_COLUNA
    uColuna.uForca.value = e.coluna
    uColuna.uDegrau.value = e.degrau
    uColuna.uTempo.value = tt
    coluna.visible = e.coluna > 0
    ramosDaColuna.uniforms.uTempo.value = tt
    ramosDaColuna.malha.visible = tt >= R.mergulhoInicio && tt < COLUNA_SOME_S
    respingo.uniforms.uTempo.value = tt
    respingo.malha.visible = tt >= R.anelInicio
    uAnel.uRaio.value = e.anel * VISTA_ALTURA
    uAnel.uForca.value = e.forcaDoAnel
    anel.visible = e.forcaDoAnel > 0
    uFumaca.uTempo.value = tt
    uFumaca.uFumaca.value = e.fumaca
    uFumaca.uBrasa.value = e.brasaDaCratera
    fumaca.visible = e.fumaca > 0
    uDestrocos.uTempo.value = e.destrocos
    uDestrocos.uBrasa.value = e.brasaDaCratera
    destrocos.visible = e.destrocos > 0 && e.destrocos < VOO_DOS_DESTROCOS_S
    uCratera.value.w = e.cratera
    // O céu abre em anel a partir de onde a coluna furou a nuvem; a beira acende enquanto ainda há nuvem para consumir.
    uFundo.uAberto.value.set(centroDoCeuAberto[0], centroDoCeuAberto[1], (1 - e.nuvensNoCeu) * RAIO_DO_CEU_ABERTO, 1.6 * e.nuvensNoCeu)
    uFundo.uBrasa.value.w = BRASA_NO_CEU * e.brasaDaCratera
    uFundo.uEstrelas.value = e.estrelas
    uBranco.uBranco.value = e.branco
    uBranco.uVida.value = span(tt, R.impacto, R.brancoFim)
    branco.visible = e.branco > 0
    // Impact frame: o papel do painel sem moldura, com o meio das speed lines no ponto de impacto. No quadro de silhueta
    // o papel é liso (as speed lines nascem além da tela); no negativo elas saem do impacto. Os uniforms vão em todo
    // quadro: a cena é função pura de t.
    const impactando = e.faseDoImpacto > 0
    const noPainel = e.faseDoPainel > 0
    uSerrasDoImpacto.uTinta.value = Math.max(1, e.faseDoImpacto)
    uSerrasDoImpacto.uAlfa.value = impactando ? 1 : e.vultoNoBranco
    impacto.visible = impactando || e.vultoNoBranco > 0
    const meiaAltura = distancia * TAN_MEIO_FOV
    if (noPainel) {
      // Painel de mangá da carga: a cena viva some e entra o quadrinho inclinado com o close da vez, chapado.
      const painel = PAINEIS_DA_BOLA[e.painel]
      uQuadro.value.set(0, 0, Math.cos(painel.inclina), Math.sin(painel.inclina))
      uMeioQuadro.value.set(meiaAltura * aspecto * LARGURA_DO_QUADRO, meiaAltura * ALTURA_DO_QUADRO)
      uFase.value = e.faseDoPainel
      uPapel.uSemente.value = 11 + 7 * e.painel + e.faseDoPainel
      uPapel.uMeiaAltura.value = meiaAltura
    } else {
      uQuadro.value.set(PONTO_DO_IMPACTO_DO_KIRIN.x, PONTO_DO_IMPACTO_DO_KIRIN.y, 1, 0)
      uMeioQuadro.value.set(MOLDURA_FORA_DA_TELA, MOLDURA_FORA_DA_TELA)
      uFase.value = e.faseDoImpacto
      uPapel.uSemente.value = 53 + e.faseDoImpacto
      uPapel.uMeiaAltura.value = e.faseDoImpacto === 2 ? meiaAltura : MOLDURA_FORA_DA_TELA
    }
    uClose.uQual.value = Math.max(0, e.painel)
    uClose.uMeiaAltura.value = meiaAltura
    closeDoPainel.visible = noPainel
    // Enquanto o branco segura (cheio) a cena viva nem é desenhada.
    vivo.visible = !noPainel && !impactando && e.branco < 1
    paineis.visible = noPainel || impactando

    camera.position.set(e.cameraX, e.cameraY, distancia)
    return { fade: e.fade }
  }

  function ajustarTela(novo: number) {
    aspecto = Math.max(0.2, novo)
    distancia = Math.max(VISTA_ALTURA / 2 / TAN_MEIO_FOV, VISTA_LARGURA / 2 / (TAN_MEIO_FOV * aspecto))
    camera.aspect = aspecto
    camera.updateProjectionMatrix()
    camera.position.z = distancia
  }

  function descartar() {
    for (const coisa of lixo) coisa.dispose()
    lixo.length = 0
  }

  ajustarTela(16 / 9)
  atualizar(0)

  return { scene, camera, atualizar, ajustarTela, criarSom: (kit: KitDeSom) => criarSomDoKirin(kit, reduzir), descartar }
}

// ── Som (sintetizado) ────────────────────────────────────────────────────────

/**
 * Etapa 4a (11/11/2026): o som da cena, todo sintetizado (osciladores, o ruído do kit e grãos de arco feitos uma vez
 * em JS; nenhum arquivo de áudio). Ele é função dos tempos do roteiro: cada pista dispara uma vez em `atualizar(t)` e
 * agenda o que é dela no relógio do contexto; `reiniciar()` cala a passada e esquece o que tocou. O que varia sai de
 * `semente`, nunca de Math.random.
 *
 * Etapa A3 (17/11/2026): as pistas que eram do Kirin viraram da bola. O olho virou a IGNIÇÃO da faísca (3,5 s); os
 * estalos do traço, os ARCOS CONVERGINDO (um por arco que chega na bola, mais fortes conforme ela cresce); o fôlego e o
 * rugido, o ZUMBIDO DE CARGA (7,0 a 9,5 s), que sobe, crepita junto com os arcos da beira e pulsa na batida da imagem
 * (`batidaDaCarga`, de 1,6 a 3,2 por segundo). O recuo continua sugado e a queda virou um whoosh que sobe até o toque.
 *
 * A ordem de volume é a da cena: o estrondo do toque (10,3 s) é o ponto mais alto, a carga vem depois e a tempestade
 * do começo fica bem abaixo. Enquanto o branco segura o mundo some (sobra a cauda do estrondo e um zunido de ouvido) e
 * volta com o anel de choque.
 *
 * Movimento reduzido (o critério de logo/mascara-caveira.ts): trovões, carga e estrondo tocam a 60%; a chuva fica como
 * está; a carga respira pela metade, como a borda. E o que a imagem não mostra nesse modo também não soa: os golpes dos
 * painéis e do impact frame, a sucção do recuo e o zunido do branco.
 */
const FORCA_DO_SOM_REDUZIDO = 0.6
/** A chuva entra em fade neste tempo (som que entra de uma vez é um degrau). */
const CHUVA_ENTRA_S = 1.1
/** No recuo a chuva quase some por um instante: o som é sugado para dentro da bola. */
const SOME_A_CHUVA_NO_RECUO = 0.85
/** O zumbido elétrico cede lugar ao da carga quando ela entra e volta inteiro entre este tempo e o recuo. */
const ZUMBIDO_VOLTA_DE_S = 8.9
/** O zumbido da carga entra neste tempo (sem degrau) e parte destes valores: volume (fração do cheio) e altura. */
const CARGA_ENTRA_S = 0.12
const CARGA_PARTE_DE = 0.4
/** Entre duas batidas o zumbido da carga cai até 1 menos isto (a borda cai 0,22: o ouvido pede mais que o olho). */
const VALE_DA_CARGA_NO_SOM = 0.5
/** A nota do zumbido da carga em 7,0 s (Hz); sobe uma oitava até o recuo e mais meia no recuo. */
const NOTA_DA_CARGA = 131
/** As batidas que viram pulso de som param este tempo antes do recuo (a da entrada dele é da sucção). */
const PULSO_ANTES_DO_RECUO_S = 0.1
/** A nota mais grave do zumbido elétrico (Hz); sobe com o crescimento e dispara no recuo. */
const NOTA_DO_ZUMBIDO = 62
/** O ribombo do ramo na serra chega este tempo depois do estalo (a serra é longe). */
const RIBOMBO_DO_RAMO_CHEGA_S = 0.28
/** O ribombo longo do impacto começa aqui, com a cena já de volta. */
const RIBOMBO_DO_IMPACTO_S = 11.0
/** A segunda leva do respingo vem este tempo depois da primeira (o mesmo de `roteiroDoRespingo`; o teste confere). */
const SEGUNDA_LEVA_DO_RESPINGO_S = 0.26
/** A cena some em preto de 13,2 a 14,0 s; o som apaga neste tempo e o arquivo termina em silêncio. */
const APAGA_O_SOM_S = 0.55
/** Nos painéis de mangá o mundo abaixa para isto; no branco do impacto, para quase nada (com movimento reduzido o branco é um véu: abaixa menos). */
const MUNDO_NO_PAINEL = 0.42
const MUNDO_NO_BRANCO = 0.04
const MUNDO_NO_VEU_SUAVE = 0.5
/** O whoosh da queda larga este tempo antes do toque: o estrondo entra limpo, sem pausa que se ouça. */
const RASGO_LARGA_ANTES_S = 0.035

// Volumes (amplitude antes do limitador). A hierarquia é a do plano: estrondo > carga > resto; a tempestade bem abaixo.
const NIVEL_DA_CHUVA = 0.02
const NIVEL_DO_VENTO = 0.012
const NIVEL_DOS_ESTALIDOS = 0.14
const NIVEL_DO_ZUMBIDO = 0.45
const NIVEL_DO_RONCO = 0.06
const NIVEL_DOS_ARCOS = 0.22
const NIVEL_DO_ZIP = 0.05
const NIVEL_DO_ENGOLE = 0.07
const NIVEL_DA_CARGA = 0.3
const NIVEL_DO_CHIADO_NA_CARGA = 0.035
const NIVEL_DO_SUB_NA_CARGA = 0.08
const NIVEL_DO_CREPITAR = 0.13
const NIVEL_DO_PULSO = 0.22
const NIVEL_DA_RAJADA = 0.16
const NIVEL_DO_RASGO = 0.16
const NIVEL_DO_WHOOSH = 0.12
const NIVEL_DOS_RAMOS = 0.14
const NIVEL_DO_ZUNIDO = 0.014
const NIVEL_DO_RESPINGO = 0.22
const NIVEL_DAS_PEDRAS = 0.09
const NIVEL_DAS_FAISCAS = 0.09
/** Saída: tudo passa pelo limitador (que só trabalha no estrondo) e por um teto fixo depois dele. */
const VOLUME_DO_SOM = 1
const TETO_DO_SOM = 0.7
const VOLTA_DO_ECO = 0.2

/** Os parâmetros contínuos do som em `t` (as pistas longas agendam as rampas a partir daqui). */
export interface EstadoDoSomDoKirin {
  /** Chuva (0 a 1): entra em fade, some com a chuva da imagem (zero em `chuvaFim`) e quase some no recuo. */
  chuva: number
  /** Vento baixo (0 a 1): fica depois da chuva; é a noite quieta do fim. */
  vento: number
  /** Zumbido elétrico: nasce com a bola, cresce com ela, cede um pouco à carga e é sugado no recuo. */
  zumbido: number
  /** Altura do zumbido, em vezes a nota de partida. */
  altura: number
  /** O ronco grave da chegada (0 a 1). */
  ronco: number
  /** O zumbido da carga (0 a 1): entra em 7,0 s, sobe até o recuo e pulsa na batida da imagem; some quando a queda parte. */
  carga: number
  /** Altura do zumbido da carga, em vezes `NOTA_DA_CARGA`: sobe uma oitava de 7,0 a 9,5 s e mais meia no recuo. */
  alturaDaCarga: number
  /** O whoosh da queda (0 a 1): cresce acelerando até o toque. */
  queda: number
}

export function estadoDoSomDoKirin(t: number, reduzir: boolean): EstadoDoSomDoKirin {
  const tt = Math.min(R.fim, Math.max(0, t))
  const e = estadoDoKirin(tt, reduzir)
  const forca = reduzir ? FORCA_DO_SOM_REDUZIDO : 1
  // A sucção do recuo cresce ao contrário (devagar e, no fim, de uma vez); com movimento reduzido não há recuo.
  const sugado = reduzir ? 0 : Math.pow(span(tt, R.recuoInicio, R.mergulhoInicio), 2)
  const noRecuo = sugado * (1 - span(tt, R.mergulhoInicio, R.mergulhoInicio + 0.25))
  const cresce = span(tt, R.desenhoInicio, R.cresceFim)
  const cede = span(tt, R.rugidoInicio, R.bocaAbre + 0.1)
  // + 0: easeInOutSine(0) devolve zero negativo.
  const entra = easeInOutSine(span(tt, 0, CHUVA_ENTRA_S)) + 0
  // A carga pulsa com a MESMA batida da borda (o vale do som é mais fundo; com movimento reduzido, pela metade, como o dela).
  const { batida, forca: pulsoDaCarga } = batidaDaCarga(tt)
  const sobe = span(tt, R.rugidoInicio, R.recuoInicio)
  const sugaACarga = span(tt, R.recuoInicio, R.mergulhoInicio)
  return {
    chuva: entra * e.chuva * (1 - SOME_A_CHUVA_NO_RECUO * noRecuo),
    vento: entra * (0.55 + 0.45 * e.chuva),
    zumbido:
      forca * span(tt, R.desenhoInicio, R.desenhoInicio + 0.2) * (0.1 + 0.9 * Math.pow(cresce, 2.2)) * (1 - 0.45 * cede * (1 - span(tt, ZUMBIDO_VOLTA_DE_S, R.rugidoFim))) * (1 + 0.6 * sugado) * (1 - span(tt, R.mergulhoInicio, R.mergulhoInicio + 0.12)),
    altura: 1 + 0.6 * Math.pow(cresce, 1.3) + 0.7 * sugado,
    ronco: forca * span(tt, RONCO_INICIO_S, RONCO_CHEIO_S) * (1 - 0.5 * span(tt, RONCO_CHEIO_S, R.cresceFim)) * (1 - span(tt, R.recuoInicio, R.mergulhoInicio)),
    carga:
      forca *
      span(tt, R.rugidoInicio, R.rugidoInicio + CARGA_ENTRA_S) *
      (CARGA_PARTE_DE + (1 - CARGA_PARTE_DE) * Math.pow(sobe, 1.5)) *
      (1 - (reduzir ? 0.5 : 1) * VALE_DA_CARGA_NO_SOM * (1 - batida) * pulsoDaCarga) *
      Math.pow(1 - sugaACarga, 2),
    alturaDaCarga: 1 + Math.pow(sobe, 1.2) + 0.5 * sugaACarga,
    // A queda já nasce com corpo (entra em 30 ms, no lugar da sucção que cortou): sem isso ficavam 0,2 s de quase silêncio antes de ela se ouvir.
    queda: tt < R.impacto ? forca * span(tt, R.mergulhoInicio, R.mergulhoInicio + 0.03) * (0.15 + 0.85 * Math.pow(span(tt, R.mergulhoInicio, R.impacto), 1.6)) : 0,
  }
}

const VARIANTES_DE_ARCO = 4

/** Um arco que converge, para o som: quando nasce longe e quando a ponta chega na bola, força (0 a 1), lado e grão. */
export interface ArcoQueConverge {
  nasce: number
  chega: number
  forca: number
  pan: number
  variante: number
}

/** A força do som de um arco é `(isto + raio da bola / raio cheio)`, normalizada: o primeiro já se ouve, e cresce com ela. */
const FORCA_DO_ARCO_NASCENDO = 0.25
/** O lado (pan) de um arco: x de onde ele nasce, em meias larguras da vista, com este ganho (e no máximo 0,9). */
const LADO_DO_ARCO = 1.2

/**
 * Os arcos convergindo (3,6 a 7,0 s), tirados da imagem: um por tronco de `ARCOS_DA_BOLA` que chega na bola (os de
 * `CHEGADAS_DOS_ARCOS`), do lado de onde ele nasce, com a força crescendo com o raio da bola na chegada.
 */
function roteiroDosArcosQueConvergem(): ArcoQueConverge[] {
  const rnd = semente(4409)
  const chegadas = new Set(CHEGADAS_DOS_ARCOS)
  return ARCOS_DA_BOLA.filter((r) => chegadas.has(r.inicio + r.cresce)).map((r) => {
    const chega = r.inicio + r.cresce
    return {
      nasce: r.inicio,
      chega,
      forca: (FORCA_DO_ARCO_NASCENDO + raioDaBolaEm(chega) / RAIO_DA_BOLA_CHEIA) / (1 + FORCA_DO_ARCO_NASCENDO),
      pan: Math.max(-0.9, Math.min(0.9, (LADO_DO_ARCO * r.pontos[0]) / (VISTA_LARGURA / 2))),
      variante: Math.floor(rnd() * VARIANTES_DE_ARCO),
    }
  })
}

export const ARCOS_QUE_CONVERGEM: readonly ArcoQueConverge[] = roteiroDosArcosQueConvergem()

/**
 * As batidas da carga (s) que viram pulso de som: onde a fase de `batidaDaCarga` passa por uma volta inteira (a borda
 * no pico). A frequência sobe em reta, então a volta n cai na raiz de f0·d + k·d²/2 = n.
 */
function roteiroDosPulsosDaCarga(): number[] {
  const f0 = PULSO_DA_CARGA_HZ_INICIO
  const k = (PULSO_DA_CARGA_HZ_FIM - PULSO_DA_CARGA_HZ_INICIO) / (R.recuoInicio - R.rugidoInicio)
  const lista: number[] = []
  for (let n = 1; ; n++) {
    const quando = R.rugidoInicio + (Math.sqrt(f0 * f0 + 2 * k * n) - f0) / k
    if (quando >= R.recuoInicio - PULSO_ANTES_DO_RECUO_S) return lista
    lista.push(quando)
  }
}

export const PULSOS_DA_CARGA: readonly number[] = roteiroDosPulsosDaCarga()

/** Uma pedra que cai: quando toca o chão, de que lado e o tamanho (mundo). */
export interface PedraDoSom {
  quando: number
  pan: number
  tamanho: number
}

const PEDRAS_QUE_SOAM = 16

/**
 * As pedras que se ouvem cair: a balística é a dos destroços da imagem (sobe com `vy`, cai com a gravidade deles e toca o
 * chão na altura de onde saltou). Só as que caem com a cena de volta e antes de ela apagar; das que sobram, as maiores.
 */
function roteiroDasPedras(): PedraDoSom[] {
  const todas = DESTROCOS_DO_KIRIN.map((d) => {
    let tamanho = 0
    for (let k = 0; k < d.cantos.length; k += 2) tamanho = Math.max(tamanho, Math.hypot(d.cantos[k], d.cantos[k + 1]))
    const voo = (2 * d.vy) / GRAVIDADE_DOS_DESTROCOS
    return { quando: DESTROCOS_SALTAM_S + d.atraso + voo, pan: Math.max(-0.9, Math.min(0.9, (d.x + d.vx * voo) / (VISTA_LARGURA / 2))), tamanho }
  })
  return todas
    .filter((p) => p.quando > R.anelInicio + 0.08 && p.quando < R.somePretoInicio - 0.2)
    .sort((a, b) => b.tamanho - a.tamanho)
    .slice(0, PEDRAS_QUE_SOAM)
    .sort((a, b) => a.quando - b.quando)
}

export const PEDRAS_DO_KIRIN: readonly PedraDoSom[] = roteiroDasPedras()

/** Distorção de válvula (tanh), feita uma vez: é o que deixa a carga e a queda ásperas. */
const CURVA_DE_VALVULA = (() => {
  const n = 1024
  const k = 7
  const c = new Float32Array(n)
  for (let i = 0; i < n; i++) c[i] = Math.tanh(k * ((i / (n - 1)) * 2 - 1)) / Math.tanh(k)
  return c
})()

function filtro(ctx: BaseAudioContext, tipo: BiquadFilterType, frequencia: number, q = 0.7): BiquadFilterNode {
  const f = ctx.createBiquadFilter()
  f.type = tipo
  f.frequency.value = frequencia
  f.Q.value = q
  return f
}

/** Ataque e queda exponenciais a partir de quase zero (o ganho nunca salta). */
function envelope(g: GainNode, a: number, pico: number, ataque: number, queda: number) {
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, pico), a + ataque)
  g.gain.exponentialRampToValueAtTime(0.0001, a + ataque + queda)
}

/** Corta o que vem depois de `t` sem apagar a rampa que termina exatamente em `t` (cancelScheduledValues apagava e o som caía com clique). */
function segurarEm(p: AudioParam, t: number) {
  if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(t)
  else p.cancelScheduledValues(t)
}

/** RMS do ruído branco do kit (uniforme em ±1). */
const RMS_DO_RUIDO = 1 / Math.sqrt(3)
/** O ruído das pistas é um laço deste tamanho; cada sopro entra num ponto diferente dele (dois sopros juntos não soam iguais). */
const LACO_DO_RUIDO_S = 3

/**
 * Quanto do ruído branco sobra depois de um filtro (RMS, pela banda equivalente de ruído: passa-baixa ≈ 1,6 · fc,
 * passa-banda ≈ (π/2) · f/Q, passa-alta = o resto). Serve para dar o volume de um sopro em amplitude: sem isso um
 * ribombo a 150 Hz saía uns 20 dB abaixo de um chiado com o mesmo ganho.
 */
function rmsFiltrado(ctx: BaseAudioContext, tipo: BiquadFilterType, f: number, q: number): number {
  const nyquist = ctx.sampleRate / 2
  const banda = tipo === 'lowpass' ? 1.6 * f : tipo === 'bandpass' ? (Math.PI / 2) * (f / q) : nyquist - f
  return RMS_DO_RUIDO * Math.sqrt(Math.min(1, Math.max(0.0005, banda / nyquist)))
}

/** O eco do céu aberto e das serras: ruído que cai devagar e perde o agudo com o tempo. Por semente (um por lado). */
function respostaDoCeu(ctx: BaseAudioContext, segundos: number): AudioBuffer {
  const n = Math.ceil(ctx.sampleRate * segundos)
  const buffer = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let canal = 0; canal < 2; canal++) {
    const rnd = semente(canal === 0 ? 7103 : 7109)
    const dados = buffer.getChannelData(canal)
    let baixo = 0
    for (let i = 0; i < n; i++) {
      // Passa-baixa de um polo que fecha com o tempo: o eco distante é mais escuro.
      baixo += (0.5 - 0.42 * (i / n)) * (rnd() * 2 - 1 - baixo)
      dados[i] = baixo * Math.pow(1 - i / n, 3)
    }
  }
  return buffer
}

/**
 * Grãos de arco elétrico (o "zzt" dos raios), sintetizados uma vez em JS. É o grão aprovado em logo/forja-bandana.ts: um
 * dente de serra de banda limitada (5 harmônicos, sem degrau) que despenca de `de` a `para` Hz, mais rajadas de chiado
 * agudo (cada uma com ataque de 1,5 ms, nunca um degrau) que rareiam. Ataque linear de 3 ms e fim em zero.
 */
function graosDeArco(ctx: BaseAudioContext, rnd: () => number, variantes: readonly (readonly [duracao: number, de: number, para: number, rajadas: number])[]): AudioBuffer[] {
  const taxa = ctx.sampleRate
  return variantes.map(([duracao, de, para, rajadas]) => {
    const n = Math.ceil(duracao * taxa)
    const buffer = ctx.createBuffer(1, n, taxa)
    const d = buffer.getChannelData(0)
    const quando = Array.from({ length: rajadas }, () => Math.pow(rnd(), 1.6) * duracao * 0.8)
    const forcas = quando.map(() => 0.5 + 0.5 * rnd())
    const k = Math.exp((-2 * Math.PI * 2200) / taxa)
    let fase = 0
    let anterior = 0
    let alto = 0
    let maior = 0
    for (let i = 0; i < n; i++) {
      const t = i / taxa
      const u = t / duracao
      const f = de * Math.pow(para / de, Math.min(1, u * 1.6))
      fase += (2 * Math.PI * f) / taxa
      let serra = 0
      for (let h = 1; h <= 5; h++) serra += Math.sin(h * fase) / h
      const zzt = serra * Math.exp(-u * 4.5) * 0.5
      const x = rnd() * 2 - 1
      alto = k * (alto + x - anterior)
      anterior = x
      let rajada = 0
      for (let j = 0; j < quando.length; j++) {
        const dt = t - quando[j]
        if (dt > 0 && dt < 0.03) rajada += forcas[j] * (dt < 0.0015 ? dt / 0.0015 : Math.exp(-(dt - 0.0015) / 0.005))
      }
      d[i] = (zzt + alto * (0.25 * Math.exp(-u * 3) + 1.4 * rajada)) * Math.min(1, t / 0.003) * Math.min(1, (n - 1 - i) / 64)
      maior = Math.max(maior, Math.abs(d[i]))
    }
    for (let i = 0; i < n; i++) d[i] /= maior || 1
    return buffer
  })
}

/**
 * Uma passada de som: tudo o que toca entre um começo e o próximo `reiniciar` sai pela `saida` dela, que é o que apaga
 * no fim e o que cala no reinício. O `mundo` (chuva, zumbido, carga, trovões) é o que abaixa nos painéis e some no
 * branco; a `frente` (estrondo, golpes dos quadros de mangá) passa por fora dele.
 */
interface Rodada {
  saida: GainNode
  mundo: GainNode
  seco: GainNode
  eco: ConvolverNode
  frente: GainNode
  fontes: AudioScheduledSourceNode[]
}

interface Som {
  ctx: BaseAudioContext
  r: Rodada
  ruido: (segundos: number) => AudioBuffer
  graos: { finos: AudioBuffer[]; arcos: AudioBuffer[]; grandes: AudioBuffer[] }
}

function comecar(s: Som, fonte: AudioScheduledSourceNode, a: number, ate: number) {
  fonte.start(a)
  fonte.stop(ate)
  s.r.fontes.push(fonte)
}

function ruidoFiltrado(s: Som, a: number, duracao: number, filtros: BiquadFilterNode[], ganho: AudioNode, desvio = 0) {
  const fonte = s.ctx.createBufferSource()
  fonte.buffer = s.ruido(LACO_DO_RUIDO_S)
  fonte.loop = true
  let elo: AudioNode = fonte
  for (const f of filtros) {
    elo.connect(f)
    elo = f
  }
  elo.connect(ganho)
  fonte.start(a, ((desvio % LACO_DO_RUIDO_S) + LACO_DO_RUIDO_S) % LACO_DO_RUIDO_S)
  fonte.stop(a + duracao)
  s.r.fontes.push(fonte)
}

function oscilador(s: Som, frequencia: number, tipo: OscillatorType = 'sine'): OscillatorNode {
  const osc = s.ctx.createOscillator()
  osc.type = tipo
  osc.frequency.value = frequencia
  return osc
}

/** Saída com lado, ligada ao seco e, na medida de `eco`, ao eco do céu. */
function panorama(s: Som, pan: number, eco = 0.6): StereoPannerNode {
  const p = s.ctx.createStereoPanner()
  p.pan.value = Math.max(-1, Math.min(1, pan))
  p.connect(s.r.seco)
  if (eco > 0) {
    const envio = s.ctx.createGain()
    envio.gain.value = eco
    p.connect(envio)
    envio.connect(s.r.eco)
  }
  return p
}

/** Saída dos golpes que não abaixam com o mundo (estrondo, onda de choque), com uma parte indo para o eco. */
function naFrente(s: Som, eco: number): GainNode {
  const g = s.ctx.createGain()
  g.connect(s.r.frente)
  const envio = s.ctx.createGain()
  envio.gain.value = eco
  g.connect(envio)
  envio.connect(s.r.eco)
  return g
}

/** Agenda num parâmetro a curva de `valor(t)` de `de` a `ate` (tempo da cena), em rampas lineares a cada `passo`. */
function seguir(p: AudioParam, a: number, t: number, de: number, ate: number, passo: number, valor: (x: number) => number) {
  const inicio = Math.max(de, t)
  p.setValueAtTime(valor(inicio), a)
  // A curva só começa em `de`: até lá o valor segura (sem isto a primeira rampa se esticava do disparo até `de`).
  if (inicio > t) p.setValueAtTime(valor(inicio), a + (inicio - t))
  for (let x = inicio + passo; x < ate + passo / 2; x += passo) p.linearRampToValueAtTime(valor(Math.min(x, ate)), a + (Math.min(x, ate) - t))
}

/** Guarda o que `f` devolve por instante: as rampas de uma pista pedem o mesmo estado várias vezes (uma por parâmetro). */
function lembrar<T>(f: (x: number) => T): (x: number) => T {
  const vistos = new Map<number, T>()
  return (x) => {
    let v = vistos.get(x)
    if (v === undefined) {
      v = f(x)
      vistos.set(x, v)
    }
    return v
  }
}

/** A banda de um sopro de ruído; pode varrer de `f` até `ate` em `em` segundos. */
interface Banda {
  tipo: BiquadFilterType
  f: number
  q?: number
  ate?: number
  em?: number
}

/** Um sopro de ruído filtrado, com ataque e queda. `pico` é a amplitude (RMS) no alto do envelope, qualquer que seja a banda. */
function soproDeRuido(s: Som, a: number, destino: AudioNode, pico: number, ataque: number, queda: number, banda: Banda, desvio = 0) {
  const { ctx } = s
  const q = banda.q ?? 0.7
  const f = filtro(ctx, banda.tipo, banda.f, q)
  if (banda.ate !== undefined) {
    f.frequency.setValueAtTime(banda.f, a)
    f.frequency.exponentialRampToValueAtTime(banda.ate, a + (banda.em ?? ataque + queda))
  }
  const g = ctx.createGain()
  envelope(g, a, pico / rmsFiltrado(ctx, banda.tipo, Math.sqrt(banda.f * (banda.ate ?? banda.f)), q), ataque, queda)
  g.connect(destino)
  ruidoFiltrado(s, a, ataque + queda + 0.03, [f], g, desvio)
}

/** Um baque: seno que despenca de `de` a `para` Hz em `desce` segundos, com ataque de milissegundos (nunca um degrau). */
function baque(s: Som, a: number, destino: AudioNode, de: number, para: number, desce: number, pico: number, queda: number, ataque = 0.004) {
  const o = oscilador(s, de)
  o.frequency.setValueAtTime(de, a)
  o.frequency.exponentialRampToValueAtTime(para, a + desce)
  const g = s.ctx.createGain()
  envelope(g, a, pico, ataque, queda)
  o.connect(g)
  g.connect(destino)
  comecar(s, o, a, a + ataque + queda + 0.03)
}

/** Um grão pronto (arco elétrico), de um lado ou do outro. */
function grao(s: Som, a: number, buffer: AudioBuffer, forca: number, pan: number, eco = 0.6) {
  const fonte = s.ctx.createBufferSource()
  fonte.buffer = buffer
  const g = s.ctx.createGain()
  g.gain.value = forca
  fonte.connect(g)
  g.connect(panorama(s, pan, eco))
  comecar(s, fonte, a, a + buffer.duration + 0.01)
}

interface Ribombo {
  /** Amplitude (RMS) no alto. */
  pico: number
  ataque: number
  queda: number
  /** O passa-baixa começa em `corte` e fecha até `fecha` (Hz): o trovão perde o agudo enquanto rola. */
  corte: number
  fecha: number
  pan: number
  /** Onde entra no laço de ruído (e quanto desafina o rolar): cada ribombo é um. */
  desvio: number
}

/** Um ribombo de trovão: ruído grave que fecha enquanto cai, com o volume "rolando" (dois osciladores lentos fora de compasso). */
function ribombo(s: Som, a: number, o: Ribombo) {
  const { ctx } = s
  const dur = o.ataque + o.queda
  const lp = filtro(ctx, 'lowpass', o.corte, 0.7)
  lp.frequency.setValueAtTime(o.corte, a)
  lp.frequency.exponentialRampToValueAtTime(o.fecha, a + dur)
  const g = ctx.createGain()
  envelope(g, a, o.pico / rmsFiltrado(ctx, 'lowpass', Math.sqrt(o.corte * o.fecha), 0.7), o.ataque, o.queda)
  const rola = ctx.createGain()
  rola.gain.value = 0.7
  for (const [f, fundo] of [
    [2.3, 0.2],
    [3.7, 0.14],
  ] as const) {
    const lfo = oscilador(s, f * (1 + 0.13 * o.desvio))
    const prof = ctx.createGain()
    prof.gain.value = fundo
    lfo.connect(prof)
    prof.connect(rola.gain)
    comecar(s, lfo, a, a + dur + 0.05)
  }
  g.connect(rola)
  rola.connect(panorama(s, o.pan, 0.5))
  ruidoFiltrado(s, a, dur + 0.03, [lp], g, o.desvio)
}

/**
 * A cama: chuva em duas faixas (o chiado dos fios, aberto para os lados, e o corpo da chuva batendo, no meio) com rajadas
 * lentas, e um vento baixo que fica depois dela. O volume segue `estadoDoSomDoKirin`: entra em fade, quase some no
 * recuo e vai a zero com a chuva da imagem.
 */
function cama(s: Som, a: number, t: number, reduzir: boolean) {
  const { ctx } = s
  const estado = lembrar((x: number) => estadoDoSomDoKirin(x, reduzir))
  const fimDaChuva = R.chuvaFim + 0.05
  if (t < fimDaChuva) {
    const duracao = fimDaChuva - t + 0.1
    const chuva = ctx.createGain()
    seguir(chuva.gain, a, t, 0, fimDaChuva, 0.05, (x) => 0.0001 + NIVEL_DA_CHUVA * estado(x).chuva)
    chuva.connect(s.r.seco)
    const rajadas = ctx.createGain()
    rajadas.gain.value = 0.8
    for (const [f, fundo] of [
      [0.23, 0.13],
      [0.61, 0.07],
    ] as const) {
      const lfo = oscilador(s, f)
      const prof = ctx.createGain()
      prof.gain.value = fundo
      lfo.connect(prof)
      prof.connect(rajadas.gain)
      comecar(s, lfo, a, a + duracao)
    }
    rajadas.connect(chuva)
    for (const [pan, desvio] of [
      [-0.75, 0],
      [0.75, 1.37],
    ] as const) {
      const lado = ctx.createStereoPanner()
      lado.pan.value = pan
      const g = ctx.createGain()
      g.gain.value = 0.55 / rmsFiltrado(ctx, 'bandpass', 5600, 0.55)
      g.connect(lado)
      lado.connect(rajadas)
      ruidoFiltrado(s, a, duracao, [filtro(ctx, 'highpass', 2200), filtro(ctx, 'bandpass', 5600, 0.55)], g, desvio)
    }
    const corpo = ctx.createGain()
    corpo.gain.value = 0.45 / rmsFiltrado(ctx, 'bandpass', 1300, 0.6)
    corpo.connect(rajadas)
    ruidoFiltrado(s, a, duracao, [filtro(ctx, 'bandpass', 1300, 0.6)], corpo, 2.21)
  }
  const fim = R.somePretoInicio + APAGA_O_SOM_S
  const duracao = Math.max(0.1, fim - t + 0.1)
  const vento = ctx.createGain()
  seguir(vento.gain, a, t, 0, fim, 0.1, (x) => 0.0001 + NIVEL_DO_VENTO * estado(x).vento)
  vento.connect(s.r.seco)
  const sopra = ctx.createGain()
  sopra.gain.value = 0.75
  const lfo = oscilador(s, 0.13)
  const prof = ctx.createGain()
  prof.gain.value = 0.25
  lfo.connect(prof)
  prof.connect(sopra.gain)
  comecar(s, lfo, a, a + duracao)
  sopra.connect(vento)
  const g = ctx.createGain()
  g.gain.value = 1 / rmsFiltrado(ctx, 'lowpass', 230, 0.7)
  g.connect(sopra)
  ruidoFiltrado(s, a, duracao, [filtro(ctx, 'lowpass', 230, 0.7)], g, 0.61)
}

/** 0,6 s: a nuvem acende por dentro. O trovão é abafado e longe: só o grave chega, e chega devagar. */
function trovaoDistante(s: Som, a: number, forca: number) {
  ribombo(s, a + 0.1, { pico: 0.075 * forca, ataque: 0.4, queda: 2.1, corte: 200, fecha: 80, pan: -0.45, desvio: 0.3 })
}

/** 1,4 e 2,1 s: os raios de dentro da nuvem. Estalidos finos e curtos, do lado da luz, e um ronco curto atrás. */
function estalidoNaNuvem(s: Som, a: number, qual: number, forca: number) {
  const pan = LUZES_DO_CEU[qual + 1].x / (VISTA_LARGURA / 2)
  ;[0, 0.05, 0.11].forEach((atraso, k) => grao(s, a + atraso, s.graos.finos[(k + qual) % s.graos.finos.length], NIVEL_DOS_ESTALIDOS * forca * (1 - 0.25 * k), pan + (k - 1) * 0.12, 0.8))
  ribombo(s, a + 0.12, { pico: 0.028 * forca, ataque: 0.15, queda: 1, corte: 240, fecha: 110, pan, desvio: 1.1 + qual })
}

/** 2,6 s: o ramo desce atrás da serra. Estalo seco, à direita. */
function ramoNaSerra(s: Som, a: number, forca: number) {
  soproDeRuido(s, a, panorama(s, 0.8, 0.9), 0.2 * forca, 0.002, 0.1, { tipo: 'highpass', f: 1500 }, 0.8)
  grao(s, a + 0.01, s.graos.arcos[1], 0.1 * forca, 0.7, 0.9)
  grao(s, a + 0.07, s.graos.finos[0], 0.06 * forca, 0.55, 0.9)
}

/** O ribombo do ramo, que chega um pouco depois do estalo. */
function ribomboDoRamo(s: Som, a: number, forca: number) {
  ribombo(s, a, { pico: 0.1 * forca, ataque: 0.09, queda: 1.6, corte: 320, fecha: 100, pan: 0.6, desvio: 2 })
}

/** 3,0 s: o bolsão abre. Um sopro grave que cresce ao contrário (puxa o ar) e solta, com as faíscas da beira estalando juntas. */
function bolsaoAbre(s: Som, a: number, forca: number) {
  const { ctx } = s
  const lp = filtro(ctx, 'lowpass', 180, 0.7)
  lp.frequency.setValueAtTime(180, a)
  lp.frequency.exponentialRampToValueAtTime(620, a + 0.42)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  g.gain.exponentialRampToValueAtTime((0.09 * forca) / rmsFiltrado(ctx, 'lowpass', 340, 0.7), a + 0.42)
  g.gain.exponentialRampToValueAtTime(0.0001, a + 0.62)
  g.connect(panorama(s, 0, 0.6))
  ruidoFiltrado(s, a, 0.66, [lp], g, 0.9)
  baque(s, a, s.r.seco, 60, 36, 0.5, 0.11 * forca, 0.5, 0.3)
  ;[0.03, 0.11, 0.2, 0.31, 0.43].forEach((atraso, k) => grao(s, a + atraso, s.graos.finos[k % s.graos.finos.length], 0.035 * forca, (k % 2 ? 1 : -1) * 0.25, 0.4))
}

/**
 * 3,5 s: a ignição. A faísca acende de uma vez (em `ACENDER_DA_FAISCA_S`) e estoura: um estalo seco, um "tsiu" que sobe
 * enquanto ela acende, um grão fino de arco e um soco grave curto. Tudo some antes de meio segundo.
 */
function ignicao(s: Som, a: number, forca: number) {
  const centro = panorama(s, 0, 0.7)
  soproDeRuido(s, a, centro, 0.16 * forca, 0.0015, 0.05, { tipo: 'highpass', f: 2500 }, 0.35)
  soproDeRuido(s, a, centro, 0.07 * forca, ACENDER_DA_FAISCA_S, 0.16, { tipo: 'bandpass', f: 900, q: 4, ate: 4500, em: ACENDER_DA_FAISCA_S }, 1.05)
  grao(s, a + 0.004, s.graos.finos[1], 0.09 * forca, 0, 0.8)
  baque(s, a, s.r.seco, 90, 42, 0.18, 0.2 * forca, 0.3)
}

/**
 * 3,6 a 7,0 s: os arcos convergindo, nos tempos de `ARCOS_QUE_CONVERGEM` (os que já chegaram não tocam). Enquanto a
 * ponta corre para a bola, um zip que sobe; na chegada, o estalo do arco já mais perto do meio (a bola o engole) e um
 * baque grave que engrossa com ela.
 */
function arcosConvergindo(s: Som, a: number, t: number, forca: number) {
  for (const arco of ARCOS_QUE_CONVERGEM) {
    if (arco.chega < t) continue
    const f = forca * arco.forca
    const corre = arco.chega - arco.nasce
    if (arco.nasce >= t) soproDeRuido(s, a + (arco.nasce - t), panorama(s, arco.pan, 0.5), NIVEL_DO_ZIP * f, corre, 0.02, { tipo: 'bandpass', f: 700, q: 2.2, ate: 3200, em: corre }, arco.nasce * 1.7)
    const chegada = a + (arco.chega - t)
    grao(s, chegada, s.graos.arcos[arco.variante], NIVEL_DOS_ARCOS * f, arco.pan * 0.5, 0.6)
    baque(s, chegada, s.r.seco, 75, 40, 0.08, NIVEL_DO_ENGOLE * f * f, 0.12)
  }
}

/**
 * O zumbido elétrico (o de logo/forja-bandana.ts, aprovado): serras graves em quinta, picadas pelo tremolo de rede a
 * 50 Hz (o "bzzz" de transformador). Aqui a altura e o volume seguem o crescimento da bola, cedem um pouco ao zumbido
 * da carga e disparam no recuo; junto vai o ronco grave da chegada (o que faz a câmera tremer).
 */
function zumbidoEletrico(s: Som, a: number, t: number, reduzir: boolean) {
  const { ctx } = s
  const de = R.desenhoInicio
  const fim = R.mergulhoInicio + 0.15
  const PASSO = 0.05
  const estado = lembrar((x: number) => estadoDoSomDoKirin(x, reduzir))
  const fimNaAgenda = a + (fim - t) + 0.05
  const nivel = ctx.createGain()
  seguir(nivel.gain, a, t, de, fim, PASSO, (x) => 0.0001 + NIVEL_DO_ZUMBIDO * estado(x).zumbido)
  const lp = filtro(ctx, 'lowpass', 700, 0.8)
  seguir(lp.frequency, a, t, de, fim, PASSO, (x) => 600 + 1500 * Math.min(1.5, estado(x).zumbido))
  const trem = ctx.createGain()
  trem.gain.value = 0.6
  const rede = oscilador(s, 50)
  const fundoDaRede = ctx.createGain()
  fundoDaRede.gain.value = 0.4
  rede.connect(fundoDaRede)
  fundoDaRede.connect(trem.gain)
  trem.connect(filtro(ctx, 'highpass', 85)).connect(lp)
  lp.connect(nivel)
  nivel.connect(panorama(s, 0, 0.5))
  comecar(s, rede, a, fimNaAgenda)
  for (const [razao, volume] of [
    [1, 0.5],
    [1.5, 0.3],
    [2.004, 0.18],
  ] as const) {
    const osc = oscilador(s, NOTA_DO_ZUMBIDO * razao, 'sawtooth')
    seguir(osc.frequency, a, t, de, fim, PASSO, (x) => NOTA_DO_ZUMBIDO * razao * estado(x).altura)
    const v = ctx.createGain()
    v.gain.value = volume
    osc.connect(v)
    v.connect(trem)
    comecar(s, osc, a, fimNaAgenda)
  }
  const ronco = oscilador(s, 41)
  const gr = ctx.createGain()
  seguir(gr.gain, a, t, RONCO_INICIO_S, fim, PASSO, (x) => 0.0001 + NIVEL_DO_RONCO * estado(x).ronco)
  ronco.connect(gr)
  gr.connect(s.r.seco)
  comecar(s, ronco, a, fimNaAgenda)
}

/**
 * 7,0 a 9,8 s: o zumbido da carga. Serras desafinadas (oitava e quinta) numa nota que sobe uma oitava até o recuo,
 * ásperas pela válvula e abertas pelo passa-baixa conforme a carga sobe; por cima, um chiado agudo picado pela rede
 * (a eletricidade fervendo); por baixo, um sub. O volume é a `carga` do estado: sobe e pulsa na batida da borda (o
 * passo das rampas é fino, 10 ms, para a batida não borrar) e é sugado no recuo.
 */
function zumbidoDeCarga(s: Som, a: number, t: number, reduzir: boolean) {
  const { ctx } = s
  const de = R.rugidoInicio
  const fim = R.mergulhoInicio
  const PASSO = 0.01
  const estado = lembrar((x: number) => estadoDoSomDoKirin(x, reduzir))
  const duracao = fim - t + 0.06
  const fimNaAgenda = a + duracao
  const fonte = ctx.createGain()
  for (const [mult, tipo, volume] of [
    [1, 'sawtooth', 0.5],
    [1.007, 'sawtooth', 0.4],
    [2.003, 'sawtooth', 0.22],
    [1.5, 'triangle', 0.18],
  ] as const) {
    const o = oscilador(s, NOTA_DA_CARGA * mult, tipo)
    seguir(o.frequency, a, t, de, fim, PASSO, (x) => NOTA_DA_CARGA * mult * estado(x).alturaDaCarga)
    const gv = ctx.createGain()
    gv.gain.value = volume
    o.connect(gv)
    gv.connect(fonte)
    comecar(s, o, a, fimNaAgenda)
  }
  const aspera = ctx.createWaveShaper()
  aspera.curve = CURVA_DE_VALVULA
  aspera.oversample = '2x'
  fonte.connect(aspera)
  const lp = filtro(ctx, 'lowpass', 900, 0.9)
  seguir(lp.frequency, a, t, de, fim, PASSO, (x) => 900 + 2600 * Math.min(1, estado(x).carga))
  aspera.connect(lp)
  const nivel = ctx.createGain()
  seguir(nivel.gain, a, t, de, fim, PASSO, (x) => 0.0001 + NIVEL_DA_CARGA * estado(x).carga)
  lp.connect(nivel)
  nivel.connect(panorama(s, 0, 0.6))
  // A eletricidade fervendo por cima: chiado agudo picado pela rede, no mesmo volume da carga.
  const picado = ctx.createGain()
  picado.gain.value = 0.5
  const rede = oscilador(s, 50, 'square')
  const fundoDaRede = ctx.createGain()
  fundoDaRede.gain.value = 0.5
  rede.connect(fundoDaRede)
  fundoDaRede.connect(picado.gain)
  comecar(s, rede, a, fimNaAgenda)
  const chiado = ctx.createGain()
  const ganhoDoChiado = NIVEL_DO_CHIADO_NA_CARGA / rmsFiltrado(ctx, 'bandpass', 4300, 0.8)
  seguir(chiado.gain, a, t, de, fim, PASSO, (x) => 0.0001 + ganhoDoChiado * estado(x).carga)
  picado.connect(chiado)
  chiado.connect(panorama(s, 0, 0.4))
  ruidoFiltrado(s, a, duracao, [filtro(ctx, 'highpass', 2600), filtro(ctx, 'bandpass', 4300, 0.8)], picado, 2.5)
  // O peso: um sub uma oitava abaixo da nota, sem distorção.
  const sub = oscilador(s, NOTA_DA_CARGA / 2)
  seguir(sub.frequency, a, t, de, fim, PASSO, (x) => (NOTA_DA_CARGA / 2) * estado(x).alturaDaCarga)
  const gs = ctx.createGain()
  seguir(gs.gain, a, t, de, fim, PASSO, (x) => 0.0001 + NIVEL_DO_SUB_NA_CARGA * estado(x).carga)
  sub.connect(gs)
  gs.connect(s.r.seco)
  comecar(s, sub, a, fimNaAgenda)
}

/**
 * 7,0 a 9,5 s: o crepitar da carga, um grão por arco de `ARCOS_NA_SUPERFICIE` (os que correm pela beira da bola), do
 * lado em que ele nasce. Os que têm uma ponta escapando para fora estalam com o grão maior; na batida, mais forte.
 */
function crepitarDaCarga(s: Som, a: number, t: number, forca: number) {
  const rnd = semente(7433)
  for (const arco of ARCOS_NA_SUPERFICIE) {
    const variacao = 0.55 + 0.45 * rnd()
    if (arco.inicio < t) continue
    const escapa = arco.pontos.length > 20
    const banco = escapa ? s.graos.arcos : s.graos.finos
    const naBatida = 0.6 + 0.4 * batidaDaCarga(arco.inicio).batida
    const pan = Math.max(-0.8, Math.min(0.8, arco.pontos[0] / RAIO_DA_BOLA_CHEIA))
    grao(s, a + (arco.inicio - t), banco[Math.floor(arco.semente * banco.length) % banco.length], NIVEL_DO_CREPITAR * forca * variacao * naBatida * (escapa ? 1.2 : 1), pan, 0.5)
  }
}

/** Uma batida da carga (em `PULSOS_DA_CARGA`): um soco grave e um sopro abafado, cada vez mais forte até o recuo. */
function pulsoDaCarga(s: Som, a: number, k: number, forca: number) {
  const cresce = 0.65 + 0.35 * (k / Math.max(1, PULSOS_DA_CARGA.length - 1))
  baque(s, a, s.r.seco, 72, 40, 0.14, NIVEL_DO_PULSO * forca * cresce, 0.2, 0.006)
  soproDeRuido(s, a, panorama(s, 0, 0.4), 0.05 * forca * cresce, 0.008, 0.12, { tipo: 'lowpass', f: 420 }, 0.6 + k * 0.37)
}

/** Uma rajada de raios radiais do rugido: arcos para os dois lados (tantos quantos os raios pedem) e um estalo curto. É o que não deixa pausa morta entre os painéis. */
function arcosDaRajada(s: Som, a: number, k: number, quantos: number, forca: number) {
  const rnd = semente(6211 + k * 17)
  const tamanho = quantos / RAIOS_NA_MAIOR_RAJADA
  const n = 2 + Math.round(quantos / 3)
  for (let i = 0; i < n; i++) {
    const atraso = rnd() * 0.07
    grao(s, a + atraso, s.graos.arcos[Math.floor(rnd() * VARIANTES_DE_ARCO)], NIVEL_DA_RAJADA * forca * tamanho * (0.6 + 0.4 * rnd()), (i % 2 ? 1 : -1) * (0.3 + 0.6 * rnd()))
  }
  soproDeRuido(s, a, panorama(s, 0, 0.8), 0.09 * forca * tamanho, 0.002, 0.09, { tipo: 'highpass', f: 1800 }, rnd() * LACO_DO_RUIDO_S)
}

/**
 * Os golpes dos painéis de mangá (7,30 / 7,75 / 8,20 s): secos e curtos, cada um de um jeito (os mesmos do Kirin, agora
 * nos closes do núcleo, da serra e da bola vista de baixo). O mundo abaixa enquanto o quadro segura e volta com a rajada.
 */
function golpeDoPainel(s: Som, a: number, k: number, forca: number) {
  const mundo = s.r.mundo.gain
  mundo.setValueAtTime(1, a)
  mundo.linearRampToValueAtTime(MUNDO_NO_PAINEL, a + 0.012)
  mundo.setValueAtTime(MUNDO_NO_PAINEL, a + PAINEL_S - 0.008)
  mundo.linearRampToValueAtTime(1, a + PAINEL_S + 0.05)
  const frente = s.r.frente
  if (k === 0) {
    baque(s, a, frente, 105, 48, 0.16, 0.5 * forca, 0.2)
    soproDeRuido(s, a, frente, 0.2 * forca, 0.002, 0.045, { tipo: 'bandpass', f: 1900, q: 3 }, 0.2)
  } else if (k === 1) {
    soproDeRuido(s, a, frente, 0.22 * forca, 0.002, 0.04, { tipo: 'bandpass', f: 2700, q: 3.5 }, 0.5)
    soproDeRuido(s, a + 0.03, frente, 0.18 * forca, 0.002, 0.04, { tipo: 'bandpass', f: 3500, q: 3.5 }, 1.3)
    // O corpo dura o quadro inteiro (108 ms): com ele mais curto o painel das presas acabava num buraco.
    baque(s, a, frente, 160, 72, 0.12, 0.5 * forca, 0.22)
  } else {
    baque(s, a, frente, 68, 35, 0.25, 0.6 * forca, 0.28)
    soproDeRuido(s, a, frente, 0.25 * forca, 0.003, 0.11, { tipo: 'lowpass', f: 650 }, 0.7)
    soproDeRuido(s, a, frente, 0.12 * forca, 0.002, 0.035, { tipo: 'highpass', f: 3000 }, 2.1)
  }
}

/** 9,5 s: o recuo. O som é sugado: um sopro que cresce ao contrário, subindo, e corta quando o mergulho parte. */
function sugar(s: Som, a: number, forca: number) {
  const { ctx } = s
  const dur = R.mergulhoInicio - R.recuoInicio
  const bp = filtro(ctx, 'bandpass', 260, 1.4)
  bp.frequency.setValueAtTime(260, a)
  bp.frequency.exponentialRampToValueAtTime(3400, a + dur)
  // Abaixo da carga: a sucção é passagem, não batida.
  const pico = (0.15 * forca) / rmsFiltrado(ctx, 'bandpass', 940, 1.4)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, a)
  // Começa já audível (10% do pico em 20 ms): só crescendo do zero a sucção só se ouvia nos últimos 100 ms e o recuo abria com um buraco.
  g.gain.exponentialRampToValueAtTime(pico * 0.1, a + 0.02)
  g.gain.exponentialRampToValueAtTime(pico, a + dur - 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, a + dur + 0.03)
  g.connect(panorama(s, 0, 0.3))
  ruidoFiltrado(s, a, dur + 0.06, [bp], g, 2.3)
}

/**
 * 9,8 a 10,3 s: a queda. Um whoosh que acelera e sobe com a bola (o mesmo expoente da queda dela): ar largo, aberto
 * nos dois lados, com o corte subindo de 500 Hz a 9 kHz; por dentro, o rasgo de antes (ruído numa banda que varre para
 * o agudo, serras ásperas subindo três oitavas, um sub que engrossa) e os ramos da coluna estalando nos tempos de
 * `RAMOS_DA_COLUNA`. Larga um instante antes do toque.
 */
function whooshDaQueda(s: Som, a: number, t: number, reduzir: boolean) {
  const { ctx } = s
  const de = R.mergulhoInicio
  const larga = R.impacto - RASGO_LARGA_ANTES_S
  const PASSO = 0.02
  const forca = reduzir ? FORCA_DO_SOM_REDUZIDO : 1
  const estado = lembrar((x: number) => estadoDoSomDoKirin(x, reduzir))
  const cai = (x: number) => Math.pow(span(x, de, R.impacto), ACELERA_A_COLUNA)
  const toque = a + (R.impacto - t)
  const fimNaAgenda = toque + 0.03
  /** O volume segue a queda até largar; daí cai 20 dB antes do toque e some debaixo do estrondo. */
  const nivelQueLarga = (pico: number) => {
    const g = ctx.createGain()
    seguir(g.gain, a, t, de, larga, PASSO, (x) => 0.0001 + pico * estado(x).queda)
    g.gain.exponentialRampToValueAtTime(0.0001 + 0.1 * pico * estado(larga).queda, Math.max(a + 0.001, toque - 0.004))
    g.gain.exponentialRampToValueAtTime(0.0001, toque + 0.015)
    return g
  }
  // O whoosh: ar largo rasgado pela bola, um de cada lado (o laço de ruído entra em pontos diferentes: os dois não somam
  // no meio), com o corte subindo junto com a queda.
  for (const [pan, desvio] of [
    [-0.45, 0.8],
    [0.45, 2.6],
  ] as const) {
    const passaAlta = filtro(ctx, 'highpass', 150, 0.7)
    seguir(passaAlta.frequency, a, t, de, R.impacto, PASSO, (x) => 150 * Math.pow(6, cai(x)))
    const passaBaixa = filtro(ctx, 'lowpass', 500, 0.9)
    seguir(passaBaixa.frequency, a, t, de, R.impacto, PASSO, (x) => 500 * Math.pow(18, cai(x)))
    const ar = nivelQueLarga(NIVEL_DO_WHOOSH / rmsFiltrado(ctx, 'lowpass', 2100, 0.9))
    ar.connect(panorama(s, pan, 0.4))
    ruidoFiltrado(s, a, fimNaAgenda - a, [passaAlta, passaBaixa], ar, desvio)
  }
  const bp = filtro(ctx, 'bandpass', 420, 1.2)
  seguir(bp.frequency, a, t, de, R.impacto, PASSO, (x) => 420 * Math.pow(13, cai(x)))
  const sopro = nivelQueLarga(NIVEL_DO_RASGO / rmsFiltrado(ctx, 'bandpass', 1500, 1.2))
  sopro.connect(panorama(s, 0, 0.5))
  ruidoFiltrado(s, a, fimNaAgenda - a, [bp], sopro, 1.4)
  const rasga = ctx.createWaveShaper()
  rasga.curve = CURVA_DE_VALVULA
  rasga.oversample = '2x'
  for (const mult of [1, 1.007]) {
    const o = oscilador(s, 110 * mult, 'sawtooth')
    seguir(o.frequency, a, t, de, R.impacto, PASSO, (x) => 110 * mult * Math.pow(8, cai(x)))
    const gv = ctx.createGain()
    gv.gain.value = 0.4
    o.connect(gv)
    gv.connect(rasga)
    comecar(s, o, a, fimNaAgenda)
  }
  const serras = nivelQueLarga(NIVEL_DO_RASGO * 0.55)
  rasga.connect(filtro(ctx, 'lowpass', 4200, 0.7)).connect(serras)
  serras.connect(panorama(s, 0, 0.5))
  const sub = oscilador(s, 44)
  seguir(sub.frequency, a, t, de, R.impacto, PASSO, (x) => 44 + 30 * span(x, de, R.impacto))
  const grave = nivelQueLarga(NIVEL_DO_RASGO * 1.6)
  sub.connect(grave)
  grave.connect(s.r.seco)
  comecar(s, sub, a, fimNaAgenda)
  RAMOS_DA_COLUNA.forEach((ramo, k) => {
    if (ramo.inicio < t || ramo.inicio >= larga) return
    const banco = k % 3 === 0 ? s.graos.grandes : s.graos.arcos
    grao(s, a + (ramo.inicio - t), banco[k % banco.length], NIVEL_DOS_RAMOS * forca * (0.5 + 0.5 * span(ramo.inicio, de, R.impacto)), (k % 2 ? 1 : -1) * (0.2 + 0.6 * ramo.semente), 0.5)
  })
}

/**
 * 10,3 s: o estrondo, o ponto mais alto da cena. Estalo seco enorme, a descarga varrendo para o grave, um corpo de ruído
 * grave e o sub que despenca (a receita de `descargaDoRaio` da forja, maior). No mesmo instante o mundo some: enquanto o
 * branco segura sobram a cauda do estrondo e um zunido fino de ouvido; ele volta com o anel de choque.
 */
function estrondo(s: Som, a: number, forca: number, reduzir: boolean) {
  const { ctx } = s
  const branco = R.anelInicio - R.impacto
  const resto = reduzir ? MUNDO_NO_VEU_SUAVE : MUNDO_NO_BRANCO
  const mundo = s.r.mundo.gain
  mundo.setValueAtTime(1, a)
  mundo.linearRampToValueAtTime(resto, a + 0.02)
  // Volta um instante antes do anel: o respingo e a chuva já entram inteiros quando a cena reaparece.
  mundo.setValueAtTime(resto, a + branco - 0.04)
  mundo.linearRampToValueAtTime(1, a + branco + 0.01)
  const frente = naFrente(s, 0.9)
  soproDeRuido(s, a, frente, 0.45 * forca, 0.0015, 0.1, { tipo: 'highpass', f: 750 }, 0.2)
  soproDeRuido(s, a, frente, 0.25 * forca, 0.006, 0.28, { tipo: 'bandpass', f: 3200, q: 0.9, ate: 380, em: 0.45 }, 1.1)
  // O corpo (ruído grave e sub) segura quase cheio por um instante antes de cair: é o que faz do estrondo o ponto mais
  // alto em volume, e não só em pico. Depois cai depressa, para o branco ficar quase vazio.
  const SEGURA_S = 0.09
  const corpo = (pico: number, queda: number) => {
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, a)
    g.gain.exponentialRampToValueAtTime(pico, a + 0.005)
    g.gain.exponentialRampToValueAtTime(0.7 * pico, a + 0.005 + SEGURA_S)
    g.gain.exponentialRampToValueAtTime(0.0001, a + 0.005 + SEGURA_S + queda)
    g.connect(s.r.frente)
    return g
  }
  const fimDoCorpo = a + SEGURA_S + 0.5
  ruidoFiltrado(s, a, fimDoCorpo - a, [filtro(ctx, 'lowpass', 230, 0.7)], corpo((0.4 * forca) / rmsFiltrado(ctx, 'lowpass', 230, 0.7), 0.3), 1.9)
  const sub = oscilador(s, 76)
  sub.frequency.setValueAtTime(76, a)
  sub.frequency.exponentialRampToValueAtTime(27, a + 0.6)
  sub.connect(corpo(0.9 * forca, 0.45))
  comecar(s, sub, a, fimDoCorpo)
  // A cauda: o que sobra do estrondo enquanto o branco segura; some quando o ribombo longo assume.
  const lp = filtro(ctx, 'lowpass', 170, 0.7)
  lp.frequency.setValueAtTime(170, a)
  lp.frequency.exponentialRampToValueAtTime(85, a + 1.6)
  const cauda = ctx.createGain()
  const k = forca / rmsFiltrado(ctx, 'lowpass', 120, 0.7)
  cauda.gain.setValueAtTime(0.0001, a)
  cauda.gain.exponentialRampToValueAtTime(0.07 * k, a + 0.1)
  cauda.gain.exponentialRampToValueAtTime(0.035 * k, a + branco)
  cauda.gain.exponentialRampToValueAtTime(0.0001, a + 1.7)
  cauda.connect(s.r.frente)
  ruidoFiltrado(s, a, 1.75, [lp], cauda, 2.6)
  if (reduzir) return
  // O zunido de ouvido: dois senos finos que batem devagar, um de cada lado; apaga quando a cena volta.
  const zunido = ctx.createGain()
  zunido.gain.setValueAtTime(0.0001, a + 0.03)
  zunido.gain.exponentialRampToValueAtTime(NIVEL_DO_ZUNIDO, a + 0.12)
  zunido.gain.setValueAtTime(NIVEL_DO_ZUNIDO, a + branco - 0.1)
  zunido.gain.exponentialRampToValueAtTime(0.0001, a + branco + 0.9)
  zunido.connect(s.r.frente)
  for (const [f, pan] of [
    [5190, -0.35],
    [5227, 0.35],
  ] as const) {
    const o = oscilador(s, f)
    const lado = ctx.createStereoPanner()
    lado.pan.value = pan
    o.connect(lado)
    lado.connect(zunido)
    comecar(s, o, a + 0.03, a + branco + 0.95)
  }
}

/** 10,850 e 10,892 s: os dois quadros do impact frame (silhueta, depois negativo). Dois golpes secos, o segundo mais aberto. */
function golpeDoQuadroDeImpacto(s: Som, a: number, k: number, forca: number) {
  const frente = s.r.frente
  if (k === 0) {
    baque(s, a, frente, 125, 52, 0.09, 0.5 * forca, 0.13)
    soproDeRuido(s, a, frente, 0.2 * forca, 0.002, 0.035, { tipo: 'bandpass', f: 1500, q: 2 }, 0.3)
  } else {
    baque(s, a, frente, 185, 66, 0.08, 0.55 * forca, 0.15)
    soproDeRuido(s, a, frente, 0.25 * forca, 0.002, 0.05, { tipo: 'highpass', f: 2600 }, 1.6)
    soproDeRuido(s, a, frente, 0.2 * forca, 0.003, 0.08, { tipo: 'lowpass', f: 520 }, 2.2)
  }
}

/** 10,958 s: a cena volta com a onda de choque. Um sopro largo que nasce no meio e passa para os dois lados enquanto o anel abre, e o tranco grave. */
function ondaDeChoque(s: Som, a: number, forca: number) {
  const { ctx } = s
  for (const [lado, desvio] of [
    [-1, 0.3],
    [1, 1.9],
  ] as const) {
    const lp = filtro(ctx, 'lowpass', 190, 0.8)
    lp.frequency.setValueAtTime(190, a)
    lp.frequency.exponentialRampToValueAtTime(3000, a + 0.11)
    lp.frequency.exponentialRampToValueAtTime(360, a + ANEL_S + 0.2)
    const g = ctx.createGain()
    envelope(g, a, (0.17 * forca) / rmsFiltrado(ctx, 'lowpass', 1100, 0.8), 0.05, ANEL_S + 0.25)
    const passa = ctx.createStereoPanner()
    passa.pan.setValueAtTime(lado * 0.1, a)
    passa.pan.linearRampToValueAtTime(lado * 0.95, a + ANEL_S)
    g.connect(passa)
    passa.connect(s.r.frente)
    passa.connect(s.r.eco)
    ruidoFiltrado(s, a, ANEL_S + 0.35, [lp], g, desvio)
  }
  baque(s, a, s.r.frente, 88, 30, 0.4, 0.36 * forca, 0.55, 0.006)
}

/** O respingo de raio rasteiro: arcos que estalam do meio para os lados (a primeira leva é a grande). */
function respingoRasteiro(s: Som, a: number, leva: number, forca: number) {
  const rnd = semente(7331 + leva * 101)
  const n = leva === 0 ? 9 : 5
  const tamanho = leva === 0 ? 1 : 0.6
  for (let i = 0; i < n; i++) {
    const banco = leva === 0 && i < 3 ? s.graos.grandes : s.graos.arcos
    const atraso = (i / n) * 0.3 + rnd() * 0.03
    grao(s, a + atraso, banco[Math.floor(rnd() * banco.length)], NIVEL_DO_RESPINGO * forca * tamanho * (0.6 + 0.4 * rnd()), (i % 2 ? 1 : -1) * (0.2 + 0.7 * (i / n)), 0.7)
  }
}

/** As pedras caindo, nos tempos de `PEDRAS_DO_KIRIN`: um baque abafado cada, mais grave e mais longo quanto maior a pedra. */
function pedrasCaindo(s: Som, a: number, t: number, forca: number) {
  for (const p of PEDRAS_DO_KIRIN) {
    if (p.quando < t) continue
    const quando = a + (p.quando - t)
    const peso = span(p.tamanho, 0.05, 0.35)
    soproDeRuido(s, quando, panorama(s, p.pan, 0.5), NIVEL_DAS_PEDRAS * forca * (0.5 + 0.5 * peso), 0.003, 0.07 + 0.08 * peso, { tipo: 'lowpass', f: 1500 - 900 * peso }, p.quando)
    baque(s, quando, s.r.seco, 150 - 60 * peso, 70 - 20 * peso, 0.06, 0.6 * NIVEL_DAS_PEDRAS * forca * peso, 0.1)
  }
}

/** 11,0 s em diante: o ribombo longo, rolando, e três ecos dele voltando das serras, cada um mais fraco, mais escuro e de um lado. */
function ribomboDoImpacto(s: Som, a: number, forca: number) {
  ribombo(s, a, { pico: 0.2 * forca, ataque: 0.12, queda: 2.5, corte: 280, fecha: 85, pan: 0.15, desvio: 0.7 })
  // O último eco chega antes de 12,9 s: dali em diante é a noite quieta, e a cena some em 13,2 s.
  ribombo(s, a + 0.48, { pico: 0.14 * forca, ataque: 0.1, queda: 1.7, corte: 220, fecha: 80, pan: -0.6, desvio: 1.6 })
  ribombo(s, a + 1.05, { pico: 0.085 * forca, ataque: 0.12, queda: 1.5, corte: 170, fecha: 75, pan: 0.6, desvio: 2.4 })
  ribombo(s, a + 1.65, { pico: 0.045 * forca, ataque: 0.15, queda: 1.2, corte: 140, fecha: 70, pan: -0.3, desvio: 0.1 })
}

/** Um estalinho de faísca da cratera, do lado onde ela nasce; enfraquecem enquanto rareiam. */
function faiscaDaCratera(s: Som, a: number, k: number, forca: number) {
  const f = FAISCAS_DA_CRATERA[k]
  // As últimas quase não se ouvem: a chuva já parou e o agudo delas não pode passar por chuva.
  const some = Math.pow(1 - span(f.inicio, R.anelInicio, FAISCAS_DA_CRATERA_ATE_S), 1.2)
  const pan = Math.max(-0.9, Math.min(0.9, f.pontos[0] / (VISTA_LARGURA / 2)))
  grao(s, a, s.graos.finos[k % s.graos.finos.length], NIVEL_DAS_FAISCAS * forca * some * (0.7 + 0.6 * f.semente), pan, 0.35)
}

/** 13,2 s: tudo some com a cena. A saída da passada vai a zero em `APAGA_O_SOM_S` e fica lá. */
function apagar(s: Som, a: number, t: number) {
  const fim = R.somePretoInicio + APAGA_O_SOM_S
  seguir(s.r.saida.gain, a, t, R.somePretoInicio, fim, 0.05, (x) => 1 - easeInOutSine(span(x, R.somePretoInicio, fim)))
}

interface Pista {
  nome: string
  quando: number
  /** Passado disso (salto no tempo, som ligado no meio), a pista é dada como tocada, sem tocar. */
  ate: number
  tocar: (s: Som, agora: number, t: number) => void
}

const JANELA_DA_PISTA_S = 0.25

/** As pistas da cena, em ordem de tempo. Com movimento reduzido saem as que a imagem não mostra (painéis, impact frame, recuo). */
function pistasDoKirin(reduzir: boolean): Pista[] {
  const forca = reduzir ? FORCA_DO_SOM_REDUZIDO : 1
  const pista = (nome: string, quando: number, tocar: Pista['tocar'], ate = quando + JANELA_DA_PISTA_S): Pista => ({ nome, quando, ate, tocar })
  const soNoMovimentoCheio = (pistas: Pista[]) => (reduzir ? [] : pistas)
  const lista: Pista[] = [
    // A cama entra a qualquer momento (som ligado no meio): é ela que segura a cena.
    pista('chuva', 0, (s, a, t) => cama(s, a, t, reduzir), R.somePretoInicio),
    pista('trovao-distante', R.nuvemAcende, (s, a) => trovaoDistante(s, a, forca)),
    pista('estalido-na-nuvem-1', R.raioNaNuvem1, (s, a) => estalidoNaNuvem(s, a, 0, forca)),
    pista('estalido-na-nuvem-2', R.raioNaNuvem2, (s, a) => estalidoNaNuvem(s, a, 1, forca)),
    pista('ramo-na-serra', R.ramoNaSerra, (s, a) => ramoNaSerra(s, a, forca)),
    pista('ribombo-do-ramo', R.ramoNaSerra + RIBOMBO_DO_RAMO_CHEGA_S, (s, a) => ribomboDoRamo(s, a, forca)),
    pista('bolsao', R.bolsaoInicio, (s, a) => bolsaoAbre(s, a, forca)),
    pista('ignicao', R.olhosAcendem, (s, a) => ignicao(s, a, forca)),
    pista('arcos-convergindo', R.desenhoInicio, (s, a, t) => arcosConvergindo(s, a, t, forca), R.cresceFim),
    pista('zumbido', R.desenhoInicio, (s, a, t) => zumbidoEletrico(s, a, t, reduzir), R.recuoInicio),
    // A carga e o crepitar dela entram atrasados até o recuo; cada batida, só no instante dela.
    pista('zumbido-de-carga', R.rugidoInicio, (s, a, t) => zumbidoDeCarga(s, a, t, reduzir), R.recuoInicio),
    pista('crepitar-da-carga', R.rugidoInicio, (s, a, t) => crepitarDaCarga(s, a, t, forca), R.recuoInicio),
    ...PULSOS_DA_CARGA.map((quando, k) => pista(`pulso-da-carga-${k + 1}`, quando, (s, a) => pulsoDaCarga(s, a, k, forca))),
    ...RAJADAS_DO_RUGIDO.map(([quando, quantos], k) => pista(`rajada-${k + 1}`, quando, (s, a) => arcosDaRajada(s, a, k, quantos, forca))),
    // O golpe de um painel só vale com o painel na tela; os dois do impact frame, cada um no seu quadro.
    ...soNoMovimentoCheio([R.painel1, R.painel2, R.painel3].map((quando, k) => pista(`golpe-do-painel-${k + 1}`, quando, (s, a) => golpeDoPainel(s, a, k, forca), quando + PAINEL_S))),
    // A sucção corta quando a queda entra: atrasada demais, não toca.
    ...soNoMovimentoCheio([pista('succao', R.recuoInicio, (s, a) => sugar(s, a, forca), R.recuoInicio + 0.1)]),
    pista('queda', R.mergulhoInicio, (s, a, t) => whooshDaQueda(s, a, t, reduzir), R.impacto - 0.1),
    pista('estrondo', R.impacto, (s, a) => estrondo(s, a, forca, reduzir)),
    pista('destrocos', DESTROCOS_SALTAM_S, (s, a, t) => pedrasCaindo(s, a, t, forca), DESTROCOS_SALTAM_S + 1),
    ...soNoMovimentoCheio([
      pista('quadro-de-impacto-1', R.brancoFim, (s, a) => golpeDoQuadroDeImpacto(s, a, 0, forca), R.brancoFim + PAINEL_BRANCO_S),
      pista('quadro-de-impacto-2', R.brancoFim + PAINEL_BRANCO_S, (s, a) => golpeDoQuadroDeImpacto(s, a, 1, forca), R.negativoFim),
    ]),
    pista('onda-de-choque', R.anelInicio, (s, a) => ondaDeChoque(s, a, forca)),
    pista('respingo-1', R.anelInicio, (s, a) => respingoRasteiro(s, a, 0, forca)),
    pista('respingo-2', R.anelInicio + SEGUNDA_LEVA_DO_RESPINGO_S, (s, a) => respingoRasteiro(s, a, 1, forca)),
    pista('ribombo', RIBOMBO_DO_IMPACTO_S, (s, a) => ribomboDoImpacto(s, a, forca)),
    ...FAISCAS_DA_CRATERA.map((f, k) => pista(`faisca-da-cratera-${k + 1}`, f.inicio, (s, a) => faiscaDaCratera(s, a, k, forca), f.inicio + f.vida)),
    // O apagar vale sempre (mesmo atrasado): é ele que garante o silêncio do fim.
    pista('apaga', R.somePretoInicio, (s, a, t) => apagar(s, a, t), R.fim),
  ]
  return lista.sort((x, y) => x.quando - y.quando)
}

/** Uma pista do som, para quem confere o roteiro (testes, medidas): nome, instante e até quando ela ainda entra atrasada. */
export interface PistaDoSomDoKirin {
  nome: string
  quando: number
  ate: number
}

export function pistasDoSomDoKirin(reduzir: boolean): readonly PistaDoSomDoKirin[] {
  return pistasDoKirin(reduzir).map(({ nome, quando, ate }) => ({ nome, quando, ate }))
}

export const PISTAS_DO_SOM_DO_KIRIN: readonly PistaDoSomDoKirin[] = pistasDoSomDoKirin(false)

export function criarSomDoKirin(kitDoMotor: KitDeSom, reduzir: boolean) {
  const { ctx } = kitDoMotor
  const teto = ctx.createGain()
  teto.gain.value = TETO_DO_SOM
  teto.connect(kitDoMotor.destino)
  // O limitador de logo/mascara-caveira.ts, com o limiar mais alto: aqui ele só segura o pico do estrondo.
  const limitador = ctx.createDynamicsCompressor()
  limitador.threshold.value = -4
  limitador.knee.value = 2
  limitador.ratio.value = 16
  limitador.attack.value = 0.002
  limitador.release.value = 0.14
  limitador.connect(teto)
  const mestre = ctx.createGain()
  mestre.gain.value = VOLUME_DO_SOM
  mestre.connect(limitador)
  const eco = respostaDoCeu(ctx, 1.8)
  const graos = {
    finos: graosDeArco(ctx, semente(8101), [
      [0.07, 2400, 900, 2],
      [0.09, 3100, 1200, 3],
      [0.06, 1900, 700, 2],
    ]),
    arcos: graosDeArco(ctx, semente(8111), [
      [0.16, 1500, 320, 4],
      [0.22, 1100, 240, 6],
      [0.13, 1800, 420, 3],
      [0.28, 900, 180, 7],
    ]),
    grandes: graosDeArco(ctx, semente(8117), [
      [0.34, 1300, 160, 9],
      [0.42, 800, 120, 11],
    ]),
  }

  function novaRodada(): Rodada {
    const saida = ctx.createGain()
    saida.connect(mestre)
    const mundo = ctx.createGain()
    mundo.connect(saida)
    const seco = ctx.createGain()
    seco.connect(mundo)
    const frente = ctx.createGain()
    frente.connect(saida)
    const convolver = ctx.createConvolver()
    convolver.buffer = eco
    const volta = ctx.createGain()
    volta.gain.value = VOLTA_DO_ECO
    convolver.connect(volta)
    // O eco volta por fora do mundo: a cauda do que já soou não é cortada pelo painel nem pelo branco.
    volta.connect(saida)
    return { saida, mundo, seco, eco: convolver, frente, fontes: [] }
  }
  const s: Som = { ctx, r: novaRodada(), ruido: kitDoMotor.ruido, graos }
  const pistas = pistasDoKirin(reduzir)
  const vistas = new Set<string>()
  const tocadas: string[] = []
  return {
    atualizar(t: number) {
      const agora = ctx.currentTime
      for (const p of pistas) {
        // 1e-6: o disparo não pode depender do arredondamento de k/60 (10,3 s é o quadro 618).
        if (p.quando > t + 1e-6 || vistas.has(p.nome)) continue
        vistas.add(p.nome)
        if (t > p.ate) continue
        p.tocar(s, agora, Math.max(t, p.quando))
        tocadas.push(p.nome)
      }
    },
    reiniciar() {
      // Cala a passada que estava tocando em 0,12 s e começa outra, limpa.
      const agora = ctx.currentTime
      const g = s.r.saida.gain
      segurarEm(g, agora)
      g.setValueAtTime(g.value, agora)
      g.linearRampToValueAtTime(0.0001, agora + 0.12)
      for (const fonte of s.r.fontes) {
        try {
          fonte.stop(agora + 0.15)
        } catch {
          // Já parada: nada a fazer.
        }
      }
      s.r = novaRodada()
      vistas.clear()
      tocadas.length = 0
    },
    /** As pistas que tocaram nesta passada, na ordem (uma entrada por disparo: é por aqui que o teste vê que nenhuma toca duas vezes). */
    pistasTocadas: (): readonly string[] => tocadas,
  }
}

const criar: CriarCena = criarCenaDoKirin
export default criar

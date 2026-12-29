import type { AreaADedo } from '../../../../regras/areaADedo'
import type { VisualDoGolpe } from '../../../../regras/visualDoGolpe'
import type { SoForaDaVez, VantagemDoDado } from '../../combate'
import type { CategoriaDoTeste, CondicaoDaPeca, PecaDaMecanica, PedidoDaCondicaoPosta } from '../pecas'
import type { SoSe } from '../../requisitos/soSe'
import type { EscopoDoAlcance, MudancaDoAlcance } from '../../alcance/condicoes'
import type { GatilhoDaCondicao } from '../../../itens/modelo'
import type { AjusteDaCondicao, CondicaoNaHabilidade } from '../../../condicoes/modelo'

/**
 * A versão, os tetos e os tipos da mecânica montada (parte de `modelo.ts`, que reexporta tudo):
 * `MecanicaV2`, o alvo, o teste, o dano, os efeitos, o tipo do golpe (versão 4) e as peças da versão 2.
 */

/**
 * A versão mais nova que este app LÊ (Fase 2 de docs/design/habilidades/SISTEMA.md:
 * a versão 2 é a 1 com mais peças; a 1 continua lida como sempre). Fase B do
 * alcance (docs/design/habilidades/ALCANCE.md §3.3): a 3 é a 2 com a cruz, o
 * leque, o anel (`alcanceMinimo`) e o selo que muda o alcance. Fase ED1 do
 * editor novo (docs/design/habilidades/EDITOR.md §3.1): a 4 é a 3 com o tipo do
 * golpe (`golpe`), guardado como escolha e virado peças só na leitura do motor
 * (`pecasParaOMotor`, golpe.ts). Rework do editor de habilidades
 * (docs/design/habilidades-rework/PLANO.md D1): a 5 é a 4 com as peças novas
 * (`pecas`, lidas em pecas.ts) e os usos "passiva" e "manter"; quem grava usa a
 * 5 só com `precisaDaVersao5`. Kit magnético (docs/design/kit-magnetico/PLANO.md D1): a 6 é a 5 com a
 * Ação de Movimento, o golpe corpo a corpo, a etiqueta exigida, o alcance e a área do valor da ficha e as
 * peças novas (Valores da ficha, o "Vale em" do Imbuir, a Marca x1 com vantagem e "só em"); quem grava usa
 * a 6 só com `precisaDaVersao6`. Condições personalizáveis (docs/design/condicoes-personalizaveis/PLANO.md §3, E2):
 * a 7 é a 6 com o que a técnica escolhe da condição que põe (a variação `ajuste`, a `propria`, as pilhas, a força e o
 * "só o nome" no selo e em toda `CondicaoDaPeca`), o "desvia" e o x1 sozinho da Marca, o "só o nome" do Diminui, o
 * jeito da marca e a condição do fim da forma, e o "Só o que o tipo diz" do tipo do golpe; quem grava usa a 7 só com
 * `precisaDaVersao7`, então a técnica de antes regrava igual. Laboratório de mecânicas (docs/design/laboratorio-de-mecanicas/
 * PLANO.md §3, L2): a 8 é a 7 com a Invocação completa (imagem, tamanho, quantas por uso, desvio, condições ao nascer,
 * fórmula e a força do Ultra); quem grava usa a 8 só com `precisaDaVersao8`.
 */
// LC-2 (condições, PENDENCIAS nº 9): a 9 é a 8 com o símbolo digitado da condição criada na técnica (`propria.texto`);
// quem grava usa a 9 só com `precisaDaVersao9`.
// L3 (laboratório, o Devolve combinável): a 10 é a 9 com as opções novas da peça Devolve o golpe (quanto volta em %, de
// onde, quando e o revide); quem grava usa a 10 só com `precisaDaVersao10`.
// L5 (laboratório, GAT): a 11 é a 10 com os gatilhos novos ("ao derrubar", "ao esquivar"), o "de quem" e o "Age fora da
// vez" do gatilho; a 10 saiu na 0.6.20, então o app de antes lê a 11 como "atualize o app". Quem grava usa a 11 só com
// `precisaDaVersao11`.
// L6 (laboratório, LAD): a 12 é a 11 com o alvo caído fora dos aliados (o Erguer no inimigo caído); a 11 ainda não saiu numa
// versão pública, mas a regra é a mesma: quem grava usa a 12 só com `precisaDaVersao12`.
// L7 (laboratório, MOV): a 13 é a 12 com os rumos novos do Mover (a troca de lugar, a casa escolhida, o "a partir do centro
// da área" e quem usa recuando); quem grava usa a 13 só com `precisaDaVersao13`. L8 (SAL): o 2º golpe que salta, na mesma 13.
// L10d (laboratório, "Ficou da L10b" (4)): a 13 saiu na 0.6.22 (`b69bacad8`), que recusa como "mecânica inválida" as chaves
// que entraram depois (o "Entra no bando" do Reviver da L6g e as partes novas da Transformação da L10b). A 14 é a 13 com
// elas, e a 0.6.22 lê a 14 como "atualize o app". Quem grava usa a 14 só com `precisaDaVersao14`.
// T-M1 (docs/design/transformacoes/PLANO.md): a 15 é a 14 com as partes novas da Transformação (a Fadiga em %, o multiplica,
// o "não deixa desligar"; M2 a M4 somam as delas). A 0.6.25 lê a 14 e diz "atualize o app" na 15. Quem grava usa a 15 só com
// `precisaDaVersao15`.
// Pedido de 07/12/2026: a 16 é a 15 com o "até tirarem" da condição posta pelo gatilho (`EfeitoDoGatilho.ateTirar`). A 0.6.27
// lê a 15 e diz "atualize o app" na 16. Quem grava usa a 16 só com `precisaDaVersao16`.
// Goal de 22/12/2026 (frente G): a 17 é a 16 com a área feita a dedo (`aDedo` na forma), o "poupar" do alvo, a zona que gira
// ou para na parede e o visual do golpe. A 0.6.57 lê a 16 e diz "atualize o app" na 17. Quem grava usa a 17 só com
// `precisaDaVersao17`.
// Pedido de 28/12/2026: a 18 é a 17 com a peça De pé (quem cai a 0 e ativa fica de pé por N turnos). A 0.6.74 lê a 17 e diz
// "atualize o app" na 18. Quem grava usa a 18 só com `precisaDaVersao18`.
export const VERSAO_DA_MECANICA = 18

/** As versões que este app lê. A peça lida guarda a versão com que veio. */
export type VersaoDaMecanica = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18

/**
 * A versão que este app GRAVA numa mecânica nova (modelos, arma montada).
 * Continua 1 enquanto nenhuma peça da 2 roda: assim a mecânica que o mestre
 * monta agora abre no app de antes e no site do Lobby. A fase que abrir uma
 * peça só da 2 grava 2 nas mecânicas que a usarem (`migrarV1ParaV2`).
 */
export const VERSAO_GRAVADA = 1

/** Teto de uma fórmula ("(Força + Espírito) * 1,5 + 100"), na gramática de `lerDano`. */
export const FORMULA_MAX = 200
/** Teto de efeitos por técnica. */
export const EFEITOS_MAX = 8
/** Teto de custos (um por momento: ao usar, por vez, depois). */
export const CUSTOS_MAX = 3
/** Teto dos multiplicadores extras (furtivo, ponto vital, marca). */
export const EXTRAS_MAX = 4
/** Teto de um multiplicador extra (×10). */
export const VEZES_MAX = 10
/** Teto do texto de um lembrete à mão. */
export const TEXTO_A_MAO_MAX = 200
/** Teto da recarga e dos usos por batalha. */
export const LIMITE_MAX = 20
/** Teto de alvos, de casas e do lado do quadrado. */
export const CASAS_MAX = 20
/** Teto da CD fixa (construtor C4). */
export const CD_MAX = 99
/** Teto do id de atributo num teste (construtor C4). */
export const ATRIBUTO_MAX = 64

/** Um número da peça: fixo ou fórmula da ficha de quem usa. */
export type NumeroSimples = { fixo: number } | { formula: string }
/** Um número que muda com a Concentração guardada (carga 0, 1, 2 e 3). */
export type Numero = NumeroSimples | { porCarga: readonly [NumeroSimples, NumeroSimples, NumeroSimples, NumeroSimples] }
/** Fase 5: o que a cura recupera. */
export type Recurso = 'hp' | 'sp' | 'escudo'
/** Fase 5: teto de nomes no "tira estas condições". */
export const NOMES_QUE_TIRA_MAX = 4
/** Fase 5: teto do "gasta N da mochila". */
export const ITENS_POR_USO_MAX = 10

/** Quanto custa: `aoUsar` bloqueia sem o recurso; `porTurno` = técnica mantida (lembrete "Aplicar / pular"), só fixo; `depois` cobra sem bloquear, só HP fixo. */
export interface Custo {
  recurso: 'sp' | 'hp'
  quanto: NumeroSimples | { porcento: number; de: 'maximo' | 'atual' }
  quando: 'aoUsar' | 'porTurno' | 'depois'
  /**
   * Bug do dono (30/11/2026, o Abraço Armado): só no `porTurno`. A técnica mantida para sozinha quando as condições que
   * ela pôs saíram do alvo (e Parar tira do alvo o que ela pôs). Ausente = a técnica gravada antes: liga quando a condição
   * que ela põe no alvo é "até tirarem" (`mantidaParaComACondicao`, leitura.ts). Decisão do Claude, anotada no relatório.
   */
  paraComACondicao?: boolean
  /**
   * Pedido do dono (30/11/2026, ~10h25): só no `porTurno`. A espera do Tempo ("Espera 3 rodadas") começa ao usar, não quando a
   * técnica mantida para. Ausente = quando parar, como a técnica gravada antes.
   */
  esperaAoUsar?: true
  /**
   * Migração das habilidades (P8): só no `porTurno`. Cada vez mantida dá +1 de Concentração (até 3), e usar a técnica não
   * gasta a guardada (`MantidaAMao.cargaPorVez`, o mesmo campo da tabela à mão). Ausente = não dá carga, como antes. Versão 15.
   */
  cargaPorVez?: true
}

/**
 * A ação que a técnica gasta; `perguntar` = quem usa escolhe na hora (a mira pergunta). Versão 6 (kit
 * magnético, lacuna 12a): `movimento` = a Ação de Movimento (o Passo de Tração), que gasta o Movimento da vez.
 */
export type AcaoDaMecanica = 'simples' | 'bonus' | 'completa' | 'livre' | 'perguntar' | 'movimento'

/** `overload`: herda as regras da F1 (1 por batalha, gasta a Completa, só outra Overload defende). */
export interface Limite {
  recarga?: number
  usosPorBatalha?: number
  overload?: true
}

/**
 * O desenho do alvo. `quadrado` com `centro: 'si'` = em volta de quem usa (lado ímpar: 3x3 = raio 1).
 * Fase 6: `centro: 'ponto'` = em volta de uma casa que quem usa escolhe (a granada; a casa do ponto
 * entra); no `raio`, `centro: 'alvo'` = em volta de uma ficha escolhida (ela entra). Ausente = 'si'.
 * Versão 3 (fase B do alcance): `cruz` = as 4 retas de quem usa, até `casas`; `leque` = à frente,
 * abrindo 1, 3, 5 casas por fileira, até `casas` fileiras. As duas saem de quem usa (o tamanho é o alcance).
 */
export type FormaDoAlvo =
  | { tipo: 'um' }
  // `somaInteira` (migração das habilidades, M1): com o dano dividido, a base se divide antes das somas (resposta, raça, todo
  // golpe), que vão inteiras em cada alvo, como a linha `divide` da tabela à mão; ausente = a divisão depois de tudo (C1).
  | { tipo: 'varios'; max: number; dividirDano?: true; somaInteira?: true }
  // `aDedo` (versão 17): as casas da área que o mestre pôs e tirou uma a uma; ausente = a forma pura. Não com `diagonal`.
  | ({ aDedo?: AreaADedo } & (
      // `diagonal`: "Inclui diagonal" (29/11/2026), a linha também nas 4 diagonais; ausente = só os 4 lados (as técnicas de antes).
      | { tipo: 'linha'; casas: number; diagonal?: true }
      | { tipo: 'quadrado'; lado: number; centro: 'si' | 'frente' | 'ponto' }
      | { tipo: 'raio'; casas: number; centro?: 'alvo' | 'ponto' }
      | { tipo: 'cruz'; casas: number }
      | { tipo: 'leque'; casas: number }
    ))

export type QuemOAlvoPega = 'inimigos' | 'aliados' | 'todos' | 'si' | 'escolha'

export interface AlvoDaMecanica {
  quem: QuemOAlvoPega
  forma: FormaDoAlvo
  /** Fase 5: só vale em quem tem este selo (a redoma da Florescer). Ausente = em qualquer um. */
  exigeSelo?: string
  /**
   * Fase 6: até quantas casas de quem usa (a distância do xadrez, da borda da ficha): o alvo
   * escolhido, ou a casa / a ficha no centro da área longe. Ausente = sem limite conferido (como hoje).
   */
  alcance?: number
  /**
   * Versão 3 (fase B do alcance): o anel. O alvo escolhido (um ou vários) fica de `alcanceMinimo`
   * a `alcance` casas, nunca mais perto. Só com `alcance`; de 2 até o `alcance`. Ausente = desde o colado.
   */
  alcanceMinimo?: number
  /** Fase 6: 'caido' só com o efeito reviver (e o reviver só com ele). Ausente = 'dePe'. */
  estado?: 'caido'
  /**
   * Versão 6 (kit magnético, lacuna 5): a caixa "Golpe corpo a corpo", marcada à mão (nada derivado do
   * alcance: o +20 corpo a corpo da raça não muda nas técnicas de hoje). Soma o corpo a corpo da raça e
   * passa no filtro de golpe "corpo a corpo". Ausente = não é.
   */
  corpoACorpo?: true
  /**
   * Migração das habilidades (P7): só com o `corpoACorpo`. O golpe conta como corpo a corpo (os filtros "só corpo a corpo"
   * valem), mas NÃO soma o corpo a corpo da raça (o texto da técnica já escreve o bônus). Ausente = soma, como a caixa de
   * antes. Versão 15.
   */
  corpoACorpoSemRaca?: true
  /**
   * Versão 6 (kit magnético, lacuna 4): só vale em quem tem esta etiqueta (a ficha ou um item equipado).
   * Junto do `exigeSelo`, basta um dos dois (o "Polarizado ou Metálico" da Repulsão). Ausente = em qualquer um.
   */
  exigeEtiqueta?: string
  /**
   * Versão 6 (kit magnético, lacuna 10): o alcance sai do valor da ficha com este nome (`valoresDaFicha`);
   * o `alcance` é a reserva (sem o valor na ficha). Só com `alcance`, sem o anel.
   */
  alcanceDoValor?: string
  /** Versão 6: o tamanho da área (raio, linha, cruz, leque) sai do valor da ficha com este nome; o da forma é a reserva. */
  areaDoValor?: string
  /**
   * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P3): a técnica sai SEM alvo (a mira abre sem
   * ninguém marcado e aceita lançar assim: posicionar, subir a forma). Só no alvo escolhido, sem teste rolado nem caído
   * (o alcance mede quem for marcado). Ausente = com alvo, como antes. Versão 15.
   */
  semAlvo?: true
  /** POUPAR (Fila 8, versão 17): quantas casas da área quem usa pode tirar na mira, para não pegar um aliado. Só com área. Ausente = nenhuma. */
  poupa?: number
}

/** Versão 6 (kit magnético, D8): as formas cujo tamanho pode sair de um valor da ficha (`areaDoValor`): as que têm `casas`. */
export function areaAceitaOValor(forma: FormaDoAlvo): boolean {
  return forma.tipo === 'raio' || forma.tipo === 'linha' || forma.tipo === 'cruz' || forma.tipo === 'leque'
}

/** Versão 6 (D8): o alcance pode sair de um valor da ficha só com o alcance de reserva e sem o anel (`alcanceDoValor`). */
export function alcanceAceitaOValor(alvo: Pick<AlvoDaMecanica, 'alcance' | 'alcanceMinimo'>): boolean {
  return alvo.alcance !== undefined && alvo.alcanceMinimo === undefined
}

/** Fase 6: a área longe (em volta de um ponto ou de uma ficha escolhida); `null` = a área sai de quem usa, ou não há área. */
export function centroDaArea(forma: FormaDoAlvo): 'ponto' | 'alvo' | null {
  if (forma.tipo === 'quadrado') return forma.centro === 'ponto' ? 'ponto' : null
  if (forma.tipo === 'raio') return forma.centro ?? null
  return null
}

/** Um número da CD que muda com a Concentração; `automatico` = naquela carga pega sem teste. */
export type NumeroDaCd = NumeroSimples | 'automatico'

/**
 * A CD do teste (construtor C4): um número, uma fórmula na ficha de quem usa
 * ("12 + mod(Carisma)"), ou pela Concentração guardada (carga 0 a 3; na carga
 * 0 sempre há teste).
 */
export type CdDoTeste = NumeroSimples | { porCarga: readonly [NumeroSimples, NumeroDaCd, NumeroDaCd, NumeroDaCd] }

/** Quem rola num teste: o atributo (id do sistema) e, se houver, a vantagem (2 d20, fica o maior) ou a desvantagem (fica o menor). */
export interface QuemRolaNoTeste {
  atributo: string
  vantagem?: VantagemDoDado
}

/**
 * Como acerta. `reacao`: o alvo reage com o d20 de sempre. `naoErra`: sem
 * reação. Construtor C4, os dois testes que o app rola ao usar, no lugar da
 * reação: `resistencia` (o alvo rola d20 + mod do atributo contra a CD;
 * passou = nada, ou nada e a técnica não gasta) e `disputa` (d20 + mod de
 * quem usa contra d20 + mod do alvo; o empate fica com o alvo).
 */
export type Teste =
  | { tipo: 'reacao' }
  | { tipo: 'naoErra' }
  /** Kit magnético (E3): `contra` = a categoria do teste (a Resiste do alvo dá vantagem ou imunidade nela). */
  | { tipo: 'resistencia'; alvo: QuemRolaNoTeste; cd: CdDoTeste; sePassar: 'nada' | 'devolveCusto' | 'metade'; contra?: CategoriaDoTeste; noAcerto?: TesteNoAcerto; seFalhar?: 'dobraDebuffs' }
  | { tipo: 'disputa'; usuario: QuemRolaNoTeste; alvo: QuemRolaNoTeste; contra?: CategoriaDoTeste; noAcerto?: TesteNoAcerto }

/**
 * Migração das habilidades (P2): o teste rola só DEPOIS do acerto e decide a condição do golpe (o dano já pegou):
 * `semReacao` = o alvo não reage (o golpe sempre acerta); `comReacao` = o alvo reage com o d20 de sempre antes, e o teste
 * só rola em quem foi acertado. Ausente = o teste ao usar, no lugar da reação, como antes. Versão 15.
 * `seFalhar: 'dobraDebuffs'` (só na resistência ao usar): quem falha tem os turnos de cada condição negativa dobrados.
 */
export type TesteNoAcerto = 'semReacao' | 'comReacao'

/** A fórmula do dano soma a arma (a padrão, ou a que a mira pergunta). */
export function danoUsaArma(dano: Pick<DanoDaMecanica, 'arma'> | undefined): boolean {
  return dano?.arma === 'padrao' || dano?.arma === 'perguntar'
}

/** O teste é rolado pelo app ao usar (resistência ou disputa)? */
export function testeRolado(teste: Teste): teste is Extract<Teste, { tipo: 'resistencia' | 'disputa' }> {
  return teste.tipo === 'resistencia' || teste.tipo === 'disputa'
}

/** Um multiplicador a mais, na ordem da lista, depois da Concentração e da Surpresa. */
export interface MultiplicadorExtra {
  nome: string
  vezes: number
  /**
   * Laboratório L4 (SOS, versão 10): só nos alvos que cumprem todos os estados (até 3), conferidos em cada alvo na hora
   * do golpe (`soSe.ts`). Ausente = em todos os alvos, como antes.
   */
  soSe?: SoSe
  /** L4 (versão 10): o dano a mais nesse alvo (+N), somado à base antes de multiplicar. Ausente = só multiplica. */
  soma?: number
}

/** L4: o teto do "soma +N" do multiplicador extra. */
export const SOMA_DO_EXTRA_MAX = 9999

export interface DanoDaMecanica {
  /** Fase 5 (B10): ou a parte da vida do alvo ("25% do HP máximo do alvo"), no lugar da fórmula. */
  base: NumeroSimples | Porcento
  /**
   * `padrao` = a arma padrão da ficha entra no "Dano da arma" (na arma montada, ela mesma);
   * `perguntar` (construtor C8, o Siegfried) = a mira pergunta qual das armas levadas, já
   * marcada a padrão; ausente ou `nenhuma` = sem arma.
   */
  arma?: 'nenhuma' | 'padrao' | 'perguntar'
  perfurante?: boolean
  /** Fase 5 (B13): de 1 a 99, só esta parte vai direto ao HP ("Perfurante 50%"); com ela, o golpe é perfurante. */
  perfuracao?: number
  /** Fase 5 (B17): outro golpe nos mesmos alvos, com a fração do dano, o perfurante dele e outra reação (o Rapid Dash). */
  segundoGolpe?: SegundoGolpeDaPeca
  multiplicadores: { concentracao: boolean; surpresa: boolean; extra?: readonly MultiplicadorExtra[] }
  /** L4 (EMQ): o dano só nos inimigos ou só nos aliados entre os alvos (a Luz Sagrada: o dano nos inimigos). Ausente = todos. */
  lado?: LadoDoEfeito
}

/** Fase 5: o 2º golpe das peças, como o `SegundoGolpeAMao` da tabela. */
export interface SegundoGolpeDaPeca {
  /** A parte do dano base que o 2º golpe leva (0,5 = metade), acima de 0 e até 1. */
  fracao: number
  perfurante: boolean
  /** L8 (SAL, versão 13): o 2º golpe salta para outro alvo, em vez de voltar aos mesmos. Ausente = os mesmos alvos, como antes. */
  salta?: SaltoDoGolpe
}

/**
 * L8 do laboratório (SAL): o 2º golpe que salta (o Ricochete, o raio em cadeia). Cada salto vai para o inimigo mais perto do
 * último alvo, a até `casas` dele e à vista dele (a parede e a Muralha "passagem e visão" cortam, a regra da mira), que o
 * golpe ainda não pegou; leva a `fracao` do anterior e tem a reação do alvo novo. Sem ninguém perto, os saltos acabam.
 */
export interface SaltoDoGolpe {
  /** Até quantas casas do último alvo, de 1 a `SALTO_CASAS_MAX`. */
  casas: number
  /** Quantos saltos no máximo, de 1 a `SALTOS_MAX`. */
  saltos: number
  /** Para no salto que errar (o alvo esquivou, contra-atacou ou passou sem dano): os seguintes não saem. Ausente = segue. */
  paraSeErrar?: true
  /**
   * L8c: quem usa escolhe para quem cada salto vai (a mira pergunta, entre os que cabem: a até `casas` do alvo de antes, à
   * vista dele, sem repetir), e pode parar antes. Ausente = o inimigo mais perto, como antes (o robô segue no mais perto).
   */
  escolhe?: true
}

/** L8 (SAL): o teto das casas do salto (o mesmo do "perto" do gatilho). */
export const SALTO_CASAS_MAX = 12
/** L8 (SAL): o teto dos saltos; cada salto usa uma parte seguinte do golpe (o 2º e as `PARTES_SEGUINTES_MAX` de `golpe.ts`). */
export const SALTOS_MAX = 3

/**
 * Por quanto tempo o selo fica (construtor C5). O número conta na vez de quem
 * tem o selo, como a regra do sistema (`contarSelos`): desce 1 no fim de cada
 * vez dele, e a vez em que nasceu não conta (1 = até o fim da próxima vez
 * dele). `ateTirar` = até o mestre tirar; `proximoGolpe` = sai quando o
 * próximo golpe chega em quem o tem (a redoma da Orquídea).
 */
export type DuracaoDoSelo = number | 'ateTirar' | 'proximoGolpe'

/**
 * O que o selo tira no começo de cada vez de quem o tem (construtor C5:
 * Sangrando, Queimando N, um veneno de NPC). Sempre pelo lembrete "Aplicar /
 * pular" do mestre. Por enquanto só HP em número fixo, direto (sem o Escudo):
 * é o que o lembrete do sangramento aplica. A forma completa do plano
 * (`recurso` SP, fórmula, pelo Escudo) entra sem mudar a peça.
 */
export interface PorTurnoDoSelo {
  recurso: 'hp' | 'sp'
  quanto: { fixo: number }
  direto: true
  /**
   * Fase 5: 'da' = regeneração (no fim de cada vez de quem tem o selo, ganha
   * o número); ausente = 'tira' (o HP pelo lembrete, como sempre; o SP no fim
   * da vez, como as Chamas Celestes).
   */
  sinal?: 'tira' | 'da'
  /** Fase 5: só no SP tirado: o que quem usou a técnica ganha a cada vez (o dreno). */
  paraQuemUsa?: number
}

/**
 * Migração das habilidades (P9): o que o selo da técnica tira e dá no fim de cada vez de quem o tem (o alvo perde `alvoSp`
 * de SP; quem pôs ganha `donoSp` de SP e perde `donoHpPorcento`% do HP máximo dele). É a linha `drenoNoFimDaVez` da tabela
 * à mão: o motor a lê pelo cartão de quem pôs o selo. Não junta com o "tira SP por vez" de antes do selo (`porTurno`). Versão 15.
 */
export interface DrenoNoFimDaVez {
  alvoSp: number
  donoSp: number
  donoHpPorcento: number
}

/**
 * Migração das habilidades (P12): o que a Evolução da técnica pede e faz, além do "Evolui para" do cartão. `pedeOSeloDe`:
 * o id da passiva da mesma ficha cujo selo, posto pelo dono na opção principal, tem de estar em alguém para evoluir (a
 * linha `evoluirPede`); `voltaDepoisDoOverload`: depois da evoluída (Overload) usada, esta volta, sem evoluir de novo (a
 * linha `voltaDepoisDoOverload`). Ausente = a evolução de antes. Versão 15.
 */
export interface EvolucaoDaMecanica {
  pedeOSeloDe?: string
  voltaDepoisDoOverload?: true
}
/** P12: o teto do id da passiva pedida (os ids de cartão têm ~41 letras; a cópia soma o sufixo). */
export const ID_DA_PASSIVA_MAX = 120
/** P11: o teto do dano a mais do dono contra quem tem o selo da passiva. */
export const DANO_CONTRA_O_SELO_MAX = 999

/** Versão 3: em que o selo mexe no alcance (o escopo, ALCANCE.md §3.3). */
export type ValeParaOAlcance = EscopoDoAlcance

/** Os escopos, na ordem da tela. */
export const VALES_DO_ALCANCE: readonly ValeParaOAlcance[] = ['tudo', 'armas', 'habilidades', 'itens']

/**
 * Versão 3 (fase B do alcance): o que o selo faz no alcance de quem o tem ("Ofuscado: -2 em tudo",
 * "Cego: no máximo 1"). É a MESMA forma que `alcanceComCondicoes` (lib/batalha/alcance/condicoes.ts)
 * lê: primeiro as somas, depois o menor teto, nunca abaixo de 1. Na soma, `n` nunca é 0; no teto, de 1 a `CASAS_MAX`.
 */
export type AlcanceDoSelo = MudancaDoAlcance

/** Fase 5: o número que o selo soma enquanto existe ("Força +20"). `alvo` = id de atributo, 'dano' ou 'reacao'; o fixo pode ser negativo (tira). */
export interface ModDaPeca {
  alvo: string
  delta: NumeroSimples
}

/** Fase 5: teto de selos no mesmo golpe (decisão C4). */
export const SELOS_NO_GOLPE_MAX = 3
/** Fase 7: curas no mesmo alvo, de recursos diferentes (o Elixir: HP e SP). */
export const CURAS_NO_ALVO_MAX = 2

/** Fase 6: com quanta vida o caído volta: "25% do HP máximo" (dele) ou um número / fórmula na ficha de quem usa. */
export type VoltaDoReviver = NumeroSimples | { porcento: number; de: 'hpMaximo'; deQuem: 'alvo' }

/**
 * L6g do laboratório (LAD, decisão 17 (a)): "Entra no bando de quem ergueu", que só vale quando a técnica também põe o
 * "Luta por quem pôs" (o Erguer). Ausente = entra, andando por vez o que a carta própria dele andaria (o padrão, como na
 * L6f); `false` = não entra (luta pela carta própria, do lado de quem pôs, como antes da L6f); `casas` = entra e anda
 * estas casas por vez no bando.
 */
export type BandoDoErguido = false | { casas: number }

export type Efeito =
  /**
   * O comportamento do selo vem do NOME, pela tabela de `condicoes.ts` (a
   * mesma da F2): Atordoado trava a vez, Aéreo tira a esquiva e o contra, Cego
   * zera a Percepção, Queimando renova. Assim a regra chega também ao jogador,
   * que só recebe o nome. Nome fora da tabela = selo sem regra própria.
   */
  /** `em: 'atacante'` (fase 4): só na técnica de reação, o selo vai em quem bateu. Ausente = no alvo do golpe. */
  /** Fase 5: `em: 'quemUsa'` (a postura), `mods` (Força +20) e `regra` (dano e cura recebidos). Versão 3: `alcance` (o selo muda o alcance). */
  /** Versão 4 (fase ED4): `pega` = o teste do selo (o alvo acertado rola d20 + mod do atributo contra a CD; passou, o selo não entra). Só no selo do alvo. */
  /** Pedido de 26/11: `gatilho` = "depois de X turnos" da condição que o "Ao acertar" do item põe na ficha (lib/condicoes/gatilho.ts); o motor das técnicas não o lê. */
  /**
   * Versão 7 (condições personalizáveis, D1, D4 e D6): a condição que o selo põe é UMA destas, gravada: a do catálogo
   * pelo nome (sem chave), a variação dela (`ajuste`, com o nome da base em `nome`), a criada na técnica (`propria`,
   * com o mesmo nome) ou "só o nome" (`semRegra`). A variação e a própria dizem o que a condição faz, então não juntam
   * com a regra de antes do selo (`natureza`, `porTurno`, `mods`, `regra`, `alcance`). Mais as pilhas e a força.
   */
  /** L4 (EMQ, nº 9b): `lado` = o selo do alvo só nos inimigos ou só nos aliados entre os alvos acertados (ausente = em todos). */
  /** Migração das habilidades (P9): `drenoNoFimDaVez`, só no selo do alvo e na técnica de um selo só (`DrenoNoFimDaVez`). */
  /**
   * Migração das habilidades (P11): `danoDoDonoContra`, só no selo do alvo da PASSIVA: +N de dano em todo golpe do dono em
   * quem tem o selo que ele pôs na opção principal (a linha `contraOSeloDaPassiva`). Ausente = nada, como antes. Versão 15.
   */
  | ({ tipo: 'selo'; nome: string; duracao: DuracaoDoSelo; natureza?: 'buff' | 'debuff'; porTurno?: PorTurnoDoSelo; em?: Exclude<EmQuem, 'alvo'>; mods?: readonly ModDaPeca[]; regra?: RegraDoSelo; alcance?: AlcanceDoSelo; pega?: TesteDoTipo; gatilho?: GatilhoDaCondicao; ajuste?: AjusteDaCondicao; propria?: CondicaoNaHabilidade; lado?: LadoDoEfeito; drenoNoFimDaVez?: DrenoNoFimDaVez; danoDoDonoContra?: number } & PedidoDaCondicaoPosta)
  /** Fase 5: recuperar SP, dar Escudo (a Barreira) e curar quem usa (`em: 'quemUsa'`, o golpe que cura quem bate). */
  /** Fase 7: `quanto` pela parte do máximo do alvo (a Poção Suprema, 50% do HP máximo); HP e SP juntos no mesmo alvo (o Elixir). */
  /** L4 (EMQ): `lado` = só nos inimigos ou só nos aliados entre os alvos (a cura no alvo; ausente = em todos). */
  | { tipo: 'cura'; recurso: Recurso; quanto: Numero | PorcentoDaCura; emQuem: 'alvo'; em?: 'quemUsa'; lado?: LadoDoEfeito }
  /** Fase 5: tirar pelo nome (o antídoto), as positivas ou todas. L4 (EMQ): `lado`, como a cura. */
  | { tipo: 'tirarSelos'; quais: 'negativos' | 'positivos' | 'todos' | { nomes: readonly string[] }; lado?: LadoDoEfeito }
  /** Fase 5: roubo de vida: parte do dano que o golpe causou volta em HP para quem usa. */
  | { tipo: 'dreno'; recurso: 'hp'; porcentoDoDano: number }
  /** Fase 6 (H14): o caído volta com esta vida (a parte do HP máximo dele, ou um número / fórmula de quem usa). Só com `alvo.estado: 'caido'`. */
  | { tipo: 'reviver'; volta: VoltaDoReviver; bando?: BandoDoErguido }
  /** Kit magnético (E3, D6): empurra ou puxa o alvo acertado, ou leva quem usa até ele, pelo caminho do deslocamento. */
  | ({ tipo: 'mover' } & MoverDaMecanica)
  /** Kit magnético (E4, D9): deixa a área da técnica no chão (ou presa a quem usa) por N rodadas, pondo as condições das pegas. */
  | ({ tipo: 'zona' } & ZonaDaMecanica)
  /**
   * L3 do laboratório (FORA, versão 10): "Age fora da vez", o contra-ataque de hoje generalizado (o "Comando: Ataque!" da
   * Mira). `acao`: só o Atacar, só a técnica com esse nome (na ficha de quem ganha) ou qualquer; `deGraca` = sem pagar o
   * custo; `de` = quem usa, ou o alvo (o aliado ou a criatura). Um por técnica; só na vez (no lugar da reação, é o "revida" do Devolve).
   */
  | { tipo: 'foraDaVez'; acao: AcaoForaDaVez; deGraca: boolean; de: 'quemUsa' | 'alvo' }
  /**
   * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P4): usar a técnica liga a Parte SEGUINTE do grupo
   * da forma de onde ela vem (a técnica é subcartão da Parte ligada), no lugar do golpe (`linha.sobeDeParte`, o Ativar da
   * Parte em stores/batalha/formas.ts). Sem número; um por técnica, sem dano nem outro efeito, só na vez. Versão 15.
   */
  | { tipo: 'sobeDeParte' }
  /** Porta de escape: o app não executa nada, só lembra o mestre. */
  | { tipo: 'aMao'; texto: string }

/** L3 (FORA): o que a ação fora da vez deixa usar; 'qualquer' = Atacar, Habilidade ou Mover. */
export type AcaoForaDaVez = 'qualquer' | SoForaDaVez

/**
 * Kit magnético (PLANO.md E3, D6): o deslocamento da técnica (`lib/batalha/deslocamento.ts`). `quem: 'alvo'` = o alvo
 * acertado anda (`longe` = para longe de quem usa, o empurrão; `perto` = na direção dele, o puxão, que para colado sem
 * colisão); `quem: 'quemUsa'` = quem usa anda até o alvo (só `perto`, sem teste). `teste` = o alvo rola para não ser
 * movido (sempre "contra deslocamento"); `colisao` = o dano em quem anda e em quem é batido, ao parar em parede ou ficha
 * antes do fim; `aoChegarColado` = a condição que o puxado ganha ao terminar colado em quem usa (o Puxado).
 */
/**
 * Kit magnético (PLANO.md E4, D9): a zona no chão (`lib/batalha/zona.ts`). A forma é a área da própria técnica (a técnica
 * precisa de área); `rodadas` = quanto fica (some no começo da vez de quem usou depois delas); `presa: 'quemUsa'` = anda com
 * ele (só na área em volta dele). Cada pega: quem pega (pelo lado de quem usou), a condição e o teste (sem teste = vale
 * enquanto dentro; com teste = quem entra ou começa a vez dentro testa, e quem falha fica com a condição pelos turnos dela).
 */
export interface ZonaDaMecanica {
  rodadas: number
  presa: 'chao' | 'quemUsa'
  /** Com a Muralha, pode não ter pega (só a parede). */
  pegas: readonly PegaDaZonaDaMecanica[]
  /**
   * L7 (MUR), versão 13: a Muralha. As casas da zona viram parede enquanto ela dura: `passagem` = o andar dá a volta, o
   * empurrão bate e o salto não cai nelas; `visao` = isso e a mira não passa. Só no chão; não nasce em casa ocupada.
   */
  bloqueia?: 'passagem' | 'visao'
  /**
   * L8 (ARM), versão 13: a armadilha. Quem entra na zona (ou já está nela quando ela nasce, ou começa a vez nela) e é
   * pego (`quem`, pelo lado de quem pôs) toma o dano da técnica de quem pôs; com `teste`, quem passa toma a metade. A
   * zona some depois de `disparos` disparos (ou nas rodadas, o que vier antes). `escondida` = só quem pôs (e o mestre) a
   * vê. Com a armadilha o golpe não tira o dano na hora: o dano é da armadilha. Só no chão; não é Muralha.
   */
  armadilha?: ArmadilhaDaZona
  /** Fila 8, versão 17: vira junto com a ficha. Só com `presa: 'quemUsa'`. Ausente = guarda o lado em que nasceu. */
  gira?: true
  /** Fila 8, versão 17: a parede do mapa corta a zona. Ausente = atravessa, como antes. */
  paredes?: true
}

/** L8 (ARM): a armadilha da zona (ver `ZonaDaMecanica.armadilha`). */
export interface ArmadilhaDaZona {
  quem: 'inimigos' | 'aliados' | 'todos'
  disparos: number
  escondida?: true
  teste?: TesteDoTipo
}

/** L8 (ARM): disparos de uma armadilha, de 1 a 5. */
export const DISPAROS_DA_ARMADILHA_MAX = 5

export interface PegaDaZonaDaMecanica {
  quem: 'inimigos' | 'aliados' | 'todos'
  condicao: CondicaoDaPeca
  teste?: TesteDoTipo
}

/** Kit magnético (E4): rodadas de uma zona, de 1 a 10. */
export const RODADAS_DA_ZONA_MAX = 10
/** Kit magnético (E4): pegas de uma zona, 1 ou 2 (o Arrastado nos inimigos e o Campo Magnético em quem usou). */
export const PEGAS_DA_ZONA_MAX = 2

export interface MoverDaMecanica {
  quem: 'alvo' | 'quemUsa'
  rumo: 'longe' | 'perto'
  casas: number
  teste?: TesteDoTipo
  colisao?: number
  aoChegarColado?: CondicaoDaPeca
  /**
   * L7 do laboratório (MOV, versão 13): os rumos novos. `troca` = quem usa e o alvo trocam de lugar (a Substituição; o
   * alvo a até `casas` casas, com o teste dele se houver); `casa` = quem usa vai até a casa escolhida na mira (o centro
   * da área "em volta de uma casa"), a até `casas` casas: o salto e o teleporte. Ausente = puxa, empurra ou anda (`rumo`).
   */
  ate?: 'troca' | 'casa'
  /** L7 (MOV): só na `casa`: pelo chão, casa por casa, sem atravessar parede nem ficha (o Passo de Tração). Ausente = pelo ar (só a casa de chegada conta). */
  pelo?: 'chao'
  /**
   * L7f (MOV, versão 14): o "há metal ali?" do Passo de Tração. Só na `casa`: a casa escolhida tem de ter uma ficha com o
   * selo Polarizado ou a etiqueta Metálico; sem ela o host recusa antes de cobrar, e quem usa anda até colar no metal. O
   * objeto de metal do mapa pede a etiqueta no objeto (trilha do mapa). Ausente = qualquer casa.
   */
  metal?: true
  /** L7 (MOV): só no alvo que puxa ou empurra: o rumo a partir do centro da área (o Vórtice). Ausente = a partir de quem usa. */
  de?: 'centro'
}

/**
 * L7 (MOV): os jeitos do Mover, um por linha do registro de cobertura do robô (`COBERTURA_DO_MOVER`): puxa, empurra, quem
 * usa anda até o alvo, quem usa recua (para longe do alvo), a troca de lugar, a casa escolhida, o rumo a partir do centro
 * da área e o Mover em aliado (o Resgate).
 */
export const JEITOS_DO_MOVER = ['puxa', 'empurra', 'anda', 'recua', 'troca', 'casa', 'centro', 'emAliado'] as const
export type JeitoDoMover = (typeof JEITOS_DO_MOVER)[number]

/**
 * As peças lidas (versão 1 ou 2). A 2 é um SUPERCONJUNTO da 1 (decisão C2):
 * toda peça da 1 vale na 2 com o mesmo sentido, e as peças novas entram aqui
 * uma fase por vez, quando o motor passa a executá-las (`PECAS_QUE_AINDA_NAO_RODAM`).
 */
export interface MecanicaV2 {
  versao: VersaoDaMecanica
  /** Versão 17 (item 35): o que se vê sair de quem ataca; só aparência. Ausente = automático pelo tipo do dano. */
  visual?: VisualDoGolpe
  acao: AcaoDaMecanica
  custos: readonly Custo[]
  limite: Limite
  alvo: AlvoDaMecanica
  teste: Teste
  dano?: DanoDaMecanica
  efeitos: readonly Efeito[]
  /** Fase 4: como entra em jogo; ausente = 'ativa' (toda mecânica da versão 1). */
  uso?: UsoDaMecanica
  /** Fase 4 (decisão M2): o que a técnica faz NO LUGAR da reação; só com `uso` de reação. */
  reacao?: ReacaoDaMecanica
  /** Fase 5: cada uso gasta isto da mochila (a Medicina gasta 1 Kit Médico); sem sobrar, a técnica fica apagada. */
  custoEmItem?: CustoEmItem
  /**
   * Versão 4 (fase ED1 do editor novo): o tipo do golpe, como o mestre escolheu. O motor nunca lê
   * este campo: lê as peças que `pecasParaOMotor` (golpe.ts) monta com ele. Ausente = sem tipo.
   */
  golpe?: GolpeDaMecanica
  /**
   * Versão 5 (PLANO.md D1): as peças novas (Pergunta na hora, Imbuir, Dispara sozinha, Passiva de raça,
   * Transformação, Muda atributo, Diminui, Marca, Invocação, Devolve), cada uma só com o que difere do
   * padrão no disco (`pecaParaGuardar`, pecas.ts). O motor nunca lê a peça crua: lê a linha da tabela
   * (`linhaDasPecas`, leitura.ts). Ausente = sem peça nova (a lista vazia é lida como ausente).
   */
  pecas?: readonly PecaDaMecanica[]
  /** Migração das habilidades (P12, versão 15): o que a Evolução pede e o "volta depois do Overload". Ausente = a de antes. */
  evolucao?: EvolucaoDaMecanica
}

// ─── Versão 4: o tipo do golpe (EDITOR.md §3.1 e §3.2) ─────────────────────
// Guardado como ESCOLHA (o tipo e a regra que o mestre mudou), nunca como as
// peças soltas: assim a escolha não se perde e o mesmo selo não mora em dois
// lugares. Os padrões são os do protótipo aprovado (editor/prototipo.html,
// tabelas FISICOS e ELEMENTOS).

/** Quando o selo do tipo pega: sempre que o golpe acerta; com teste (o alvo rola para não pegar); ou só dá o nome ao golpe (o Caça às Bruxas é de fogo e não queima). */
export type QuandoOTipoPega = 'sempre' | 'teste' | 'soTipo'

/** O teste do "com teste": o alvo rola d20 + mod do atributo (id do sistema) contra a CD; passou, não pega. */
export interface TesteDoTipo {
  atributo: string
  cd: CdDoTeste
  /** Kit magnético (E3): a categoria do teste (a Resiste de quem testa dá vantagem ou imunidade nela). */
  contra?: CategoriaDoTeste
}

/** A parte da regra de todo tipo que põe uma condição: quando pega e por quantas vezes do alvo (a contagem do selo). */
export interface RegraQuePoeCondicao {
  quando: QuandoOTipoPega
  /** Só no "com teste". */
  teste?: TesteDoTipo
  vezes: number
  /**
   * Versão 7 (condições personalizáveis, §1 linha 8): "Só o que o tipo diz": a condição do tipo põe só os números dele,
   * sem o resto da de fábrica (o Congelamento sem o -10 de Velocidade nem o +50% de Impacto). Ausente = "A condição
   * inteira", como hoje. Não vale no "só dá o nome" (que não põe condição).
   */
  soOQueOTipoDiz?: true
}

/** A regra de cada tipo: o que o mestre pode mudar nele. */
export interface RegrasDosTipos {
  /** Atordoado; `casas` = empurra (0 = não empurra; o mestre move a ficha). */
  impacto: RegraQuePoeCondicao & { casas: number }
  /** Sangrando; `porVez` = HP tirado no começo de cada vez, direto. */
  cortante: RegraQuePoeCondicao & { porVez: number }
  /** A parte do dano que passa o Escudo (100 = tudo). Não põe condição. */
  perfurante: { porcento: number }
  queimadura: RegraQuePoeCondicao & { porVez: number }
  /** Envenenado; além do HP por vez, a cura que o alvo recebe cai pela metade. */
  veneno: RegraQuePoeCondicao & { porVez: number }
  /** Congelado; `casas` = quanto o alcance dele cai. Reage com desvantagem. */
  congelamento: RegraQuePoeCondicao & { casas: number }
  /** Eletrizado; `porVez` = SP perdido no fim de cada vez. */
  choque: RegraQuePoeCondicao & { porVez: number }
  /** Cego (a Percepção fica em 0, pela tabela dos selos). */
  cegueira: RegraQuePoeCondicao
  /** Enfraquecido; quanto a Força e o Dano caem. */
  enfraquecer: RegraQuePoeCondicao & { forca: number; dano: number }
  /** Uma condição com o nome que o mestre quiser e, se quiser, HP por vez. */
  outro: RegraQuePoeCondicao & { nome: string; porVez: number }
}

export type TipoDoGolpe = keyof RegrasDosTipos
/** Como o golpe bate: escolhe um. */
export type TipoQueBate = 'impacto' | 'cortante' | 'perfurante'
/** O que o golpe causa: vários, cada tipo uma vez. */
export type TipoQueCausa = Exclude<TipoDoGolpe, TipoQueBate>

/** Os tipos, na ordem da tela. */
export const TIPOS_QUE_BATEM: readonly TipoQueBate[] = ['impacto', 'cortante', 'perfurante']
export const TIPOS_QUE_CAUSAM: readonly TipoQueCausa[] = ['queimadura', 'veneno', 'congelamento', 'choque', 'cegueira', 'enfraquecer', 'outro']

/** Um tipo escolhido, com a regra dele. */
export type TipoComRegra<T extends TipoDoGolpe> = { [K in T]: { tipo: K; regra: RegrasDosTipos[K] } }[T]

export interface GolpeDaMecanica {
  bate?: TipoComRegra<TipoQueBate>
  causa?: readonly TipoComRegra<TipoQueCausa>[]
}

/** O teste de partida do "com teste": Resistência contra CD 12. */
export const TESTE_DO_TIPO_DE_PARTIDA: TesteDoTipo = { atributo: 'resistencia', cd: { fixo: 12 } }

/** A regra que cada tipo traz ao ser escolhido (os padrões aprovados no protótipo). A leitura completa com ela o que faltar. */
export const REGRA_DE_PARTIDA: { readonly [K in TipoDoGolpe]: RegrasDosTipos[K] } = {
  impacto: { quando: 'teste', teste: TESTE_DO_TIPO_DE_PARTIDA, vezes: 1, casas: 0 },
  cortante: { quando: 'sempre', vezes: 3, porVez: 10 },
  perfurante: { porcento: 100 },
  queimadura: { quando: 'sempre', vezes: 3, porVez: 10 },
  veneno: { quando: 'sempre', vezes: 3, porVez: 10 },
  congelamento: { quando: 'teste', teste: TESTE_DO_TIPO_DE_PARTIDA, vezes: 2, casas: 2 },
  choque: { quando: 'sempre', vezes: 2, porVez: 10 },
  cegueira: { quando: 'teste', teste: TESTE_DO_TIPO_DE_PARTIDA, vezes: 2 },
  enfraquecer: { quando: 'sempre', vezes: 2, forca: 20, dano: 10 },
  outro: { quando: 'sempre', vezes: 2, porVez: 0, nome: 'Marcado' },
}

// ─── Versão 2: as peças novas, ainda sem motor ──────────────────────────────
// Os tipos da seção 2 do SISTEMA.md que as fases 4 a 8 abrem. Até a fase de
// cada uma, a leitura RECUSA a peça com "este app ainda não executa ..." (o
// cartão vira à mão, nunca roda pela metade). Quem abrir uma peça põe o campo
// na interface de cima, lê na `lerMecanica` e tira a linha da tabela de baixo.

/** Parte da vida ou do SP de alguém: "25% do HP máximo do alvo" (fase 5). */
export interface Porcento {
  porcento: number
  de: 'hpMaximo' | 'hpAtual' | 'hpQueFalta' | 'spMaximo'
  deQuem: 'alvo' | 'quemUsa'
}
/**
 * Fase 7 (itens): a cura pela parte do máximo DO ALVO, do mesmo recurso que ela
 * recupera ("50% do HP máximo"; 100% enche). Só no alvo, sem Concentração.
 */
export interface PorcentoDaCura {
  porcento: number
  de: 'hpMaximo' | 'spMaximo'
  deQuem: 'alvo'
}
/** O máximo que a cura pela parte lê, pelo recurso que ela recupera (o Escudo não tem máximo). */
export const MAXIMO_DA_CURA: Readonly<Record<'hp' | 'sp', PorcentoDaCura['de']>> = { hp: 'hpMaximo', sp: 'spMaximo' }
/**
 * COMO entra em jogo (fase 4). Ausente = 'ativa' (toda mecânica da versão 1). Versão 5 (PLANO.md D6 e
 * D7): 'passiva' = a passiva montada (dispara sozinha ou fica sempre ligada, sem botão de usar);
 * 'manter' = "Ligar e manter" (a técnica mantida de hoje: liga, fica ligada, cobra o custo "por turno"
 * a cada vez do dono, se tiver, e enquanto ligada põe um selo no dono).
 */
export type UsoDaMecanica = 'ativa' | 'reacao' | 'ativaOuReacao' | 'passiva' | 'manter'
/** Gastar coisa da mochila além do SP e do HP (fase 5). */
export interface CustoEmItem {
  nome: string
  itemId?: string
  quantos: number
}
/** Em quem o efeito cai; 'atacante' só na reação (fases 4 e 5). Ausente = 'alvo'. */
export type EmQuem = 'alvo' | 'quemUsa' | 'atacante'
/**
 * L4 (EMQ, laboratório): o lado que o efeito pega entre os alvos acertados (o dano, a cura e o tirar condições). Ausente =
 * todos. Quem usa conta como aliado. O "em" do plano virou `lado`: o `em` já diz "em quem usa / em quem atacou".
 */
export type LadoDoEfeito = 'inimigos' | 'aliados'
/** O que o selo faz além do nome (fase 5). */
export interface RegraDoSelo {
  trava?: true
  tiraSaidas?: readonly ('esquiva' | 'contra')[]
  reageComDesvantagem?: true
  danoRecebido?: number
  curaRecebida?: number
}
/** A técnica usada NO LUGAR da reação (decisão M2, fase 4). */
export interface ReacaoDaMecanica {
  defesa: { tipo: 'anula' } | { tipo: 'fica'; porcento: number } | { tipo: 'rola'; atributos: readonly string[]; anulaCom: number } | { tipo: 'nenhuma' }
  /** O dano que ficou, dividido por este número, volta em quem atacou. Devolver por fórmula (seção 2 do SISTEMA) ainda é recusado. */
  devolve?: { divididoPor: number }
  curaDoQueChegava?: number
  valeContra?: readonly ('overload' | 'surpresa')[]
  soOMestre?: true
}

/**
 * As peças da versão 2 que a leitura conhece e ainda recusa, por lugar: a
 * chave e a frase que completa "este app ainda não executa ...". Chave de
 * fora desta tabela segue "que este app não conhece", como na versão 1.
 */
export const PECAS_QUE_AINDA_NAO_RODAM: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  limite: { porRodada: 'limite por rodada' },
  selo: { seJaTem: 'renovar o selo' },
}

/** Os efeitos da versão 2 que ainda não rodam, pelo tipo. */
export const EFEITOS_QUE_AINDA_NAO_RODAM: Readonly<Record<string, string>> = {}

/** O que a leitura do campo `mecanica` dá. */
export type MecanicaLida =
  /** O cartão não tem o campo: segue pelo texto (as fichas de hoje). */
  | { tipo: 'nenhuma' }
  | { tipo: 'pecas'; mecanica: MecanicaV2 }
  /** Peça torta: o cartão vira à mão. `motivo` em português simples. */
  | { tipo: 'invalida'; motivo: string }
  /** Feita num app mais novo: o cartão vira à mão até atualizar. */
  | { tipo: 'futura'; versao: number }

/** O aviso do cartão com mecânica que este app não executa. */
export function avisoDaMecanica(lida: Extract<MecanicaLida, { tipo: 'invalida' | 'futura' }>): string {
  return lida.tipo === 'futura' ? 'Mecânica feita num app mais novo: atualize o app. Por enquanto, à mão.' : `Mecânica inválida (${lida.motivo}): à mão.`
}

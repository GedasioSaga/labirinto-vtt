import { NOME_DO_SELO_MAX, TURNOS_DO_SELO_MAX, DANO_MAX, CUSTO_MAX, MODS_POR_SELO_MAX, NOME_DO_GOLPE_MAX, type SoForaDaVez, type VantagemDoDado } from '../combate'
import type { EscopoDoAlcance, MudancaDoAlcance } from '../alcance/condicoes'
import type { GatilhoDaCondicao } from '../../itens/modelo'
import { gatilhoLido } from '../../itens/pecasDoItem'
import { CASAS_DO_INVOCADO_MAX, CASAS_DO_MOVER_MAX, CATEGORIAS_DO_TESTE, GATILHOS_DE_PERTO, CHAVES_DA_CONDICAO_DA_PECA, CHAVES_DO_PEDIDO_DA_CONDICAO, devolveCombinavel, invocacaoDaVersao8, lerEscolhaDaPeca, lerPecas, lerPedidoDaCondicao, motivoDasPecasComOUso, NOME_CURTO_MAX as NOME_DO_VALOR_MAX, type CategoriaDoTeste, type CondicaoDaPeca, type PecaDaMecanica, type PedidoDaCondicaoPosta } from './pecas'
import { ETIQUETA_MAX, etiquetaLida } from '../etiquetas'
// Condições personalizáveis (E2): só funções (nenhuma chamada no topo do módulo), então o ciclo condicoes ↔ mecanica não pesa na carga.
import { lerAjusteDaCondicao } from '../../condicoes/leitura'
import { pecasComCritico, type AjusteDaCondicao, type CondicaoNaHabilidade } from '../../condicoes/modelo'
import { lerCondicaoNaHabilidade } from '../../condicoes/variacao'
import { lerSoSe, type SoSe } from '../requisitos/soSe'
import { ehNomeDoCatalogo } from '../../condicoes/fabrica'

/**
 * AS PEÇAS DA TÉCNICA MONTADA (construtor de mecânicas, fatia C1; seção 1 de
 * docs/planos/construtor-de-mecanicas-2026-11-08.md). O dado mora no próprio
 * cartão (`CartaoDaFicha.mecanica`), versionado como a ficha DBT: `versao` e
 * um leitor que recusa versão futura. Sem o campo, o cartão abre e joga igual
 * a hoje (as 11 fichas não migram: seguem a mecânica à mão da F2).
 *
 * Tudo ou nada por cartão: com peças, Custo, Dano e Efeito em texto viram só
 * descrição. Peça torta = "mecânica inválida" (o cartão vira à mão); versão
 * maior que a do app = "atualize o app". Nos dois casos NÃO volta para o
 * texto, que pode estar velho.
 *
 * Esta fatia aceita só as peças que o motor já executa. As fatias seguintes
 * (área num ponto livre e alcance, C6 perguntas)
 * acrescentam variantes opcionais; até lá, um cartão com elas é recusado
 * aqui, e não executado pela metade.
 *
 * Puro: sem store, sem rede.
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
export const VERSAO_DA_MECANICA = 16

/** As versões que este app lê. A peça lida guarda a versão com que veio. */
export type VersaoDaMecanica = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16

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
  // `diagonal`: "Inclui diagonal" (29/11/2026), a linha também nas 4 diagonais; ausente = só os 4 lados (as técnicas de antes).
  | { tipo: 'linha'; casas: number; diagonal?: true }
  | { tipo: 'quadrado'; lado: number; centro: 'si' | 'frente' | 'ponto' }
  | { tipo: 'raio'; casas: number; centro?: 'alvo' | 'ponto' }
  | { tipo: 'cruz'; casas: number }
  | { tipo: 'leque'; casas: number }

export type QuemOAlvoPega = 'inimigos' | 'aliados' | 'todos' | 'si' | 'escolha'

/** Fase 6: em quem a técnica vale pela vida. 'caido' = quem está com 0 de vida (o reviver); ausente = de pé. */
export type EstadoDoAlvo = 'dePe' | 'caido'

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

/** Versão 3 (fase B do alcance): como o selo mexe no alcance. 'soma' = +N ou -N casas; 'teto' = no máximo N casas. */
export type MexeNoAlcance = MudancaDoAlcance['mexe']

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

/** O golpe com o que vale: sem tipo nenhum (nem como bate, nem o que causa) = `undefined` (o cartão não precisa da 4). */
export function golpeQueVale(golpe: GolpeDaMecanica | undefined): GolpeDaMecanica | undefined {
  if (golpe === undefined) return undefined
  const causa = golpe.causa === undefined || golpe.causa.length === 0 ? undefined : golpe.causa
  if (golpe.bate === undefined && causa === undefined) return undefined
  return { ...(golpe.bate === undefined ? {} : { bate: golpe.bate }), ...(causa === undefined ? {} : { causa }) }
}

/** Fase ED4: o selo com peça que só a 4 diz (o teste do selo, `pega`, ou o "reage com desvantagem" da regra, o Congelado). */
function seloDaVersao4(efeito: Efeito): boolean {
  return efeito.tipo === 'selo' && (efeito.pega !== undefined || efeito.regra?.reageComDesvantagem === true)
}

/**
 * Versão 4: a mecânica tem peça que só a 4 diz (fase ED1: o tipo do golpe; ED4: o teste do selo e o
 * "reage com desvantagem" nos Efeitos; o "+N" no acumulador mora na definição do acumulador, não
 * aqui). Quem grava usa a 4 só nesse caso: o app de antes (que lê até a 3) lê a 4 como "atualize o
 * app" e o cartão fica à mão sem perder nada; toda outra mecânica continua 1, 2 ou 3.
 */
export function precisaDaVersao4(mecanica: Pick<MecanicaV2, 'golpe' | 'efeitos'>): boolean {
  return golpeQueVale(mecanica.golpe) !== undefined || mecanica.efeitos.some(seloDaVersao4)
}

/**
 * Versão 5 (PLANO.md D1): a mecânica tem peça nova (`pecas`) ou uso novo ('passiva', 'manter'). Quem
 * grava usa a 5 só nesse caso: o app de antes (que lê até a 4) lê a 5 como "atualize o app" e o cartão
 * fica à mão sem perder nada; toda outra mecânica continua 1 a 4.
 */
export function precisaDaVersao5(mecanica: Pick<MecanicaV2, 'uso' | 'pecas'>): boolean {
  return (mecanica.pecas !== undefined && mecanica.pecas.length > 0) || mecanica.uso === 'passiva' || mecanica.uso === 'manter'
}

/** A peça só da 6: os Valores da ficha, o "Vale em" do Imbuir, o "só em" do gatilho e a Marca x1, com vantagem ou "só em". */
function pecaDaVersao6(peca: PecaDaMecanica): boolean {
  if (peca.tipo === 'valor') return true
  if (peca.tipo === 'imbuir') return peca.valeEm !== undefined
  if (peca.tipo === 'gatilho') return peca.se !== undefined
  if (peca.tipo === 'marca') return peca.vezes === 1 || peca.vantagem === true || peca.so !== undefined
  // E3: o Resiste e a resposta da Pergunta que puxa ou empurra.
  if (peca.tipo === 'resiste') return true
  if (peca.tipo === 'pergunta') return peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => resposta.mover !== undefined))
  return false
}

/** E3: o efeito só da 6: o Mover e o selo com teste de categoria. */
function efeitoDaVersao6(efeito: Efeito): boolean {
  return efeito.tipo === 'mover' || efeito.tipo === 'zona' || (efeito.tipo === 'selo' && efeito.pega?.contra !== undefined)
}

/** E3: o tipo do golpe com teste de categoria ("com teste" contra deslocamento). */
function golpeComCategoria(golpe: GolpeDaMecanica | undefined): boolean {
  if (golpe === undefined) return false
  const regras: readonly RegraQuePoeCondicao[] = [...(golpe.bate === undefined || golpe.bate.tipo === 'perfurante' ? [] : [golpe.bate.regra]), ...(golpe.causa ?? []).map((causa) => causa.regra)]
  return regras.some((regra) => regra.teste?.contra !== undefined)
}

/**
 * Versão 6 (kit magnético, PLANO.md D1): a mecânica usa um campo novo (a Ação de Movimento, o corpo a
 * corpo, a etiqueta exigida, o alcance ou a área do valor da ficha, ou uma peça só da 6). Quem grava usa a
 * 6 só nesse caso: o app de antes (que lê até a 5) lê a 6 como "atualize o app" e o cartão fica à mão sem
 * perder nada; toda outra mecânica continua gravada como 1 a 5.
 */
export function precisaDaVersao6(mecanica: Pick<MecanicaV2, 'acao' | 'alvo' | 'pecas'> & Partial<Pick<MecanicaV2, 'efeitos' | 'teste' | 'golpe'>>): boolean {
  const { alvo } = mecanica
  if (mecanica.acao === 'movimento' || alvo.corpoACorpo === true || alvo.exigeEtiqueta !== undefined || alvo.alcanceDoValor !== undefined || alvo.areaDoValor !== undefined) return true
  // E3: o Mover, o teste com categoria (o da técnica, o do selo e o do tipo do golpe) e o Resiste.
  if ((mecanica.efeitos ?? []).some(efeitoDaVersao6) || golpeComCategoria(mecanica.golpe)) return true
  if (mecanica.teste !== undefined && testeRolado(mecanica.teste) && mecanica.teste.contra !== undefined) return true
  return (mecanica.pecas ?? []).some(pecaDaVersao6)
}

/** Condições personalizáveis (D6): a condição posta com pilhas, força ou "só o nome". */
function pedidoDaVersao7(pedido: PedidoDaCondicaoPosta | undefined): boolean {
  return pedido !== undefined && (pedido.pilhas !== undefined || pedido.forca !== undefined || pedido.semRegra === true)
}

/** O efeito só da 7: o selo com a condição escolhida (variação, própria, pilhas, força, "só o nome"), e a condição da zona e do puxão com o pedido. */
function efeitoDaVersao7(efeito: Efeito): boolean {
  if (efeito.tipo === 'selo') return efeito.ajuste !== undefined || efeito.propria !== undefined || pedidoDaVersao7(efeito)
  if (efeito.tipo === 'zona') return efeito.pegas.some((pega) => pedidoDaVersao7(pega.condicao))
  if (efeito.tipo === 'mover') return pedidoDaVersao7(efeito.aoChegarColado)
  return false
}

/** A peça só da 7: o "desvia" e o x1 sozinho da Marca, o "só o nome" do Diminui, a marca e o fim da forma, e o pedido nas condições das peças. */
function pecaDaVersao7(peca: PecaDaMecanica): boolean {
  switch (peca.tipo) {
    case 'marca':
      return peca.desvDesv !== undefined || (peca.vezes === 1 && peca.vantagem !== true)
    case 'diminui':
      return peca.semRegra === true
    case 'transformacao':
      return peca.marcaComo !== undefined || peca.fadigaCond !== undefined
    case 'pergunta':
      return peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => pedidoDaVersao7(resposta.condicao)))
    case 'imbuir':
      return peca.elementos.some((elemento) => pedidoDaVersao7(elemento.condicao))
    case 'gatilho':
      return peca.efeitos.some((efeito) => (efeito.tipo === 'condSi' || efeito.tipo === 'condAlvo') && pedidoDaVersao7(efeito.condicao))
    default:
      return false
  }
}

/** O tipo do golpe com "Só o que o tipo diz" em algum tipo que põe condição. */
function golpeDaVersao7(golpe: GolpeDaMecanica | undefined): boolean {
  if (golpe === undefined) return false
  const regras: readonly RegraQuePoeCondicao[] = [...(golpe.bate === undefined || golpe.bate.tipo === 'perfurante' ? [] : [golpe.bate.regra]), ...(golpe.causa ?? []).map((causa) => causa.regra)]
  return regras.some((regra) => regra.soOQueOTipoDiz === true)
}

/**
 * Versão 7 (condições personalizáveis, PLANO.md §3 e E2): a mecânica usa um campo novo da condição posta (no selo, nas
 * peças, na zona, no puxão ou no tipo do golpe). Quem grava usa a 7 só nesse caso: o app de antes (que lê até a 6) lê a
 * 7 como "atualize o app" e o cartão fica à mão sem perder nada; toda outra mecânica continua gravada como 1 a 6.
 */
export function precisaDaVersao7(mecanica: Pick<MecanicaV2, 'efeitos'> & Partial<Pick<MecanicaV2, 'pecas' | 'golpe'>>): boolean {
  return mecanica.efeitos.some(efeitoDaVersao7) || golpeDaVersao7(mecanica.golpe) || (mecanica.pecas ?? []).some(pecaDaVersao7)
}

/**
 * Versão 8 (laboratório de mecânicas, PLANO.md §3.5 e L2): a peça Invocação usa uma chave nova, o Número com fórmula ou
 * anda fora de 1 a 4 casas (`invocacaoDaVersao8`). Quem grava usa a 8 só nesse caso: o app de antes lê a 8 como
 * "atualize o app", e a Invocação de antes (v7) continua gravada igual.
 */
export function precisaDaVersao8(mecanica: Partial<Pick<MecanicaV2, 'pecas'>>): boolean {
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'invocacao' && invocacaoDaVersao8(peca))
}

/**
 * Versão 9 (LC-2, PENDENCIAS das condições personalizáveis nº 9): a condição criada na técnica guarda o símbolo digitado
 * (`propria.texto`). Quem grava usa a 9 só nesse caso: o app de antes lê a 9 como "atualize o app", e a própria sem
 * símbolo digitado continua gravada igual.
 */
export function precisaDaVersao9(mecanica: Pick<MecanicaV2, 'efeitos'> & Partial<Pick<MecanicaV2, 'pecas'>>): boolean {
  return mecanica.efeitos.some(efeitoDaVersao9) || (mecanica.pecas ?? []).some(pecaDaVersao9)
}

/**
 * Versão 10 (laboratório, L3): a peça Devolve o golpe com as opções novas (`devolveCombinavel`: quanto volta em %, de onde,
 * quando e o revide). Quem grava usa a 10 só nesse caso: o app de antes lê a 10 como "atualize o app", e o Devolve de antes
 * continua gravado igual.
 */
export function precisaDaVersao10(mecanica: Partial<Pick<MecanicaV2, 'pecas' | 'efeitos' | 'custos' | 'dano' | 'alvo' | 'uso'>>): boolean {
  // L4 (SOS 1): o "Enquanto" das peças da passiva, e o Muda atributo na passiva (o app de antes recusava os dois).
  if ((mecanica.pecas ?? []).some((peca) => ('soSe' in peca && peca.soSe !== undefined) || (peca.tipo === 'status' && mecanica.uso === 'passiva'))) return true
  // L4 (EMQ): o lado de cada efeito, e a cura ou o tirar condições numa técnica que não é de ajuda (o app de antes recusava).
  if (mecanica.dano?.lado !== undefined || (mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'tirarSelos' || (efeito.tipo === 'cura' && efeito.em === undefined) ? efeito.lado !== undefined || (mecanica.alvo !== undefined && mecanica.alvo.quem !== 'aliados' && mecanica.alvo.quem !== 'si') : false)) return true
  // L4 (EMQ, nº 9b): o selo do alvo com lado (o app de antes recusava a chave).
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'selo' && efeito.lado !== undefined)) return true
  // L3 (FORA): o "Age fora da vez" também é da 10 (a 10 ainda não saiu em versão do app; decisão do Claude, 30/11).
  // Bug do dono (30/11/2026): e o "para quando a condição sair do alvo" escrito na técnica mantida (a 10 ainda não saiu).
  if ((mecanica.custos ?? []).some((custo) => custo.paraComACondicao !== undefined || custo.esperaAoUsar !== undefined)) return true
  // L4 (SOS): o "só se" e o "soma +N" do multiplicador extra. L4 (FOR): a base pela vida que falta ou pela de quem usa.
  if ((mecanica.dano?.multiplicadores.extra ?? []).some(extraDaVersao10) || baseDaVersao10(mecanica.dano)) return true
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'devolve' && devolveCombinavel(peca)) || (mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'foraDaVez')
}

/**
 * Versão 11 (laboratório, L5 GAT): o gatilho "ao derrubar" ou "ao esquivar", com o "de quem" ou com o "Age fora da vez".
 * Quem grava usa a 11 só nesse caso: o gatilho de antes continua gravado igual.
 */
export function precisaDaVersao11(mecanica: Partial<Pick<MecanicaV2, 'pecas'>>): boolean {
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'gatilho' && (peca.quando === 'aoDerrubar' || peca.quando === 'aoEsquivar' || peca.deQuem !== undefined || peca.efeitos.some((efeito) => efeito.tipo === 'foraDaVez')))
}

/** Versão 12 (laboratório, L6 LAD): o alvo caído que não é só dos aliados (o Erguer no inimigo caído). */
export function precisaDaVersao12(mecanica: Partial<Pick<MecanicaV2, 'alvo'>>): boolean {
  return mecanica.alvo?.estado === 'caido' && mecanica.alvo.quem !== 'aliados'
}

/** Versão 13 (laboratório, L7 MOV): os rumos novos do Mover (a troca, a casa escolhida, o centro da área e quem usa recuando). */
export function precisaDaVersao13(mecanica: Partial<Pick<MecanicaV2, 'efeitos' | 'pecas' | 'dano'>>): boolean {
  // L8 (SAL): o 2º golpe que salta também entra na 13 (ainda não publicada). L8 (ARM): e a armadilha da zona (nos efeitos, abaixo).
  if (mecanica.dano?.segundoGolpe?.salta !== undefined) return true
  // L7 (MUR): a Muralha entra na mesma 13 (ainda não publicada). L5f (DEV (a)): e o "com a reação de quem atacou" do Devolve.
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'devolve' && peca.comReacao === true)) return true
  // L7 (PER): o "perto" (inimigo entra, inimigo sai) e o "1 vez por rodada" do Dispara sozinha, também na 13.
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'gatilho' && (GATILHOS_DE_PERTO.includes(peca.quando) || peca.vezes === 'umaPorRodada'))) return true
  // L10 (PCU): a resposta da Pergunta que custa, também na 13 (ainda não publicada).
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'pergunta' && peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => resposta.custo !== undefined)))) return true
  return (mecanica.efeitos ?? []).some((efeito) => (efeito.tipo === 'mover' && (efeito.ate !== undefined || efeito.pelo !== undefined || efeito.de !== undefined || (efeito.quem === 'quemUsa' && efeito.rumo === 'longe'))) || (efeito.tipo === 'zona' && (efeito.bloqueia !== undefined || efeito.armadilha !== undefined)))
}

/**
 * Versão 14 (laboratório, L10d): o que entrou depois da 0.6.22, que já lê a 13. A 0.6.22 lê a 14 como "atualize o app";
 * a técnica gravada 13 por uma versão de teste com estas chaves continua lida (só a de antes da 13 é recusada).
 */
export function precisaDaVersao14(mecanica: Partial<Pick<MecanicaV2, 'efeitos' | 'pecas'>>): boolean {
  // L6g (LAD): o "Entra no bando de quem ergueu" desligado ou com as casas.
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'reviver' && efeito.bando !== undefined)) return true
  // L7f (MOV): o "há metal ali?" da casa escolhida (o Passo de Tração).
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'mover' && efeito.metal === true)) return true
  // L10e (PCU): a resposta da Pergunta que custa balas (a 0.6.22 lê só SP e HP e a recusaria como mecânica inválida).
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'pergunta' && peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => resposta.custo?.recurso === 'balas')))) return true
  // L10b (FRM): o "ao ligar", o Escudo da forma, o "acaba quando" e o "ao acabar" da Transformação.
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'transformacao' && (peca.aoLigar !== undefined || peca.escudo !== undefined || peca.acabaQuando !== undefined || peca.aoAcabar !== undefined))
}

/**
 * Versão 15 (Transformações, M1 a M4): o que entrou depois da 0.6.25, que lê a 14. M1: a Fadiga que tira X% de todos os
 * atributos (e o máximo de HP e SP), o "multiplica" do atributo da forma e o "não deixa desligar antes do fim da batalha".
 * M2: o "sem recurso, desce e cobra a Parte de baixo" (`semRecurso`).
 * M3: o Escudo da forma pelo atributo (`escudoDe`); a invocação presa à forma (`dura: 'forma'`, `porAtaque`); a forma que liga
 * sozinha (`ligaSozinha`) e a Passiva por baixo (`daForma`).
 * M4: a aura da forma (`aura`) e quem controla (`controle`, `atacaAliados`).
 * M3b: o dano do 1º golpe do invocado (`primeiroDano`).
 */
/** Mecânica 16 (pedido de 07/12/2026): a condição do gatilho (em si ou no alvo) que fica até tirarem. */
export function precisaDaVersao16(mecanica: Partial<Pick<MecanicaV2, 'pecas'>>): boolean {
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'gatilho' && peca.efeitos.some((efeito) => (efeito.tipo === 'condSi' || efeito.tipo === 'condAlvo') && efeito.ateTirar === true))
}

export function precisaDaVersao15(mecanica: Partial<Pick<MecanicaV2, 'pecas' | 'teste' | 'alvo' | 'efeitos' | 'custos' | 'evolucao'>>): boolean {
  // Migração das habilidades (M1): as somas inteiras do dano dividido, o selo com o nome inteiro de uma do catálogo e a CD da Marca.
  if (mecanica.alvo?.forma.tipo === 'varios' && mecanica.alvo.forma.somaInteira === true) return true
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'selo' && efeito.nome.length > NOME_DO_SELO_MAX)) return true
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'marca' && peca.cd !== undefined)) return true
  // Migração das habilidades (rodada 3): a Marca que dura até ser usada.
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'marca' && peca.ateUsada === true)) return true
  // Migração das habilidades (rodada 2, M3): a técnica que reage pelas saídas de partida, sem defesa própria.
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'reageComoSempre')) return true
  // Migração das habilidades (rodada 2, M2): a passiva que liga à mão (opções, selo até tirar e o "a cada vez" que soma).
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'ligada')) return true
  // Migração das habilidades (P10 a P12): o rebate do Devolve, o selo da passiva que reforça o dono e a Evolução que pede e volta.
  if (mecanica.evolucao !== undefined || (mecanica.pecas ?? []).some((peca) => peca.tipo === 'devolve' && peca.doQueChega !== undefined)) return true
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'selo' && efeito.danoDoDonoContra !== undefined)) return true
  // Migração das habilidades (P7 a P9): o corpo a corpo sem a raça, a mantida que dá carga e o dreno no fim da vez.
  if (mecanica.alvo?.corpoACorpoSemRaca === true || (mecanica.custos ?? []).some((custo) => custo.cargaPorVez !== undefined)) return true
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'selo' && efeito.drenoNoFimDaVez !== undefined)) return true
  // Migração das habilidades (P4 a P6): o "sobe a Parte da forma", a peça Selo pelas respostas e o Imbuir sem ligar.
  if ((mecanica.efeitos ?? []).some((efeito) => efeito.tipo === 'sobeDeParte')) return true
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'seloPelasRespostas' || (peca.tipo === 'imbuir' && peca.sempre !== undefined))) return true
  // Migração das habilidades (P1 a P3): a fórmula, o veto e a escolha da Pergunta; o teste no acerto e o "dobra os debuffs"; o sem alvo.
  if (mecanica.alvo?.semAlvo === true || (mecanica.teste !== undefined && testeRolado(mecanica.teste) && (mecanica.teste.noAcerto !== undefined || (mecanica.teste.tipo === 'resistencia' && mecanica.teste.seFalhar !== undefined)))) return true
  if ((mecanica.pecas ?? []).some((peca) => peca.tipo === 'pergunta' && peca.perguntas.some((pergunta) => pergunta.escolha !== undefined || pergunta.respostas.some((resposta) => resposta.formula !== undefined || resposta.naoValeCom !== undefined)))) return true
  return (mecanica.pecas ?? []).some((peca) => peca.tipo === 'transformacao' && (peca.fadigaPorcento !== undefined || peca.fadigaMaximos !== undefined || peca.travada !== undefined || peca.semRecurso !== undefined || peca.escudoDe !== undefined || peca.ligaSozinha !== undefined || peca.aura !== undefined || peca.controle !== undefined || peca.atacaAliados !== undefined || peca.mods.some((mod) => mod.modo !== undefined)) || (peca.tipo === 'invocacao' && (peca.dura === 'forma' || peca.porAtaque !== undefined || peca.primeiroDano !== undefined)) || (peca.tipo === 'gatilho' && peca.daForma !== undefined))
}

/** O crítico de peça na condição que a técnica põe (a variação ou a criada nela). */
function condicaoComCritico(condicao: { ajuste?: AjusteDaCondicao; propria?: CondicaoNaHabilidade } | undefined): boolean {
  return pecasComCritico(condicao?.ajuste?.pecas) || pecasComCritico(condicao?.propria?.pecas)
}

/**
 * L10d ("Ficou da L10c" (f1)): a técnica põe uma condição com o crítico de peça (o selo, a zona, o puxão, a Pergunta, o
 * Imbuir, o Gatilho e a Invocação, os lugares da 9). Só quem GRAVA olha: grava a 13, a 1ª que a 0.6.22 lê com o crítico,
 * e o app de antes dela diz "atualize o app" em vez de ler a condição torta. O leitor não recusa a 7 a 12 com o crítico,
 * porque a 0.6.22 já gravou assim.
 */
export function criticoNaCondicaoDaTecnica(mecanica: Partial<Pick<MecanicaV2, 'efeitos' | 'pecas'>>): boolean {
  const noEfeito = (efeito: Efeito): boolean =>
    efeito.tipo === 'selo' ? condicaoComCritico(efeito) : efeito.tipo === 'zona' ? efeito.pegas.some((pega) => condicaoComCritico(pega.condicao)) : efeito.tipo === 'mover' && condicaoComCritico(efeito.aoChegarColado)
  const naPeca = (peca: PecaDaMecanica): boolean => {
    switch (peca.tipo) {
      case 'pergunta':
        return peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => condicaoComCritico(resposta.condicao)))
      case 'imbuir':
        return peca.elementos.some((elemento) => condicaoComCritico(elemento.condicao))
      case 'gatilho':
        return peca.efeitos.some((efeito) => (efeito.tipo === 'condSi' || efeito.tipo === 'condAlvo') && condicaoComCritico(efeito.condicao))
      case 'invocacao':
        return (peca.aoNascer ?? []).some(condicaoComCritico)
      default:
        return false
    }
  }
  return (mecanica.efeitos ?? []).some(noEfeito) || (mecanica.pecas ?? []).some(naPeca)
}

/** LC-2 (nº 5): a condição posta por peça com o "Ajustar só nesta habilidade"; LC-3c: ou a criada na peça ("+ Criar condição nova"). */
function ajustada(condicao: CondicaoDaPeca | undefined): boolean {
  return condicao?.ajuste !== undefined || condicao?.propria !== undefined
}

/** O efeito só da 9: a própria do selo com o símbolo digitado, e a condição ajustada da zona e do puxão. */
function efeitoDaVersao9(efeito: Efeito): boolean {
  if (efeito.tipo === 'selo') return efeito.propria?.texto !== undefined
  if (efeito.tipo === 'zona') return efeito.pegas.some((pega) => ajustada(pega.condicao))
  if (efeito.tipo === 'mover') return ajustada(efeito.aoChegarColado)
  return false
}

/** A peça só da 9: a condição ajustada da Pergunta, do Imbuir e do Gatilho (os mesmos lugares do pedido da 7). */
function pecaDaVersao9(peca: PecaDaMecanica): boolean {
  switch (peca.tipo) {
    case 'pergunta':
      return peca.perguntas.some((pergunta) => pergunta.respostas.some((resposta) => ajustada(resposta.condicao)))
    case 'imbuir':
      return peca.elementos.some((elemento) => ajustada(elemento.condicao))
    case 'gatilho':
      return peca.efeitos.some((efeito) => (efeito.tipo === 'condSi' || efeito.tipo === 'condAlvo') && ajustada(efeito.condicao))
    case 'invocacao':
      return (peca.aoNascer ?? []).some(ajustada)
    default:
      return false
  }
}

/** O nome da fatia C1, mantido para quem já o usa: são as mesmas peças lidas (`MecanicaV2`). */
export type MecanicaV1 = MecanicaV2

/**
 * A 1 vira 2: só a versão muda, o resto é igual (a 2 é superconjunto). Pura
 * e total. Quem grava chama quando a mecânica ganha uma peça só da 2.
 */
export function migrarV1ParaV2(mecanica: MecanicaV2): MecanicaV2 {
  return mecanica.versao === 2 ? mecanica : { ...mecanica, versao: 2 }
}

/**
 * A mecânica tem peça que só a versão 2 diz (fase 4: a reação montada, o selo
 * em quem atacou). Quem grava usa a 2 só nesse caso: o app de antes e o site do
 * Lobby leem a 2 como "atualize o app" (o cartão fica à mão, nada se perde), e
 * toda outra mecânica continua 1 e abre neles como sempre.
 */
export function precisaDaVersao2(mecanica: Pick<MecanicaV2, 'uso' | 'reacao' | 'efeitos' | 'alvo' | 'custoEmItem' | 'dano' | 'teste'>): boolean {
  if ((mecanica.uso !== undefined && mecanica.uso !== 'ativa') || mecanica.reacao !== undefined) return true
  // Fase 5: a perfuração parcial, o 2º golpe e a metade para quem passa.
  if (mecanica.dano?.perfuracao !== undefined || mecanica.dano?.segundoGolpe !== undefined) return true
  if (mecanica.dano !== undefined && 'porcento' in mecanica.dano.base) return true
  if (mecanica.teste.tipo === 'resistencia' && mecanica.teste.sePassar === 'metade') return true
  // Fase 5: as peças do lote A (o app de antes as recusa; com a 2 ele diz "atualize o app").
  if (mecanica.alvo.exigeSelo !== undefined || mecanica.custoEmItem !== undefined) return true
  if (mecanica.efeitos.some((efeito) => efeito.tipo === 'dreno' || (efeito.tipo === 'cura' && (efeito.recurso !== 'hp' || efeito.em !== undefined)) || (efeito.tipo === 'tirarSelos' && efeito.quais !== 'negativos'))) return true
  if (mecanica.efeitos.filter((efeito) => efeito.tipo === 'selo').length > 1) return true
  // Fase 7: a cura pela parte do máximo e duas curas no mesmo alvo (o Elixir).
  if (mecanica.efeitos.some((efeito) => efeito.tipo === 'cura' && 'porcento' in efeito.quanto)) return true
  if (mecanica.efeitos.filter((efeito) => efeito.tipo === 'cura' && efeito.em === undefined).length > 1) return true
  // Fase 6: a área longe, o alcance, o alvo caído e o reviver.
  if (mecanica.alvo.alcance !== undefined || mecanica.alvo.estado !== undefined || centroDaArea(mecanica.alvo.forma) !== null) return true
  if (mecanica.efeitos.some((efeito) => efeito.tipo === 'reviver')) return true
  return mecanica.efeitos.some((efeito) => efeito.tipo === 'selo' && seloDaVersao2(efeito))
}

/**
 * Versão 3 (fase B do alcance, ALCANCE.md §3.3): a mecânica tem peça que só a 3 diz (a cruz, o leque,
 * o anel, o selo que muda o alcance). Quem grava usa a 3 só nesse caso: o app de antes (que lê até a 2)
 * lê a 3 como "atualize o app" e o cartão fica à mão sem perder nada; toda outra mecânica continua 1 ou 2.
 */
export function precisaDaVersao3(mecanica: Pick<MecanicaV2, 'alvo' | 'efeitos'>): boolean {
  const { forma, alcanceMinimo } = mecanica.alvo
  if (forma.tipo === 'cruz' || forma.tipo === 'leque' || alcanceMinimo !== undefined) return true
  return mecanica.efeitos.some((efeito) => efeito.tipo === 'selo' && efeito.alcance !== undefined)
}

/** O selo com peça só da 2: em quem usa ou em quem atacou, com número, com regra, ou o "por vez" que não é o HP tirado. */
function seloDaVersao2(selo: Extract<Efeito, { tipo: 'selo' }>): boolean {
  const porTurno = selo.porTurno
  const porTurnoNovo = porTurno !== undefined && (porTurno.recurso !== 'hp' || porTurno.sinal !== undefined || porTurno.paraQuemUsa !== undefined)
  return selo.em !== undefined || selo.mods !== undefined || selo.regra !== undefined || porTurnoNovo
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
const EFEITOS_QUE_AINDA_NAO_RODAM: Readonly<Record<string, string>> = {}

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

// ─── Leitura ────────────────────────────────────────────────────────────────

/** A peça torta: sai da leitura com o motivo (nunca escapa de `lerMecanica`). */
class PecaTorta extends Error {}

function torta(motivo: string): never {
  throw new PecaTorta(motivo)
}

function registro(valor: unknown, onde: string): Record<string, unknown> {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) torta(`${onde} não é uma peça`)
  return { ...valor }
}

/**
 * Só as chaves conhecidas: chave de fatia futura não roda pela metade. A peça
 * da versão 2 que ainda não roda (`PECAS_QUE_AINDA_NAO_RODAM`, pelo `lugar`) diz isso.
 */
function soChaves(peca: Record<string, unknown>, permitidas: readonly string[], onde: string, lugar?: string): void {
  const sobra = Object.keys(peca).find((chave) => !permitidas.includes(chave))
  if (sobra === undefined) return
  const nova = lugar === undefined ? undefined : PECAS_QUE_AINDA_NAO_RODAM[lugar]?.[sobra]
  if (nova !== undefined) aindaNaoRoda(nova)
  torta(`${onde} tem "${sobra}", que este app não conhece`)
}

/** A peça da versão 2 que a leitura conhece e o motor ainda não executa: o cartão vira à mão com o porquê. */
function aindaNaoRoda(oQue: string): never {
  torta(`este app ainda não executa ${oQue}`)
}

/** L4 (EMQ): os lados que um efeito pode pegar. */
const LADOS_DO_EFEITO = ['inimigos', 'aliados'] as const satisfies readonly LadoDoEfeito[]

/** Fase 5 (B10): o que a parte da vida lê do alvo, no nome que a fórmula de sempre entende ("25% da vida máxima do alvo"). */
export const VIDA_DO_PORCENTO: Readonly<Partial<Record<Porcento['de'], string>>> = { hpAtual: 'atual', hpMaximo: 'máxima' }

/**
 * Fase 5 (B10): a base "N% da vida do alvo". L4 (FOR): também a vida que falta e a vida de quem usa (as variáveis da
 * batalha da fórmula leem as duas, `formulaDoNumero`); o SP máximo ainda não roda.
 */
function porcentoDaBase(peca: Record<string, unknown>): Porcento {
  soChaves(peca, ['porcento', 'de', 'deQuem'], 'dano pela vida')
  const de = umDe(peca.de, ['hpMaximo', 'hpAtual', 'hpQueFalta', 'spMaximo'] as const, 'dano pela vida (de quê)')
  if (de === 'spMaximo') aindaNaoRoda('dano pelo SP')
  const deQuem = umDe(peca.deQuem ?? 'alvo', ['alvo', 'quemUsa'] as const, 'dano pela vida (de quem)')
  return { porcento: inteiro(peca.porcento, 1, 100, 'dano pela vida (%)'), de, deQuem }
}

/** L4 (FOR): a base pela vida que só a 10 lê: a vida que falta, ou a vida de quem usa. */
function baseDaVersao10(dano: DanoDaMecanica | undefined): boolean {
  return dano !== undefined && 'porcento' in dano.base && (dano.base.de === 'hpQueFalta' || dano.base.deQuem === 'quemUsa')
}

/** Fase 7: a cura escrita como parte do máximo ("50% do HP máximo"). */
function curaPelaParte(valor: unknown): boolean {
  return typeof valor === 'object' && valor !== null && 'porcento' in valor
}

/** Fase 7: a parte do máximo do alvo, do MESMO recurso que a cura recupera (o HP pelo HP máximo, o SP pelo SP máximo). */
function porcentoDaCura(valor: unknown, recurso: Recurso, onde: string): PorcentoDaCura {
  const peca = registro(valor, `${onde} (quanto)`)
  soChaves(peca, ['porcento', 'de', 'deQuem'], `${onde} (parte do máximo)`)
  if (recurso === 'escudo') aindaNaoRoda('Escudo pela parte do máximo')
  const de = umDe(peca.de ?? MAXIMO_DA_CURA[recurso], ['hpMaximo', 'spMaximo'] as const, `${onde} (parte de quê)`)
  if (de !== MAXIMO_DA_CURA[recurso]) torta(`${onde}: a parte do máximo precisa ser do mesmo recurso que a cura recupera`)
  if ((peca.deQuem ?? 'alvo') !== 'alvo') aindaNaoRoda('cura pela parte do máximo de quem usa')
  return { porcento: inteiro(peca.porcento, 1, 100, `${onde} (parte do máximo, %)`), de, deQuem: 'alvo' }
}

function umDe<T extends string>(valor: unknown, opcoes: readonly T[], onde: string): T {
  const achada = opcoes.find((opcao) => opcao === valor)
  if (achada === undefined) torta(`${onde} fora da lista`)
  return achada
}

function inteiro(valor: unknown, minimo: number, maximo: number, onde: string): number {
  if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < minimo || valor > maximo) torta(`${onde} precisa ser inteiro de ${minimo} a ${maximo}`)
  return valor
}

function texto(valor: unknown, maximo: number, onde: string): string {
  if (typeof valor !== 'string' || valor.trim().length === 0 || valor.length > maximo || /[\r\n]/.test(valor)) torta(`${onde} precisa ter de 1 a ${maximo} letras, numa linha`)
  return valor
}

/**
 * Migração das habilidades (M1): o nome do selo do efeito, até `NOME_DO_SELO_MAX`, ou o nome INTEIRO (letra por letra) de uma
 * condição de fábrica ou das fichas, que pode passar disso ("Preso no Campo de Contenção", 27): o selo posto é o mesmo da
 * linha à mão, que já leva esse nome. O teto do selo não muda (o pedido do jogador e os nomes montados seguem nele).
 */
function nomeDoSeloDoEfeito(valor: unknown, onde: string): string {
  if (typeof valor === 'string' && valor.length > NOME_DO_SELO_MAX && ehNomeDoCatalogo(valor)) return valor
  return texto(valor, NOME_DO_SELO_MAX, onde)
}

function lista(valor: unknown, maximo: number, onde: string): unknown[] {
  if (!Array.isArray(valor)) torta(`${onde} não é uma lista`)
  if (valor.length > maximo) torta(`${onde} passa de ${maximo}`)
  return valor
}

function numeroSimples(valor: unknown, maximo: number, onde: string): NumeroSimples {
  const peca = registro(valor, onde)
  if ('fixo' in peca) {
    soChaves(peca, ['fixo'], onde)
    return { fixo: inteiro(peca.fixo, 0, maximo, onde) }
  }
  soChaves(peca, ['formula'], onde)
  return { formula: texto(peca.formula, FORMULA_MAX, `${onde} (fórmula)`) }
}

function numero(valor: unknown, maximo: number, onde: string): Numero {
  const peca = registro(valor, onde)
  if (!('porCarga' in peca)) return numeroSimples(peca, maximo, onde)
  soChaves(peca, ['porCarga'], onde)
  const cargas = lista(peca.porCarga, 4, `${onde} por carga`).map((item, carga) => numeroSimples(item, maximo, `${onde} na carga ${carga}`))
  const [zero, um, dois, tres] = cargas
  if (zero === undefined || um === undefined || dois === undefined || tres === undefined) torta(`${onde} por carga precisa de 4 números (carga 0 a 3)`)
  return { porCarga: [zero, um, dois, tres] }
}

function quantoDoCusto(valor: unknown, onde: string): Custo['quanto'] {
  const quanto = registro(valor, `${onde} (quanto)`)
  if (!('porcento' in quanto)) return numeroSimples(quanto, CUSTO_MAX, onde)
  soChaves(quanto, ['porcento', 'de'], onde)
  return { porcento: inteiro(quanto.porcento, 1, 100, `${onde} (porcentagem)`), de: umDe(quanto.de, ['maximo', 'atual'] as const, `${onde} (de quê)`) }
}

function custo(valor: unknown, indice: number): Custo {
  const onde = `custo ${indice + 1}`
  const peca = registro(valor, onde)
  soChaves(peca, ['recurso', 'quanto', 'quando', 'paraComACondicao', 'esperaAoUsar', 'cargaPorVez'], onde)
  const lido = quantoDoCusto(peca.quanto, onde)
  const quando = umDe(peca.quando, ['aoUsar', 'porTurno', 'depois'] as const, `${onde} (quando)`)
  // A técnica mantida cobra o mesmo número a cada vez (`MantidaAMao.custoPorVez`): só o fixo cabe nela.
  if (quando === 'porTurno' && !('fixo' in lido)) torta(`${onde}: o custo por vez precisa ser um número fixo`)
  const recurso = umDe(peca.recurso, ['sp', 'hp'] as const, `${onde} (recurso)`)
  // O "depois" cobra pelo `custoEmHp` da linha (Sai Dai Rin): só HP fixo. Outro "depois" seria lido e nunca cobrado.
  if (quando === 'depois' && (recurso !== 'hp' || !('fixo' in lido))) torta(`${onde}: o custo depois de usar, por enquanto, só aceita HP em número fixo`)
  // Bug do dono (30/11/2026): o "para quando a condição sair do alvo" só existe na técnica mantida.
  const { paraComACondicao, esperaAoUsar } = peca
  // Pedido do dono (30/11/2026): "a espera começa ao usar" também só existe na técnica mantida.
  if (esperaAoUsar !== undefined && (esperaAoUsar !== true || quando !== 'porTurno')) torta(`${onde}: "a espera começa ao usar" só vale na técnica mantida`)
  // P8 (migração das habilidades): a carga por vez mantida também só existe na técnica mantida.
  if (peca.cargaPorVez !== undefined && (peca.cargaPorVez !== true || quando !== 'porTurno')) torta(`${onde}: "cada vez mantida dá Concentração" só vale na técnica mantida`)
  const espera: Pick<Custo, 'esperaAoUsar' | 'cargaPorVez'> = { ...(esperaAoUsar === true ? { esperaAoUsar: true } : {}), ...(peca.cargaPorVez === true ? { cargaPorVez: true } : {}) }
  if (paraComACondicao === undefined) return { recurso, quanto: lido, quando, ...espera }
  if (typeof paraComACondicao !== 'boolean' || quando !== 'porTurno') torta(`${onde}: "para quando a condição sair do alvo" só vale na técnica mantida, sim ou não`)
  return { recurso, quanto: lido, quando, paraComACondicao: paraComACondicao === true, ...espera }
}

function limite(valor: unknown): Limite {
  const peca = registro(valor ?? {}, 'limite')
  soChaves(peca, ['recarga', 'usosPorBatalha', 'overload'], 'limite', 'limite')
  const lido: Limite = {}
  if (peca.recarga !== undefined) lido.recarga = inteiro(peca.recarga, 1, LIMITE_MAX, 'recarga')
  if (peca.usosPorBatalha !== undefined) lido.usosPorBatalha = inteiro(peca.usosPorBatalha, 1, LIMITE_MAX, 'usos por batalha')
  // O motor guarda um Tempo só por técnica (`LeituraDoTempo`).
  if (lido.recarga !== undefined && lido.usosPorBatalha !== undefined) torta('recarga e usos por batalha juntos')
  if (peca.overload !== undefined) {
    if (peca.overload !== true) torta('overload só aceita "sim"')
    lido.overload = true
  }
  return lido
}

function forma(valor: unknown): FormaDoAlvo {
  const peca = registro(valor, 'forma do alvo')
  const tipo = umDe(peca.tipo, ['um', 'varios', 'linha', 'quadrado', 'raio', 'cruz', 'leque'] as const, 'forma do alvo')
  switch (tipo) {
    case 'um':
      soChaves(peca, ['tipo'], 'alvo')
      return { tipo }
    // Versão 3: as duas saem de quem usa, com o tamanho como alcance (a versão é conferida em `mecanicaLida`).
    case 'cruz':
    case 'leque':
      soChaves(peca, ['tipo', 'casas'], 'alvo')
      return { tipo, casas: inteiro(peca.casas, 1, CASAS_MAX, 'casas') }
    case 'varios': {
      soChaves(peca, ['tipo', 'max', 'dividirDano', 'somaInteira'], 'alvo')
      const lida: FormaDoAlvo = { tipo, max: inteiro(peca.max, 2, CASAS_MAX, 'máximo de alvos') }
      if (peca.dividirDano === true) lida.dividirDano = true
      else if (peca.dividirDano !== undefined) torta('dividir o dano só aceita "sim"')
      if (peca.somaInteira === true && lida.dividirDano !== true) torta('as somas inteiras em cada alvo só valem com o dano dividido')
      if (peca.somaInteira === true) lida.somaInteira = true
      else if (peca.somaInteira !== undefined) torta('as somas inteiras em cada alvo só aceitam "sim"')
      return lida
    }
    case 'linha': {
      soChaves(peca, ['tipo', 'casas', 'diagonal'], 'alvo')
      const lida: FormaDoAlvo = { tipo, casas: inteiro(peca.casas, 1, CASAS_MAX, 'casas') }
      if (peca.diagonal === true) lida.diagonal = true
      else if (peca.diagonal !== undefined) torta('incluir a diagonal só aceita "sim"')
      return lida
    }
    case 'raio': {
      soChaves(peca, ['tipo', 'casas', 'centro'], 'alvo')
      const lida: FormaDoAlvo = { tipo, casas: inteiro(peca.casas, 1, CASAS_MAX, 'casas') }
      // Fase 6: em volta de um ponto ou de uma ficha escolhida; 'si' (ou ausente) = em volta de quem usa, como sempre.
      const centro = umDe(peca.centro ?? 'si', ['si', 'alvo', 'ponto'] as const, 'centro da área')
      if (centro !== 'si') lida.centro = centro
      return lida
    }
    case 'quadrado': {
      soChaves(peca, ['tipo', 'lado', 'centro'], 'alvo')
      const lado = inteiro(peca.lado, 1, CASAS_MAX, 'lado do quadrado')
      const centro = umDe(peca.centro, ['si', 'frente', 'ponto'] as const, 'centro do quadrado')
      if (centro === 'si' && lado % 2 === 0) torta('o quadrado em volta de quem usa precisa de lado ímpar (3x3, 5x5)')
      if (centro === 'ponto' && lado % 2 === 0) torta('o quadrado em volta de um ponto precisa de lado ímpar (3x3, 5x5)')
      return { tipo, lado, centro }
    }
  }
}

/** Versão 6: o nome de um valor da ficha no alvo (o mesmo teto e as mesmas letras da peça Valores da ficha). */
function nomeDoValor(valor: unknown, onde: string): string {
  const nome = texto(valor, NOME_DO_VALOR_MAX, onde).trim()
  if (!/^[\p{L} ]+$/u.test(nome)) torta(`${onde} leva só letras e espaços`)
  return nome
}

/** Versão 6 (kit magnético): a caixa corpo a corpo, a etiqueta exigida e o alcance e a área do valor da ficha. */
function alvoDaVersao6(peca: Record<string, unknown>, lido: AlvoDaMecanica): AlvoDaMecanica {
  const comSeis: AlvoDaMecanica = { ...lido }
  if (peca.corpoACorpo !== undefined) {
    if (peca.corpoACorpo !== true) torta('o "golpe corpo a corpo" do alvo é sim ou ausente')
    if (lido.quem === 'si') torta('"em si" não é golpe corpo a corpo')
    comSeis.corpoACorpo = true
  }
  // P7 (migração das habilidades): o "sem somar a raça" é uma opção da caixa corpo a corpo.
  if (peca.corpoACorpoSemRaca !== undefined) {
    if (peca.corpoACorpoSemRaca !== true || comSeis.corpoACorpo !== true) torta('o "sem somar a raça" só vale no golpe corpo a corpo, sim ou ausente')
    comSeis.corpoACorpoSemRaca = true
  }
  if (peca.exigeEtiqueta !== undefined) {
    const etiqueta = etiquetaLida(peca.exigeEtiqueta)
    if (etiqueta === null) torta(`a etiqueta que o alvo precisa ter tem de 1 a ${ETIQUETA_MAX} letras`)
    comSeis.exigeEtiqueta = etiqueta
  }
  if (peca.alcanceDoValor !== undefined) {
    if (!alcanceAceitaOValor(lido)) torta('o alcance do valor da ficha precisa do alcance de reserva, sem o anel')
    comSeis.alcanceDoValor = nomeDoValor(peca.alcanceDoValor, 'o valor do alcance')
  }
  if (peca.areaDoValor !== undefined) {
    if (!areaAceitaOValor(lido.forma)) torta('o tamanho da área do valor da ficha só vale no raio, na linha, na cruz e no leque')
    comSeis.areaDoValor = nomeDoValor(peca.areaDoValor, 'o valor da área')
  }
  return comSeis
}

function alvo(valor: unknown): AlvoDaMecanica {
  const peca = registro(valor, 'alvo')
  soChaves(peca, ['quem', 'forma', 'exigeSelo', 'alcance', 'alcanceMinimo', 'estado', 'corpoACorpo', 'corpoACorpoSemRaca', 'exigeEtiqueta', 'alcanceDoValor', 'areaDoValor', 'semAlvo'], 'alvo', 'alvo')
  const quem = umDe(peca.quem, ['inimigos', 'aliados', 'todos', 'si', 'escolha'] as const, 'quem o alvo pega')
  const lida = forma(peca.forma)
  // Construtor C3: a área marca os inimigos, os aliados (a cura em área) ou todos; "em si" não tem área.
  if (quem === 'si' && lida.tipo !== 'um') torta('"em si" é um alvo só')
  const lido: AlvoDaMecanica = { quem, forma: lida }
  if (peca.exigeSelo !== undefined) lido.exigeSelo = texto(peca.exigeSelo, NOME_DO_SELO_MAX, 'o selo que o alvo precisa ter')
  if (peca.alcance !== undefined) {
    // Fase 6: o alcance mede o alvo escolhido, ou o centro da área longe; a área que sai de quem usa já tem o tamanho dela.
    const escolhido = lida.tipo === 'um' || lida.tipo === 'varios' || centroDaArea(lida) !== null
    if (quem === 'si' || !escolhido) torta('o alcance só vale no alvo escolhido ou no centro da área longe')
    lido.alcance = inteiro(peca.alcance, 1, CASAS_MAX, 'alcance (casas)')
  }
  if (peca.alcanceMinimo !== undefined) {
    // Versão 3 (o anel): só no alvo escolhido um a um; a área longe mede só até o centro.
    if (lido.alcance === undefined || (lida.tipo !== 'um' && lida.tipo !== 'varios')) torta('o alcance mínimo (o anel) só vale no alvo escolhido, junto com o alcance')
    lido.alcanceMinimo = inteiro(peca.alcanceMinimo, 2, lido.alcance, 'alcance mínimo (casas)')
  }
  if (peca.estado !== undefined && umDe(peca.estado, ['dePe', 'caido'] as const, 'estado do alvo') === 'caido') {
    // Fase 6 (decisão C18): o caído é escolhido um a um (a área de hoje não marca quem caiu). L6 (LAD, versão 12): também o
    // inimigo caído ou qualquer um (o Erguer), nunca em si.
    if (quem === 'si' || (lida.tipo !== 'um' && lida.tipo !== 'varios')) torta('o alvo caído é escolhido (um ou vários), sem área e não em si')
    lido.estado = 'caido'
  }
  // P3 (migração das habilidades): sem alvo só no alvo escolhido (marcar fica opcional; o alcance mede quem for marcado), nunca no caído.
  if (peca.semAlvo !== undefined) {
    if (peca.semAlvo !== true) torta('o "sem alvo" é sim ou ausente')
    if (quem === 'si' || (lida.tipo !== 'um' && lida.tipo !== 'varios') || lido.estado !== undefined) torta('"sem alvo" só no alvo escolhido, sem área nem caído')
    lido.semAlvo = true
  }
  return alvoDaVersao6(peca, lido)
}

function quemRola(valor: unknown, onde: string): QuemRolaNoTeste {
  const peca = registro(valor, onde)
  soChaves(peca, ['atributo', 'vantagem'], onde)
  const lido: QuemRolaNoTeste = { atributo: texto(peca.atributo, ATRIBUTO_MAX, `${onde} (atributo)`) }
  if (peca.vantagem !== undefined) lido.vantagem = umDe(peca.vantagem, ['vantagem', 'desvantagem'] as const, `${onde} (vantagem)`)
  return lido
}

function numeroDaCd(valor: unknown, onde: string): NumeroDaCd {
  return valor === 'automatico' ? valor : numeroSimples(valor, CD_MAX, onde)
}

function cd(valor: unknown): CdDoTeste {
  const peca = registro(valor, 'CD')
  if (!('porCarga' in peca)) return numeroSimples(peca, CD_MAX, 'CD')
  soChaves(peca, ['porCarga'], 'CD')
  const [zero, um, dois, tres] = lista(peca.porCarga, 4, 'CD por carga')
  if (zero === undefined || um === undefined || dois === undefined || tres === undefined) torta('a CD por carga precisa de 4 números (carga 0 a 3)')
  // Sem carga, sempre há teste: o "pega sem teste" só vale com a Concentração guardada.
  return { porCarga: [numeroSimples(zero, CD_MAX, 'CD sem carga'), numeroDaCd(um, 'CD na carga 1'), numeroDaCd(dois, 'CD na carga 2'), numeroDaCd(tres, 'CD na carga 3')] }
}

function teste(valor: unknown): Teste {
  const peca = registro(valor ?? { tipo: 'reacao' }, 'teste')
  const tipo = umDe(peca.tipo, ['reacao', 'naoErra', 'resistencia', 'disputa'] as const, 'teste')
  switch (tipo) {
    case 'reacao':
    case 'naoErra':
      soChaves(peca, ['tipo'], 'teste')
      return { tipo }
    case 'resistencia': {
      soChaves(peca, ['tipo', 'alvo', 'cd', 'sePassar', 'contra', 'noAcerto', 'seFalhar'], 'teste')
      const sePassar = umDe(peca.sePassar ?? 'nada', ['nada', 'devolveCusto', 'metade'] as const, 'se o alvo passar')
      const lido: Teste = { tipo, alvo: quemRola(peca.alvo, 'quem testa'), cd: cd(peca.cd), sePassar, ...categoriaDoTeste(peca.contra, 'teste'), ...testeNoAcerto(peca.noAcerto) }
      // P2: no acerto, o teste decide só a condição (o dano já pegou): o "não gasta", a metade e o dobrar são do teste ao usar.
      if (peca.seFalhar !== undefined) {
        if (lido.noAcerto !== undefined) torta('"dobra os debuffs se falhar" só no teste ao usar, não no acerto')
        lido.seFalhar = umDe(peca.seFalhar, ['dobraDebuffs'] as const, 'se o alvo falhar')
      }
      if (lido.noAcerto !== undefined && sePassar !== 'nada') torta('no teste depois do acerto, "se passar" é só "nada acontece" (o dano já pegou)')
      return lido
    }
    case 'disputa':
      soChaves(peca, ['tipo', 'usuario', 'alvo', 'contra', 'noAcerto'], 'teste')
      return { tipo, usuario: quemRola(peca.usuario, 'quem usa na disputa'), alvo: quemRola(peca.alvo, 'o alvo na disputa'), ...categoriaDoTeste(peca.contra, 'teste'), ...testeNoAcerto(peca.noAcerto) }
  }
}

/** P2: o "teste no acerto" (sem reação ou com a reação do alvo antes), quando há. */
function testeNoAcerto(valor: unknown): { noAcerto?: TesteNoAcerto } {
  return valor === undefined ? {} : { noAcerto: umDe(valor, ['semReacao', 'comReacao'] as const, 'o teste no acerto') }
}

/** E3: a categoria do teste (o `contra`), quando há. */
function categoriaDoTeste(valor: unknown, onde: string): { contra?: CategoriaDoTeste } {
  return valor === undefined ? {} : { contra: umDe(valor, CATEGORIAS_DO_TESTE, `${onde} (contra o quê)`) }
}

/** Versão 7 (D6): as pilhas, a força e o "só o nome" da condição posta, pelo leitor das peças (`lerPedidoDaCondicao`). */
function pedidoNaCondicao(peca: Record<string, unknown>, onde: string): PedidoDaCondicaoPosta {
  const lido = lerPedidoDaCondicao(peca, onde)
  return lido.ok ? lido.pedido : torta(lido.motivo)
}

/** E3: a condição que o puxado ganha ao chegar colado (o nome e os turnos, como na peça). Versão 7: com o pedido. */
function condicaoAoChegar(valor: unknown, onde: string): CondicaoDaPeca {
  const ondeDela = `${onde} (condição ao chegar colado)`
  const peca = registro(valor, ondeDela)
  soChaves(peca, CHAVES_DA_CONDICAO_DA_PECA, ondeDela)
  return { nome: texto(peca.nome, NOME_DO_SELO_MAX, `${ondeDela} (nome)`), turnos: inteiro(peca.turnos, 1, TURNOS_DO_SELO_MAX, `${ondeDela} (turnos)`), ...pedidoEAjusteNaCondicao(peca, ondeDela) }
}

/** LC-2 (nº 5): o pedido e o "Ajustar" da condição posta (a da zona e a do puxão), pelos leitores das peças. LC-3c: e a criada (`propria`). */
function pedidoEAjusteNaCondicao(peca: Record<string, unknown>, onde: string): PedidoDaCondicaoPosta & Pick<CondicaoDaPeca, 'ajuste' | 'propria'> {
  const pedido = pedidoNaCondicao(peca, onde)
  const escolha = lerEscolhaDaPeca(peca, pedido, onde)
  if (!escolha.ok) torta(escolha.motivo)
  return { ...pedido, ...escolha.escolha }
}

/** E3: o Mover (quem anda, para onde, quantas casas, o teste, a colisão e a condição do puxão). */
function moverLido(peca: Record<string, unknown>, onde: string): Extract<Efeito, { tipo: 'mover' }> {
  soChaves(peca, ['tipo', 'quem', 'rumo', 'casas', 'teste', 'colisao', 'aoChegarColado', 'ate', 'pelo', 'metal', 'de'], onde)
  const quem = umDe(peca.quem ?? 'alvo', ['alvo', 'quemUsa'] as const, `${onde} (quem anda)`)
  const rumo = umDe(peca.rumo, ['longe', 'perto'] as const, `${onde} (para longe ou para perto)`)
  const lido: Extract<Efeito, { tipo: 'mover' }> = { tipo: 'mover', quem, rumo, casas: inteiro(peca.casas, 1, CASAS_DO_MOVER_MAX, `${onde} (casas)`) }
  // L7 (MOV): a troca é do alvo (o teste é dele); a casa escolhida é de quem usa; o centro, do alvo que puxa ou empurra.
  if (peca.ate !== undefined) {
    lido.ate = umDe(peca.ate, ['troca', 'casa'] as const, `${onde} (troca de lugar ou casa escolhida)`)
    if (lido.ate === 'troca' && (quem !== 'alvo' || rumo !== 'perto')) torta(`${onde}: na troca de lugar, quem anda é o alvo, "para perto"`)
    if (lido.ate === 'casa' && (quem !== 'quemUsa' || rumo !== 'perto')) torta(`${onde}: até a casa escolhida, quem anda é quem usa, "para perto"`)
  }
  if (peca.pelo !== undefined) {
    if (lido.ate !== 'casa') torta(`${onde}: "pelo chão" só vale até a casa escolhida`)
    lido.pelo = umDe(peca.pelo, ['chao'] as const, `${onde} (pelo chão)`)
  }
  if (peca.metal !== undefined) {
    if (lido.ate !== 'casa') torta(`${onde}: "há metal ali?" só vale até a casa escolhida`)
    if (peca.metal !== true) torta(`${onde}: "há metal ali?" é true ou fica de fora`)
    lido.metal = true
  }
  if (peca.de !== undefined) {
    if (quem !== 'alvo' || lido.ate !== undefined) torta(`${onde}: "a partir do centro da área" só vale no alvo que é puxado ou empurrado`)
    lido.de = umDe(peca.de, ['centro'] as const, `${onde} (a partir do centro da área)`)
  }
  if (peca.teste !== undefined) {
    if (quem === 'quemUsa') torta(`${onde}: o teste é do alvo que é movido`)
    lido.teste = testeDoTipo(peca.teste, onde)
  }
  if (peca.colisao !== undefined) lido.colisao = inteiro(peca.colisao, 1, DANO_MAX, `${onde} (dano ao bater)`)
  if (peca.aoChegarColado !== undefined) {
    if (quem === 'quemUsa' || rumo !== 'perto' || lido.ate !== undefined) torta(`${onde}: a condição ao chegar colado só vale no puxão`)
    lido.aoChegarColado = condicaoAoChegar(peca.aoChegarColado, onde)
  }
  return lido
}

/** E4: uma pega da zona (quem pega, a condição com os turnos e o teste opcional). */
function pegaDaZonaLida(valor: unknown, indice: number, onde: string): PegaDaZonaDaMecanica {
  const ondeDela = `${onde} (pega ${indice + 1})`
  const peca = registro(valor, ondeDela)
  soChaves(peca, ['quem', 'condicao', 'teste'], ondeDela)
  const pega: PegaDaZonaDaMecanica = { quem: umDe(peca.quem, ['inimigos', 'aliados', 'todos'] as const, `${ondeDela} (quem pega)`), condicao: condicaoDaPega(peca.condicao, ondeDela) }
  if (peca.teste !== undefined) pega.teste = testeDoTipo(peca.teste, ondeDela)
  return pega
}

/** E4: a condição da pega (o nome e os turnos, como na peça). Versão 7: com o pedido. */
function condicaoDaPega(valor: unknown, onde: string): CondicaoDaPeca {
  const ondeDela = `${onde} (condição)`
  const peca = registro(valor, ondeDela)
  soChaves(peca, CHAVES_DA_CONDICAO_DA_PECA, ondeDela)
  return { nome: texto(peca.nome, NOME_DO_SELO_MAX, `${ondeDela} (nome)`), turnos: inteiro(peca.turnos, 1, TURNOS_DO_SELO_MAX, `${ondeDela} (turnos)`), ...pedidoEAjusteNaCondicao(peca, ondeDela) }
}

/** E4: a Zona no chão (as rodadas, presa ou não, e 1 ou 2 pegas). */
function zonaLida(peca: Record<string, unknown>, onde: string): Extract<Efeito, { tipo: 'zona' }> {
  soChaves(peca, ['tipo', 'rodadas', 'presa', 'pegas', 'bloqueia', 'armadilha'], onde)
  const pegas = lista(peca.pegas, PEGAS_DA_ZONA_MAX, `${onde} (pegas)`).map((pega, indice) => pegaDaZonaLida(pega, indice, onde))
  const bloqueia = peca.bloqueia === undefined ? undefined : umDe(peca.bloqueia, ['passagem', 'visao'] as const, `${onde} (a Muralha barra a passagem, ou a passagem e a visão)`)
  const armadilha = peca.armadilha === undefined ? undefined : armadilhaLida(peca.armadilha, onde)
  // L7 (MUR): a Muralha pode ser só a parede, sem pega. L8 (ARM): e a armadilha, só o dano.
  if (pegas.length === 0 && bloqueia === undefined && armadilha === undefined) torta(`${onde}: a zona precisa de pelo menos uma pega (quem pega qual condição)`)
  const zona: Extract<Efeito, { tipo: 'zona' }> = { tipo: 'zona', rodadas: inteiro(peca.rodadas, 1, RODADAS_DA_ZONA_MAX, `${onde} (rodadas)`), presa: umDe(peca.presa ?? 'chao', ['chao', 'quemUsa'] as const, `${onde} (no chão ou com quem usa)`), pegas }
  if (bloqueia !== undefined) zona.bloqueia = bloqueia
  if (armadilha !== undefined) zona.armadilha = armadilha
  return zona
}

/** L8 (ARM): a armadilha da zona (quem pega, os disparos, escondida e o teste para tomar a metade). */
function armadilhaLida(valor: unknown, onde: string): ArmadilhaDaZona {
  const ondeDela = `${onde} (armadilha)`
  const peca = registro(valor, ondeDela)
  soChaves(peca, ['quem', 'disparos', 'escondida', 'teste'], ondeDela)
  const armadilha: ArmadilhaDaZona = { quem: umDe(peca.quem, ['inimigos', 'aliados', 'todos'] as const, `${ondeDela} (quem pega)`), disparos: inteiro(peca.disparos, 1, DISPAROS_DA_ARMADILHA_MAX, `${ondeDela} (disparos)`) }
  if (peca.escondida !== undefined) {
    if (peca.escondida !== true) torta(`${ondeDela}: "escondida" é true ou fica de fora`)
    armadilha.escondida = true
  }
  if (peca.teste !== undefined) armadilha.teste = testeDoTipo(peca.teste, ondeDela)
  return armadilha
}

/** E4: a zona pede a área da técnica (raio, quadrado, linha, cruz, leque); presa a quem usa, só a área em volta dele. Uma por técnica. */
function conferirZona(efeitos: readonly Efeito[], alvoLido: AlvoDaMecanica): void {
  const zonas = efeitos.filter((item) => item.tipo === 'zona')
  if (zonas.length > 1) torta('mais de uma zona na mesma técnica')
  const zona = zonas[0]
  if (zona === undefined || zona.tipo !== 'zona') return
  const { forma } = alvoLido
  if (forma.tipo === 'um' || forma.tipo === 'varios') torta('a zona é a área da técnica: escolha uma área (raio, quadrado, linha, cruz ou leque)')
  if (zona.presa === 'quemUsa' && centroDaArea(forma) !== null) torta('a zona que anda com quem usa precisa da área em volta dele')
  if (zona.presa === 'quemUsa' && zona.bloqueia !== undefined) torta('a Muralha fica no chão: não anda com quem usa')
  // L8 (ARM): a armadilha é chão em que se pisa: fica no chão e não é parede.
  if (zona.armadilha !== undefined && zona.presa === 'quemUsa') torta('a armadilha fica no chão: não anda com quem usa')
  if (zona.armadilha !== undefined && zona.bloqueia !== undefined) torta('a armadilha não é Muralha: ninguém pisa na parede')
}

/** L7 (MOV): a casa escolhida é o centro da área "em volta de uma casa"; o "a partir do centro" pede uma área. */
function conferirMover(efeitos: readonly Efeito[], alvoLido: AlvoDaMecanica): void {
  const mover = efeitos.find((item) => item.tipo === 'mover')
  if (mover === undefined || mover.tipo !== 'mover') return
  const { forma } = alvoLido
  if (mover.ate === 'casa' && centroDaArea(forma) !== 'ponto') torta('a casa escolhida do Mover é o centro da área: escolha uma área "em volta de uma casa" (bloco 4)')
  if (mover.de === 'centro' && (forma.tipo === 'um' || forma.tipo === 'varios')) torta('"a partir do centro da área" pede uma área (raio, quadrado, linha, cruz ou leque)')
}

/**
 * As regras do teste rolado com o resto da mecânica: ajuda não testa, e a CD
 * pela Concentração pede a carga, que o dano sem Concentração não gasta.
 */
function conferirTeste(mecanica: Pick<MecanicaV2, 'teste' | 'alvo' | 'dano'>): void {
  const { teste: lido } = mecanica
  if (!testeRolado(lido)) return
  if (mecanica.alvo.quem === 'aliados' || mecanica.alvo.quem === 'si') torta('teste e disputa não valem em aliado nem em quem usa')
  // P3: sem alvo, não há quem teste.
  if (mecanica.alvo.semAlvo === true) torta('sem alvo não há quem teste: o teste é "reage" ou "não erra"')
  if (lido.tipo === 'resistencia' && 'porCarga' in lido.cd && mecanica.dano !== undefined && !mecanica.dano.multiplicadores.concentracao) {
    torta('a CD pela Concentração precisa do dano que multiplica com a Concentração')
  }
}

function multiplicador(valor: unknown, indice: number): MultiplicadorExtra {
  const onde = `multiplicador ${indice + 1}`
  const peca = registro(valor, onde)
  soChaves(peca, ['nome', 'vezes', 'soSe', 'soma'], onde)
  const vezes = peca.vezes
  if (typeof vezes !== 'number' || !Number.isFinite(vezes) || vezes <= 0 || vezes > VEZES_MAX) torta(`${onde}: vezes de 0 a ${VEZES_MAX}`)
  const lido: MultiplicadorExtra = { nome: texto(peca.nome, NOME_DO_SELO_MAX, `${onde} (nome)`), vezes }
  // L4 (SOS): o "só se" de cada alvo e o "soma +N".
  if (peca.soSe !== undefined) {
    const soSe = lerSoSe(peca.soSe, 'golpe')
    if (!soSe.ok) torta(`${onde}: ${soSe.motivo}`)
    lido.soSe = soSe.soSe
  }
  if (peca.soma !== undefined) lido.soma = inteiro(peca.soma, 1, SOMA_DO_EXTRA_MAX, `${onde} (soma)`)
  return lido
}

/** L4: o multiplicador extra com "só se" ou "soma +N" (só a versão 10 os entende). */
function extraDaVersao10(extra: MultiplicadorExtra): boolean {
  return extra.soSe !== undefined || extra.soma !== undefined
}

function dano(valor: unknown): DanoDaMecanica {
  const peca = registro(valor, 'dano')
  soChaves(peca, ['base', 'arma', 'perfurante', 'perfuracao', 'segundoGolpe', 'multiplicadores', 'lado'], 'dano', 'dano')
  const mult = registro(peca.multiplicadores ?? {}, 'multiplicadores')
  soChaves(mult, ['concentracao', 'surpresa', 'extra'], 'multiplicadores')
  const base = registro(peca.base, 'dano base')
  const lido: DanoDaMecanica = {
    base: 'porcento' in base ? porcentoDaBase(base) : numeroSimples(base, DANO_MAX, 'dano base'),
    multiplicadores: { concentracao: mult.concentracao !== false, surpresa: mult.surpresa !== false },
  }
  if (mult.extra !== undefined) lido.multiplicadores.extra = lista(mult.extra, EXTRAS_MAX, 'multiplicadores extras').map(multiplicador)
  if (peca.arma !== undefined) lido.arma = umDe(peca.arma, ['nenhuma', 'padrao', 'perguntar'] as const, 'arma')
  if (peca.lado !== undefined) lido.lado = umDe(peca.lado, LADOS_DO_EFEITO, 'dano (em quem)')
  if (peca.perfurante !== undefined) {
    if (typeof peca.perfurante !== 'boolean') torta('perfurante só aceita sim ou não')
    lido.perfurante = peca.perfurante
  }
  // Fase 5 (B13): "Perfurante 50%"; a parte que perfura só existe no golpe perfurante.
  if (peca.perfuracao !== undefined) {
    if (lido.perfurante === false) torta('perfuração parcial só no golpe perfurante')
    lido.perfuracao = inteiro(peca.perfuracao, 1, 99, 'a parte que vai direto ao HP (%)')
  }
  if (peca.segundoGolpe !== undefined) lido.segundoGolpe = segundoGolpeDaPeca(peca.segundoGolpe)
  return lido
}

/** Fase 5 (B17): a fração do 2º golpe, acima de 0 e até 1 (o inteiro do dano sai para baixo na hora). */
function segundoGolpeDaPeca(valor: unknown): SegundoGolpeDaPeca {
  const peca = registro(valor, '2º golpe')
  soChaves(peca, ['fracao', 'perfurante', 'salta'], '2º golpe')
  const { fracao } = peca
  if (typeof fracao !== 'number' || !Number.isFinite(fracao) || fracao <= 0 || fracao > 1) torta('2º golpe: a parte do dano vai de 0,01 a 1')
  if (peca.perfurante !== undefined && typeof peca.perfurante !== 'boolean') torta('2º golpe: perfurante só aceita sim ou não')
  const lido: SegundoGolpeDaPeca = { fracao, perfurante: peca.perfurante === true }
  if (peca.salta !== undefined) lido.salta = saltoDaPeca(peca.salta)
  return lido
}

/** L8 (SAL): o salto do 2º golpe, as casas e os saltos inteiros nos tetos; o "para se errar" só como sim. */
function saltoDaPeca(valor: unknown): SaltoDoGolpe {
  const peca = registro(valor, 'salto do 2º golpe')
  soChaves(peca, ['casas', 'saltos', 'paraSeErrar', 'escolhe'], 'salto do 2º golpe')
  const salto: SaltoDoGolpe = { casas: inteiro(peca.casas, 1, SALTO_CASAS_MAX, 'as casas do salto'), saltos: inteiro(peca.saltos, 1, SALTOS_MAX, 'os saltos') }
  if (peca.paraSeErrar !== undefined) {
    if (peca.paraSeErrar !== true) torta('salto do 2º golpe: "para se errar" só aceita sim')
    salto.paraSeErrar = true
  }
  if (peca.escolhe !== undefined) {
    if (peca.escolhe !== true) torta('salto do 2º golpe: "quem usa escolhe" só aceita sim')
    salto.escolhe = true
  }
  return salto
}

/**
 * Construtor C5: o "tira X por vez" do selo, só fixo e direto (o HP pelo
 * lembrete "Aplicar" do mestre). Fase 5: o SP tirado no fim da vez (com o
 * `paraQuemUsa`, o dreno das Chamas Celestes) e o `sinal: 'da'` (regeneração
 * de HP ou SP no fim da vez de quem tem o selo).
 */
function porTurnoDoSelo(valor: unknown, onde: string): PorTurnoDoSelo {
  const peca = registro(valor, `${onde} (por vez)`)
  soChaves(peca, ['recurso', 'quanto', 'direto', 'sinal', 'paraQuemUsa'], `${onde} (por vez)`)
  if (peca.recurso === 'hp' && peca.direto !== true) torta(`${onde}: o selo que tira por vez, por enquanto, só tira HP direto (sem o Escudo)`)
  if (peca.direto !== true) torta(`${onde}: o selo que mexe por vez, por enquanto, só vai direto (sem o Escudo)`)
  const recurso = umDe(peca.recurso, ['hp', 'sp'] as const, `${onde} (recurso por vez)`)
  const quanto = registro(peca.quanto, `${onde} (quanto tira por vez)`)
  if (!('fixo' in quanto)) torta(`${onde}: o quanto tira por vez precisa ser um número fixo`)
  soChaves(quanto, ['fixo'], `${onde} (quanto tira por vez)`)
  const lido: PorTurnoDoSelo = { recurso, quanto: { fixo: inteiro(quanto.fixo, 1, DANO_MAX, `${onde} (quanto tira por vez)`) }, direto: true }
  if (peca.sinal !== undefined) lido.sinal = umDe(peca.sinal, ['tira', 'da'] as const, `${onde} (tira ou dá)`)
  if (peca.paraQuemUsa !== undefined) {
    // O dreno por vez é o das Chamas Celestes: o SP que sai do alvo, no fim da vez dele.
    if (recurso !== 'sp' || lido.sinal === 'da') aindaNaoRoda('dreno por vez que não seja de SP tirado')
    lido.paraQuemUsa = inteiro(peca.paraQuemUsa, 0, DANO_MAX, `${onde} (o que quem usa ganha por vez)`)
  }
  return lido
}

/** P9 (migração das habilidades): os 3 números do dreno no fim da vez (pelo menos um maior que 0). */
function drenoNoFimDaVezLido(valor: unknown, onde: string): DrenoNoFimDaVez {
  const peca = registro(valor, `${onde} (dreno no fim da vez)`)
  soChaves(peca, ['alvoSp', 'donoSp', 'donoHpPorcento'], `${onde} (dreno no fim da vez)`)
  const lido: DrenoNoFimDaVez = {
    alvoSp: inteiro(peca.alvoSp, 0, DANO_MAX, `${onde} (SP que o alvo perde)`),
    donoSp: inteiro(peca.donoSp, 0, DANO_MAX, `${onde} (SP que quem pôs ganha)`),
    donoHpPorcento: inteiro(peca.donoHpPorcento, 0, 100, `${onde} (% do HP máximo que quem pôs perde)`),
  }
  if (lido.alvoSp === 0 && lido.donoSp === 0 && lido.donoHpPorcento === 0) torta(`${onde}: o dreno no fim da vez precisa de pelo menos um número`)
  return lido
}

/** Teto da regra do selo em % (+200 = toma o triplo). */
const REGRA_DO_SELO_MAX = 200

/** Fase 5: a regra própria do selo. Travar e tirar saídas seguem pelo NOME (Atordoado, Aéreo); a peça abre o dano e a cura recebidos. */
function regraDoSelo(valor: unknown, onde: string): RegraDoSelo {
  const peca = registro(valor, `${onde} (regra)`)
  if (peca.trava !== undefined || peca.tiraSaidas !== undefined) aindaNaoRoda('travar ou tirar saídas pela regra do selo (use o nome: Atordoado, Aéreo)')
  soChaves(peca, ['danoRecebido', 'curaRecebida', 'reageComDesvantagem'], `${onde} (regra)`)
  const lida: RegraDoSelo = {}
  if (peca.danoRecebido !== undefined) lida.danoRecebido = inteiro(peca.danoRecebido, -100, REGRA_DO_SELO_MAX, `${onde} (dano recebido %)`)
  if (peca.curaRecebida !== undefined) lida.curaRecebida = inteiro(peca.curaRecebida, -100, REGRA_DO_SELO_MAX, `${onde} (cura recebida %)`)
  // Fase ED4: quem tem o selo rola a reação com desvantagem (o Congelado do tipo do golpe); a batalha lê no selo (`vantagemDaReacao`).
  if (peca.reageComDesvantagem !== undefined) {
    if (peca.reageComDesvantagem !== true) torta(`${onde} (reage com desvantagem): só "sim"`)
    lida.reageComDesvantagem = true
  }
  if ((lida.danoRecebido ?? 0) === 0 && (lida.curaRecebida ?? 0) === 0 && lida.reageComDesvantagem !== true) torta(`${onde}: a regra do selo precisa de um número diferente de 0`)
  return lida
}

/** Versão 3 (fase B do alcance): o selo que muda o alcance. A soma tira ou põe (nunca 0); o teto vai de 1 a `CASAS_MAX`; o escopo é obrigatório. */
function alcanceDoSelo(valor: unknown, onde: string): AlcanceDoSelo {
  const ondeDoAlcance = `${onde} (alcance)`
  const peca = registro(valor, ondeDoAlcance)
  soChaves(peca, ['mexe', 'n', 'vale'], ondeDoAlcance)
  const mexe = umDe(peca.mexe, ['soma', 'teto'] as const, `${ondeDoAlcance} (soma ou máximo)`)
  const n = mexe === 'teto' ? inteiro(peca.n, 1, CASAS_MAX, `${ondeDoAlcance} (máximo)`) : inteiro(peca.n, -CASAS_MAX, CASAS_MAX, `${ondeDoAlcance} (casas a mais ou a menos)`)
  if (n === 0) torta(`${onde}: o selo que soma no alcance precisa de um número diferente de 0`)
  return { mexe, n, vale: umDe(peca.vale, VALES_DO_ALCANCE, `${ondeDoAlcance} (vale para)`) }
}

/** O selo do alcance lido fora da mecânica (o fio do jogador, a tabela de condições), pelas mesmas regras da peça; `null` = torto. */
export function lerAlcanceDoSelo(valor: unknown): AlcanceDoSelo | null {
  try {
    return alcanceDoSelo(valor, 'selo')
  } catch (erro) {
    if (erro instanceof PecaTorta) return null
    throw erro
  }
}

/** Fase 5: os números do selo ("Força +20"); o fixo pode tirar (negativo), a fórmula é lida na ficha de quem usa. */
function modsDoSelo(valor: unknown, onde: string): ModDaPeca[] {
  const mods = lista(valor, MODS_POR_SELO_MAX, `${onde} (números do selo)`).map((item, indice): ModDaPeca => {
    const ondeDoMod = `${onde} (número ${indice + 1})`
    const peca = registro(item, ondeDoMod)
    soChaves(peca, ['alvo', 'delta'], ondeDoMod)
    const alvoDoMod = texto(peca.alvo, ATRIBUTO_MAX, `${ondeDoMod} (o que muda)`)
    const delta = registro(peca.delta, `${ondeDoMod} (quanto)`)
    if (!('fixo' in delta)) return { alvo: alvoDoMod, delta: numeroSimples(delta, DANO_MAX, `${ondeDoMod} (quanto)`) }
    soChaves(delta, ['fixo'], `${ondeDoMod} (quanto)`)
    const fixo = inteiro(delta.fixo, -DANO_MAX, DANO_MAX, `${ondeDoMod} (quanto)`)
    if (fixo === 0) torta(`${ondeDoMod}: o número do selo não pode ser 0`)
    return { alvo: alvoDoMod, delta: { fixo } }
  })
  if (mods.length === 0) torta(`${onde}: o selo com número precisa de pelo menos um`)
  return mods
}

function efeito(valor: unknown, indice: number): Efeito {
  const onde = `efeito ${indice + 1}`
  const peca = registro(valor, onde)
  const novo = typeof peca.tipo === 'string' && Object.hasOwn(EFEITOS_QUE_AINDA_NAO_RODAM, peca.tipo) ? EFEITOS_QUE_AINDA_NAO_RODAM[peca.tipo] : undefined
  if (novo !== undefined) aindaNaoRoda(novo)
  const tipo = umDe(peca.tipo, ['selo', 'cura', 'tirarSelos', 'dreno', 'reviver', 'mover', 'zona', 'foraDaVez', 'sobeDeParte', 'aMao'] as const, onde)
  switch (tipo) {
    case 'sobeDeParte':
      soChaves(peca, ['tipo'], onde)
      return { tipo }
    case 'mover':
      return moverLido(peca, onde)
    case 'zona':
      return zonaLida(peca, onde)
    case 'selo': {
      soChaves(peca, ['tipo', 'nome', 'duracao', 'natureza', 'porTurno', 'em', 'mods', 'regra', 'alcance', 'pega', 'gatilho', 'ajuste', 'propria', 'lado', 'drenoNoFimDaVez', 'danoDoDonoContra',...CHAVES_DO_PEDIDO_DA_CONDICAO], onde, 'selo')
      const duracao = peca.duracao === 'ateTirar' || peca.duracao === 'proximoGolpe' ? peca.duracao : inteiro(peca.duracao, 1, TURNOS_DO_SELO_MAX, `${onde} (duração)`)
      const lido: Efeito = { tipo, nome: nomeDoSeloDoEfeito(peca.nome, `${onde} (nome do selo)`), duracao }
      if (peca.natureza !== undefined) lido.natureza = umDe(peca.natureza, ['buff', 'debuff'] as const, `${onde} (natureza)`)
      if (peca.porTurno !== undefined) lido.porTurno = porTurnoDoSelo(peca.porTurno, onde)
      // Fase 4: o selo em quem atacou (a reação confere que é dela). Fase 5: em quem usa (a postura); 'alvo' é o de sempre.
      const em = peca.em === undefined ? 'alvo' : umDe(peca.em, ['alvo', 'quemUsa', 'atacante'] as const, `${onde} (em quem)`)
      if (em !== 'alvo') lido.em = em
      if (peca.mods !== undefined) lido.mods = modsDoSelo(peca.mods, onde)
      if (peca.regra !== undefined) lido.regra = regraDoSelo(peca.regra, onde)
      if (peca.alcance !== undefined) lido.alcance = alcanceDoSelo(peca.alcance, onde)
      // Fase ED4: o teste do selo é do alvo acertado; o selo em quem usa ou em quem atacou não tem quem role.
      if (peca.pega !== undefined) {
        if (em !== 'alvo') torta(`${onde}: o teste da condição só vale no selo do alvo`)
        lido.pega = testeDoTipo(peca.pega, onde)
      }
      // L4 (EMQ, nº 9b): o "Pega em" do selo, como a cura e o tirar condições; só no selo do alvo.
      if (peca.lado !== undefined) {
        if (em !== 'alvo') torta(`${onde}: o lado só vale no selo do alvo`)
        lido.lado = umDe(peca.lado, LADOS_DO_EFEITO, `${onde} (em quem)`)
      }
      if (peca.drenoNoFimDaVez !== undefined) {
        // P9 (migração das habilidades): o dreno é de quem tem o selo, no fim da vez dele; um dreno só (o "tira SP por vez" de antes é outro).
        if (em !== 'alvo') torta(`${onde}: o dreno no fim da vez só vale no selo do alvo`)
        if (lido.porTurno?.recurso === 'sp' && lido.porTurno.sinal !== 'da') torta(`${onde}: o dreno no fim da vez não junta com o "tira SP por vez" do selo`)
        lido.drenoNoFimDaVez = drenoNoFimDaVezLido(peca.drenoNoFimDaVez, onde)
      }
      // P11 (migração das habilidades): o reforço do dono é contra quem tem o selo (o alvo); só a passiva o põe (`mecanicaLida`).
      if (peca.danoDoDonoContra !== undefined) {
        if (em !== 'alvo') torta(`${onde}: o dano a mais do dono contra o selo só vale no selo do alvo`)
        lido.danoDoDonoContra = inteiro(peca.danoDoDonoContra, 1, DANO_CONTRA_O_SELO_MAX, `${onde} (dano a mais do dono contra quem tem o selo)`)
      }
      if (peca.gatilho !== undefined) {
        const gatilho = gatilhoLido(peca.gatilho)
        if (gatilho === undefined) torta(`${onde}: o "depois de X turnos" da condição está torto`)
        lido.gatilho = gatilho
      }
      return { ...lido, ...condicaoEscolhidaDoSelo(peca, lido, onde) }
    }
    case 'cura': {
      soChaves(peca, ['tipo', 'recurso', 'quanto', 'emQuem', 'em', 'lado'], onde, 'cura')
      const recurso = umDe(peca.recurso, ['hp', 'sp', 'escudo'] as const, `${onde} (recurso)`)
      const quanto = curaPelaParte(peca.quanto) ? porcentoDaCura(peca.quanto, recurso, onde) : numero(peca.quanto, DANO_MAX, `${onde} (quanto)`)
      const lida: Efeito = { tipo, recurso, quanto, emQuem: umDe(peca.emQuem ?? 'alvo', ['alvo'] as const, `${onde} (em quem)`) }
      // Fase 5: a cura em quem usa (o golpe que cura quem bate); 'alvo' é a de sempre.
      if (peca.em !== undefined && umDe(peca.em, ['alvo', 'quemUsa'] as const, `${onde} (em quem)`) === 'quemUsa') lida.em = 'quemUsa'
      if (lida.em !== undefined && 'porcento' in quanto) aindaNaoRoda('cura pela parte do máximo em quem usa')
      if (peca.lado !== undefined) {
        if (lida.em !== undefined) torta(`${onde}: o lado só vale na cura dos alvos`)
        lida.lado = umDe(peca.lado, LADOS_DO_EFEITO, `${onde} (em quem)`)
      }
      return lida
    }
    case 'tirarSelos': {
      soChaves(peca, ['tipo', 'quais', 'lado'], onde)
      // L4 (EMQ): só nos inimigos (dissipar, apagar o Queimando) ou só nos aliados; ausente = em todos os alvos.
      const lado = peca.lado === undefined ? {} : { lado: umDe(peca.lado, LADOS_DO_EFEITO, `${onde} (em quem)`) }
      if (typeof peca.quais === 'object' && peca.quais !== null) {
        const quais = registro(peca.quais, `${onde} (quais)`)
        soChaves(quais, ['nomes'], `${onde} (quais)`)
        const nomes = lista(quais.nomes, NOMES_QUE_TIRA_MAX, `${onde} (nomes)`).map((nome, indice) => texto(nome, NOME_DO_SELO_MAX, `${onde} (nome ${indice + 1})`))
        if (nomes.length === 0) torta(`${onde}: diga o nome da condição que tira`)
        return { tipo, quais: { nomes }, ...lado }
      }
      return { tipo, quais: umDe(peca.quais, ['negativos', 'positivos', 'todos'] as const, `${onde} (quais)`), ...lado }
    }
    case 'dreno':
      soChaves(peca, ['tipo', 'recurso', 'porcentoDoDano'], onde)
      if (peca.recurso === 'sp') aindaNaoRoda('roubo de SP pelo dano')
      return { tipo, recurso: umDe(peca.recurso, ['hp'] as const, `${onde} (recurso)`), porcentoDoDano: inteiro(peca.porcentoDoDano, 1, 100, `${onde} (parte do dano que volta, %)`) }
    case 'reviver':
      soChaves(peca, ['tipo', 'volta', 'bando'], onde)
      return { tipo, volta: voltaDoReviver(peca.volta, onde), ...(peca.bando === undefined ? {} : { bando: bandoDoErguido(peca.bando, onde) }) }
    case 'foraDaVez': {
      soChaves(peca, ['tipo', 'acao', 'deGraca', 'de'], onde)
      if (typeof peca.deGraca !== 'boolean') torta(`${onde}: diga se a ação fora da vez é de graça`)
      return { tipo, acao: acaoForaDaVez(peca.acao, onde), deGraca: peca.deGraca, de: umDe(peca.de, ['quemUsa', 'alvo'] as const, `${onde} (de quem)`) }
    }
    case 'aMao':
      soChaves(peca, ['tipo', 'texto'], onde)
      return { tipo, texto: texto(peca.texto, TEXTO_A_MAO_MAX, `${onde} (texto)`) }
  }
}

/** L3 (FORA): só o Atacar, só a técnica X (pelo nome) ou qualquer. */
function acaoForaDaVez(valor: unknown, onde: string): AcaoForaDaVez {
  if (typeof valor !== 'object' || valor === null) return umDe(valor, ['qualquer', 'atacar'] as const, `${onde} (o que pode)`)
  const peca = registro(valor, `${onde} (só a técnica)`)
  soChaves(peca, ['tecnica'], `${onde} (só a técnica)`)
  return { tecnica: texto(peca.tecnica, NOME_DO_GOLPE_MAX, `${onde} (o nome da técnica)`) }
}

/** O que a versão 7 acrescenta ao selo: a condição escolhida e o pedido. */
type CondicaoEscolhida = Pick<Extract<Efeito, { tipo: 'selo' }>, 'ajuste' | 'propria' | 'pilhas' | 'forca' | 'semRegra'>

/**
 * Versão 7 (D1, D4, D6): a condição que o selo põe, gravada. Uma só entre a variação, a própria e "só o nome"; a
 * variação e a própria dizem o que a condição faz, então a regra de antes do selo não junta com elas (uma coisa, um
 * lugar); a própria tem o nome do selo; as pilhas pedem a condição que soma pilha, quando dá para saber aqui.
 */
function condicaoEscolhidaDoSelo(peca: Record<string, unknown>, lido: Extract<Efeito, { tipo: 'selo' }>, onde: string): CondicaoEscolhida {
  const escolhida: CondicaoEscolhida = { ...pedidoNaCondicao(peca, onde) }
  if (peca.ajuste !== undefined) escolhida.ajuste = lerAjusteDaCondicao(peca.ajuste) ?? torta(`${onde}: o ajuste da condição (só nesta habilidade) está torto`)
  if (peca.propria !== undefined) {
    const propria = lerCondicaoNaHabilidade(peca.propria) ?? torta(`${onde}: a condição criada na técnica está torta`)
    if (propria.nome !== lido.nome) torta(`${onde}: o selo e a condição criada na técnica têm nomes diferentes`)
    escolhida.propria = propria
  }
  const jeitos = [escolhida.ajuste, escolhida.propria, escolhida.semRegra].filter((jeito) => jeito !== undefined).length
  if (jeitos > 1) torta(`${onde}: a condição é uma só (a ajustada, a criada na técnica ou só o nome)`)
  if ((escolhida.ajuste !== undefined || escolhida.propria !== undefined) && (lido.natureza !== undefined || lido.porTurno !== undefined || lido.mods !== undefined || lido.regra !== undefined || lido.alcance !== undefined)) {
    torta(`${onde}: o que a condição faz mora nela (a ajustada ou a criada), não também na regra do selo`)
  }
  const deNovo = escolhida.propria?.prazo.deNovo ?? escolhida.ajuste?.prazo?.deNovo
  if (escolhida.pilhas !== undefined && deNovo !== undefined && deNovo !== 'pilha') torta(`${onde}: "aplica N pilhas" só vale na condição que soma uma pilha`)
  return escolhida
}

/** Fase 6: a vida com que o caído volta; a parte da vida é só do HP máximo dele, de 1% a 100%. */
function voltaDoReviver(valor: unknown, onde: string): VoltaDoReviver {
  const peca = registro(valor, `${onde} (com quanto volta)`)
  if (!('porcento' in peca)) return numeroSimples(peca, DANO_MAX, `${onde} (com quanto volta)`)
  soChaves(peca, ['porcento', 'de', 'deQuem'], `${onde} (com quanto volta)`)
  if ((peca.de ?? 'hpMaximo') !== 'hpMaximo' || (peca.deQuem ?? 'alvo') !== 'alvo') aindaNaoRoda('reviver com outra parte que não o HP máximo do caído')
  return { porcento: inteiro(peca.porcento, 1, 100, `${onde} (com quanto volta, %)`), de: 'hpMaximo', deQuem: 'alvo' }
}

/** L6g (LAD): o "Entra no bando de quem ergueu" desligado (`false`) ou com as casas por vez (de 0 ao teto do invocado). */
function bandoDoErguido(valor: unknown, onde: string): BandoDoErguido {
  if (valor === false) return false
  const peca = registro(valor, `${onde} (entra no bando de quem ergueu)`)
  soChaves(peca, ['casas'], `${onde} (entra no bando de quem ergueu)`)
  return { casas: inteiro(peca.casas, 0, CASAS_DO_INVOCADO_MAX, `${onde} (casas por vez no bando)`) }
}

/** Fase 6: o reviver pede o alvo caído e o alvo caído pede o reviver; ele não junta com dano, cura ou limpeza (a vida que volta é a dele). */
function conferirReviver(efeitos: readonly Efeito[], alvoLido: AlvoDaMecanica, temDano: boolean): void {
  const revive = efeitos.filter((item) => item.tipo === 'reviver').length
  if (revive > 1) torta('mais de um efeito "reviver"')
  if (revive === 1 && alvoLido.estado !== 'caido') torta('reviver só vale no alvo caído')
  if (revive === 0 && alvoLido.estado === 'caido') torta('o alvo caído só serve para reviver')
  if (revive === 1 && (temDano || efeitos.some((item) => item.tipo === 'cura' || item.tipo === 'tirarSelos' || item.tipo === 'dreno'))) torta('reviver não junta com dano, cura nem tirar condições')
}

/** Um de cada: selo, cura e tirar selos (a fatia C5 abre mais de um selo). */
function conferirEfeitos(efeitos: readonly Efeito[], quem: QuemOAlvoPega, temDano: boolean): void {
  for (const tipo of ['tirarSelos', 'dreno', 'foraDaVez', 'sobeDeParte'] as const) {
    if (efeitos.filter((item) => item.tipo === tipo).length > 1) torta(`mais de um efeito "${tipo}"`)
  }
  // P4 (migração das habilidades): subir a Parte é o Ativar da Parte seguinte, no lugar do golpe: o dano e os outros efeitos não rodariam.
  if (efeitos.some((item) => item.tipo === 'sobeDeParte') && (temDano || efeitos.length > 1)) torta('"sobe a Parte da forma" liga a Parte seguinte no lugar do golpe: não junta com dano nem com outro efeito')
  // Fase 5: vários selos no mesmo golpe (até 3, decisão C4); em quem usa, um só.
  const selos = efeitos.filter((item) => item.tipo === 'selo')
  if (selos.length > SELOS_NO_GOLPE_MAX) torta(`mais de ${SELOS_NO_GOLPE_MAX} selos no mesmo golpe`)
  if (selos.filter((item) => item.em === 'quemUsa').length > 1) torta('mais de um selo em quem usa')
  // P9 (migração das habilidades): o motor drena por selo que a técnica pôs em quem sai da vez; com outro selo, drenaria de novo.
  if (selos.some((item) => item.drenoNoFimDaVez !== undefined) && selos.length > 1) torta('o dreno no fim da vez vale na técnica de um selo só')
  // Fase 5: uma cura no alvo e uma em quem usa (o golpe que cura quem bate). Fase 7: no alvo, HP e SP juntos (o Elixir), cada recurso uma vez.
  const curas = efeitos.filter((item) => item.tipo === 'cura')
  const noAlvo = curas.filter((item) => item.em === undefined)
  if (noAlvo.length > CURAS_NO_ALVO_MAX || new Set(noAlvo.map((item) => item.recurso)).size !== noAlvo.length || curas.filter((item) => item.em === 'quemUsa').length > 1) torta('mais de um efeito "cura"')
  // L4 (EMQ): a cura e o tirar condições valem também no inimigo (dissipar, apagar o Queimando); na técnica de ajuda (aliado
  // ou em si) seguem como sempre. Antes daqui, só em quem usa ou num aliado.
  // O roubo de vida sai do dano que o golpe causou.
  if (efeitos.some((item) => item.tipo === 'dreno') && !temDano) torta('roubo de vida precisa de dano')
  // L3 (FORA): "do alvo" é o aliado ou a criatura que a técnica pega (o inimigo reage e não ganha ação).
  if (efeitos.some((item) => item.tipo === 'foraDaVez' && item.de === 'alvo') && quem !== 'aliados') torta('"age fora da vez" do alvo só num aliado (o alvo da técnica)')
}

/** Fase 5: o item da mochila que cada uso gasta (pelo nome; o `itemId` do Acervo conta junto). */
function custoEmItemDaPeca(valor: unknown): CustoEmItem {
  const peca = registro(valor, 'custo em item')
  soChaves(peca, ['nome', 'itemId', 'quantos'], 'custo em item')
  const lido: CustoEmItem = { nome: texto(peca.nome, NOME_DO_SELO_MAX, 'o item que gasta'), quantos: inteiro(peca.quantos ?? 1, 1, ITENS_POR_USO_MAX, 'quantos itens por uso') }
  if (peca.itemId !== undefined) lido.itemId = texto(peca.itemId, NOME_DO_SELO_MAX * 2, 'o id do item')
  return lido
}

/** Teto de atributos da reação que rola (o maior modificador entre eles). */
export const ATRIBUTOS_DA_REACAO_MAX = 4
/** Teto do "devolve dividido por" (2 = metade). */
export const DEVOLVE_DIVIDIDO_MAX = 3

function defesaDaReacao(valor: unknown): ReacaoDaMecanica['defesa'] {
  const onde = 'defesa da reação'
  const peca = registro(valor, onde)
  const tipo = umDe(peca.tipo, ['anula', 'fica', 'rola', 'nenhuma'] as const, onde)
  switch (tipo) {
    case 'anula':
    case 'nenhuma':
      soChaves(peca, ['tipo'], onde)
      return { tipo }
    case 'fica':
      soChaves(peca, ['tipo', 'porcento'], onde)
      return { tipo, porcento: inteiro(peca.porcento, 1, 99, 'a parte do dano que fica (%)') }
    case 'rola': {
      soChaves(peca, ['tipo', 'atributos', 'anulaCom'], onde)
      const atributos = lista(peca.atributos, ATRIBUTOS_DA_REACAO_MAX, 'atributos da reação').map((atributo, indice) => texto(atributo, ATRIBUTO_MAX, `atributo ${indice + 1} da reação`))
      if (atributos.length === 0) torta('a reação que rola o dado precisa de um atributo')
      return { tipo, atributos, anulaCom: inteiro(peca.anulaCom, 1, CD_MAX, 'o total que anula') }
    }
  }
}

/** Fase 4: a técnica no lugar da reação. Devolver por fórmula fica para depois (o motor só divide o que ficou). */
function reacaoDaPeca(valor: unknown): ReacaoDaMecanica {
  const peca = registro(valor, 'reação')
  soChaves(peca, ['defesa', 'devolve', 'curaDoQueChegava', 'valeContra', 'soOMestre'], 'reação')
  const lida: ReacaoDaMecanica = { defesa: defesaDaReacao(peca.defesa) }
  if (peca.devolve !== undefined) {
    const devolve = registro(peca.devolve, 'devolve')
    if ('formula' in devolve) aindaNaoRoda('devolver dano por fórmula')
    soChaves(devolve, ['divididoPor'], 'devolve')
    lida.devolve = { divididoPor: inteiro(devolve.divididoPor, 1, DEVOLVE_DIVIDIDO_MAX, 'devolve dividido por') }
  }
  if (peca.curaDoQueChegava !== undefined) lida.curaDoQueChegava = inteiro(peca.curaDoQueChegava, 1, 100, 'a cura do dano que chegava (%)')
  if (peca.valeContra !== undefined) {
    const contra = lista(peca.valeContra, 2, 'vale contra').map((item) => umDe(item, ['overload', 'surpresa'] as const, 'vale contra'))
    if (new Set(contra).size !== contra.length) torta('vale contra repetido')
    lida.valeContra = contra
  }
  if (peca.soOMestre !== undefined) {
    if (peca.soOMestre !== true) torta('só o mestre só aceita "sim"')
    lida.soOMestre = true
  }
  // A reação que rola resolve pelo dado (anula ou toma inteiro): o motor ainda não devolve nem cura nela.
  if (lida.defesa.tipo === 'rola' && (lida.devolve !== undefined || lida.curaDoQueChegava !== undefined)) aindaNaoRoda('devolver ou curar na reação que rola o dado')
  return lida
}

/** As regras da reação com o resto (seção 2 do SISTEMA): uma pede a outra; o selo em quem atacou só existe nela. */
function conferirReacao(mecanica: Pick<MecanicaV2, 'uso' | 'reacao' | 'efeitos' | 'pecas'>): void {
  const deReacao = mecanica.uso === 'reacao' || mecanica.uso === 'ativaOuReacao'
  if (mecanica.reacao !== undefined && !deReacao) torta('a reação montada precisa de "Quando usa": no lugar da reação')
  // P10 (migração das habilidades): o rebate já diz o que a técnica faz com o golpe (quem reage não o toma, e ele volta).
  const rebate = (mecanica.pecas ?? []).some((peca) => peca.tipo === 'devolve' && peca.doQueChega !== undefined)
  // M3 (rodada 2): o Reage como sempre também diz: as saídas de partida de toda técnica de reação (uma coisa, um lugar: sem a defesa montada).
  const comoSempre = (mecanica.pecas ?? []).some((peca) => peca.tipo === 'reageComoSempre')
  if (comoSempre && mecanica.reacao !== undefined) torta('o Reage como sempre não junta com a defesa montada (cada um diz o que a técnica faz com o golpe)')
  if (deReacao && mecanica.reacao === undefined && !rebate && !comoSempre) torta('"no lugar da reação" precisa dizer o que a técnica faz com o golpe')
  if (!deReacao && mecanica.efeitos.some((efeito) => efeito.tipo === 'selo' && efeito.em === 'atacante')) torta('selo em quem atacou só vale na técnica de reação')
  // Só no lugar da reação, a técnica nunca roda na vez: efeito da vez nela não faria nada (só o selo em quem atacou e o lembrete à mão).
  if (mecanica.uso === 'reacao' && mecanica.efeitos.some((efeito) => !(efeito.tipo === 'aMao' || (efeito.tipo === 'selo' && efeito.em === 'atacante')))) aindaNaoRoda('efeito da vez numa técnica só de reação')
}

// ─── Leitura da versão 4: o tipo do golpe ───────────────────────────────────

/** O teste do "com teste": o atributo e a CD, como no teste da técnica. */
function testeDoTipo(valor: unknown, onde: string): TesteDoTipo {
  const ondeDoTeste = `${onde} (teste)`
  const peca = registro(valor, ondeDoTeste)
  soChaves(peca, ['atributo', 'cd', 'contra'], ondeDoTeste)
  return { atributo: texto(peca.atributo, ATRIBUTO_MAX, `${ondeDoTeste} (atributo)`), cd: cd(peca.cd), ...categoriaDoTeste(peca.contra, ondeDoTeste) }
}

/** Quando pega e por quantas vezes; o que faltar vem da regra de partida do tipo. O teste só existe no "com teste". */
function regraQuePoeCondicao(peca: Record<string, unknown>, partida: RegraQuePoeCondicao, onde: string): RegraQuePoeCondicao {
  const quando = umDe(peca.quando ?? partida.quando, ['sempre', 'teste', 'soTipo'] as const, `${onde} (quando pega)`)
  const lida: RegraQuePoeCondicao = { quando, vezes: inteiro(peca.vezes ?? partida.vezes, 1, TURNOS_DO_SELO_MAX, `${onde} (vezes)`) }
  if (quando === 'teste') lida.teste = testeDoTipo(peca.teste ?? partida.teste ?? TESTE_DO_TIPO_DE_PARTIDA, onde)
  else if (peca.teste !== undefined) torta(`${onde}: o teste só vale no "com teste"`)
  // Versão 7 (§1 linha 8): "Só o que o tipo diz"; o "só dá o nome" não põe condição, então não tem o que cortar.
  if (peca.soOQueOTipoDiz !== undefined) {
    if (peca.soOQueOTipoDiz !== true) torta(`${onde} (só o que o tipo diz): só "sim"`)
    if (quando === 'soTipo') torta(`${onde}: o "só o que o tipo diz" não vale no "só dá o nome", que não põe condição`)
    lida.soOQueOTipoDiz = true
  }
  return lida
}

/** As chaves da regra de todo tipo que põe condição (`RegraQuePoeCondicao`), para o `soChaves` de cada tipo. */
const CHAVES_DA_REGRA_QUE_POE: readonly string[] = ['quando', 'teste', 'vezes', 'soOQueOTipoDiz']

/** O HP ou o SP por vez. Sangrando e Queimando tiram pelo nome se a peça não disser, então neles e no Choque o mínimo é 1. */
function porVezDoTipo(peca: Record<string, unknown>, partida: number, minimo: 0 | 1, onde: string): number {
  return inteiro(peca.porVez ?? partida, minimo, DANO_MAX, `${onde} (por vez)`)
}

/** A peça de um tipo: `tipo` e `regra` (sem `regra` = a de partida). */
function pecaDoTipo(valor: unknown, onde: string): { peca: Record<string, unknown>; regra: Record<string, unknown> } {
  const peca = registro(valor, onde)
  soChaves(peca, ['tipo', 'regra'], onde)
  return { peca, regra: registro(peca.regra ?? {}, `${onde} (regra)`) }
}

/** Como o golpe bate: Impacto, Cortante ou Perfurante. */
function tipoQueBate(valor: unknown): TipoComRegra<TipoQueBate> {
  const { peca, regra } = pecaDoTipo(valor, 'como o golpe bate')
  const tipo = umDe(peca.tipo, TIPOS_QUE_BATEM, 'como o golpe bate')
  const onde = `o golpe ${tipo}`
  switch (tipo) {
    case 'impacto': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'casas'], onde)
      const partida = REGRA_DE_PARTIDA.impacto
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), casas: inteiro(regra.casas ?? partida.casas, 0, CASAS_MAX, `${onde} (casas que empurra)`) } }
    }
    case 'cortante': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'porVez'], onde)
      const partida = REGRA_DE_PARTIDA.cortante
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), porVez: porVezDoTipo(regra, partida.porVez, 1, onde) } }
    }
    case 'perfurante':
      soChaves(regra, ['porcento'], onde)
      return { tipo, regra: { porcento: inteiro(regra.porcento ?? REGRA_DE_PARTIDA.perfurante.porcento, 1, 100, `${onde} (% que passa o Escudo)`) } }
  }
}

/** O que o golpe causa: uma condição por tipo (o Outro com o nome do mestre). */
function tipoQueCausa(valor: unknown, indice: number): TipoComRegra<TipoQueCausa> {
  const { peca, regra } = pecaDoTipo(valor, `o que o golpe causa ${indice + 1}`)
  const tipo = umDe(peca.tipo, TIPOS_QUE_CAUSAM, `o que o golpe causa ${indice + 1}`)
  const onde = `o golpe de ${tipo}`
  switch (tipo) {
    case 'queimadura':
    case 'choque': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'porVez'], onde)
      const partida = REGRA_DE_PARTIDA[tipo]
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), porVez: porVezDoTipo(regra, partida.porVez, 1, onde) } }
    }
    case 'veneno': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'porVez'], onde)
      const partida = REGRA_DE_PARTIDA.veneno
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), porVez: porVezDoTipo(regra, partida.porVez, 0, onde) } }
    }
    case 'congelamento': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'casas'], onde)
      const partida = REGRA_DE_PARTIDA.congelamento
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), casas: inteiro(regra.casas ?? partida.casas, 1, CASAS_MAX, `${onde} (casas a menos no alcance)`) } }
    }
    case 'cegueira':
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE], onde)
      return { tipo, regra: regraQuePoeCondicao(regra, REGRA_DE_PARTIDA.cegueira, onde) }
    case 'enfraquecer': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'forca', 'dano'], onde)
      const partida = REGRA_DE_PARTIDA.enfraquecer
      const forca = inteiro(regra.forca ?? partida.forca, 0, DANO_MAX, `${onde} (Força a menos)`)
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), forca, dano: inteiro(regra.dano ?? partida.dano, 0, DANO_MAX, `${onde} (Dano a menos)`) } }
    }
    case 'outro': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'nome', 'porVez'], onde)
      const partida = REGRA_DE_PARTIDA.outro
      const nome = texto(regra.nome ?? partida.nome, NOME_DO_SELO_MAX, `${onde} (nome da condição)`)
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), nome, porVez: porVezDoTipo(regra, partida.porVez, 0, onde) } }
    }
  }
}

/**
 * Versão 4: o tipo do golpe, lido como escolha. Vale só no golpe da vez em quem não é aliado (a ajuda
 * não tem tipo); o Perfurante precisa de dano e fica só aqui (não também no dano). Sem tipo nenhum =
 * `undefined`. O teto de 3 condições no mesmo golpe (tipo e Efeitos somados, sem repetir o nome) é
 * conferido quando o motor monta as peças (`pecasParaOMotor`), pela mesma leitura das peças.
 */
function golpeDaPeca(valor: unknown, mecanica: Pick<MecanicaV2, 'alvo' | 'uso' | 'dano'>): GolpeDaMecanica | undefined {
  const peca = registro(valor, 'tipo do golpe')
  soChaves(peca, ['bate', 'causa'], 'tipo do golpe')
  const lido: GolpeDaMecanica = {}
  if (peca.bate !== undefined) lido.bate = tipoQueBate(peca.bate)
  if (peca.causa !== undefined) {
    const causa = lista(peca.causa, TIPOS_QUE_CAUSAM.length, 'o que o golpe causa').map(tipoQueCausa)
    if (new Set(causa.map((item) => item.tipo)).size !== causa.length) torta('o mesmo tipo duas vezes no que o golpe causa')
    lido.causa = causa
  }
  const golpe = golpeQueVale(lido)
  if (golpe === undefined) return undefined
  if (mecanica.alvo.quem === 'aliados' || mecanica.alvo.quem === 'si') torta('o tipo do golpe não vale em aliado nem em quem usa')
  if (mecanica.uso === 'reacao') torta('o tipo do golpe não vale na técnica só de reação')
  if (golpe.bate?.tipo === 'perfurante') {
    if (mecanica.dano === undefined) torta('o golpe perfurante precisa de dano')
    if (mecanica.dano.perfurante === true || mecanica.dano.perfuracao !== undefined) torta('o perfurante fica só no tipo do golpe, não também no dano')
  }
  return golpe
}

/** P12 (migração das habilidades): a passiva pedida para evoluir (o id dela) e o "volta depois do Overload"; vazio = torto. */
function evolucaoLida(valor: unknown): EvolucaoDaMecanica {
  const peca = registro(valor, 'evolução')
  soChaves(peca, ['pedeOSeloDe', 'voltaDepoisDoOverload'], 'evolução')
  const lida: EvolucaoDaMecanica = {}
  if (peca.pedeOSeloDe !== undefined) lida.pedeOSeloDe = texto(peca.pedeOSeloDe, ID_DA_PASSIVA_MAX, 'a passiva que a evolução pede').trim()
  if (peca.voltaDepoisDoOverload !== undefined) {
    if (peca.voltaDepoisDoOverload !== true) torta('o "volta depois do Overload" da evolução é sim ou ausente')
    lida.voltaDepoisDoOverload = true
  }
  if (lida.pedeOSeloDe === undefined && lida.voltaDepoisDoOverload === undefined) torta('a evolução da mecânica precisa pedir a passiva ou voltar depois do Overload')
  return lida
}

function mecanicaLida(peca: Record<string, unknown>, versao: VersaoDaMecanica): MecanicaV2 {
  soChaves(peca, ['versao', 'acao', 'custos', 'limite', 'alvo', 'teste', 'dano', 'efeitos', 'uso', 'reacao', 'custoEmItem', 'golpe', 'pecas', 'evolucao'], 'mecânica', 'mecânica')
  // Fase ED1: o tipo do golpe só existe na 4 (o app de antes lê a 4 como "atualize o app"; quem grava usa a 4 só com `precisaDaVersao4`).
  if (versao < 4 && peca.golpe !== undefined) torta(`o tipo do golpe só existe na versão 4 da mecânica, e esta é a ${versao}`)
  const custos = lista(peca.custos ?? [], CUSTOS_MAX, 'custos').map(custo)
  for (const quando of ['aoUsar', 'porTurno', 'depois'] as const) {
    if (custos.filter((item) => item.quando === quando).length > 1) torta('dois custos no mesmo momento')
  }
  const lidoAlvo = alvo(peca.alvo)
  const efeitos = lista(peca.efeitos ?? [], EFEITOS_MAX, 'efeitos').map(efeito)
  conferirEfeitos(efeitos, lidoAlvo.quem, peca.dano !== undefined)
  conferirReviver(efeitos, lidoAlvo, peca.dano !== undefined)
  conferirZona(efeitos, lidoAlvo)
  conferirMover(efeitos, lidoAlvo)
  const mecanica: MecanicaV2 = {
    versao,
    acao: umDe(peca.acao, ['simples', 'bonus', 'completa', 'livre', 'perguntar', 'movimento'] as const, 'ação'),
    custos,
    limite: limite(peca.limite),
    alvo: lidoAlvo,
    teste: teste(peca.teste),
    efeitos,
  }
  if (peca.dano !== undefined) mecanica.dano = dano(peca.dano)
  // A versão 1 é o que o app de antes lê: peça que só a 2 diz, nela, é arquivo torto (quem grava usa a 2, `precisaDaVersao2`).
  if (versao === 1 && (peca.uso !== undefined || peca.reacao !== undefined)) torta('"Quando usa" e a reação só existem na versão 2 da mecânica')
  if (peca.uso !== undefined) mecanica.uso = umDe(peca.uso, ['ativa', 'reacao', 'ativaOuReacao', 'passiva', 'manter'] as const, 'quando usa')
  // Versão 5 (PLANO.md D1): as peças novas, tudo ou nada (família ou chave desconhecida = mecânica inválida).
  if (peca.pecas !== undefined) {
    const lidas = lerPecas(peca.pecas)
    if (!lidas.ok) torta(lidas.motivo)
    if (lidas.pecas.length > 0) mecanica.pecas = lidas.pecas
  }
  if (peca.reacao !== undefined) mecanica.reacao = reacaoDaPeca(peca.reacao)
  if (peca.custoEmItem !== undefined) mecanica.custoEmItem = custoEmItemDaPeca(peca.custoEmItem)
  if (peca.evolucao !== undefined) mecanica.evolucao = evolucaoLida(peca.evolucao)
  if (peca.golpe !== undefined) {
    const golpe = golpeDaPeca(peca.golpe, mecanica)
    if (golpe !== undefined) mecanica.golpe = golpe
  }
  conferirTeste(mecanica)
  conferirReacao(mecanica)
  // Fase 5: a versão 1 é o que o app de antes lê; peça só da 2 nela é arquivo torto (quem grava usa a 2, `precisaDaVersao2`).
  if (versao === 1 && precisaDaVersao2(mecanica)) torta('peça da versão 2 numa mecânica da versão 1')
  // Fase B do alcance: o mesmo para a 3 (o app de antes lê a 3 como "atualize o app"; quem grava usa a 3 só com `precisaDaVersao3`).
  if (versao < 3 && precisaDaVersao3(mecanica)) torta(`peça da versão 3 numa mecânica da versão ${versao}`)
  // Fase ED4: o teste do selo e o "reage com desvantagem" só existem na 4 (o app de antes lê a 4 como "atualize o app").
  if (versao < 4 && efeitos.some(seloDaVersao4)) torta(`o teste da condição e o "reage com desvantagem" só existem na versão 4 da mecânica, e esta é a ${versao}`)
  // Versão 5: as peças novas e os usos "passiva" e "manter" só existem na 5 (o app de antes lê a 5 como "atualize o app").
  if (versao < 5 && precisaDaVersao5(mecanica)) torta(`as peças novas, a passiva e o "Ligar e manter" só existem na versão 5 da mecânica, e esta é a ${versao}`)
  // Versão 6 (kit magnético): o mesmo para a Ação de Movimento, o corpo a corpo, a etiqueta, os valores da ficha e as peças da 6.
  if (versao < 6 && precisaDaVersao6(mecanica)) torta(`a Ação de Movimento, o corpo a corpo, a etiqueta exigida, os valores da ficha, o Mover, o teste com categoria e o Resiste só existem na versão 6 da mecânica, e esta é a ${versao}`)
  // Versão 7 (condições personalizáveis): o mesmo para a condição escolhida, as pilhas, a força, o "só o nome", o "desvia" e o x1 sozinho da Marca, a marca e o fim da forma e o "Só o que o tipo diz".
  if (versao < 7 && precisaDaVersao7(mecanica)) torta(`a condição ajustada ou criada na técnica, as pilhas, a força, o "só o nome", o "desvia com desvantagem" e o x1 sozinho da Marca, o jeito da marca e a condição do fim da forma e o "Só o que o tipo diz" só existem na versão 7 da mecânica, e esta é a ${versao}`)
  // Versão 8 (laboratório, L2): o mesmo para a Invocação completa.
  if (versao < 8 && precisaDaVersao8(mecanica)) torta(`a imagem, o tamanho, quantas por uso, o desvio, as condições ao nascer, a fórmula, o "anda N casas" fora de 1 a 4 e a força do Ultra da Invocação só existem na versão 8 da mecânica, e esta é a ${versao}`)
  // Versão 9 (LC-2): o mesmo para o símbolo digitado da condição criada na técnica.
  // Versão 10 (laboratório, L3): o mesmo para o Devolve o golpe combinável.
  if (versao < 10 && precisaDaVersao10(mecanica)) torta(`quanto volta em %, de onde, quando e o revide do Devolve o golpe, o "age fora da vez", o "para quando a condição sair do alvo" e o "só se" e o "soma" do multiplicador só existem na versão 10 da mecânica, e esta é a ${versao}`)
  // Versão 11 (laboratório, L5 GAT): o mesmo para os gatilhos novos.
  if (versao < 12 && precisaDaVersao12(mecanica)) torta(`o alvo caído fora dos aliados (o Erguer) só existe na versão 12 da mecânica, e esta é a ${versao}`)
  // Versão 13 (laboratório, L7 MOV): o mesmo para os rumos novos do Mover.
  if (versao < 13 && precisaDaVersao13(mecanica)) torta(`a troca de lugar, a casa escolhida, o "a partir do centro da área" e o "quem usa recua" do Mover, a Muralha e a armadilha da zona, o "com a reação de quem atacou" do Devolve o golpe, o 2º golpe que salta, e o preço da resposta só existem na versão 13 da mecânica, e esta é a ${versao}`)
  // L10d: a 14 com o que entrou depois da 0.6.22; a 13 gravada com elas por uma versão de teste continua lida.
  if (versao < 13 && precisaDaVersao14(mecanica)) torta(`o "Entra no bando" do Reviver, o "ao ligar", o Escudo, o "acaba quando" e o "ao acabar" da Transformação e o "há metal ali?" do Mover só existem na versão 14 da mecânica, e esta é a ${versao}`)
  // T-M1: a 15 com as partes novas da Transformação (a 0.6.25 lê a 14).
  if (versao < 16 && precisaDaVersao16(mecanica)) torta(`o "até tirarem" da condição que o gatilho põe só existe na versão 16 da mecânica, e esta é a ${versao}`)
  if (versao < 15 && precisaDaVersao15(mecanica)) torta(`a Fadiga que tira uma parte de todos os atributos, o "multiplica" do atributo, o "não deixa desligar", o "sem recurso, desce e cobra", a aura e o "quem controla" da Transformação e o dano do 1º golpe do invocado só existem na versão 15 da mecânica, e esta é a ${versao}`)
  if (versao < 11 && precisaDaVersao11(mecanica)) torta(`o "ao derrubar", o "ao esquivar", o "de quem" e o "age fora da vez" do gatilho só existem na versão 11 da mecânica, e esta é a ${versao}`)
  // L3 (FORA): só na vez. No lugar da reação, a ação fora da vez é o "revida com um golpe" da peça Devolve (uma coisa, um lugar).
  if (mecanica.uso === 'reacao' && mecanica.efeitos.some((item) => item.tipo === 'foraDaVez')) torta('"age fora da vez" só na vez; no lugar da reação, use o "revida com um golpe" do Devolve o golpe')
  // P4: a subida é o pedido da técnica na vez (`subidaDoPedido`); a passiva e a reação não pedem.
  if ((mecanica.uso === 'passiva' || mecanica.uso === 'reacao') && mecanica.efeitos.some((item) => item.tipo === 'sobeDeParte')) torta('"sobe a Parte da forma" só na técnica usada na vez, não na passiva nem na reação')
  if (versao < 9 && precisaDaVersao9(mecanica)) torta(`o símbolo digitado da condição criada na técnica só existe na versão 9 da mecânica, e esta é a ${versao}`)
  if (mecanica.pecas !== undefined) {
    const motivo = motivoDasPecasComOUso(mecanica.pecas, { ...(mecanica.uso === undefined ? {} : { uso: mecanica.uso }), overload: mecanica.limite.overload === true })
    if (motivo !== null) torta(motivo)
    // Uma coisa, um lugar: o que a reação devolve mora na peça Devolve OU no "devolve" da reação, nunca nos dois.
    if (mecanica.reacao?.devolve !== undefined && mecanica.pecas.some((item) => item.tipo === 'devolve')) torta('o Devolve o golpe e o "devolve" da reação dizem a mesma coisa: fica só a peça')
    // P5 (migração das habilidades): o selo das respostas é o selo do golpe; o fixo dos Efeitos venceria (`seloDaMecanica`) e ele sumiria.
    if (mecanica.pecas.some((item) => item.tipo === 'seloPelasRespostas') && mecanica.efeitos.some((item) => item.tipo === 'selo' && item.em === undefined)) torta('o Selo pelas respostas já é o selo do golpe: tire a condição no alvo dos Efeitos')
    // P10: o rebate tira o golpe inteiro de quem reage (a saída Contra); a defesa da Reação trocaria as saídas e ele nunca viria.
    if (mecanica.reacao !== undefined && mecanica.pecas.some((item) => item.tipo === 'devolve' && item.doQueChega !== undefined)) torta('o rebate do Devolve o golpe não usa a defesa da Reação: tire a defesa (quem reage não toma o golpe)')
  }
  // P11: o selo que reforça o dono é o da passiva (a linha `contraOSeloDaPassiva` é da passiva que o dono liga).
  if (mecanica.uso !== 'passiva' && mecanica.efeitos.some((item) => item.tipo === 'selo' && item.danoDoDonoContra !== undefined)) torta('o dano a mais do dono contra o selo só vale no selo da passiva')
  return mecanica
}

/**
 * Lê o campo `mecanica` do cartão. Nunca lança. Ausente = `nenhuma` (segue o
 * texto); versão maior que `VERSAO_DA_MECANICA` = `futura`; qualquer peça
 * torta, chave desconhecida ou teto passado = `invalida` com o motivo.
 */
export function lerMecanica(valor: unknown): MecanicaLida {
  if (valor === undefined) return { tipo: 'nenhuma' }
  try {
    const peca = registro(valor, 'mecânica')
    const versao = inteiro(peca.versao, 1, Number.MAX_SAFE_INTEGER, 'versão')
    if (versao > VERSAO_DA_MECANICA) return { tipo: 'futura', versao }
    // A 1, a 2, a 3 e a 4 pelo mesmo leitor (cada uma é superconjunto da anterior); a peça guarda a versão com que veio.
    return { tipo: 'pecas', mecanica: mecanicaLida(peca, versao === 1 ? 1 : versao === 2 ? 2 : versao === 3 ? 3 : versao === 4 ? 4 : versao === 5 ? 5 : versao === 6 ? 6 : versao === 7 ? 7 : versao === 8 ? 8 : versao === 9 ? 9 : versao === 10 ? 10 : versao === 11 ? 11 : versao === 12 ? 12 : versao === 13 ? 13 : versao === 14 ? 14 : versao === 15 ? 15 : 16) }
  } catch (erro) {
    if (erro instanceof PecaTorta) return { tipo: 'invalida', motivo: erro.message }
    throw erro
  }
}

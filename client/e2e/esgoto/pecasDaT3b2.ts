/**
 * AS PEÇAS DA T3b, RODADA 2 (plano `docs/design/esgoto-grande/10-plano-do-abandonado.md`, seção 3 e seção 6, linha
 * T3b, item 2): as cadeias novas do NORTE e do OESTE. Aqui moram só os nomes e as tabelas que o montador (`t3b2.ts`), o
 * aceite (`provasDaT3b2.ts`), a busca (`busca.ts`) e o piso (`piso-de-tempo.ts`) leem. Sem texto de história: as frases
 * ao jogador são leituras de ponteiro.
 *
 * As cadeias do plano que dependem do norte e do oeste (seção 3):
 * - a Linha Norte, de 3 para 5 elos (o poço fundo e o nicho da linha, a leste do tanque baixo);
 * - a Linha Oeste, de 3 para 5 elos, com a VENTILAÇÃO (a tiragem da fornalha desliga o gás das 3 câmaras de ar);
 * - a cadeia da represa (Mercado e Montante): a descarga de emergência seca o anel e enche a galeria da Montante; o ralo
 *   da galeria a seca de novo.
 * A cadeia da eclusa-mestra (Eclusas e Fornalha) nasce nas Eclusas: fica para a rodada 3 (leste), nomeada.
 */
import { PREFIXO_DA_T3D } from './pecasDaT3d'

/** Os estados que os painéis da rodada 2 leem (antes: "não tem estado", `PAINEIS_SEM_LISTA`). */
export const ESTADO_TANQUE_ALTO = 'estado-tanque-alto'
export const ESTADO_TANQUE_BAIXO = 'estado-tanque-baixo'
export const ESTADO_TIRAGEM = 'estado-tiragem'
export const ESTADOS_DA_T3B2 = [
  { id: ESTADO_TANQUE_ALTO, nome: 'Tanque alto', valores: ['Cheio', 'Baixo'], atual: 'Cheio' },
  { id: ESTADO_TANQUE_BAIXO, nome: 'Tanque baixo', valores: ['Cheio', 'Baixo'], atual: 'Cheio' },
  { id: ESTADO_TIRAGEM, nome: 'Tiragem da fornalha', valores: ['Parada', 'Puxando'], atual: 'Parada' },
]

/** Os painéis que passam a ler (o estado de cada um e as 2 frases: valor de partida, valor depois da válvula). */
export const PAINEIS_QUE_LEEM: ReadonlyArray<{ objeto: string; estado: string; frases: Readonly<Record<string, string>> }> = [
  { objeto: 'regua-1', estado: ESTADO_TANQUE_ALTO, frases: { Cheio: 'Régua oeste: tanque alto cheio.', Baixo: 'Régua oeste: tanque alto no fundo.' } },
  { objeto: 'regua-2', estado: ESTADO_TANQUE_BAIXO, frases: { Cheio: 'Régua leste: tanque baixo cheio.', Baixo: 'Régua leste: tanque baixo no fundo.' } },
  { objeto: 'painel-das-bombas', estado: ESTADO_TIRAGEM, frases: { Parada: 'Tiragem: ponteiro no zero.', Puxando: 'Tiragem: ponteiro no verde.' } },
]

/** A Linha Norte, elos 3 e 4 (novos), e as salas a leste do tanque baixo. */
export const REGISTRO_DO_POCO = 'registro-do-poco'
export const ALAVANCA_DA_GRADE_N = 'alavanca-da-grade-n'
export const GRADE_DO_NICHO_N = 'grade-do-nicho-n'
export const CANAL_DO_POCO_FUNDO = 'canal-do-poco-fundo'

/** A Linha Oeste, elos 3 e 4 (novos), a ventilação e as salas ao sul da casa das bombas. */
export const REGISTRO_DA_TIRAGEM = 'registro-da-tiragem'
export const REGISTRO_DA_CALDEIRA = 'registro-da-caldeira'
export const PORTA_DA_TIRAGEM = 'porta-da-tiragem'
export const GRADE_DE_AR = 'grade-de-ar'
export const CANAL_DA_CALDEIRA = 'canal-da-caldeira'
export const GAS_DAS_CAMARAS = 'gas-das-camaras'
/** As 3 câmaras de ar (o gás de cada uma no miolo, sem encostar na vizinha: 3 bolsões) [x1, y1, x2, y2) em casas. */
export const GAS_DE_CADA_CAMARA: ReadonlyArray<readonly [number, number, number, number]> = [
  [6, 48, 10, 51],
  [6, 53, 10, 56],
  [6, 58, 10, 61],
]

/** A cadeia da represa (Mercado e Montante): a água que a descarga de emergência manda à galeria e o ralo dela. */
export const AGUA_DA_GALERIA = 'agua-da-galeria'
export const RALO_DA_GALERIA = 'ralo-da-galeria'
/** A casa do meio da água da galeria (o ponto que a busca mede: passa, não passa, passa de novo). */
export const CASA_DA_AGUA_DA_GALERIA = { x: 64, y: 4.5 } as const
/** Um ponto da ilha do Mercado (o cofre): só se alcança na Parte 2 com o anel baixo. */
export const PONTO_DA_ILHA = 'engrenagem-3'

/** A chave-mestra pela automação: 1 fechadura (pino) do lado que não abre de cada porta de mão única. Opcional (T3d). */
export const PREFIXO_DA_CHAVE_MESTRA = `${PREFIXO_DA_T3D}chave-mestra-`
export const NOME_DA_CHAVE_MESTRA = 'Chave-mestra'

/**
 * As cadeias entre setores da rodada 2, para o piso contar (as linhas entram por `LINHAS_DO_ESGOTO`): os pinos e a
 * mudança da busca de cada elo, na ordem.
 */
export const CADEIAS_ENTRE_SETORES: ReadonlyArray<{ nome: string; elos: ReadonlyArray<readonly [pino: string, mudanca: string]> }> = [
  { nome: 'a cadeia da represa (Mercado e Montante)', elos: [['descarga-de-emergencia', 'emergencia'], [RALO_DA_GALERIA, 'represa']] },
]
/** As cadeias que o plano conta (seção 2): uma linha só vale cadeia com 4 elos ou mais ("4 linhas de 4 a 5 elos"). */
export const ELOS_PARA_SER_CADEIA = 4

/**
 * Os rótulos que se atropelavam nas fotos da rodada 1 (Montante) e a folga mínima entre as caixas deles. A caixa do
 * rótulo é medida na escala da foto (20 px por casa, a medida na foto da rodada 1; o pedido era 22): letra 6 px (lida:
 * 5,0 a 5,2), ícone 14 px, altura 14 px (PALPITE, lido de `t3b-montante-portao-e-tanque-baixo.png`). Pino e desafio: o
 * ícone no ponto e o texto à direita; sala: centrado meia casa abaixo do meio da sala (lido na mesma foto).
 */
export type RefDoRotulo = readonly ['pino' | 'desafio' | 'sala', string]
export const ROTULOS_QUE_ATROPELAVAM: ReadonlyArray<readonly [RefDoRotulo, RefDoRotulo]> = [
  [['pino', 'mecanismo-do-portao'], ['pino', 'pino-portao-castelo']],
  [['pino', 'placa-da-regua-oeste'], ['pino', 'placa-da-regua-leste']],
  [['desafio', 't3c-fusiveis-das-reguas'], ['sala', 'n-portao-castelo']],
  [['desafio', 't3c-fusiveis-das-reguas'], ['sala', 'n-reguas']],
  [['pino', 'valvula-da-linha-norte'], ['sala', 'n-tanque-baixo']],
]
export const FOLGA_MINIMA_ENTRE_ROTULOS = 0.3
export const ESCALA_DA_FOTO = { pxPorCasa: 20, pxPorLetra: 6, iconePx: 14, alturaPx: 14, salaAbaixoDoMeio: 0.5 } as const

/** As caixas dos setores desta rodada (casas), onde nenhum rótulo novo pode atropelar outro. */
export const CAIXA_DO_NORTE = [56, 0, 140, 22] as const
export const CAIXA_DO_OESTE = [0, 22, 36, 70] as const

/** Os ids novos desta rodada (pinos), para o teste dos rótulos e das listas. */
export const PINOS_NOVOS_DA_T3B2 = [REGISTRO_DO_POCO, ALAVANCA_DA_GRADE_N, REGISTRO_DA_TIRAGEM, REGISTRO_DA_CALDEIRA, RALO_DA_GALERIA]

/** O piso da rodada 1 (relatório de 20/12 13:05): a rodada 2 tem de subir os dois sem inflar. */
export const PISO_DA_RODADA_1 = { firmeMin: 61, pisoMin: 326 } as const

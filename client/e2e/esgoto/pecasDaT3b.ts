/**
 * AS PEÇAS DA T3b, RODADA 1 (plano `docs/design/esgoto-grande/10-plano-do-abandonado.md`, seção 6, linha T3b, item 1):
 * religar o que era à mão com a automação dos acionáveis. Aqui moram só os nomes e as tabelas que o montador
 * (`t3b.ts`), o aceite (`provasDaT3b.ts`) e o contador de mãos (`piso-de-tempo.ts`) leem: os 3 estados novos, a tabela
 * do relógio, a grade do bolsão, a válvula vermelha, os manômetros que leem e os acionáveis que ficam de fora (com o
 * porquê). Sem texto de história: as frases ao jogador são leituras de ponteiro.
 */
import type { AcionavelNoMapa } from '../../src/regras/automacao/toque'

/** O cronômetro da aventura (`montar.ts`): 8 minutos, 1 minuto = 1 marca, parado (é um contador). */
export const RELOGIO_DA_CHEIA = 'relogio-da-cheia'
/** Uma marca do relógio em segundos: +1 marca tira 1 minuto do que falta (a cola, "a cada +1 tire 1 minuto"). */
export const SEGUNDOS_POR_MARCA = 60

/** A Grande Comporta: a alavanca com a roda a fecha (decisão 2 do plano, o "sim" recomendado). Trava a comporta-mestra. */
export const ESTADO_GRANDE_COMPORTA = 'estado-grande-comporta'
export const COMPORTA_ABERTA = 'Aberta'
export const COMPORTA_FECHADA = 'Fechada'
/** O coletor B e a cisterna, para o ponteiro dos manômetros da junção ler o que a válvula fez (o retorno). */
export const ESTADO_COLETOR_B = 'estado-coletor-b'
export const ESTADO_CISTERNA = 'estado-cisterna'
export const ESTADOS_DA_T3B = [
  { id: ESTADO_GRANDE_COMPORTA, nome: 'Grande Comporta', valores: [COMPORTA_ABERTA, COMPORTA_FECHADA], atual: COMPORTA_ABERTA },
  { id: ESTADO_COLETOR_B, nome: 'Coletor B', valores: ['Alto', 'Baixo'], atual: 'Alto' },
  { id: ESTADO_CISTERNA, nome: 'Cisterna', valores: ['Cheia', 'Vazia'], atual: 'Cheia' },
]

/**
 * A tabela do relógio da cola (T3), acionável por acionável: marcas que a ida soma (negativo = devolve). Com a Grande
 * Comporta fechada, o relógio congela (cada efeito só roda com ela Aberta). Arrombar fica na mesa (teste).
 */
export const TABELA_DO_RELOGIO: ReadonlyArray<{ acionavel: AcionavelNoMapa; marcas: number; oQue: string }> = [
  { acionavel: { tipo: 'pino', id: 'valvula-da-linha-oeste' }, marcas: 1, oQue: 'a linha Oeste ligada' },
  { acionavel: { tipo: 'pino', id: 'valvula-da-linha-leste' }, marcas: 1, oQue: 'a linha Leste ligada' },
  { acionavel: { tipo: 'pino', id: 'dreno-velho' }, marcas: 1, oQue: 'a linha Sul ligada' },
  { acionavel: { tipo: 'pino', id: 'valvula-da-linha-norte' }, marcas: 1, oQue: 'a linha Norte ligada' },
  { acionavel: { tipo: 'pino', id: 'registro-da-descarga' }, marcas: 1, oQue: 'a onda da descarga' },
  { acionavel: { tipo: 'pino', id: 'descarga-de-emergencia' }, marcas: 2, oQue: 'a descarga de emergência' },
  { acionavel: { tipo: 'pino', id: 'valvula-de-desvio' }, marcas: -2, oQue: 'o desvio (a volta desfaz, então vale uma vez)' },
  { acionavel: { tipo: 'objeto', id: 'bombas-do-mercado' }, marcas: -1, oQue: 'as bombas (a volta desfaz)' },
  { acionavel: { tipo: 'pino', id: 'valvula-vermelha' }, marcas: 1, oQue: 'a válvula vermelha das Eclusas' },
]

/** A onda: a esteira da galeria da descarga anda sozinha (a cola: 3 casas por rodada, 5 rodadas até um nicho). */
export const ONDA = { acionavel: 'registro-da-descarga', sala: 'n-galeria', rodadas: 5, cadaS: 6 } as const

/** A grade entre a Galeria do fundo (B) e o bolsão: só a comporta-mestra a abre (o Tri pede o caminho do plano). */
export const GRADE_DO_BOLSAO = 'grade-do-bolsao'
export const COMPORTA_MESTRA = 'comporta-mestra-alavanca'
export const ALAVANCA_DA_GRANDE_COMPORTA = 'alavanca-da-grande-comporta'
export const AGUA_DO_BOLSAO = 'bolsao'

/** A válvula vermelha da grade das Eclusas (plano 10, linha E): alaga a ponte da câmara 1 e soma 1 marca. */
export const VALVULA_VERMELHA = 'valvula-vermelha'

/** O gás da enfermaria: o kit de remendo fecha o cano (era "gesto seu" na cola). */
export const CANO_DA_ENFERMARIA = 'cano-da-enfermaria'
export const KIT_DE_REMENDO = 'Kit de remendo'

/**
 * Os 3 manômetros da junção (o3, o4 e o5 do jogador-leitor): tocado, cada um diz o ponteiro dele (a leitura segue o
 * estado que a válvula mexe); a lâmpada do B e a da cisterna acendem quando a água delas baixa (o retorno, à vista).
 */
export const MANOMETROS = [
  { objeto: 'manometro-1-3', placa: 'placa-do-manometro-oeste', nome: 'Manômetro A' },
  { objeto: 'manometro-2-4', placa: 'placa-do-manometro-do-meio', nome: 'Manômetro B' },
  { objeto: 'manometro-3-5', placa: 'placa-do-manometro-leste', nome: 'Manômetro da cisterna' },
] as const
export const LUZ_DO_MANOMETRO_B = 'luz-do-manometro-b'
export const LUZ_DO_MANOMETRO_C = 'luz-do-manometro-c'

/**
 * Os objetos do catálogo de acionáveis que NÃO levam lista, com o porquê: o corpo de uma válvula que é pino (o toque
 * vai ao pino, que tem a lista; dois acionáveis na mesma água brigariam pelo `antes`) e o corpo de um puzzle de tela.
 */
export const CORPOS_SEM_LISTA: Readonly<Record<string, string>> = {
  'manivela-b-6': 'corpo da Válvula de B (pino)',
  'manivela-de-desvio': 'corpo da Válvula de desvio (pino)',
  'manivela-mestra-16': 'corpo da Comporta-mestra (pino)',
  'volante-do-tanque': 'corpo do Registro da descarga (pino)',
  'quadro-dos-fusiveis': 'corpo do puzzle dos fusíveis da Fornalha',
}

/**
 * LIMITE CONHECIDO da rodada 1: os painéis que só mostram e não têm estado para ler (a leitura pede o estado de cada
 * linha, que as cadeias das rodadas 2 e 3 trazem). Catraca: só pode diminuir.
 */
export const PAINEIS_SEM_LISTA: Readonly<Record<string, string>> = {
  'painel-da-casa': 'Painel dos canais (casa das máquinas): o desvio não tem estado',
  'painel-do-relogio': 'painel do relógio de pressão: o relógio não é estado',
  'regua-1': 'régua oeste (sala das réguas): o tanque alto não tem estado',
  'regua-2': 'régua leste (sala das réguas): o tanque baixo não tem estado',
  'painel-das-bombas': 'painel das bombas (Fornalha): a linha Oeste não tem estado',
  'painel-do-dreno': 'painel do dreno (Rio de Baixo): o leito não tem estado',
}

/** A meta do plano depois da T3b (aceite i): ligações à mão em blocos, no mapa todo. */
export const META_DE_BLOCOS_A_MAO = 4

/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS (fatia a, 19/12/2026; plano `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md`):
 * a alavanca, a válvula, a roda e o pino Alavanca levam uma lista de efeitos (`Prop.automacao`, `Pin.automacao`, tipos
 * em `types/mapa/automacao.ts`) que roda sozinha quando alguém os aciona.
 *
 * Regra pura, igual para o mestre e o jogador: sem React, Pixi, rede nem store. Esta é a fachada; o código mora em
 * `automacao/`:
 * - `limites.ts`: as faixas (trava 0 a 10 s, atraso 0 a 60 s, até 12 efeitos), os verbos e o acionável novo;
 * - `condicao.ts`: o "só se" e o "emperrada quando";
 * - `plano.ts`: `planoDoToque` (a ida, a volta, a recusa);
 * - `aplicador.ts`: o contrato `AplicadorDeEfeitos` (porta de saída das fatias b e c) e a execução que grava as marcas;
 * - `efeitos/indice.ts` (fatia e): a junção dos 12 aplicadores e o que despacha pelo tipo;
 * - `toque.ts` (fatia e): rodar o toque no `MundoDaAutomacao`, o passo com atraso e a volta do Desfazer.
 * A leitura tolerante do disco é `lib/doMapFile/automacaoDoArquivo.ts`. A lista NUNCA sai no recorte do jogador
 * (`pinForPlayer` e `propForPlayer` são listas do que vai; prova em `lib/fogFilter.automacao.test.ts`).
 */
export {
  ATE_DA_ENCHENTE,
  ATRASO_S,
  CADA_S_DA_ESTEIRA,
  cortarFrase,
  DE_NOVO_DA_LISTA,
  EFEITOS_MAX,
  FRASE_DA_AUTOMACAO_MAX,
  ID_DA_AUTOMACAO_MAX,
  novaAutomacao,
  PARA_QUEM_AVISAR,
  PERIGOS_DA_AUTOMACAO,
  QUEM_ACIONA,
  RODADAS_DA_ESTEIRA,
  SEGUNDOS_DO_RELOGIO,
  TIPOS_DE_EFEITO,
  TRAVA_S,
  VERBOS_DA_COMPORTA,
  VERBOS_DA_ENCHENTE,
  VERBOS_DA_LUZ,
  VERBOS_DA_PORTA,
  VERBOS_DO_GAS,
  VERBOS_DO_NIVEL,
  VERBOS_DO_PERIGO,
  VERBOS_DO_RELOGIO,
  type ValorDoEfeito,
} from './automacao/limites'
export { emperraAgora, estadoVale, temItem, type EstadoAgora } from './automacao/condicao'
export {
  comoVolta,
  passosDaIda,
  passosDaVolta,
  planoDoToque,
  type ComoVolta,
  type PassoDoPlano,
  type PlanoDoToque,
  type RecusaDoToque,
  type ToqueNoAcionavel,
} from './automacao/plano'
export { comecarPlano, rodarPasso, rodarPassos, type AplicadorDeEfeitos, type DepoisDoPasso } from './automacao/aplicador'
export { comEvento, comMapa, novoMundo, type EventoDaSessao, type MundoDaAutomacao } from './automacao/mundo'
export { APLICADORES_DA_AUTOMACAO, aplicadorDaAutomacao } from './automacao/efeitos/indice'
export {
  automacaoNoMapa,
  comAutomacaoNoMapa,
  planoDoDesfazer,
  rodarPassoAtrasado,
  rodarToque,
  type AcionavelNoMapa,
  type ToqueRodado,
} from './automacao/toque'

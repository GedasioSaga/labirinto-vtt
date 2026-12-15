/**
 * FACHADA DO CRONÔMETRO PARA A TELA DO MESTRE (plano das mecânicas novas,
 * seção 5): a única porta de `components/painelDaSala/Cronometro.tsx`: a store
 * da sessão e a regra pura, juntas aqui para a tela ter uma entrada só. Os tipos
 * (`Cronometro`, `AcaoAoZerar`) a tela lê de `regras/cronometro.ts`, que não é rede.
 */

export { useCronometroStore } from '../stores/cronometroStore'
export {
  AJUSTE_DO_CRONOMETRO_MS,
  CRONOMETROS_MAX,
  estaRodando,
  formatarTempo,
  FRASE_DO_CRONOMETRO_MAX,
  lerTempoDigitado,
  restanteEm,
  ROTULO_DO_CRONOMETRO_MAX,
} from '../regras/cronometro'

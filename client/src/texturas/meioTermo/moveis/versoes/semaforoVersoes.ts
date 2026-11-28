/**
 * As versões do SEMÁFORO (L11 do plano de arte por tema, 28/11/2026). A 1ª, o VERDE, é o desenho do próprio tipo
 * (`montarSemaforo`); aqui ficam o AMARELO, o VERMELHO e o CICLO, desenhados no mesmo arquivo do tipo para o poste, a
 * cabeça e os focos serem os mesmos. O CICLO daqui é a imagem inteira (a de "menos movimento", no vermelho); a parte
 * parada (`montarSemaforoCicloParado`), a peça que mexe (`montarSemaforoQueMexe`) e o `ANIMACAO_DO_SEMAFORO` ficam no
 * arquivo do tipo, para o integrador ligar ao animador `piscar`.
 */
import type { VersoesDesenhadas } from '.'
import { montarSemaforoAmarelo, montarSemaforoCiclo, montarSemaforoVermelho } from '../semaforo'

export const versoesDoSemaforo: VersoesDesenhadas = {
  amarelo: montarSemaforoAmarelo,
  vermelho: montarSemaforoVermelho,
  ciclo: montarSemaforoCiclo,
}

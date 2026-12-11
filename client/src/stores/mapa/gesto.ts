/** O GESTO EM CURSO: o sinal que o canvas liga durante o arrasto e a barreira que segura as ações da store enquanto ele dura. */
import { useToastStore } from '../toastStore'

/**
 * SINAL DE GESTO EM CURSO (análise de 18/11/2026). O canvas diz se há um
 * arrasto com o botão apertado (`ligarSinalDeGesto`, em `pixi/PixiCanvas.tsx`);
 * com ele ligado, a store barra o que mexeria no mapa por baixo do arrasto:
 * Ctrl+Z, Ctrl+Y, Delete, Ctrl+D, Ctrl+X, Ctrl+V, Ctrl+G e as setas. O
 * desfazer no meio do arrasto tirava a ação ANTERIOR e, ao soltar, o arrasto
 * empilhava o mapa de antes e zerava o refazer. Mora aqui, e não em quem
 * chama: o atalho, o botão e o menu passam todos pelas mesmas ações.
 *
 * Um conjunto, e não um sinal só: com dois canvas montados, o segundo não
 * apaga o sinal do primeiro, e qualquer um com o botão apertado barra.
 */
export const sinaisDeGesto = new Set<() => boolean>()

export function gestoEmCurso(): boolean {
  for (const sinal of sinaisDeGesto) if (sinal()) return true
  return false
}

/** Liga o sinal de um canvas. Devolve o desligar, que tira só este sinal. */
export function ligarSinalDeGesto(sinal: () => boolean): () => void {
  sinaisDeGesto.add(sinal)
  return () => {
    sinaisDeGesto.delete(sinal)
  }
}

export const GESTO_EM_CURSO_TEXT = 'Solte o arrasto primeiro'

/**
 * O gesto em curso segura a ação, e o mestre ouve por quê (um aviso só, por
 * mais teclas que venham). Exportado para o atalho que faz mais que chamar a
 * store (o Delete do canvas também apaga o pino e a zona abertos, e avisa o
 * que sumiu): ele pergunta antes, e não promete o que não aconteceu.
 */
export function barradoPeloGesto(): boolean {
  if (!gestoEmCurso()) return false
  useToastStore.getState().push('info', GESTO_EM_CURSO_TEXT, undefined, { chave: 'gesto-em-curso' })
  return true
}



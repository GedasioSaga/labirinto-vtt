/**
 * O MODELO PRONTO EM CURSO (automação dos acionáveis, fatia d2, 20/12/2026; plano §4, "Modelos prontos"): o mestre
 * escolheu um modelo na ficha "Ao acionar" e aponta os alvos no mapa, uma vaga por vez. Aqui mora só a vez (a vaga) e
 * os alvos já apontados; a lista entra no mapa no fim, num passo só (`somarModelo`, `mapa/fatiaDaAutomacao.ts`).
 * Estado da tela, da sessão: nunca vai ao mapa, ao desfazer nem ao arquivo. Quem conduz é
 * `components/aoAcionar/modeloNoMapa.ts`; o aviso sobre o mapa, `components/aoAcionar/ModeloNoMapa.tsx`.
 */
import { create } from 'zustand'
import type { ModeloPronto } from '../regras/automacao/modelos'
import type { AcionavelDoMapa } from './mapa/fatiaDaAutomacao'

export interface ModeloEmCurso {
  acionavel: AcionavelDoMapa
  modelo: ModeloPronto
  /** A vaga que espera o clique. */
  vaga: number
  /** Os ids apontados em cada vaga, na ordem. */
  escolhas: readonly (readonly string[])[]
}

interface ModeloEmCursoState {
  curso: ModeloEmCurso | null
  definir: (curso: ModeloEmCurso | null) => void
}

export const useModeloEmCursoStore = create<ModeloEmCursoState>()((set) => ({
  curso: null,
  definir: (curso) => set({ curso }),
}))

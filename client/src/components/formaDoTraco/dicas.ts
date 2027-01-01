import type { FormaDaFerramenta } from '../../stores/formaDasFerramentas'

/** O nome, o ícone e a dica de cada forma, iguais na ficha e no balão da barra. O traço vai numa caixa de 24. */
export const FORMAS: Readonly<Record<FormaDaFerramenta, { readonly nome: string; readonly traco: string; readonly dica: string }>> = {
  pincel: { nome: 'Pincel', traco: 'M4 17c0-3 4-3 4-6L16 3l5 5-8 8c-3 0-3 4-6 4-1.5 0-3-1-3-3zM13 6l5 5', dica: 'Pinte o lugar com o pincel.' },
  retangulo: { nome: 'Retângulo', traco: 'M4 6h16v12H4z', dica: 'Puxe de um canto até o outro. Com Shift, os lados ficam iguais.' },
  circulo: { nome: 'Círculo', traco: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', dica: 'Puxe de um canto até o outro. Com Shift, fica redondo.' },
  poligono: { nome: 'Polígono', traco: 'm12 3 9 6.8L17.6 20H6.4L3 9.8z', dica: 'Cada clique põe um canto. Enter, dois cliques ou o primeiro canto fecham; Backspace tira o último.' },
  mao: { nome: 'À mão', traco: 'M4 15c0-5 4-9 8-8s2 5 6 5 3 6-2 7-12 2-12-4z', dica: 'Contorne o lugar com o mouse apertado. Ao soltar, a linha fecha.' },
  linha: { nome: 'Linha', traco: 'M5 19 19 5M3.5 19a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M17.5 5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0', dica: 'Puxe de um ponto até o outro. Com Shift, fica deitada, em pé ou na diagonal.' },
}

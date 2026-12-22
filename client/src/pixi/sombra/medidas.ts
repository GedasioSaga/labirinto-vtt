/** Os números da camada das sombras (`data-sombras-*` no canvas), iguais no editor e no jogador. */
export interface MedidasDasSombras {
  blocos: number
  refeitos: number
  ultimoMs: number
  maiorMs: number
  bytes: number
}

export function novasMedidas(): MedidasDasSombras {
  return { blocos: 0, refeitos: 0, ultimoMs: 0, maiorMs: 0, bytes: 0 }
}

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

/** Escreve as medidas no elemento da tela, só o que mudou: a jornada e a folha de desempenho leem dali. */
export function publicarMedidas(el: HTMLElement, medidas: MedidasDasSombras): void {
  const valores = {
    sombrasBlocos: String(medidas.blocos),
    sombrasRefeitos: String(medidas.refeitos),
    sombrasMs: medidas.ultimoMs.toFixed(1),
    sombrasMaiorMs: medidas.maiorMs.toFixed(1),
    sombrasBytes: String(medidas.bytes),
  }
  for (const [nome, valor] of Object.entries(valores)) if (el.dataset[nome] !== valor) el.dataset[nome] = valor
}

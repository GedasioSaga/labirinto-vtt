/**
 * Peças de som das cenas de transição (Web Audio puro, sem three): filtro, ganho que nasce calado, envoltória
 * sem clique e parcial de metal batido. As cenas do pacote (`src/animacoes/transicao/`) montam o som delas com
 * estas peças no `criarSom(kit)`.
 */

export function filtro(ctx: BaseAudioContext, tipo: BiquadFilterType, hz: number, q: number): BiquadFilterNode {
  const f = ctx.createBiquadFilter()
  f.type = tipo
  f.frequency.value = hz
  f.Q.value = q
  return f
}

/** Ganho que nasce calado: o padrão é 1, e a primeira amostra passaria antes do primeiro agendamento. */
export function mudo(ctx: BaseAudioContext): GainNode {
  const ganho = ctx.createGain()
  ganho.gain.value = 0
  return ganho
}

/** Envoltória sem clique: sobe do quase-zero e volta a ele antes do fim do som. */
export function envoltoria(p: AudioParam, at: number, pico: number, ataque: number, queda: number): void {
  p.value = 0.0001
  p.setValueAtTime(0.0001, at)
  p.exponentialRampToValueAtTime(pico, at + ataque)
  p.exponentialRampToValueAtTime(0.0001, at + ataque + queda)
}

/** Parcial de metal batido: seno que sobe rápido e morre devagar. */
export function parcial(ctx: BaseAudioContext, destino: AudioNode, at: number, hz: number, volume: number, queda: number): void {
  const osc = ctx.createOscillator()
  osc.frequency.value = hz
  const ganho = ctx.createGain()
  envoltoria(ganho.gain, at, volume, 0.003, queda)
  osc.connect(ganho).connect(destino)
  osc.start(at)
  osc.stop(at + queda + 0.03)
}

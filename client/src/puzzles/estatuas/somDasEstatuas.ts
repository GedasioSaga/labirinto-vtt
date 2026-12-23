import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/**
 * OS SONS DAS ESTÁTUAS (29/11, 2ª leva), sintetizados no mesmo Web Audio dos
 * outros puzzles (`lib/sons`): nada baixado, curtos e baixos.
 *
 *   arrasta  a pedra raspa no chão por uma casa: ruído grave filtrado que sobe
 *            e cai, com o baque surdo do pedestal parando
 *   marca    a estátua assenta na marca: o clique do mecanismo embaixo do chão
 *            e um sino grave curto
 *   travou   a estátua não sai do lugar: um baque seco e abafado
 *   abriu    a última marca: o mecanismo range embaixo do chão e a porta solta,
 *            com um acorde aberto por pouco mais de 1 s
 *
 * Respeita o mudo e o volume gerais da mesa (`somStore`). Não toca antes de um
 * gesto destravar o áudio, e o mesmo som não repete em rajada.
 */
export type SomDasEstatuas = 'arrasta' | 'marca' | 'travou' | 'abriu'

/*
 * O volume (29/11, 4ª leva): a galeria saía a -38 LUFS integrado, uns 4 LU
 * abaixo da régua da casa. Como na caixa de música, o acorde mais forte (a
 * porta) foi igualado ao acorde mais forte dos outros puzzles (relevo e
 * medalhão, -31,4 LUFS momentâneo), e o resto subiu junto (x1,6, +4,1 dB),
 * para não mudar o equilíbrio entre o arrasto, a marca e o emperrar.
 */
export const RECEITAS_DAS_ESTATUAS: Readonly<Record<SomDasEstatuas, readonly Voz[]>> = {
  arrasta: [
    { fonte: 'ruido', inicio: 0, ataque: 0.05, duracao: 0.26, pico: 0.144, filtro: { tipo: 'bandpass', hz: 240, q: 0.9 } },
    { fonte: 'ruido', inicio: 0.02, ataque: 0.04, duracao: 0.2, pico: 0.056, filtro: { tipo: 'bandpass', hz: 1300, q: 2.2 } },
    { fonte: 'osc', forma: 'sine', hzIni: 96, hzFim: 58, inicio: 0.24, ataque: 0.003, duracao: 0.14, pico: 0.192 },
    { fonte: 'ruido', inicio: 0.24, ataque: 0.001, duracao: 0.03, pico: 0.08, filtro: { tipo: 'lowpass', hz: 900 } },
  ],
  marca: [
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.025, pico: 0.112, filtro: { tipo: 'bandpass', hz: 2600, q: 5 } },
    { fonte: 'osc', forma: 'sine', hzIni: 70, hzFim: 48, inicio: 0.01, ataque: 0.003, duracao: 0.18, pico: 0.16 },
    { fonte: 'osc', forma: 'sine', hzIni: 262, inicio: 0.06, ataque: 0.004, duracao: 0.7, pico: 0.056 },
    { fonte: 'osc', forma: 'sine', hzIni: 262 * 2.76, inicio: 0.06, ataque: 0.002, duracao: 0.3, pico: 0.016 },
  ],
  travou: [
    { fonte: 'osc', forma: 'sine', hzIni: 82, hzFim: 60, inicio: 0, ataque: 0.002, duracao: 0.1, pico: 0.176 },
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.04, pico: 0.08, filtro: { tipo: 'lowpass', hz: 700 } },
  ],
  abriu: [
    { fonte: 'ruido', inicio: 0, ataque: 0.15, duracao: 0.9, pico: 0.112, filtro: { tipo: 'bandpass', hz: 160, q: 0.8 } },
    { fonte: 'osc', forma: 'sine', hzIni: 55, hzFim: 41, inicio: 0.05, ataque: 0.08, duracao: 0.85, pico: 0.144 },
    { fonte: 'ruido', inicio: 0.82, ataque: 0.001, duracao: 0.03, pico: 0.128, filtro: { tipo: 'bandpass', hz: 1900, q: 4 } },
    { fonte: 'osc', forma: 'sine', hzIni: 196, inicio: 0.88, ataque: 0.005, duracao: 1.2, pico: 0.064 },
    { fonte: 'osc', forma: 'sine', hzIni: 294, inicio: 0.96, ataque: 0.005, duracao: 1.05, pico: 0.048 },
    { fonte: 'osc', forma: 'sine', hzIni: 392, inicio: 1.04, ataque: 0.005, duracao: 0.95, pico: 0.038 },
  ],
}

/** O mesmo som não repete antes disto (a previsão e a vista do host chegando juntas). */
const INTERVALO_MS = 80
const ultimoToque = new Map<SomDasEstatuas, number>()

/** Toca um som da galeria agora. Devolve se tocou. */
export function tocarSomDasEstatuas(id: SomDasEstatuas): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITAS_DAS_ESTATUAS[id], preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}

/**
 * O EMPURRÃO NO MAPA (01/12): o mesmo "arrasta" da galeria da tela, que já dura
 * o deslize (raspa por 0,26 s e o pedestal bate aos 0,24 s), e, quando a estátua
 * para numa marca, o "marca" no instante em que ela assenta (`assentaS`, o fim
 * do deslize). Uma receita só, agendada no relógio do áudio: o clique não
 * depende de um timer da página chegar na hora.
 */
export function vozesDoEmpurraoNoMapa(naMarca: boolean, assentaS: number): Voz[] {
  const arrasta = [...RECEITAS_DAS_ESTATUAS.arrasta]
  if (!naMarca) return arrasta
  return [...arrasta, ...RECEITAS_DAS_ESTATUAS.marca.map((voz) => ({ ...voz, inicio: voz.inicio + assentaS }))]
}

/** Toca o empurrão de uma estátua no mapa agora (o mudo, o volume e a rajada como os outros). Devolve se tocou. */
export function tocarEmpurraoNoMapa(naMarca: boolean, assentaS: number): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get('arrasta')
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, vozesDoEmpurraoNoMapa(naMarca, assentaS), preferencia.volume)
  if (tocou) ultimoToque.set('arrasta', agora)
  return tocou
}

import type { DiaDaFicha, PontoDoDia } from '../../types/mapa/diaDaFicha'
import { PONTOS_DA_RONDA_NO_ARQUIVO } from './diaNoArquivo'

/**
 * O LÁPIS DA RONDA (R2.4 da rotina de NPC): o mestre clica os pontos da ronda do guarda no mapa, arrasta um para mover e
 * apaga com Delete ou o botão direito. Como no protótipo aprovado (`docs/design/imersao/rotina/app.js`, `modoOnde`):
 * - o primeiro clique numa ronda do palpite começa uma nova (a do palpite não é do mestre);
 * - clicar em cima da linha entre dois pontos põe o ponto ali, no meio dela;
 * - a ronda vale em toda hora em que ele faz ronda.
 * Puro (muro `regras-puras`): pontos em px de mundo entram, pontos saem. Quem desenha e grava é
 * `components/vida/LapisDaRonda.tsx`, num passo só do Ctrl+Z (`redesenharRonda`, `stores/mapa/fatiaDaVida.ts`).
 */

/** A ronda precisa de pelo menos isto para ir ao arquivo (o leitor tolerante recusa menos). */
export const PONTOS_MINIMOS_DA_RONDA = 2
/** E no máximo isto (o teto do leitor). */
export const PONTOS_MAXIMOS_DA_RONDA = PONTOS_DA_RONDA_NO_ARQUIVO
/** O clique a até isto (em casas) da linha põe o ponto no meio dela. */
export const PERTO_DA_LINHA_CASAS = 0.45
/** A linha mais curta que isto (em casas) não recebe ponto no meio: o clique vira ponto novo no fim. */
const LINHA_CURTA_CASAS = 1.5

/** O índice do ponto a até `raio` px de `p` (o mais perto); -1 = nenhum. */
export function pontoPerto(pontos: readonly PontoDoDia[], p: PontoDoDia, raio: number): number {
  let melhor = -1
  let menor = raio
  pontos.forEach((q, i) => {
    const d = Math.hypot(q.x - p.x, q.y - p.y)
    if (d <= menor) {
      menor = d
      melhor = i
    }
  })
  return melhor
}

/** Onde o ponto novo entra: no meio da primeira linha que passa perto do clique; senão, no fim. */
function ondeEntra(pontos: readonly PontoDoDia[], p: PontoDoDia, grid: number): number {
  for (let i = 0; i < pontos.length - 1; i++) {
    const a = pontos[i]
    const b = pontos[i + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const comprimento = Math.hypot(dx, dy)
    if (comprimento <= LINHA_CURTA_CASAS * grid) continue
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (comprimento * comprimento)))
    if (Math.hypot(a.x + dx * k - p.x, a.y + dy * k - p.y) < PERTO_DA_LINHA_CASAS * grid) return i + 1
  }
  return pontos.length
}

/** O clique no chão: o ponto entra (no meio da linha ou no fim) e `i` diz onde. No teto, a ronda fica como estava (`i` = -1). */
export function rondaComPonto(pontos: readonly PontoDoDia[], p: PontoDoDia, grid: number): { pontos: PontoDoDia[]; i: number } {
  if (pontos.length >= PONTOS_MAXIMOS_DA_RONDA) return { pontos: [...pontos], i: -1 }
  const i = ondeEntra(pontos, p, grid)
  const novos = [...pontos]
  novos.splice(i, 0, { x: p.x, y: p.y })
  return { pontos: novos, i }
}

/** O ponto `i` vai para `p` (o arrasto). */
export function rondaComPontoMovido(pontos: readonly PontoDoDia[], i: number, p: PontoDoDia): PontoDoDia[] {
  return pontos.map((q, k) => (k === i ? { x: p.x, y: p.y } : q))
}

/** O ponto `i` sai (Delete, botão direito). */
export function rondaSemPonto(pontos: readonly PontoDoDia[], i: number): PontoDoDia[] {
  return pontos.filter((_, k) => k !== i)
}

/** A ronda desenhada vale: tem pontos bastantes para ir ao arquivo. */
export function rondaVale(pontos: readonly PontoDoDia[]): boolean {
  return pontos.length >= PONTOS_MINIMOS_DA_RONDA && pontos.length <= PONTOS_MAXIMOS_DA_RONDA
}

/** Os pontos da ronda do dia (a primeira hora que faz ronda) e se o mestre a desenhou; `null` = ele não faz ronda. */
export function rondaDoDia(dia: DiaDaFicha): { pontos: PontoDoDia[]; desenhada: boolean } | null {
  for (const hora of ['dia', 'tarde', 'noite'] as const) {
    const { faz, onde } = dia[hora]
    if (faz === 'ronda' && onde.t === 'ronda') return { pontos: onde.pontos, desenhada: onde.desenhada === true }
    if (faz === 'ronda') return { pontos: [], desenhada: false }
  }
  return null
}

/** O dia com a ronda nova em toda hora que faz ronda, marcada como do mestre. Ronda que não vale deixa o dia igual. */
export function diaComRonda(dia: DiaDaFicha, pontos: readonly PontoDoDia[]): DiaDaFicha {
  if (!rondaVale(pontos)) return dia
  const comRonda = (hora: 'dia' | 'tarde' | 'noite') =>
    dia[hora].faz === 'ronda' ? { faz: dia[hora].faz, onde: { t: 'ronda' as const, pontos: pontos.map((p) => ({ x: p.x, y: p.y })), desenhada: true as const } } : dia[hora]
  return { ...dia, dia: comRonda('dia'), tarde: comRonda('tarde'), noite: comRonda('noite') }
}

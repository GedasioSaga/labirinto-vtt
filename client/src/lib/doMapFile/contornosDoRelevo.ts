/** A leitura tolerante dos contornos do relevo editado à mão (`AndarDaMao.voltas`, `PenhascoDoRelevo.area` e `VulcaoDaMontanha.bocaDaMao`). */
import type { PontoDoRelevo } from '../../types/mapa/relevo'

const TETO_DE_VOLTAS = 400
const TETO_DE_PONTOS = 20_000
/** Até onde um ponto pode ficar, em quadrados: a montanha na borda passa dela, mas um número solto não pode pedir uma malha do tamanho do mundo. */
const LONGE = 8192
const LARGURA_MAXIMA = 600

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** `null` = não há contorno que preste: a forma volta a sair da receita dela. */
export function voltasDoArquivo(v: unknown): PontoDoRelevo[][] | null {
  if (!Array.isArray(v) || v.length > TETO_DE_VOLTAS) return null
  const voltas: PontoDoRelevo[][] = []
  let quantos = 0
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const volta of v) {
    if (!Array.isArray(volta)) return null
    const pontos: PontoDoRelevo[] = []
    for (const p of volta) {
      if (!Array.isArray(p) || !numero(p[0]) || !numero(p[1]) || Math.abs(p[0]) > LONGE || Math.abs(p[1]) > LONGE) return null
      pontos.push([p[0], p[1]])
      ;[x0, y0, x1, y1] = [Math.min(x0, p[0]), Math.min(y0, p[1]), Math.max(x1, p[0]), Math.max(y1, p[1])]
    }
    quantos += pontos.length
    if (pontos.length > 2) voltas.push(pontos)
  }
  return voltas.length === 0 || quantos > TETO_DE_PONTOS || x1 - x0 > LARGURA_MAXIMA || y1 - y0 > LARGURA_MAXIMA ? null : voltas
}

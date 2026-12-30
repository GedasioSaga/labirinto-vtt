/**
 * AS DEZESSEIS FORMAS EM SETE PLANTAS (30/12/2026). O telhado de forma tem de cobrir a sala inteira, sem rasgo nem parede no
 * ar, e girar com ela. É a prova de que nenhuma combinação abre um buraco por onde a sala apareceria para quem está fora.
 */
import { describe, expect, it } from 'vitest'
import { dentroDoPoligono, prepararAguas, type PontoDoTelhado } from '../../lib/telhado/aguas'
import { FORMAS_DO_TELHADO, type FormaDoTelhado } from '../../types/mapa/telhados'
import { LUZ_X, LUZ_Y, novaAmostraDoTelhado } from './amostra'
import { enfeitesDoTelhado } from './enfeites'
import { montarTelhado } from './montar'

const CASA = 64
const BEIRAL = 8
const pts = (...xy: [number, number][]): PontoDoTelhado[] => xy.map(([x, y]) => ({ x, y }))

function girar(p: PontoDoTelhado, graus: number): PontoDoTelhado {
  const r = (graus * Math.PI) / 180
  return { x: p.x * Math.cos(r) - p.y * Math.sin(r), y: p.x * Math.sin(r) + p.y * Math.cos(r) }
}

const RETANGULO = pts([0, 0], [320, 0], [320, 192], [0, 192])
const PLANTAS: Record<string, PontoDoTelhado[]> = {
  retangulo: RETANGULO,
  'retângulo a 37 graus': RETANGULO.map((p) => girar(p, 37)),
  L: pts([0, 0], [320, 0], [320, 128], [160, 128], [160, 320], [0, 320]),
  T: pts([0, 0], [384, 0], [384, 160], [256, 160], [256, 352], [128, 352], [128, 160], [0, 160]),
  U: pts([0, 0], [384, 0], [384, 256], [256, 256], [256, 128], [128, 128], [128, 256], [0, 256]),
  redonda: Array.from({ length: 24 }, (_, i) => ({ x: 160 + 140 * Math.cos((i / 24) * 2 * Math.PI), y: 160 + 140 * Math.sin((i / 24) * 2 * Math.PI) })),
  livre: pts([0, 40], [180, 0], [330, 90], [260, 250], [150, 180], [30, 230]),
}

/** Px até a parede mais perto. */
function ateAParede(pontos: readonly PontoDoTelhado[], x: number, y: number): number {
  return Math.min(
    ...pontos.map((a, i) => {
      const b = pontos[(i + 1) % pontos.length]
      const [vx, vy] = [b.x - a.x, b.y - a.y]
      const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy)))
      return Math.hypot(x - a.x - vx * t, y - a.y - vy * t)
    }),
  )
}

/** O telhado sobe no máximo isto por px (a face de baixo da mansarda); mais que isto é um degrau, e tem de estar marcado. */
const MAIS_EM_PE = 2.6
const PASSO = 2

function defeitos(forma: FormaDoTelhado, pontos: readonly PontoDoTelhado[]): string[] {
  const geo = prepararAguas(pontos)
  const telhado = montarTelhado(pontos, { forma }, CASA)
  if (geo === null || telhado === null) return ['não montou']
  const a = novaAmostraDoTelhado()
  const achados = new Set<string>()
  const anotar = (o: string, x: number, y: number) => achados.size < 4 && achados.add(`${o} em ${Math.round(x)},${Math.round(y)}`)
  for (let y = geo.minY - 24; y <= geo.maxY + 24; y += 7) {
    let antes: { z: number; solta: boolean } | null = null
    for (let x = geo.minX - 24; x <= geo.maxX + 24; x += PASSO) {
      const tem = telhado.amostrar(x, y, a)
      if (!tem) {
        if (dentroDoPoligono(geo, x, y) && ateAParede(pontos, x, y) > 0.01) anotar('buraco', x, y)
        antes = null
        continue
      }
      if (!Number.isFinite(a.z) || a.z < 0) anotar(`altura ${a.z}`, x, y)
      // A quina reta chega à raiz de dois do beiral; a do pagode avança mais 6.
      if (!dentroDoPoligono(geo, x, y) && ateAParede(pontos, x, y) > (BEIRAL + (forma === 'pagode' ? 6 : 0)) * 2) anotar('além do beiral', x, y)
      const solta = a.emenda === 'degrau' && a.ate <= PASSO
      if (antes !== null && Math.abs(a.z - antes.z) > MAIS_EM_PE * PASSO + 0.5 && !solta && !antes.solta) anotar(`salto de ${Math.round(a.z - antes.z)}`, x, y)
      antes = { z: a.z, solta }
    }
  }
  return [...achados]
}

describe('as formas do telhado', () => {
  it('cobrem as sete plantas sem buraco, sem altura negativa, sem passar do beiral e sem salto fora do degrau', () => {
    const achados = Object.entries(PLANTAS).flatMap(([nome, pontos]) => FORMAS_DO_TELHADO.flatMap((forma) => defeitos(forma, pontos).map((d) => `${forma} em ${nome}: ${d}`)))
    expect(achados).toEqual([])
  })

  it('giram com a sala, descida e tudo; a luz, que é do mapa, não gira', () => {
    const [antes, depois] = [novaAmostraDoTelhado(), novaAmostraDoTelhado()]
    const diferentes: string[] = []
    for (const [nome, pontos] of Object.entries(PLANTAS)) {
      for (const forma of FORMAS_DO_TELHADO) {
        const deitado = montarTelhado(pontos, { forma, descida: 1 }, CASA, 0)
        const virado = montarTelhado(pontos.map((p) => girar(p, 90)), { forma, descida: 1 }, CASA, 90)
        for (let i = 0; i < 60; i += 1) {
          const p = { x: 11.3 + ((i * 53) % 300), y: 13.7 + ((i * 37) % 170) }
          const q = girar(p, 90)
          const tem = deitado?.amostrar(p.x, p.y, antes)
          if (tem !== virado?.amostrar(q.x, q.y, depois)) diferentes.push(`${forma} em ${nome}: só um tem telhado`)
          if (tem !== true || antes.ate < 0.01) continue
          const d = girar({ x: antes.dx, y: antes.dy }, 90)
          if (Math.abs(antes.z - depois.z) > 0.01 || Math.hypot(d.x - depois.dx, d.y - depois.dy) > 0.01) diferentes.push(`${forma} em ${nome}: ${p.x},${p.y}`)
        }
      }
    }
    expect([...new Set(diferentes)].slice(0, 6)).toEqual([])
    // Uma água para a esquerda pega a luz; girada um quarto, desce para cima e pega outra.
    const luz = (giro: number) => {
      const t = montarTelhado(RETANGULO.map((p) => girar(p, giro)), { forma: 'umaAgua', descida: 1 }, CASA, giro)
      const p = girar({ x: 160, y: 96 }, giro)
      t?.amostrar(p.x, p.y, antes)
      return antes.dx * LUZ_X + antes.dy * LUZ_Y
    }
    expect(luz(0)).toBeCloseTo(-LUZ_X)
    expect(luz(90)).toBeCloseTo(-LUZ_Y)
  })

  it('a água-furtada olha para onde a água dela desce, e o que o mestre pediu aparece', () => {
    const a = novaAmostraDoTelhado()
    const tortas: string[] = []
    const faltam: string[] = []
    for (const [nome, pontos] of Object.entries({ ...PLANTAS, 'em pé': pts([0, 0], [256, 0], [256, 320], [0, 320]) })) {
      for (const forma of FORMAS_DO_TELHADO) {
        const t = montarTelhado(pontos, { forma }, CASA)
        if (t === null) continue
        const { pecas } = enfeitesDoTelhado(t, { forma, lucarnas: 3, claraboias: 1 }, false)
        for (const p of pecas) if (p.tipo === 'lucarna' && t.amostrar(p.x, p.y, a) && a.dx * p.dx + a.dy * p.dy < 0.6) tortas.push(`${forma} em ${nome}: ${Math.round(p.x)},${Math.round(p.y)}`)
        if (nome !== 'livre' && t.forma !== 'jardim' && !pecas.some((p) => p.tipo === 'claraboia')) faltam.push(`claraboia: ${forma} em ${nome}`)
      }
    }
    expect(tortas).toEqual([])
    expect(faltam).toEqual([])
  })
})

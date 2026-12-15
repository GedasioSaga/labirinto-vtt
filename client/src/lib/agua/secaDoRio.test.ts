/**
 * O GRÁFICO DA FRENTE DA ÁGUA (comporta, 14/12/2026; regra global de teste de jogos, camada 2): o estado amostrado a
 * cada 0,1 s, sem desenhar. Rio de 1000 px, comporta em 200 px, 3 s. Fechou: a ponta de trás da água anda da
 * comporta até a foz; abriu: a frente da água anda da comporta até a foz. As duas acabam em até 5 s e nunca voltam.
 * Com GRAFICO_DA_COMPORTA=<arquivo.svg>, o teste grava o gráfico das duas curvas.
 */
import { describe, expect, it, vi } from 'vitest'
import { criarSecasDosRios, frenteDaAgua } from './secaDoRio'

/** O arquivo do gráfico (pelo `import.meta.env`: o projeto não tem `@types/node`). Ausente = não grava. */
const GRAFICO: unknown = import.meta.env.GRAFICO_DA_COMPORTA

const FIM = 1000
const COMPORTA = { s: 200, segundos: 3 }

/** A frente a cada 0,1 s, por 6 s, depois do pedido (t em s); `null` = troca acabada. */
function amostrar(pedir: 'fechar' | 'abrir'): { t: number; frente: number | null }[] {
  const secas = criarSecasDosRios()
  secas.mirar('rio', pedir === 'fechar' ? null : COMPORTA, 0, false)
  secas.mirar('rio', pedir === 'fechar' ? COMPORTA : null, 0, false)
  const saida: { t: number; frente: number | null }[] = []
  for (let i = 0; i <= 60; i += 1) {
    const agora = i * 100
    secas.andar(agora)
    saida.push({ t: i / 10, frente: frenteDaAgua(secas.estado('rio'), FIM) })
  }
  return saida
}

function conferir(amostras: { t: number; frente: number | null }[]): void {
  const andando = amostras.filter((a) => a.frente !== null)
  const acabou = amostras.find((a) => a.t > 0 && a.frente === null)
  expect(acabou?.t ?? Infinity).toBeLessThanOrEqual(5)
  expect(andando[0]?.frente).toBeCloseTo(COMPORTA.s, 0)
  for (let i = 1; i < andando.length; i += 1) expect(andando[i].frente ?? 0).toBeGreaterThanOrEqual(andando[i - 1].frente ?? 0)
  // Sem salto: nenhum passo de 0,1 s anda mais que 1/8 do caminho.
  for (let i = 1; i < andando.length; i += 1) expect((andando[i].frente ?? 0) - (andando[i - 1].frente ?? 0)).toBeLessThanOrEqual((FIM - COMPORTA.s) / 8)
}

describe('o rio secando e enchendo (a frente da água por tempo)', () => {
  it('fechou: a água sai da comporta até a foz em até 5 s, sem voltar nem saltar; abriu: volta do mesmo jeito', async () => {
    const fecha = amostrar('fechar')
    const abre = amostrar('abrir')
    conferir(fecha)
    conferir(abre)
    // Volta 2 do conselho: fechar mexe já no primeiro décimo, e abrir tem curva própria (corre antes, freia no fim).
    const em = (lista: typeof fecha, t: number): number => lista.find((a) => Math.abs(a.t - t) < 0.01)?.frente ?? COMPORTA.s
    expect(em(fecha, 0.1)).toBeGreaterThan(COMPORTA.s + 5)
    expect(em(abre, 0.6)).toBeGreaterThan(em(fecha, 0.6) + 40)
    if (typeof GRAFICO === 'string' && GRAFICO !== '') {
      const node = await vi.importActual<{ writeFileSync(caminho: string, dados: string): void }>('node:fs')
      node.writeFileSync(GRAFICO, graficoSvg(fecha, abre))
    }
  })

  it('pedido no meio da troca espera ela acabar (a água não pula), e o rio visto pela primeira vez já nasce seco', () => {
    const secas = criarSecasDosRios()
    secas.mirar('rio', null, 0, false)
    secas.mirar('rio', COMPORTA, 0, false)
    secas.andar(1500)
    secas.mirar('rio', null, 1500, false)
    expect(secas.estado('rio').para).toBe(COMPORTA.s)
    secas.andar(3000)
    expect(secas.estado('rio')).toMatchObject({ de: COMPORTA.s, para: null })
    secas.andar(6000)
    expect(secas.estado('rio')).toEqual({ de: null, para: null, p: 1 })
    secas.mirar('novo', COMPORTA, 0, false)
    expect(secas.ativo()).toBe(false)
    expect(secas.estado('novo')).toEqual({ de: COMPORTA.s, para: COMPORTA.s, p: 1 })
  })
})

/** O gráfico (SVG): tempo em x, a frente em y, as duas trocas. */
function graficoSvg(fecha: { t: number; frente: number | null }[], abre: { t: number; frente: number | null }[]): string {
  const L = 640
  const A = 320
  const m = 48
  const px = (t: number): number => m + (t / 6) * (L - 2 * m)
  const py = (s: number): number => A - m - (s / FIM) * (A - 2 * m)
  const linha = (amostras: { t: number; frente: number | null }[], cor: string): string => {
    const pontos = amostras.filter((a) => a.frente !== null).map((a) => `${px(a.t).toFixed(1)},${py(a.frente ?? 0).toFixed(1)}`)
    const bolinhas = amostras.filter((a) => a.frente !== null).map((a) => `<circle cx="${px(a.t).toFixed(1)}" cy="${py(a.frente ?? 0).toFixed(1)}" r="2" fill="${cor}"/>`)
    return `<polyline fill="none" stroke="${cor}" stroke-width="2" points="${pontos.join(' ')}"/>${bolinhas.join('')}`
  }
  const marcas = [0, 1, 2, 3, 4, 5, 6].map((t) => `<line x1="${px(t)}" y1="${A - m}" x2="${px(t)}" y2="${m}" stroke="#ddd"/><text x="${px(t)}" y="${A - m + 16}" font-size="11" text-anchor="middle">${t} s</text>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" font-family="sans-serif"><rect width="100%" height="100%" fill="#fff"/>${marcas}<line x1="${px(3)}" y1="${m}" x2="${px(3)}" y2="${A - m}" stroke="#444" stroke-dasharray="2 2"/><text x="${px(3) + 4}" y="${m + 12}" font-size="11" fill="#444">3 s (a comporta)</text><line x1="${px(5)}" y1="${m}" x2="${px(5)}" y2="${A - m}" stroke="#c33" stroke-dasharray="4 3"/><text x="${px(5) + 4}" y="${m + 12}" font-size="11" fill="#c33">teto 5 s</text><text x="${m}" y="${m - 18}" font-size="13">Frente da água (px ao longo do rio), amostra a cada 0,1 s; comporta em ${COMPORTA.s}, foz em ${FIM}</text><text x="${m}" y="${py(COMPORTA.s) - 4}" font-size="10" fill="#666">comporta</text><text x="${m}" y="${py(FIM) + 12}" font-size="10" fill="#666">foz</text>${linha(fecha, '#7a5a2a')}${linha(abre, '#2f6f9f')}<text x="${L - m - 150}" y="${A - m - 40}" font-size="11" fill="#7a5a2a">fechou: a água sai</text><text x="${L - m - 150}" y="${A - m - 24}" font-size="11" fill="#2f6f9f">abriu: a água volta</text></svg>`
}

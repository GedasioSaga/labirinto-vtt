import { Container, type Renderer, type Ticker } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { aparenciaNoFio } from '../../lib/vida/gente/aparencia'
import { criarCamadaDaGente, type PessoaNoDesenho, VIDA_VAZIA } from './camadaDaGente'
import { GIRO_DO_BALANCO } from './passoDoBoneco'

/**
 * A CAMADA DA GENTE com o passo do R1.3, pelo relógio de mentira: a gente anda a cada 400 ms (como o mestre manda), o
 * quadro roda a 60 por segundo, e a posição e o giro do boneco saem a cada 0,1 s (o gráfico do movimento).
 */

const CASA = 40

function relogio() {
  let agora = 0
  const inscritos = new Set<() => void>()
  return {
    agora: () => agora,
    ticker: { add: (fn: () => void) => void inscritos.add(fn), remove: (fn: () => void) => void inscritos.delete(fn) } as unknown as Pick<Ticker, 'add' | 'remove'>,
    avancar(ms: number) {
      const fim = agora + ms
      while (agora < fim - 1e-6) {
        agora = Math.min(fim, agora + 1000 / 60)
        for (const fn of [...inscritos]) fn()
      }
    },
    ligado: () => inscritos.size > 0,
  }
}

interface Amostra {
  t: number
  x: number
  y: number
  giro: number
}

/** Uma pessoa anda em linha reta para a direita a 1,2 casa/s por `andaS`, e depois fica parada. */
function passeio(op: { calmo: boolean; aparencia: number; andaS: number; paradaS: number }) {
  const r = relogio()
  const camada = criarCamadaDaGente({ ticker: r.ticker, reducedMotion: () => op.calmo, agora: r.agora })
  const amostras: Amostra[] = []
  let x = 5 * CASA
  const mostrar = (): void => {
    const pessoa: PessoaNoDesenho = { id: 7, x, y: 5 * CASA, aparencia: op.aparencia }
    camada.mostrar({ ...VIDA_VAZIA, gente: [pessoa] }, CASA)
  }
  mostrar()
  const sprite = (): { x: number; y: number; rotation: number } => {
    const s = camada.container.children[2]?.children[0]
    if (s === undefined) throw new Error('sem boneco')
    return { x: s.position.x, y: s.position.y, rotation: s.rotation }
  }
  const total = op.andaS + op.paradaS
  for (let t = 100; t <= total * 1000; t += 100) {
    // A cada 400 ms o mestre manda o passo novo (0,48 casa), enquanto anda.
    if (t % 400 === 0 && t <= op.andaS * 1000) {
      x += 1.2 * 0.4 * CASA
      mostrar()
    }
    r.avancar(100)
    const s = sprite()
    amostras.push({ t: t / 1000, x: s.x / CASA, y: s.y / CASA, giro: s.rotation })
  }
  return { amostras, ligado: r.ligado(), camada }
}

describe('a camada da gente com o passo (R1.3), amostrada a cada 0,1 s', () => {
  it('andando, desliza sem pulo e balança dentro do protótipo; parada, endireita e o relógio desliga', () => {
    const { amostras, ligado } = passeio({ calmo: false, aparencia: aparenciaNoFio(3), andaS: 4, paradaS: 2 })
    const andando = amostras.filter((a) => a.t > 0.6 && a.t <= 4)
    // Nenhum salto de posição maior que o passo de 0,1 s (1,2 casa/s, com folga do deslize de 400 ms).
    const saltos = amostras.slice(1).map((a, i) => Math.hypot(a.x - (amostras[i]?.x ?? 0), a.y - (amostras[i]?.y ?? 0)))
    expect(Math.max(...saltos)).toBeLessThan(0.2)
    expect(Math.max(...andando.map((a) => Math.abs(a.giro)))).toBeGreaterThan(GIRO_DO_BALANCO * 0.5)
    expect(Math.max(...amostras.map((a) => Math.abs(a.giro)))).toBeLessThanOrEqual(GIRO_DO_BALANCO + 0.04 + 1e-9)
    const fim = amostras.filter((a) => a.t >= 5)
    expect(fim.every((a) => Math.abs(a.giro) < 1e-3)).toBe(true)
    expect(ligado).toBe(false)
  })

  it('a marca vai na cabeça da ficha desenhada, no meio do deslize dela, e sem a ficha na tela desliza sozinha', () => {
    const r = relogio()
    const ficha = { x: 100, y: 200 }
    const camada = criarCamadaDaGente({ ticker: r.ticker, reducedMotion: () => false, agora: r.agora, ondeEstaAFicha: (id) => (id === 'guarda' ? ficha : null) })
    const mostrar = (x: number) => camada.mostrar({ ...VIDA_VAZIA, marcas: [{ id: 'guarda', x, y: 200, sinal: '!' }, { id: 'fora', x, y: 300, sinal: '?' }] }, CASA)
    const lugares = () => {
      camada.container.onRender?.({ resolution: 1 } as unknown as Renderer) // as: a camada só lê a resolução dele.
      return camada.container.children[3]?.children.map((s) => s.position.x)
    }
    mostrar(100)
    mostrar(140)
    // A ficha ainda não saiu do lugar, embora o tique já diga aonde ela vai.
    r.avancar(100)
    expect(lugares()?.[0]).toBe(100)
    ficha.x = 113
    r.avancar(50)
    expect(lugares()?.[0]).toBe(113)
    expect(lugares()?.[1]).toBeGreaterThan(120)
  })

  it('a marca mora na faixa acima das fichas, some no quadro em que a ficha sai da tela e volta com ela', () => {
    const r = relogio()
    const acimaDasFichas = new Container()
    let ficha: { x: number; y: number } | null = { x: 100, y: 200 }
    const camada = criarCamadaDaGente({ ticker: r.ticker, reducedMotion: () => false, agora: r.agora, paiDasMarcas: acimaDasFichas, ondeEstaAFicha: () => ficha })
    camada.mostrar({ ...VIDA_VAZIA, marcas: [{ id: 'guarda', x: 100, y: 200, sinal: '?' }] }, CASA)
    const aVista = () => {
      camada.container.onRender?.({ resolution: 1 } as unknown as Renderer) // as: a camada só lê a resolução dele.
      return acimaDasFichas.children[0]?.children.map((marca) => marca.visible)
    }
    const comAFicha = aVista()
    ficha = null
    const semAFicha = aVista()
    ficha = { x: 120, y: 200 }
    expect([comAFicha, semAFicha, aVista()]).toEqual([[true], [false], [true]])
    camada.destruir()
    expect(acimaDasFichas.children).toHaveLength(0)
  })

  it('com "Menos movimento" o boneco desliza sem girar nem subir, e com o balanço desligado na área também', () => {
    for (const op of [
      { calmo: true, aparencia: aparenciaNoFio(3) },
      { calmo: false, aparencia: aparenciaNoFio(3, { lugar: 'porto', forcaDoBalanco: 0 }) },
    ]) {
      const { amostras } = passeio({ ...op, andaS: 3, paradaS: 1 })
      expect(amostras.every((a) => a.giro === 0 && Math.abs(a.y - 5) < 1e-9)).toBe(true)
      expect((amostras.at(-1)?.x ?? 0) - (amostras[0]?.x ?? 0)).toBeGreaterThan(2)
    }
  })
})

/**
 * A FRENTE DA ÁGUA POR TEMPO (comporta, 14/12/2026; regra global de teste de jogos, camada 2): o estado amostrado a
 * cada 0,1 s, sem desenhar. Volta 3 do conselho: a frente anda até a ponta REAL do rio (a medida que o desenho passa,
 * já com a folga da frente torta) no tempo da ficha, sem fazer quase tudo no primeiro segundo. O gráfico medido na
 * cena filmada sai da prova `e2e/prova-comporta.spec.ts` (`docs/design/comporta/frente-da-agua.svg`).
 */
import { describe, expect, it } from 'vitest'
import { criarSecasDosRios, frenteDaAgua } from './secaDoRio'

/** O rio da prova: comporta a 224 u, ponta a 448 u, mais a folga da frente torta (30 u). */
const COMPORTA = { s: 224, segundos: 3 }
const FIM = 448 + 30
const CAMINHO = FIM - COMPORTA.s

type Amostra = { t: number; frente: number | null; molhado: number }

/** A frente a cada 0,1 s, por 4 s, depois do pedido (t em s); `null` = troca acabada. */
function amostrar(pedir: 'fechar' | 'abrir'): Amostra[] {
  const secas = criarSecasDosRios()
  secas.mirar('rio', pedir === 'fechar' ? null : COMPORTA, 0, false)
  secas.mirar('rio', pedir === 'fechar' ? COMPORTA : null, 0, false)
  const saida: Amostra[] = []
  for (let i = 0; i <= 40; i += 1) {
    secas.andar(i * 100)
    const estado = secas.estado('rio')
    saida.push({ t: i / 10, frente: frenteDaAgua(estado, FIM), molhado: estado.molhado })
  }
  return saida
}

/** Quanto do caminho (0 a 1) a frente já andou em `t`; acabada = 1. */
function andado(amostras: Amostra[], t: number): number {
  const a = amostras.find((x) => Math.abs(x.t - t) < 0.01)
  return a === undefined || a.frente === null ? 1 : (a.frente - COMPORTA.s) / CAMINHO
}

function conferir(amostras: Amostra[]): void {
  const andando = amostras.filter((a) => a.frente !== null)
  const acabou = amostras.find((a) => a.t > 0 && a.frente === null)
  // Acaba no tempo da ficha (3 s), não antes.
  expect(acabou?.t).toBeCloseTo(3, 5)
  expect(andando[0]?.frente).toBeCloseTo(COMPORTA.s, 0)
  for (let i = 1; i < andando.length; i += 1) expect(andando[i].frente ?? 0).toBeGreaterThanOrEqual(andando[i - 1].frente ?? 0)
  // Sem salto: nenhum passo de 0,1 s anda mais que 1/12 do caminho.
  for (let i = 1; i < andando.length; i += 1) expect((andando[i].frente ?? 0) - (andando[i - 1].frente ?? 0)).toBeLessThanOrEqual(CAMINHO / 12)
}

describe('o rio secando e enchendo (a frente da água por tempo)', () => {
  it('fechou: a água sai já no 1º décimo e anda até a ponta real nos 3 s da ficha, sem fazer tudo no 1º segundo', () => {
    const fecha = amostrar('fechar')
    conferir(fecha)
    expect(andado(fecha, 0.3)).toBeGreaterThan(0.03)
    expect(andado(fecha, 1.2)).toBeGreaterThan(0.25)
    expect(andado(fecha, 1.2)).toBeLessThan(0.55)
    expect(andado(fecha, 2.7)).toBeLessThan(0.95)
    // O encharcado atrás da água fica inteiro até perto do fim e some junto com ela (sem pulo no último quadro).
    expect(fecha.find((a) => a.t === 2.4)?.molhado).toBe(1)
    expect(fecha.find((a) => Math.abs(a.t - 2.9) < 0.01)?.molhado ?? 1).toBeLessThan(0.2)
  })

  it('abriu: a água arranca rápido e ainda anda até perto dos 3 s', () => {
    const abre = amostrar('abrir')
    conferir(abre)
    expect(andado(abre, 0.3)).toBeGreaterThan(0.12)
    expect(andado(abre, 1.2)).toBeLessThan(0.6)
    expect(andado(abre, 2.7)).toBeLessThan(0.95)
    expect(abre.every((a) => a.molhado === 1)).toBe(true)
  })

  it('quanto falta para a frente chegar a um ponto do caminho (a ficha empurrada espera a água)', () => {
    const secas = criarSecasDosRios()
    secas.mirar('rio', COMPORTA, 0, false)
    secas.mirar('rio', null, 0, false)
    // No começo do caminho, nada a esperar; na ponta, o tempo inteiro da ficha; no meio, entre os dois.
    expect(secas.msAte('rio', 0, 0)).toBe(0)
    expect(secas.msAte('rio', 1, 0)).toBeCloseTo(3000, -1)
    const meio = secas.msAte('rio', 0.5, 0)
    expect(meio).toBeGreaterThan(500)
    expect(meio).toBeLessThan(2500)
    // Bate com a frente amostrada: quando a espera acaba, a troca já passou do ponto.
    secas.andar(meio + 1)
    expect(secas.estado('rio').p).toBeGreaterThanOrEqual(0.5)
    // Com o tempo andando, a espera encolhe; o ponto já alcançado não espera nada.
    expect(secas.msAte('rio', 1, 1000)).toBeCloseTo(2000, -1)
    expect(secas.msAte('rio', 0.3, meio + 1)).toBe(0)
    // Sem troca andando (rio parado, rio desconhecido), zero.
    secas.andar(4000)
    expect(secas.msAte('rio', 1, 4000)).toBe(0)
    expect(secas.msAte('outro', 1, 0)).toBe(0)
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
    expect(secas.estado('rio')).toEqual({ de: null, para: null, p: 1, molhado: 1 })
    secas.mirar('novo', COMPORTA, 0, false)
    expect(secas.ativo()).toBe(false)
    expect(secas.estado('novo')).toEqual({ de: COMPORTA.s, para: COMPORTA.s, p: 1, molhado: 1 })
  })
})

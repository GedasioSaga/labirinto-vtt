import { describe, expect, it } from 'vitest'
import { animacaoValida, TIPOS_QUE_MEXEM, type AnimacaoDoMovel } from '../lib/mobilia/animadores'
import type { TipoMobilia } from '../lib/mobilia/tipos'
import { montarCena, temTextura, type DesenhoDoMovel, type TipoComTextura } from '../texturas/meioTermo/moveis'
import { movelQueMexe, TIPOS_COM_PECA_QUE_MEXE, TIPOS_COM_VAPOR, vaporDoMovel, type PecaQueMexe } from '../texturas/meioTermo/moveis/pecasQueMexem'
import { VERSOES_DESENHADAS } from '../texturas/meioTermo/moveis/versoes'
import { alphaDaPeca, escreverPoseDoVapor, giroDaPeca, novaPoseDoVapor } from './pecasQueMexem'

/**
 * O I0-e LIGADO NA TELA (29/11/2026): o GRÁFICO DO MOVIMENTO de cada animador, amostrado a cada 0,1 s sem renderizar
 * (regra de teste de jogos, item 2), e o contrato do registro: a parte parada mais as peças é a imagem inteira.
 */

const PASSO_MS = 100
const GRAUS = 180 / Math.PI

/** O ângulo (graus) e o alpha de uma peça a cada 0,1 s por `duracaoMs`. */
function grafico(peca: PecaQueMexe, duracaoMs: number, parada = false): { angulo: number[]; alpha: number[] } {
  const angulo: number[] = []
  const alpha: number[] = []
  for (let t = 0; t <= duracaoMs; t += PASSO_MS) {
    angulo.push(giroDaPeca(peca.animacao, peca.sentido, t, parada) * GRAUS)
    alpha.push(alphaDaPeca(peca.animacao, t, parada))
  }
  return { angulo, alpha }
}

function pecas(tipo: TipoMobilia, versao?: string): readonly PecaQueMexe[] {
  const mexe = movelQueMexe(tipo, versao)
  if (mexe === null) throw new Error(`${tipo}/${versao ?? '1ª'} devia mexer`)
  return mexe.pecas
}

function pecaUnica(tipo: TipoMobilia, versao?: string): PecaQueMexe {
  const [peca] = pecas(tipo, versao)
  if (peca === undefined) throw new Error(`${tipo} sem peça`)
  return peca
}

describe('gráfico do movimento das peças que mexem (amostra de 0,1 s)', () => {
  it('girar: a roda simples anda sempre para o mesmo lado e fecha a volta no período; as do Par engrenam', () => {
    const roda = pecaUnica('engrenagem')
    const { angulo } = grafico(roda, roda.animacao.periodoMs - PASSO_MS)
    for (let i = 1; i < angulo.length; i += 1) expect(angulo[i]).toBeGreaterThan(angulo[i - 1])
    expect(giroDaPeca(roda.animacao, roda.sentido, roda.animacao.periodoMs, false)).toBeCloseTo(0, 6)

    const [grande, pequena] = pecas('engrenagem', 'par')
    expect(grande.sentido * pequena.sentido).toBe(-1)
    // Dente por dente: o arco que a grande anda (em dentes, 20) é o que a pequena anda ao contrário (11).
    const dentes = (p: PecaQueMexe, t: number, n: number) => (giroDaPeca(p.animacao, p.sentido, t, false) * GRAUS * n) / 360
    for (let t = 0; t <= 4000; t += PASSO_MS) {
      const g = grande.animacao.periodoMs
      const desvio = (dentes(grande, t % g, 20) + dentes(pequena, t % pequena.animacao.periodoMs, 11)) % 1
      expect(Math.min(Math.abs(desvio), 1 - Math.abs(desvio))).toBeLessThan(0.02)
    }
  })

  it('girar: o ponteiro dos minutos dá 12 voltas para uma das horas', () => {
    const [horas, minutos] = pecas('mostradorDeRelogio')
    expect(horas.animacao.periodoMs / minutos.animacao.periodoMs).toBe(12)
  })

  it('oscilar: o pêndulo vai e volta dentro da abertura, cruza o prumo 2 vezes por ciclo e volta ao repouso', () => {
    const pendulo = pecaUnica('relogioDePe')
    const abertura = pendulo.animacao.amplitudeGraus ?? 25
    const { angulo } = grafico(pendulo, 2 * pendulo.animacao.periodoMs)
    expect(Math.max(...angulo.map(Math.abs))).toBeLessThanOrEqual(abertura + 1e-9)
    expect(Math.max(...angulo)).toBeGreaterThan(abertura * 0.9)
    let cruzamentos = 0
    for (let i = 1; i < angulo.length; i += 1) if (Math.sign(angulo[i]) !== Math.sign(angulo[i - 1]) && angulo[i] !== 0) cruzamentos += 1
    expect(cruzamentos).toBeGreaterThanOrEqual(3)
    expect(cruzamentos).toBeLessThanOrEqual(4)
    expect(angulo[angulo.length - 1]).toBeCloseTo(0, 6)
  })

  it('piscar: o semáforo no Ciclo fica aceso metade do tempo, em dois blocos por ciclo', () => {
    const cabeca = pecaUnica('semaforo', 'ciclo')
    const { alpha } = grafico(cabeca, cabeca.animacao.periodoMs - PASSO_MS)
    const acesos = alpha.filter((a) => a === 1).length
    expect(acesos / alpha.length).toBeCloseTo(0.5, 1)
    let trocas = 0
    for (let i = 1; i < alpha.length; i += 1) if (alpha[i] !== alpha[i - 1]) trocas += 1
    expect(trocas).toBe(1)
  })

  it('vapor: cada nuvem sobe, cresce e some; uma nasce a cada período', () => {
    const vapor = vaporDoMovel('caldeiraAVapor', undefined)
    if (vapor === null) throw new Error('a caldeira Ligada devia soltar vapor')
    const pose = novaPoseDoVapor()
    const ys: number[] = []
    const alphas: number[] = []
    for (let t = 0; t < vapor.animacao.periodoMs * pose.length; t += PASSO_MS) {
      escreverPoseDoVapor(vapor.animacao, t, 75, false, pose)
      ys.push(pose[0].y)
      alphas.push(...pose.map((n) => n.alpha))
    }
    for (let i = 1; i < ys.length; i += 1) expect(ys[i]).toBeLessThanOrEqual(ys[i - 1] + 1e-9)
    expect(Math.max(...alphas)).toBeGreaterThan(0.2)
    expect(Math.max(...alphas)).toBeLessThanOrEqual(0.42)
    expect(Math.min(...alphas)).toBeGreaterThanOrEqual(0)
  })

  it('"menos movimento": toda peça fica no repouso (giro 0, aceso) e o vapor não anda com o tempo', () => {
    for (const tipo of TIPOS_COM_PECA_QUE_MEXE) {
      for (const versao of versoesDo(tipo)) {
        for (const peca of movelQueMexe(tipo, versao)?.pecas ?? []) {
          const { angulo, alpha } = grafico(peca, 3000, true)
          expect(angulo.every((a) => a === 0)).toBe(true)
          expect(alpha.every((a) => a === 1)).toBe(true)
        }
      }
    }
    const vapor = vaporDoMovel('respiradouroVulcanico', undefined)
    if (vapor === null) throw new Error('o respiradouro Ativo devia soltar vapor')
    const antes = escreverPoseDoVapor(vapor.animacao, 0, 50, true, novaPoseDoVapor())
    const depois = escreverPoseDoVapor(vapor.animacao, 12345, 50, true, novaPoseDoVapor())
    expect(depois).toEqual(antes)
  })
})

/** A 1ª versão (`undefined`) e as desenhadas do tipo. */
function versoesDo(tipo: string): (string | undefined)[] {
  const desenhadas = Object.entries(VERSOES_DESENHADAS).find(([chave]) => chave === tipo)?.[1]
  return [undefined, ...Object.keys(desenhadas ?? {})]
}

function desenho(tipo: TipoComTextura, versao: string | undefined, parte?: DesenhoDoMovel['parte']): DesenhoDoMovel {
  return { tipo, lado: 'frente', materiais: [], casasW: 2, casasH: 2, semente: 7, ...(versao !== undefined ? { versao } : {}), ...(parte !== undefined ? { parte } : {}) }
}

describe('o registro dos móveis que mexem', () => {
  it('a lista da tela é a do registro, e toda animação é usável', () => {
    expect([...TIPOS_QUE_MEXEM].sort()).toEqual([...TIPOS_COM_PECA_QUE_MEXE, ...TIPOS_COM_VAPOR].sort())
    const animacoes: AnimacaoDoMovel[] = []
    for (const tipo of [...TIPOS_COM_PECA_QUE_MEXE, ...TIPOS_COM_VAPOR]) {
      for (const versao of versoesDo(tipo)) {
        animacoes.push(...(movelQueMexe(tipo, versao)?.pecas ?? []).map((p) => p.animacao))
        const vapor = vaporDoMovel(tipo, versao)
        if (vapor !== null) animacoes.push(vapor.animacao)
      }
    }
    expect(animacoes.length).toBeGreaterThanOrEqual(14)
    for (const a of animacoes) expect(animacaoValida(a)).toBe(true)
  })

  it('girar e oscilar: a parte parada mais as peças é a imagem inteira, peça por peça (nada some, nada em dobro)', () => {
    let conferidos = 0
    for (const tipo of TIPOS_COM_PECA_QUE_MEXE) {
      for (const versao of versoesDo(tipo)) {
        const mexe = movelQueMexe(tipo, versao)
        if (mexe === null || mexe.pecas.some((p) => p.animacao.animador === 'piscar')) continue
        if (!temTextura(tipo)) throw new Error(`${tipo} sem textura`)
        const t: TipoComTextura = tipo
        const emCamadas = montarCena(desenho(t, versao, 'parada')).partes.length + mexe.pecas.reduce((soma, _p, i) => soma + montarCena(desenho(t, versao, `peca:${i}`)).partes.length, 0)
        // A Balançando da lâmina tem a imagem só com a parte parada (o braço era só do animador): a inteira é a 1ª.
        const inteira = montarCena(desenho(t, tipo === 'laminaPendular' ? undefined : versao)).partes.length
        expect(emCamadas, `${tipo}/${versao ?? '1ª'}`).toBe(inteira)
        conferidos += 1
      }
    }
    expect(conferidos).toBeGreaterThanOrEqual(8)
  })
})

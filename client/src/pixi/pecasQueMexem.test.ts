import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { animacaoValida, pivoNoObjeto, TIPOS_COM_VAPOR_NA_TELA, TIPOS_QUE_MEXEM, type AnimacaoDoMovel } from '../lib/mobilia/animadores'
import type { TipoMobilia } from '../lib/mobilia/tipos'
import { montarCena, pintarMovel, temTextura, type DesenhoDoMovel, type TipoComTextura } from '../texturas/meioTermo/moveis'
import { G } from '../texturas/meioTermo/moveis/contexto'
import { criarPecas } from '../texturas/meioTermo/moveis/motor'
import { cenaEmTresQuartos, perfilDoTresQuartos, subidaDoPontoNaTresQuartos } from '../texturas/meioTermo/moveis/tresQuartos'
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
    expect([...TIPOS_QUE_MEXEM].sort()).toEqual([...new Set([...TIPOS_COM_PECA_QUE_MEXE, ...TIPOS_COM_VAPOR])].sort())
    expect([...TIPOS_COM_VAPOR_NA_TELA].sort()).toEqual([...TIPOS_COM_VAPOR].sort())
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
        // Também a Balançando da lâmina (29/11/2026): a imagem inteira dela, a do catálogo, tem o braço e a lâmina.
        const inteira = montarCena(desenho(t, versao)).partes.length
        expect(emCamadas, `${tipo}/${versao ?? '1ª'}`).toBe(inteira)
        conferidos += 1
      }
    }
    expect(conferidos).toBeGreaterThanOrEqual(8)
  })

  it('a sombra que a peça projeta volta: em repouso, parada + sombra + peça ficam mais perto da imagem inteira', () => {
    const medidas: string[] = []
    let melhoraram = 0
    for (const tipo of TIPOS_COM_PECA_QUE_MEXE) {
      for (const versao of versoesDo(tipo)) {
        const mexe = movelQueMexe(tipo, versao)
        if (mexe === null || mexe.pecas.some((p) => p.animacao.animador === 'piscar') || !temTextura(tipo)) continue
        const t: TipoComTextura = tipo
        const inteira = pintarMovel(desenho(t, versao), 1)
        const parada = pintarMovel(desenho(t, versao, 'parada'), 1)
        const pecasPintadas = mexe.pecas.map((_p, i) => pintarMovel(desenho(t, versao, `peca:${i}`), 1))
        const sombras = mexe.pecas.map((_p, i) => pintarMovel(desenho(t, versao, `sombra:${i}`), 1))
        const sem = diferencaDasCamadas(inteira, [parada, ...pecasPintadas])
        const com = diferencaDasCamadas(inteira, [parada, ...pecasPintadas.flatMap((peca, i) => [sombras[i], peca])])
        const rotulo = `${tipo}/${versao ?? '1ª'}`
        medidas.push(`${rotulo} ${sem.toFixed(2)} -> ${com.toFixed(2)}`)
        // A sombra é preta com alfa e só cai onde há algo embaixo da peça: nunca piora a imagem.
        expect(com, rotulo).toBeLessThanOrEqual(sem + 0.02)
        expect(sombras.every((s) => s.pixels.every((v, k) => k % 4 === 3 || v === 0)), rotulo).toBe(true)
        if (com < sem - 0.2) melhoraram += 1
      }
    }
    // A medida (diferença média de cor, 0-255, sem -> com a sombra) vai para um arquivo, se pedido.
    const arquivo: unknown = import.meta.env.MEDIDAS_DA_SOMBRA
    if (typeof arquivo === 'string' && arquivo !== '') writeFileSync(arquivo, new TextEncoder().encode(`${medidas.join('\n')}\n`))
    expect(melhoraram, medidas.join('; ')).toBeGreaterThanOrEqual(3)
    // Pinta todas as peças que mexem quatro vezes ou mais: com a máquina cheia passa dos 5 s de fábrica (30/12/2026).
  }, 30_000)

  it('vapor na 3/4: a boca sobe o mesmo que o desenho da boca sobe na imagem 3/4', () => {
    let conferidos = 0
    for (const tipo of TIPOS_COM_VAPOR) {
      for (const versao of versoesDo(tipo)) {
        const vapor = vaporDoMovel(tipo, versao)
        if (vapor === null || !temTextura(tipo)) continue
        const t: TipoComTextura = tipo
        const pv = pivoNoObjeto(vapor.animacao, vapor.escala, 2 * G, 2 * G)
        const cima = montarCena(desenho(t, versao))
        const perfil = perfilDoTresQuartos(t, 'frente')
        const tres = cenaEmTresQuartos(cima, perfil, criarPecas(7))
        // A peça de cima que cobre a boca, e ela mesma na 3/4: o quanto subiu na tela.
        const naBoca = [...cima.partes].reverse().find((p) => p.forma.d(pv.x - p.dx, pv.y - p.dy) <= 0)
        const naTres = naBoca === undefined ? undefined : tres.partes.find((q) => q.forma === naBoca.forma)
        const rotulo = `${tipo}/${versao ?? '1ª'}`
        if (naBoca === undefined || naTres === undefined) throw new Error(`${rotulo}: nada desenhado na boca`)
        const sobe = subidaDoPontoNaTresQuartos(cima, perfil, pv.x, pv.y)
        // O painel de válvulas e os canos de parede ficam rentes a ela: na 3/4 são o desenho de cima, e a boca não sobe.
        if (tipo === 'painelDeValvulas' || tipo === 'canosDeParede') expect(sobe, rotulo).toBe(0)
        else expect(sobe, rotulo).toBeGreaterThan(0)
        expect(sobe, rotulo).toBeCloseTo(naBoca.dy - naTres.dy, 6)
        conferidos += 1
      }
    }
    // Três de antes e quatro da leva de 14/12/2026: a chaminé de aço e a de tijolo, a caldeira colossal e o respiro com gás.
    // E o destilador da leva de 15/12/2026. O céu steampunk (29/12/2026) soma 24: 16 das máquinas, a junta do cano grosso e as 7 versões
    // novas das peças de antes. Os dirigíveis (30/12/2026) somam 24: as três versões dos cinco com máquina e do
    // motor avulso, e os seis destruídos, que soltam fumaça (o balão de cesto só solta nela). A base de transmissão (30/12/2026), 3: os dois
    // geradores de fora e o cano que vaza.
    // E o gêiser (30/12/2026), nas duas versões com vapor.
    // O dieselpunk (31/12/2026) soma 10: as chaminés, o motor, o turbogerador e as outras máquinas com fumaça.
    // A torre do relógio (31/12/2026), 3: a bandeira no alto, uma em cada versão.
    // O frostpunk (31/12/2026) soma 16: o gerador, a torre de calor, o tubo que vaza, a serraria, o trenó, a casa de lata, o panelão e o autômato.
    // As megaestruturas (31/12/2026) somam 4: o bafo do rosto de colosso e a fumaça da cidade que anda, a de esteiras, a de pernas e a queimada.
    expect(conferidos).toBe(95)
  })
})

type ImagemPintada = ReturnType<typeof pintarMovel>

/**
 * As camadas coladas umas sobre as outras na grade da imagem inteira (S = 1), e a diferença média de cor (0-255) para
 * ela onde as duas são opacas.
 */
function diferencaDasCamadas(inteira: ImagemPintada, camadas: readonly ImagemPintada[]): number {
  const { W, H, x0, y0 } = inteira.limites
  const cor = new Float32Array(W * H * 3)
  const alfa = new Float32Array(W * H)
  for (const c of camadas) {
    const dx = Math.round(c.limites.x0 - x0)
    const dy = Math.round(c.limites.y0 - y0)
    for (let j = 0; j < c.limites.H; j += 1) {
      const y = j + dy
      if (y < 0 || y >= H) continue
      for (let i = 0; i < c.limites.W; i += 1) {
        const x = i + dx
        const o = (j * c.limites.W + i) * 4
        const a = c.pixels[o + 3] / 255
        if (x < 0 || x >= W || a <= 0) continue
        const d = y * W + x
        for (let k = 0; k < 3; k += 1) cor[d * 3 + k] = c.pixels[o + k] * a + cor[d * 3 + k] * (1 - a)
        alfa[d] = a + alfa[d] * (1 - a)
      }
    }
  }
  let soma = 0
  let n = 0
  for (let d = 0; d < W * H; d += 1) {
    if (inteira.pixels[d * 4 + 3] < 250 || alfa[d] < 0.98) continue
    for (let k = 0; k < 3; k += 1) soma += Math.abs(cor[d * 3 + k] / alfa[d] - inteira.pixels[d * 4 + k])
    n += 3
  }
  return n === 0 ? 0 : soma / n
}

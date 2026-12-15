/**
 * R4.1, A META COM NÚMERO (`docs/planos/imersao/ROTINA-NO-PROGRAMA.md`, linha do R4): 200 perseguições com as sementes
 * 101 a 300, no forte de 4 salas com portas e paredes (`perseguicao.fixture.ts`), a Cris fugindo por robô (250 ms de
 * atraso e erro de mão) e o robô do mestre respondendo ao alcance de 5 a 15 s depois. Têm de dar 0 parede atravessada,
 * 0 guarda preso (5 s sem sair do lugar sem estar parado de propósito) e todos de volta ao posto. O teste conta e
 * falha em qualquer número diferente.
 *
 * O gráfico do movimento (posição e estado a cada 0,1 s, sem tela) vira as propriedades do segundo teste: a velocidade
 * de cada fase não passa da tabela e o "flagrou" fica parado 2 s. Com `GRAFICO_DA_PERSEGUICAO=<pasta>`, grava o CSV e o
 * SVG da semente 101 lá.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { GUARDA, graficoDoMovimento, perseguir } from './perseguicao.fixture'

// O projeto não tem `@types/node`: só o que o teste lê (o molde de `sonsDosObjetos.test.ts`).
declare const process: { env: Record<string, string | undefined> }

const SEMENTES = Array.from({ length: 200 }, (_, i) => 101 + i)

describe('o guarda que investiga: 200 perseguições (R4.1)', () => {
  const todas = SEMENTES.map((s) => perseguir(s))

  it('0 parede atravessada, 0 guarda preso, todos de volta ao posto', () => {
    const contagem = {
      comecaram: todas.filter((p) => p.comecou).length,
      paredes: todas.reduce((s, p) => s + p.paredes, 0),
      presos: todas.reduce((s, p) => s + p.presos, 0),
      naoVoltaram: todas.filter((p) => !p.voltouAoPosto).map((p) => p.semente),
    }
    const alcances = todas.reduce((s, p) => s + p.alcances, 0)
    const pegas = todas.filter((p) => p.juiz.fim === 'pega').length
    const escapadas = todas.reduce((s, p) => s + p.juiz.escapou, 0)
    const comAlarme = todas.filter((p) => p.alarme)
    console.info(`[R4.3] ${comAlarme.length} sementes com "Vai ao alarme", ${comAlarme.filter((p) => p.toques > 0).length} tocaram o sino`)
    expect(comAlarme.length).toBe(100)
    expect(comAlarme.filter((p) => p.toques > 0).length).toBeGreaterThan(0)
    console.info(`[R4.1] ${contagem.comecaram} perseguições, ${alcances} alcances, ${pegas} pegas (presa), ${escapadas} deixadas escapar; paredes ${contagem.paredes}, presos ${contagem.presos}, não voltaram ${contagem.naoVoltaram.length}`)
    expect(contagem).toEqual({ comecaram: 200, paredes: 0, presos: 0, naoVoltaram: [] })
    // O juiz: só as sementes em que o mestre prendeu acabam em "pega"; nas outras o alcance foi deixado escapar.
    for (const p of todas) {
      if (p.alcances === 0) continue
      expect(p.juiz.fim === 'pega').toBe(p.semente % 2 === 1)
    }
  })

  it('o gráfico do movimento: cada fase anda no máximo a velocidade da tabela, e o "flagrou" para 2 s', () => {
    const maior = new Map<string, number>()
    for (const p of todas) for (const [fase, v] of p.maiorVelocidade) maior.set(fase, Math.max(maior.get(fase) ?? 0, v))
    // 1 px de arredondamento por tique de 200 ms vale 0,1 casa/s.
    const folga = 0.11
    expect(maior.get('corre') ?? 0).toBeLessThanOrEqual(GUARDA.corre + folga)
    expect(maior.get('procura') ?? 0).toBeLessThanOrEqual(GUARDA.procura + folga)
    expect(maior.get('aoAlarme') ?? 0).toBeLessThanOrEqual(GUARDA.corre + folga)
    expect(maior.get('tocando') ?? 0).toBe(0)
    expect(maior.get('vaiVer') ?? 0).toBeLessThanOrEqual(2.5 + folga)
    expect(maior.get('rotina') ?? 0).toBeLessThanOrEqual(2 + folga)
    for (const fase of ['estranhou', 'flagrou', 'alcancou', 'prendeu']) expect(maior.get(fase) ?? 0).toBe(0)
    const flagrou = todas.flatMap((p) => p.flagrouParadoMs)
    expect(flagrou.length).toBeGreaterThanOrEqual(200)
    expect(Math.min(...flagrou)).toBeGreaterThanOrEqual(GUARDA.flagrouMs)
    const pasta = process.env.GRAFICO_DA_PERSEGUICAO
    if (pasta !== undefined && pasta !== '') {
      const { csv, svg } = graficoDoMovimento(perseguir(101, { grafico: true }))
      mkdirSync(pasta, { recursive: true })
      const texto = new TextEncoder()
      writeFileSync(`${pasta}/perseguicao-101.csv`, texto.encode(csv))
      writeFileSync(`${pasta}/perseguicao-101.svg`, texto.encode(svg))
    }
  })
})

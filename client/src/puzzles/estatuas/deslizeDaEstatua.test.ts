import { describe, expect, it } from 'vitest'
import { createTokenGlides, glidePosition, syncGlide } from '../../player/tokenGlide'
import { acompanharEstatuas, avancarDeslizes, criarRastroDasEstatuas, curvaDePeso, deslizeQueAFichaAcompanha, DESLIZE_DA_ESTATUA_MS, posicaoNoDeslize } from './deslizeDaEstatua'

/*
 * O DESLIZE DA ESTÁTUA NO MAPA (01/12, a sobra (a)). Vermelho antes: com o
 * deslize desligado (a estátua pulando, `acompanharEstatuas` sem começar
 * nada), os dois testes caem na primeira conta (nenhum deslize, nenhuma ficha
 * acompanhando). A linha de cada um está no PLANO dos puzzles.
 */
const GRADE = 50

describe('o deslize da estátua empurrada', () => {
  it('gráfico do movimento: amostrada a cada 0,1 s, sai da casa velha, chega na nova em <= 250 ms e nunca passa do ponto', () => {
    const rastro = criarRastroDasEstatuas()
    const animar = () => true
    acompanharEstatuas(rastro, [{ id: 'cavalo', x: 275, y: 225 }], { grade: GRADE, mapaId: 'm', agora: 0, animar })
    const comecaram = acompanharEstatuas(rastro, [{ id: 'cavalo', x: 325, y: 225 }], { grade: GRADE, mapaId: 'm', agora: 1000, animar })
    expect(comecaram).toEqual(['cavalo'])
    const deslize = rastro.deslizes.get('cavalo')
    if (deslize === undefined) throw new Error('o empurrão de uma casa deveria deslizar')

    // O gráfico pedido pela regra: a posição a cada 0,1 s, de 0 a 0,3 s.
    const grafico = [0, 100, 200, 300].map((ms) => Math.round(posicaoNoDeslize(deslize, 1000 + ms).x * 10) / 10)
    expect(grafico[0]).toBe(275)
    expect(grafico[1]).toBeGreaterThan(275)
    expect(grafico[2]).toBeGreaterThan(grafico[1])
    expect(grafico[2]).toBeLessThan(325)
    expect(grafico[3]).toBe(325)

    // Quadro a quadro (60 Hz): nunca volta, nunca passa da casa nova, e chega dentro do teto.
    let anterior = 275
    let chegouEm: number | null = null
    for (let ms = 0; ms <= 300; ms += 1000 / 60) {
      const { x, y, fim } = posicaoNoDeslize(deslize, 1000 + ms)
      expect(y).toBe(225)
      expect(x).toBeGreaterThanOrEqual(anterior)
      expect(x).toBeLessThanOrEqual(325)
      anterior = x
      if (fim && chegouEm === null) chegouEm = ms
    }
    expect(DESLIZE_DA_ESTATUA_MS).toBeLessThanOrEqual(250)
    expect(chegouEm).not.toBeNull()
    expect(chegouEm ?? Infinity).toBeLessThanOrEqual(250)
    // A curva da pedra: custa a sair (o peso) e assenta firme.
    expect(curvaDePeso(0.1)).toBeLessThan(0.1)
    expect(curvaDePeso(0.9)).toBeGreaterThan(0.95)
    // No fim, o relógio solta a estátua no lugar exato.
    expect(avancarDeslizes(rastro, 1000 + DESLIZE_DA_ESTATUA_MS)).toEqual({ emCurso: [], chegaram: ['cavalo'] })
  })

  it('só o passo de uma casa de lado desliza; a ficha que empurra (atrás) ou puxa (na frente) anda colada na pedra, sem entrar nela', () => {
    const rastro = criarRastroDasEstatuas()
    const sim = () => true
    const passo = (x: number, y: number, agora: number, animar = sim, mapaId = 'm') => acompanharEstatuas(rastro, [{ id: 'e', x, y }], { grade: GRADE, mapaId, agora, animar })
    passo(275, 225, 0)
    expect(passo(375, 225, 10), 'duas casas: o mestre a pôs lá, pula').toEqual([])
    expect(passo(425, 275, 20), 'diagonal: pula').toEqual([])
    expect(passo(475, 275, 30, () => false), 'movimento reduzido ou a mão do mestre: pula').toEqual([])
    expect(passo(525, 275, 40, sim, 'outra'), 'outra cena: pula').toEqual([])
    expect(passo(575, 275, 50, sim, 'outra'), 'já na cena nova, uma casa de lado: desliza').toEqual(['e'])

    // Empurrando para a direita: a ficha estava atrás (475) e vai para 525, colada à esquerda da estátua.
    const atras = deslizeQueAFichaAcompanha(rastro, { x: 475, y: 275 }, { x: 525, y: 275 }, GRADE)
    expect(atras).not.toBeNull()
    // Puxando para a direita: a ficha estava na frente (575) e recua para 625.
    expect(deslizeQueAFichaAcompanha(rastro, { x: 575, y: 275 }, { x: 625, y: 275 }, GRADE)).not.toBeNull()
    // Outra ficha andando ao lado, no mesmo sentido mas longe: anda do jeito de sempre.
    expect(deslizeQueAFichaAcompanha(rastro, { x: 475, y: 425 }, { x: 525, y: 425 }, GRADE)).toBeNull()

    // A ficha com a curva da pedra e o mesmo relógio: a distância até a estátua fica uma casa o caminho todo.
    const fichas = createTokenGlides()
    syncGlide(fichas, 'lara', { shown: { x: 475, y: 275 }, target: { x: 525, y: 275 }, now: 50, animate: true, curva: curvaDePeso })
    const trilha = fichas.get('lara')
    const pedra = rastro.deslizes.get('e')
    if (trilha === undefined || pedra === undefined) throw new Error('a ficha e a estátua deveriam deslizar')
    for (let ms = 0; ms <= DESLIZE_DA_ESTATUA_MS; ms += 1000 / 60) {
      const ficha = glidePosition(trilha, 50 + ms)
      const estatua = posicaoNoDeslize(pedra, 50 + ms)
      expect(estatua.x - ficha.x).toBeCloseTo(GRADE, 6)
    }

    // Emenda: um segundo empurrão no meio do deslize parte de onde a estátua está desenhada, sem voltar.
    const meio = posicaoNoDeslize(pedra, 50 + 120)
    expect(passo(625, 275, 50 + 120, sim, 'outra')).toEqual(['e'])
    expect(rastro.deslizes.get('e')?.de.x).toBeCloseTo(meio.x, 6)
    expect(rastro.deslizes.get('e')?.linear, 'a emenda segue em velocidade constante, sem frear e arrancar').toBe(true)
  })
})

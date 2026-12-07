import { describe, expect, it } from 'vitest'
import { acasoDaRolagem } from './acaso'
import { cenaDe } from './camera'
import { LADOS_DOS_DADOS, leiturasDosDados, planoDosValores } from './corpos'
import { criarArremesso, legibilidade, posesDoArremesso } from './lance'
import { qAngulo } from './vetores'

// Porte da provaDeFaces do protótipo (docs/design/dado-de-teste/medir-dados.cjs:56-100), sem navegador:
// o 3D só ENCENA o valor que veio do host, então a face de cima na pose final tem de ser esse valor.
const SEMENTES = 120
const CENA = cenaDe(720, 320, 1)
/** O número de pé para quem olha a mesa: até 8° de inclinação na tela (o critério aprovado no protótipo). */
const DESVIO_MAXIMO_EM_GRAUS = 8

describe('dados 3D: a face de cima na pose final é o valor que veio do host', () => {
  it.each(LADOS_DOS_DADOS)('d%i em 120 sementes: número certo, de frente, em pé e parado', (lados) => {
    const falhas: string[] = []
    for (let semente = 0; semente < SEMENTES; semente += 1) {
      const valor = 1 + (semente % lados)
      // O d20 também passa pela mesa do teste contra CD (um dado só, à esquerda do meio).
      const modo = lados === 20 && semente % 2 === 0 ? 'teste' : 'livre'
      const plano = planoDosValores([{ lados, valor }])
      const A = criarArremesso({ corpos: plano.corpos, grupos: plano.grupos, acaso: acasoDaRolagem(semente, 0), cena: CENA, modo, de: null, reduzido: false })
      const fim = posesDoArremesso(A, A.T)
      const lido = leiturasDosDados(plano, fim)[0]
      if (lido !== valor) falhas.push(`d${lados} valor ${valor} semente ${semente}: mostrou ${lido}`)
      for (const l of legibilidade(A, fim)) {
        if (l.nitidez < 1) falhas.push(`d${lados} valor ${valor} semente ${semente}: número de lado (nitidez ${l.nitidez.toFixed(2)})`)
        if (Math.abs(l.desvioGraus) > DESVIO_MAXIMO_EM_GRAUS) falhas.push(`d${lados} valor ${valor} semente ${semente}: número tombado ${l.desvioGraus.toFixed(1)}°`)
      }
      const depois = posesDoArremesso(A, A.T + 0.5)
      fim.forEach((p, i) => {
        const andou = Math.hypot(depois[i].pos[0] - p.pos[0], depois[i].pos[1] - p.pos[1], depois[i].pos[2] - p.pos[2])
        if (andou > 1e-9 || qAngulo(depois[i].q, p.q) > 1e-3) falhas.push(`d${lados} valor ${valor} semente ${semente}: mexeu depois de assentar`)
      })
    }
    expect(falhas).toEqual([])
  })
})

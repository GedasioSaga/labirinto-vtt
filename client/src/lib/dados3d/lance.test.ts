import { describe, expect, it } from 'vitest'
import { acasoDaRolagem } from './acaso'
import { cenaDe } from './camera'
import { leiturasDosDados, planoDosValores, type DadoPedido } from './corpos'
import { criarArremesso, posesDoArremesso } from './lance'

// D-8 do plano (tmp/dado-de-teste/plano.md, seção 7): o arremesso cabe em 0,95-1,15 s, para o efeito 'teste'
// inteiro ficar em 1,5 s na fila serial do Palco. A folga entre dados é a do protótipo aprovado.
const CENA = cenaDe(720, 320, 1)
const SEMENTES = 40
const PASSO = 1 / 240
const T_MINIMO = 0.95
const T_MAXIMO = 1.15
/** Rolando, a separação aceita 0,94 da soma dos raios de contato (o critério medido no protótipo). */
const RAZAO_MINIMA_ROLANDO = 0.94

function dozeCorpos(semente: number): DadoPedido[] {
  const d6 = Array.from({ length: 8 }, (_, i): DadoPedido => ({ lados: 6, valor: 1 + ((semente + i * 5) % 6) }))
  return [...d6, { lados: 100, valor: 1 + ((semente * 37) % 100) }, { lados: 4, valor: 1 + (semente % 4) }, { lados: 8, valor: 1 + ((semente * 3) % 8) }]
}

describe('dados 3D: o arremesso de vários dados', () => {
  it('8d6 + 1d100 + 1d4 + 1d8 (12 corpos) e o d20 do teste assentam entre 0,95 e 1,15 s, sem um dado atravessar o outro', () => {
    const falhas: string[] = []
    let tMin = Infinity
    let tMax = 0
    let menorRazaoRolando = Infinity
    let menorRazaoParado = Infinity
    for (let semente = 0; semente < SEMENTES; semente += 1) {
      const dados = dozeCorpos(semente)
      const plano = planoDosValores(dados)
      if (plano.corpos.length !== 12) falhas.push(`semente ${semente}: ${plano.corpos.length} corpos`)
      const A = criarArremesso({ corpos: plano.corpos, grupos: plano.grupos, acaso: acasoDaRolagem(semente, 0), cena: CENA, modo: 'livre', de: null, reduzido: false })
      tMin = Math.min(tMin, A.T)
      tMax = Math.max(tMax, A.T)
      const lidos = leiturasDosDados(plano, posesDoArremesso(A, A.T))
      if (lidos.join(',') !== dados.map((d) => d.valor).join(',')) falhas.push(`semente ${semente}: mostrou ${lidos.join(',')}`)
      for (let t = 0; t <= A.T + 1e-9; t += PASSO) {
        const poses = posesDoArremesso(A, Math.min(t, A.T))
        const parado = t + PASSO > A.T
        for (let i = 0; i < poses.length; i += 1) {
          for (let j = i + 1; j < poses.length; j += 1) {
            const contato = (A.corpos[i].solido.contato + A.corpos[j].solido.contato) * A.escala
            const razao = Math.hypot(poses[j].pos[0] - poses[i].pos[0], poses[j].pos[2] - poses[i].pos[2]) / contato
            menorRazaoRolando = Math.min(menorRazaoRolando, razao)
            if (parado) menorRazaoParado = Math.min(menorRazaoParado, razao)
          }
        }
      }
      const teste = planoDosValores([{ lados: 20, valor: 1 + (semente % 20) }])
      const B = criarArremesso({ corpos: teste.corpos, grupos: teste.grupos, acaso: acasoDaRolagem(semente, 0), cena: CENA, modo: 'teste', de: null, reduzido: false })
      tMin = Math.min(tMin, B.T)
      tMax = Math.max(tMax, B.T)
    }
    expect(falhas).toEqual([])
    expect(tMin).toBeGreaterThanOrEqual(T_MINIMO)
    expect(tMax).toBeLessThanOrEqual(T_MAXIMO)
    expect(menorRazaoRolando).toBeGreaterThanOrEqual(RAZAO_MINIMA_ROLANDO)
    // Parados, nenhum par fica mais perto que a soma dos raios de contato.
    expect(menorRazaoParado).toBeGreaterThanOrEqual(1)
  })

  it('20 valores: 12 corpos na mesa e 8 de fora; o d100 conta 2 corpos (dezena e unidade)', () => {
    const vinte = planoDosValores(Array.from({ length: 20 }, (_, i): DadoPedido => ({ lados: 6, valor: 1 + (i % 6) })))
    expect([vinte.corpos.length, vinte.visiveis.length, vinte.ocultos.length]).toEqual([12, 12, 8])
    const centenas = planoDosValores(Array.from({ length: 7 }, (): DadoPedido => ({ lados: 100, valor: 100 })))
    expect([centenas.corpos.length, centenas.visiveis.length, centenas.ocultos.length]).toEqual([12, 6, 1])
    expect(centenas.corpos.slice(0, 2).map((c) => `${c.solido.tipo}:${c.alvo}`)).toEqual(['d100-dezena:0', 'd10:0'])
  })
})

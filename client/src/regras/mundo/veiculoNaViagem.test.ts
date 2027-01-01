/**
 * VIAJAR COM O QUE JÁ É FICHA: o navio longe do mar não sai, e a frase diz por quê; o dirigível passa por cima; a carroça dá a volta na serra; a
 * velocidade que o mestre escreve muda os dias. Planejar não muda a cena, e o que vai para o mapa não leva a ficha. Mutações que deixam vermelho:
 * `porQueNaoVai` sem olhar quem está longe; `kmDoPlano` sem o veículo; `veiculoNoMapa` devolver o transporte inteiro.
 */
import { expect, it } from 'vitest'
import type { MundoDaCena } from '../../types/mapa/mundo'
import { GROSSA, celula } from './base'
import { acharCaminho, porQueNaoVai } from './caminhos'
import { deFabrica } from './escolhas'
import { lerMundoDaCena } from './leitura'
import { fazerMundo } from './mundo'
import { comTransporte, kmDoVeiculo, modoDoVeiculo, rumoDe, veiculoNoMapa } from './veiculoNaViagem'
import { andarNoMundo, kmDoPlano, planoDe } from './viagem'

it('cada veículo vai pelo caminho dele, no ritmo que o mestre põe, e a frase diz por que não dá', { timeout: 60_000 }, () => {
  const m = fazerMundo({ semente: 20265, escolhas: deFabrica() }), { w, passo } = GROSSA, capital = m.lugares.find((l) => l.tipo === 'capital')
  if (!capital) throw new Error('este mundo devia ter capital')
  const onde = (k: number) => ({ x: (k % w + 0.5) * passo, y: (Math.floor(k / w) + 0.5) * passo })
  // A terra da capital, no ponto mais longe do mar.
  const aTerra = m.ilha[celula(GROSSA, capital.x, capital.y)]
  let seco = celula(GROSSA, capital.x, capital.y)
  for (let k = 0; k < m.terra.length; k += 1) if (m.ilha[k] === aTerra && !m.lago[k] && m.terra[k] > m.terra[seco]) seco = k
  const dentro = onde(seco), noMar = onde(m.terra.findIndex((v, k) => v === 0 && m.mar[k] > 20))
  expect(acharCaminho(m, m, dentro, noMar, 'navio')).toBeNull()
  expect(porQueNaoVai(m, dentro, noMar, 'navio')).toBe('O navio precisa de água: o grupo está longe do mar.')
  expect(porQueNaoVai(m, noMar, dentro, 'navio')).toBe('Esse destino fica longe do mar.')
  expect(porQueNaoVai(m, dentro, noMar, 'pe')).toBe('Por terra não há caminho: esse destino fica no meio da água.')

  const cena: MundoDaCena = { semente: 20265, escolhas: deFabrica(), estilo: 'ilustrado', pele: 7 }, antes = JSON.stringify(cena)
  const achados = { pe: acharCaminho(m, m, capital, dentro, 'pe'), carroca: acharCaminho(m, m, capital, dentro, 'carroca'), dirigivel: acharCaminho(m, m, capital, dentro, 'dirigivel') }
  const serraEm = (pts: Float32Array | null): number => { let s = 0; for (let i = 0; pts && i < pts.length; i += 2) s = Math.max(s, m.serra[Math.floor(pts[i + 1] / passo) * w + Math.floor(pts[i] / passo)]); return s }
  expect(serraEm(achados.carroca)).toBeLessThanOrEqual(serraEm(achados.pe))
  const plano = planoDe(m.km, { ...dentro }, achados, 'navio')
  if (!plano) throw new Error('devia haver caminho')
  expect(plano.modo).toBe('pe')

  const nave = { ficha: 'f-nave', nome: 'Gaivota', peca: 'dirigivelDeCarga' } as const, comNave = { ...plano, modo: 'dirigivel' as const, veiculo: nave } // as const: a peça e o modo são literais do tipo
  const dias = (c: MundoDaCena): number => andarNoMundo(c, m.km, comNave)?.dias ?? 0
  expect([kmDoPlano(cena, comNave), kmDoPlano(cena, comNave, 'pe'), kmDoVeiculo(cena, 'navio', { ficha: 'outra', nome: '' })]).toEqual([300, 32, 170])
  expect(dias({ ...cena, ritmoDosVeiculos: { 'f-nave': 600 } })).toBeCloseTo(dias(cena) / 2, 5)
  expect(JSON.stringify(cena)).toBe(antes)

  expect([modoDoVeiculo({}), modoDoVeiculo({ veiculo: { lugares: 4, soNaAgua: true } })]).toEqual(['carroca', 'navio'])
  expect([rumoDe(0, -1), rumoDe(1, 0), rumoDe(0, 1), rumoDe(-1, 0)]).toEqual([0, 90, 180, 270])
  const levada = comTransporte(cena, { ficha: 'f-nave', modo: 'dirigivel', arte: 'data:image/webp;base64,AAAA', frente: 90, rumo: 45, voa: true, escondido: true })
  expect(veiculoNoMapa(levada)).toEqual({ arte: 'data:image/webp;base64,AAAA', frente: 90, rumo: 45, voa: true })
  expect(veiculoNoMapa({ ...levada, semVeiculo: true })).toBeNull()
  expect(lerMundoDaCena(JSON.parse(JSON.stringify(levada)))).toMatchObject({ transporte: levada.transporte })
})

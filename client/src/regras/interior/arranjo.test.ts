import { describe, expect, it } from 'vitest'
import { arranjar, type Arranjo } from './arranjo'
import { faixaLivre } from './faixaLivre'
import { BIT_DO_LADO, cantosDoObjeto, doMundoAoQuadro, LADOS, noPoligono, vizinha, type GradeDaSala, gradeDaSala } from './gradeDaSala'
import type { ModeloDeInterior } from './modelos'
import { formaDeL, retangulo, salaDeProva, salaSorteada, type SalaDeProva } from './salasDeProva.fixture'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'

/*
 * Os 2 testes da I1 (PARTE-4): "nunca bloqueia porta" (200 sementes) e "cabe de 3x3 a 20x20". A conferência aqui não
 * usa o estado do arranjo: lê os móveis como vão ao mapa (centro, giro e pegada em px) e refaz as casas que eles
 * cobrem.
 */

const QUARTO: ModeloDeInterior = {
  id: 'quarto-de-teste',
  nome: 'Quarto',
  epoca: 'ambas',
  principal: 'cama',
  pecas: [
    {
      id: 'cama',
      papel: 'cama',
      onde: { em: 'parede', porta: 'longe' },
      quantas: { min: 1, max: 2, porCasas: 20 },
      obrigatoria: true,
      candidatos: [{ tipo: 'catre' }, { tipo: 'camaDeCasal', padroes: ['rico'] }, { tipo: 'camaDeTrapos', padroes: ['pobre'] }],
    },
    { id: 'criado', papel: 'guarda', onde: { em: 'junto', de: 'cama', lado: 'leste' }, quantas: { min: 0, max: 1 }, obrigatoria: false, candidatos: [{ tipo: 'criadoMudo' }] },
    { id: 'armario', papel: 'armario', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 9 }, obrigatoria: false, candidatos: [{ tipo: 'guardaRoupa' }] },
    { id: 'bau', papel: 'guarda', onde: { em: 'canto' }, quantas: { min: 0, max: 1, porCasas: 12 }, obrigatoria: false, candidatos: [{ tipo: 'bau' }] },
    { id: 'tapete', papel: 'enfeite', onde: { em: 'meio' }, quantas: { min: 0, max: 1, porCasas: 16 }, obrigatoria: false, candidatos: [{ tipo: 'tapete' }] },
  ],
}

const TAVERNA: ModeloDeInterior = {
  id: 'taverna-de-teste',
  nome: 'Taverna',
  epoca: 'ambas',
  principal: 'balcao',
  pecas: [
    { id: 'balcao', papel: 'balcao', onde: { em: 'parede', porta: 'longe' }, quantas: { min: 1, max: 1 }, obrigatoria: true, candidatos: [{ tipo: 'balcaoDeTaverna' }, { tipo: 'balcao' }] },
    { id: 'barris', papel: 'guarda', onde: { em: 'junto', de: 'balcao', lado: 'norte' }, quantas: { min: 0, max: 3, porCasas: 15 }, obrigatoria: false, candidatos: [{ tipo: 'barril' }] },
    {
      id: 'mesas',
      papel: 'mesaComCadeiras',
      onde: { em: 'meio' },
      quantas: { min: 1, max: 6, porCasas: 14 },
      obrigatoria: false,
      candidatos: [{ tipo: 'mesa' }, { tipo: 'mesaRedonda' }, { tipo: 'mesaQuadrada' }],
      cadeiras: { candidatos: [{ tipo: 'cadeira' }, { tipo: 'banqueta' }], min: 2, max: 4 },
    },
    { id: 'lareira', papel: 'fogo', onde: { em: 'parede' }, quantas: { min: 0, max: 1, porCasas: 30 }, obrigatoria: false, candidatos: [{ tipo: 'lareira' }] },
  ],
}

const TEMPLO: ModeloDeInterior = {
  id: 'templo-de-teste',
  nome: 'Templo',
  epoca: 'ambas',
  principal: 'altar',
  pecas: [
    { id: 'altar', papel: 'altar', onde: { em: 'parede', porta: 'longe' }, quantas: { min: 1, max: 1 }, obrigatoria: true, candidatos: [{ tipo: 'altar' }] },
    { id: 'bancos', papel: 'assento', onde: { em: 'fileira' }, quantas: { min: 2, max: 8, porCasas: 6 }, obrigatoria: false, candidatos: [{ tipo: 'bancosDeCapela' }, { tipo: 'bancoCorrido' }] },
    { id: 'velas', papel: 'enfeite', onde: { em: 'junto', de: 'altar' }, quantas: { min: 0, max: 2 }, obrigatoria: false, candidatos: [{ tipo: 'velasEOferendas' }] },
  ],
}

const MODELOS_DE_TESTE: readonly ModeloDeInterior[] = [QUARTO, TAVERNA, TEMPLO]

/** As casas que o móvel cobre (a pegada encolhida 1 px, no quadro da grade). */
function casasDoMovel(g: GradeDaSala, p: Arranjo['pecas'][number]): number[] {
  const cantos = cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }, 1).map((c) => doMundoAoQuadro(g.quadro, c))
  const xs = cantos.map((c) => (c.x - g.quadro.origem.x) / g.lado)
  const ys = cantos.map((c) => (c.y - g.quadro.origem.y) / g.lado)
  const out: number[] = []
  for (let l = Math.floor(Math.min(...ys)); l <= Math.floor(Math.max(...ys)); l += 1) {
    for (let c = Math.floor(Math.min(...xs)); c <= Math.floor(Math.max(...xs)); c += 1) out.push(l < 0 || c < 0 || c >= g.colunas || l >= g.linhas ? -1 : l * g.colunas + c)
  }
  return out
}

interface Defeitos {
  fora: number
  sobreposta: number
  naFaixa: number
  portaSemCaminho: number
  semChegada: number
}

/** Confere um arranjo pelos móveis que saem dele. */
function conferir(sala: SalaDeProva, modelo: ModeloDeInterior, arranjo: Arranjo): Defeitos {
  const g = gradeDaSala(sala.mapa, sala.salaId)
  if (g === null) throw new Error(`sem grade: ${sala.nome}`)
  const poligono = sala.mapa.regions[0].points
  const faixa = faixaLivre(g)
  const d: Defeitos = { fora: 0, sobreposta: 0, naFaixa: 0, portaSemCaminho: 0, semChegada: 0 }
  const dono = new Int32Array(g.dentro.length).fill(-1)
  const casasDe: number[][] = []
  arranjo.pecas.forEach((p, k) => {
    const casas = casasDoMovel(g, p)
    casasDe.push(casas)
    const cantos = cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }, 1)
    if (casas.includes(-1) || !cantos.every((c) => noPoligono(c, poligono))) d.fora += 1
    if (ehMovelDoChao(p.tipo)) return
    for (const i of casas) {
      if (i < 0) continue
      if (g.dentro[i] === 0) d.fora += 1
      if (dono[i] >= 0) d.sobreposta += 1
      dono[i] = k
      if (faixa.reservada[i] === 1) d.naFaixa += 1
    }
  })
  const bloqueada = new Uint8Array(g.dentro.length)
  for (let i = 0; i < bloqueada.length; i += 1) bloqueada[i] = dono[i] >= 0 || g.ocupada[i] === 1 ? 1 : 0
  const alcancada = new Uint8Array(g.dentro.length)
  const fila = [g.portas[0].ancora].filter((i) => bloqueada[i] === 0)
  for (const i of fila) alcancada[i] = 1
  for (let k = 0; k < fila.length; k += 1) {
    const i = fila[k]
    for (const lado of LADOS) {
      const j = vizinha(g, i, lado)
      if (j < 0 || (g.barra[i] & BIT_DO_LADO[lado]) !== 0 || g.dentro[j] === 0 || bloqueada[j] === 1 || alcancada[j] === 1) continue
      alcancada[j] = 1
      fila.push(j)
    }
  }
  for (const porta of g.portas) if (alcancada[porta.ancora] === 0) d.portaSemCaminho += 1
  arranjo.pecas.forEach((p, k) => {
    const papel = modelo.pecas.find((x) => x.id === p.peca.split(':')[0])?.papel
    // A mesa se usa pelas cadeiras em volta: quem precisa de chegada é a cadeira (o id dela termina em ':cadeira').
    const mesaCercada = papel === 'mesaComCadeiras' && !p.peca.endsWith(':cadeira')
    if (ehMovelDoChao(p.tipo) || papel === 'enfeite' || mesaCercada) return
    const chega = casasDe[k].some((i) => i >= 0 && LADOS.some((lado) => {
      const j = vizinha(g, i, lado)
      return j >= 0 && (g.barra[i] & BIT_DO_LADO[lado]) === 0 && alcancada[j] === 1
    }))
    if (!chega) d.semChegada += 1
  })
  return d
}

describe('arranjo dos interiores (I1)', () => {
  it('teste 1, nunca bloqueia porta: 200 sementes, 3 modelos, salas de 3x3 a 20x20 e em L, de 1 a 4 portas', () => {
    const total: Defeitos = { fora: 0, sobreposta: 0, naFaixa: 0, portaSemCaminho: 0, semChegada: 0 }
    const exemplos: string[] = []
    let pecas = 0
    for (let semente = 1; semente <= 200; semente += 1) {
      const sala = salaSorteada(semente)
      const g = gradeDaSala(sala.mapa, sala.salaId)
      expect(g, sala.nome).not.toBeNull()
      if (g === null) continue
      for (const modelo of MODELOS_DE_TESTE) {
        const arranjo = arranjar(g, modelo, { semente })
        pecas += arranjo.pecas.length
        const d = conferir(sala, modelo, arranjo)
        for (const chave of Object.keys(total) as (keyof Defeitos)[]) total[chave] += d[chave]
        if (Object.values(d).some((v) => v > 0) && exemplos.length < 5) exemplos.push(`${modelo.nome} na ${sala.nome}, semente ${semente}: ${JSON.stringify(d)}`)
      }
    }
    expect(exemplos).toEqual([])
    expect(total).toEqual({ fora: 0, sobreposta: 0, naFaixa: 0, portaSemCaminho: 0, semChegada: 0 })
    expect(pecas).toBeGreaterThan(200 * 3 * 2)
  })

  it('teste 2, cabe de 3x3 a 20x20: a principal sai ou é nomeada em faltou; mesma semente, mesmo arranjo; 20x20 em até 50 ms', () => {
    const salas = [
      salaDeProva({ nome: '3x3', pontos: retangulo(3, 3), portas: [{ aresta: 2, casa: 1 }] }),
      salaDeProva({ nome: '4x3', pontos: retangulo(4, 3), portas: [{ aresta: 2, casa: 1 }] }),
      salaDeProva({ nome: '6x5', pontos: retangulo(6, 5), portas: [{ aresta: 2, casa: 2 }] }),
      salaDeProva({ nome: 'L 8x7', pontos: formaDeL(8, 7), portas: [{ aresta: 5, casa: 3 }, { aresta: 3, casa: 1 }] }),
      salaDeProva({ nome: '20x20', pontos: retangulo(20, 20), portas: [{ aresta: 2, casa: 9 }, { aresta: 1, casa: 4 }] }),
    ]
    for (const sala of salas) {
      const g = gradeDaSala(sala.mapa, sala.salaId)
      if (g === null) throw new Error(sala.nome)
      for (const modelo of MODELOS_DE_TESTE) {
        const a = arranjar(g, modelo, { semente: 7 })
        const temPrincipal = a.pecas.some((p) => p.peca === modelo.principal) || a.faltou.some((f) => f.peca === modelo.principal)
        expect(temPrincipal, `${modelo.nome} na ${sala.nome}`).toBe(true)
        expect(arranjar(g, modelo, { semente: 7 })).toEqual(a)
      }
    }
    const grande = salas[4]
    const tempos: number[] = []
    for (let k = 0; k < 6; k += 1) {
      for (const modelo of MODELOS_DE_TESTE) {
        const t0 = performance.now()
        const g = gradeDaSala(grande.mapa, grande.salaId)
        if (g !== null) arranjar(g, modelo, { semente: k + 1 })
        if (k > 0) tempos.push(performance.now() - t0)
      }
    }
    tempos.sort((x, y) => x - y)
    const mediana = tempos[Math.floor(tempos.length / 2)]
    console.info(`20x20: mediana ${mediana.toFixed(1)} ms, pior ${tempos[tempos.length - 1].toFixed(1)} ms`)
    expect(mediana).toBeLessThanOrEqual(50)
  })
})

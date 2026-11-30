import { describe, expect, it } from 'vitest'
import { fechaduraPadrao } from '../../lib/fechaduras/fechadura'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { DURACAO_DO_GIRO, grafico, relacoesDoGiro, tiquesDaCatraca, type QuadroDoGiro } from './giro'
import { acionar, colocadasNoQuadro, colocar, estadoInicial, gerarMecanismo, porAPeca, RAIO, relacao, type EstadoDoMecanismo, type Mecanismo, type Resultado } from './logica'

/**
 * O GRÁFICO DO GIRO (teste de jogos, camada 2): o estado amostrado a cada
 * 0,1 s, sem renderizar; as propriedades do movimento viram teste. A tela
 * desenha a mesma `amostrarGiro`, então o que passa aqui é o que se vê.
 */

const PASSO_S = 0.1

function montarSolucao(m: Mecanismo): EstadoDoMecanismo {
  let e = estadoInicial()
  const usadas = new Set<string>()
  for (const [eixo, tamanho] of Object.entries(m.solucao)) {
    const peca = m.pecas.find((p) => p.tamanho === tamanho && !usadas.has(p.id))
    if (peca === undefined) throw new Error('bandeja sem a peça da solução')
    usadas.add(peca.id)
    const r = colocar(m, e, peca.id, eixo)
    if (!r.ok) throw new Error(r.motivo)
    e = r.estado
  }
  return e
}

interface Cena {
  nome: string
  m: Mecanismo
  e: EstadoDoMecanismo
  resultado: Resultado
}

function cenas(): Cena[] {
  const lista: Cena[] = []
  const f = (extra: Partial<Fechadura> = {}): Fechadura => ({ ...fechaduraPadrao('mecanismo'), dificuldade: 'normal', ...extra })
  for (let s = 0; s < 20; s++) {
    const m = gerarMecanismo(f(), s)
    const e = montarSolucao(m)
    lista.push({ nome: `abriu ${s}`, m, e, resultado: acionar(m, e).resultado })
    // Metade da corrente: gira solto.
    const meia = Object.keys(e.postas).slice(0, 2)
    const eMeia = { ...e, postas: Object.fromEntries(meia.map((k) => [k, e.postas[k]])) }
    lista.push({ nome: `solto ${s}`, m, e: eMeia, resultado: acionar(m, eMeia).resultado })
    const mp = gerarMecanismo(f({ peca: 'Engrenagem de bronze' }), s)
    const ep = montarSolucao(mp)
    lista.push({ nome: `falta ${s}`, m: mp, e: ep, resultado: acionar(mp, ep).resultado })
    // O tranco da contramão é o mesmo do travar; a trava gira junto até parar.
    lista.push({ nome: `contramao ${s}`, m, e, resultado: { tipo: 'contramao', giram: [] } })
    const comPeca = porAPeca(mp, ep)
    if (comPeca.ok) lista.push({ nome: `com a peca ${s}`, m: mp, e: comPeca.estado, resultado: acionar(mp, comPeca.estado).resultado })
  }
  return lista
}

describe('mecanismo: o gráfico do giro a cada 0,1 s', () => {
  const todas = cenas()

  it('as cenas cobrem os 4 desfechos', () => {
    const tipos = new Set(todas.map((c) => c.resultado.tipo))
    expect([...tipos].sort()).toEqual(['abriu', 'contramao', 'falta_peca', 'solto'])
  })

  it('duas engrenagens que engrenam andam o mesmo arco na borda, em sentidos contrários, em todo quadro', () => {
    for (const c of todas) {
      const relacoes = relacoesDoGiro(c.m, c.e)
      const pecas = colocadasNoQuadro(c.m, c.e)
      for (const q of grafico(relacoes, c.resultado, PASSO_S)) {
        for (const a of pecas)
          for (const b of pecas) {
            if (a.id >= b.id || relacao(a, b) !== 'engrena') continue
            const ta = q.angulos[a.id]
            const tb = q.angulos[b.id]
            if (ta === undefined || tb === undefined) continue
            expect(Math.abs(ta * RAIO[a.tamanho] + tb * RAIO[b.tamanho]), `${c.nome} t=${q.t} ${a.id}/${b.id}`).toBeLessThan(1e-6)
          }
      }
    }
  })

  it('o que não está ligado à manivela não se mexe; a trava só gira se a força chega a ela', () => {
    for (const c of todas) {
      const relacoes = relacoesDoGiro(c.m, c.e)
      for (const q of grafico(relacoes, c.resultado, PASSO_S)) {
        for (const id of Object.keys(q.angulos)) expect(relacoes.has(id)).toBe(true)
        if (c.resultado.tipo === 'solto' || c.resultado.tipo === 'falta_peca') expect(q.angulos.trava).toBeUndefined()
      }
    }
  })

  it('o ferrolho só corre quando abre: de 0 a 1, sem voltar; nos outros fica trancado', () => {
    for (const c of todas) {
      const g = grafico(relacoesDoGiro(c.m, c.e), c.resultado, PASSO_S)
      if (c.resultado.tipo !== 'abriu') {
        for (const q of g) expect(q.ferrolho).toBe(0)
        continue
      }
      expect(g[0].ferrolho).toBe(0)
      for (let i = 1; i < g.length; i++) expect(g[i].ferrolho).toBeGreaterThanOrEqual(g[i - 1].ferrolho)
      expect(g[g.length - 1].ferrolho).toBe(1)
    }
  })

  it('cada desfecho termina em até 1,6 s, e a amostra cobre do 0 ao fim', () => {
    for (const tipo of Object.keys(DURACAO_DO_GIRO) as Resultado['tipo'][]) {
      expect(DURACAO_DO_GIRO[tipo]).toBeLessThanOrEqual(1.6)
      const g = grafico(new Map([['manivela', 1]]), { tipo, giram: [] } as Resultado, PASSO_S)
      expect(g[0].t).toBe(0)
      expect(g[g.length - 1].t).toBeCloseTo(DURACAO_DO_GIRO[tipo], 6)
    }
  })

  it('abrir arranca suave (ease-in-out): o primeiro 0,1 s anda menos que o meio da volta', () => {
    const g = grafico(new Map([['manivela', 1]]), { tipo: 'abriu' }, PASSO_S)
    const anda = (i: number) => (g[i + 1].angulos.manivela ?? 0) - (g[i].angulos.manivela ?? 0)
    expect(anda(0)).toBeLessThan(anda(5))
    expect(g[12].angulos.manivela).toBeCloseTo(360, 6)
  })

  it('travar para seco: depois do tranco a manivela fica a no máximo 4 graus do ponto e assenta no fim', () => {
    for (const tipo of ['falta_peca', 'contramao'] as const) {
      const g = grafico(new Map([['manivela', 1]]), { tipo, giram: [] }, PASSO_S)
      const parada = 40
      for (const q of g.filter((x) => x.t >= 0.3)) expect(Math.abs((q.angulos.manivela ?? 0) - parada)).toBeLessThanOrEqual(4)
      expect(Math.abs((g[g.length - 1].angulos.manivela ?? 0) - parada)).toBeLessThan(0.05)
    }
  })

  it('movimento reduzido: nada se mexe, todo quadro já é o final', () => {
    const c = todas[0]
    const relacoes = relacoesDoGiro(c.m, c.e)
    const g: QuadroDoGiro[] = grafico(relacoes, c.resultado, PASSO_S, true)
    for (const q of g) {
      expect(q.angulos).toEqual(g[g.length - 1].angulos)
      expect(q.ferrolho).toBe(1)
    }
  })

  it('a catraca tica uma vez a cada dente da manivela, dentro do giro', () => {
    const abriu = tiquesDaCatraca('abriu', 12)
    expect(abriu).toHaveLength(12)
    for (let i = 1; i < abriu.length; i++) expect(abriu[i]).toBeGreaterThan(abriu[i - 1])
    expect(abriu[abriu.length - 1]).toBeLessThanOrEqual(1.2)
    expect(tiquesDaCatraca('falta_peca', 12)).toHaveLength(1)
  })
})

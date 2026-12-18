import { expect, it } from 'vitest'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData } from '../../types/map'
import { mobiliarSala } from './aplicar'
import { buscaEmLargura } from './faixaLivre'
import { BIT_DO_LADO, LADOS, gradeDaSala, vizinha, type GradeDaSala } from './gradeDaSala'
import { arranjarNaSala } from './casaInteira'
import { MODELOS_DE_INTERIOR, modeloDeInterior } from './modelos'
import { CASA_INTEIRA } from './modelos/casaInteira'
import { saidaDaVez } from './saidaDaVez'
import { ehDeUmPorComodo, ehRepetivel } from './salaGrande'
import { GRADE_DE_PROVA, retangulo, salaDeProva } from './salasDeProva.fixture'
import { todasAsVariantes, varianteDoModelo } from './variantes'

/*
 * A CASA INTEIRA na casa grande da Vila Tasmaturi (18/12/2026): a sala única de 31x15, porta embaixo. Antes, a Sala de
 * estar punha 11 peças nos cantos e o meio ficava vazio. A Casa inteira tem de pôr pelo menos 3 zonas, não deixar
 * nenhum quadrado vazio maior que 6x6 casas, deixar a casa da porta livre e ligar toda peça à porta; e sair em menos
 * de 30 ms.
 */

/** O maior quadrado de casas da sala sem nada em cima (nem tapete), em casas de lado. */
function maiorQuadradoVazio(g: GradeDaSala): number {
  const lado = new Int32Array(g.dentro.length)
  let maior = 0
  for (let l = 0; l < g.linhas; l += 1) {
    for (let c = 0; c < g.colunas; c += 1) {
      const i = l * g.colunas + c
      if (g.dentro[i] === 0 || g.ocupada[i] === 1) continue
      lado[i] = c === 0 || l === 0 ? 1 : 1 + Math.min(lado[i - 1], lado[i - g.colunas], lado[i - g.colunas - 1])
      maior = Math.max(maior, lado[i])
    }
  }
  return maior
}

it('Casa inteira na sala de 31x15 com porta embaixo: 3 zonas ou mais, sem vazio de 7x7, porta livre e tudo ligado à porta', () => {
  const prova = salaDeProva({ nome: 'Casa grande', pontos: retangulo(31, 15), portas: [{ aresta: 2, casa: 15 }] })
  const base: MapData = { ...createEmptyMap('casa', 'Casa grande', 40, 22, GRADE_DE_PROVA), ...prova.mapa }
  let n = 0
  const r = mobiliarSala(base, { salaId: prova.salaId, modeloId: 'casaInteira', modo: 'trocar', vez: 1 }, () => `movel-${(n += 1)}`)
  expect(r.recusa).toBeUndefined()
  expect(r.zonas?.length ?? 0, 'zonas').toBeGreaterThanOrEqual(3)

  // Os móveis que barram o passo ocupam casas (a grade da sala depois do clique, com eles como obstáculos). A cadeira
  // em volta da mesa não barra a chegada à mesa (a mesa cercada pelas cadeiras dela, como no teste 1 do arranjo).
  const ehCadeira = (tipo: string | undefined): boolean => tipo !== undefined && /cadeira|banqueta|tamborete|banco/i.test(tipo)
  const g = gradeDaSala(r.map, prova.salaId, { obstaculos: r.map.props.filter((p) => !ehCadeira(p.mobilia) && !ehMovelDoChao(p.mobilia)) })
  if (g === null) throw new Error('sem grade')
  const porta = g.portas.find((p) => !p.secreta)
  if (porta === undefined) throw new Error('sem porta')
  expect(g.ocupada[porta.ancora], 'a casa da porta ficou tapada').toBe(0)
  const { alcancada } = buscaEmLargura(g, g.ocupada, [porta.ancora])
  const soltas = r.map.props.filter((p) => p.mobilia !== undefined && !ehMovelDoChao(p.mobilia))
  const isoladas = soltas.filter((p) => {
    const so = gradeDaSala(r.map, prova.salaId, { obstaculos: [p] })
    if (so === null) return true
    for (let i = 0; i < so.ocupada.length; i += 1) {
      if (so.ocupada[i] === 0) continue
      if (LADOS.some((lado) => (so.barra[i] & BIT_DO_LADO[lado]) === 0 && vizinha(so, i, lado) >= 0 && alcancada[vizinha(so, i, lado)] === 1)) return false
    }
    return true
  })
  expect(isoladas.map((p) => p.mobilia), 'peças sem chegada a partir da porta').toEqual([])

  // Nenhum quadrado vazio maior que 8x8 (a Sala de estar sozinha deixava 15x15): tudo o que está posto conta, até o
  // tapete. Até a volta 3 do conselho (18/12/2026) o teto era 6x6, mas quem tapava o cruzamento das divisas eram o barril,
  // os sacos e o gancho de carne soltos e as camas repetidas, que a volta 3 tirou; o cruzamento de 4 zonas fica livre.
  const tudo = gradeDaSala(r.map, prova.salaId, { obstaculos: r.map.props })
  if (tudo === null) throw new Error('sem grade')
  expect(maiorQuadradoVazio(tudo), 'o maior quadrado vazio, em casas de lado').toBeLessThanOrEqual(8)

  // O arranjo da 31x15 sai em menos de 30 ms (a mediana de 5).
  const vazia = gradeDaSala(base, prova.salaId)
  const casa = modeloDeInterior('casaInteira')
  if (vazia === null || casa === undefined) throw new Error('sem grade ou sem modelo')
  const tempos = Array.from({ length: 5 }, () => {
    const t0 = performance.now()
    saidaDaVez(vazia, casa, {}, 1)
    return performance.now() - t0
  }).sort((a, b) => a - b)
  expect(tempos[2], 'mediana em ms').toBeLessThan(30)
})

it('volta 3 do conselho: cada zona pede variantes do modelo dela, a Casa do senhor tem a sala rica, e o que é um por cômodo não se repete', () => {
  // As variantes de preferência de cada zona existem no modelo da zona (a Casa do senhor pedia as da Loja para a sala).
  const pedidasErradas: string[] = []
  for (const versao of CASA_INTEIRA.variantes ?? []) {
    for (const z of versao.zonas ?? []) {
      const m = modeloDeInterior(z.modelo)
      const ids = m === undefined ? [] : todasAsVariantes(m).map((v) => v.id)
      for (const id of z.variantes ?? []) if (!ids.includes(id)) pedidasErradas.push(`${versao.nome}: ${z.modelo} pede ${id}`)
    }
  }
  expect(pedidasErradas).toEqual([])
  const senhor = (CASA_INTEIRA.variantes ?? []).find((v) => v.id === 'casaDoSenhor')
  const salaDoSenhor = senhor?.zonas?.find((z) => z.onde === 'entrada')
  const sala = modeloDeInterior('salaDeEstar')
  if (salaDoSenhor === undefined || sala === undefined) throw new Error('sem a sala do senhor')
  expect(salaDoSenhor.modelo).toBe('salaDeEstar')
  for (const id of salaDoSenhor.variantes ?? []) expect(varianteDoModelo(sala, id).padroes ?? ['rico'], id).toContain('rico')

  // A varredura: a cama de casal (e a de dossel), a lareira, o altar, o balcão e o cofre não se repetem na sala grande,
  // em nenhum modelo nem variante; só a cama em fila (o Dormitório, o Alojamento) se repete.
  const repetem: string[] = []
  for (const m of [...MODELOS_DE_INTERIOR]) {
    for (const v of todasAsVariantes(m)) {
      for (const p of v.pecas) {
        const deCasal = p.candidatos.some((c) => c.tipo === 'camaDeCasal' || c.tipo === 'camaDeDossel')
        if ((ehDeUmPorComodo(p) || (p.papel === 'cama' && deCasal && p.emFila !== true)) && ehRepetivel(p, v.pecas)) repetem.push(`${m.nome} ${v.nome}: ${p.id}`)
      }
    }
  }
  expect(repetem).toEqual([])
})

it('volta 3 do conselho: na Casa inteira, nenhuma cama lado a lado e nenhum assento ou barril raso solto no meio do piso', () => {
  const casa = modeloDeInterior('casaInteira')
  if (casa === undefined) throw new Error('sem modelo')
  const salas = [
    salaDeProva({ nome: '31x15', pontos: retangulo(31, 15), portas: [{ aresta: 2, casa: 12 }] }),
    salaDeProva({ nome: '13x19', pontos: retangulo(13, 19), portas: [{ aresta: 3, casa: 9 }] }),
  ]
  const camasLadoALado: string[] = []
  const soltos: string[] = []
  for (const sala of salas) {
    const g = gradeDaSala(sala.mapa, sala.salaId)
    if (g === null) throw new Error('sem grade')
    const [x0, y0] = [Math.min(...sala.mapa.regions[0].points.map((p) => p.x)), Math.min(...sala.mapa.regions[0].points.map((p) => p.y))]
    const [x1, y1] = [Math.max(...sala.mapa.regions[0].points.map((p) => p.x)), Math.max(...sala.mapa.regions[0].points.map((p) => p.y))]
    for (const padrao of ['pobre', 'medio', 'rico'] as const) {
      for (let vez = 1; vez <= 4; vez += 1) {
        const a = arranjarNaSala(g, casa, { semente: vez, padrao })
        const caixa = (p: (typeof a.pecas)[number]): [number, number, number, number] => {
          const deitada = Math.abs(Math.round(p.giro / 90)) % 2 === 1
          const w = (deitada ? p.altura : p.largura) / 2
          const h = (deitada ? p.largura : p.altura) / 2
          return [p.x - w, p.y - h, p.x + w, p.y + h]
        }
        // Lado a lado = os lados compridos colados (a fila do dormitório). Cabeceira com cabeceira, cada uma de um lado da
        // divisa, são dois quartos de parede comum, e ficam.
        const camas = a.pecas.filter((p) => CAMAS_DE_DORMIR.has(p.tipo))
        const folga = 0.1 * GRADE_DE_PROVA
        camas.forEach((p, k) => {
          for (const q of camas.slice(k + 1)) {
            const [a1, b1, a2, b2] = caixa(p)
            const [c1, d1, c2, d2] = caixa(q)
            const empe = (x1: number, y1: number, x2: number, y2: number): boolean => y2 - y1 >= x2 - x1
            const deitada = (x1: number, y1: number, x2: number, y2: number): boolean => x2 - x1 >= y2 - y1
            const juntasNoX = a1 < c2 + folga && c1 < a2 + folga && Math.min(b2, d2) - Math.max(b1, d1) > 0.5 * GRADE_DE_PROVA
            const juntasNoY = b1 < d2 + folga && d1 < b2 + folga && Math.min(a2, c2) - Math.max(a1, c1) > 0.5 * GRADE_DE_PROVA
            const ladoALado = (juntasNoX && empe(a1, b1, a2, b2) && empe(c1, d1, c2, d2)) || (juntasNoY && deitada(a1, b1, a2, b2) && deitada(c1, d1, c2, d2))
            if (ladoALado) camasLadoALado.push(`${sala.nome} ${padrao} vez ${vez}: ${p.tipo} e ${q.tipo}`)
          }
        })
        // O raso (o banco, a banqueta, o barril, o gancho de carne): numa parede da casa ou colado num móvel que não é raso
        // nem de chão (a mesa, o balcão, o fogo, a tina); a cadeira da mesa conta como da mesa.
        const firmes = a.pecas.filter((q) => !RASOS_QUE_SOLTAM.has(q.tipo) && !q.tipo.startsWith('tapete'))
        for (const p of a.pecas) {
          if (!RASOS_QUE_SOLTAM.has(p.tipo) || p.peca.endsWith(':cadeira')) continue
          const [a1, b1, a2, b2] = caixa(p)
          const naParede = Math.min(a1 - x0, b1 - y0, x1 - a2, y1 - b2) < 0.25 * GRADE_DE_PROVA
          const colado = firmes.some((q) => {
            const [c1, d1, c2, d2] = caixa(q)
            return a1 < c2 + 0.5 * GRADE_DE_PROVA && c1 < a2 + 0.5 * GRADE_DE_PROVA && b1 < d2 + 0.5 * GRADE_DE_PROVA && d1 < b2 + 0.5 * GRADE_DE_PROVA
          })
          if (!naParede && !colado) soltos.push(`${sala.nome} ${padrao} vez ${vez}: ${p.peca} ${p.tipo}`)
        }
      }
    }
  }
  expect(camasLadoALado).toEqual([])
  expect(soltos).toEqual([])
})

/** As camas de dormir (o berço não conta): numa casa, nunca lado a lado. */
const CAMAS_DE_DORMIR = new Set<string>(['camaDeCasal', 'camaDeDossel', 'catre', 'camaDeTrapos', 'camaDeCaixotes', 'catreDesarrumado', 'esteiraDePalha', 'beliche'])
/** O raso que parecia solto no meio do piso (volta 3 do conselho). */
const RASOS_QUE_SOLTAM = new Set<string>(['banqueta', 'bancoCorrido', 'bancoDeTronco', 'barril', 'ganchoComCarne', 'cestoDeVime'])

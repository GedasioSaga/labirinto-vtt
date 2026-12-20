/**
 * A ROTA REAL de quem joga o esgoto abandonado (aceite (c) refeito na ponta A2 da T1b, 20/12): da escada do Castelo,
 * cada engrenagem da Parte 1 na ordem da mais perto, o eixo-mestre, a alavanca de partida e, na Parte 2, a roda, a
 * Grande Comporta, as válvulas que soltam as trancas, a comporta-mestra e o Tri. Cada perna é uma busca com a regra de
 * passo do app (`busca.ts`) no cenário daquele trecho. Conta as salas CARAS por onde a rota passa, com a régua do plano
 * 10 (seção 2): item, alavanca, válvula com lista de efeitos, puzzle de tela ou de encaixe, perigo e fechadura.
 */
import type { MapData } from '../../src/types/map'
import { buscar, casaDoPonto, salasDaRota, type Grade } from './busca'
import { analisar, salasCaras, type Estado } from './provas'
import { TRANCAS } from './t1b'

export interface Alvo {
  nome: string
  x: number
  y: number
}

export interface PernaDaRota {
  ate: string
  passos: number
  salas: number[]
}

export interface RotaReal {
  pernas: PernaDaRota[]
  salas: number[]
  caras: number[]
  passos: number
  falhou: string | null
}

/** A casa alcançada mais perto do ponto (o próprio, ou a vizinha a até 1 casa: pino em nicho, objeto na parede). */
function casaAlcancada(grade: Grade, dist: Int32Array, x: number, y: number): number {
  const centro = casaDoPonto(grade, x, y)
  if (dist[centro] >= 0) return centro
  const cx = centro % grade.largura
  const cy = Math.floor(centro / grade.largura)
  let melhor = -1
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = cx + dx
      const ny = cy + dy
      if (nx < 0 || ny < 0 || nx >= grade.largura || ny >= grade.altura) continue
      const c = ny * grade.largura + nx
      if (dist[c] >= 0 && (melhor < 0 || dist[c] < dist[melhor])) melhor = c
    }
  }
  return melhor
}

/** As salas caras da régua do plano 10: as de `salasCaras` mais a válvula com lista (pino ou objeto) e o selo de puzzle. */
export function salasCarasDaRegua(mapa: MapData, grade: Grade): Set<number> {
  const caras = salasCaras(mapa, grade)
  const sala = (x: number, y: number): number => grade.salaDaCasa[casaDoPonto(grade, x, y)]
  for (const p of mapa.pins) if (p.automacao) caras.add(sala(p.x, p.y))
  for (const o of mapa.props) if (o.automacao) caras.add(sala(o.x, o.y))
  for (const d of mapa.desafios ?? []) if (d.lugar.tipo === 'ponto') caras.add(sala(d.lugar.x, d.lugar.y))
  caras.delete(-1)
  return caras
}

/** Um trecho: de onde se está, até cada alvo em `alvos` (na ordem da mais perto, se `emQualquerOrdem`), no cenário. */
type Trecho = { alvos: Alvo[]; cenario: string[]; emQualquerOrdem: boolean }

export function rotaReal(mapa: MapData, estados: Estado[], trechos: Trecho[]): RotaReal {
  const a = analisar(mapa, estados)
  let aqui = a.inicio
  const pernas: PernaDaRota[] = []
  for (const trecho of trechos) {
    const { adj } = a.rodar(trecho.cenario)
    const faltam = [...trecho.alvos]
    while (faltam.length > 0) {
      const { dist, pai } = buscar(adj, aqui)
      const comCasa = faltam.map((alvo) => ({ alvo, casa: casaAlcancada(a.grade, dist, alvo.x, alvo.y) }))
      const candidatos = trecho.emQualquerOrdem ? comCasa : comCasa.slice(0, 1)
      const alcancaveis = candidatos.filter((c) => c.casa >= 0).sort((p, q) => dist[p.casa] - dist[q.casa])
      const proximo = alcancaveis[0]
      if (!proximo) return { pernas, salas: [], caras: [], passos: 0, falhou: `${candidatos.map((c) => c.alvo.nome).join(', ')} inalcançável no cenário [${trecho.cenario.join(', ')}]` }
      pernas.push({ ate: proximo.alvo.nome, passos: dist[proximo.casa], salas: salasDaRota(a.grade, pai, proximo.casa) })
      aqui = proximo.casa
      faltam.splice(faltam.indexOf(proximo.alvo), 1)
    }
  }
  const salas = [...new Set(pernas.flatMap((p) => p.salas))]
  const regua = salasCarasDaRegua(mapa, a.grade)
  return { pernas, salas, caras: salas.filter((s) => regua.has(s)), passos: pernas.reduce((s, p) => s + p.passos, 0), falhou: null }
}

const pontoDoPino = (mapa: MapData, id: string): Alvo => {
  const p = mapa.pins.find((q) => q.id === id)
  if (!p) throw new Error(`sem o pino ${id}`)
  return { nome: id, x: p.x, y: p.y }
}
const pontoDoObjeto = (mapa: MapData, id: string): Alvo => {
  const p = mapa.props.find((q) => q.id === id)
  if (!p) throw new Error(`sem o objeto ${id}`)
  return { nome: id, x: p.x, y: p.y }
}

/** As válvulas cuja lista solta uma tranca da comporta-mestra (pino ou objeto). */
export function valvulasDasTrancas(mapa: MapData): Alvo[] {
  const soltaTranca = (efeitos: { tipo: string; alvo: string }[] | undefined): boolean => (efeitos ?? []).some((e) => e.tipo === 'porta' && (TRANCAS as readonly string[]).includes(e.alvo))
  return [
    ...mapa.pins.filter((p) => soltaTranca(p.automacao?.efeitos)).map((p) => ({ nome: p.id, x: p.x, y: p.y })),
    ...mapa.props.filter((p) => soltaTranca(p.automacao?.efeitos)).map((p) => ({ nome: p.id, x: p.x, y: p.y })),
  ]
}

/** Uma linha de válvulas (T2): os elos em ordem, cada um o pino e a mudança da busca que ele faz; o último solta a tranca. */
export type LinhaDaRota = ReadonlyArray<readonly [pino: string, mudanca: string]>

/**
 * A rota de quem faz a Parte 1 e a Parte 2 até soltar o Tri, com as engrenagens `engrenagens` do mapa. `pistas` (T3): os
 * pinos que a jogadora precisa ler antes de um puzzle (as 3 placas do pórtico), visitados na Parte 1 com as engrenagens.
 */
export function rotaDoTri(mapa: MapData, estados: Estado[], engrenagens: string[], parte1: string[], parte2: string[], linhas: readonly LinhaDaRota[] = [], pistas: readonly string[] = []): RotaReal {
  const eixo = (mapa.desafios ?? []).find((d) => d.id === 'eixo-mestre')
  if (!eixo || eixo.lugar.tipo !== 'ponto') throw new Error('sem o selo do eixo-mestre')
  const tri = mapa.tokens.find((t) => t.id === 'tri')
  if (!tri) throw new Error('sem o Tri')
  const base = [...parte2, 'grandeComporta']
  const elos = linhas.flatMap((l) => l.map(([pino, mudanca]) => ({ pino, mudanca })))
  const feitos = new Set(elos.map((e) => e.pino))
  const depois = [...base, ...elos.map((e) => e.mudanca)]
  return rotaReal(mapa, estados, [
    // A roda mora no cofre, com a G3: quem passa lá na Parte 1 a leva (a partida sobe o anel, e na Parte 2 o cofre só volta
    // com a Descarga de emergência).
    { alvos: [...engrenagens.map((id) => pontoDoPino(mapa, id)), ...pistas.map((id) => pontoDoPino(mapa, id)), pontoDoPino(mapa, 'roda-da-grande-comporta')], cenario: parte1, emQualquerOrdem: true },
    { alvos: [{ nome: 'eixo-mestre', x: eixo.lugar.x, y: eixo.lugar.y }], cenario: parte1, emQualquerOrdem: false },
    { alvos: [pontoDoObjeto(mapa, 'alavanca-de-partida')], cenario: [...parte1, 'eixo'], emQualquerOrdem: false },
    { alvos: [pontoDoObjeto(mapa, 'grande-comporta-1')], cenario: parte2, emQualquerOrdem: false },
    // As linhas de 3 elos (T2), cada elo no cenário com os elos já feitos; depois as válvulas de tranca que sobram.
    ...elos.map((e, k) => ({ alvos: [pontoDoPino(mapa, e.pino)], cenario: [...base, ...elos.slice(0, k).map((f) => f.mudanca)], emQualquerOrdem: false })),
    { alvos: valvulasDasTrancas(mapa).filter((v) => !feitos.has(v.nome)), cenario: depois, emQualquerOrdem: true },
    { alvos: [pontoDoPino(mapa, 'comporta-mestra-alavanca')], cenario: [...depois, 'trancas'], emQualquerOrdem: false },
    { alvos: [{ nome: 'Tri', x: tri.x, y: tri.y }], cenario: [...depois, 'trancas', 'comportaMestra'], emQualquerOrdem: false },
  ])
}

import { createEmptyMap } from '../../lib/mapFactory'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { cantos, barra, contarChegada, type Poligono, type Ponto, portasDaSemente, separa } from './aceiteNoMundo.testkit'
import { mobiliarSala } from './aplicar'
import { arranjar, type QuantidadeDoInterior } from './arranjo'
import type { PecaPosta } from './colocacao'
import { type GradeDaSala, gradeDaSala } from './gradeDaSala'
import type { ModeloDeInterior } from './modelos'
import { conferirSala } from './regua/faltas'
import type { ModeloDaRegua } from './regua/tabela'
import { formaDeL, GRADE_DE_PROVA, retangulo, salaDeProva, type SalaDeProva } from './salasDeProva.fixture'

/*
 * O QUE OS ACEITES DO TEMPLO, DO DEPÓSITO E DO PAIOL TÊM EM COMUM (22/12/2026, item 17): as salas (três tamanhos e uma em
 * L, com 1 ou 2 portas), a volta pelas sementes, épocas, riquezas e quantidades, a conta do que vale para todo cômodo
 * (nada sobreposto, toda porta e toda peça com caminho) e a parte das salas sem falta na régua do Mobiliar.
 */

export const SEMENTES = 24
const PADROES: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const QUANTIDADES: readonly QuantidadeDoInterior[] = ['pouca', 'media', 'cheia']

export type Tamanho = readonly [number, number]

export interface CenaDoAceite {
  readonly semente: number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly quantidade: QuantidadeDoInterior
  readonly w: number
  readonly h: number
  readonly emL: boolean
  readonly sala: SalaDeProva
  readonly grade: GradeDaSala
  readonly pecas: readonly PecaPosta[]
  readonly variante: string
  /** Só as que barram o passo. */
  readonly firmes: readonly PecaPosta[]
  /** O meio da porta principal, no mundo, em casas, e a direção dela para dentro da sala. */
  readonly porta: Ponto
  readonly paraDentro: Ponto
}

/** A 2ª porta sai de `s % 3` e o lado da 1ª de `s % 4`: a riqueza e a quantidade andam noutros passos, para tudo se cruzar. */
const padraoDa = (s: number): PadraoDaZona => PADROES[Math.floor(s / 4) % 3]
const quantidadeDa = (s: number): QuantidadeDoInterior => QUANTIDADES[(s + Math.floor(s / 3)) % 3]

const salaDa = (s: number, w: number, h: number, emL: boolean): SalaDeProva =>
  salaDeProva({ nome: `${w}x${h}`, pontos: emL ? formaDeL(w, h) : retangulo(w, h), portas: emL ? [{ aresta: 5, casa: 1 + (s % 3) }] : portasDaSemente(s, w, h) }, { material: 'madeira', thickness: 'medium' })

/** O meio da aresta da 1ª porta e a normal para dentro (os vértices andam no sentido horário). */
function portaDa(s: number, w: number, h: number, emL: boolean): { porta: Ponto; paraDentro: Ponto } {
  const pontos = emL ? formaDeL(w, h) : retangulo(w, h)
  const { aresta, casa } = emL ? { aresta: 5, casa: 1 + (s % 3) } : portasDaSemente(s, w, h)[0]
  const [a, b] = [pontos[aresta], pontos[(aresta + 1) % pontos.length]]
  const lado = Math.hypot(b.x - a.x, b.y - a.y)
  const d = { x: (b.x - a.x) / lado, y: (b.y - a.y) / lado }
  const { x, y } = salaDa(s, w, h, emL).mapa.regions[0].points.reduce((m, p) => ({ x: Math.min(m.x, p.x / GRADE_DE_PROVA), y: Math.min(m.y, p.y / GRADE_DE_PROVA) }), { x: Infinity, y: Infinity })
  return { porta: { x: x + a.x + d.x * (casa + 0.5), y: y + a.y + d.y * (casa + 0.5) }, paraDentro: { x: -d.y, y: d.x } }
}

/** Arranja `variante` em toda sala, semente e época, e entrega cada cena. */
export function percorrer(modelo: ModeloDeInterior, variante: string, tamanhos: readonly Tamanho[], emL: Tamanho | null, conferir: (c: CenaDoAceite) => void): void {
  const salas = [...tamanhos.map(([w, h]) => ({ w, h, emL: false })), ...(emL === null ? [] : [{ w: emL[0], h: emL[1], emL: true }])]
  for (let s = 1; s <= SEMENTES; s += 1)
    for (const { w, h, emL: noL } of salas) {
      const sala = salaDa(s, w, h, noL)
      const grade = gradeDaSala(sala.mapa, 'sala')
      if (grade === null) throw new Error(`sem grade: ${sala.nome}`)
      for (const epoca of EPOCAS) {
        const [padrao, quantidade] = [padraoDa(s), quantidadeDa(s)]
        const arranjo = arranjar(grade, modelo, { semente: s, epoca, padrao, quantidade, variante })
        conferir({ semente: s, epoca, padrao, quantidade, w, h, emL: noL, sala, grade, pecas: arranjo.pecas, variante: arranjo.variante ?? variante, firmes: arranjo.pecas.filter(barra), ...portaDa(s, w, h, noL) })
      }
    }
}

export interface DefeitosComuns {
  sobreposta: number
  portaSemCaminho: number
  semChegada: number
}

export const semDefeito = (): DefeitosComuns => ({ sobreposta: 0, portaSemCaminho: 0, semChegada: 0 })

/** O que vale para todo cômodo. */
export function contarComuns(c: CenaDoAceite, d: DefeitosComuns): void {
  c.firmes.forEach((p, i) => {
    if (c.firmes.slice(i + 1).some((q) => !separa(cantos(p), cantos(q)))) d.sobreposta += 1
  })
  const chegada = contarChegada(c.grade, c.pecas)
  d.portaSemCaminho += chegada.portaSemCaminho
  d.semChegada += chegada.semChegada
}

/** Por onde se anda da porta para dentro: a largura de uma pessoa com o que ela carrega. */
const MEIA_PESSOA = 0.3

/** O corredor da porta principal, da frente dela até `fundo` casas para dentro, no mundo. */
export function corredorDaPorta(c: CenaDoAceite, fundo: number): Poligono {
  const [n, lado] = [c.paraDentro, { x: -c.paraDentro.y, y: c.paraDentro.x }]
  const p = (ao: number, para: number): Ponto => ({ x: c.porta.x + lado.x * ao + n.x * para, y: c.porta.y + lado.y * ao + n.y * para })
  return [p(-MEIA_PESSOA, 0.2), p(MEIA_PESSOA, 0.2), p(MEIA_PESSOA, fundo), p(-MEIA_PESSOA, fundo)]
}

/** A parte das salas sem falta nenhuma na régua, com o modelo inteiro (a variante da semente), como o programa mobilia. */
export function semFaltaNaRegua(modeloId: ModeloDaRegua, [w, h]: Tamanho, serve: (variante: string) => boolean = () => true): number {
  let [boas, todas] = [0, 0]
  for (let s = 1; s <= SEMENTES; s += 1)
    for (const epoca of EPOCAS) {
      const sala = salaDa(s, w, h, false)
      const mapa = { ...createEmptyMap('m', 'Prova', (w + 7) * GRADE_DE_PROVA, (h + 5) * GRADE_DE_PROVA, GRADE_DE_PROVA), regions: sala.mapa.regions, walls: sala.mapa.walls }
      let n = 0
      const r = mobiliarSala(mapa, { salaId: 'sala', modeloId, modo: 'trocar', vez: s, opcoes: { epoca, padrao: padraoDa(s), quantidade: quantidadeDa(s) } }, () => `p${(n += 1)}`)
      if (r.variante === undefined || !serve(r.variante)) continue
      todas += 1
      if (conferirSala({ mapa: r.map, salaId: 'sala', modelo: modeloId, epoca })?.length === 0) boas += 1
    }
  return todas === 0 ? 0 : boas / todas
}

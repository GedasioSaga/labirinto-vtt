/**
 * QUE PLANTA OU PEDRA DA CONTA ESTÁ DEBAIXO DO DEDO (01/01/2027), no relevo e na caverna. No relevo quem responde é a cena já pintada; na caverna, o
 * mesmo sorteio do azulejo, só nos blocos em volta do clique: uma caverna enorme responde no mesmo tempo que uma pequena.
 */
import { celulaEm, ehAberta, lerBlocos } from '../../regras/caverna/malha'
import { cavernaDoPiso } from '../../regras/caverna/noMapa'
import type { UmaDaCaverna } from '../../regras/caverna/enfeites'
import type { Ponto } from '../../regras/cidade/contas'
import { celula } from '../../regras/relevo/celulas'
import { alturasDoAndar } from '../../regras/relevo/noMapa'
import { CORPO, casasDoTipo, type SoltaNatural } from '../../regras/soltas/noMapa'
import { RAIO_DA_PEDRA, tipoDaCaverna, tipoDaPedra, tipoDoRelevo } from '../../regras/soltas/tipos'
import { criarCampo } from '../../texturas/caverna/campoDaRocha'
import { tintaDaCaverna } from '../../texturas/caverna/cores'
import { BLOCO, ROLOU, soltosDoBloco, type Solto } from '../../texturas/caverna/soltos'
import type { CavernaDoMapa } from '../../types/mapa/caverna'
import type { MapData } from '../../types/map'
import { cavernaDoMapa } from '../caverna/cavernaDoMapa'
import type { RelevoNoCanvas } from '../relevo/relevoNoMapa'

/** Até onde o meio da maior copa pode estar do dedo, em quadrados. */
const MAIOR_ALCANCE = 2.2
/** A menor planta ainda se pega sem mirar no pixel. */
const MENOR_ALCANCE = 0.28
/** O da caverna é mais miúdo, e mora mais junto. */
const NA_CAVERNA = { maior: 1.1, menor: 0.22 } as const // as const: dois números fixos

const hexa = (cor: readonly number[]): string => cor.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')
const GRAUS = 180 / Math.PI

/** A de meio mais perto do dedo, na medida do tamanho de cada uma: a moita na beira da copa grande também se pega. */
function aMaisPerto(lista: readonly SoltaNatural[], [x, y]: Ponto): SoltaNatural | null {
  let [melhor, menor]: [SoltaNatural | null, number] = [null, 1]
  for (const s of lista) {
    const longe = Math.hypot(s.x - x, s.y - y) / s.raio
    if (longe <= menor) [melhor, menor] = [s, longe]
  }
  return melhor
}

export interface Naturais {
  /** `p` em px do mapa. */
  em: (map: MapData, piso: number, p: { readonly x: number; readonly y: number }) => SoltaNatural | null
}

export function criarNaturais({ plantasPerto }: Pick<RelevoNoCanvas, 'plantasPerto'>): Naturais {
  const campo = criarCampo()
  let doCampo: { readonly caverna: CavernaDoMapa; readonly map: Pick<MapData, 'regions' | 'width' | 'height'> } | null = null

  function noRelevo(map: MapData, piso: number, x: number, y: number): SoltaNatural | null {
    const grade = alturasDoAndar(map, piso)?.grade
    if (grade === undefined) return null
    const aqui: Ponto = [x / grade, y / grade]
    const lista = plantasPerto(aqui, MAIOR_ALCANCE).map((e): SoltaNatural => {
      const tipo = tipoDoRelevo(e.nome, e.calma === 1)
      return { tipo, x: e.x, y: e.y, tam: e.tam, giro: e.giro * GRAUS, raio: Math.max(MENOR_ALCANCE, casasDoTipo(tipo) * e.tam * CORPO), grade, marca: { onde: 'relevo', quadrado: celula(Math.floor(e.x), Math.floor(e.y)) } }
    })
    return aMaisPerto(lista, aqui)
  }

  function naCaverna(map: MapData, piso: number, px: number, py: number): SoltaNatural | null {
    const caverna = cavernaDoPiso(map, piso)
    const pronta = caverna === undefined ? null : cavernaDoMapa(map, piso)
    if (caverna === undefined || pronta === null) return null
    const { grade, aparencia, grao, enfeites, L, A, degrau, salas, passagens } = pronta
    const [x, y] = [px / grade, py / grade]
    const leitura = lerBlocos(pronta.blocos, pronta.falta)
    if (!ehAberta(celulaEm(leitura, Math.floor(x * 2), Math.floor(y * 2)))) return null
    const cena = { leitura, salas, L, A, degrau, patamares: aparencia.patamares ?? 1, passagens }
    if (doCampo === null || doCampo.caverna !== caverna || doCampo.map.regions !== map.regions || doCampo.map.width !== map.width || doCampo.map.height !== map.height) {
      campo.trocar(cena, null)
      doCampo = { caverna, map }
    }
    const dePedra = hexa(tintaDaCaverna(aparencia).pedra)
    const doMestre = aparencia.corDaPedra === undefined ? null : dePedra
    const virar = (s: Solto, uma: UmaDaCaverna): SoltaNatural => {
      const marca = { onde: 'caverna', ...uma } as const // as const: é o nome do caso, e não um texto qualquer
      if (s.tipo === 'pedra') return { tipo: tipoDaPedra(aparencia.rocha, s.jeito, doMestre), x: s.x, y: s.y, tam: s.r / RAIO_DA_PEDRA, giro: 0, raio: Math.max(NA_CAVERNA.menor, s.r), grade, marca }
      const tipo = tipoDaCaverna(s.peca, s.pedra ? dePedra : null)
      return { tipo, x: s.x, y: s.y, tam: s.tam, giro: 0, raio: Math.max(NA_CAVERNA.menor, casasDoTipo(tipo) * s.tam * CORPO), grade, marca }
    }
    const lista: SoltaNatural[] = []
    const longe = NA_CAVERNA.maior + ROLOU
    const bloco = (v: number): number => Math.max(0, Math.floor(v / BLOCO))
    for (let bj = bloco(y - longe); bj <= bloco(y + longe); bj += 1) {
      for (let bi = bloco(x - longe); bi <= bloco(x + longe); bi += 1) {
        const deOnde = new Map<Solto, UmaDaCaverna>()
        for (const s of soltosDoBloco(campo, cena, aparencia, grao, bi, bj, enfeites, (solto, uma) => void deOnde.set(solto, uma))) {
          const uma = deOnde.get(s)
          if (uma !== undefined) lista.push(virar(s, uma))
        }
      }
    }
    return aMaisPerto(lista, [x, y])
  }

  return { em: (map, piso, { x, y }) => naCaverna(map, piso, x, y) ?? noRelevo(map, piso, x, y) }
}


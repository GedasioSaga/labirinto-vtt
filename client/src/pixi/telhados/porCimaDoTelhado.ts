/** O que o telhado de forma tem por cima da textura: a fumaça e o cata-vento (`vivosDoTelhado.ts`) e as janelas da noite (`janelasAcesas.ts`). */
import type { Container } from 'pixi.js'
import type { Light, RegionPoint } from '../../types/map'
import { janelasDoTelhado, type JanelasDeUm } from './janelasAcesas'
import { enfeitesNoLugar, type FormaPedida } from './telhadoDeForma'
import { criarVivosDosTelhados, type RelogioDosVivos } from './vivosDoTelhado'

/** O que ele lê de cada telhado do renderer. */
export interface TelhadoPorBaixo {
  readonly id: string
  readonly points: readonly RegionPoint[]
  readonly topo: Container
  readonly camada: Container
  readonly progresso: number
  readonly saindo: boolean
  readonly tom: { readonly para: 0 | 1 } | null
  /** `undefined` = o telhado de sempre: nada por cima. */
  readonly forma: FormaPedida | undefined
}

export interface PorCimaDoTelhado {
  /** Refaz o que vai por cima deste telhado. `pintado` = a textura já está nele: antes dela, nada. */
  vestir: (t: TelhadoPorBaixo, pintado: boolean) => void
  tirar: (id: string) => void
  /** 0 = janelas apagadas (dia), 1 = noite. */
  acender: (nivel: number) => void
  /**
   * As luzes das janelas: a MESMA lista enquanto nada muda (o mapa de luz compara por referência). `menosNestas`: os nós em que
   * o telhado tem um buraco (o espiado, o de quem está dentro). A máscara deles tapa o telhado, mas não a luz.
   */
  luzes: (telhados: Iterable<TelhadoPorBaixo>, menosNestas: readonly Container[]) => readonly Light[]
  /** A imagem exportada sai sem a hora da sessão: as janelas apagam, como a tinta da noite, e a fumaça some. */
  naImagem: (sim: boolean) => void
  destruir: () => void
}

/** O telhado aparece cheio e fora de `menosNestas`? Sobe pelos pais: o do prédio mora dentro do nó dele, que abre e some inteiro. */
function aVistaInteiro(camada: Container, menosNestas: readonly Container[]): boolean {
  for (let no: Container | null = camada; no !== null; no = no.parent) if (menosNestas.includes(no) || !no.visible || no.alpha <= 0.5) return false
  return true
}

export function criarPorCimaDoTelhado(relogio: RelogioDosVivos | undefined): PorCimaDoTelhado {
  const vivos = relogio === undefined ? null : criarVivosDosTelhados(relogio)
  const janelas = new Map<string, JanelasDeUm>()
  let nivel = 0
  let exportando = false
  let dadas: { de: readonly (readonly Light[])[]; nivel: number; luzes: readonly Light[] } = { de: [], nivel: 0, luzes: [] }

  // No prédio o telhado pousa no alto da fachada: a luz sobe com a camada dele. A lista erguida é guardada pela de baixo.
  const erguidas = new WeakMap<readonly Light[], { x: number; y: number; luzes: readonly Light[] }>()
  function naAltura(luzes: readonly Light[], { x, y }: Container): readonly Light[] {
    if (x === 0 && y === 0) return luzes
    const antes = erguidas.get(luzes)
    if (antes !== undefined && antes.x === x && antes.y === y) return antes.luzes
    const novas = luzes.map((l) => ({ ...l, x: l.x + x, y: l.y + y }))
    erguidas.set(luzes, { x, y, luzes: novas })
    return novas
  }

  function mostrar({ no }: JanelasDeUm): void {
    no.alpha = nivel
    no.visible = nivel > 0 && !exportando
  }

  function tirar(id: string): void {
    vivos?.tirar(id)
    const j = janelas.get(id)
    if (j === undefined) return
    janelas.delete(id)
    if (!j.no.destroyed) j.no.destroy()
  }

  return {
    vestir(t, pintado) {
      tirar(t.id)
      if (t.forma === undefined || !pintado) return
      const lugar = enfeitesNoLugar(t.points, t.forma)
      if (lugar === null) return
      const { telhado } = t.forma.escolha
      const j = janelasDoTelhado(t.id, lugar.enfeites, lugar.vidros, telhado.lucarnasApagadas === true, t.forma.grade)
      if (j !== null) {
        janelas.set(t.id, j)
        t.topo.addChild(j.no)
        mostrar(j)
      }
      vivos?.vestir(t.id, t.topo, lugar.enfeites, telhado.fumaca === true)
    },
    tirar,
    acender(novo) {
      if (novo === nivel) return
      nivel = novo
      for (const j of janelas.values()) mostrar(j)
    },
    luzes(telhados, menosNestas) {
      const de: (readonly Light[])[] = []
      if (nivel > 0 && janelas.size > 0)
        for (const t of telhados) {
          const j = janelas.get(t.id)
          // O lembrado, o que está sumindo e o que tem buraco não dão luz: ela contaria mais do que a pessoa vê.
          if (j !== undefined && t.progresso === 1 && !t.saindo && t.tom?.para !== 1 && aVistaInteiro(t.camada, menosNestas)) de.push(naAltura(j.luzes, t.camada))
        }
      if (dadas.nivel === nivel && dadas.de.length === de.length && de.every((l, i) => l === dadas.de[i])) return dadas.luzes
      dadas = { de, nivel, luzes: de.flatMap((l) => l.map((luz) => ({ ...luz, intensity: luz.intensity * nivel }))) }
      return dadas.luzes
    },
    naImagem(sim) {
      exportando = sim
      for (const j of janelas.values()) mostrar(j)
      vivos?.naImagem(sim)
    },
    destruir() {
      for (const id of [...janelas.keys()]) tirar(id)
      vivos?.destruir()
    },
  }
}

/**
 * O PINCEL DE PLANTAS E PEDRAS na mão: marca no mapa o que vai sair ou onde vai nascer, e entrega o traço inteiro num gesto só. Com o pincel pequeno,
 * tirar pega só a planta debaixo do mouse, pela copa que se vê, e não pelo quadrado em que ela nasceu.
 */
import { comprimento, type Ponto } from '../../regras/cidade/contas'
import { celula, colunaDe, linhaDe } from '../../regras/relevo/celulas'
import { ondePlantar, PINCEL_CERTO, quadradosDoPincel } from '../../regras/relevo/aMao/plantas'
import { carimbosNoPincel, ondeCabePlanta, passarPlantas } from '../../regras/relevo/aMao/plantasNoMapa'
import { lugarDoEnfeite } from '../../regras/relevo/lugarDosEnfeites'
import { cenaDoRelevo, type RelevoNoMapa } from '../../regras/relevo/noMapa'
import type { PlantaDoRelevo } from '../../regras/relevo/plantas'
import { PLANTAS } from '../../regras/relevo/plantasNaMalha'
import { useFerramentaDoRelevo } from '../../stores/ferramentaDoRelevo'
import { useMapStore } from '../../stores/mapStore'
import { plantaDaPeca, type Enfeite } from '../../texturas/relevo/enfeites'
import type { MapData } from '../../types/map'
import { BRASA, LATAO } from '../bairro/riscos'
import type { PenaDoRelevo } from './penaDoRelevo'
import { reservasDoAndar } from './relevoDoMapa'
import { riscarPincel } from './riscosDoRelevo'

/** O anel de uma planta que ainda vai nascer, em quadrados. */
const RAIO_DA_QUE_NASCE = 0.6

interface Marca {
  readonly x: number
  readonly y: number
  readonly raio: number
}

interface TracoDePlantas {
  readonly tira: boolean
  readonly quais: readonly PlantaDoRelevo[]
  readonly tamanho: number
  readonly quadrados: Set<number>
  readonly carimbos: Set<string>
  readonly marcas: Map<string, Marca>
  readonly cabe: (i: number, j: number) => boolean
  ultimo: Ponto
}

export interface PincelDePlantas {
  comecar: (p: Ponto, alt: boolean) => void
  mover: (p: Ponto) => void
  /** O traço pronto, para o passo do desfazer; `null` = não havia traço. */
  soltar: () => ((map: MapData, piso: number) => RelevoNoMapa) | null
  cancelar: () => void
  riscar: (pena: PenaDoRelevo) => void
  mirar: (pena: PenaDoRelevo, p: Ponto, alt: boolean) => void
}

export function criarPincelDePlantas({ plantasPerto }: { readonly plantasPerto: (p: Ponto, raio: number) => readonly Enfeite[] }): PincelDePlantas {
  let traco: TracoDePlantas | null = null

  /** O que o pincel tira neste ponto: as plantas que se veem e os carimbos do vulcão. */
  function oQueSai(p: Ponto, tamanho: number, quais: readonly PlantaDoRelevo[]): { readonly plantas: readonly Enfeite[]; readonly carimbos: readonly (Marca & { readonly id: string })[] } {
    const { map, pisoAtivo } = useMapStore.getState()
    const { grade } = cenaDoRelevo(map, pisoAtivo).piso
    const raio = tamanho / 2
    const carimbos = carimbosNoPincel(map, pisoAtivo, p, raio, quais).map(({ id, x, y, tamanho: lado }) => ({ id, x: x / grade, y: y / grade, raio: lado / grade / 2 }))
    const plantas = plantasPerto(p, raio).filter((e) => quais.includes(plantaDaPeca(e.nome)))
    if (tamanho > PINCEL_CERTO) return { plantas, carimbos }
    // Uma por uma: a que está mais perto do mouse.
    const longe = ({ x, y }: Marca): number => comprimento(x - p[0], y - p[1])
    const [planta, carimbo] = [[...plantas].sort((a, b) => longe(a) - longe(b))[0], [...carimbos].sort((a, b) => longe(a) - longe(b))[0]]
    if (carimbo !== undefined && (planta === undefined || longe(carimbo) < longe(planta))) return { plantas: [], carimbos: [carimbo] }
    return { plantas: planta === undefined ? [] : [planta], carimbos: [] }
  }

  function passar(t: TracoDePlantas, de: Ponto, ate: Ponto): void {
    const passos = Math.max(1, Math.ceil(comprimento(ate[0] - de[0], ate[1] - de[1]) * 2))
    for (let k = 1; k <= passos; k += 1) {
      const p: Ponto = [de[0] + ((ate[0] - de[0]) * k) / passos, de[1] + ((ate[1] - de[1]) * k) / passos]
      const tocados = quadradosDoPincel([p], t.tamanho)
      if (t.tira) {
        const { plantas, carimbos } = oQueSai(p, t.tamanho, t.quais)
        for (const e of plantas) {
          const q = celula(Math.floor(e.x), Math.floor(e.y))
          t.quadrados.add(q)
          t.marcas.set(String(q), e)
        }
        for (const c of carimbos) {
          t.carimbos.add(c.id)
          t.marcas.set(c.id, c)
        }
        // O pincel grande limpa a área, e nela nada volta a nascer; o pequeno tira só o que se vê.
        if (t.tamanho > PINCEL_CERTO) for (const q of tocados) t.quadrados.add(q)
        continue
      }
      for (const q of tocados) t.quadrados.add(q)
      for (const q of ondePlantar(tocados, t.tamanho, t.cabe)) {
        const [x, y] = lugarDoEnfeite(colunaDe(q), linhaDe(q))
        t.marcas.set(String(q), { x, y, raio: RAIO_DA_QUE_NASCE })
      }
    }
  }

  function riscarMarcas({ g, z, grade }: PenaDoRelevo, marcas: Iterable<Marca>, cor: number): void {
    for (const { x, y, raio } of marcas) g.circle(x * grade, y * grade, raio * grade)
    g.fill({ color: cor, alpha: 0.18 }).stroke({ width: 2 * z, color: cor, alpha: 0.95 })
  }

  const naMao = (alt: boolean): Pick<TracoDePlantas, 'tira' | 'quais' | 'tamanho'> => {
    const { tira, quais, tamanho } = useFerramentaDoRelevo.getState().novo.plantas
    return { tira: tira !== alt, quais: quais === 'tudo' ? PLANTAS : [quais], tamanho }
  }

  return {
    comecar(p, alt) {
      const { map, pisoAtivo } = useMapStore.getState()
      const { piso, medida } = cenaDoRelevo(map, pisoAtivo)
      traco = { ...naMao(alt), quadrados: new Set(), carimbos: new Set(), marcas: new Map(), cabe: ondeCabePlanta(map, pisoAtivo, reservasDoAndar(map, pisoAtivo, piso.grade, medida)), ultimo: p }
      passar(traco, p, p)
    },
    mover(p) {
      if (traco === null) return
      passar(traco, traco.ultimo, p)
      traco.ultimo = p
    },
    soltar() {
      const t = traco
      traco = null
      return t === null ? null : (map, piso) => passarPlantas(map, piso, t, t.cabe)
    },
    cancelar: () => {
      traco = null
    },
    riscar(pena) {
      if (traco !== null && traco.marcas.size > 0) riscarMarcas(pena, traco.marcas.values(), traco.tira ? BRASA : LATAO)
    },
    mirar(pena, p, alt) {
      const { tira, quais, tamanho } = naMao(alt)
      riscarPincel(pena, p, tamanho, tira ? BRASA : LATAO)
      if (!tira) return
      const { plantas, carimbos } = oQueSai(p, tamanho, quais)
      if (plantas.length + carimbos.length > 0) riscarMarcas(pena, [...plantas, ...carimbos], BRASA)
    },
  }
}

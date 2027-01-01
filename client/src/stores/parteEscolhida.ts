/** O QUE SE FAZ COM A PARTE ESCOLHIDA da caverna: o clique, o cartão e o teclado chamam daqui. Cada ação é um passo só do Ctrl+Z, e o recado vai para o cartão. */
import { gradeDaCaverna, cavernaDoPiso } from '../regras/caverna/noMapa'
import { CELULAS } from '../regras/caverna/malha'
import { parteNoPonto } from '../regras/caverna/partes/achar'
import { celulasDe } from '../regras/caverna/partes/celulas'
import type { MudaNaParte } from '../regras/caverna/partes/editar'
import type { Ponto } from '../regras/cidade/contas'
import { quantasCelulas } from '../regras/formaDoTraco/voltas'
import type { MapData, RegionPoint } from '../types/map'
import type { CavernaDoMapa, ParteDaCaverna } from '../types/mapa/caverna'
import { useFerramentaDaCaverna, type ModoDaCaverna, type ParteNaMao } from './ferramentaDaCaverna'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

const SAIU: Readonly<Record<ParteDaCaverna['que'], string>> = { salao: 'O salão saiu', tunel: 'O túnel saiu', nivel: 'O nível saiu', abismo: 'O abismo saiu' }
export const GRANDE = 'Aqui a caverna é uma área só, grande demais para escolher de uma vez. Use o Cavar e o Encher para mudar um pedaço.'
/** Quanto a cópia fica longe da outra, em quadrados: a rocha entre as duas segura. */
const ENTRE_AS_DUAS = 2

/** O modo que vale agora. Com a seta, o que está escolhido se puxa e se leva como no Mover, seja qual for o que ficou ligado na Caverna. */
export const modoNaMao = (): ModoDaCaverna => (useMapStore.getState().activeTool === 'select' ? 'mover' : useFerramentaDaCaverna.getState().modo)

/** Achar no desenho é caro: a mesma escolha, na mesma caverna, responde do que já foi lido. */
let lida: { readonly caverna: CavernaDoMapa; readonly naMao: ParteNaMao; readonly parte: ParteDaCaverna | null } | null = null

/** A parte que está na mão, como ela é neste mapa; `null` = nenhuma, ou ela não existe mais. */
export function parteDaMao(map: MapData, piso: number, naMao: ParteNaMao | null): ParteDaCaverna | null {
  const caverna = cavernaDoPiso(map, piso)
  if (caverna === undefined || naMao === null) return null
  if (lida?.caverna === caverna && lida.naMao === naMao) return lida.parte
  const achada = naMao.id === '' ? parteNoPonto(caverna, naMao.em) : (caverna.partes?.find((p) => p.id === naMao.id) ?? null)
  const parte = achada === 'grande' ? null : achada
  lida = { caverna, naMao, parte }
  return parte
}

export function parteEscolhida(): ParteDaCaverna | null {
  const { map, pisoAtivo } = useMapStore.getState()
  return parteDaMao(map, pisoAtivo, useFerramentaDaCaverna.getState().parte)
}

/** Um lugar dentro dela: a célula do meio da lista, que nunca cai num buraco. */
function dentroDela(parte: ParteDaCaverna): Ponto {
  const c = celulasDe(parte)
  let faltam = Math.ceil(quantasCelulas(c) / 2)
  const q = c.dentro.findIndex((v) => {
    faltam -= v
    return faltam === 0
  })
  return [(c.i0 + (q % c.L) + 0.5) / CELULAS, (c.j0 + Math.floor(q / c.L) + 0.5) / CELULAS]
}

/** O clique num ponto do mapa. `grande` = há caverna ali, mas numa área só, sem fim por perto. */
export function pegarAParteEm(p: RegionPoint, avisaSeGrande = false): 'pegou' | 'grande' | 'nada' {
  const { map, pisoAtivo } = useMapStore.getState()
  const { pegarParte, dizer } = useFerramentaDaCaverna.getState()
  const caverna = cavernaDoPiso(map, pisoAtivo)
  const grade = gradeDaCaverna(map, pisoAtivo)
  const em: Ponto = [p.x / grade, p.y / grade]
  const achada = caverna === undefined ? null : parteNoPonto(caverna, em)
  if (achada === null || achada === 'grande') {
    if (achada === 'grande' && avisaSeGrande) dizer(GRANDE)
    return achada ?? 'nada'
  }
  pegarParte({ id: achada.id, em })
  dizer('')
  return 'pegou'
}

/** Muda a parte e continua com ela na mão. `false` = não há parte escolhida. */
export function mudarAParte(muda: MudaNaParte, juntar?: string): boolean {
  const parte = parteEscolhida()
  if (parte === null) return false
  const { casca, irregular, dizer, pegarParte } = useFerramentaDaCaverna.getState()
  const feita = useMapStore.getState().naParteDaCaverna(parte, muda, { casca, irregular }, juntar)
  if (feita === null) return true
  pegarParte(feita.parte === null ? null : { id: feita.parte.id, em: dentroDela(feita.parte) })
  dizer(feita.avisos.join(' '))
  return true
}

function meioDela(parte: ParteDaCaverna): Ponto {
  const { i0, j0, L, A } = celulasDe(parte)
  return [(i0 + L / 2) / CELULAS, (j0 + A / 2) / CELULAS]
}

/** Em graus, em volta do meio dela. */
export function girarAParte(graus: number): boolean {
  const parte = parteEscolhida()
  if (parte === null) return false
  const [mx, my] = meioDela(parte)
  // Um quarto de volta sai exato: com o seno de máquina, a beira perderia uma célula.
  const [c, s] = [Math.cos((graus * Math.PI) / 180), Math.sin((graus * Math.PI) / 180)].map((v) => Math.round(v * 1e6) / 1e6)
  return mudarAParte({ como: 'transformar', leva: ([x, y]) => [mx + (x - mx) * c - (y - my) * s, my + (x - mx) * s + (y - my) * c] })
}

/** Quanto `Maior` e `Menor` mudam, e o mínimo de cada eixo, em quadrados: uma célula de cada lado. Um décimo de uma parte pequena não chega a uma célula. */
const [UM_DECIMO, DUAS_CELULAS] = [1.1, 2 / CELULAS]
const NAO_MUDOU = 'Deste tamanho ela não passa.'

/** Do meio para fora, cada eixo por si: a parte comprida e fina também engorda. */
export function crescerAParte(para: 'maior' | 'menor'): boolean {
  const parte = parteEscolhida()
  if (parte === null) return false
  const [mx, my] = meioDela(parte)
  const { L, A } = celulasDe(parte)
  const [fx, fy] = [L, A].map((n) => {
    const lado = n / CELULAS
    return para === 'maior' ? Math.max(UM_DECIMO, (lado + DUAS_CELULAS) / lado) : Math.min(1 / UM_DECIMO, Math.max(0, lado - DUAS_CELULAS) / lado)
  })
  const { cavernas } = useMapStore.getState().map
  mudarAParte({ como: 'transformar', leva: ([x, y]) => [mx + (x - mx) * fx, my + (y - my) * fy] })
  const { recado, dizer } = useFerramentaDaCaverna.getState()
  if (recado === '' && useMapStore.getState().map.cavernas === cavernas) dizer(NAO_MUDOU)
  return true
}

/** A cópia nasce do lado que tem lugar, e fica na mão. */
export function copiarAParte(): boolean {
  const parte = parteEscolhida()
  if (parte === null) return false
  const { map, pisoAtivo } = useMapStore.getState()
  const { i0, L } = celulasDe(parte)
  const largura = L / CELULAS + ENTRE_AS_DUAS
  const colunas = (map.width * map.grid) / gradeDaCaverna(map, pisoAtivo)
  const cabe = i0 / CELULAS + largura + L / CELULAS <= colunas
  return mudarAParte({ como: 'copiar', dx: cabe ? largura : -largura, dy: 0 })
}

/** `false` = não há nada da caverna escolhido. O aviso diz o que saiu e como volta. */
export function apagarAEscolhida(): boolean {
  const { tocada, tocar } = useFerramentaDaCaverna.getState()
  if (tocada !== null) {
    if (useMapStore.getState().apagarDaCaverna(tocada)) tocar(null)
    return true
  }
  const parte = parteEscolhida()
  if (parte === null) return false
  const { cavernas } = useMapStore.getState().map
  mudarAParte({ como: 'apagar' })
  if (useFerramentaDaCaverna.getState().parte === null && useMapStore.getState().map.cavernas !== cavernas) useToastStore.getState().push('info', `${SAIU[parte.que]}. Ctrl+Z traz de volta.`)
  return true
}

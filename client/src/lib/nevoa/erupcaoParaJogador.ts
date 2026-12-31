/**
 * A ERUPÇÃO PARA A JOGADORA (30/12/2026): do vulcão, vai só o que se vê ou se sente de onde ela está agora.
 * - A boca, com a fumaça: só enquanto ela vê a boca. A máscara da visão corta o que sobra da coluna.
 * - As pedras: só os blocos do mapa em que ela vê algum pedaço AGORA. Sem a boca, a pedra cai reta na tela dela.
 * - A cinza, o tremor e o clarão: chegam de longe só com a chave do mestre, em quatro graus, sem lugar nem direção.
 * O vulcão numa sala secreta, numa zona oculta ou com o lago secreto não manda nada: ela não pode nem saber que ele existe.
 * Nada daqui vira lembrança. O dano, quantos rios ele tem e a semente são do mestre e nunca vão.
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { AlturasDoPiso } from '../../types/mapa/relevo'
import type { ErupcaoNaTela } from '../../types/mapa/vulcao'
import { lugarDoBloco } from '../../regras/caverna/malha'
import { AJUSTE_DA_ERUPCAO, erupcaoNaTela, escolhasDaErupcao, medidaEmQuadrados, vulcoesDe, type VulcaoVivo } from '../../regras/erupcao'
import type { BoxedRing } from './caixas'
import { marcarAVista } from './cavernaParaJogador'

export interface OlharNaErupcao {
  /** O mapa do andar já sem o que está escondido dela. */
  readonly map: Pick<MapData, 'width' | 'height' | 'grid' | 'alturas'>
  /** As alturas do andar antes de qualquer corte, para saber se o lago da boca foi tirado por ser segredo: a zona oculta também o tira. */
  readonly inteiras: readonly AlturasDoPiso[] | undefined
  readonly rings: readonly BoxedRing[]
  /** O mestre pintou alguma coisa para ela ver, além do que a ficha alcança. */
  readonly pintado: boolean
  /** O ponto está à vista agora (com o que o mestre pintou e as tampas). */
  readonly aVista: (p: RegionPoint) => boolean
  /** O ponto mora em lugar que ela não pode saber que existe. */
  readonly escondido: (p: RegionPoint) => boolean
}

const EM_VOLTA_DA_BOCA = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)] as const)
/** Em quantos graus a força chega a quem não vê o vulcão: o número certo é do mestre. */
const GRAUS = 4
const emGraus = (v: number): number => Math.ceil(v * GRAUS) / GRAUS

function perdeuOLago({ vulcao }: VulcaoVivo, { map, inteiras }: OlharNaErupcao): boolean {
  const lagos = (alturas: readonly AlturasDoPiso[] | undefined): number => (alturas ?? []).reduce((n, { formas }) => n + formas.filter((f) => f.tipo === 'lago' && vulcao.partes.includes(f.id)).length, 0)
  return lagos(map.alturas) < lagos(inteiras)
}

/** Quais destes blocos ela vê agora, nem que seja um pedaço. */
function blocosAVista(blocos: readonly string[], grade: number, { map, rings, pintado, aVista }: OlharNaErupcao): string[] {
  const { bloco } = AJUSTE_DA_ERUPCAO
  const [L, A] = medidaEmQuadrados(map, grade).map(Math.ceil)
  const vistas = new Uint8Array(L * A)
  for (const ring of rings) marcarAVista(vistas, { L, A, coluna: 0, linha: 0, di: 0, dj: 0, lado: grade }, ring)
  return blocos.filter((id) => {
    const lugar = lugarDoBloco(id)
    if (lugar === null) return false
    const [i0, j0] = [lugar[0] * bloco, lugar[1] * bloco]
    for (let j = j0; j < Math.min(A, j0 + bloco); j += 1) {
      for (let i = i0; i < Math.min(L, i0 + bloco); i += 1) {
        // A tampa (telhado fechado, zona oculta) e o que o pincel do mestre mostrou quem sabe é o `aVista`; o pintado basta de 2 em 2.
        if ((vistas[j * L + i] === 1 || (pintado && (i & 1) === 0 && (j & 1) === 0)) && aVista({ x: (i + 0.5) * grade, y: (j + 0.5) * grade })) return true
      }
    }
    return false
  })
}

/** O campo do recorte. `undefined` = nada a mostrar: o mesmo de um mapa sem vulcão. */
export function erupcaoParaJogador(olhar: OlharNaErupcao): Pick<MapData, 'erupcaoNaTela'> {
  const { map, aVista, escondido } = olhar
  const saem = (map.alturas ?? []).flatMap((alturas) => vulcoesDe([alturas]).flatMap((v): ErupcaoNaTela[] => {
    const inteira = erupcaoNaTela(v, alturas.grade, medidaEmQuadrados(map, alturas.grade))
    if (inteira?.boca === undefined) return []
    const { x, y, raio } = inteira.boca
    if (escondido({ x, y }) || perdeuOLago(v, olhar)) return []
    const veABoca = [[0, 0] as const, ...EM_VOLTA_DA_BOCA].some(([dx, dy]) => aVista({ x: x + dx * raio * 0.8, y: y + dy * raio * 0.8 }))
    const blocos = blocosAVista(inteira.pedras?.blocos ?? [], alturas.grade, olhar)
    const pedras = inteira.pedras === undefined || blocos.length === 0 ? {} : { pedras: { ...inteira.pedras, blocos } }
    if (veABoca) {
      const { pedras: _todas, ...resto } = inteira
      return [{ ...resto, ...pedras }]
    }
    const sente = escolhasDaErupcao(v.vulcao).longe && inteira.ciclo !== undefined
    const deLonge = sente ? Object.fromEntries((['cinza', 'tremor', 'clarao'] as const).flatMap((k) => (inteira[k] === undefined ? [] : [[k, emGraus(inteira[k])]]))) : {}
    return blocos.length === 0 && Object.keys(deLonge).length === 0 ? [] : [{ grade: inteira.grade, ciclo: inteira.ciclo, ...pedras, ...deLonge }]
  }))
  return { erupcaoNaTela: saem.length === 0 ? undefined : saem }
}

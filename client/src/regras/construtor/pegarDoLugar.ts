/**
 * PEGAR O QUE NASCEU SOZINHO: a árvore do campo, a pedra, o barco e a barraca não são registro do Construtor, e mesmo assim o mestre as
 * escolhe com um clique. Na tela cada uma é uma planta de número NEGATIVO, que é o lugar dela escrito em centésimos de casa. Quando ele
 * mexe, ela passa a ser dele (`noLugar.ts`): entra na mesa com número de verdade e o lugar de onde saiu fica marcado. O moinho também é uma
 * delas na tela, com o número dele na cidade, e nunca vai para a mesa (`moinhoNoConstrutor.ts`). Puro.
 */
import type { BlocoDoQuintal, CidadeDoMapa } from '../../types/mapa/cidade'
import type { GrupoDoLugar } from '../../types/mapa/tiradoDaCidade'
import { idDoBloco, LADO_DO_BLOCO, lerBlocoDoQuintal, PECAS_DO_QUINTAL, type NomeDaPecaDoQuintal, type PecaPintada } from '../cidade/blocoDoQuintal'
import { curto, type Caixa, type Ponto } from '../cidade/contas'
import { grupoDaPeca, raioDaPeca } from '../cidade/doLugar/grupos'
import { semPlantasNoChaoAberto, type MapaDoChaoAberto } from '../cidade/doLugar/noCavado'
import { chaveDaPeca, daMao, quintalQueSeVe } from '../cidade/doLugar/queSeVe'
import { abrirMoinho, moinhoPeloNumero, RAIO_DA_VARANDA, type Moinho } from '../cidade/moinho'
import { PLANTAS } from './catalogo'
import type { GrupoDePlanta, Planta } from './tipos'

/** O lado de uma linha na conta do número: maior que qualquer mapa em centésimos de casa. */
const LINHA = 2 ** 22
const CENTESIMOS = 100
export const ehDoLugar = (id: number): boolean => id < 0
const idDoLugar = (x: number, y: number): number => -(Math.round(y * CENTESIMOS) * LINHA + Math.round(x * CENTESIMOS) + 1)
function lugarDoId(id: number): Ponto {
  const n = -id - 1
  return [(n % LINHA) / CENTESIMOS, Math.floor(n / LINHA) / CENTESIMOS]
}

/** Mais longe do zero que qualquer lugar: de um número destes para baixo é um moinho. */
const DO_MOINHO = 2 ** 50
export const idDoMoinho = (numero: number): number => -DO_MOINHO - numero
export const ehMoinhoDoLugar = (id: number): boolean => id <= -DO_MOINHO
export const numeroDoMoinho = (id: number): number => -id - DO_MOINHO
const comoPeca = ({ id, x, y, tam, rumo }: Moinho): Planta => ({ id: idDoMoinho(id), grupo: 'solta', qual: 'moinho', peca: 'moinho', x, y, giro: rumo, tam, r: curto(RAIO_DA_VARANDA * tam), mao: false })

/** O que a gaveta Verde chama de outro jeito. O que não está nela vale pelo grupo do lugar. */
const NO_CATALOGO = new Map(Object.entries(PLANTAS).flatMap(([grupo, { pecas }]) => pecas.map((p) => [p, grupo as GrupoDePlanta] as const))) // as GrupoDePlanta: as chaves de PLANTAS são os grupos; as const: o par como tupla
const DO_LUGAR: Readonly<Record<GrupoDoLugar, Planta['grupo']>> = { arvores: 'arvore', moitas: 'moita', pedras: 'pedra', rocas: 'solta', coisas: 'solta' }
/** De que grupo do lugar é o que ele planta. */
export const GRUPO_NO_LUGAR: Readonly<Record<Planta['grupo'], GrupoDoLugar>> = { arvore: 'arvores', palmeira: 'arvores', oliveira: 'arvores', moita: 'moitas', flor: 'moitas', pedra: 'pedras', solta: 'coisas' }

function comoPlanta(p: PecaPintada): Planta | null {
  const grupo = grupoDaPeca(p)
  if (grupo === null) return null
  const { peca, x, y, giro, tam } = p
  return { id: idDoLugar(x, y), grupo: grupo === 'coisas' ? 'solta' : (NO_CATALOGO.get(peca) ?? DO_LUGAR[grupo]), peca, x, y, giro, tam, r: curto(raioDaPeca(p)), mao: false }
}
const dosBlocos = new WeakMap<BlocoDoQuintal, readonly Planta[]>()
function plantasDoBloco(bloco: BlocoDoQuintal): readonly Planta[] {
  let plantas = dosBlocos.get(bloco)
  if (plantas === undefined) {
    plantas = lerBlocoDoQuintal(bloco).flatMap((p) => (p.tipo === 'objeto' ? (comoPlanta(p) ?? []) : []))
    dosBlocos.set(bloco, plantas)
  }
  return plantas
}

const mesmosBlocos = (a: readonly BlocoDoQuintal[], b: readonly BlocoDoQuintal[]): boolean => a === b || (a.length === b.length && a.every((v, k) => v === b[k]))

/** O que se vê na cidade e não está na mesa. */
export interface PlantasDoLugar {
  readonly pega: (id: number) => Planta | null
  readonly perto: (caixa: Caixa) => readonly Planta[]
}
export const SEM_LUGAR: PlantasDoLugar = { pega: () => null, perto: () => [] }
/** Até onde do meio dela vai a maior peça, em casas: o navio. */
const MAIOR_PECA = 6

const daCidade = new WeakMap<CidadeDoMapa, { readonly quintal: readonly BlocoDoQuintal[]; readonly prontas: PlantasDoLugar }>()
/** As mesmas para a mesma cidade: a tela guarda o que calculou por elas. Com `map`, a que sumiu em cima de uma caverna ou de terra pintada não se pega. */
export function plantasDoLugar(cidade: CidadeDoMapa | undefined, map?: MapaDoChaoAberto): PlantasDoLugar {
  if (cidade === undefined) return SEM_LUGAR
  const doQueSeVe = quintalQueSeVe(cidade)
  const quintal = map === undefined ? doQueSeVe : semPlantasNoChaoAberto(doQueSeVe, map, cidade)
  const guardadas = daCidade.get(cidade)
  let prontas = guardadas !== undefined && mesmosBlocos(guardadas.quintal, quintal) ? guardadas.prontas : undefined
  if (prontas === undefined) {
    const blocos = new Map(quintal.map((b) => [b.id, b]))
    const dele = daMao(cidade)
    const no = (id: string): readonly Planta[] => {
      const bloco = blocos.get(id)
      return bloco === undefined ? [] : plantasDoBloco(bloco).filter((p) => !dele.has(chaveDaPeca(p.peca, p)))
    }
    const moinhos = (cidade.moinhos?.lugares ?? []).map((m) => comoPeca(abrirMoinho(m)))
    const oMoinho = (id: number): Planta | null => {
      const m = moinhoPeloNumero(cidade, numeroDoMoinho(id))
      return m === null ? null : comoPeca(m)
    }
    prontas = {
      pega: (id) => (ehMoinhoDoLugar(id) ? oMoinho(id) : ehDoLugar(id) ? (no(idDoBloco(...lugarDoId(id))).find((p) => p.id === id) ?? null) : null),
      perto: ([x0, y0, x1, y1]) => {
        const naCaixa = (p: Planta): boolean => p.x + p.r >= x0 && p.y + p.r >= y0 && p.x - p.r <= x1 && p.y - p.r <= y1
        const achadas: Planta[] = moinhos.filter(naCaixa)
        for (let y = y0 - MAIOR_PECA; y < y1 + MAIOR_PECA + LADO_DO_BLOCO; y += LADO_DO_BLOCO) {
          for (let x = x0 - MAIOR_PECA; x < x1 + MAIOR_PECA + LADO_DO_BLOCO; x += LADO_DO_BLOCO) {
            for (const p of no(idDoBloco(x, y))) if (naCaixa(p)) achadas.push(p)
          }
        }
        return achadas
      },
    }
    daCidade.set(cidade, { quintal, prontas })
  }
  return prontas
}

const DE_UM_QUARTO = /^(navio|navioDeDois|pesqueiro|veleiro|cargueiro|velaAberta|balsa|bote|guindaste|camelo)(0|90|180|270)$/
const [VOLTA, QUARTO] = [Math.PI * 2, Math.PI / 2]
const ehNome = (nome: string): nome is NomeDaPecaDoQuintal => PECAS_DO_QUINTAL.some((p) => p === nome)
/** O barco e o guindaste têm uma imagem para cada quarto de volta, com a luz no lugar: girar escolhe a mais perto, e o que sobra é giro. */
export function noRumo<P extends Pick<Planta, 'peca' | 'giro'>>(p: P): P {
  const [, nome, quarto] = DE_UM_QUARTO.exec(p.peca) ?? []
  if (nome === undefined) return p
  const todo = (Number(quarto) / 360) * VOLTA + p.giro
  const quartos = Math.round(todo / QUARTO)
  const peca = `${nome}${(((quartos % 4) + 4) % 4) * 90}`
  return ehNome(peca) ? { ...p, peca, giro: todo - quartos * QUARTO } : p
}

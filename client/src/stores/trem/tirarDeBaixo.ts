/**
 * QUEM FICOU DEBAIXO DO TREM QUE PAROU (28/12/2026): vai para o lugar livre mais perto, com quem vai junto dela. Saiu do `trensStore` sem
 * mudar nada.
 */
import { larguraNaLinha } from '../../regras/ferrovia/composicao'
import { lugarEscondido, quemEstaDebaixo, quemEstaEmCima } from '../../regras/ferrovia/naCena'
import { folgaDoCarro, longeDaLinha, RASPA } from '../../regras/ferrovia/naFrente'
import { percursoDoTrem } from '../../regras/ferrovia/percurso'
import { fichaNaConta } from '../../regras/ferrovia/plataforma'
import { carrierOf } from '../../lib/carry'
import { disembarkSpot, GATHER_MAX_RING } from '../../lib/gatherParty'
import { travaDaFichaDoJogador } from '../../lib/moveValidation'
import { escondidosDosJogadores } from '../../lib/nevoa/escondidoDosJogadores'
import { mapaDoPiso } from '../../lib/pisos'
import { passoDeQuemVaiJunto, quemVaiCom } from '../../lib/veiculo/levarJunto'
import { vehicleCarrying } from '../../lib/vehicle'
import type { MapData, RegionPoint, Token } from '../../types/map'
import { comoCena, fichasAVista, noMorro, podeIr, type MudancaDaCena, type TremVivo } from './vivo'

/**
 * O trem parou em cima de quem estava no trilho: a ficha vai para o lugar livre mais perto, ao lado da linha (na linha, o trem a pegaria
 * de novo). Fica onde está, sem ir junto, a que o mestre travou, a que não tem para onde sair e a que as jogadoras veem num trecho em que
 * não veem o trem: pular sozinha contaria que há algo ali.
 */
export function tirarDeBaixo(vivo: TremVivo, map: MapData, outros: readonly TremVivo[], mudanca: MudancaDaCena): { vivo: TremVivo; sairam: Token[]; ficaram: Token[] } {
  const { carros, grid, percurso, trem, bordo } = vivo
  const vao = new Set(bordo.map((p) => p.tokenId))
  const [sairam, ficaram]: [Token[], Token[]] = [[], []]
  const naoVao = new Map<string, RegionPoint>()
  const aVista = fichasAVista(map)
  // Outro trem que parou neste mesmo tique já pode ter posto alguém ao lado.
  let andar = mapaDoPiso(mudanca.fichas.size === 0 ? map : { ...map, tokens: map.tokens.map((t) => ({ ...t, ...mudanca.fichas.get(t.id) })) }, percurso.piso)
  const parado = comoCena(vivo)
  const debaixo = [...quemEstaEmCima(andar.tokens, parado, grid, podeIr), ...quemEstaDebaixo(andar.tokens.filter((t) => !noMorro(vivo, t)), parado, grid, podeIr, (t) => fichaNaConta(map, percurso.piso, t).raio)].filter((p) => !vao.has(p.tokenId))
  const feitas = new Set<string>()
  for (const { tokenId } of debaixo) {
    if (feitas.has(tokenId)) continue
    const grupo = grupoDaFicha(andar, tokenId, new Set(debaixo.map((p) => p.tokenId)), vao)
    const [raiz] = grupo
    if (raiz === undefined) continue
    for (const { ficha } of grupo) feitas.add(ficha.id)
    const embaixo = debaixo.filter((p) => grupo.some(({ ficha }) => ficha.id === p.tokenId))
    const elasVeem = grupo.some(({ ficha }) => aVista.has(ficha.id))
    const presa = travaDaFichaDoJogador(raiz.ficha) !== null || (elasVeem && embaixo.some((p) => lugarEscondido(trem, carros[p.vagao], p.frente, grid)))
    const casa = presa ? null : lugarAoLado(vivo, andar, grupo, outros, elasVeem, new Set([...vao, ...(elasVeem ? andar.tokens.flatMap((f) => (aVista.has(f.id) ? [] : [f.id])) : [])]))
    if (casa === null) {
      for (const { ficha } of grupo) if (embaixo.some((p) => p.tokenId === ficha.id)) naoVao.set(ficha.id, { x: ficha.x, y: ficha.y })
      ficaram.push(raiz.ficha)
      continue
    }
    for (const { ficha } of grupo) mudanca.fichas.set(ficha.id, { x: ficha.x + casa.x - raiz.ficha.x, y: ficha.y + casa.y - raiz.ficha.y })
    andar = { ...andar, tokens: andar.tokens.map((f) => ({ ...f, ...mudanca.fichas.get(f.id) })) }
    sairam.push(raiz.ficha)
  }
  return { vivo: naoVao.size === 0 && vivo.naoVao.size === 0 ? vivo : { ...vivo, naoVao }, sairam, ficaram }
}

/** Uma ficha que sai de baixo do trem junto com outras, e quem a leva; a primeira do grupo é a que leva todas. */
interface FichaDoGrupo {
  ficha: Token
  quemLeva: Token | null
}

/**
 * Quem sai com esta ficha: o veículo leva quem vai nele, e quem leva alguém o leva. Separados, cada um pararia num canto. Quem vai no trem
 * (`vao`) não entra; e quem leva a ferida só é tirado do lugar se também está debaixo dele.
 */
function grupoDaFicha(andar: MapData, tokenId: string, debaixo: ReadonlySet<string>, vao: ReadonlySet<string>): FichaDoGrupo[] {
  const porId = new Map(andar.tokens.map((t) => [t.id, t]))
  const ela = porId.get(tokenId)
  if (ela === undefined) return []
  const levador = carrierOf(andar, ela)
  const quem = levador !== null && debaixo.has(levador.id) ? levador : ela
  const veiculo = vehicleCarrying(andar, quem.id)
  const raiz = veiculo !== null && !vao.has(veiculo.id) ? veiculo : quem
  const juntas = [...quemVaiCom(andar, new Set([raiz.id]))].flatMap(([id, deQuem]): FichaDoGrupo[] => {
    const ficha = porId.get(id)
    return ficha === undefined || vao.has(id) ? [] : [{ ficha, quemLeva: porId.get(deQuem) ?? raiz }]
  })
  return [{ ficha: raiz, quemLeva: null }, ...juntas]
}

/** Quem está debaixo do trem procura lugar até aqui, em casas. */
const PROCURA_MAXIMA = 12

/** Até que anel procurar: a borda do trem, a criatura e quem vai com ela, e duas casas de sobra. Com os três de sempre, a de 3 casas não sai. */
function aneisDoGrupo({ percurso, grid }: TremVivo, grupo: readonly FichaDoGrupo[]): number {
  const [{ ficha: raiz }] = grupo
  const dela = Math.max(...grupo.map(({ ficha }) => Math.hypot(ficha.x - raiz.x, ficha.y - raiz.y) / grid + ficha.size / 2))
  return Math.min(PROCURA_MAXIMA, Math.max(GATHER_MAX_RING, Math.ceil(larguraNaLinha(percurso) / 2 + RASPA + dela) + 2))
}

/**
 * A casa livre mais perto em que o grupo todo cabe: fora deste trem e da linha dele, fora dos outros trens e, se der, dos outros trilhos.
 * `elasVeem`: do trem e da linha que as jogadoras não veem ninguém desvia, porque o desvio contaria que há algo ali; o NPC que cairia em
 * cima de um trem assim fica onde está, ou sumiria com ele.
 */
function lugarAoLado(vivo: TremVivo, andar: MapData, grupo: readonly FichaDoGrupo[], outros: readonly TremVivo[], elasVeem: boolean, naoOcupam: ReadonlySet<string>): RegionPoint | null {
  const { carros, grid, percurso, trilhos } = vivo
  const [{ ficha: raiz }] = grupo
  const linhas = [...new Set(trilhos.flatMap((t) => percursoDoTrem(trilhos, t.id, grid) ?? []))].filter((l) => l !== percurso && l.piso === percurso.piso)
  const vagoes = [...carros, ...outros.flatMap((o) => o.carros.filter((c) => !elasVeem || (o.trem.secret !== true && c.parte !== null)))]
  const noLugar = (casa: RegionPoint): Token[] => grupo.map(({ ficha }) => ({ ...ficha, x: ficha.x + casa.x - raiz.x, y: ficha.y + casa.y - raiz.y }))
  const vaoJunto = (casa: RegionPoint): boolean =>
    grupo.every(({ ficha, quemLeva }) => {
      if (quemLeva === null) return true
      const la = passoDeQuemVaiJunto(andar, ficha, quemLeva, { dx: casa.x - raiz.x, dy: casa.y - raiz.y })
      return la.x !== ficha.x || la.y !== ficha.y
    })
  const cabem = (casa: RegionPoint): boolean =>
    noLugar(casa).every((t) => {
      const raio = (t.size * grid) / 2
      return vagoes.every((c) => folgaDoCarro(c, { x: t.x, y: t.y, raio }) >= RASPA * grid) && longeDaLinha(percurso, t, raio, grid)
    }) && vaoJunto(casa)
  const foraDosTrilhos = (casa: RegionPoint): boolean => noLugar(casa).every((t) => linhas.every((l) => longeDaLinha(l, t, (t.size * grid) / 2, grid, elasVeem ? l.escondido : l.tunel)))
  const semLugar = new Set([...naoOcupam, ...grupo.map(({ ficha }) => ficha.id)])
  const aneis = aneisDoGrupo(vivo, grupo)
  const procurar = (serve: (casa: RegionPoint) => boolean): RegionPoint | null => {
    const casa = disembarkSpot(andar, { ...raiz, id: `trem-${raiz.id}` }, raiz, semLugar, escondidosDosJogadores(andar), serve, aneis)
    return casa === null || !serve(casa) ? null : { x: casa.x, y: casa.y }
  }
  const casa = procurar((c) => cabem(c) && foraDosTrilhos(c)) ?? procurar(cabem)
  return casa === null || outros.some((o) => quemEstaEmCima(noLugar(casa), comoCena(o), grid, podeIr).length > 0) ? null : casa
}

/// <reference types="vite/client" />
/**
 * O TREM ANDANDO (28/12/2026, `regras/ferrovia/`): um tique a cada `TIQUE_DO_TREM_MS`, só no mestre. A viagem mora aqui, e não no mapa:
 * mudar o mapa a cada tique refaria o recorte de todas as jogadoras. O mapa só muda para levar quem vai em cima (`PASSO_DE_QUEM_VAI_MS`),
 * num passo que põe a ficha e o trem juntos, e para guardar o lugar de vez em quando. Fora do Ctrl+Z, como os NPCs.
 *
 * O que as jogadoras veem sai do `mundoComOsTrens`; quem corta para cada uma é `net/sessao/trensNaSessao.ts`. Pausa da cena, pausa dos
 * NPCs e batalha congelam o trem na hora, e na volta ele arranca do zero.
 */
import { create } from 'zustand'
import type { HostScene, HostWorld } from '../net/hostSession'
import { cabeNaLinha, pontasNoPercurso, posicionar, sDentroDaLinha } from '../regras/ferrovia/composicao'
import { comAParteAVista, lugarDoTremNoMapa, lugarNoTunel, quemEstaEmCima, tremDoMapa, type CarroNaCena, type QuemVai, type TremNaCena } from '../regras/ferrovia/naCena'
import { alcanceDoOlhar, folgaDoCarro, quemEstaNaFrente, type FichaNoCaminho } from '../regras/ferrovia/naFrente'
import { daquiDoPercurso, type Percurso } from '../regras/ferrovia/percurso'
import { lugarNoMapa, lugarNoTrem } from '../regras/ferrovia/quemVai'
import { faltaAteOutroTrem, FREIO, passoDoTrem, tremParado, type EstadoDoTrem, type Marcha } from '../regras/ferrovia/trem'
import { pisoDe } from '../lib/pisoDaEntidade'
import type { MapData, Token, Trilho } from '../types/map'
import type { Trem } from '../types/mapa/trens'
import { subscribeToOpenings, useAdventureStore } from './adventureStore'
import { useBatalhaDBTStore } from './batalhaDBTStore'
import { useBatalhaStore } from './batalhaStore'
import { useMapStore } from './mapStore'
import { usePausaDosNpcsStore } from './pausaDosNpcsStore'
import { useToastStore } from './toastStore'
import { cenaAbertaDaVida, cenasDaVida, MAPA_SOLTO, mudarNaCena, useVidaStore } from './vidaStore'

export const TIQUE_DO_TREM_MS = 200
/** De quanto em quanto tempo quem vai em cima é gravado no mapa. Cada gravação refaz o recorte das jogadoras. */
export const PASSO_DE_QUEM_VAI_MS = 400
/** Sem ninguém em cima, o lugar do trem é só para o arquivo. */
const GUARDAR_O_LUGAR_MS = 5000
/** O trem que parou por alguém espera isto depois que a pessoa sai. */
const RETOMAR_MS = 2000
/** Janela escondida acorda menos: um tique anda no máximo isto. */
const MAIOR_PASSO_S = 1
/** Mais longe que isto (casas), quem passou pelo trem volta a contar. */
const JA_PASSOU = 1.2
/** Quem o mestre deixou passar e o trem não alcançou sai da lista a esta distância (casas). */
const FORA_DO_CAMINHO = 40

interface Passageiro extends QuemVai {
  /** O último lugar que o trem deu a ela: outro lugar no mapa = alguém a moveu. */
  x: number
  y: number
}

export interface TremVivo {
  sceneId: string
  trem: Trem
  percurso: Percurso
  /** As linhas de que o percurso saiu. */
  trilhos: readonly Trilho[]
  grid: number
  estado: EstadoDoTrem
  carros: readonly CarroNaCena[]
  /** Onde a frente estava no tique de antes, para o desenho ir de um ao outro, e a hora deste. */
  sDeAntes: number
  quando: number
  /** Quem vai em cima do trem que anda; parado, a conta é do mapa. */
  bordo: readonly Passageiro[]
  /** Parou por causa desta ficha. */
  bloqueio: { tokenId: string; nome: string } | null
  /** O lugar que está no mapa. */
  guardado: Pick<Trem, 'trilho' | 'pos' | 'sentido'>
}

export interface ApitoDoTrem {
  n: number
  sceneId: string
  tremId: string
  /** O que o mestre aperta é ouvido na cena toda; o automático, só por quem vê o trem. */
  doMestre: boolean
}

interface TrensState {
  /** Pela chave `chaveDoTrem`. */
  trens: ReadonlyMap<string, TremVivo>
  /** As cenas que o mestre pausou (`doApp/vigiaDosTrens.tsx`), pela chave da cena. */
  pausadas: ReadonlySet<string>
  apito: ApitoDoTrem | null
  /** O trem cujo console está aberto. */
  aberto: string | null
  abrir: (tremId: string | null) => void
  definirPausadas: (cenas: ReadonlySet<string>) => void
  /** Muda a marcha de um trem da cena aberta, uma para cima ou para baixo. */
  acelerar: (tremId: string) => void
  frear: (tremId: string) => void
  inverter: (tremId: string) => void
  apitar: (tremId: string) => void
  /** O trem segue por cima de quem o parou, só desta vez. */
  deixarPassar: (tremId: string) => void
  darPasso: () => void
  reset: () => void
}

export const chaveDoTrem = (sceneId: string, tremId: string): string => `${sceneId}|${tremId}`

let relogio: ReturnType<typeof setTimeout> | null = null
let ultimoTique: number | null = null
/** O que é só do relógio, por trem: não muda tela nenhuma. */
interface Miudezas {
  gravarEm: number
  retomarEm: number | null
  /** Quem o mestre deixou passar, e se o trem já está em cima. */
  deixados: Map<string, boolean>
  /** Fichas ocultas por cima de quem o trem está passando. */
  porCima: Set<string>
  /** A lista de fichas do tique de antes: quem caiu em cima do vagão mudou de lugar nela. */
  fichas: readonly Token[]
}
const miudezas = new Map<string, Miudezas>()

interface CenaComTrem {
  sceneId: string
  map: MapData
}

/** A cena aberta e as de fundo com ficha de jogador: na que ninguém olha, o trem espera. */
function cenasQueAndam(): CenaComTrem[] {
  const aberta = cenaAbertaDaVida()
  const { fichasDosJogadores } = useVidaStore.getState()
  return cenasDaVida().filter(({ sceneId, map }) => map.trens !== undefined && (sceneId === aberta || map.tokens.some((t) => fichasDosJogadores.has(t.id))))
}

/** A cena está pausada ou em batalha: nenhum trem dela anda. */
export function cenaParada(sceneId: string, map: Pick<MapData, 'id'>): boolean {
  const chave = sceneId === MAPA_SOLTO ? map.id : sceneId
  const { pausadas } = useTrensStore.getState()
  return (
    usePausaDosNpcsStore.getState().pausadaDesde !== null || pausadas.has(chave) || pausadas.has(map.id) || useBatalhaStore.getState().ligada(chave) || useBatalhaDBTStore.getState().ligada(chave)
  )
}

const mesmoLugar = (a: TremVivo['guardado'], b: TremVivo['guardado']): boolean => a.trilho === b.trilho && a.pos === b.pos && a.sentido === b.sentido

/** O trem vivo desta ficha de trem: o de antes, acertado ao que mudou no mapa, ou um novo, parado. */
function acertado(cena: CenaComTrem, trem: Trem, antes: TremVivo | undefined, agora: number): TremVivo | null {
  const { sceneId, map } = cena
  const { trilhos, grid } = map
  if (trilhos === undefined) return null
  if (antes !== undefined && antes.trem === trem && antes.trilhos === trilhos && antes.grid === grid) return antes
  const mexido = antes === undefined || !mesmoLugar(antes.guardado, trem) || antes.grid !== grid
  let onde = lugarDoTremNoMapa(map, trem)
  if (onde === null) return null
  if (antes !== undefined && !mexido) {
    // O mapa guarda um lugar de até 5 s atrás: quem manda é a viagem, passada para o caminho de agora.
    const daqui = antes.trilhos === trilhos ? null : daquiDoPercurso(antes.percurso, antes.trilhos, antes.estado.s, antes.estado.rumo, grid)
    if (daqui === null) onde = { percurso: onde.percurso, s: antes.estado.s, rumo: antes.estado.rumo }
    else onde = lugarDoTremNoMapa(map, { ...trem, ...daqui }) ?? onde
    if (cabeNaLinha(onde.percurso, trem.vagoes, grid)) onde = { ...onde, s: sDentroDaLinha(onde.percurso, trem.vagoes, onde.s, onde.rumo, grid) }
  }
  const { percurso, s, rumo } = onde
  const marchaDeAntes: Marcha = antes?.estado.marcha ?? 0
  const passouASozinho = trem.sozinho !== undefined && (antes === undefined || antes.trem.sozinho === undefined)
  const estado: EstadoDoTrem = mexido ? { ...tremParado(s, rumo), marcha: trem.sozinho === undefined ? 0 : 2 } : { ...antes.estado, s, rumo, marcha: passouASozinho && marchaDeAntes === 0 ? 2 : marchaDeAntes }
  // Quem ia num vagão que saiu, ou que trocou de lugar na fila, é achado pelo vagão.
  const bordo = mexido
    ? []
    : antes.bordo.flatMap((p) => {
        const vagao = trem.vagoes.findIndex((v) => v.id === antes.trem.vagoes[p.vagao]?.id)
        return vagao < 0 ? [] : [{ ...p, vagao }]
      })
  const { trilho, pos, sentido } = trem
  return {
    sceneId,
    trem,
    percurso,
    trilhos,
    grid,
    estado,
    carros: comAParteAVista(percurso, posicionar(percurso, trem.vagoes, s, rumo, grid)),
    sDeAntes: s,
    quando: agora,
    bordo,
    bloqueio: mexido ? null : antes.bloqueio,
    guardado: { trilho, pos, sentido },
  }
}

const comoCena = (vivo: TremVivo): TremNaCena => ({ trem: vivo.trem, piso: vivo.percurso.piso, andando: vivo.estado.v > 0, quando: vivo.quando, carros: vivo.carros, bordo: vivo.bordo })

/** Quem vai em cima agora: o trem que anda tem a lista dele; do parado, a conta é do mapa. */
export function quemVaiNoTrem(vivo: TremVivo, tokens: readonly Token[]): readonly QuemVai[] {
  return vivo.estado.v > 0 ? vivo.bordo : quemEstaEmCima(tokens, comoCena(vivo), vivo.grid)
}

const ocultaDosJogadores = (t: Token): boolean => t.hidden === true || t.secret === true

/** O que um tique muda no mapa de uma cena. Tudo absoluto: a mesma mudança entra em cada passo do desfazer. */
interface MudancaDaCena {
  fichas: Map<string, { x: number; y: number }>
  /** O trem do túnel em que a ficha está; `null` = saiu dele. */
  tunel: Map<string, string | null>
  trens: Map<string, TremVivo['guardado']>
}

function comAMudanca(map: MapData, { fichas, tunel, trens }: MudancaDaCena): MapData {
  const tokens =
    fichas.size + tunel.size === 0
      ? map.tokens
      : map.tokens.map((t) => {
          const lugar = fichas.get(t.id)
          const marca = tunel.get(t.id)
          if (lugar === undefined && marca === undefined) return t
          const { noTunel, ...resto } = { ...t, ...lugar }
          const nova = marca === undefined ? noTunel : (marca ?? undefined)
          return nova === undefined ? resto : { ...resto, noTunel: nova }
        })
  if (map.trens === undefined || trens.size === 0) return tokens === map.tokens ? map : { ...map, tokens }
  return { ...map, tokens, trens: map.trens.map((t) => (trens.has(t.id) ? { ...t, ...trens.get(t.id) } : t)) }
}

function miudezasDe(chave: string, tokens: readonly Token[]): Miudezas {
  const ja = miudezas.get(chave)
  if (ja !== undefined) return ja
  const novas: Miudezas = { gravarEm: 0, retomarEm: null, deixados: new Map(), porCima: new Set(), fichas: tokens }
  miudezas.set(chave, novas)
  return novas
}

const menorFolga = (carros: readonly CarroNaCena[], ficha: FichaNoCaminho): number => carros.reduce((menor, c) => Math.min(menor, folgaDoCarro(c, ficha)), Infinity)

/** Um tique de um trem. `outros`: os que dividem o percurso com ele. */
function andar(vivo: TremVivo, map: MapData, outros: readonly TremVivo[], dt: number, agora: number, m: Miudezas): { vivo: TremVivo; apitou: boolean; passouPor: Token[] } {
  const { grid, percurso, trem } = vivo
  const antes = vivo.estado
  let { bordo, bloqueio } = vivo
  if (antes.v > 0) bordo = quemMudouDeLugar(vivo, map.tokens, m)
  const aBordo = new Set((antes.v > 0 ? bordo : quemEstaEmCima(map.tokens, comoCena(vivo), grid)).map((p) => p.tokenId))
  const lado = antes.rumo * antes.dir === 1 ? 1 : -1
  const daPiso = map.tokens.filter((t) => pisoDe(t) === percurso.piso && !aBordo.has(t.id))
  const comoObstaculo = (t: Token): FichaNoCaminho => ({ id: t.id, x: t.x, y: t.y, raio: (t.size * grid) / 2 })

  for (const [id, emCima] of [...m.deixados]) {
    const t = daPiso.find((f) => f.id === id)
    const folga = t === undefined ? Infinity : menorFolga(vivo.carros, comoObstaculo(t)) / grid
    if (folga <= 0) m.deixados.set(id, true)
    else if (folga > (emCima ? JA_PASSOU : FORA_DO_CAMINHO)) m.deixados.delete(id)
  }
  const querAndar = antes.marcha > 0 && !antes.invertendo && antes.espera === null
  const ponta = vivo.carros[antes.dir === 1 ? 0 : vivo.carros.length - 1]
  let falta: number | null = null
  let quem: Token | undefined
  if ((querAndar || antes.v > 0) && ponta !== undefined) {
    const alcance = alcanceDoOlhar(Math.max(antes.v, 1), FREIO)
    // Quem está no túnel, ou em cima dele, não está no caminho: por cima do trilho há o morro.
    const fichas = trem.passa === true ? [] : daPiso.filter((t) => !ocultaDosJogadores(t) && t.noTunel === undefined && !m.deixados.has(t.id)).map(comoObstaculo)
    const achou = quemEstaNaFrente(percurso, ponta, antes.rumo, lado, fichas.filter((f) => !noMorro(vivo, f)), alcance, grid)
    if (achou !== null) {
      falta = achou.falta
      quem = map.tokens.find((t) => t.id === achou.ficha.id)
    }
    const pontas = pontasNoPercurso(vivo.carros, antes.rumo)
    const deOutro = faltaAteOutroTrem(
      percurso,
      { ponta: antes.dir === 1 ? pontas.nariz : pontas.cauda, lado },
      outros.map((o) => {
        const { nariz, cauda } = pontasNoPercurso(o.carros, o.estado.rumo)
        return [nariz, cauda] as const
      }),
      alcance,
      grid,
    )
    if (deOutro !== null && (falta === null || deOutro < falta)) {
      falta = deOutro
      quem = undefined
    }
  }
  // Quem saiu da frente ganha um respiro antes de o trem voltar a andar.
  if (bloqueio !== null && quem?.id !== bloqueio.tokenId) {
    m.retomarEm ??= m.deixados.has(bloqueio.tokenId) || trem.passa === true ? agora : agora + RETOMAR_MS
    if (agora >= m.retomarEm) {
      bloqueio = null
      m.retomarEm = null
    } else falta = 0
  } else if (bloqueio !== null) m.retomarEm = null

  const { estado, fatos } = passoDoTrem(antes, { vagoes: trem.vagoes, velocidade: trem.velocidade, ...(trem.sozinho === undefined ? {} : { esperaS: trem.sozinho.esperaS }) }, percurso, dt, falta, grid)
  if (fatos.includes('partiu')) {
    // Quem está em cima na partida vai junto.
    bordo = quemEstaEmCima(map.tokens, comoCena(vivo), grid).flatMap((p): Passageiro[] => {
      const t = map.tokens.find((f) => f.id === p.tokenId)
      return t === undefined ? [] : [{ ...p, x: t.x, y: t.y }]
    })
  }
  const parouPorAlguem = bloqueio === null && estado.v === 0 && estado.marcha > 0 && !estado.invertendo && quem !== undefined && falta !== null && falta < 0.5 * grid
  if (parouPorAlguem && quem !== undefined) bloqueio = { tokenId: quem.id, nome: quem.name }
  const carros = estado.s === antes.s ? vivo.carros : comAParteAVista(percurso, posicionar(percurso, trem.vagoes, estado.s, estado.rumo, grid))

  // Ficha oculta não para o trem: a parada contaria às jogadoras que há algo ali. Só o mestre lê.
  const passouPor: Token[] = []
  if (estado.v > 0) {
    for (const t of daPiso) {
      if (!ocultaDosJogadores(t)) continue
      const emCima = menorFolga(carros, comoObstaculo(t)) <= 0
      if (emCima && !m.porCima.has(t.id)) passouPor.push(t)
      if (emCima) m.porCima.add(t.id)
      else m.porCima.delete(t.id)
    }
  }
  const nada = estado.s === antes.s && estado.v === antes.v && estado.espera === antes.espera && estado.dir === antes.dir && bordo === vivo.bordo && bloqueio === vivo.bloqueio && vivo.sDeAntes === estado.s
  if (nada) return { vivo, apitou: false, passouPor }
  return { vivo: { ...vivo, estado, carros, bordo, bloqueio, sDeAntes: antes.s, quando: agora }, apitou: fatos.includes('partiu') || parouPorAlguem, passouPor }
}

/** A ficha em pé em cima do morro do túnel não está no trilho. */
function noMorro({ percurso, grid }: TremVivo, ficha: { x: number; y: number }): boolean {
  if (percurso.escondido.length === 0) return false
  const { xy, s } = percurso.linha
  let melhor = Infinity
  let aqui = 0
  for (let i = 0; i < s.length; i += 2) {
    const d = Math.hypot(xy[i * 2] - ficha.x, xy[i * 2 + 1] - ficha.y)
    if (d < melhor) [melhor, aqui] = [d, s[i]]
  }
  return melhor < 4 * grid && percurso.escondido.some(([a, b]) => aqui >= a && aqui <= b)
}

/** O mestre pegou alguém do vagão, ou pôs alguém em cima dele, com o trem andando. */
function quemMudouDeLugar(vivo: TremVivo, tokens: readonly Token[], m: Miudezas): readonly Passageiro[] {
  if (tokens === m.fichas) return vivo.bordo
  const { carros, grid, percurso } = vivo
  const porId = new Map(tokens.map((t) => [t.id, t]))
  const caiuEm = (t: Token): Passageiro | null => {
    const lugar = pisoDe(t) === percurso.piso ? lugarNoTrem(carros, t, grid) : null
    return lugar === null || lugarNoTunel(carros[lugar.vagao], lugar.frente, grid) ? null : { tokenId: t.id, ...lugar, x: t.x, y: t.y }
  }
  let mudou = false
  const ficam = vivo.bordo.flatMap((p) => {
    const t = porId.get(p.tokenId)
    if (t !== undefined && t.x === p.x && t.y === p.y) return [p]
    mudou = true
    const novo = t === undefined ? null : caiuEm(t)
    return novo === null ? [] : [novo]
  })
  const jaVao = new Set(vivo.bordo.map((p) => p.tokenId))
  const deAntes = new Map(m.fichas.map((t) => [t.id, t]))
  for (const t of tokens) {
    const antes = deAntes.get(t.id)
    if (antes === t || jaVao.has(t.id) || (antes !== undefined && antes.x === t.x && antes.y === t.y)) continue
    const novo = caiuEm(t)
    if (novo !== null) {
      ficam.push(novo)
      mudou = true
    }
  }
  return mudou ? ficam : vivo.bordo
}

export const useTrensStore = create<TrensState>()((set, get) => {
  const naAberta = (tremId: string, mudar: (vivo: TremVivo) => TremVivo): void => {
    const chave = chaveDoTrem(cenaAbertaDaVida(), tremId)
    const vivo = get().trens.get(chave)
    if (vivo !== undefined) set((s) => ({ trens: new Map(s.trens).set(chave, mudar(vivo)) }))
  }
  const comMarcha = (tremId: string, passo: 1 | -1): void =>
    naAberta(tremId, (vivo) => {
      const marcha = Math.min(2, Math.max(0, vivo.estado.marcha + passo))
      return { ...vivo, estado: { ...vivo.estado, marcha: marcha === 0 ? 0 : marcha === 1 ? 1 : 2, espera: passo === 1 ? vivo.estado.espera : null } }
    })
  const tocarApito = (sceneId: string, tremId: string, doMestre: boolean): void => set((s) => ({ apito: { n: (s.apito?.n ?? 0) + 1, sceneId, tremId, doMestre } }))
  return {
    trens: new Map(),
    pausadas: new Set(),
    apito: null,
    aberto: null,
    abrir: (aberto) => set({ aberto }),
    definirPausadas: (pausadas) => set({ pausadas }),
    acelerar: (tremId) => comMarcha(tremId, 1),
    frear: (tremId) => comMarcha(tremId, -1),
    inverter: (tremId) =>
      naAberta(tremId, (vivo) => {
        const { v, dir, marcha } = vivo.estado
        // Parado, vira na hora; andando, freia até parar e só então vira.
        return { ...vivo, estado: v > 0 ? { ...vivo.estado, invertendo: true } : { ...vivo.estado, dir: dir === 1 ? -1 : 1, espera: null, marcha }, bloqueio: v > 0 ? vivo.bloqueio : null }
      }),
    apitar: (tremId) => tocarApito(cenaAbertaDaVida(), tremId, true),
    deixarPassar: (tremId) =>
      naAberta(tremId, (vivo) => {
        if (vivo.bloqueio !== null) miudezas.get(chaveDoTrem(vivo.sceneId, tremId))?.deixados.set(vivo.bloqueio.tokenId, false)
        return { ...vivo, bloqueio: null }
      }),
    darPasso: () => {
      const agora = Date.now()
      const dt = Math.min(MAIOR_PASSO_S, ultimoTique === null ? TIQUE_DO_TREM_MS / 1000 : Math.max(0, (agora - ultimoTique) / 1000))
      ultimoTique = agora
      const deAntes = get().trens
      const novos = new Map<string, TremVivo>()
      const mudancas: { sceneId: string; mudanca: MudancaDaCena }[] = []
      const apitos: { sceneId: string; tremId: string }[] = []
      for (const cena of cenasQueAndam()) {
        const { sceneId, map } = cena
        const parada = cenaParada(sceneId, map)
        const mudanca: MudancaDaCena = { fichas: new Map(), tunel: new Map(), trens: new Map() }
        const marcados = new Map<string, string>()
        const vivos = (map.trens ?? []).flatMap((trem) => {
          const vivo = acertado(cena, trem, deAntes.get(chaveDoTrem(sceneId, trem.id)), agora)
          return vivo === null ? [] : [{ vivo, novo: !deAntes.has(chaveDoTrem(sceneId, trem.id)) }]
        })
        for (const { vivo: comeco, novo } of vivos) {
          const { trem, grid } = comeco
          const chave = chaveDoTrem(sceneId, trem.id)
          const m = miudezasDe(chave, map.tokens)
          let vivo = comeco
          if (parada) {
            if (vivo.estado.v > 0) vivo = { ...vivo, estado: { ...vivo.estado, v: 0 }, sDeAntes: vivo.estado.s, quando: agora, bordo: quemMudouDeLugar(vivo, map.tokens, m) }
          } else {
            const outros = vivos.flatMap(({ vivo: o }) => (o.trem.id !== trem.id && o.percurso === vivo.percurso ? [novos.get(chaveDoTrem(sceneId, o.trem.id)) ?? o] : []))
            const passo = andar(vivo, map, outros, dt, agora, m)
            vivo = passo.vivo
            if (passo.apitou) apitos.push({ sceneId, tremId: trem.id })
            for (const t of passo.passouPor) useToastStore.getState().push('info', `O trem passou por ${t.name}, que está oculto. Os jogadores não souberam.`)
          }
          const parou = comeco.estado.v > 0 && vivo.estado.v === 0
          const vai = vivo.estado.v > 0 || parou
          const levando = vai ? vivo.bordo : quemEstaEmCima(map.tokens, comoCena(vivo), grid, novo)
          const noTunel = new Set(levando.flatMap((p) => (lugarNoTunel(vivo.carros[p.vagao], p.frente, grid) ? [p.tokenId] : [])))
          for (const id of noTunel) marcados.set(id, trem.id)
          const mudouOTunel = levando.some((p) => noTunel.has(p.tokenId) !== (map.tokens.find((t) => t.id === p.tokenId)?.noTunel === trem.id))
          const intervalo = vivo.bordo.length > 0 ? PASSO_DE_QUEM_VAI_MS : GUARDAR_O_LUGAR_MS
          if (vai && (parou || mudouOTunel || agora >= m.gravarEm)) {
            m.gravarEm = agora + intervalo - TIQUE_DO_TREM_MS / 2
            const daqui = daquiDoPercurso(vivo.percurso, vivo.trilhos, vivo.estado.s, vivo.estado.rumo, grid)
            if (daqui !== null) {
              mudanca.trens.set(trem.id, daqui)
              const bordo = vivo.bordo.map((p) => ({ ...p, ...lugarNoMapa(vivo.carros[p.vagao], p, grid) }))
              for (const { tokenId, x, y } of bordo) mudanca.fichas.set(tokenId, { x, y })
              vivo = { ...vivo, bordo, guardado: daqui, trem: { ...trem, ...daqui } }
            }
          }
          novos.set(chave, vivo)
          m.fichas = map.tokens
        }
        for (const t of map.tokens) if (t.noTunel !== marcados.get(t.id)) mudanca.tunel.set(t.id, marcados.get(t.id) ?? null)
        if (mudanca.fichas.size + mudanca.tunel.size + mudanca.trens.size > 0) mudancas.push({ sceneId, mudanca })
      }
      for (const chave of [...miudezas.keys()]) if (!novos.has(chave)) miudezas.delete(chave)
      // A viagem sai antes do mapa: quem assina o mapa lê os carros já no lugar em que as fichas entram.
      if (novos.size !== deAntes.size || [...novos].some(([chave, vivo]) => deAntes.get(chave) !== vivo)) set({ trens: novos })
      for (const { sceneId, mudanca } of mudancas) {
        mudarNaCena(sceneId, (map) => comAMudanca(map, mudanca))
        const map = cenasDaVida().find((c) => c.sceneId === sceneId)?.map
        if (map !== undefined) aceitarOMapa(sceneId, map)
      }
      for (const { sceneId, tremId } of apitos) tocarApito(sceneId, tremId, false)
    },
    reset: () => {
      miudezas.clear()
      ultimoTique = null
      set({ trens: new Map(), apito: null, aberto: null, pausadas: new Set() })
      acertarRelogio()
    },
  }
})

/** O mapa que este tique acabou de gravar: o trem dele é o mesmo que o vivo, e as fichas dele não foram movidas por mais ninguém. */
function aceitarOMapa(sceneId: string, map: MapData): void {
  const trens = new Map(useTrensStore.getState().trens)
  for (const trem of map.trens ?? []) {
    const chave = chaveDoTrem(sceneId, trem.id)
    const vivo = trens.get(chave)
    const m = miudezas.get(chave)
    if (m !== undefined) m.fichas = map.tokens
    if (vivo !== undefined && mesmoLugar(vivo.guardado, trem)) trens.set(chave, { ...vivo, trem })
  }
  useTrensStore.setState({ trens })
}

function acertarRelogio(): void {
  const correr = cenasQueAndam().length > 0
  if (correr && relogio === null) {
    ultimoTique = null
    armar()
  }
  if (!correr && relogio !== null) {
    clearTimeout(relogio)
    relogio = null
    if (useTrensStore.getState().trens.size > 0) useTrensStore.setState({ trens: new Map() })
  }
}

/** O próximo conta do fim deste: um tique atrasado não empilha outro atrás dele. */
function armar(): void {
  const este = setTimeout(() => {
    useTrensStore.getState().darPasso()
    if (relogio === este) armar()
  }, TIQUE_DO_TREM_MS)
  relogio = este
}

/** Os trens de cada mapa que o relógio não anda, já no lugar: a cena é a mesma enquanto o mapa for o mesmo. */
const parados = new WeakMap<MapData, readonly TremNaCena[]>()

function trensDaCena(sceneId: string, map: MapData): readonly TremNaCena[] {
  const { trens } = useTrensStore.getState()
  const vivos = (map.trens ?? []).map((t) => trens.get(chaveDoTrem(sceneId, t.id)))
  if (vivos.every((v) => v === undefined)) {
    const ja = parados.get(map)
    if (ja !== undefined) return ja
    const novos = (map.trens ?? []).flatMap((t) => tremDoMapa(map, t) ?? [])
    parados.set(map, novos)
    return novos
  }
  return (map.trens ?? []).flatMap((trem, i) => {
    const vivo = vivos[i]
    return vivo === undefined ? (tremDoMapa(map, trem) ?? []) : [{ ...comoCena(vivo), trem, bordo: quemVaiNoTrem(vivo, map.tokens) }]
  })
}

/** O MUNDO DA SALA COM OS TRENS: cada cena servida leva os carros no lugar (`HostScene.trens`). Sem trem nenhum, o mesmo objeto. */
export function mundoComOsTrens(world: HostWorld): HostWorld {
  if (world.open.map.trens === undefined && world.background.every((c) => c.map.trens === undefined)) return world
  const comTrens = (cena: HostScene): HostScene => (cena.map.trens === undefined ? cena : { ...cena, trens: trensDaCena(cena.sceneId ?? MAPA_SOLTO, cena.map) })
  return { ...world, open: comTrens(world.open), background: world.background.map(comTrens) }
}

// Outro mapa, ou a mesma aventura de novo: a viagem era da sessão que saiu.
const pararAoAbrir = subscribeToOpenings(() => useTrensStore.getState().reset())
const seguirOMapa = useMapStore.subscribe((estado, antes) => {
  if (estado.map.trens !== antes.map.trens || estado.map.id !== antes.map.id) acertarRelogio()
})
const seguirAsCenas = useAdventureStore.subscribe((estado, antes) => {
  if (estado.cache !== antes.cache || estado.activeSceneId !== antes.activeSceneId) acertarRelogio()
})
const seguirAsFichas = useVidaStore.subscribe((estado, antes) => {
  if (estado.fichasDosJogadores !== antes.fichasDosJogadores) acertarRelogio()
})

// Em `npm run dev`, o módulo trocado para o relógio velho, como em `vidaStore`.
import.meta.hot?.accept(() => import.meta.hot?.invalidate())
import.meta.hot?.dispose(() => {
  pararAoAbrir()
  seguirOMapa()
  seguirAsCenas()
  seguirAsFichas()
  if (relogio !== null) clearTimeout(relogio)
})

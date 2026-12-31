/**
 * A CAPITAL: dá um lugar a cada monumento e uma classe a cada bairro do plano (`planoDaCapital.ts`). O mais nobre fica junto do
 * palácio e da avenida, o povo na beira. Quem ergue é `pronta/obra.ts`. Pura.
 */
import { MAP_SIDE_MAX } from '../../../lib/mapFactory'
import type { AquedutoDoMapa, ClasseDoBairro, EscolhasDoImperio, MonumentoDoMapa, TipoDoMonumento } from '../../../types/mapa/imperio'
import { comprimento, curto, dentroDoContorno, entre, sorte, type Ponto } from '../contas'
import { LARGURA_DO_AQUEDUTO } from './aqueduto'
import { escolhasCompletas, type EscolhasCompletas } from './estilos'
import { DE_FORA, ESCALAS, MONUMENTOS, filaDosMonumentos } from './monumentos'
import { cantosDoMonumento } from './obstaculos'
import { ladosDaCapital, planoDaCapital, type LadosDoTerreno, type LugarDaObra, type PlanoComQuadras, type PlanoDaCapital, type PorteDaCidade, type PorteEmGrade, type Quadra } from './planoDaCapital'

/** Um bairro tem no máximo tantas quadras: o Sorteio novo de um não refaz meia cidade. */
const QUADRAS_POR_BAIRRO = 4
/** Casas por quadra de 46 x 46 (a do oriental é maior), medido em 60 sementes por estilo; o que cada monumento toma sai à parte. */
const CASAS_POR_QUADRA = { classico: 27.4, oriental: 32.2, deserto: 26.2 }
const QUADRAS_POR_MONUMENTO = { classico: 0.54, oriental: 0.55, deserto: 0.24 }
/** Abaixo disto a quadra fica pequena demais para a rua e duas filas de casas; acima, sobram poucas quadras, e falta lugar para monumento. */
const [MENOR_ESTICA, MAIOR_ESTICA] = [0.94, 1.1]
/** O palácio cresce com a cidade cheia até isto. */
const MAIOR_PALACIO = 1.3
const CASAS_DO_PALACIO_COMUM = 3000
const CASAS_DO_PALACIO_MAIOR = 10_000

/** De 1.000 a 10.000 casas: o plano ganha colunas e filas até a conta fechar. */
export function porteDaCheia(casas: number, E: EscolhasCompletas, apertada?: true): PorteDaCidade {
  const quadras = casas / CASAS_POR_QUADRA[E.estilo] + E.monumentos * QUADRAS_POR_MONUMENTO[E.estilo]
  const palacio = 1 + (MAIOR_PALACIO - 1) * entre((casas - CASAS_DO_PALACIO_COMUM) / (CASAS_DO_PALACIO_MAIOR - CASAS_DO_PALACIO_COMUM), 0, 1)
  const jeito = { palacio, ...(apertada ? { apertada } : {}) }
  if (E.estilo === 'deserto') {
    const largura = Math.sqrt((quadras * 46 ** 2) / Math.PI + 67.5 ** 2) - 67.5
    const aneis = Math.max(2, apertada ? Math.floor(largura / 46 / MENOR_ESTICA) : Math.round(largura / 46))
    return { aneis, estica: largura / 46 / aneis, ...jeito }
  }
  // A cidade cresce para os lados e para o portão por igual, com o palácio perto do fundo.
  let melhor: PorteEmGrade | null = null
  let nota = Infinity
  for (let colunas = 3; colunas < 20; colunas += 1) {
    for (let linhas = Math.max(3, Math.floor(colunas * 0.9)); linhas <= colunas * 1.45 + 1; linhas += 1) {
      const fundos = Math.max(1, Math.round(colunas * 0.3))
      const estica = Math.sqrt(quadras / (2 * colunas * (linhas + fundos + 2) - 4))
      const porte: PorteEmGrade = { colunas, linhas, fundos, estica, ...jeito }
      // No maior mapa vale a planta mais quadrada; fora dele, a que menos estica a quadra.
      const dela = apertada ? (estica < MENOR_ESTICA || estica > MAIOR_ESTICA ? Infinity : Math.max(...ladosDaCapital(1, E, porte))) : Math.abs(estica - 1)
      if (melhor === null || dela < nota) [melhor, nota] = [porte, dela]
    }
  }
  return melhor ?? { colunas: 3, linhas: 3, fundos: 1, estica: 1, ...jeito }
}

/** O plano da cidade cheia: o do protótipo e, quando ele passa do maior mapa, o apertado. */
export function porteNoMapa(casas: number, E: EscolhasCompletas, semente: number): PorteDaCidade {
  const porte = porteDaCheia(casas, E)
  return Math.max(...ladosDaCapital(semente, E, porte)) <= MAP_SIDE_MAX ? porte : porteDaCheia(casas, E, true)
}

export interface BairroDaCapital { readonly classe: ClasseDoBairro; readonly contorno: Ponto[] }
export type LugarDoMonumento = Omit<MonumentoDoMapa, 'id'>
export interface Capital {
  readonly plano: PlanoDaCapital
  readonly monumentos: readonly LugarDoMonumento[]
  readonly aqueduto: Omit<AquedutoDoMapa, 'id'> | null
  /** Do mais perto do palácio ao mais longe. */
  readonly bairros: readonly BairroDaCapital[]
}

/** A capital inteira, menos as casas. `casas` = as da cheia; `null` = a comum, do tamanho que o mestre escolheu. */
export function capitalDaSemente(semente: number, escolhas: EscolhasDoImperio, casas: number | null, terreno: LadosDoTerreno | null = null): Capital {
  const E = escolhasCompletas(escolhas, casas)
  const plano = planoDaCapital(semente, E, casas === null ? null : porteNoMapa(casas, E, semente), terreno)
  const monumentos = lugares(semente, E, plano)
  const bairros = plano.tipo === 'grade' ? bairrosDaCapital(plano) : bairrosDaCapital(plano)
  return { plano, monumentos, aqueduto: ateAsTermas(plano, monumentos), bairros }
}

/** A água corre reta até a beira da obra que a recebe; sem as termas, acaba na caixa d'água da quadra delas. */
function ateAsTermas({ aqueduto, termas }: PlanoDaCapital, monumentos: readonly LugarDoMonumento[]): Capital['aqueduto'] {
  if (aqueduto === null || termas === null) return null
  const { de, rumo } = aqueduto
  const obra = monumentos.find((m) => m.tipo === 'termas')
  const [x, y] = obra ? [obra.x, obra.y] : termas.centro
  // A linha continua reta: a ponta é o pé da obra nela, e não o meio da obra.
  const l = (x - de[0]) * rumo[0] + (y - de[1]) * rumo[1]
  const em = (s: number): Ponto => [curto(de[0] + rumo[0] * s), curto(de[1] + rumo[1] * s)]
  if (!obra) return { p: [de, em(l)], largura: LARGURA_DO_AQUEDUTO }
  const P = cantosDoMonumento(obra, 0.3)
  let s = l
  while (s > 4 && dentroDoContorno(P, ...em(s))) s -= 0.1
  return { p: [de, em(s)], largura: LARGURA_DO_AQUEDUTO }
}

/** Cada monumento no lugar que o estilo quer para ele, com um pouco de sorteio entre os que servem. */
function lugares(semente: number, E: EscolhasCompletas, plano: PlanoDaCapital): LugarDoMonumento[] {
  const fila = filaDosMonumentos(E)
  const quadras: readonly Quadra[] = plano.celulas
  const livres = new Set(quadras.filter((c) => c.inteira && !c.passaAgua))
  const postos: LugarDoMonumento[] = [{ tipo: 'palacio', x: plano.palacio.centro[0], y: plano.palacio.centro[1], giro: Math.round(plano.palacio.giro * 1000) / 1000, w: curto(plano.palacio.w), d: curto(plano.palacio.d) }]
  let doForum = 0
  const guardar = (tipo: TipoDoMonumento, lugar: LugarDaObra, w: number, d: number): number => postos.push({ tipo, x: lugar.ponto[0], y: lugar.ponto[1], giro: Math.round(lugar.giro * 1000) / 1000, w: curto(w), d: curto(d) })
  for (const [k, tipo] of fila.entries()) {
    const { w, d } = MONUMENTOS[tipo]
    if (tipo === 'palacio') continue
    const livre = tipo === 'circo' ? plano.circo : tipo === 'porto' ? plano.porto : DE_FORA.includes(tipo) ? plano.fora[(DE_FORA.indexOf(tipo) + (plano.lado > 0 ? 1 : 0)) % 2] : null
    if (livre) {
      guardar(tipo, livre(w, d), w, d)
      continue
    }
    const nota = (c: Quadra): number => {
      const s = sorte(semente, 421, k, Math.round(noPlano(plano, c.centro)[0]), Math.round(noPlano(plano, c.centro)[1])) * 0.12
      const naAvenida = c.naAvenida ? 0 : 3
      if (tipo === 'forum') return naAvenida + c.longe + s * 0.2 + (c.dentro ? 0 : 0.2)
      if (tipo === 'templo') return naAvenida + c.longe + (c.lado === doForum ? 0.6 : 0) + s * 0.2
      if (tipo === 'termas') return c === plano.termas ? -1 : Math.abs(c.longe - 0.6) + (c.naAvenida ? 0.4 : 0) + s
      if (tipo === 'circo') return c.doCirco ? 0 : 99
      if (tipo === 'arena') return Math.abs(c.longe - 0.58) + (c.naAvenida ? 0.5 : 0) + (c.lado === plano.lado ? 0.2 : 0) + s
      if (tipo === 'mercado') return naAvenida * 0.12 + Math.abs(c.longe - 0.66) + (c.noCanal ? -0.15 : 0) + s
      if (tipo === 'quartel') return 1 - c.noPortao + (c.naAvenida ? 0.5 : 0) + s
      if (tipo === 'porto') return (c.noCanal ? 0 : 99) + Math.abs(c.longe - 0.7) + (c.naAvenida ? 0.5 : 0) + s
      if (tipo === 'jardim') return c.longe + (c.naAvenida ? 0.35 : 0) + s
      return Math.abs(c.longe - 0.4) + (c.naAvenida ? 0.3 : 0) + s
    }
    const melhores = [...livres].filter((c) => tipo === 'circo' || !c.doCirco).map((c) => ({ c, n: nota(c) })).filter(({ n }) => n < 90).sort((a, b) => a.n - b.n)
    let posto = false
    for (const { c } of melhores.slice(0, 12)) {
      const frentes = [...c.frentes].sort((a, b) => (tipo === 'porto' ? Number(b.noCanal) - Number(a.noCanal) : 0) || b.rua - a.rua)
      for (const f of tipo === 'porto' ? frentes.filter((v) => v.noCanal) : frentes) {
        const escala = ESCALAS.find((v) => f.em(w * v, d * v) !== null)
        const lugar = escala === undefined ? null : f.em(w * escala, d * escala)
        if (escala === undefined || lugar === null) continue
        guardar(tipo, lugar, w * escala, d * escala)
        livres.delete(c)
        if (tipo === 'forum' && !doForum) doForum = c.lado
        posto = true
        break
      }
      if (posto) break
    }
  }
  return postos
}

/** O ponto como ele é na cidade sem terreno sobrando em volta. */
function noPlano({ sobra: [ox, oy] }: Pick<PlanoDaCapital, 'sobra'>, [x, y]: Ponto): Ponto {
  return [curto(x - ox), curto(y - oy)]
}

/** No maior mapa, apertada, a beira onde mora o povo começa antes. */
const [LONGE_DO_POVO, LONGE_NA_APERTADA] = [0.72, 0.5]

function classeDa(c: Quadra, plano: Pick<PlanoDaCapital, 'lado' | 'apertada'>): ClasseDoBairro {
  if (c.noFlanco && c.lado !== plano.lado) return 'estrangeiros'
  if (c.naAvenida && !c.dentro) return 'comerciantes'
  if (c.longe < 0.46) return 'nobres'
  if (c.noCanal) return 'comerciantes'
  return c.longe > (plano.apertada ? LONGE_NA_APERTADA : LONGE_DO_POVO) ? 'povo' : 'artesaos'
}

/** Quadras vizinhas da mesma classe viram um bairro só. A do monumento entra junto: se ele sair, nascem casas ali. */
function bairrosDaCapital<Q extends Quadra>(plano: PlanoComQuadras<Q>): BairroDaCapital[] {
  let grupos = plano.celulas.map((c) => ({ c, classe: classeDa(c, plano), n: 1 }))
  for (let mudou = true; mudou;) {
    mudou = false
    for (let i = 0; i < grupos.length && !mudou; i += 1) {
      for (let j = i + 1; j < grupos.length && !mudou; j += 1) {
        const [a, b] = [grupos[i], grupos[j]]
        if (a.classe !== b.classe || a.n + b.n > QUADRAS_POR_BAIRRO || a.n !== b.n) continue
        const junta = plano.juntar(a.c, b.c)
        if (!junta) continue
        grupos = [...grupos.filter((g) => g !== a && g !== b), { c: junta, classe: a.classe, n: a.n + b.n }]
        mudou = true
      }
    }
  }
  const [x, y] = noPlano(plano, plano.palacio.centro)
  const longeDoPalacio = ([cx, cy]: Ponto): number => comprimento(cx - x, cy - y)
  return grupos.map(({ c, classe }) => ({ classe, contorno: plano.contornoDe(c), perto: longeDoPalacio(noPlano(plano, c.centro)) })).sort((a, b) => a.perto - b.perto).map(({ classe, contorno }) => ({ classe, contorno }))
}

/** Quanto a avenida e o portão saem do eixo do palácio, em quadrados (0 = alinhados). */

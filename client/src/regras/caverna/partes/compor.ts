/**
 * AS PARTES DA CAVERNA: o salão, o túnel, o nível e o abismo que se movem, crescem e saem depois de feitos. Quem manda no desenho, no passo e na
 * névoa continua sendo a célula; a parte é só a lista das que são dela. Embaixo fica o que haveria ali sem parte nenhuma, e só onde é diferente.
 *
 * A conta de uma célula: o que há embaixo; se é rocha ou nada e um salão ou túnel passa ali, chão; por cima, o último nível ou abismo. A célula do
 * mapa é sempre o resultado dela, e o pincel que muda a célula acerta as partes (`emDia`). Pura.
 */
import type { BlocoDaCaverna, CavernaDoMapa, ParteDaCaverna } from '../../../types/mapa/caverna'
import type { PontoDoRelevo } from '../../../types/mapa/relevo'
import { comprimento, curto, type Caixa } from '../../cidade/contas'
import { comEstas, type CelulasNaCaixa } from '../../formaDoTraco/voltas'
import { celula, gravarMancha } from '../../relevo/celulas'
import { nada, naoEscreve, pisoNasClareiras, porCasca, refazer, vivo, type CenaDaCaverna, type GestoFeito, type ParteNova } from '../gestos'
import { CELULAS, CHAO, DESCONHECIDA, LADO_DO_BLOCO, ROCHA, SEM, cadaCelula, comAJanela, ehAberta, ehChaoDePe, janelaEmVolta, lerBlocos, malhaDaJanela, type JanelaDaMalha } from '../malha'
import { TREME, distanciaAte } from '../rochaEmVolta'
import { alargar } from '../ruido'
import { cadaUma, celulasDe, cercadas, codigoDaParte, ehEspaco, manchaDaCaixa, tem } from './celulas'

type Partes = readonly ParteDaCaverna[]
type Blocos = readonly BlocoDaCaverna[]

/** No que está embaixo: igual ao que se vê. */
const IGUAL = DESCONHECIDA

export type ComPartes = Pick<CavernaDoMapa, 'partes' | 'embaixo'>

/** O que a mudança das partes precisa saber do andar. */
export interface CenaDasPartes {
  readonly cena: CenaDaCaverna
  readonly partes: Partes
  readonly embaixo: Blocos
  /** A rocha é só uma casca em volta do que se cavou: a do salão que saiu vai embora com ele. */
  readonly fina: boolean
}

export interface PartesFeitas {
  readonly feito: GestoFeito
  readonly partes: Partes
  readonly embaixo: Blocos
}

interface Cobertas {
  readonly espacos: readonly CelulasNaCaixa[]
  readonly niveis: readonly { readonly celulas: CelulasNaCaixa; readonly codigo: number }[]
}
const cobertasPor = (partes: Partes): Cobertas => ({
  espacos: partes.filter(ehEspaco).map(celulasDe),
  niveis: partes.filter((p) => !ehEspaco(p)).map((p) => ({ celulas: celulasDe(p), codigo: codigoDaParte(p) })),
})

/** A célula do mapa, com o que há embaixo e as partes por cima. */
function compor({ espacos, niveis }: Cobertas, i: number, j: number, embaixo: number): number {
  for (let k = niveis.length - 1; k >= 0; k -= 1) if (tem(niveis[k].celulas, i, j)) return niveis[k].codigo
  return !ehAberta(embaixo) && espacos.some((c) => tem(c, i, j)) ? CHAO : embaixo
}

/** O que o acerto de um gesto lê e escreve, na janela em que ele mexeu. */
interface Acerto {
  readonly janela: JanelaDaMalha
  /** As células da janela antes e depois. */
  readonly antes: Uint8Array
  readonly depois: Uint8Array
  /** O que há embaixo, com `IGUAL` onde é o que se via antes. */
  readonly embaixo: Uint8Array
}

/** Acerta as partes e o que há embaixo delas para a conta dar as células de `depois`. */
function conciliar(partes: Partes, blocosDeBaixo: Blocos, { janela, antes, depois, embaixo }: Acerto): ComPartes {
  const [i0, j0] = [janela.coluna * LADO_DO_BLOCO, janela.linha * LADO_DO_BLOCO]
  const perde = partes.map((): Set<number> => new Set())
  // Numa caverna com muitas partes, só as desta janela entram na conta.
  const manchas = partes.map((p, k) => ({ k, celulas: celulasDe(p), espaco: ehEspaco(p), codigo: codigoDaParte(p) })).filter(({ celulas: c }) => c.i0 < i0 + janela.L && c.j0 < j0 + janela.A && c.i0 + c.L > i0 && c.j0 + c.A > j0)
  const cobertas = cobertasPor(manchas.map(({ k }) => partes[k]))
  for (let q = 0; q < depois.length; q += 1) {
    const [i, j] = [i0 + (q % janela.L), j0 + Math.floor(q / janela.L)]
    if (embaixo[q] === IGUAL && antes[q] === depois[q] && compor(cobertas, i, j, depois[q]) === depois[q]) continue
    const v = depois[q]
    let e = embaixo[q] === IGUAL ? antes[q] : embaixo[q]
    if (compor(cobertas, i, j, e) !== v) {
      let [noNivel, noEspaco] = [false, false]
      manchas.forEach(({ k, celulas, espaco, codigo }) => {
        if (!tem(celulas, i, j)) return
        if (!ehAberta(v) || (!espaco && codigo !== v)) perde[k].add(celula(i, j))
        else if (espaco) noEspaco = true
        else noNivel = true
      })
      if (!noNivel) e = v === CHAO && noEspaco ? (ehAberta(e) ? CHAO : e) : v
    }
    const coberta = manchas.some((m) => tem(m.celulas, i, j) && !perde[m.k].has(celula(i, j)))
    embaixo[q] = coberta && e !== v ? e : IGUAL
  }
  const ficam = partes.flatMap((p, k): ParteDaCaverna[] => {
    if (perde[k].size === 0) return [p]
    const resta = semEstas(p, perde[k])
    return resta === null ? [] : [resta]
  })
  const novoEmbaixo = comAJanela(blocosDeBaixo, embaixo, janela, IGUAL)
  return { ...(ficam.length === 0 ? {} : { partes: ficam }), ...(novoEmbaixo.length === 0 ? {} : { embaixo: novoEmbaixo }) }
}

/** A parte que o pincel comeu já não sai da linha do túnel: dali em diante vale o contorno. */
function semEstas(p: ParteDaCaverna, perdidas: ReadonlySet<number>): ParteDaCaverna | null {
  const c = celulasDe(p)
  const dentro = c.dentro.map((v, q) => (v === 1 && !perdidas.has(celula(c.i0 + (q % c.L), c.j0 + Math.floor(q / c.L))) ? 1 : 0))
  const celulas = manchaDaCaixa({ ...c, dentro })
  const { linha: _linha, largura: _largura, ...resto } = p
  return celulas === null ? null : { ...resto, celulas }
}

const daCaixa = ([x0, y0, x1, y1]: Caixa, { L, A }: CenaDaCaverna): JanelaDaMalha | null =>
  janelaEmVolta([Math.max(0, Math.floor(x0 * CELULAS)), Math.max(0, Math.floor(y0 * CELULAS)), Math.min(L - 1, Math.ceil(x1 * CELULAS)), Math.min(A - 1, Math.ceil(y1 * CELULAS))])

/** A janela tirada da malha inteira do mapa; fora dele não há nada. */
function recorte({ L, A }: CenaDaCaverna, celulas: Uint8Array, janela: JanelaDaMalha): Uint8Array {
  const parte = new Uint8Array(janela.L * janela.A).fill(SEM)
  const [i0, j0] = [janela.coluna * LADO_DO_BLOCO, janela.linha * LADO_DO_BLOCO]
  for (let j = 0; j < janela.A && j0 + j < A; j += 1) parte.set(celulas.subarray((j0 + j) * L + i0, (j0 + j) * L + Math.min(L, i0 + janela.L)), j * janela.L)
  return parte
}

/**
 * O gesto do pincel mudou as células, que eram as destes blocos: as partes por onde ele passou acompanham, e a que ele criou entra na lista. Sem parte
 * nenhuma, não custa nada.
 */
export function emDia({ partes = [], embaixo = [] }: ComPartes, blocosDeAntes: Blocos, { cena, caixa, parte }: GestoFeito): ComPartes {
  const todas = parte === undefined ? partes : comANova(partes, parte, cena)
  const janela = caixa === null || todas.length === 0 ? null : daCaixa(caixa, cena)
  if (janela === null) return { ...(partes.length === 0 ? {} : { partes }), ...(embaixo.length === 0 ? {} : { embaixo }) }
  return conciliar(todas, embaixo, { janela, antes: malhaDaJanela(lerBlocos(blocosDeAntes), janela), depois: recorte(cena, cena.celulas, janela), embaixo: malhaDaJanela(lerBlocos(embaixo, IGUAL), janela) })
}

/** O próximo id livre: `p1`, `p2`... */
export const novoId = (partes: Partes): string => `p${partes.reduce((n, p) => Math.max(n, Number(p.id.slice(1))), 0) + 1}`

/** As células encostam por um lado, ou uma passa por cima da outra? */
function seTocam(a: CelulasNaCaixa, b: CelulasNaCaixa): boolean {
  if (a.i0 > b.i0 + b.L || b.i0 > a.i0 + a.L || a.j0 > b.j0 + b.A || b.j0 > a.j0 + a.A) return false
  let achou = false
  cadaUma(a, (i, j) => { achou ||= tem(b, i, j) || tem(b, i - 1, j) || tem(b, i + 1, j) || tem(b, i, j - 1) || tem(b, i, j + 1) })
  return achou
}

/** A lista com a parte que o gesto criou. O nível pintado encostado noutro igual é o mesmo nível, que cresceu. */
function comANova(partes: Partes, { que, celulas, nivel, linha, largura }: ParteNova, { L }: CenaDaCaverna): Partes {
  const mancha = gravarMancha(celulas.map((q) => celula(q % L, Math.floor(q / L))))
  if (mancha === null) return partes
  const nova: ParteDaCaverna = { id: novoId(partes), que, celulas: mancha, ...(que === 'nivel' && nivel !== undefined ? { nivel } : {}), ...(linha === undefined || largura === undefined ? {} : { linha: linha.map(([x, y]): PontoDoRelevo => [curto(x), curto(y)]), largura }) }
  if (ehEspaco(nova)) return [...partes, nova]
  const iguais = partes.filter((p) => !ehEspaco(p) && p.trancada !== true && codigoDaParte(p) === codigoDaParte(nova) && seTocam(celulasDe(nova), celulasDe(p)))
  if (iguais.length === 0) return [...partes, nova]
  const junta = manchaDaCaixa([...iguais.map(celulasDe)].reduce((a, b) => comEstas(a, b, false), celulasDe(nova)))
  return junta === null ? partes : [...partes.filter((p) => !iguais.includes(p)), { ...nova, id: iguais[0].id, celulas: junta }]
}

/** Onde as partes estão, em quadrados. */
export function caixaDasPartes(partes: Partes): Caixa | null {
  if (partes.length === 0) return null
  const cs = partes.map(celulasDe)
  return [Math.min(...cs.map((c) => c.i0)) / CELULAS, Math.min(...cs.map((c) => c.j0)) / CELULAS, Math.max(...cs.map((c) => c.i0 + c.L)) / CELULAS, Math.max(...cs.map((c) => c.j0 + c.A)) / CELULAS]
}

/**
 * Tira umas partes e põe outras num gesto só: mover, girar, puxar, copiar e apagar são isto. A de id que não está guardado é a que o clique
 * achou no desenho: embaixo dela passa a haver rocha (ou chão, se é um nível). A ficha não vai junto nem fica presa: em volta dela o chão fica.
 */
export function trocarPartes({ cena, partes, embaixo, fina }: CenaDasPartes, saem: Partes, entram: Partes): PartesFeitas {
  const guardadas = new Set(partes.map((p) => p.id))
  const [vao, vem] = [new Set(saem.map((p) => p.id)), new Map(entram.map((p) => [p.id, p]))]
  const depois = [...partes.flatMap((p): ParteDaCaverna[] => {
    const nova = vem.get(p.id)
    return nova !== undefined ? [nova] : vao.has(p.id) ? [] : [p]
  }), ...entram.filter((p) => !guardadas.has(p.id))]
  const onde = caixaDasPartes([...saem, ...entram])
  const janela = onde === null ? null : daCaixa(alargar(onde, cena.casca + 3), cena)
  if (onde === null || janela === null) return { feito: nada(cena), partes, embaixo }

  const [i0, j0] = [janela.coluna * LADO_DO_BLOCO, janela.linha * LADO_DO_BLOCO]
  const naJanela = (i: number, j: number): number => (j - j0) * janela.L + i - i0
  const deBaixo = malhaDaJanela(lerBlocos(embaixo, IGUAL), janela)
  const achadas = saem.filter((p) => !guardadas.has(p.id))
  const comAsAchadas = cobertasPor([...partes, ...achadas])
  /** O nível solto em cima de um salão guardado não diz o que havia ali antes do salão: vale o que há embaixo do resto dele. */
  const embaixoDoEspaco = new Map<CelulasNaCaixa, number>()
  const semOEspaco = (espaco: CelulasNaCaixa): number => {
    const pronto = embaixoDoEspaco.get(espaco)
    if (pronto !== undefined) return pronto
    let saldo = fina ? 1 : 0
    cadaUma(espaco, (i, j) => {
      const e = i < i0 || j < j0 || i >= i0 + janela.L || j >= j0 + janela.A ? IGUAL : deBaixo[naJanela(i, j)]
      saldo += e === SEM ? 1 : e === ROCHA ? -1 : 0
    })
    embaixoDoEspaco.set(espaco, saldo > 0 ? SEM : ROCHA)
    return saldo > 0 ? SEM : ROCHA
  }
  for (const p of achadas) {
    const semEla = ehEspaco(p) && fina && noMeioDoNada(cena, celulasDe(p)) ? SEM : ROCHA
    cadaUma(celulasDe(p), (i, j) => {
      const v = cena.celulas[j * cena.L + i]
      // Um nível que ninguém guardou, dentro do salão achado, continua sendo o que há embaixo dele.
      if (ehEspaco(p)) deBaixo[naJanela(i, j)] = v === CHAO || comAsAchadas.niveis.some((n) => tem(n.celulas, i, j)) ? semEla : v
      else {
        const espaco = comAsAchadas.espacos.find((c) => tem(c, i, j))
        if (espaco === undefined) deBaixo[naJanela(i, j)] = CHAO
        else if (deBaixo[naJanela(i, j)] === IGUAL) deBaixo[naJanela(i, j)] = semOEspaco(espaco)
      }
    })
  }

  if (fina) for (const q of daPropriaCasca(cena, saem, entram, (c) => deBaixo[naJanela(c % cena.L, Math.floor(c / cena.L))])) deBaixo[naJanela(q % cena.L, Math.floor(q / cena.L))] = SEM

  const cobertas = cobertasPor(depois)
  const feito = refazer(cena, (celulas) => {
    const { L, fichas, reservas } = cena
    const [noNada, naRocha] = [new Set<number>(), new Set<number>()]
    for (const p of [...saem, ...entram]) {
      cadaUma(celulasDe(p), (i, j) => {
        const q = j * L + i
        if (i < 0 || j < 0 || i >= L || j >= cena.A || naoEscreve(reservas[q])) return
        const antes = cena.celulas[q]
        const e = deBaixo[naJanela(i, j)]
        const v = compor(cobertas, i, j, e === IGUAL ? antes : e)
        const [x, y] = [(i + 0.5) / CELULAS, (j + 0.5) / CELULAS]
        celulas[q] = ehChaoDePe(antes) && !ehChaoDePe(v) && fichas.some((f) => comprimento(f.x - x, f.y - y) < f.raio) ? antes : v
        if (ehAberta(antes) && !ehAberta(celulas[q])) (v === SEM ? noNada : naRocha).add(q)
      })
    }
    // A coluna do meio do salão é rocha também onde não havia rocha nenhuma.
    for (const p of entram) if (ehEspaco(p)) cadaUma(cercadas(celulasDe(p)), (i, j) => { if (i >= 0 && j >= 0 && i < L && j < cena.A && celulas[j * L + i] === SEM && reservas[j * L + i] === 0) celulas[j * L + i] = ROCHA })
    if (fina && noNada.size > 0) {
      // A coluna do meio do salão que saiu é rocha que nasceu com ele.
      for (const p of saem) if (ehEspaco(p)) cadaUma(cercadas(celulasDe(p)), (i, j) => { if (i >= 0 && j >= 0 && i < L && j < cena.A && celulas[j * L + i] === ROCHA) (noNada.size >= naRocha.size ? noNada : naRocha).add(j * L + i) })
      levarACasca(cena, celulas, { noNada, naRocha }, caixaDasPartes(saem) ?? onde, (q) => deBaixo[naJanela(q % L, Math.floor(q / L))], (q) => { deBaixo[naJanela(q % L, Math.floor(q / L))] = SEM })
    }
    return pisoNasClareiras(cena, celulas, porCasca(cena, celulas, alargar(onde, cena.casca + 2)))
  })
  const { partes: ficam = [], embaixo: fica = [] } = conciliar(depois, embaixo, { janela, antes: recorte(cena, cena.celulas, janela), depois: recorte(cena, feito.cena.celulas, janela), embaixo: deBaixo })
  return { feito, partes: ficam, embaixo: fica }
}

/** Em volta da parte que o clique achou no desenho, passada a casca, há mais nada do que rocha? Então a rocha dali nasceu com ela. */
function noMeioDoNada(cena: CenaDaCaverna, c: CelulasNaCaixa): boolean {
  const [longe, volta] = [cena.casca + TREME, alargar([c.i0 / CELULAS, c.j0 / CELULAS, (c.i0 + c.L) / CELULAS, (c.j0 + c.A) / CELULAS], cena.casca + 2)]
  const [dela, doAberto] = [distanciaAte(cena, (q) => tem(c, q % cena.L, Math.floor(q / cena.L)), volta), distanciaAte(cena, (q) => ehAberta(cena.celulas[q]), volta)]
  let [nadas, rochas] = [0, 0]
  cadaCelula(cena, volta, (q) => {
    if (dela(q) > cena.casca + 2 || doAberto(q) <= longe) return
    if (cena.celulas[q] === ROCHA) rochas += 1
    else if (cena.celulas[q] === SEM && cena.reservas[q] === 0) nadas += 1
  })
  return nadas >= rochas
}

/** A casca nasceu pela distância até o traço, e aqui ela se mede até o meio da célula mais perto, de célula em célula: sem estas folgas sobrariam lascas. */
const [ERRO_DA_DISTANCIA, ATE_O_MEIO_DA_CELULA] = [1.02, Math.SQRT2 / 2 / CELULAS]

/** As células de uma parte: as que, sem ela, não teriam nada, e as que teriam rocha. */
interface SemAParte {
  readonly noNada: ReadonlySet<number>
  readonly naRocha: ReadonlySet<number>
}

/** A rocha deste lugar nasceu com a parte? Está na largura da casca de onde não havia nada, e não mais perto de onde já havia rocha. */
function nasceuComEla(cena: CenaDaCaverna, { noNada, naRocha }: SemAParte, volta: Caixa): (q: number) => boolean {
  const [doNada, daRocha] = [distanciaAte(cena, (q) => noNada.has(q), volta), distanciaAte(cena, (q) => naRocha.has(q), volta)]
  return (q) => doNada(q) <= cena.casca * ERRO_DA_DISTANCIA + TREME + ATE_O_MEIO_DA_CELULA && doNada(q) <= daRocha(q)
}

/**
 * O salão que cresce, ou que anda um pouco, passa por cima da própria casca. Ela não é rocha do lugar: guardada embaixo dele, ficava um arco de
 * pedra para trás quando ele saísse dali.
 */
function daPropriaCasca(cena: CenaDaCaverna, saem: Partes, entram: Partes, embaixoDe: (q: number) => number): number[] {
  const { L, A } = cena
  const espacos = saem.filter(ehEspaco)
  const onde = caixaDasPartes(espacos)
  if (onde === null) return []
  const cobre = new Set<number>()
  for (const p of entram) if (ehEspaco(p)) cadaUma(celulasDe(p), (i, j) => { if (i >= 0 && j >= 0 && i < L && j < A && cena.celulas[j * L + i] === ROCHA && embaixoDe(j * L + i) === IGUAL) cobre.add(j * L + i) })
  const [noNada, naRocha] = [new Set<number>(), new Set<number>()]
  if (cobre.size > 0) for (const p of espacos) cadaUma(celulasDe(p), (i, j) => {
    const e = embaixoDe(j * L + i)
    if (e === SEM) noNada.add(j * L + i)
    else if (e === ROCHA) naRocha.add(j * L + i)
  })
  if (noNada.size === 0) return []
  const volta = alargar(onde, cena.casca + 1)
  const dela = nasceuComEla(cena, { noNada, naRocha }, volta)
  const achadas: number[] = []
  cadaCelula(cena, volta, (q) => { if (cobre.has(q) && dela(q)) achadas.push(q) })
  return achadas
}

/**
 * A casca que nasceu com a parte sai com ela, também debaixo das outras; a rocha que já estava ali antes dela fica, e a que ainda está perto de
 * outro lugar aberto também. Onde a parte fechava a beira de outro lugar, a rocha dele nasce agora: nada fica aberto para o campo.
 */
function levarACasca(cena: CenaDaCaverna, celulas: Uint8Array, fecharam: SemAParte, onde: Caixa, embaixoDe: (q: number) => number, tirarDeBaixo: (q: number) => void): void {
  const volta = alargar(onde, cena.casca + 1)
  const [dela, doAberto] = [nasceuComEla(cena, fecharam, volta), distanciaAte(cena, (q) => ehAberta(celulas[q]), alargar(volta, cena.casca + 1))]
  cadaCelula(cena, volta, (q, x, y) => {
    if (naoEscreve(cena.reservas[q])) return
    const daCasca = dela(q)
    if (daCasca && embaixoDe(q) === ROCHA) tirarDeBaixo(q)
    const perto = doAberto(q) <= cena.casca + TREME * cena.irregular * vivo(x, y)
    if (celulas[q] === ROCHA && daCasca && !perto) celulas[q] = SEM
    else if (celulas[q] === SEM && perto && fecharam.noNada.has(q) && cena.reservas[q] === 0) celulas[q] = ROCHA
  })
}

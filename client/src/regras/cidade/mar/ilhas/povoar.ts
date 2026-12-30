/**
 * O QUE HÁ EM CADA ILHA (P46): a cidade murada, a vila com cais e píer, ou só um farol, uma ruína ou mato. Os números são os do
 * protótipo aprovado (`docs/design/cidades/fonte/ilhas/povoar.js`). Pura.
 */
import type { EscolhasDaCidade, EscolhasDoBairro, PaletaDoBairro } from '../../../../types/mapa/cidade'
import { comprimento, distanciaAoTrecho, mistura, type Ponto } from '../../contas'
import { MURALHA_PADRAO } from '../../muralha'
import { corDoBairro, escolhasDoBairro } from '../../pronta/plano'
import { aguaEm } from '../campo'
import { amostrar } from '../curvas'
import type { DesenhoDoMar, JeitoDaRua } from '../desenho'
import { ehChaoNaAgua } from '../obraDaRua'
import { VOLTA, afasta, type AnelDaIlha, type Ilha } from './formas'
import type { LigaDasIlhas } from './plano'

/** Com este raio a cidade murada tem o porto e a praça de tamanho inteiro; na menor, tudo encolhe junto. */
const RAIO_DA_CIDADE = 52
const PALETAS_DAS_VILAS: readonly PaletaDoBairro[] = ['palha', 'vinho', 'musgo', 'barro', 'ardosia']

/** O mesmo sorteio em toda a obra: de -0,5 a 0,5. */
export type Sorteio = (k: number) => number
/** Puxa uma rua da cidade até `fim`, saindo no rumo `a`, e devolve o número dela. */
export type RuaDaIlha = (a: number, fim: readonly Ponto[], jeito: JeitoDaRua) => number | null

const roda = <T>(n: number, f: (k: number) => T): T[] => Array.from({ length: n }, (_, k) => f(k))

/** A cor do protótipo, se o mestre a marcou; senão, uma das marcadas. */
export const corNaIlha = (escolhas: EscolhasDaCidade, cor: PaletaDoBairro, k: number): PaletaDoBairro => (escolhas.telhados.includes(cor) ? cor : corDoBairro(escolhas, k))
export const bairroNaIlha = (escolhas: EscolhasDaCidade, muda: { readonly aperto: number; readonly tamanho: number; readonly torto?: number; readonly becos?: boolean; readonly praca?: boolean }): EscolhasDoBairro => {
  const { aperto, tamanho, praca = false, ...resto } = muda
  return { ...escolhasDoBairro(escolhas, { aperto: aperto * escolhas.juntas, tamanho, praca: praca && escolhas.praca }), ...resto }
}

/** A terra da ilha: a beira com `pontos` pontos e, na que tem água no meio, a lagoa ou a baía. */
export function porTerra(desenho: DesenhoDoMar, ilha: Ilha, pontos: number, beira: 'praia' | 'falesia'): void {
  desenho.porContorno(ilha.contorno(pontos), 'terra', beira)
  for (const agua of ilha.aguas) desenho.porForma({ ...agua, beira })
}

/** Os rumos por onde as ligações chegam nesta ilha. */
export const rumosDasLigas = (ligas: readonly LigaDasIlhas[], ilha: Ilha): number[] => ligas.flatMap(([a, b]) => (a === ilha ? [rumoPara(a, b)] : b === ilha ? [rumoPara(b, a)] : []))
const rumoPara = (a: Ilha, b: Ilha): number => Math.atan2(b.y - a.y, b.x - a.x)

/** Dos traçados para o quebra-mar, o primeiro que não encosta em ponte, píer, rota da balsa ou terra; sem nenhum assim, o mais folgado. */
function maisLivre(desenho: DesenhoDoMar, linhas: readonly (readonly Ponto[])[]): { readonly linha: readonly Ponto[]; readonly sobra: number } | null {
  const campo = desenho.campo()
  const naAgua = desenho.ruas.flatMap((r, k) => {
    const obra = desenho.obraDa(k)
    const largura = obra?.trechos.some(([tipo]) => ehChaoNaAgua(tipo)) === true ? r.largura : 2
    return obra?.trechos.some(([tipo]) => tipo !== 'nada' && tipo !== 'barco') === true ? [{ linha: desenho.linhaDa(k), largura }] : []
  })
  const folga = (linha: readonly Ponto[]): number => {
    const pontos = amostrar(linha, 1.5).filter((_, k) => k > 2)
    const doPonto = ([x, y]: Ponto): number => Math.min(
      Math.min(x, y, desenho.largura - x, desenho.altura - y) - 1, aguaEm(campo, x, y),
      ...naAgua.map((o) => Math.min(...o.linha.slice(1).map((b, k) => distanciaAoTrecho(x, y, o.linha[k][0], o.linha[k][1], b[0], b[1]))) - o.largura / 2 - 2),
    )
    return Math.min(...pontos.map(doPonto))
  }
  let melhor: { readonly linha: readonly Ponto[]; readonly sobra: number } | null = null
  for (const linha of linhas) {
    const sobra = folga(linha)
    if (sobra > 2) return { linha, sobra }
    if (melhor === null || sobra > melhor.sobra) melhor = { linha, sobra }
  }
  return melhor
}

export interface CidadeNaIlha {
  readonly ilha: Ilha
  readonly semente: number
  readonly q: Sorteio
  readonly escolhas: EscolhasDaCidade
  /** Puxa as pontes no meio da obra, com a rua que sai da praça. */
  readonly ligar: (daCidade: RuaDaIlha) => void
}

/** O que o porto precisa saber da ilha vizinha. */
type OutraIlha = Pick<Ilha, 'x' | 'y' | 'r'>

/** A cidade murada: praça no meio, porto no lado mais aberto, muralha em volta. */
export function cidadeNaIlha(desenho: DesenhoDoMar, { ilha, outras, daLiga, deCostas, semente, q, escolhas, ligar, mexido }: CidadeNaIlha & { readonly outras: readonly OutraIlha[]; readonly daLiga: readonly number[]; readonly deCostas: number; readonly mexido: boolean }): void {
  const porte = Math.min(1, ilha.r / RAIO_DA_CIDADE)
  const [cx, cy] = [ilha.x + q(30) * 8 * porte, ilha.y + q(31) * 6 * porte]
  const rumos: number[] = []
  // As ruas se encontram no meio: é lá que a praça do bairro se abre.
  const daCidade: RuaDaIlha = (a, fim, jeito) => {
    rumos.push(a)
    return desenho.porRua([[cx, cy], ilha.beira(a + q(50 + rumos.length) * 0.12, 0.6), ...fim], jeito)
  }
  const { porto, abre } = lugarDoPorto(desenho, { ilha, outras, daLiga, deCostas, porte })
  desenho.porCais(roda(7, (k) => ilha.beira(porto + mistura(-abre, abre, k / 6))), 'cais')
  // A rua principal desce um pouco fora do meio: dos dois lados dela sobra frente para os armazéns.
  const desce = porto + abre * (q(95) < 0 ? -0.15 : 0.15)
  daCidade(desce, [ilha.beira(desce, 1, -1.5)], { largura: porte < 0.7 ? 3 : 4 })
  ligar(daCidade)
  // Os vãos entre as pontes ganham ruas de dentro da cidade.
  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * VOLTA + q(90) * 0.6
    if (rumos.every((b) => afasta(a, b) > 0.55)) daCidade(a, [ilha.beira(a, 0.78)], { largura: 2.5, chao: 'cascalho' })
  }
  const anel = roda(16, (k) => ilha.beira((k / 16) * VOLTA, 0.5 + q(100 + k) * 0.05))
  desenho.porRua([...anel, anel[0]], { largura: 3, chao: 'cascalho' })
  // Atrás do cais o muro recua: ali ficam os armazéns e o bairro do porto, do lado de fora.
  const muro = roda(17, (k) => {
    const a = porto + ((k + 0.5) / 17) * VOLTA + q(120 + k) * 0.08
    return ilha.beira(a, 0.87 + q(140 + k) * 0.03 - 0.2 * Math.exp(-((afasta(a, porto) / (abre * 1.8)) ** 4)), -2)
  })
  if (escolhas.muralhas > 0) desenho.porMuro([...muro, muro[0]], MURALHA_PADRAO, 'beira')
  for (const u of [-11, 9]) {
    const a = porto + (u * porte) / ilha.largo(porto)
    desenho.porCais([ilha.beira(a, 1, -1), ilha.beira(a, 1, 20 + q(150 + u) * 7)], 'pier')
  }
  const lados = q(160) < 0 ? [1, -1] : [-1, 1]
  const quebras = [0.24, 0.12, 0.36, 0.02, 0.5].flatMap((v) => [1, 0.75].flatMap((f) => lados.map((lado) => {
    const pe = porto + (abre + v) * lado
    return ([[0, -2], [0.02, 13], [0.16, 27], [0.38, 33]] as const).map(([u, fora]) => ilha.beira(pe - u * lado, 1, fora * f)) // as const: pares de números
  })))
  const quebra = maisLivre(desenho, quebras)
  // Com as ilhas mexidas pode não haver mar livre: melhor sem quebra-mar do que um por cima da ponte.
  if (quebra !== null && (!mexido || quebra.sobra > 0)) desenho.porCais(quebra.linha, 'quebramar')
  desenho.porBairro({
    contorno: muro.map(([x, y]): Ponto => [mistura(x, ilha.x, 0.035), mistura(y, ilha.y, 0.035)]), semente, paleta: corNaIlha(escolhas, 'barro', 0),
    escolhas: bairroNaIlha(escolhas, { tamanho: 0.38, aperto: 0.95, praca: true }),
  })
  const arco = (f: number, folga: number, sentido: number): Ponto[] => roda(12, (k) => ilha.beira(porto + sentido * mistura(-abre * 1.5, abre * 1.5, k / 11), f, folga))
  desenho.porBairro({ contorno: [...arco(1, 0, 1), ...arco(0.66, 0.5, -1)], semente: semente + 1, paleta: corNaIlha(escolhas, 'vinho', 1), escolhas: bairroNaIlha(escolhas, { tamanho: 0.1, aperto: 1 }) })
}

/** O lado mais aberto, longe da pedra e das pontes, e onde a costa é mais reta: numa ponta não cabe armazém atrás do cais. */
function lugarDoPorto(desenho: DesenhoDoMar, { ilha, outras, daLiga, deCostas, porte }: { readonly ilha: Ilha; readonly outras: readonly OutraIlha[]; readonly daLiga: readonly number[]; readonly deCostas: number; readonly porte: number }): { readonly porto: number; readonly abre: number } {
  const inteiro = (a: number): number => (28 * porte) / ilha.largo(a)
  /** Quanto o cais abre para este lado daquele rumo sem chegar na ponte ao lado. */
  const abreAte = (a: number, lado: number): number =>
    Math.max(0.1, Math.min(inteiro(a), ...daLiga.map((b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)) * lado).filter((d) => d > 0).map((d) => d - 0.19)))
  const nota = (a: number): number => {
    const [px, py] = ilha.beira(a, 1, 34)
    const cabe = px > 6 && py > 6 && px < desenho.largura - 6 && py < desenho.altura - 6 ? 1 : 0
    const vizinha = Math.min(40, ...outras.map((o) => comprimento(o.x - px, o.y - py) - o.r))
    const [[x0, y0], [x1, y1], [xm, ym]] = [ilha.beira(a - inteiro(a)), ilha.beira(a + inteiro(a)), ilha.beira(a)]
    const torta = comprimento((x0 + x1) / 2 - xm, (y0 + y1) / 2 - ym)
    return cabe * 1.5 + Math.min(1.1, afasta(a, deCostas)) + Math.min(0.7, ...daLiga.map((b) => afasta(a, b))) + vizinha / 40 - torta / 12 + ((abreAte(a, -1) + abreAte(a, 1)) / inteiro(a)) * 1.5
  }
  const virado = roda(36, (k) => (k / 36) * VOLTA).map((a) => ({ a, nota: nota(a) })).sort((a, b) => b.nota - a.nota)[0].a
  const [antes, depois] = [abreAte(virado, -1), abreAte(virado, 1)]
  return { porto: virado + (depois - antes) / 2, abre: (antes + depois) / 2 }
}

/** A cidade da ilha que tem água no meio: a praça no lado mais cheio, a rua grande dando a volta e o muro só por fora. */
export function cidadeNoAnel(desenho: DesenhoDoMar, anel: AnelDaIlha, { ilha, semente, q, escolhas, ligar }: CidadeNaIlha): void {
  const { cheio, abre } = anel
  const cabe = Math.min(11, anel.terra(cheio) * 0.26)
  for (const lado of [-1, 1]) {
    const passos = Math.max(3, Math.round((abre * ilha.r) / 11))
    desenho.porRua(roda(passos + 1, (k) => ilha.meio(cheio + lado * mistura(k === 0 ? 0 : (cabe * 0.85) / ilha.r, abre * 0.93, k / passos))), { largura: 4 })
  }
  const naBorda = (u: number): number => cheio + u / ilha.largo(cheio)
  const cais = Math.min(26, abre * ilha.r * 0.5)
  desenho.porCais(roda(7, (k) => ilha.beira(naBorda(mistura(-cais, cais, k / 6)))), 'cais')
  desenho.porRua([ilha.miolo, ilha.beira(naBorda(3), 1, -1.5)], { largura: 4 })
  ligar((a, fim, jeito) => desenho.porRua([ilha.meio(ilha.porta(a)), ...fim], jeito))
  for (const u of [-cais * 0.45, cais * 0.55]) desenho.porCais([ilha.beira(naBorda(u), 1, -1), ilha.beira(naBorda(u), 1, 20 + q(150 + Math.round(u)) * 7)], 'pier')
  // A água de dentro também é porto: é o lugar mais calmo da ilha.
  desenho.porCais([anel.dentro(naBorda(0), 1), anel.dentro(naBorda(0), -13)], 'pier')
  if (escolhas.muralhas > 0) desenho.porMuro(muroDoAnel(ilha, anel), MURALHA_PADRAO, 'torre')
  const cores: readonly PaletaDoBairro[] = ['barro', 'vinho', 'ardosia']
  for (const [k, [de, ate]] of ([[-1, -0.33], [-0.33, 0.33], [0.33, 1]] as const).entries()) { // as const: pares de números
    desenho.porBairro({
      contorno: setorDoAnel(ilha, anel, cheio + de * abre, cheio + ate * abre), semente: semente + k, paleta: corNaIlha(escolhas, cores[k], k),
      escolhas: bairroNaIlha(escolhas, { tamanho: k === 1 ? 0.36 : 0.18, aperto: 0.95, praca: k === 1 }),
    })
  }
}

/** O muro da ilha em anel: só do lado de fora, de uma ponta à outra. */
export function muroDoAnel(ilha: Ilha, { cheio, abre }: AnelDaIlha): Ponto[] {
  const n = Math.max(6, Math.round((abre * 2 * ilha.r) / 22))
  return roda(n + 1, (k) => {
    const a = cheio + mistura(-abre, abre, k / n)
    return ilha.beira(a, 0.9 - 0.06 * Math.exp(-(((a - cheio) / 0.5) ** 4)), -1.5)
  })
}

/** O pedaço da terra em anel entre dois rumos. */
function setorDoAnel(ilha: Ilha, anel: AnelDaIlha, de: number, ate: number): Ponto[] {
  const n = Math.max(5, Math.round((Math.abs(ate - de) * ilha.r) / 8))
  return [...roda(n + 1, (k) => ilha.beira(mistura(de, ate, k / n), 0.98)), ...roda(n + 1, (k) => anel.dentro(mistura(de, ate, (n - k) / n), 0.6))]
}

/** O lado livre da ilha: o mais longe das pontes que chegam nela, com mar até o fim do mapa para o píer. */
function ladoLivre({ largura, altura }: Pick<DesenhoDoMar, 'largura' | 'altura'>, ilha: Ilha, chega: readonly number[]): number {
  const noMapa = (a: number): boolean => {
    const [x, y] = ilha.beira(a, 1, 20)
    return x > 1 && y > 1 && x < largura - 1 && y < altura - 1
  }
  const longe = (a: number): number => Math.min(...chega.map((c) => afasta(a, c)))
  const rumos = roda(24, (v) => (v / 24) * VOLTA)
  const cabem = rumos.filter(noMapa)
  const servem = cabem.length > 0 ? cabem : rumos
  return chega.length === 0 ? servem[Math.floor(ilha.k * 7) % servem.length] : [...servem].sort((a, b) => longe(b) - longe(a))[0]
}

/** O rumo da rua que desce ao mar. */
export const ladoDaVila = (desenho: DesenhoDoMar, ilha: Ilha, chega: readonly number[]): number => ilha.anel?.cheio ?? ladoLivre(desenho, ilha, chega)

/** O cais vai mais para um lado dessa rua: sobra a frente de um armazém. Em ilha pequena não cabe. */
export function caisDaVila(desenho: DesenhoDoMar, ilha: Ilha, livre: number): void {
  if (ilha.r > 18) desenho.porCais([-5, 3, 11, 19].map((u) => ilha.beira(livre + u / ilha.largo(livre))), 'cais')
}

/** A vila: a rua do meio até o mar, o píer, o cais se a ilha é grande, e as casas em volta. Na `cheia` as casas se apertam e o cais já está lá. */
export function vilaNaIlha(desenho: DesenhoDoMar, { ilha, k, chega, semente, q, escolhas, mexido, cheia }: { readonly ilha: Ilha; readonly k: number; readonly chega: readonly number[]; readonly semente: number; readonly q: Sorteio; readonly escolhas: EscolhasDaCidade; readonly mexido: boolean; readonly cheia: boolean }): void {
  const livre = ladoDaVila(desenho, ilha, chega)
  const paleta = corNaIlha(escolhas, PALETAS_DAS_VILAS[k % PALETAS_DAS_VILAS.length], k)
  const doBairro = bairroNaIlha(escolhas, cheia ? { tamanho: 0.1, aperto: 1 } : { tamanho: 0.12, aperto: Math.min(1, 0.78 + q(190 + k) * 0.4), torto: 0.6 })
  if (ilha.espinha !== null) desenho.porRua(ilha.espinha, { largura: 2.5, chao: 'cascalho' })
  desenho.porRua([ilha.miolo, ilha.beira(livre, 1, -1.5)], { largura: 2.5, chao: 'cascalho' })
  if (!cheia) caisDaVila(desenho, ilha, livre)
  const pier = (a: number, f = 1): boolean => desenho.porCais([ilha.beira(a, 1, -1), ilha.beira(a, 1, (11 + q(180 + k) * 5) * f)], 'pier')
  let feito = pier(livre + 0.1)
  // Ilha mexida pode ter o melhor lado tomado: nenhuma vila fica sem onde encostar o barco.
  for (let v = 1; mexido && v < 24 && !feito; v += 1) feito = pier(ilha.porta(livre + 0.1 + (v % 2 === 1 ? 1 : -1) * Math.ceil(v / 2) * 0.26), 0.8)
  const { anel } = ilha
  if (anel === null) {
    desenho.porBairro({ contorno: ilha.contorno(22, 0.96), semente: semente + 10 + k, paleta, escolhas: doBairro })
    return
  }
  for (const de of [-1, 0]) desenho.porBairro({ contorno: setorDoAnel(ilha, anel, anel.cheio + de * anel.abre, anel.cheio + (de + 1) * anel.abre), semente: semente + 10 + k * 40 + de, paleta, escolhas: doBairro })
}

/** Farol ou ruína, para a ilha que não tem casas. */
export function marcoNaIlha(desenho: DesenhoDoMar, ilha: Ilha, chega: readonly number[], tipo: 'farol' | 'ruina'): void {
  desenho.porMarco(tipo, ilha.anel !== null || chega.length === 0 ? ilha.miolo : ilha.beira(ladoLivre(desenho, ilha, chega), tipo === 'farol' ? 0.5 : 0.35))
}

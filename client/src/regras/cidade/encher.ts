/**
 * AS CASAS DO BAIRRO (P30), pela beira da rua: anda pelos dois lados de cada rua pondo casa por casa, então a frente fica
 * na rua por construção. Puro.
 */
import type { BairroDoMapa, CasaLeve, LoteVazio } from '../../types/mapa/cidade'
import { Blocos, LIVRE, RESERVADO, RUA, caixaDosPontos, caixasSeTocam, comprimento, curto, distanciaAoTrecho, medirLinha, milesimo, mistura, naMalha, retangulosSeTocam, sorte, varrerLinha, type Cantos, type MedidaDaLinha, type Ponto } from './contas'
import { VILAS } from './imperio/estilos'
import { BAIRRO, CASAS_COMUNS, COR, MODELO, MODELOS, PRIMEIRA_VILA, TONS, X, Y, cantosDaCasa, ehArmazem, sortearPintura } from './modelos'
import { andarAteBater, ehDaPraca } from './becos'
import { cabe, daFrente, guardarCasa, riscar, terrenoDoBairro, type CenaDaCidade, type RuaDaCena } from './terreno'

/** O teto de casas da cena inteira (a meta de desenho e de arquivo é medida com ele). */
export const TETO_DE_CASAS = 10_000
/** No máximo 5% das casas podem ficar na segunda fila (as outras 95% dão para a rua). */
const PARTE_DA_SEGUNDA_FILA = 0.045
/** O maior modelo do repasse, que põe casa pequena nas falhas que as grandes deixaram. */
const MODELO_DO_REPASSE = 3
/** Quanto o sorteio puxa para as maiores casas em volta da praça, em qualquer escolha de tamanho do bairro. */
const PUXA_NA_PRACA = 0.35
/** Dos lotes da rua dos nobres, os que tentam uma vila antes da casa. */
const PARTE_DAS_VILAS = 0.75
/** Na capital, da porta até a beira da rua, no máximo. */
const PORTA_NA_RUA = 1
/** O menor modelo de cada passada em volta da praça, antes da comum. */
const MENORES_DA_PRACA: readonly number[] = [9, 7, 5, 3]
/** Do meio da rua até onde se olha se há lote (duas casas à frente e duas para o lado), com folga. */
const ALCANCE_DA_FRENTE = 5
/** Quanto a frente pode recuar da rua, na ordem em que se tenta. */
const RECUOS: readonly number[] = [0.2, 0.55, 0.9]
/** Um armazém a cada tantas casas de cais. */
const CAIS_POR_ARMAZEM = 24
/** O armazém sai de um sorteio que as casas da rua não usam. */
const SORTE_DO_ARMAZEM = 7000

/** Só deixa nascer casa numa parte do bairro (os lotes que voltam a ter casa). */
export interface ZonaDoGesto {
  readonly lotes: readonly LoteVazio[]
  readonly aceita: (x: number, y: number) => boolean
  readonly perto: (x: number, y: number) => boolean
}

export interface CasasNovas {
  readonly casas: CasaLeve[]
  readonly proximo: number
  /** O teto da cena segurou o resto. */
  readonly noTeto: boolean
}

type Sorteio = (k: number) => number

/**
 * Sorteia um modelo, alinha pela corda da frente, entorta um pouco; não coube, tenta um menor; nenhum coube, anda meia
 * casa. As ruas largas escolhem primeiro, os becos por último. `armazem` = só os armazéns da beira do cais, deste modelo para baixo.
 */
export function encher(cena: CenaDaCidade, bairro: BairroDoMapa, zona: ZonaDoGesto | null = null, armazem = 0): CasasNovas {
  const { aperto, torto, tamanho, becos } = bairro.escolhas
  const { semente } = bairro
  const T = terrenoDoBairro(cena, bairro, cena.casas)
  const vao = mistura(2.6, 0.1, Math.sqrt(aperto))
  const novas: CasaLeve[] = []
  const vagas = cena.semTeto === true ? Infinity : TETO_DE_CASAS - cena.casas.length
  let n = cena.proximo
  const por = (x: number, y: number, giro: number, modelo: number): void => {
    const casa: CasaLeve = [n, x, y, giro, modelo, sortearPintura(semente, x, y, MODELOS[modelo]), 0, bairro.id, 0]
    n += 1
    novas.push(casa)
    guardarCasa(T, casa)
  }

  const naCapital = cena.monumentos !== undefined
  const encostaNaRua = ([x, y]: Ponto): boolean => T.trechos.perto([x - PORTA_NA_RUA, y - PORTA_NA_RUA, x + PORTA_NA_RUA, y + PORTA_NA_RUA]).some(({ a, b, r }) => distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) - r <= PORTA_NA_RUA)

  const tentarLote = (medida: MedidaDaLinha, meia: number, lado: number, s: number, A: Ponto, maior: number, menor: number, q: Sorteio): number => {
    const entorta = ((q(1) - 0.5) * 2 * torto * 6 * Math.PI) / 180
    for (let m = maior; m >= menor; m -= 1) {
      const [w, d] = MODELOS[m]
      if (s + w > medida.total) continue
      const Z = medida.em(s + w)
      const a = Math.atan2(Z[1] - A[1], Z[0] - A[0])
      const giro = milesimo(a + (lado > 0 ? Math.PI : 0) + entorta)
      for (const recuo of RECUOS) {
        const f = meia + recuo + d / 2
        const x = curto((A[0] + Z[0]) / 2 - Math.sin(a) * lado * f)
        const y = curto((A[1] + Z[1]) / 2 + Math.cos(a) * lado * f)
        if (zona !== null && !zona.aceita(x, y)) continue
        if (!cabe(T, x, y, giro, m)) continue
        // Num beco que dobra, a casa larga corta a quina e a porta fica longe dele: na capital ela não serve.
        if (naCapital && !encostaNaRua([x - (Math.sin(giro) * d) / 2, y + (Math.cos(giro) * d) / 2])) continue
        por(x, y, giro, m)
        return w
      }
    }
    return 0
  }

  const caixa = caixaDosPontos(bairro.contorno)
  const medidas = new Map<RuaDaCena, { readonly medida: MedidaDaLinha; readonly trechos: readonly (readonly [number, number])[] }>()
  const medidaDaRua = (rua: RuaDaCena): { readonly medida: MedidaDaLinha; readonly trechos: readonly (readonly [number, number])[] } => {
    let pronta = medidas.get(rua)
    if (pronta === undefined) {
      const medida = medirLinha(rua.linha)
      const alcance = rua.largura / 2 + ALCANCE_DA_FRENTE
      pronta = { medida, trechos: medida.naCaixa([caixa[0] - alcance, caixa[1] - alcance, caixa[2] + alcance, caixa[3] + alcance]) }
      medidas.set(rua, pronta)
    }
    return pronta
  }

  /** `menor` = o menor modelo que serve: sem lugar para ele, o lote fica para a passada seguinte. */
  const andarPelaRua = (rua: RuaDaCena, lado: number, teto: number, menor = 0): void => {
    const { medida, trechos } = medidaDaRua(rua)
    const meia = rua.largura / 2
    const puxa = ehDaPraca(rua) ? PUXA_NA_PRACA : 1.7 - 1.35 * tamanho
    let s = 0
    let trecho = 0
    while (s < medida.total - 3 && novas.length < vagas) {
      // Longe do bairro nenhum lote serve. O passo é o mesmo, meia casa por vez: saltar mudaria as casas do outro lado.
      while (trecho < trechos.length && trechos[trecho][1] < s) trecho += 1
      if (trecho >= trechos.length) return
      if (s < trechos[trecho][0]) {
        s += 0.5
        continue
      }
      const g = Math.round(s * 2)
      const q: Sorteio = (k) => sorte(semente, rua.chave, lado, g, k)
      const A = medida.em(s)
      const B = medida.em(s + 2)
      const a = Math.atan2(B[1] - A[1], B[0] - A[0])
      const fx = (A[0] + B[0]) / 2 - Math.sin(a) * lado * (meia + 2)
      const fy = (A[1] + B[1]) / 2 + Math.cos(a) * lado * (meia + 2)
      if (naMalha(T.M, fx, fy) !== LIVRE || (zona !== null && !zona.perto(fx, fy))) {
        s += 0.5
        continue
      }
      const maior = Math.max(menor, Math.min(teto, Math.floor(q(0) ** puxa * CASAS_COMUNS)))
      // Os nobres moram em vilas, e só na rua: o que sobra entre elas é casa comum.
      const vila = bairro.classe === 'nobres' && !rua.beco && teto > MODELO_DO_REPASSE && q(5) < PARTE_DAS_VILAS ? tentarLote(medida, meia, lado, s, A, PRIMEIRA_VILA + Math.floor(q(6) * VILAS.length), PRIMEIRA_VILA, q) : 0
      const passo = vila > 0 ? vila : tentarLote(medida, meia, lado, s, A, maior, menor, q)
      s += passo > 0 ? passo + vao * (0.4 + q(2) * 1.2) : 0.5
    }
  }

  /** Sem becos, o miolo fundo recebe umas poucas casas de fundo, cada uma com a sua passagem até a rua. */
  const segundaFila = (): void => {
    const teto = Math.min(vagas - novas.length, Math.floor((cena.casas.filter((c) => c[BAIRRO] === bairro.id).length + novas.length) * PARTE_DA_SEGUNDA_FILA))
    const { M } = T
    const candidatos: [x: number, y: number, vez: number][] = []
    for (let j = 6; j < M.A - 6; j += 5) {
      for (let i = 6; i < M.L - 6; i += 5) {
        if (M.m[j * M.L + i] === LIVRE) candidatos.push([M.x0 + i / 2, M.y0 + j / 2, sorte(semente, 51, i + M.x0 * 2, j + M.y0 * 2)])
      }
    }
    candidatos.sort((a, b) => a[2] - b[2])
    let postas = 0
    for (const [x, y] of candidatos) {
      if (postas >= teto) return
      if (zona !== null && !zona.aceita(x, y)) continue
      for (let k = 0; k < 12; k += 1) {
        const a = (k / 12) * Math.PI * 2
        const co = Math.cos(a)
        const si = Math.sin(a)
        const passagens = [-0.75, 0.75].map((v) => andarAteBater(M, x - si * v, y + co * v, co, si, 18))
        if (passagens.some((p) => p.v !== RUA)) continue
        const m = 2 + Math.floor(sorte(semente, 53, Math.round(x), Math.round(y)) * 4)
        const giro = milesimo(a - Math.PI / 2)
        if (!cabe(T, x, y, giro, m, 1)) continue
        por(curto(x), curto(y), giro, m)
        varrerLinha(M, [[x, y], [passagens[0].x, passagens[0].y]], 1, riscar(M, RESERVADO))
        postas += 1
        break
      }
    }
  }

  const vizinhas = cena.casas.filter((c) => c[X] > caixa[0] - PERTO_DA_COR && c[X] < caixa[2] + PERTO_DA_COR && c[Y] > caixa[1] - PERTO_DA_COR && c[Y] < caixa[3] + PERTO_DA_COR)
  const armazemEm = (rua: RuaDaCena, medida: MedidaDaLinha, s: number, maior: number, q: Sorteio): number => {
    const passo = tentarLote(medida, rua.largura / 2, 1, s, medida.em(s), maior, CASAS_COMUNS, q)
    return passo > 0 ? passo : tentarLote(medida, rua.largura / 2, -1, s, medida.em(s), maior, CASAS_COMUNS, q)
  }
  const armazens = (rua: RuaDaCena): void => {
    const { medida } = medidaDaRua(rua)
    const passos = Math.floor((medida.total - MODELOS[CASAS_COMUNS][0]) * 2) + 1
    const jaTem = cena.casas.filter((c) => c[BAIRRO] === bairro.id && ehArmazem(c[MODELO])).length
    const quantos = Math.max(medida.total < CAIS_POR_ARMAZEM ? 1 : 2, Math.round(medida.total / CAIS_POR_ARMAZEM)) - jaTem
    for (let k = 0; k < quantos; k += 1) {
      const q: Sorteio = (v) => sorte(semente, rua.chave, SORTE_DO_ARMAZEM + k, v)
      // O primeiro perto de uma ponta do cais, o segundo perto da outra: do meio, um tomava o lugar dos dois.
      const comeco = k < 2 ? 0 : Math.floor(q(3) * passos)
      for (let g = 0; g < passos; g += 1) if (armazemEm(rua, medida, (k === 1 ? passos - 1 - g : (comeco + g) % passos) / 2, Math.min(armazem, CASAS_COMUNS + Math.floor(q(0) * 2)), q) > 0) break
    }
  }
  /** Tantos quantos o mestre pediu, contando os de todos os bairros: lado a lado, a partir do meio do cais. */
  const armazensPedidos = (rua: RuaDaCena, pedidos: number): void => {
    const faltam = pedidos - [...cena.casas, ...novas].filter((c) => ehArmazem(c[MODELO])).length
    const { medida } = medidaDaRua(rua)
    const antes = novas.length
    for (let s = 0; faltam > 0 && s < medida.total - 3;) {
      const passo = armazemEm(rua, medida, s, CASAS_COMUNS, (v) => sorte(semente, rua.chave, SORTE_DO_ARMAZEM + Math.round(s * 2), v))
      s += passo > 0 ? passo + 0.3 : 0.5
    }
    const [x, y] = medida.em(medida.total / 2)
    const doMeio = (c: CasaLeve): number => comprimento(c[X] - x, c[Y] - y)
    novas.push(...novas.splice(antes).sort((a, b) => doMeio(a) - doMeio(b)).slice(0, Math.max(0, faltam)))
  }
  if (armazem > 0) {
    const pedidos = cena.mar?.armazens
    for (const rua of T.ruas.filter((r) => r.obra?.feitio === 'cais')) {
      if (pedidos === undefined) armazens(rua)
      else armazensPedidos(rua, pedidos)
    }
    return { casas: pintarSemRepetir(vizinhas, bairro, novas), proximo: n, noTeto: novas.length >= vagas }
  }

  // A praça escolhe as casas primeiro, e das maiores para as menores: é por elas que se lê de longe. Os lados dela são curtos,
  // e a passada comum poria uma casa pequena onde, um passo adiante, cabia uma grande.
  const praca = T.ruas.filter(ehDaPraca)
  for (const menor of MENORES_DA_PRACA) for (const rua of praca) for (const lado of [1, -1]) andarPelaRua(rua, lado, CASAS_COMUNS - 1, menor)
  const ruas = T.ruas.filter(daFrente).sort((a, b) => Number(ehDaPraca(b)) - Number(ehDaPraca(a)) || b.largura - a.largura || a.chave - b.chave)
  for (const rua of ruas) for (const lado of [1, -1]) andarPelaRua(rua, lado, CASAS_COMUNS - 1)
  // Sem o repasse a fila apertada fica banguela.
  if (aperto >= 0.5) for (const rua of ruas) for (const lado of [1, -1]) andarPelaRua(rua, lado, MODELO_DO_REPASSE)
  if (!becos) segundaFila()
  // O lote que a caminhada pela rua não encheu recebe a casa do tamanho dele, no lugar exato.
  for (const [x, y, giro, frente, fundo] of zona?.lotes ?? []) {
    const modelo = MODELOS.findIndex(([w, d]) => w === frente && d === fundo)
    if (modelo >= 0 && novas.length < vagas && cabe(T, x, y, giro, modelo)) por(x, y, giro, modelo)
  }
  return { casas: pintarSemRepetir(vizinhas, bairro, novas), proximo: n, noTeto: novas.length >= vagas }
}

/**
 * Os armazéns do bairro que toca um cais. Escolhem o lote antes dos becos e das casas: pedem 12 casas de frente, e num cais já
 * cheio de casinhas não cabia nenhum. Sem cais por perto, nada.
 */
export function comArmazens(cena: CenaDaCidade, bairro: BairroDoMapa, zona: ZonaDoGesto | null = null): CasasNovas {
  const caixa = caixaDosPontos(bairro.contorno)
  const nada: CasasNovas = { casas: [], proximo: cena.proximo, noTeto: false }
  if (cena.mar === undefined || !cena.ruas.some((r) => r.obra?.feitio === 'cais' && caixasSeTocam(caixaDosPontos(r.linha, r.largura), caixa))) return nada
  const r = encher(cena, bairro, zona, CASAS_COMUNS + 1)
  // Um comprido que tomou o cais sozinho cede a vez a dois dos menores.
  return r.casas.length === 1 ? encher(cena, bairro, zona, CASAS_COMUNS) : r
}

/** Mais longe que isto do bairro, em casas, telhado nenhum é vizinho de um dele: a metade dos dois maiores e as 2 de vão. */
const PERTO_DA_COR = 16

/** A cor vem de um sorteio só dela; vizinha a até 2 casas da grade com o mesmo modelo nunca leva a mesma cor. */
function pintarSemRepetir(jaEstavam: readonly CasaLeve[], bairro: BairroDoMapa, novas: readonly CasaLeve[]): CasaLeve[] {
  const perto = new Blocos<{ readonly casa: CasaLeve; readonly P: Cantos }>(16)
  const guardar = (casa: CasaLeve, P: Cantos): void => perto.por(caixaDosPontos(P, 1), { casa, P })
  for (const c of jaEstavam) guardar(c, cantosDaCasa(c))
  return novas.map((casa) => {
    const P = cantosDaCasa(casa)
    const usadas = new Set<number>()
    for (const o of perto.perto(caixaDosPontos(P, 1))) if (o.casa[MODELO] === casa[MODELO] && retangulosSeTocam(P, o.P, 2)) usadas.add(o.casa[COR])
    let cor = Math.floor(sorte(bairro.semente, 77, Math.round(casa[X] * 4), Math.round(casa[Y] * 4)) * TONS)
    for (let t = 0; t < TONS && usadas.has(cor); t += 1) cor = (cor + 1) % TONS
    const pronta: CasaLeve = [casa[0], casa[1], casa[2], casa[3], casa[4], casa[5], cor, casa[7], casa[8]]
    guardar(pronta, P)
    return pronta
  })
}

/**
 * A PRAÇA DO BAIRRO (P32): o largo calçado onde as ruas se cruzam no meio. No chão ela é duas ruas de laje do bairro, a volta,
 * por onde as casas dela dão a frente, e o miolo: o pintor, o recorte da jogadora e a conta das casas já sabem tratar rua.
 * O chafariz, os bancos e a feira são quintal, e nascem do lugar dela. Puro.
 */
import type { FloorPiece } from '../../types/map'
import type { BairroDoMapa, PracaDoBairro, RuaDoBairro } from '../../types/mapa/cidade'
import type { EstiloBranco } from '../../types/mapa/estiloDaCidade'
import { PECAS_DO_QUINTAL, type NomeDaPecaDoQuintal, type PecaDoQuintal, type PecaPintada } from './blocoDoQuintal'
import { CHAVE_DA_VOLTA_DA_PRACA, CHAVE_DO_MIOLO_DA_PRACA, ehDaPraca } from './becos'
import { caixaDosPontos, caixasSeTocam, comprimento, cruzamentoDosTrechos, curto, dentroDoContorno, distanciaDaLinha, entre, mistura, pontoMaisPerto, sorte, type Caixa, type Ponto } from './contas'
import { copaDoTamanho } from './copas'
import { abrirEEncher, casasNoCaminho } from './gestosDaRua'
import { aguaEm } from './mar/campo'
import { campoDaCena } from './mar/campoDaCena'
import { BAIRRO } from './modelos'
import type { ResultadoDoGesto } from './resultado'
import { assinaturaDaRua, idDaRuaDoBairro, pecaDaRua, ruaDoBairro } from './ruas'
import { areasNoBairro, linhaDaMuralha, type Barrado, type CenaDaCidade, type RuaDaCena } from './terreno'

const VOLTA = Math.PI * 2
/** O menor é o em que a fonte, os bancos em volta dela e a feira ainda cabem. */
const RAIO_DA_PRACA: readonly [menor: number, maior: number] = [7, 10]
/** O raio em parte do lado do bairro: a praça da cidade é maior que a da vila. */
const PARTE_DO_BAIRRO = 0.09
const LARGURA_DA_VOLTA = 2.5
/** O canto que mais sai da volta, em parte do raio. */
const CANTO_DE_FORA = 1.08
const LAJE = 'lajotas'
/** Da volta da praça, em casas: quem está até aqui dá o lote para as casas dela, que são as maiores do bairro. */
const PRIMEIRA_FILA = 7
/** Até onde da beira de outra rua a ponta ainda conta como esquina. */
const FOLGA_DA_ESQUINA = 0.6
/** Da volta da praça até a borda do mapa ou o meio de uma muralha. */
const LONGE_DO_MURO = 4
const AVISO_SEM_LUGAR = 'A praça precisa de uma rua. Puxe uma por dentro do bairro, e ela aparece onde as ruas se cruzam.'

/** A praça fica no meio do caminho de quem passa: beco não conta, e as ruas dela também não. */
const levaGente = (rua: RuaDaCena): boolean => !rua.beco && !ehDaPraca(rua) && rua.linha.length > 1 && rua.obra?.feitio === undefined

function raioDaPraca(contorno: readonly Ponto[]): number {
  const [x0, y0, x1, y1] = caixaDosPontos(contorno)
  return curto(entre(Math.sqrt((x1 - x0) * (y1 - y0)) * PARTE_DO_BAIRRO, ...RAIO_DA_PRACA))
}

/** As caixas dos dois trechos nem se encostam. */
const longeUmDoOutro = (a: Ponto, b: Ponto, c: Ponto, d: Ponto): boolean =>
  Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.min(a[0], b[0]) > Math.max(c[0], d[0]) || Math.max(a[1], b[1]) < Math.min(c[1], d[1]) || Math.min(a[1], b[1]) > Math.max(c[1], d[1])

/** As esquinas de duas ruas, também onde a ponta de uma só encosta na outra. */
function esquinas(a: RuaDaCena, b: RuaDaCena): Ponto[] {
  const achadas: Ponto[] = []
  for (let i = 1; i < a.linha.length; i += 1) {
    for (let j = 1; j < b.linha.length; j += 1) {
      if (longeUmDoOutro(a.linha[i - 1], a.linha[i], b.linha[j - 1], b.linha[j])) continue
      const p = cruzamentoDosTrechos(a.linha[i - 1], a.linha[i], b.linha[j - 1], b.linha[j])
      if (p !== null) achadas.push(p)
    }
  }
  if (achadas.length > 0) return achadas
  return [[a, b], [b, a]].flatMap(([uma, outra]) => [uma.linha[0], uma.linha[uma.linha.length - 1]].filter(([x, y]) => distanciaDaLinha(outra.linha, x, y) <= outra.largura / 2 + FOLGA_DA_ESQUINA))
}

/** A linha entra no contorno? A rua reta que o atravessa de fora a fora não tem ponto nenhum dentro dele. */
const passaPor = (contorno: readonly Ponto[], linha: readonly Ponto[]): boolean =>
  linha.some(([x, y]) => dentroDoContorno(contorno, x, y)) ||
  linha.some((b, i) => i > 0 && contorno.some((d, j) => cruzamentoDosTrechos(linha[i - 1], b, contorno[(j + contorno.length - 1) % contorno.length], d) !== null))

/** A laje cobriria a sala, a parede, a água ou o objeto do mestre? Ficha e pino ficam em cima dela, e não contam. */
function cobreAlgo(barrado: Barrado, bairro: BairroDoMapa, raio: number): (p: Ponto) => boolean {
  const alcance = raio * CANTO_DE_FORA + LARGURA_DA_VOLTA / 2
  const caixa = caixaDosPontos(bairro.contorno, alcance)
  const perto = (p: readonly Ponto[], folga: number): boolean => caixasSeTocam(caixaDosPontos(p, folga), caixa)
  const areas = areasNoBairro(barrado, bairro).filter(({ p }) => perto(p, 0)).map(({ p }) => [...p, p[0]])
  const linhas = barrado.linhas.filter(({ p, r, passageiro }) => passageiro !== true && perto(p, r)).map(({ p, r }) => ({ p: p.length === 1 ? [p[0], p[0]] : p, r }))
  return ([x, y]) => areas.some((p) => dentroDoContorno(p, x, y) || distanciaDaLinha(p, x, y) < alcance) || linhas.some(({ p, r }) => distanciaDaLinha(p, x, y) < alcance + r)
}

/** A esquina mais perto do meio do bairro em que a praça não cobre nada; sem esquina, o ponto da rua mais larga mais perto dele. `null` = nenhuma rua serve. */
function lugarDaPraca(cena: CenaDaCidade, bairro: BairroDoMapa): PracaDoBairro | null {
  const { ruas, muralhas = [], terreno, barrado } = cena
  const { contorno } = bairro
  const mar = campoDaCena(cena)
  const raio = raioDaPraca(contorno)
  const cobre = cobreAlgo(barrado, bairro, raio)
  const [x0, y0, x1, y1] = caixaDosPontos(contorno)
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2]
  const doMeio = ([x, y]: Ponto): number => comprimento(x - cx, y - cy)
  const folga = raio + LONGE_DO_MURO
  const serve = ([x, y]: Ponto): boolean =>
    dentroDoContorno(contorno, x, y) &&
    (terreno === undefined || (x > folga && y > folga && x < terreno.largura - folga && y < terreno.altura - folga)) &&
    muralhas.every((m) => distanciaDaLinha(linhaDaMuralha(m), x, y) > folga) &&
    !cobre([x, y]) && (mar === null || aguaEm(mar, x, y) < -folga)
  const daqui = ruas.filter((r) => levaGente(r) && passaPor(contorno, r.linha))
  const nasEsquinas = daqui.flatMap((a, i) => daqui.slice(i + 1).flatMap((b) => esquinas(a, b))).filter(serve).sort((a, b) => doMeio(a) - doMeio(b))
  const largas = [...daqui].sort((a, b) => b.largura - a.largura).map((r): Ponto => {
    const p = pontoMaisPerto(r.linha, cx, cy)
    return [p.x, p.y]
  }).filter(serve)
  const lugar = nasEsquinas[0] ?? largas[0]
  return lugar === undefined ? null : { x: curto(lugar[0]), y: curto(lugar[1]), raio }
}

/** Seis ou sete lados tortos, em retas. `parte` = quanto do raio. */
function contornoDaPraca({ x, y, raio }: PracaDoBairro, parte: number): Ponto[] {
  const q = (k: number): number => sorte(62, Math.round(x), Math.round(y), k)
  const lados = q(0) < 0.5 ? 6 : 7
  const p = Array.from({ length: lados }, (_, k): Ponto => {
    const a = ((k + (q(1 + k) - 0.5) * 0.3) / lados) * VOLTA
    const r = raio * parte * mistura(0.94, CANTO_DE_FORA, q(20 + k))
    return [x + Math.cos(a) * r, y + Math.sin(a) * r]
  })
  return [...p, p[0]]
}

/** A peça de rua sem a curva: os cantos da praça são cantos. */
function emRetas(peca: FloorPiece): FloorPiece {
  if (peca.shape.kind !== 'corridor') return peca
  const { suave: _curva, ...shape } = peca.shape
  return { ...peca, shape }
}

const comBairro = (cena: CenaDaCidade, novo: BairroDoMapa): CenaDaCidade => ({ ...cena, bairros: cena.bairros.map((b) => (b.id === novo.id ? novo : b)) })
const juntas = (a: Caixa, b: Caixa): Caixa => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]

/** O gesto de antes com o da praça por cima, como um só. */
function somar(antes: ResultadoDoGesto, praca: ReturnType<typeof abrirEEncher>, chao: Partial<Pick<ResultadoDoGesto, 'ruasNovas' | 'ruasQueSaem'>>): ResultadoDoGesto {
  const { mexida, ...resto } = antes
  // Sem `mexida`, o gesto de antes já valia para a cidade toda.
  const caixa = mexida === undefined || praca.mexida === undefined ? undefined : juntas(mexida, praca.mexida)
  return {
    ...resto,
    cena: praca.cena,
    ruasNovas: [...antes.ruasNovas, ...(chao.ruasNovas ?? [])],
    ruasQueSaem: [...antes.ruasQueSaem, ...(chao.ruasQueSaem ?? [])],
    nasceram: antes.nasceram + praca.nasceram,
    sairam: antes.sairam + praca.sairam,
    avisos: [...antes.avisos, ...praca.avisos.filter((a) => !antes.avisos.includes(a))],
    ...(caixa === undefined ? {} : { mexida: caixa }),
  }
}

function calcar(r: ResultadoDoGesto, bairro: BairroDoMapa, praca: PracaDoBairro): ResultadoDoGesto {
  const { cena } = r
  const ocupados = new Set([...cena.ruas.map((rua) => rua.id), ...r.ruasNovas.map((p) => p.id)])
  let { proximo } = cena
  const partes = [
    { chave: CHAVE_DO_MIOLO_DA_PRACA, pontos: contornoDaPraca(praca, 0.5), largura: praca.raio },
    { chave: CHAVE_DA_VOLTA_DA_PRACA, pontos: contornoDaPraca(praca, 1), largura: LARGURA_DA_VOLTA },
  ].flatMap(({ chave, pontos, largura }) => {
    const { id, numero } = idDaRuaDoBairro(bairro.semente, proximo, ocupados)
    proximo = numero
    const curva = pecaDaRua(id, pontos, largura, LAJE, cena.grade)
    if (curva === null) return []
    const peca = emRetas(curva)
    const rua = ruaDoBairro(peca, chave, bairro.id, cena.grade)
    if (rua === null) return []
    proximo += 1
    return [{ peca, rua }]
  })
  const ruasDele: RuaDoBairro[] = [...bairro.ruasDele, ...partes.map(({ peca, rua }): RuaDoBairro => [rua.id, rua.chave, assinaturaDaRua(peca)])]
  const comEla = comBairro({ ...cena, proximo, ruas: [...cena.ruas, ...partes.map((p) => p.rua)] }, { ...bairro, praca, ruasDele })
  const daqui = cena.casas.filter((c) => c[BAIRRO] === bairro.id)
  const daFrente = partes.flatMap(({ rua }) => (rua.chave === CHAVE_DA_VOLTA_DA_PRACA ? casasNoCaminho(() => daqui, { ...rua, folga: PRIMEIRA_FILA }) : []))
  return somar(r, abrirEEncher(comEla, [], partes.map((p) => p.rua), 'A praça', daFrente), { ruasNovas: partes.map((p) => p.peca) })
}

/** A praça sai com as lajes que ainda são dela; a que o mestre mudou à mão fica no chão. */
function descalcar(r: ResultadoDoGesto, bairro: BairroDoMapa): ResultadoDoGesto {
  const { praca: _saiu, ...semEla } = bairro
  const saem = r.cena.ruas.filter((rua) => rua.bairro === bairro.id && ehDaPraca(rua) && rua.intacta)
  const ids = new Set(saem.map((rua) => rua.id))
  const cena = comBairro({ ...r.cena, ruas: r.cena.ruas.filter((rua) => !ids.has(rua.id)) }, { ...semEla, ruasDele: bairro.ruasDele.filter(([id]) => !ids.has(id)) })
  return somar(r, abrirEEncher(cena, saem, []), { ruasQueSaem: [...ids] })
}

/**
 * Põe a praça no lugar depois de um gesto: ligada e sem lugar, procura um; desligada, sai. A que está no chão não anda enquanto
 * uma rua passar por ela. O mestre que apagou as lajes à mão desligou a praça. `dizer` = avisa quando não há onde.
 */
export function acertarAPraca(r: ResultadoDoGesto, numero: number, dizer = false): ResultadoDoGesto {
  const bairro = r.cena.bairros.find((b) => b.id === numero)
  if (bairro === undefined) return r
  const { praca } = bairro
  if (praca !== undefined) {
    const lajes = r.cena.ruas.filter((rua) => rua.bairro === numero && ehDaPraca(rua))
    if (lajes.length === 0) {
      const { praca: _saiu, ...semEla } = bairro
      return { ...r, cena: comBairro(r.cena, { ...semEla, escolhas: { ...bairro.escolhas, praca: false } }) }
    }
    const temRua = r.cena.ruas.some((rua) => levaGente(rua) && distanciaDaLinha(rua.linha, praca.x, praca.y) <= praca.raio)
    if (bairro.escolhas.praca === true && temRua) return r
    return acertarAPraca(descalcar(r, bairro), numero)
  }
  if (bairro.escolhas.praca !== true) return r
  const lugar = lugarDaPraca(r.cena, bairro)
  if (lugar !== null) return calcar(r, bairro, lugar)
  return dizer ? { ...r, avisos: [...r.avisos, AVISO_SEM_LUGAR] } : r
}

/** A água chegou na praça: ela sai dali e procura outra esquina do mesmo bairro. */
export function mudarAPracaDeLugar(r: ResultadoDoGesto, numero: number): ResultadoDoGesto {
  const bairro = r.cena.bairros.find((b) => b.id === numero)
  return bairro?.praca === undefined ? r : acertarAPraca(descalcar(r, bairro), numero, true)
}

/** Todas as praças, depois de um gesto que mexeu em rua. */
export const acertarAsPracas = (r: ResultadoDoGesto): ResultadoDoGesto =>
  r.cena.bairros.filter((b) => b.praca !== undefined || b.escolhas.praca === true).reduce((soma, b) => acertarAPraca(soma, b.id), r)

/** Os canteiros da fonte, em parte do raio, e daí até o meio de uma barraca: as duas peças têm dois quadrados. */
const DOS_CANTEIROS = 0.46
const ATE_A_FEIRA = 2.1

/** A menor praça em que a torre do sino cabe, e o vão entre ela e a feira, em casas. */
const PRACA_COM_TORRE = 6.7
const LONGE_DA_TORRE = 4.2

const nasceram = new WeakMap<PracaDoBairro, { readonly torre: boolean; readonly pecas: readonly PecaPintada[] }>()

/** O que há na praça: a lista do mestre ou, enquanto ele não mexe nela, o que nasce do lugar. */
export function pecasDaPraca(praca: PracaDoBairro, estilo?: EstiloBranco): readonly PecaPintada[] {
  const torre = estilo?.sino === true
  const antes = nasceram.get(praca)
  if (antes?.torre === torre) return antes.pecas
  const { x, y } = praca
  const pecas = praca.pecas === undefined ? sortearAPraca(praca, torre) : praca.pecas.flatMap((p): PecaPintada[] => {
    const peca = PECAS_DO_QUINTAL.find((nome) => nome === p.peca)
    return peca === undefined ? [] : [{ tipo: 'objeto', peca, x: curto(x + p.x), y: curto(y + p.y), giro: p.giro, tam: p.tam }]
  })
  nasceram.set(praca, { torre, pecas })
  return pecas
}

/** Põe em `pecas` o que há na praça. `fica` = as que a festa deixa (`chaoLimpo.ts`). */
export function vidaDaPraca(praca: PracaDoBairro, pecas: PecaDoQuintal[], estilo?: EstiloBranco, fica: (p: PecaPintada) => boolean = () => true): void {
  pecas.push(...pecasDaPraca(praca, estilo).filter(fica))
}

/** O chafariz no meio, a feira em volta, bancos e canteiros perto da água e umas árvores na beira. Na cidade branca, a torre do sino num canto. */
function sortearAPraca({ x, y, raio }: PracaDoBairro, comTorre: boolean): PecaPintada[] {
  const pecas: PecaPintada[] = []
  const q = (k: number): number => sorte(61, Math.round(x), Math.round(y), k)
  const daTorre = Math.min(raio * 0.66, raio - 2.6)
  const torre: Ponto | null = comTorre && raio >= PRACA_COM_TORRE ? [x + Math.cos(q(90) * VOLTA) * daTorre, y + Math.sin(q(90) * VOLTA) * daTorre] : null
  const naTorre = (px: number, py: number): boolean => torre !== null && comprimento(px - torre[0], py - torre[1]) < LONGE_DA_TORRE
  const por = (peca: NomeDaPecaDoQuintal, px: number, py: number, giro = 0): void => {
    if (!naTorre(px, py)) pecas.push({ tipo: 'objeto', peca, x: curto(px), y: curto(py), giro, tam: 1 })
  }
  if (torre !== null) pecas.push({ tipo: 'objeto', peca: 'campanario', x: curto(torre[0]), y: curto(torre[1]), giro: 0, tam: 1 })
  pecas.push({ tipo: 'objeto', peca: 'chafariz', x: curto(x), y: curto(y), giro: 0, tam: 1 })
  // Bancos olhando para a água e, nas diagonais, um canteiro entre dois deles, longe da fila das barracas.
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * VOLTA
    por(k % 2 === 0 ? 'banco90' : 'banco0', x + Math.cos(a) * raio * 0.38, y + Math.sin(a) * raio * 0.38)
    por('canteiro', x + Math.cos(a + VOLTA / 8) * raio * DOS_CANTEIROS, y + Math.sin(a + VOLTA / 8) * raio * DOS_CANTEIROS)
  }
  const quantas = Math.floor(raio * 1.1)
  for (let k = 0; k < quantas; k += 1) {
    const a = ((k + q(k) * 0.5) / quantas) * VOLTA
    const r = Math.max(raio * mistura(0.68, 0.8, q(20 + k)), raio * DOS_CANTEIROS + ATE_A_FEIRA)
    const [px, py] = [x + Math.cos(a) * r, y + Math.sin(a) * r]
    const s = q(40 + k)
    if (s < 0.4) por(s < 0.2 ? 'barraca0' : 'barraca1', px, py)
    else if (s < 0.5) por('carroca', px, py, curto((q(60 + k) - 0.5) * 0.8))
    else if (s < 0.66) por('canteiro', px, py)
    else if (s < 0.9 && !naTorre(px, py)) pecas.push(copaDoTamanho(px, py, 1.2, q(80 + k)))
    else por('barril', px, py)
  }
  return pecas
}

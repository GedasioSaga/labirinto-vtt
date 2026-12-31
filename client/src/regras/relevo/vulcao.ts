/**
 * O VULCÃO PRONTO (30/12/2026, `docs/planos/vulcoes/LISTA.md`): a montanha com boca, o lago de lava dentro dela, os rios que rompem a borda e
 * caem de andar em andar, o campo de cinza e as pedras e árvores queimadas em volta. É feito dos mesmos gestos do mestre, num passo só do
 * desfazer. Sala, casa, objeto, ficha, pino, parede e água que já estavam ali ficam: a lava dá a volta, e a cinza passa por baixo. Puro.
 */
import { comAguas, corProntaDaLava, larguraDoRio, semCamposVazios } from '../../lib/agua/dados'
import { caixaDaAgua, curvaGuardada, distanciaAoTraco, pontoNaAgua } from '../../lib/agua/forma'
import { LAVA_VIVA_DE_FABRICA } from '../../lib/agua/viva'
import { comCarimbos, novoIdDeCarimbo, TETO_DE_CARIMBOS } from '../../lib/carimbos'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { Agua, Carimbo, DanoDaLava, MapData } from '../../types/map'
import type { AlturasDoPiso, FormaDoRelevo, LagoDoRelevo, ManchaDeCelulas, MontanhaDoRelevo, RioDoRelevo, TintaDoRelevo } from '../../types/mapa/relevo'
import type { AtividadeDoVulcao, EscolhasDaErupcao, VulcaoDaMontanha } from '../../types/mapa/vulcao'
import type { CaraDaAgua } from '../caverna/aguaDaCaverna'
import { ruido } from '../caverna/ruido'
import { comprimento, curto, entre, sorte, type Ponto } from '../cidade/contas'
import { fioDoRio } from './agua'
import { celula, gravarMancha } from './celulas'
import { montanhaDe, moverForma, mudarForma, type AguaDoGesto, type CenaDoRelevo } from './gestos'
import { celulaEm, malhaDoPiso, type MalhaDoRelevo } from './malha'
import { RAIO_DA_MONTANHA } from './medidas'
import { degrausDaMontanha } from './montanha'
import { celulasOcupadas, cenaDoRelevo, comOGestoNoRelevo, type RelevoNoMapa } from './noMapa'
import { aguasDoVulcao, partesNoAndar, passoDoVulcao } from './partesDoVulcao'

/** O que o cartão escolhe para o próximo. `altura` e `andares` ausentes = os que combinam com o tamanho. */
export interface PedidoDoVulcao extends Omit<VulcaoDaMontanha, 'partes'> {
  readonly raio: number
  readonly altura?: number
  readonly andares?: number
  readonly irregular: number
  readonly escadas: boolean
  /** Quantas pedras e quantas árvores queimadas em volta, de 0 a 1. */
  readonly pedras: number
  readonly arvores: number
}

export const TAMANHOS_DO_VULCAO = [{ id: 'pequeno', nome: 'Pequeno', raio: 15 }, { id: 'medio', nome: 'Médio', raio: 24 }, { id: 'grande', nome: 'Grande', raio: 34 }] as const // `as const`: os ids viram os valores da escolha

export const VULCAO_NOVO: PedidoDoVulcao = { raio: 24, irregular: 0.45, escadas: true, cratera: 0.66, fundo: 2, rios: 3, larguraDoRio: 2.5, cinza: 1.6, atividade: 'erupcao', pedras: 0.5, arvores: 0.5 }

/** Um andar a cada quatro de altura: a lava cai duas vezes a altura de uma pessoa em cada degrau. */
const POR_ANDAR = 4
export function alturaPeloTamanho(raio: number): { readonly altura: number; readonly andares: number } {
  const andares = raio < 13 ? 1 : raio < 20 ? 2 : raio < 30 ? 3 : 4
  return { altura: andares * POR_ANDAR + (raio >= 30 ? 2 : 0), andares }
}

/** A altura que ele fixou, ou a que combina com o tamanho. */
export function alturaDoPedido({ raio, altura, andares }: Pick<PedidoDoVulcao, 'raio' | 'altura' | 'andares'>): { readonly altura: number; readonly andares: number } {
  const pelo = alturaPeloTamanho(raio)
  return { altura: altura ?? pelo.altura, andares: andares ?? pelo.andares }
}

/** A lava de cada atividade. O que o mestre mudar à mão fica até ele trocar a atividade de novo. */
const LAVA: Readonly<Record<AtividadeDoVulcao, CaraDaAgua>> = {
  erupcao: { liquido: 'lava', cor: corProntaDaLava('lavaViva'), velocidade: 32, ondas: 65, margemMolhada: 75, brilhoDaLava: 80, barra: true },
  fumegando: { liquido: 'lava', cor: corProntaDaLava('lavaEscura'), velocidade: 14, ondas: 35, margemMolhada: 60, brilhoDaLava: 45, barra: true },
  dormindo: { liquido: 'lava', cor: corProntaDaLava('lavaFria'), velocidade: 0, ondas: 0, margemMolhada: 40 },
}

// ---------------------------------------------------------------- o que já está ali

const FOLGA_DA_COISA = 0.5

/** 1 = Sala, casa, objeto, ficha, pino, parede, carimbo que barra ou água do mestre. As águas de `suas` não contam. */
function lugaresCheios(map: MapData, piso: number, cena: CenaDoRelevo, suas: ReadonlySet<string>): Uint8Array {
  const { piso: { grade }, medida: { L, A } } = cena
  const cheio = celulasOcupadas(map, piso, cena)
  const marcar = (x0: number, y0: number, x1: number, y1: number, vale?: (x: number, y: number) => boolean): void => {
    for (let j = Math.max(0, Math.floor(y0 * 2)); j < Math.min(A, y1 * 2); j += 1) for (let i = Math.max(0, Math.floor(x0 * 2)); i < Math.min(L, x1 * 2); i += 1) if (vale === undefined || vale((i + 0.5) / 2, (j + 0.5) / 2)) cheio[j * L + i] = 1
  }
  const daqui = <T extends { readonly piso?: number }>(lista: readonly T[] = []): T[] => lista.filter((v) => pisoDe(v) === piso)
  const coisa = (x: number, y: number, lado: number): void => {
    const meio = lado / 2 / grade + FOLGA_DA_COISA
    marcar(x / grade - meio, y / grade - meio, x / grade + meio, y / grade + meio)
  }
  for (const p of daqui(map.props)) coisa(p.x, p.y, Math.max(p.width, p.height))
  for (const t of daqui(map.tokens)) coisa(t.x, t.y, t.size * map.grid)
  for (const p of daqui(map.pins)) coisa(p.x, p.y, map.grid)
  for (const w of daqui(map.walls)) {
    const passos = Math.ceil(comprimento(w.x2 - w.x1, w.y2 - w.y1) / grade / 0.4) + 1
    for (let k = 0; k <= passos; k += 1) coisa(w.x1 + ((w.x2 - w.x1) * k) / passos, w.y1 + ((w.y2 - w.y1) * k) / passos, 0)
  }
  for (const a of daqui(map.aguas)) {
    if (suas.has(a.id)) continue
    if (a.tipo === 'rio') {
      // Trecho por trecho: perguntar ao rio inteiro, célula por célula da caixa dele, levava um minuto num mapa de 500 de lado.
      const [xy, raio] = [curvaGuardada(a, map.grid), (larguraDoRio(a) * map.grid) / 2]
      for (let k = 0; k < Math.max(1, xy.length / 2 - 1); k += 1) {
        const trecho = xy.slice(k * 2, k * 2 + 4)
        const [x0, y0, x1 = x0, y1 = y0] = trecho
        marcar((Math.min(x0, x1) - raio) / grade, (Math.min(y0, y1) - raio) / grade, (Math.max(x0, x1) + raio) / grade, (Math.max(y0, y1) + raio) / grade, (x, y) => distanciaAoTraco(trecho, x * grade, y * grade) <= raio)
      }
      continue
    }
    const c = caixaDaAgua(a, map.grid)
    marcar(c.x0 / grade, c.y0 / grade, c.x1 / grade, c.y1 / grade, (x, y) => pontoNaAgua(a, map.grid, x * grade, y * grade))
  }
  return cheio
}

/** Meio lado da caixa onde a cratera cai, em raios da montanha. */
const NA_CRATERA = 0.4

/** O lugar com menos coisa por baixo do vulcão, o mais perto de `perto`. Em quadrados. */
export function lugarDoVulcao(map: MapData, piso: number, raio: number, perto: Ponto): Ponto {
  const cena = cenaDoRelevo(map, piso)
  const { L, A } = cena.medida
  const cheio = lugaresCheios(map, piso, cena, new Set())
  const M = malhaDoPiso(cena.piso, cena.medida)
  // Soma acumulada: cada lugar pergunta por uma caixa grande, e contar célula por célula travava num mapa de 200 de lado.
  const soma = new Uint32Array((L + 1) * (A + 1))
  for (let j = 0; j < A; j += 1) {
    let linha = 0
    for (let i = 0; i < L; i += 1) {
      const q = j * L + i
      if (cheio[q] === 1 || M.H[q] !== 0 || M.face[q] === 1 || M.agua[q] === 1) linha += 1
      soma[(j + 1) * (L + 1) + i + 1] = soma[j * (L + 1) + i + 1] + linha
    }
  }
  const [largo, alto] = [L / 2, A / 2]
  const margem = (lado: number): number => Math.min(raio * 1.15, lado / 2)
  const quantas = (x: number, y: number, r: number): number => {
    const [i0, i1] = [x - r, x + r].map((v) => entre(Math.round(v * 2), 0, L))
    const [j0, j1] = [y - r, y + r].map((v) => entre(Math.round(v * 2), 0, A))
    return soma[j1 * (L + 1) + i1] - soma[j0 * (L + 1) + i1] - soma[j1 * (L + 1) + i0] + soma[j0 * (L + 1) + i0]
  }
  let melhor: { readonly p: Ponto; readonly nota: number } = { p: [largo / 2, alto / 2], nota: Infinity }
  for (let y = margem(alto); y <= alto - margem(alto); y += 1) {
    for (let x = margem(largo); x <= largo - margem(largo); x += 1) {
      // A cratera pesa muito mais: em volta a lava dá a volta, mas o que estiver dentro dela fica na lava. Ela puxa para o norte do meio.
      const nota = quantas(x, y - raio * 0.2, raio * NA_CRATERA) * 5000 + quantas(x, y, raio * 1.3) * 100 + comprimento(x - perto[0], y - perto[1])
      if (nota < melhor.nota) melhor = { p: [passoDoVulcao(x), passoDoVulcao(y)], nota }
    }
  }
  return melhor.p
}

// ---------------------------------------------------------------- a cinza

const NO_MAXIMO = 1.45

/**
 * O campo de cinza: borda torta, uma língua comprida para onde o vento levou, e manchas soltas depois dela. Cai em tudo: na Sala, na casa e na
 * água a tinta do relevo não aparece, e um buraco com a forma delas contaria o que há ali. O desenho é preso à montanha, e anda com ela.
 */
function campoDeCinza({ x, y, raio, semente, vulcao }: MontanhaDoRelevo, { L, A }: CenaDoRelevo['medida']): ManchaDeCelulas | null {
  const alcance = (vulcao?.cinza ?? 0) * raio
  if (alcance <= 0) return null
  const vento = sorte(semente, 71) * Math.PI * 2
  const longe = alcance * NO_MAXIMO
  const celulas: number[] = []
  for (let j = Math.max(0, Math.floor((y - longe) * 2)); j < Math.min(A, (y + longe) * 2); j += 1) {
    for (let i = Math.max(0, Math.floor((x - longe) * 2)); i < Math.min(L, (x + longe) * 2); i += 1) {
      const [dx, dy] = [(i + 0.5) / 2 - x, (j + 0.5) / 2 - y]
      const lingua = Math.max(0, Math.cos(Math.atan2(dy, dx) - vento)) ** 4 * 0.24
      const d = comprimento(dx, dy) / alcance - lingua
      const torta = ruido(dx * 0.16 + semente, dy * 0.16) * 0.2 + ruido(dx * 0.6, dy * 0.6 + semente) * 0.06
      if (d < 0.86 + torta || (d < 1.12 && ruido(dx * 0.34 + 50, dy * 0.34 + semente) > 0.46)) celulas.push(celula(i, j))
    }
  }
  return gravarMancha(celulas)
}

// ---------------------------------------------------------------- os rios

const RUMOS = 24
/** Dois rios mais juntos que isto, em radianos, viram uma mancha só. */
const SEPARADOS = 0.62
const PASSO_DO_FIO = 2.5
const FOLGA_DO_RIO = 1

interface Boca {
  readonly meio: Ponto
  readonly dentro: (x: number, y: number) => boolean
}

/** O miolo da cratera: o chão dela mais perto do centro da mancha, que num topo torto não é o centro do andar. */
function bocaDe(m: MontanhaDoRelevo): Boca | null {
  const { boca, i0, j0, L, A } = degrausDaMontanha(m)
  if (boca === undefined) return null
  const chao: Ponto[] = []
  for (let q = 0; q < boca.length; q += 1) if (boca[q] === 1) chao.push([(i0 + (q % L) + 0.5) / 2, (j0 + Math.floor(q / L) + 0.5) / 2])
  const [cx, cy] = [0, 1].map((k) => chao.reduce((soma, p) => soma + p[k], 0) / chao.length)
  const longe = ([x, y]: Ponto): number => comprimento(x - cx, y - cy)
  return {
    meio: chao.reduce((a, b) => (longe(b) < longe(a) ? b : a)),
    dentro(x, y) {
      const [i, j] = [Math.floor(x * 2) - i0, Math.floor(y * 2) - j0]
      return i >= 0 && j >= 0 && i < L && j < A && boca[j * L + i] === 1
    },
  }
}

/** O caminho da lava num rumo: nasce dentro da boca, desce serpenteando e acaba no chão, a um tanto do pé. `null` = a montanha não acaba dentro do mapa. */
function caminhoDaLava(M: MalhaDoRelevo, numero: number, m: MontanhaDoRelevo, { meio: [cx, cy], dentro }: Boca, rumo: number, vez: number): Ponto[] | null {
  const [ux, uy] = [Math.cos(rumo), Math.sin(rumo)]
  let daBoca = 0
  while (dentro(cx + ux * (daBoca + 0.5), cy + uy * (daBoca + 0.5))) daBoca += 0.5
  const [fase, forca, resto] = [1, 2, 3].map((k) => sorte(m.semente, vez, k, 55))
  const linha: Ponto[] = []
  let saiu: number | null = null
  for (let s = daBoca * 0.35; s < m.raio * 4; s += PASSO_DO_FIO) {
    const solta = entre((s - daBoca) / 8, 0, 1)
    const torto = (Math.sin(s * 0.3 + fase * 6.3) * (1 + forca) + Math.sin(s * 0.71 + forca * 6.3) * 0.7) * solta
    const p: Ponto = [curto(cx + ux * s - uy * torto), curto(cy + uy * s + ux * torto)]
    const q = celulaEm(M, ...p)
    if (q < 0) return saiu === null && s < m.raio ? null : linha
    linha.push(p)
    if (saiu === null && M.dona[q] !== numero && M.face[q] === 0) saiu = s
    if (saiu !== null && s >= saiu + m.raio * (0.22 + resto * 0.3)) return linha
  }
  return null
}

/** O rio e a margem dele só passam pela montanha e por chão livre, no nível em que ela nasceu. */
function passaLivre(M: MalhaDoRelevo, numero: number, base: number, linha: readonly Ponto[], largura: number, cheio: Uint8Array, id: string): boolean {
  const xy = fioDoRio(linha)
  const r = largura / 2 + FOLGA_DO_RIO
  for (let k = 0; k < xy.length; k += 4) {
    for (let dy = -r; dy <= r; dy += 0.5) {
      for (let dx = -r; dx <= r; dx += 0.5) {
        if (dx * dx + dy * dy > r * r) continue
        const q = celulaEm(M, xy[k] + dx, xy[k + 1] + dy)
        if (q < 0) continue
        if (cheio[q] === 1 || M.agua[q] === 1) return false
        if (M.pass[q] !== 0 && M.passagens[M.pass[q] - 1].id !== id) return false
        const dona = M.face[q] === 1 && M.origem[q] > 0 ? M.dona[M.origem[q] - 1] : M.dona[q]
        if (dona !== numero && (M.H[q] !== base || M.face[q] === 1)) return false
      }
    }
  }
  return true
}

const giroEntre = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

/** Os rios que cabem, bem separados. O primeiro desce de preferência pela frente, onde os degraus aparecem mais. */
function riosQueCabem(M: MalhaDoRelevo, m: MontanhaDoRelevo, numero: number, cheio: Uint8Array): Ponto[][] {
  const { vulcao } = m
  const boca = bocaDe(m)
  if (vulcao === undefined || boca === null) return []
  const base = M.coube.get(m.id)?.base ?? 0
  const livres = Array.from({ length: RUMOS }, (_, k) => {
    const rumo = ((k + sorte(m.semente, k, 31) * 0.8) / RUMOS) * Math.PI * 2
    const linha = caminhoDaLava(M, numero, m, boca, rumo, k)
    return { rumo, linha, gosto: sorte(m.semente, k, 32) }
  }).flatMap(({ rumo, linha, gosto }) => (linha !== null && linha.length > 2 && passaLivre(M, numero, base, linha, vulcao.larguraDoRio, cheio, m.id) ? [{ rumo, linha, gosto }] : []))
  const escolhidos: typeof livres = []
  while (escolhidos.length < vulcao.rios) {
    const nota = ({ rumo, gosto }: (typeof livres)[number]): number => {
      if (escolhidos.length === 0) return Math.sin(rumo) + gosto * 0.7
      const perto = Math.min(...escolhidos.map((e) => giroEntre(e.rumo, rumo)))
      return perto < SEPARADOS ? -1 : perto + gosto * 0.4
    }
    const melhor = livres.filter((v) => !escolhidos.includes(v)).reduce<(typeof livres)[number] | null>((a, b) => (a === null || nota(b) > nota(a) ? b : a), null)
    if (melhor === null || (escolhidos.length > 0 && nota(melhor) < 0)) break
    escolhidos.push(melhor)
  }
  return escolhidos.map(({ linha }) => linha)
}

/** A boca inteira: o lago fica só com o chão dela, e a pedra da borda aparece em volta. */
function bocaEmCelulas(m: MontanhaDoRelevo, { L, A }: CenaDoRelevo['medida']): ManchaDeCelulas | null {
  const d = degrausDaMontanha(m)
  if (d.boca === undefined) return null
  const celulas: number[] = []
  for (let j = 0; j < d.A; j += 1) for (let i = 0; i < d.L; i += 1) if (d.boca[j * d.L + i] === 1 && d.i0 + i >= 0 && d.j0 + j >= 0 && d.i0 + i < L && d.j0 + j < A) celulas.push(celula(d.i0 + i, d.j0 + j))
  return gravarMancha(celulas)
}

// ---------------------------------------------------------------- montar

function dizerRios(pediu: number, coube: number): string[] {
  if (coube >= pediu) return []
  if (coube === 0) return ['Nenhum rio de lava coube: falta caminho livre em volta.']
  return [`${coube === 1 ? 'Coube 1' : `Couberam ${coube}`} dos ${pediu} rios de lava: os outros passariam por cima do que já está ali.`]
}

/** O que já estava onde a cratera abriu fica no lugar, dentro da lava: quem decide o que fazer é o mestre. */
function dizerCratera(map: MapData, piso: number, grade: number, m: MontanhaDoRelevo): string[] {
  const boca = bocaDe(m)
  const presas = [...map.props, ...map.tokens, ...map.pins].filter((c) => pisoDe(c) === piso && boca?.dentro(c.x / grade, c.y / grade) === true).length
  return presas === 0 ? [] : [presas === 1 ? 'Uma coisa do mapa ficou dentro da cratera.' : `${presas} coisas do mapa ficaram dentro da cratera.`]
}

/**
 * Põe o vulcão e as partes dele no andar, no lugar de `antes` se ele já existia. A lava que já corria guarda a `Agua` dela, com a cor e o som
 * que o mestre escolheu; só o caminho muda.
 */
function assentar(map: MapData, piso: number, m: MontanhaDoRelevo, vulcao: Omit<VulcaoDaMontanha, 'partes'>, antes: MontanhaDoRelevo | null, novoId: () => string): RelevoNoMapa {
  const cena = cenaDoRelevo(map, piso)
  const velhas = antes === null ? [] : partesNoAndar(cena.piso, antes)
  const lavas = antes === null ? [] : aguasDoVulcao(cena.piso, antes)
  const semEle = cena.piso.formas.filter((f) => f !== antes && !velhas.includes(f))
  const onde = antes === null ? semEle.length : cena.piso.formas.filter((f) => !velhas.includes(f)).indexOf(antes)
  const eis: MontanhaDoRelevo = { ...m, vulcao: { ...vulcao, partes: [] } }
  const com = (...formas: FormaDoRelevo[]): AlturasDoPiso => {
    const { patamares: _antes, ...liso } = cena.piso
    return { ...liso, formas: [...semEle.slice(0, onde), ...formas, ...semEle.slice(onde)] }
  }
  const M = malhaDoPiso(com(eis), cena.medida)
  const cheio = lugaresCheios(map, piso, cena, new Set(lavas))
  let proximo = Math.max(cena.piso.proximo, antes === null ? Number(m.id) + 1 : 0)
  const numerar = (): string => String(proximo++)
  // O rio que nasce num sorteio novo fere como os que já estavam ali.
  const dano = map.aguas?.find((a) => lavas.includes(a.id) && a.dano !== undefined)?.dano
  const cara: CaraDaAgua = { ...LAVA[vulcao.atividade], ...LAVA_VIVA_DE_FABRICA, ...(dano === undefined ? {} : { dano }) }
  const [riosDeAntes, lagoDeAntes] = [velhas.filter((f) => f.tipo === 'rio'), velhas.find((f) => f.tipo === 'lago')]
  const aguas: AguaDoGesto[] = []
  const lavaDe = (guardada: string | undefined): string => {
    if (guardada !== undefined) return guardada
    const agua = { id: novoId(), cara }
    aguas.push(agua)
    return agua.id
  }
  const linhas = riosQueCabem(M, eis, onde + 1, cheio)
  const boca = bocaEmCelulas(eis, cena.medida)
  const cinza = campoDeCinza(eis, cena.medida)
  const tinta: TintaDoRelevo[] = cinza === null ? [] : [{ id: numerar(), tipo: 'tinta', material: 'cinza', celulas: cinza }]
  const rios = linhas.map((linha, k): RioDoRelevo => ({ id: numerar(), tipo: 'rio', agua: lavaDe(riosDeAntes[k]?.agua), linha, largura: vulcao.larguraDoRio }))
  const lago: LagoDoRelevo[] = boca === null ? [] : [{ id: numerar(), tipo: 'lago', agua: lavaDe(lagoDeAntes?.agua), celulas: boca }]
  const partes = [...tinta, ...rios, ...lago]
  const pronto: MontanhaDoRelevo = { ...m, vulcao: { ...vulcao, partes: partes.map((f) => f.id) } }
  const usadas = new Set([...rios, ...lago].map((f) => f.agua))
  return comOGestoNoRelevo(map, piso, {
    piso: { ...com(...tinta, pronto, ...rios, ...lago), proximo },
    id: m.id,
    avisos: [...dizerRios(vulcao.rios, rios.length), ...dizerCratera(map, piso, cena.piso.grade, eis)],
    aguas,
    tiraAguas: lavas.filter((id) => !usadas.has(id)),
  })
}

const vulcaoDe = ({ cratera, fundo, rios, larguraDoRio, cinza, atividade, erupcao }: Omit<VulcaoDaMontanha, 'partes'>): Omit<VulcaoDaMontanha, 'partes'> => ({ cratera, fundo, rios, larguraDoRio, cinza, atividade, ...(erupcao === undefined ? {} : { erupcao }) })

/** A montanha que o pedido faz num lugar: é ela que a maquete mostra enquanto ele puxa. */
export function montanhaDoVulcao(pedido: PedidoDoVulcao, [x, y]: Ponto, semente: number): Omit<MontanhaDoRelevo, 'id'> {
  const { raio, irregular, escadas } = pedido
  return { ...montanhaDe({ x: passoDoVulcao(x), y: passoDoVulcao(y), raio, ...alturaDoPedido(pedido), irregular, escadas, material: 'vulcanica', beira: 'rochosa', semente }), vulcao: { ...vulcaoDe(pedido), partes: [] } }
}

export interface OndeNasce {
  readonly lugar: Ponto
  readonly semente: number
  readonly novoId?: () => string
  readonly novoIdDoCarimbo?: () => string
}

/** O vulcão novo, com o que há em volta dele. `id` = a montanha: é ela que fica escolhida. */
export function porVulcao(map: MapData, piso: number, pedido: PedidoDoVulcao, { lugar, semente, novoId = () => crypto.randomUUID(), novoIdDoCarimbo = novoIdDeCarimbo }: OndeNasce): RelevoNoMapa {
  const { proximo } = cenaDoRelevo(map, piso).piso
  const m: MontanhaDoRelevo = { ...montanhaDoVulcao(pedido, lugar, semente), id: String(proximo) }
  const feito = assentar(map, piso, m, vulcaoDe(pedido), null, novoId)
  return { ...feito, map: comPedrasEArvores(feito.map, piso, m, pedido, novoIdDoCarimbo) }
}

export type MudancaDoVulcao = Partial<Pick<MontanhaDoRelevo, 'raio' | 'altura' | 'andares' | 'irregular' | 'escadas' | 'semente'>> & { readonly vulcao?: Partial<Pick<VulcaoDaMontanha, 'cratera' | 'fundo' | 'rios' | 'larguraDoRio' | 'cinza'>> }

const nada = (map: MapData): RelevoNoMapa => ({ map, id: null, avisos: [] })
const vulcaoNoAndar = (map: MapData, piso: number, id: string): MontanhaDoRelevo | null => {
  const f = cenaDoRelevo(map, piso).piso.formas.find((v) => v.id === id)
  return f?.tipo === 'montanha' && f.vulcao !== undefined ? f : null
}

/** Muda o tamanho, a boca, os rios ou a cinza: a lava acha o caminho de novo. As pedras e as árvores são do mestre e ficam onde estão. */
export function mudarVulcao(map: MapData, piso: number, id: string, { vulcao: muda, ...daMontanha }: MudancaDoVulcao, novoId: () => string = () => crypto.randomUUID()): RelevoNoMapa {
  const antes = vulcaoNoAndar(map, piso, id)
  if (antes?.vulcao === undefined) return nada(map)
  const m: MontanhaDoRelevo = { ...antes, ...daMontanha, raio: curto(entre(daMontanha.raio ?? antes.raio, ...RAIO_DA_MONTANHA)) }
  return assentar(map, piso, m, { ...vulcaoDe(antes.vulcao), ...muda }, antes, novoId)
}

/** Acorda ou adormece: a lava dele troca de cor, de brilho, de correnteza e de barrar ou não. A montanha não muda. */
export function mudarAtividade(map: MapData, piso: number, id: string, atividade: AtividadeDoVulcao): RelevoNoMapa {
  const m = vulcaoNoAndar(map, piso, id)
  if (m?.vulcao === undefined || m.vulcao.atividade === atividade) return nada(map)
  const cena = cenaDoRelevo(map, piso)
  const feito = comOGestoNoRelevo(map, piso, mudarForma(cena, id, { vulcao: { ...m.vulcao, atividade } }))
  const lavas = new Set(aguasDoVulcao(cena.piso, m))
  const cara = LAVA[atividade]
  const trocar = (a: Agua): Agua => (lavas.has(a.id) ? semCamposVazios({ ...a, ...cara, brilhoDaLava: cara.brilhoDaLava, barra: cara.barra }) : a)
  return { ...feito, map: comAguas(feito.map, (feito.map.aguas ?? []).map(trocar)) }
}

export const vulcaoPeloId = (map: MapData, piso: number, id: string): VulcaoDaMontanha | null => vulcaoNoAndar(map, piso, id)?.vulcao ?? null

/** As águas do mapa que são lava deste vulcão. */
function lavasDoVulcao(map: MapData, piso: number, id: string): ReadonlySet<string> {
  const m = vulcaoNoAndar(map, piso, id)
  return new Set(m?.vulcao === undefined ? [] : aguasDoVulcao(cenaDoRelevo(map, piso).piso, m))
}

/** "Esta lava fere" do vulcão: o da primeira lava dele que o tem. */
export function danoDaLavaDoVulcao(map: MapData, piso: number, id: string): DanoDaLava | undefined {
  const lavas = lavasDoVulcao(map, piso, id)
  return (map.aguas ?? []).find((a) => lavas.has(a.id) && a.dano !== undefined)?.dano
}

/** A mesma escolha em todas as lavas dele: o lago e os rios. */
export function mudarDanoDaLava(map: MapData, piso: number, id: string, dano: DanoDaLava): RelevoNoMapa {
  const lavas = lavasDoVulcao(map, piso, id)
  if (lavas.size === 0) return nada(map)
  return { ...nada(map), map: comAguas(map, (map.aguas ?? []).map((a) => (lavas.has(a.id) ? semCamposVazios({ ...a, dano }) : a))) }
}

/** `undefined` numa escolha = volta à de fábrica. */
export function mudarErupcao(map: MapData, piso: number, id: string, muda: Partial<EscolhasDaErupcao>): RelevoNoMapa {
  const m = vulcaoNoAndar(map, piso, id)
  if (m?.vulcao === undefined) return nada(map)
  return comOGestoNoRelevo(map, piso, mudarForma(cenaDoRelevo(map, piso), id, { vulcao: { ...m.vulcao, erupcao: { ...m.vulcao.erupcao, ...muda } } }))
}

// ---------------------------------------------------------------- levar de lugar

/** O passo pedido, até a cratera encostar na borda do mapa: fora dele a lava não tem onde ficar. */
function passoQueCabe(m: MontanhaDoRelevo, { L, A }: CenaDoRelevo['medida'], dx: number, dy: number): Ponto {
  const { boca = new Uint8Array(0), i0, j0, L: largo } = degrausDaMontanha(m)
  const [colunas, linhas]: [number[], number[]] = [[], []]
  for (let q = 0; q < boca.length; q += 1) {
    if (boca[q] === 0) continue
    colunas.push(i0 + (q % largo))
    linhas.push(j0 + Math.floor(q / largo))
  }
  const cabe = (passo: number, dela: readonly number[], lado: number): number => {
    const [primeira, ultima] = dela.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [Infinity, -Infinity])
    return entre(passoDoVulcao(passo), Math.min(0, -primeira / 2), Math.max(0, (lado - 1 - ultima) / 2))
  }
  return [cabe(dx, colunas, L), cabe(dy, linhas, A)]
}

/**
 * Leva a forma de lugar com tudo o que é dela. No vulcão, o lago e a cinza são refeitos no lugar novo: o que a borda do mapa cortou volta
 * inteiro quando ele volta. Os rios, com a cor e o som que o mestre deu, vão como estão.
 */
export function moverNoMapa(map: MapData, piso: number, id: string, dx: number, dy: number): RelevoNoMapa {
  const cena = cenaDoRelevo(map, piso)
  const antes = vulcaoNoAndar(map, piso, id)
  if (antes === null) return comOGestoNoRelevo(map, piso, moverForma(cena, id, dx, dy))
  const [px, py] = passoQueCabe(antes, cena.medida, dx, dy)
  if (px === 0 && py === 0) return { map, id, avisos: [] }
  const m: MontanhaDoRelevo = { ...antes, x: curto(antes.x + px), y: curto(antes.y + py) }
  const [boca, cinza, dele] = [bocaEmCelulas(m, cena.medida), campoDeCinza(m, cena.medida), partesNoAndar(cena.piso, antes)]
  const formas = cena.piso.formas.map((f): FormaDoRelevo => {
    if (f === antes) return m
    if (!dele.includes(f)) return f
    if (f.tipo === 'rio') return { ...f, linha: f.linha.map(([x, y]): Ponto => [curto(x + px), curto(y + py)]) }
    if (f.tipo === 'tinta' && cinza !== null) return { ...f, celulas: cinza }
    if (f.tipo !== 'lago' || boca === null) return f
    // O lago volta inteiro: quem corta de novo o que uma Sala cobre é a conta do mapa.
    const { pintado: _antes, ...lago } = f
    return { ...lago, celulas: boca }
  })
  return comOGestoNoRelevo(map, piso, { piso: { ...cena.piso, formas }, id, avisos: [] })
}

// ---------------------------------------------------------------- em volta

const PEDRA = 'pedra-da-caverna-vulcanica'
const ARVORES = { apagada: 'arvore-carbonizada', acesa: 'arvore-em-brasa' } as const
/** Quantas das árvores ainda queimam. */
const QUEIMANDO: Readonly<Record<AtividadeDoVulcao, number>> = { erupcao: 0.35, fumegando: 0.15, dormindo: 0 }
const TENTATIVAS = 14

/** Pedras e árvores queimadas na cinza, só em chão plano e livre. São carimbos comuns: o mestre apaga e muda cada um. */
function comPedrasEArvores(map: MapData, piso: number, m: MontanhaDoRelevo, { pedras, arvores, atividade, cinza }: PedidoDoVulcao, novoId: () => string): MapData {
  const cena = cenaDoRelevo(map, piso)
  const M = malhaDoPiso(cena.piso, cena.medida)
  const cheio = lugaresCheios(map, piso, cena, new Set())
  const { grade } = cena.piso
  const ja = (map.carimbos ?? []).filter((c) => pisoDe(c) === piso).map((c) => ({ x: c.x / grade, y: c.y / grade, r: c.tamanho / grade / 2 }))
  const livre = (x: number, y: number, r: number): boolean => {
    if (ja.some((c) => comprimento(c.x - x, c.y - y) < (c.r + r) * 0.8)) return false
    const altura = M.H[celulaEm(M, x, y)]
    for (let dy = -r; dy <= r; dy += 0.5) {
      for (let dx = -r; dx <= r; dx += 0.5) {
        const q = celulaEm(M, x + dx, y + dy)
        if (q < 0 || cheio[q] === 1 || M.H[q] !== altura || M.face[q] === 1 || M.pass[q] !== 0 || M.agua[q] === 1) return false
      }
    }
    return true
  }
  const novos: Carimbo[] = []
  const por = (quantos: number, casas: number, vez: number, tipoDe: (s: number) => string): void => {
    for (let n = 0; n < quantos && (map.carimbos ?? []).length + novos.length < TETO_DE_CARIMBOS; n += 1) {
      for (let t = 0; t < TENTATIVAS; t += 1) {
        const s = (k: number): number => sorte(m.semente, vez, n, t * 8 + k)
        const [a, longe] = [s(1) * Math.PI * 2, m.raio * (0.85 + s(2) * Math.max(0.5, cinza - 0.7))]
        const [x, y] = [m.x + Math.cos(a) * longe, m.y + Math.sin(a) * longe]
        const tamanho = casas * (0.55 + s(3) * 0.5)
        if (celulaEm(M, x, y) < 0 || !livre(x, y, tamanho / 2)) continue
        novos.push({ id: novoId(), tipo: tipoDe(s(4)), x: curto(x * grade), y: curto(y * grade), tamanho: curto(tamanho * map.grid), giro: Math.floor(s(5) * 360), ...(piso === 0 ? {} : { piso }) })
        ja.push({ x, y, r: tamanho / 2 })
        break
      }
    }
  }
  por(Math.round(m.raio * 1.2 * pedras), 3, 91, () => PEDRA)
  por(Math.round(m.raio * 1.7 * arvores), 3, 92, (s) => (s < QUEIMANDO[atividade] ? ARVORES.acesa : ARVORES.apagada))
  return novos.length === 0 ? map : comCarimbos(map, [...(map.carimbos ?? []), ...novos])
}

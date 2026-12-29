import type { TipoMobilia } from '../../../types/map'
import { tamanhoPadrao } from '../../../lib/doMobilia/catalogo'
import { noLugarValido, posicaoValida, type ContextoDaPosicao, type RetanguloGirado } from '../../posicaoValida'
import { leitosDoMovel } from '../../moradia/leitos'
import type { PecaPosta } from '../colocacao'

/*
 * AS CAMAS DA CASA DIVIDIDA (24/12/2026, o conselho dos cômodos, item 13): duas camas no mesmo quarto ficam paralelas, com
 * uma casa livre entre elas, ou fica uma só; e o quarto do casal tem cama de casal. Roda depois de o cômodo sair do
 * Mobiliar, que segue como o dono aprovou.
 */

const DE_CASAL: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['camaDeCasal', 'camaDeDossel', 'camaBox'])
/** Onde se dorme fora do quarto de uma casa: na conta do quarto não entram. */
const FORA_DO_QUARTO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['redeDeDormir', 'sacoDeDormir', 'leitoHospitalar'])

/** Quantos dormem na peça, pela tabela única (`moradia/leitos.ts`); 0 = não é cama de quarto. */
export const leitosDa = (tipo: TipoMobilia): number => (FORA_DO_QUARTO.has(tipo) ? 0 : leitosDoMovel(tipo))

/** O cômodo pede cama de casal: as variantes do casal e a câmara do nobre. */
export const pedeCamaDeCasal = (variante: string | undefined): boolean => variante !== undefined && (variante.startsWith('casal') || variante === 'camaraDoNobre')

/** Quanto falta de parede a parede para a passagem valer uma casa: a conta da caixa arredonda. */
const PASSAGEM = 0.97
const PASSO = 0.25
/** Duas camas são paralelas até este giro de diferença, em graus. */
const TORTA = 5
/**
 * A largura da cama de casal onde a inteira não passa. Num quarto de três casas com a porta no meio, as duas casas da cama
 * e a meia parede de cada lado entram um dedo na casa da porta: com 1,8 de largura ela cabe sem tapar nada.
 */
const CAMA_ESTREITA = 0.9
/** Os postes da cama de dossel passam da pegada dela: rente à parede, eles saíam do outro lado. Em casas. */
const FOLGA_DOS_POSTES = 0.08
/** O casal sem cama de casal pesa mais que o quarto um pouco vazio: a cama grande tira o que estava no lugar dela. */
const CASAL_SEM_CAMA = 3

interface Caixa {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

const caixaDa = (p: RetanguloGirado): Caixa => {
  const a = (p.giro * Math.PI) / 180
  const w = Math.abs(Math.cos(a)) * p.largura + Math.abs(Math.sin(a)) * p.altura
  const h = Math.abs(Math.sin(a)) * p.largura + Math.abs(Math.cos(a)) * p.altura
  return { x1: p.x - w / 2, y1: p.y - h / 2, x2: p.x + w / 2, y2: p.y + h / 2 }
}

/** De beira a beira, em px: negativo = uma entra na outra. */
export function vaoEntre(a: RetanguloGirado, b: RetanguloGirado): number {
  const [p, q] = [caixaDa(a), caixaDa(b)]
  return Math.max(p.x1 - q.x2, q.x1 - p.x2, p.y1 - q.y2, q.y1 - p.y2)
}

/** Para onde a cama aponta, de 0 a 180: a cama de ferro é desenhada deitada. */
const eixoDa = (p: PecaPosta): number => (((p.giro + (p.largura > p.altura * 1.2 ? 90 : 0)) % 180) + 180) % 180

/** As duas camas valem: paralelas e com uma casa livre entre elas. */
function combinam(a: PecaPosta, b: PecaPosta, lado: number): boolean {
  const d = Math.abs(eixoDa(a) - eixoDa(b))
  return Math.min(d, 180 - d) <= TORTA && vaoEntre(a, b) >= PASSAGEM * lado
}

/** O que as camas deste cômodo devem: as atravessadas ou coladas, e o casal sem cama de casal. */
export function faltasDeCama(pecas: readonly PecaPosta[], variante: string | undefined, lado: number): number {
  const camas = pecas.filter((p) => leitosDa(p.tipo) > 0)
  const juntas = camas.filter((a, n) => camas.slice(n + 1).some((b) => !combinam(a, b, lado))).length
  return juntas + (pedeCamaDeCasal(variante) && !camas.some((p) => DE_CASAL.has(p.tipo)) ? CASAL_SEM_CAMA : 0)
}

export interface OndeFicamAsCamas {
  readonly contexto: ContextoDaPosicao | null
  readonly lado: number
  /** A peça que não barra ninguém: a de chão e a que vai em cima de outra. */
  readonly naoBarra: (p: PecaPosta) => boolean
}

/** A cama de dossel afastada das paredes até os postes dela caberem dentro do quarto; sem lugar válido ela fica. */
function comOsPostesDentro(pecas: readonly PecaPosta[], contexto: ContextoDaPosicao | null, lado: number): PecaPosta[] {
  const cantos = contexto?.sala ?? []
  if (contexto === null || cantos.length === 0) return [...pecas]
  const [xs, ys] = [cantos.map((c) => c.x), cantos.map((c) => c.y)]
  const preso = (v: number, de: number, ate: number): number => (de > ate ? v : Math.min(ate, Math.max(de, v)))
  return pecas.map((p) => {
    if (p.tipo !== 'camaDeDossel') return p
    const deLado = Math.round(p.giro / 90) % 2 !== 0
    const [meiaX, meiaY] = [(deLado ? p.altura : p.largura) / 2 + FOLGA_DOS_POSTES * lado, (deLado ? p.largura : p.altura) / 2 + FOLGA_DOS_POSTES * lado]
    const x = preso(p.x, Math.min(...xs) + meiaX, Math.max(...xs) - meiaX)
    const y = preso(p.y, Math.min(...ys) + meiaY, Math.max(...ys) - meiaY)
    const lugar = x === p.x && y === p.y ? null : noLugarValido({ ...p, x, y }, contexto)
    return lugar === null ? p : { ...p, x: lugar.x, y: lugar.y }
  })
}

/** Conserta as camas do cômodo: a de solteiro do casal vira de casal, e a segunda vai para o lado da primeira ou sai. */
export function comAsCamasCertas(pecas: readonly PecaPosta[], variante: string | undefined, onde: OndeFicamAsCamas): PecaPosta[] {
  return comOsPostesDentro(camasNoLugar(pecas, variante, onde), onde.contexto, onde.lado)
}

function camasNoLugar(pecas: readonly PecaPosta[], variante: string | undefined, { contexto, lado, naoBarra }: OndeFicamAsCamas): PecaPosta[] {
  if (contexto === null) return [...pecas]
  const cabe = (p: PecaPosta, entre: readonly PecaPosta[]): boolean => posicaoValida(p, { ...contexto, outras: [...contexto.outras, ...entre.filter((q) => !naoBarra(q))] }).ok
  let atuais = [...pecas]
  const primeira = atuais.find((p) => leitosDa(p.tipo) > 0)
  if (primeira === undefined) {
    // O arranjo do quarto pequeno saiu sem cama nenhuma: a do casal entra, e sai quem estava onde ela fica.
    const cama = pedeCamaDeCasal(variante) ? camasDeCasal('cama', contexto, lado)[0] : undefined
    return cama === undefined ? atuais : [...atuais.filter((p) => naoBarra(p) || vaoEntre(p, cama) >= 0), cama]
  }
  if (pedeCamaDeCasal(variante) && !atuais.some((p) => DE_CASAL.has(p.tipo))) {
    const semEla = atuais.filter((p) => p !== primeira)
    const nova = deCasalNoLugar(primeira, lado, (p) => cabe(p, semEla))
    // Sem lugar entre os outros móveis, a cama é a do quarto: sai quem estava onde ela fica.
    const naMarra = nova ?? deCasalNoLugar(primeira, lado, (p) => cabe(p, [])) ?? deCasalNoutraParede(primeira, contexto, lado)
    if (naMarra !== null) atuais = atuais.map((p) => (p === primeira ? naMarra : p)).filter((p) => p === naMarra || naoBarra(p) || nova !== null || vaoEntre(p, naMarra) >= 0)
  }
  const [chefe, ...outras] = atuais.filter((p) => leitosDa(p.tipo) > 0).sort((a, b) => leitosDa(b.tipo) - leitosDa(a.tipo))
  const certas = [chefe]
  for (const cama of outras) {
    if (certas.every((c) => combinam(c, cama, lado))) {
      certas.push(cama)
      continue
    }
    const semEla = atuais.filter((p) => p !== cama)
    const nova = aoLadoDa(chefe, cama, lado, (p) => certas.every((c) => combinam(c, p, lado)) && cabe(p, semEla))
    atuais = nova === null ? semEla : atuais.map((p) => (p === cama ? nova : p))
    if (nova !== null) certas.push(nova)
  }
  return atuais
}

/** O rumo de um lado da peça no mundo: `ao longo` da cama e `de lado`. */
const rumos = (giro: number): { readonly aoLongo: readonly [number, number]; readonly deLado: readonly [number, number] } => {
  const a = (giro * Math.PI) / 180
  return { aoLongo: [-Math.sin(a), Math.cos(a)], deLado: [Math.cos(a), Math.sin(a)] }
}

/** A cama de casal no lugar da de solteiro, com a cabeceira na mesma parede; `null` = não cabe nem andando de lado. */
function deCasalNoLugar(p: PecaPosta, lado: number, cabe: (p: PecaPosta) => boolean): PecaPosta | null {
  const deitada = p.largura > p.altura * 1.2
  const { width, height } = tamanhoPadrao('camaDeCasal', 'frente', lado)
  const giro = deitada ? p.giro + 90 : p.giro
  const { aoLongo, deLado } = rumos(giro)
  const comprimento = deitada ? p.largura : p.altura
  // A cabeceira fica em cima no desenho: a beira dela continua onde a da outra estava.
  const desce = (height - comprimento) / 2
  for (let n = 0; n <= 3 / PASSO; n += 1) {
    for (const s of n === 0 ? [0] : [n, -n]) {
      const anda = s * PASSO * lado
      const nova: PecaPosta = { ...p, tipo: 'camaDeCasal', largura: width, altura: height, giro, x: p.x + aoLongo[0] * desce + deLado[0] * anda, y: p.y + aoLongo[1] * desce + deLado[1] * anda }
      if (cabe(nova)) return nova
    }
  }
  return null
}

/** A cama de casal com a cabeceira em outra parede do quarto, o mais perto de onde a de solteiro estava; `null` = não cabe. */
function deCasalNoutraParede(p: PecaPosta, contexto: ContextoDaPosicao, lado: number): PecaPosta | null {
  return camasDeCasal(p.peca, contexto, lado).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] ?? null
}

/** Os lugares da cama de casal no quarto; a estreita só quando a inteira não tem nenhum. */
function camasDeCasal(peca: string, contexto: ContextoDaPosicao, lado: number): PecaPosta[] {
  const inteiras = naParede(peca, 'camaDeCasal', contexto, lado)
  return inteiras.length > 0 ? inteiras : naParede(peca, 'camaDeCasal', contexto, lado, CAMA_ESTREITA)
}

/** Os lugares da peça de costas para uma parede do cômodo, de um quarto em um quarto de casa. */
export function naParede(peca: string, tipo: TipoMobilia, contexto: ContextoDaPosicao, lado: number, largura = 1): PecaPosta[] {
  const cantos = contexto.sala ?? []
  if (cantos.length === 0) return []
  const [xs, ys] = [cantos.map((c) => c.x), cantos.map((c) => c.y)]
  const [x1, x2, y1, y2] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const inteira = tamanhoPadrao(tipo, 'frente', lado)
  const [width, height] = [inteira.width * largura, inteira.height]
  const achadas: PecaPosta[] = []
  const tentar = (x: number, y: number, giro: number): void => {
    const nova: PecaPosta = { peca, tipo, x, y, giro, largura: width, altura: height }
    const lugar = noLugarValido(nova, contexto)
    if (lugar !== null) achadas.push({ ...nova, x: lugar.x, y: lugar.y })
  }
  for (let x = x1 + width / 2; x <= x2 - width / 2; x += PASSO * lado) {
    tentar(x, y1 + height / 2, 0)
    tentar(x, y2 - height / 2, 180)
  }
  for (let y = y1 + width / 2; y <= y2 - width / 2; y += PASSO * lado) {
    tentar(x2 - height / 2, y, 90)
    tentar(x1 + height / 2, y, 270)
  }
  return achadas
}

/** A segunda cama no mesmo rumo da primeira, a uma casa ou mais dela, na mesma parede ou na de frente; `null` = não cabe. */
function aoLadoDa(chefe: PecaPosta, cama: PecaPosta, lado: number, cabe: (p: PecaPosta) => boolean): PecaPosta | null {
  const deitada = (p: PecaPosta): boolean => p.largura > p.altura * 1.2
  const giro = chefe.giro + (deitada(chefe) === deitada(cama) ? 0 : 90)
  const { deLado } = rumos(chefe.giro + (deitada(chefe) ? 90 : 0))
  const largura = (p: PecaPosta): number => Math.min(p.largura, p.altura)
  const perto = (largura(chefe) + largura(cama)) / 2 + lado
  for (let anda = perto; anda <= perto + 8 * lado; anda += PASSO * lado) {
    for (const s of [1, -1]) {
      const nova: PecaPosta = { ...cama, giro, x: chefe.x + deLado[0] * anda * s, y: chefe.y + deLado[1] * anda * s }
      if (cabe(nova)) return nova
    }
  }
  return null
}

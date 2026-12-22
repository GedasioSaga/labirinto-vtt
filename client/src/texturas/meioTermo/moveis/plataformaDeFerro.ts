/**
 * PLATAFORMA DE FERRO COM PISO VAZADO (22/12/2026, item 16; `docs/design/fontes-2026-12-22/`): o elevador de carga ou o
 * estrado de uma máquina, visto de cima. Como lê a 25% de zoom: um quadro claro e grosso de ferro, um ponto de latão em
 * cada quina e o miolo escuro, com um redondo mais escuro no meio.
 *
 * A MOLDURA de chapa tem meia casa: a beira virada com um fio claro, uma fileira de rebites no meio e uma PLACA de latão
 * facetada em losango em cada quina. Dentro, a MALHA escura de losangos, por onde se vê o fundo; embaixo dela, no centro,
 * a sombra redonda e a cabeça do PISTÃO que sobe e desce a plataforma.
 *
 * Estica com mais chapas, mais rebites e mais malha: a moldura, a malha e as placas não esticam.
 *
 * Quatro versões no mesmo tipo (`versoes/plataformaDeFerroVersoes.ts`):
 * - QUADRADA (a 1ª, `montarPlataformaDeFerro`): ocupa a pegada inteira;
 * - COMPRIDA: a mesma, nunca mais larga que a metade do comprimento, com uma travessa no meio e dois pistões;
 * - REDONDA: um aro com dentes na beira, duas vigas em X e o cubo no meio;
 * - ABAIXADA: a plataforma lá embaixo, um tom mais escura, dentro do poço, com a sombra do beiral em cima dela.
 *
 * Materiais: `metal` (a moldura, a malha e as vigas) e `placas` (o losango das quinas). A ferrugem é fixa. Sem luz.
 */
import { limitar01, misturar, passoSuave, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { barra, caixa, poligono, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { luzNaCoisa } from './apoioDosLivrosEPapeis'
import { BRILHO, enferrujar, ESCURO_DO_VAO, ferrugemEm, fio, grao, malhaDeLosangos, PISO_DO_FERRO, rebite, tonsDoFerro, type TonsDoFerro } from './apoioDasPontesDeFerroEDeRocha'

/** A altura da plataforma, em casas: a sombra dela no chão. */
export const ALTURA_DA_PLATAFORMA_DE_FERRO = 0.5

/** A moldura, em px, e o máximo dela numa plataforma pequena (fração do lado menor). */
const MOLDURA = 28
const MOLDURA_NO_MAXIMO = 0.2
/** A beira virada para cima e o canto gasto, em px. */
const BEIRA = 5
const CANTO = 2.4
/** O rebite e a distância entre dois, em px; e o comprimento de uma chapa da moldura, em px. */
const REBITE = 2.3
const PASSO_DO_REBITE = 15.5
const CHAPA = 92
/** O losango da malha, em px (0,27 por 0,15 casa: a chapa expandida é mais larga que alta), e meia grossura do fio. */
const MALHA = { larga: 15, alta: 8.6, meia: 1.1, vao: 0.6 } as const
/** A sombra do pistão, em fração da meia medida menor do miolo. */
const PISTAO = 0.56
const LIMIAR_DA_FERRUGEM = 0.46

const metal = (rgb: Rgb): MaterialDaPeca => ({ classe: 'metal', rgb })
const ESCURO: MaterialDaPeca = { classe: 'liso', rgb: ESCURO_DO_VAO }

interface Oficina {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly t: TonsDoFerro
  readonly luz: Ponto
  /** Quanto falta de luz em tudo: a plataforma no fundo do poço. */
  readonly escurece: number
}

function oficinaDe(c: ContextoDoMovel, cena: Cena, escurece = 0): Oficina {
  cena.corDoPiso = PISO_DO_FERRO
  return { c, cena, t: tonsDoFerro(c.m.metal), luz: luzNaCoisa(c.giro, 0), escurece }
}

/** O disco: a mesma distância da elipse de raios iguais, com uma raiz no lugar de duas. */
function disco(cx: number, cy: number, raio: number): Forma {
  return {
    b: [cx - raio, cy - raio, cx + raio, cy + raio],
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      return Math.sqrt(dx * dx + dy * dy) - raio
    },
  }
}

// ---------- a malha e o pistão ----------

function texDaMalha({ t, luz, escurece }: Oficina): Textura {
  // Entre a chapa e a viga: mais clara que o furo em qualquer chão, mais escura que a moldura.
  const pintar = malhaDeLosangos({ ...MALHA, fio: misturar(t.meio, t.chapa, 0.55) }, luz)
  return (_u, _v, x, y, _p, s, escala) => {
    pintar(x, y, escala, s)
    s[3] -= escurece
  }
}

/** O que segura a plataforma, visto pela malha: a sombra redonda no fundo e a cabeça de aço do pistão dentro dela. */
function porPistao({ c, cena, t, escurece }: Oficina, x: number, y: number, raio: number, sem: number): void {
  cena.partes.push(
    c.peca(disco(x, y, raio), ESCURO, { bisel: 0, contorno: 0, alfa: 0.95, suave: 4, semente: sem }),
    c.peca(disco(x, y, raio * 0.66), metal(t.luz), { tabua: 0, bisel: raio * 0.14, contorno: 0.3, metal: BRILHO, luz: -escurece, semente: sem + 1, projeta: { dist: 7, forca: 0.5, suave: 3 } }),
  )
}

/** Os braços por baixo da malha, do ponto (x, y) até cada ponto da moldura. */
function porBracos({ c, cena, t, escurece }: Oficina, [x, y]: Ponto, ate: readonly Ponto[], larga: number, sem: number): void {
  ate.forEach(([px, py], i) => {
    cena.partes.push(c.peca(barra(x, y, px, py, larga), metal(t.meio), { tabua: 0, bisel: 1.6, contorno: 0.34, metal: BRILHO, luz: -escurece, semente: sem + i, projeta: { dist: 5, forca: 0.4, suave: 2 } }))
  })
}

// ---------- a moldura reta ----------

/** O quadro vazado, numa conta só: a imagem inteira a pergunta duas vezes por ponto. */
function quadroReto(hw: number, hh: number, iw: number, ih: number): Forma {
  return {
    b: [-hw, -hh, hw, hh],
    d(x, y) {
      const ax = x < 0 ? -x : x
      const ay = y < 0 ? -y : y
      const a = ax - hw + CANTO
      const b = ay - hh + CANTO
      const fora = (a > 0 && b > 0 ? Math.sqrt(a * a + b * b) : Math.max(a, b)) - CANTO
      const furo = Math.max(ax - iw, ay - ih)
      return fora > -furo ? fora : -furo
    },
  }
}

/** Um lado da moldura sem as quinas: a meia medida dele e em quantas partes iguais, de que passo, ele se divide. */
interface Fileira {
  readonly reto: number
  readonly partes: number
  readonly passo: number
}

function fileiraDe(meio: number, moldura: number, alvo: number): Fileira {
  const reto = meio - moldura
  const partes = Math.max(1, Math.round((2 * reto) / alvo))
  return { reto, partes, passo: (2 * reto) / partes }
}

/** A distância até a emenda de chapa mais perto: nas quinas e, no lado comprido, a cada chapa. */
function daEmenda({ reto, passo }: Fileira, t: number): number {
  return t - (Math.round((t + reto) / passo) * passo - reto)
}

/** A distância, ao longo do lado, até o rebite mais perto: a fileira começa a meio passo da quina. */
function doRebite({ reto, partes, passo }: Fileira, t: number): number {
  const i = Math.max(0, Math.min(partes - 1, Math.floor((t + reto) / passo)))
  return t - ((i + 0.5) * passo - reto)
}

/** A chapa da moldura no ponto a `daBeira` px da beira de fora: a beira virada, o fio claro e o lábio de dentro. */
function dobras(s: Float32Array, t: TonsDoFerro, daBeira: number, moldura: number, escala: number): void {
  if (daBeira < BEIRA) s[3] += 0.05
  fio(s, daBeira - BEIRA, 0.55, t.fundo, 0.62, escala)
  fio(s, daBeira - BEIRA - 1.3, 0.5, t.luz, 0.6, escala)
  fio(s, daBeira - moldura + 2.6, 0.45, t.luz, 0.42, escala)
}

function texDaMoldura({ t, luz, escurece }: Oficina, hw: number, hh: number, moldura: number, sem: number): Textura {
  const chapas = { doLado: fileiraDe(hh, moldura, CHAPA), doAlto: fileiraDe(hw, moldura, CHAPA) }
  const rebites = { doLado: fileiraDe(hh, moldura, PASSO_DO_REBITE), doAlto: fileiraDe(hw, moldura, PASSO_DO_REBITE) }
  return (_u, _v, x, y, _p, s, escala) => {
    const doLado = hw - Math.abs(x)
    const doAlto = hh - Math.abs(y)
    const daBeira = Math.min(doLado, doAlto)
    grao(s, x, y, sem)
    dobras(s, t, daBeira, moldura, escala)
    const naQuina = doLado < moldura && doAlto < moldura
    const noLado = doLado < doAlto
    const emenda = noLado ? daEmenda(chapas.doLado, y) : daEmenda(chapas.doAlto, x)
    if (daBeira > BEIRA) {
      fio(s, emenda, 0.5, t.fundo, 0.66, escala)
      fio(s, emenda - 1.1, 0.4, t.luz, 0.34, escala)
    }
    const quina = Math.sqrt(doLado * doLado + doAlto * doAlto)
    const k = ferrugemEm(x, y, sem, LIMIAR_DA_FERRUGEM - 0.3 * limitar01(1 - quina / 46) - 0.2 * limitar01(1 - Math.abs(emenda) / 9) - 0.12 * limitar01(1 - daBeira / 4))
    enferrujar(s, x, y, k, sem)
    if (!naQuina) {
      const meio = moldura * 0.55
      if (noLado) rebite(s, Math.sign(x) * (doLado - meio) * -1, doRebite(rebites.doLado, y), REBITE, luz, escala)
      else rebite(s, doRebite(rebites.doAlto, x), Math.sign(y) * (doAlto - meio) * -1, REBITE, luz, escala)
    }
    s[3] -= escurece
  }
}

/** O tampo da placa, em fração dela, e o quanto cada face pega ou perde de luz. */
const TAMPO_DA_PLACA = 0.5
const FACE_DA_PLACA = 0.22

/** A placa facetada: um losango de quatro faces baixas em volta de um tampo chato. É latão velho, e não joia. */
function porPlaca({ c, cena, luz: [lx, ly], escurece }: Oficina, x: number, y: number, raio: number, sem: number): void {
  const losango = poligono([[x, y - raio], [x + raio, y], [x, y + raio], [x - raio, y]])
  const tampo = raio * TAMPO_DA_PLACA
  const textura: Textura = (_u, _v, px, py, _p, s, escala) => {
    const [dx, dy] = [px - x, py - y]
    grao(s, dx, dy, sem)
    const d = (Math.abs(dx) + Math.abs(dy) - tampo) * Math.SQRT1_2
    const face = limitar01(0.5 + d * escala)
    const qx = Math.max(-1, Math.min(1, dx * escala * 2))
    const qy = Math.max(-1, Math.min(1, dy * escala * 2))
    s[3] += face * FACE_DA_PLACA * (qx * lx + qy * ly) + (1 - face) * 0.05 - escurece
  }
  cena.partes.push(c.peca(losango, c.m.placas, { tabua: 0, bisel: 0.8, contorno: 0.34, metal: 0, tom: 0.82, semente: sem, textura, projeta: { dist: 2.4, forca: 0.4, suave: 1 } }))
}

/** O que se pinta numa viga rebitada, medida ao comprido (`a`, de 0 a `comprida`) e de través (`b`, do meio dela). */
function chapaDaViga({ t, escurece }: Oficina, comprida: number, larga: number, sem: number, luzNela: Ponto): (s: Float32Array, a: number, b: number, escala: number) => void {
  const n = Math.max(1, Math.round(comprida / PASSO_DO_REBITE))
  const passo = comprida / n
  return (s, a, b, escala) => {
    grao(s, a, b, sem)
    fio(s, Math.abs(b) - larga / 2 + 2.4, 0.45, t.luz, 0.5, escala)
    enferrujar(s, a, b, ferrugemEm(a, b, sem, LIMIAR_DA_FERRUGEM - 0.08), sem)
    rebite(s, a - (Math.max(0, Math.min(n - 1, Math.floor(a / passo))) + 0.5) * passo, b, REBITE, luzNela, escala)
    s[3] -= escurece
  }
}

function porViga({ c, cena, t }: Oficina, forma: Forma, textura: Textura, sem: number): void {
  cena.partes.push(c.peca(forma, metal(t.chapa), { tabua: 0, bisel: 1.5, contorno: 0.3, metal: BRILHO, tom: 0.94, semente: sem, textura, projeta: { dist: 4, forca: 0.42, suave: 1.8 } }))
}

/** Uma travessa rebitada de través, por cima da malha. */
function porTravessa(o: Oficina, de: Ponto, ate: Ponto, larga: number, sem: number): void {
  const comprida = Math.hypot(ate[0] - de[0], ate[1] - de[1])
  const [ux, uy] = [(ate[0] - de[0]) / comprida, (ate[1] - de[1]) / comprida]
  const [lx, ly] = o.luz
  const pintar = chapaDaViga(o, comprida, larga, sem, [lx * ux + ly * uy, ly * ux - lx * uy])
  porViga(o, barra(de[0], de[1], ate[0], ate[1], larga), (_u, _v, x, y, _p, s, escala) => pintar(s, (x - de[0]) * ux + (y - de[1]) * uy, (y - de[1]) * ux - (x - de[0]) * uy, escala), sem)
}

/**
 * As duas vigas em X, de meio comprimento `meio`, numa peça só: a caixa de cada diagonal é a roda inteira, e duas peças
 * custavam a conta dela duas vezes.
 */
function porVigasEmX(o: Oficina, meio: number, larga: number, sem: number): void {
  const [lx, ly] = o.luz
  const [l1, l2] = [(lx + ly) * Math.SQRT1_2, (ly - lx) * Math.SQRT1_2]
  const descendo = chapaDaViga(o, meio * 2, larga, sem, [l1, l2])
  const subindo = chapaDaViga(o, meio * 2, larga, sem + 2, [l2, -l1])
  const canto = (meio + larga / 2) * Math.SQRT1_2
  const cruz: Forma = {
    b: [-canto, -canto, canto, canto],
    d(x, y) {
      const a = Math.abs(x + y) * Math.SQRT1_2
      const b = Math.abs(x - y) * Math.SQRT1_2
      return a > b ? Math.max(b - larga / 2, a - meio) : Math.max(a - larga / 2, b - meio)
    },
  }
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const a = (x + y) * Math.SQRT1_2
    const b = (y - x) * Math.SQRT1_2
    if (Math.abs(a) > Math.abs(b)) descendo(s, a + meio, b, escala)
    else subindo(s, b + meio, -a, escala)
  }
  porViga(o, cruz, textura, sem)
}

interface Reta {
  readonly hw: number
  readonly hh: number
  /** Dois pistões e a travessa no meio, no rumo do comprimento. */
  readonly comprida: boolean
}

/** O pistão, a malha, a moldura e as placas de uma plataforma reta, sem a sombra do chão. */
function porPlataforma(o: Oficina, { hw, hh, comprida }: Reta, moldura: number): void {
  const { c, cena, t } = o
  const [iw, ih] = [hw - moldura, hh - moldura]
  const raio = Math.min(iw, ih) * PISTAO
  const deitada = hw >= hh
  if (comprida) {
    const longe = (deitada ? iw : ih) * 0.5
    porBracos(o, [0, 0], deitada ? [[-iw - 2, 0], [iw + 2, 0]] : [[0, -ih - 2], [0, ih + 2]], moldura * 0.5, 12)
    for (const lado of [-1, 1]) porPistao(o, deitada ? lado * longe : 0, deitada ? 0 : lado * longe, Math.min(raio * 1.25, longe * 0.8), 20 + lado * 4)
  } else {
    porBracos(o, [0, 0], [[-iw - 2, 0], [iw + 2, 0], [0, -ih - 2], [0, ih + 2]], moldura * 0.6, 12)
    porPistao(o, 0, 0, raio, 20)
  }
  cena.partes.push(c.peca(caixa(-iw - 1, -ih - 1, iw + 1, ih + 1), metal(t.meio), { tabua: 0, bisel: 0, contorno: 0, metal: 0, semente: 30, textura: texDaMalha(o) }))
  if (comprida) {
    if (deitada) porTravessa(o, [0, -ih - 3], [0, ih + 3], moldura * 0.6, 34)
    else porTravessa(o, [-iw - 3, 0], [iw + 3, 0], moldura * 0.6, 34)
  }
  cena.partes.push(
    c.peca(quadroReto(hw, hh, iw, ih), metal(t.chapa), { tabua: 0, bisel: 1.9, contorno: 0.3, metal: BRILHO, semente: 40, textura: texDaMoldura(o, hw, hh, moldura, 4), projeta: { dist: 5, forca: 0.44, suave: 2 } }),
  )
  const naQuina = moldura * 0.52
  for (const [i, [sx, sy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) porPlaca(o, sx * (hw - naQuina), sy * (hh - naQuina), moldura * 0.42, 50 + i)
}

/** A plataforma de pé no chão: a sombra dela cai em volta e aparece pelos furos. */
function noChao(c: ContextoDoMovel, cena: Cena, reta: Reta): void {
  const { hw, hh } = reta
  const fora = caixa(-hw, -hh, hw, hh, CANTO)
  cena.sombras.push(contato(fora, 0.32), { forma: fora, z: ALTURA_DA_PLATAFORMA_DE_FERRO * c.g, forca: 0.32, suave: 3 })
  porPlataforma(oficinaDe(c, cena), reta, Math.min(MOLDURA, 2 * Math.min(hw, hh) * MOLDURA_NO_MAXIMO))
}

export const montarPlataformaDeFerro: MontarMovel = (c, cena) => {
  noChao(c, cena, { hw: c.hw, hh: c.hh, comprida: false })
}

/** Nunca mais larga que a metade do comprimento: numa pegada quadrada, ocupa a faixa do meio. */
export const plataformaComprida: MontarMovel = (c, cena) => {
  const [hw, hh] = c.w >= c.h ? [c.hw, Math.min(c.hh, c.hw / 2)] : [Math.min(c.hw, c.hh / 2), c.hh]
  noChao(c, cena, { hw, hh, comprida: true })
}

// ---------- a redonda ----------

/** Os dentes da beira: um a cada tanto, com este fundo, em px. */
const PASSO_DO_DENTE = 19
const DENTE = 5
const VOLTA = Math.PI * 2

/**
 * O aro com dentes na beira, do furo de raio `dentro` até a ponta do dente (sem `dentro`, o disco cheio). O dente tem o topo
 * chato e os lados tortos, como o de uma engrenagem. Uma conta só: o aro é a peça mais cara da redonda.
 */
function dentado(raio: number, dentro = -Infinity): Forma {
  const n = Math.round((VOLTA * raio) / PASSO_DO_DENTE)
  const pe = raio - DENTE
  return {
    b: [-raio, -raio, raio, raio],
    d(x, y) {
      const r = Math.sqrt(x * x + y * y)
      if (r < pe - 3) return Math.max(r - pe, dentro - r)
      if (r > raio + 3) return r - raio
      const f = (Math.atan2(y, x) / VOLTA) * n
      const daCrista = Math.abs(f - Math.round(f)) * 2
      return r - pe - DENTE * passoSuave(0.68, 0.42, daCrista)
    },
  }
}

export const plataformaRedonda: MontarMovel = (c, cena) => {
  const o = oficinaDe(c, cena)
  const { t, luz } = o
  const raio = Math.min(c.hw, c.hh)
  const moldura = Math.min(MOLDURA, 2 * raio * MOLDURA_NO_MAXIMO) * 0.92
  const pe = raio - DENTE
  const dentro = pe - moldura
  cena.sombras.push(contato(dentado(raio), 0.32), { forma: disco(0, 0, raio - 1.5), z: ALTURA_DA_PLATAFORMA_DE_FERRO * c.g, forca: 0.32, suave: 3 })
  porPistao(o, 0, 0, dentro * 0.62, 20)
  cena.partes.push(c.peca(disco(0, 0, dentro + 1), metal(t.meio), { tabua: 0, bisel: 0, contorno: 0, metal: 0, semente: 30, textura: texDaMalha(o) }))
  const larga = moldura * 0.62
  porVigasEmX(o, dentro + 3, larga, 34)
  const rebites = Math.round((VOLTA * (pe - moldura * 0.55)) / PASSO_DO_REBITE / 4) * 4
  const noMeio = pe - moldura * 0.55
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const r = Math.sqrt(x * x + y * y)
    const daBeira = pe - r
    grao(s, x, y, 7)
    dobras(s, t, daBeira, moldura, escala)
    // Quatro chapas em arco, emendadas entre as vigas.
    const emenda = Math.min(Math.abs(x), Math.abs(y))
    if (daBeira > BEIRA) fio(s, emenda, 0.55, t.fundo, 0.62, escala)
    enferrujar(s, x, y, ferrugemEm(x, y, 7, LIMIAR_DA_FERRUGEM - 0.3 * limitar01(1 - emenda / 16) - 0.14 * limitar01(1 - daBeira / 4)), 7)
    if (Math.abs(r - noMeio) > REBITE * 2.5) return
    const a = ((Math.floor((Math.atan2(y, x) / VOLTA) * rebites) + 0.5) / rebites) * VOLTA
    rebite(s, x - Math.cos(a) * noMeio, y - Math.sin(a) * noMeio, REBITE, luz, escala)
  }
  cena.partes.push(
    c.peca(dentado(raio, dentro), metal(t.chapa), { tabua: 0, bisel: 1.9, contorno: 0.3, metal: BRILHO, semente: 40, textura, projeta: { dist: 5, forca: 0.44, suave: 2 } }),
    c.peca(disco(0, 0, larga * 1.3), metal(t.chapa), { tabua: 0, bisel: 2, contorno: 0.3, metal: BRILHO, tom: 1.05, semente: 60, projeta: { dist: 3.4, forca: 0.42, suave: 1.4 } }),
  )
  porPlaca(o, 0, 0, larga * 0.86, 62)
}

// ---------- a abaixada ----------

/** O beiral do poço e o vão escuro em volta da plataforma, em px, numa pegada de quatro casas. */
const BEIRAL = 9
const VAO_DO_POCO = 11
/** Quanto a plataforma escurece lá embaixo. */
const NO_FUNDO = 0.22
/** As guias que correm no poço, duas de cada lado: a meia largura e o quanto entram na plataforma, em px. */
const GUIA = { meia: 7, entra: 5 } as const

export const plataformaAbaixada: MontarMovel = (c, cena) => {
  const o = oficinaDe(c, cena, NO_FUNDO)
  const { t } = o
  const k = Math.min(1, Math.min(c.w, c.h) / (3 * c.g))
  const [bw, bh] = [c.hw - BEIRAL * k, c.hh - BEIRAL * k]
  const [hw, hh] = [bw - VAO_DO_POCO * k, bh - VAO_DO_POCO * k]
  // O fundo do poço: o beiral e a plataforma fazem sombra nele, e a faixa de baixo à direita pega luz.
  cena.partes.push(c.peca(caixa(-bw - 1, -bh - 1, bw + 1, bh + 1), metal(t.fundo), { tabua: 0, bisel: 0, contorno: 0, metal: 0, tom: 1.12, semente: 10 }))
  porPlataforma(o, { hw, hh, comprida: false }, Math.min(MOLDURA, 2 * Math.min(hw, hh) * MOLDURA_NO_MAXIMO) * 0.92)
  // As guias: o que prende a plataforma à parede do poço e diz que ela corre para cima e para baixo.
  for (const lado of [-1, 1]) for (const alto of [-0.5, 0.5]) {
    const [x0, x1] = [lado * (hw - GUIA.entra * k), lado * (bw + 1)]
    const y = alto * hh
    cena.partes.push(
      c.peca(caixa(Math.min(x0, x1), y - GUIA.meia * k, Math.max(x0, x1), y + GUIA.meia * k, 1.2), metal(t.meio), { tabua: 0, bisel: 1.6, contorno: 0.32, metal: BRILHO, luz: -NO_FUNDO * 0.6, semente: 64 + lado + alto * 4, projeta: { dist: 4, forca: 0.4, suave: 1.6 } }),
    )
  }
  cena.sombras.push(contato(caixa(-c.hw, -c.hh, c.hw, c.hh, CANTO), 0.3))
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const daBeira = Math.min(c.hw - Math.abs(x), c.hh - Math.abs(y))
    grao(s, x, y, 9)
    fio(s, daBeira - BEIRAL * k * 0.5, 0.5, t.fundo, 0.5, escala)
    enferrujar(s, x, y, ferrugemEm(x, y, 9, LIMIAR_DA_FERRUGEM - 0.1), 9)
  }
  // A sombra do beiral cai funda na plataforma: é ela que diz que o piso está lá embaixo.
  cena.partes.push(c.peca(quadroReto(c.hw, c.hh, bw, bh), metal(t.luz), { tabua: 0, bisel: 1.8, contorno: 0.3, metal: BRILHO, tom: 0.86, semente: 70, textura, projeta: { dist: 27, forca: 0.5, suave: 5 } }))
}

/**
 * O PINTOR DO TERRENO (P57, P66): o que há em volta da cidade no azulejo. A neve, a mata, o pântano e a terra seca são de `pintorDoCampo.ts`; daqui para baixo, o deserto e a areia de ferro. No andar 'terreno', embaixo de todo o chão, as dunas, os
 * oásis, as poças, as crateras e a margem do canal; no do quintal, a areia que entra na cidade, os montes no pé do muro e os espinhos; no dos
 * telhados, o pó e a ferrugem. Na grama nada daqui roda.
 */
import { DIRECAO_DA_SOMBRA } from '../../../lib/sombra'
import { pieceDistance } from '../../../lib/floorSdf'
import type { FloorPiece } from '../../../types/map'
import type { AreiaVista, CampoVisto, QualAreia } from '../../../types/mapa/terrenoDaCidade'
import { lerBlocoDoQuintal, type ChaoDaAreia, type PecaDoQuintal } from '../../../regras/cidade/blocoDoQuintal'
import { Blocos, caixaDosPontos, cantosDoRetangulo, comprimento, dentroDoContorno, distanciaAoTrecho, entre, mistura, sorte, suave, type Caixa, type Cantos, type Ponto } from '../../../regras/cidade/contas'
import { ALCANCE_DO_IMA, type Ima } from '../../../regras/cidade/emVolta/magnetismo'
import { lerMolhado } from '../../../regras/cidade/emVolta/molhado'
import { criarCampoDaAreia, lerCampoDaAreia, type CampoDaAreia } from '../../../regras/cidade/emVolta/relevoDaAreia'
import type { Cor } from '../../../regras/cidade/estilo'
import { cantosDoCorpo } from '../../../regras/cidade/imperio/corpos'
import { partesDePe } from '../../../regras/cidade/imperio/obrasDePe'
import { ruido } from '../../../regras/cidade/mar/curvas'
import { TORRE, cantosDoLugar, lugarDaPeca } from '../../../regras/cidade/modelos'
import type { Azulejo, CenaDoPintor } from '../pintor'
import type { FerramentasDoPintor } from '../pintorDaMuralha'
import { criarPintorDoCampo, type TrechoDaRua } from './pintorDoCampo'
import { FERRUGEM, FERRUGEM_FUNDA, TINTAS_DA_AREIA, criarPintorDaAreia } from './pintorDaAreia'

/** Onde o terreno está. */
interface LugarDoTerreno {
  /** Para onde o vento da cena sopra. */
  readonly vento: Ponto
  /** O mapa, em casas da grade da cidade. */
  readonly lados: Ponto
  readonly grade: number
  /** As peças de areia do mapa e os buracos do chão, em px dele: fora delas não se pinta. */
  readonly pecas: readonly FloorPiece[]
}

type AreiaNoPintor = AreiaVista & LugarDoTerreno
type CampoNoPintor = CampoVisto & LugarDoTerreno
/** O terreno de uma cena do pintor. */
export type TerrenoNoPintor = AreiaNoPintor | CampoNoPintor
const ehDeCampo = (t: TerrenoNoPintor): t is CampoNoPintor => t.qual !== 'deserto' && t.qual !== 'ferro'

type ObjetoDoQuintal = Extract<PecaDoQuintal, { tipo: 'objeto' }>

/** De 0 a 1, quanto se anda ali. */
type PisadaEm = (x: number, y: number) => number

export interface PintorDoTerreno {
  trocar: (cena: CenaDoPintor) => void
  /** O andar de baixo: `false` = não há terreno aqui. `pisadaNaAreia`: a conta de quanto se anda na areia; os campos não a pedem. */
  pintarChao: (T: Azulejo, pisadaNaAreia: () => PisadaEm) => boolean
  /** Depois de cada peça do quintal: os espinhos, e a areia que cobre metade do que está caído. */
  naPeca: (T: Azulejo, e: ObjetoDoQuintal) => void
  /** A areia que o vento pôs na cidade, por cima da rua e embaixo de quem anda. */
  invadir: (T: Azulejo) => void
  /** A cor da rua de terra ou de cascalho neste chão: na areia de ferro ela é cinza e ferrugem, e não cor de barro. */
  daTerraDaRua: (chao: string, r: number, g: number, b: number) => Cor
  /** O pó nos telhados da borda. */
  porCima: (T: Azulejo) => void
  /** O muro depois de pintado: na areia de ferro a ferrugem escorre nele, no deserto o pó assenta. `s` corre ao longo da parede; `dentro`, da beira para o meio. */
  manchar: (q: number, x: number, y: number, s: number, dentro: number) => void
}

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** A areia solta que entra na cidade: a do sol e a do pé do monte. */
const SOLTA: Readonly<Record<QualAreia, readonly [clara: Cor, escura: Cor]>> = { deserto: [[226, 192, 143], [176, 136, 98]], ferro: [[74, 73, 79], [36, 35, 42]] }
const AGUA: Readonly<Record<QualAreia, readonly [rasa: Cor, funda: Cor]>> = { deserto: [[74, 132, 128], [38, 86, 92]], ferro: [[150, 78, 44], [74, 38, 30]] }
const HORTAS: readonly (readonly [Cor, Cor])[] = [[[132, 158, 92], [104, 112, 70]], [[112, 146, 86], [96, 96, 64]], [[158, 162, 96], [122, 108, 70]]]
const SOMBRA_NO_FERRO: Cor = [15, 14, 19]
/** Até onde a margem verde do canal conta, em casas. */
const MARGEM_VERDE = 14
/** A areia para a esta distância do mar, em casas: a beira é da praia. Na moldura do mapa, a esta outra. */
const [ATE_O_MAR, NA_MOLDURA] = [2.5, 1.5]
const SEM_AREIA: { readonly qual?: QualAreia; readonly invade: number; readonly ferrugem?: number } = { invade: 0 }
/** Até aqui, em volta da cidade, o campo é batido por quem passa. */
const PISADA_NO_CAMPO = 5
/** O que o tempo já cobriu pela metade. */
const MEIO_ENTERRADO = /^(ossada|sucata|placa|chapa|engrenagem|torreEmRuina|muroEmRuina)/
const COM_CHAO: ReadonlySet<ChaoDaAreia['qual']> = new Set(['oasis', 'poca', 'cratera'])
/** De quantos em quantos pixels se pergunta se a peça de areia está inteira ali. */
const CASA_DO_CORTE = 16
/** Quanto a areia passa da beira da peça dela, em casas: a emenda com o chão de baixo não aparece. */
const FOLGA_DO_CORTE = 0.02

interface TrechoDoMuro {
  readonly a: Ponto
  readonly b: Ponto
  readonly r: number
}

interface CenaDoTerreno<T extends TerrenoNoPintor> {
  readonly t: T
  readonly campo: CampoDaAreia
  readonly noChao: Blocos<ChaoDaAreia>
  readonly imas: Blocos<Ima>
  readonly muros: Blocos<TrechoDoMuro>
  readonly torres: Blocos<Ponto>
  readonly casas: Blocos<Cantos>
  /** O piso dos prédios da capital e das salas: a areia da rua não entra. */
  readonly pisosDeDentro: Blocos<readonly Ponto[]>
  /** Quanto falta para o canal; `null` = não há. */
  readonly canal: Blocos<TrechoDoMuro> | null
  /** De 0 a 1, o mar em cada ponto; `null` = não há. */
  readonly mar: ((x: number, y: number) => number) | null
}
type CenaDaAreia = CenaDoTerreno<AreiaNoPintor>
type CenaDoCampo = CenaDoTerreno<CampoNoPintor> & { readonly ruas: Blocos<TrechoDaRua> }

const OITO_LADOS: readonly Ponto[] = Array.from({ length: 8 }, (_, k): Ponto => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)])
/** Há mar aqui ou a até `r` casas daqui? */
const juntoDoMar = (mar: NonNullable<CenaDaAreia['mar']>, x: number, y: number, r: number): boolean => mar(x, y) > 0.5 || OITO_LADOS.some(([dx, dy]) => mar(x + dx * r, y + dy * r) > 0.5)

const comFolga = (x: number, y: number, r: number): Caixa => [x - r, y - r, x + r, y + r]
const TERRA_DE_FERRO: Cor = [0.9, 0.76, 0.7]

/** A cor misturada, a cada três números. */
const entreCores = (a: Cor, b: Cor, t: number): Cor => [mistura(a[0], b[0], t), mistura(a[1], b[1], t), mistura(a[2], b[2], t)]

function lerACena<T extends TerrenoNoPintor>(cena: CenaDoPintor, t: T): CenaDoTerreno<T> {
  const [largura, altura] = t.lados
  const noChao = new Blocos<ChaoDaAreia>(32)
  const imas = new Blocos<Ima>(32)
  const muros = new Blocos<TrechoDoMuro>(16)
  const torres = new Blocos<Ponto>(16)
  const casas = new Blocos<Cantos>(16)
  const pisosDeDentro = new Blocos<readonly Ponto[]>(16)
  const cobertos = partesDePe(cena.pilhas ?? [], []).flatMap(({ feitio, contorno }) => (feitio === 'predio' ? [contorno] : []))
  for (const contorno of [...cobertos, ...(cena.salas ?? [])]) pisosDeDentro.por(caixaDosPontos(contorno, 0), contorno)
  const linhas: (readonly [readonly Ponto[], number])[] = [...cena.ruas, ...(cena.obras ?? [])].map((r) => [r.linha, r.largura / 2])
  const soltos: (readonly [readonly Ponto[], number])[] = []
  const contornos: (readonly Ponto[])[] = (cena.pilhas ?? []).map((p) => cantosDoCorpo(p[0]))
  for (const [x, y, giro, modelo] of cena.casas) {
    const cantos = cantosDoLugar({ x, y, giro, modelo })
    contornos.push(cantos)
    casas.por(caixaDosPontos(cantos, 4), cantos)
  }
  for (const peca of cena.muro ?? []) {
    const [tipo, x, y, giro, comprido, largo] = peca
    contornos.push(cantosDoLugar(lugarDaPeca(peca)))
    if (tipo === TORRE) torres.por(comFolga(x, y, 3), [x, y])
    const meio = Math.max(0, comprido - (tipo === TORRE ? comprido : 0)) / 2
    const [a, b]: readonly [Ponto, Ponto] = [[x - Math.cos(giro) * meio, y - Math.sin(giro) * meio], [x + Math.cos(giro) * meio, y + Math.sin(giro) * meio]]
    muros.por(caixaDosPontos([a, b], largo / 2 + 4), { a, b, r: largo / 2 })
  }
  for (const bloco of cena.quintal) for (const p of lerBlocoDoQuintal(bloco)) {
    if (p.tipo === 'piso') contornos.push(cantosDoRetangulo(p.x, p.y, p.giro, p.w, p.d))
    else if (p.tipo === 'daAreia') {
      noChao.por(comFolga(p.x, p.y, Math.max(p.frente, p.fundo) * 1.3), p)
      if (COM_CHAO.has(p.qual)) soltos.push([[[p.x, p.y], [p.x, p.y]], p.frente])
    } else if (p.tipo === 'objeto' && p.peca.startsWith('ima')) imas.por(comFolga(p.x, p.y, ALCANCE_DO_IMA), { x: p.x, y: p.y, giro: p.giro + (p.peca.endsWith('90') ? Math.PI / 2 : 0) })
  }
  const canais = 'doce' in t ? (cena.obras ?? []).filter((o) => o.tipo === 'canal') : []
  const canal = new Blocos<TrechoDoMuro>(32)
  for (const { linha, largura: larga } of canais) for (let i = 1; i < linha.length; i += 1) canal.por(caixaDosPontos([linha[i - 1], linha[i]], larga / 2 + MARGEM_VERDE), { a: linha[i - 1], b: linha[i], r: larga / 2 })
  const mar = cena.molhado === undefined ? null : lerMolhado(cena.molhado, t.lados)
  // O mar conta como cidade: a duna acaba antes da praia, e o vento não acha rua para invadir na água. O canal, não: a duna chega à margem dele.
  const mais = mar === null || (cena.obras ?? []).some((o) => o.tipo === 'canal') ? null : (x: number, y: number): boolean => juntoDoMar(mar, x, y, ATE_O_MAR)
  return { t, campo: criarCampoDaAreia(largura, altura, { linhas, contornos, soltos, mais }), noChao, imas, muros, torres, casas, pisosDeDentro, canal: canais.length === 0 ? null : canal, mar }
}

function asRuas({ ruas }: CenaDoPintor): Blocos<TrechoDaRua> {
  const trechos = new Blocos<TrechoDaRua>(16)
  for (const { linha, largura } of ruas) for (let i = 1; i < linha.length; i += 1) trechos.por(caixaDosPontos([linha[i - 1], linha[i]], largura / 2 + 1), { a: linha[i - 1], b: linha[i], r: largura / 2 })
  return trechos
}

/** `cor` já vem vezes a opacidade (`alfa`, de 0 a 1), como em todo o pintor. */
export function criarPintorDoTerreno({ cor, alfa, lado: S, cadaPixel, desenharPeca }: Pick<FerramentasDoPintor, 'lado' | 'cadaPixel' | 'desenharPeca'> & { readonly cor: Float32Array; readonly alfa: Float32Array }): PintorDoTerreno {
  const areia = criarPintorDaAreia(cor, S)
  const daBeira = new Float32Array(S * S)
  let pedida: CenaDoPintor | null = null
  let daAreia: CenaDaAreia | null = null
  let doCampo: CenaDoCampo | null = null

  /** A conta da cena só se faz quando o primeiro azulejo com areia é pedido: cada worker pinta só alguns andares. */
  function lerOTerreno(): void {
    const t = pedida?.terreno
    if (pedida === null || t === undefined || daAreia !== null || doCampo !== null) return
    if (ehDeCampo(t)) doCampo = { ...lerACena(pedida, t), ruas: asRuas(pedida) }
    else {
      daAreia = lerACena(pedida, t)
      areia.trocar(t, t.vento, daAreia.campo, pedida.estica ?? 1)
    }
  }
  /** `null` = não há areia: é grama, ou um dos campos. */
  function aCena(): CenaDaAreia | null {
    lerOTerreno()
    return daAreia
  }
  function oCampo(): CenaDoCampo | null {
    lerOTerreno()
    return doCampo
  }

  /** Cobre com a tinta, somando opacidade. */
  function pintar(q: number, tinta: Cor, a: number, f = 1): void {
    const o = q * 3
    cor[o] = cor[o] * (1 - a) + tinta[0] * f * a
    cor[o + 1] = cor[o + 1] * (1 - a) + tinta[1] * f * a
    cor[o + 2] = cor[o + 2] * (1 - a) + tinta[2] * f * a
    alfa[q] += (1 - alfa[q]) * a
  }

  const campos = criarPintorDoCampo({ cor, alfa, lado: S, cadaPixel, pintar })

  const cadaPonto = (T: Azulejo, f: (q: number, x: number, y: number) => void): void => {
    for (let py = 0, q = 0; py < S; py += 1) for (let px = 0; px < S; px += 1, q += 1) f(q, T.x0 + (px + 0.5) * T.passo, T.y0 + (py + 0.5) * T.passo)
  }

  function pintarChao(T: Azulejo, pisadaNaAreia: () => PisadaEm): boolean {
    const noCampo = oCampo()
    const cena = noCampo ?? aCena()
    if (cena === null || T.x0 >= cena.t.lados[0] || T.y0 >= cena.t.lados[1] || T.caixa[2] <= 0 || T.caixa[3] <= 0) return false
    if (noCampo === null) return pintarAreia(T, pisadaNaAreia())
    campos.pintarChao(T, noCampo.t, (x, y) => 1 - suave(0, PISADA_NO_CAMPO, lerCampoDaAreia(noCampo.campo, 'longe', x, y)))
    alfa.fill(1)
    return recortar(T, noCampo.t)
  }

  function pintarAreia(T: Azulejo, pisada: PisadaEm): boolean {
    const cena = aCena()
    if (cena === null) return false
    const { t, noChao, imas } = cena
    areia.pintar(T, pisada, imas.perto(T.caixa))
    alfa.fill(1)
    if (cena.canal !== null) margemDoCanal(T, cena.canal, t)
    for (const e of [...noChao.perto(T.caixa)].sort((a, b) => a.y - b.y || a.x - b.x)) {
      if (e.qual === 'cratera') cratera(T, e, t.ferrugem ?? 0)
      else if (e.qual === 'trilha') trilha(T, e)
      else if (e.qual === 'leira') leira(T, e)
      else olhoDagua(T, e, t.qual)
    }
    return recortar(T, t)
  }

  /** Só na peça de areia do mapa: fora dela, e no buraco, o azulejo fica transparente. */
  function recortar(T: Azulejo, { grade, pecas }: LugarDoTerreno): boolean {
    const longe = (x: number, y: number): number => {
      let d = Infinity
      let buraco = -Infinity
      for (const p of pecas) {
        const v = pieceDistance(p, x * grade, y * grade, grade) / grade
        if (p.op === 'subtract') buraco = Math.max(buraco, -v)
        else d = Math.min(d, v)
      }
      return Math.max(d, buraco) - FOLGA_DO_CORTE
    }
    const canto = CASA_DO_CORTE * T.passo * Math.SQRT1_2
    let tem = false
    for (let j = 0; j < S; j += CASA_DO_CORTE) for (let i = 0; i < S; i += CASA_DO_CORTE) {
      const d = longe(T.x0 + (i + CASA_DO_CORTE / 2) * T.passo, T.y0 + (j + CASA_DO_CORTE / 2) * T.passo)
      if (d < -canto) {
        tem = true
        continue
      }
      for (let y = j; y < j + CASA_DO_CORTE; y += 1) for (let x = i; x < i + CASA_DO_CORTE; x += 1) {
        const a = d > canto ? 0 : entre(0.5 - longe(T.x0 + (x + 0.5) * T.passo, T.y0 + (y + 0.5) * T.passo) / T.passo, 0, 1)
        if (a > 0) tem = true
        const q = y * S + x
        alfa[q] = a
        for (let k = q * 3; k < q * 3 + 3; k += 1) cor[k] *= a
      }
    }
    return tem
  }

  // ---------------------------------------------------------------- o chão do campo

  /** Água, areia molhada e o que cresce em volta: capim no deserto, crosta de ferrugem no ferro. */
  function olhoDagua(T: Azulejo, e: ChaoDaAreia, qual: QualAreia): void {
    const deFerro = e.qual === 'poca'
    const [raso, fundo] = AGUA[qual]
    const semente = e.jeito * 0.37
    const raio = e.frente
    cadaPixel(T, comFolga(e.x, e.y, raio * 1.25), (q, x, y) => {
      const [dx, dy] = [x - e.x, y - e.y]
      const r = comprimento(dx, dy)
      // A margem é torta e tem um braço ou dois: nunca uma moeda.
      const torto = ruido(dx * 0.22 + semente, dy * 0.22 + semente) * 0.75 + ruido(dx * 0.7 + semente, dy * 0.7) * 0.25
      const d = r / raio + torto * 0.55
      const fino = ruido(x * 5, y * 5) * 0.1 + ruido(x * 1.7, y * 1.7) * 0.12
      const agua = deFerro ? 0.6 : 0.4
      if (d > 1.1) return
      if (!deFerro) {
        const capim = 1 - suave(0.62, 1.02, d + ruido(x * 0.9, y * 0.9) * 0.55 + fino)
        pintar(q, entreCores([110, 134, 74], [142, 152, 88], ruido(x * 0.5, y * 0.5) + 0.5), capim * 0.9, 1 + ruido(x * 9, y * 9) * 0.22 + fino * 0.5)
      } else {
        // Anéis de crosta: cada seca deixou o seu, do laranja para o escuro.
        const anel = entre(0.45 + Math.sin(d * 26 + torto * 16) * 0.26 + ruido(x * 0.9, y * 0.9) * 0.9, 0, 1)
        pintar(q, entreCores(FERRUGEM_FUNDA, FERRUGEM, anel), (1 - suave(0.8, 1.06, d + fino)) * 0.92, 0.95 + fino * 1.6)
      }
      const molhada = 1 - suave(agua, agua + 0.13, d + fino * 0.4)
      if (molhada > 0) pintar(q, deFerro ? [70, 40, 34] : [136, 112, 78], molhada * 0.8)
      const nitido = Math.max(0.012, T.passo / raio)
      const cobre = 1 - suave(agua - nitido, agua + nitido, d)
      if (cobre <= 0) return
      pintar(q, entreCores(raso, fundo, suave(0, agua * 0.8, agua - d)), cobre, 1 + ruido(x * 1.1 + y * 0.5, y * 2.4) * 0.12)
      // O barranco sombreia a margem de cima; o céu brilha na de baixo.
      const lado = -(dx * SX + dy * SY) / (r === 0 ? 1 : r)
      const beira = suave(agua - 0.14, agua, d)
      if (lado > 0) pintar(q, [18, 22, 26], beira * lado * 0.45 * cobre)
      const brilho = suave(0.24, 0.4, ruido(x * 0.8 - y * 0.6, y * 1.9 + 7)) * (1 - beira)
      pintar(q, deFerro ? [232, 164, 112] : [206, 232, 226], brilho * 0.3 * cobre)
      // Película de metal boiando na poça.
      if (deFerro) pintar(q, [150, 156, 170], suave(0.2, 0.36, ruido(x * 0.45 + 90, y * 0.45 - x * 0.2)) * 0.34 * cobre)
    })
  }

  /** A cratera: beira erguida de escória, parede clara do lado de lá da luz e fundo de vidro escuro. */
  function cratera(T: Azulejo, e: ChaoDaAreia, ferrugem: number): void {
    const semente = e.jeito * 0.61
    cadaPixel(T, comFolga(e.x, e.y, e.frente * 1.2), (q, x, y) => {
      const [dx, dy] = [x - e.x, y - e.y]
      const r = Math.max(0.01, comprimento(dx, dy))
      const d = r / e.frente + ruido(dx * 0.35 + semente, dy * 0.35) * 0.26 + ruido(x * 1.6, y * 1.6) * 0.07
      if (d > 1.12) return
      const lado = (dx * SX + dy * SY) / r
      const raio = ruido(Math.atan2(dy, dx) * 5 + semente, 3) * 0.6
      const fora = suave(0.68, 0.8, d) * (1 - suave(0.86, 1.1, d + raio * 0.2))
      const parede = suave(0.3, 0.46, d) * (1 - suave(0.7, 0.78, d))
      const fundo = 1 - suave(0.34, 0.5, d)
      const grao = 1 + ruido(x * 6, y * 6) * 0.2 + ruido(x * 1.9, y * 1.9) * 0.18
      // Do lado da luz a beira brilha por fora e a parede de dentro fica na sombra; do outro, o contrário.
      if (fora > 0) pintar(q, lado < 0 ? [132, 130, 138] : [40, 38, 45], fora * Math.abs(lado) * 0.75, grao)
      if (parede > 0) pintar(q, lado > 0 ? [122, 116, 120] : [26, 25, 32], parede * (0.35 + Math.abs(lado) * 0.55), grao)
      if (fundo <= 0) return
      pintar(q, [44, 40, 47], fundo * 0.9, grao)
      const rachou = 1 - suave(0.02, 0.07, Math.abs(ruido(x * 0.55 + semente, y * 0.55)))
      pintar(q, FERRUGEM, fundo * rachou * (0.35 + ferrugem * 0.6), grao)
    })
  }

  /** Uma tira de horta, em leiras. De longe, um verde só. */
  function leira(T: Azulejo, e: ChaoDaAreia): void {
    const [co, si] = [Math.cos(e.giro), Math.sin(e.giro)]
    const [claro, escuro] = HORTAS[e.jeito % HORTAS.length]
    cadaPixel(T, caixaDosPontos(cantosDoRetangulo(e.x, e.y, e.giro, e.frente, e.fundo), 0.3), (q, x, y) => {
      const [u, v] = [(x - e.x) * co + (y - e.y) * si, (y - e.y) * co - (x - e.x) * si]
      const a = suave(-0.1, 0.14, Math.min(e.frente / 2 - Math.abs(u), e.fundo / 2 - Math.abs(v)) + ruido(x * 1.9, y * 1.9) * 0.24)
      if (a <= 0) return
      const sulco = mistura(0.5 + 0.5 * Math.cos(v * 15 + ruido(x, y)), 0.6, entre(T.passo * 7 - 0.4, 0, 1))
      pintar(q, entreCores(escuro, claro, sulco), a * 0.95, 1 + ruido(x * 7, y * 7) * 0.4 * entre(1.3 - T.passo * 8, 0, 1))
    })
  }

  /** A trilha: a areia batida por muitas patas, clara no meio e com pegadas soltas. */
  function trilha(T: Azulejo, e: ChaoDaAreia): void {
    const [mx, my] = [Math.cos(e.giro) * e.frente / 2, Math.sin(e.giro) * e.frente / 2]
    const [a, b]: readonly [Ponto, Ponto] = [[e.x - mx, e.y - my], [e.x + mx, e.y + my]]
    cadaPixel(T, caixaDosPontos([a, b], 1.6), (q, x, y) => {
      const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) + ruido(x * 0.8, y * 0.8) * 0.7
      if (d > 1.15) return
      pintar(q, [180, 144, 106], (1 - suave(0.35, 1.15, d)) * 0.42)
      if (T.passo > 0.1) return
      const [i, j] = [Math.floor(x * 1.9), Math.floor(y * 1.9)]
      if (sorte(701, i, j) > 0.5) return
      const [u, v] = [x * 1.9 - i - 0.3 - sorte(702, i, j) * 0.4, y * 1.9 - j - 0.3 - sorte(703, i, j) * 0.4]
      const p = comprimento(u, v)
      if (p < 0.24) pintar(q, u * SX + v * SY > 0.02 ? [232, 202, 154] : [140, 104, 76], (1 - p / 0.24) * 0.6)
    })
  }

  const ateOCanal = (perto: readonly TrechoDoMuro[], x: number, y: number): number => perto.reduce((menor, s) => Math.min(menor, distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r - 1.5), MARGEM_VERDE)

  /** O canal no deserto carrega uma faixa verde; na areia de ferro, uma de ferrugem. */
  function margemDoCanal(T: Azulejo, canal: Blocos<TrechoDoMuro>, { qual }: TerrenoNoPintor): void {
    const perto = canal.perto(T.caixa)
    if (perto.length === 0) return
    const deFerro = qual === 'ferro'
    cadaPonto(T, (q, x, y) => {
      const d = ateOCanal(perto, x, y)
      if (d > 11 || d < 0) return
      const v = ruido(x * 0.5, y * 0.5)
      const a = 1 - suave(4.4, 8.4, d + ruido(x * 0.16, y * 0.16) * 6 + v * 2.4 + ruido(x * 3, y * 3))
      if (a > 0) pintar(q, deFerro ? entreCores([96, 58, 46], [150, 86, 54], v + 0.5) : entreCores([112, 136, 76], [140, 150, 88], v + 0.5), a * (deFerro ? 0.62 : 0.84), 1 + ruido(x * 7, y * 7) * 0.2)
    })
  }

  // ---------------------------------------------------------------- a areia dentro da cidade

  function daTerraDaRua(chao: string, r: number, g: number, b: number): Cor {
    if (aCena()?.t.qual !== 'ferro' || (chao !== 'terra-batida' && chao !== 'cascalho')) return [r, g, b]
    const cinza = (r + g + b) / 3
    return entreCores([r, g, b], [cinza * TERRA_DE_FERRO[0], cinza * TERRA_DE_FERRO[1], cinza * TERRA_DE_FERRO[2]], 0.8)
  }

  /** O ponto está debaixo de um telhado que abre, ou numa sala? Medido só nos contornos que tocam o azulejo. */
  function embaixoDeTelhado(T: Azulejo, { pisosDeDentro }: CenaDaAreia): (x: number, y: number) => boolean {
    const daqui = [...pisosDeDentro.perto(T.caixa)]
    return (x, y) => daqui.some((contorno) => dentroDoContorno(contorno, x, y))
  }

  function invadir(T: Azulejo): void {
    const noCampo = oCampo()
    if (noCampo !== null) campos.naRua(T, noCampo.t, noCampo.ruas)
    const cena = aCena()
    if (cena === null) return
    const { t, campo, canal, mar } = cena
    engolirAsPontas(T, cena)
    if (t.invade <= 0) return
    const [clara, escura] = SOLTA[t.qual]
    const deBaixo = entreCores(clara, TINTAS_DA_AREIA[t.qual].base, 0.35)
    const [co, si] = areia.rumo()
    const ate = 9 + t.invade * 44
    const doCanal = canal?.perto(T.caixa) ?? []
    const dentroDeCasa = embaixoDeTelhado(T, cena)
    cadaPonto(T, (q, x, y) => {
      const f = lerCampoDaAreia(campo, 'fundo', x, y)
      // Além do mapa não há cidade para invadir, e a língua morre antes de chegar lá.
      const dentro = Math.min(x, y, t.lados[0] - x, t.lados[1] - y) / 6
      if (dentro <= 0 || f <= 0 || f > ate || (doCanal.length > 0 && ateOCanal(doCanal, x, y) < -0.4) || (mar !== null && mar(x, y) > 0.5)) return
      const [w, c] = [x * co + y * si, y * co - x * si]
      const lingua = ruido(w * 0.1, c * 0.42) * 1.1 + ruido(w * 0.34 + 9, c * 1.2) * 0.5 + ruido(x * 3.4, y * 3.4) * 0.16
      const a = suave(0.02, 0.42, lingua + 0.34 + t.invade * 0.3 - (f / ate) * 0.95) * Math.min(1, f / 3) * Math.min(1, dentro)
      if (a <= 0 || dentroDeCasa(x, y)) return
      // A beira de baixo da língua tem um fio de sombra: é o que lhe dá corpo.
      const onda = 1 + Math.sin(w * 11 + ruido(x, y) * 7) * 0.05 * entre(1.2 - T.passo * 9, 0, 1) + ruido(x * 8, y * 8) * 0.08
      pintar(q, entreCores(escura, deBaixo, suave(0.1, 0.5, a)), a * 0.78, onda)
    })
    encostar(T, cena)
  }

  /** Na moldura do mapa a rua acaba, e a areia passa por cima dela. */
  function engolirAsPontas(T: Azulejo, { t: { lados: [largura, altura], qual }, mar }: CenaDaAreia): void {
    if (Math.min(T.x0, T.y0, largura - T.x0 - S * T.passo, altura - T.y0 - S * T.passo) > 10) return
    const { base } = TINTAS_DA_AREIA[qual]
    cadaPonto(T, (q, x, y) => {
      const fora = Math.max(-x, -y, x - largura, y - altura)
      if (fora < -10 || alfa[q] === 0 || (mar !== null && juntoDoMar(mar, x, y, NA_MOLDURA))) return
      const some = suave(-4.5, 1, fora + ruido(x * 0.5, y * 0.5) * 6 + ruido(x * 2.6, y * 2.6) * 1.6)
      if (some > 0) pintar(q, base, some, 1 + ruido(x * 7, y * 7) * 0.1)
    })
  }

  /** O monte de areia no pé do muro e das casas de fora: alto do lado de onde o vento vem. */
  function encostar(T: Azulejo, cena: CenaDaAreia): void {
    if (T.passo > 0.5) return
    const { t, campo, muros, casas, mar } = cena
    const dentroDeCasa = embaixoDeTelhado(T, cena)
    const [clara, escura] = SOLTA[t.qual]
    const deBaixo = entreCores(clara, TINTAS_DA_AREIA[t.qual].base, 0.3)
    const [co, si] = areia.rumo()
    daBeira.fill(9)
    const alarga = 0.7 + t.invade * 2.6
    /** `lado`: 1 quando o vento bate de frente nesta parede, -1 quando ela está abrigada. */
    const medir = (q: number, d: number, lado: number): void => { if (d < daBeira[q]) daBeira[q] = d / (0.62 + (lado > 0 ? 0.38 : 0.3) * lado) }
    for (const { a, b, r } of muros.perto(T.caixa)) {
      const l = Math.max(0.01, comprimento(b[0] - a[0], b[1] - a[1]))
      const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
      cadaPixel(T, caixaDosPontos([a, b], r + alarga + 1), (q, x, y) => {
        const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) - r
        if (d >= -0.2 && d <= alarga + 1) medir(q, d, -(nx * co + ny * si) * Math.sign((x - a[0]) * nx + (y - a[1]) * ny))
      })
    }
    for (const [a, b, c, d] of casas.perto(T.caixa)) {
      const [mx, my] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]
      if (lerCampoDaAreia(campo, 'fundo', mx, my) > 12 + t.invade * 16) continue
      const [l, p] = [Math.max(0.01, comprimento(b[0] - a[0], b[1] - a[1])), Math.max(0.01, comprimento(d[0] - a[0], d[1] - a[1]))]
      const [ux, uy, vx, vy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (d[0] - a[0]) / p, (d[1] - a[1]) / p]
      cadaPixel(T, caixaDosPontos([a, b, c, d], alarga * 0.7), (q, x, y) => {
        const [u, v] = [(x - mx) * ux + (y - my) * uy, (x - mx) * vx + (y - my) * vy]
        const [du, dv] = [Math.abs(u) - l / 2, Math.abs(v) - p / 2]
        if (du < -0.4 && dv < -0.4) return
        const s = du > dv ? Math.sign(u) : Math.sign(v)
        medir(q, comprimento(Math.max(du, 0), Math.max(dv, 0)) * 1.5, -(du > dv ? ux * co + uy * si : vx * co + vy * si) * s)
      })
    }
    cadaPonto(T, (q, x, y) => {
      const d = daBeira[q]
      if (d >= 9 || (mar !== null && mar(x, y) > 0.5) || dentroDeCasa(x, y)) return
      // O monte vem em barrigas, não em rodapé.
      const larga = alarga * entre(0.55 + ruido(x * 0.16, y * 0.16) * 1.3 + ruido(x * 0.7, y * 0.7) * 0.5, 0, 1.4)
      const h = 1 - d / (larga + 0.001)
      if (h <= 0) return
      const luz = suave(0, 0.35, h) * (1 + ruido(x * 7, y * 7) * 0.1 + Math.sin(d * 15 + ruido(x, y) * 6) * 0.03)
      pintar(q, entreCores(escura, deBaixo, luz), suave(0, 0.3, h) * 0.92)
    })
  }

  function manchar(q: number, x: number, y: number, s: number, dentro: number): void {
    const { qual, invade, ferrugem = 0 } = aCena()?.t ?? SEM_AREIA
    if (qual === 'deserto') {
      const po = suave(0.05, 0.5, ruido(x * 0.6, y * 0.6) + ruido(x * 3, y * 3) * 0.3) * invade * 0.5
      if (po > 0) pintar(q, SOLTA.deserto[0], po * alfa[q])
      return
    }
    if (qual !== 'ferro' || ferrugem <= 0) return
    // Cada fio nasce na beira e desce até onde deu: uns curtos, uns longos, nenhum reto.
    const torto = s + ruido(x * 1.3, y * 1.3) * 0.5
    const desce = (ruido(torto * 1.9, 3) * 1.5 + ruido(torto * 0.4, 11) * 1.8 + ruido(torto * 6, 21) * 0.8 + ferrugem * 1.5 - 0.35) * 0.9
    const escorre = suave(-0.1, 0.7, desce - dentro + ruido(x * 5, y * 5) * 0.4) * (0.62 + ruido(x * 2.2, y * 2.2) * 0.6) * Math.min(0.85, ferrugem * 1.3)
    const o = q * 3
    // A cor já vem vezes a opacidade, e a luz que se lê dela também.
    const luz = (cor[o] + cor[o + 1] + cor[o + 2]) / 420
    for (let e = 0; e < 3; e += 1) cor[o + e] = mistura(cor[o + e] * mistura(1, 0.74, ferrugem), FERRUGEM[e] * luz, escorre)
  }

  function porCima(T: Azulejo): void {
    const noCampo = oCampo()
    if (noCampo !== null) campos.nosTelhados(T, noCampo.t, noCampo.casas)
    const cena = aCena()
    if (cena === null) return
    const { t, campo, torres, mar } = cena
    const deFerro = t.qual === 'ferro'
    if (t.invade > 0) {
      const [clara] = SOLTA[t.qual]
      const ate = 6 + t.invade * 30
      const { ferrugem = 0 } = t
      cadaPonto(T, (q, x, y) => {
        if (alfa[q] < 0.5) return
        const f = lerCampoDaAreia(campo, 'fundo', x, y)
        if (f < 1.5 || f > ate || (mar !== null && mar(x, y) > 0.5)) return
        const a = suave(0.05, 0.6, ruido(x * 0.33, y * 0.33) + ruido(x * 1.6, y * 1.6) * 0.5 + 0.3 - (f / ate) * 0.5) * (1 - f / ate) * 0.42 * (0.4 + t.invade)
        if (a > 0) pintar(q, clara, a)
        if (!deFerro) return
        const mancha = suave(0.16, 0.42, ruido(x * 0.8 + 50, y * 0.8) + ruido(x * 3.1, y * 3.1) * 0.4) * (1 - f / ate) * ferrugem * 0.55
        if (mancha > 0) pintar(q, FERRUGEM, mancha)
      })
    }
    // Na areia de ferro toda torre tem o para-raios dela.
    if (deFerro && T.passo < 0.35) for (const [x, y] of torres.perto(T.caixa)) desenharPeca(T, { peca: 'paraRaio', x, y, giro: 0, tam: 1.3 })
  }

  function naPeca(T: Azulejo, e: ObjetoDoQuintal): void {
    const cena = aCena()
    if (cena === null) return
    if (e.peca === 'puas') pintarPuas(T, e, cena.t)
    else if (MEIO_ENTERRADO.test(e.peca)) soterrar(T, e)
  }

  /** A areia que cobre metade do que está caído: a peça some ali, e aparece o chão de baixo. */
  function soterrar(T: Azulejo, e: ObjetoDoQuintal): void {
    const r = 3.2 * e.tam
    const [k, meio] = [sorte(712, Math.round(e.x), Math.round(e.y)) * 60, sorte(713, Math.round(e.x), Math.round(e.y))]
    const a0 = Math.atan2(SY, SX) + (meio - 0.5) * 2
    const [co, si] = [Math.cos(a0) / r, Math.sin(a0) / r]
    cadaPixel(T, comFolga(e.x, e.y, r), (q, x, y) => {
      const [dx, dy] = [x - e.x, y - e.y]
      const fica = 1 - suave(0.1, 0.3, (dx * co + dy * si) * 1.1 + ruido(x * 0.6 + k, y * 0.6) * 0.9 + ruido(x * 2.6, y * 2.6) * 0.22)
      if (fica >= 1) return
      alfa[q] *= fica
      for (let c = q * 3; c < q * 3 + 3; c += 1) cor[c] *= fica
    })
  }

  /** Um tufo de agulhas de ferro no pé de um arco: cone por cone, cada um com a sombra, a face clara e a ponta acesa. */
  function pintarPuas(T: Azulejo, e: ObjetoDoQuintal, { brilho = 0, ferrugem = 0 }: AreiaNoPintor): void {
    const q0 = (k: number): number => sorte(721, Math.round(e.x * 8), Math.round(e.y * 8), k)
    const n = T.passo > 0.12 ? 2 : 4 + Math.floor(q0(0) * 4)
    const agulhas = Array.from({ length: n }, (_, k) => {
      // A limalha aponta para os dois lados do arco; a maioria, para um só.
      const a = e.giro + (q0(k + 40) < 0.22 ? Math.PI : 0) + (q0(k + 1) - 0.5) * 0.8
      const l = mistura(0.7, 1.6, q0(k + 10) ** 1.4) * e.tam
      const [bx, by] = [e.x + (q0(k + 20) - 0.5) * 0.75 * e.tam, e.y + (q0(k + 30) - 0.5) * 0.6 * e.tam]
      return { bx, by, co: Math.cos(a), si: Math.sin(a), l, r: Math.max(T.passo * 0.6, (0.13 + q0(k + 50) * 0.09) * e.tam) }
    }).sort((a, b) => a.by - b.by)
    for (const { bx, by, co, si, l, r } of agulhas) {
      const [sx, sy] = [bx + co * l + SX * SOMBRA_DAS_PUAS * l, by + si * l + SY * SOMBRA_DAS_PUAS * l]
      cadaPixel(T, caixaDosPontos([[bx, by], [sx, sy]], r + 0.1), (q, x, y) => {
        const d = distanciaAoTrecho(x, y, bx, by, sx, sy)
        if (d < r * 1.6) pintar(q, SOMBRA_NO_FERRO, (1 - d / (r * 1.6)) * 0.6)
      })
    }
    // A face clara é a do lado da luz, que vem de cima e da esquerda.
    for (const { bx, by, co, si, l, r } of agulhas) {
      const lado = si * SX - co * SY > 0 ? -1 : 1
      cadaPixel(T, caixaDosPontos([[bx, by], [bx + co * l, by + si * l]], r + 0.06), (q, x, y) => {
        const [dx, dy] = [x - bx, y - by]
        const [u, v] = [dx * co + dy * si, (dy * co - dx * si) * lado]
        if (u < -r || u > l) return
        const t = Math.max(0, u / l)
        const larga = r * (1 - t) + T.passo * 0.3
        const fora = Math.abs(v) - larga
        if (fora > 0 || (u < 0 && comprimento(u, v) > r)) return
        const claro = suave(-0.2, 0.75, v / larga) * (0.6 + t * 0.4)
        const aceso = suave(0.55, 1, t) * 0.45 * brilho * 1.6 * (v > -larga * 0.3 ? 1 : 0.4)
        const gasto = (1 - suave(0, 0.42, t + ruido(x * 4, y * 4) * 0.4)) * ferrugem * 0.8
        const f = 0.5 + claro * 0.6
        const metal = entreCores([26, 27, 35], [128, 134, 150], claro)
        pintar(q, entreCores(entreCores(metal, [FERRUGEM[0] * f, FERRUGEM[1] * f, FERRUGEM[2] * f], gasto), [226, 232, 242], aceso), entre(-fora / (T.passo * 0.7), 0, 1))
      })
    }
  }

  return {
    trocar(cena) {
      pedida = cena
      daAreia = null
      doCampo = null
    },
    pintarChao, naPeca, invadir, daTerraDaRua, porCima, manchar,
  }
}

/** Quanto a sombra da agulha anda, em partes do comprimento dela. */
const SOMBRA_DAS_PUAS = 0.42

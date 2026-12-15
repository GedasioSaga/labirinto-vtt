/**
 * PARAPEITO COM AMEIAS (14/12/2026): o alto de uma muralha de pedra escura. Um muro grosso, com o pé mais aberto que o
 * alto (o TALUDE), e em cima dele as AMEIAS, os dentes de pedra com uma laje de capa, alternados com os vãos de onde
 * se atira. Visto de cima aparecem as capas (o mais claro), o peitoril dos vãos (mais baixo, com a sombra da ameia do
 * lado da luz) e, embaixo, a face de fora encurtada pelo talude; na 3/4 a mesma face aparece inteira, com as fiadas de
 * pedra, e as ameias recortam o céu.
 *
 * As duas vistas saem da PILHA DE FATIAS (`pilhaDeFatias.ts`): o perfil da 3/4 é `{ modo: 'derivado', espessura: 0 }`
 * e a altura do muro e das ameias está nas fatias, não no perfil. O objeto fica no próprio referencial, então nos
 * quatro giros da 3/4 aparece o lado certo (a face de fora, as costas lisas ou a ponta); só a luz lê o giro. De cada
 * fatia só se vê a faixa da frente: no giro 0 (o de toda vista de cima) ela é pintada só ali, e a pilha sai barata.
 *
 * A TRAVESSA manda nas medidas: tudo é fração da altura da pegada (uma casa no tamanho de partida), e o número de
 * ameias sai do comprimento, uma por travessa. As pontas param no meio de um vão, para dois parapeitos encostados
 * darem um vão inteiro. Material: `pedra` (a cor é escrita para a ardósia, `pedraDeMuralha.ts`).
 *
 * Versões em `versoes/parapeitoComAmeiasVersoes.ts`: o canto em L e o quebrado, montados com o `levantarMuralha` daqui.
 */
import { hash, type Rgb } from '../../ruido'
import { cadeia, caixa, dentroDe, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Sombra, type Textura } from './motor'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { alturas, naTela, noObjeto, novoFatiador, rumoDaSombra, type Fatiador } from './pilhaDeFatias'
import { quartosDoGiro } from './pipaDeitada'
import { sombraDoPrisma } from './muroEmRuina'
import { acharPedra, corNoMaterial, limitar, luzDaQuina, mancha, MEIA_JUNTA, PEDRA, pintarPedra, pisoDaCor, quebraEmPlanos, suave, tingir, tomNoMaterial, type Quebra, type TomDaPedra } from './pedraDeMuralha'

// ---------- as medidas, em travessas (a altura da pegada; 1 casa no tamanho de partida) ----------

/** As costas e a frente do alto do muro, e quanto o pé sai para a frente (o talude): a face que se vê de cima. */
export const COSTAS = -0.46
export const FRENTE = 0.215
export const TALUDE = 0.25
/** A altura do peitoril dos vãos, a de onde começa a laje de capa e a do alto das ameias. */
export const ALTO_DO_MURO = 0.5
const ALTO_DO_DENTE = 0.82
const ALTO_DA_CAPA = 0.9
/** Quanto a capa passa do dente e quanto o peitoril recua das costas dele. */
const ABA_DA_CAPA = 0.026
const RECUO_DO_PEITORIL = 0.03
/** A parte do passo que é ameia; o resto é vão, metade de cada lado. */
const PARTE_DA_AMEIA = 0.6
/** A emenda das duas fiadas de pedra da face do muro. */
const EMENDA_DAS_FIADAS = 0.235
/** O passo das pedras ao comprido em cada fiada da face e no peitoril. */
const PASSO_DA_FIADA_DE_BAIXO = 0.86
const PASSO_DA_FIADA_DE_CIMA = 0.7
const PASSO_DO_PEITORIL = 1.7

// ---------- medidas em px do protótipo ----------

/** Quanto cada fatia sobe em relação à de baixo, e o quanto dela se vê na 3/4 a mais que isso (o talude). */
const PASSO = 1.8
/** Na pedra quebrada as fatias são mais finas: a encosta dos planos não sai em degraus. */
const PASSO_DA_QUEBRA = 0.6
/** Na beira do muro quebrado, que tem degraus rasos. */
const PASSO_DA_BEIRA_QUEBRADA = 0.7
/** Na pedra solta, que é pequena e está torta. */
const PASSO_DA_PEDRA_SOLTA = 0.7
/** Quantos px a face com talude sai para fora a cada px que desce. */
const ABRE_POR_PX = TALUDE / ALTO_DA_CAPA
/** O canto gasto das pedras. */
const RAIO_DO_CANTO = 1.2
/** A faixa da frente de cada fatia que pode aparecer, com folga para a beira gasta. */
const FAIXA_A_VISTA = PASSO + 3.4
/** A beira da pedra é reta, com uma mordida de vez em quando: a partir deste ruído ela entra, até ~2,5 px. */
const CORTE_DA_MORDIDA = 0.22
const FUNDO_DA_MORDIDA = 8
/** Até onde a quina do lado clareia (à esquerda) ou escurece (à direita) a face. */
const QUINA_DO_LADO = 2.4
/** A junta mais perto que isto da ponta do muro não é desenhada: sobraria uma lasca de pedra. */
const PONTA_SEM_JUNTA = 8
/** A beira da ameia quebrada foge menos da régua: sem a capa por cima, a mordida de cada fatia aparecia. */
const GASTO_DA_QUEBRADA = 0.35
/** A sombra da ameia no peitoril: amostras no arrasto e borda. */
const AMOSTRAS_DA_SOMBRA = 4
const BORDA_DA_SOMBRA = 1.5
/** Quanto acima da pedra inteira fica o teto do relevo da quebra. */
export const TETO_DA_QUEBRA = 1.5
/** A sombra no chão não passa disto da emenda: ela escureceria o parapeito encostado. */
const FOLGA_NA_EMENDA = 1.5
const LONGE = 4096

// ---------- as cores (na ardósia) ----------

export interface TonsDaMuralha {
  readonly capa: TomDaPedra
  readonly peitoril: TomDaPedra
  readonly face: TomDaPedra
  readonly faceDaCapa: TomDaPedra
  readonly fratura: TomDaPedra
  readonly escuro: Rgb
}

/**
 * O alto mais claro que a face; o escuro das manchas puxa para o vinho, o claro para o azul frio. Em 15/12 tudo desceu
 * ~24% e perdeu um pouco do azul (o alto saía ~#626d82 e lia bloco azul-claro na lajota; a pedra das ameias da faixa 3
 * é ~#4b5468 no alto). A face desce menos: ela já encosta no piso de luz do motor (luminância linear 0,045), e abaixo
 * dele as juntas sumiriam no escuro levantado.
 */
const TONS: TonsDaMuralha = {
  capa: { meio: [0x47, 0x4f, 0x5e], claro: [0x66, 0x70, 0x7e], escuro: [0x39, 0x37, 0x46] },
  peitoril: { meio: [0x3b, 0x43, 0x50], claro: [0x50, 0x5a, 0x68], escuro: [0x32, 0x31, 0x3f] },
  face: { meio: [0x3d, 0x44, 0x51], claro: [0x50, 0x5a, 0x68], escuro: [0x3a, 0x35, 0x43] },
  faceDaCapa: { meio: [0x43, 0x4b, 0x58], claro: [0x5a, 0x63, 0x70], escuro: [0x3a, 0x37, 0x44] },
  fratura: { meio: [0x4c, 0x53, 0x62], claro: [0x66, 0x70, 0x7e], escuro: [0x3b, 0x3c, 0x4a] },
  escuro: [0x37, 0x39, 0x44],
}

export function tonsDaMuralha(pedra: MaterialDaPeca): TonsDaMuralha {
  const padrao = materialDaPeca('ardosia').rgb
  return {
    capa: tomNoMaterial(TONS.capa, pedra, padrao),
    peitoril: tomNoMaterial(TONS.peitoril, pedra, padrao),
    face: tomNoMaterial(TONS.face, pedra, padrao),
    faceDaCapa: tomNoMaterial(TONS.faceDaCapa, pedra, padrao),
    fratura: tomNoMaterial(TONS.fratura, pedra, padrao),
    escuro: pisoDaCor(corNoMaterial(TONS.escuro, pedra, padrao)),
  }
}

// ---------- a planta ----------

/**
 * Um corpo de pedra de planta retangular (um trecho do muro ou uma ameia): a planta no ALTO da muralha e quanto a face
 * da esquerda e a de baixo saem no chão (o talude), em px. `quebra` é o relevo do que sobrou, só no corpo lascado ou
 * arrancado.
 */
export interface Corpo {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
  readonly taludeX: number
  readonly taludeY: number
  readonly sal: number
  readonly quebra?: Quebra
  /** Quanto da quebra ainda está claro no ponto: 1 = acabou de partir, 0 = já tem o tom da face. Sem isto, toda clara. */
  readonly fresca?: (x: number, y: number) => number
}

export interface PlantaDaMuralha {
  /** A travessa em px: a régua de todas as medidas. */
  readonly k: number
  readonly muro: readonly Corpo[]
  readonly ameias: readonly Corpo[]
  /** A ameia mais perto do ponto. */
  qualAmeia(x: number, y: number): Corpo
  /** O trecho do muro cuja face aparece no ponto, no giro `q`. */
  qualMuro(x: number, y: number, q: number): Corpo
  /** Quantos px faltam até a ponta em que a peça emenda com outra: lá a beira fica reta. */
  ateAEmenda(x: number, y: number): number
  /** Até onde a sombra no chão pode ir. */
  readonly corteDaSombra: Caixa
  /** O ponto está num trecho que corre de pé na planta (o braço da esquerda do canto)? */
  dePe(x: number, y: number): boolean
  /** As pontas da face comprida, ao longo dela, para não sobrar lasca de pedra. */
  readonly pontas: readonly [number, number]
}

/** A distância com sinal até o corpo na altura `z` (px), com a aba da capa; `gasto` (0 a 1) é quanto a beira foge da régua. */
function distanciaDoCorpo(c: Corpo, z: number, alto: number, aba: number, gasto: number, x: number, y: number): number {
  const abre = 1 - z / alto
  const meioX = (c.x0 - c.taludeX * abre + c.x1) / 2
  const meioY = (c.y0 + c.y1 + c.taludeY * abre) / 2
  const qx = Math.abs(x - meioX) - (c.x1 - c.x0 + c.taludeX * abre) / 2 - aba + RAIO_DO_CANTO
  const qy = Math.abs(y - meioY) - (c.y1 + c.taludeY * abre - c.y0) / 2 - aba + RAIO_DO_CANTO
  let d = (qx > 0 && qy > 0 ? Math.sqrt(qx * qx + qy * qy) : qx > qy ? qx : qy) - RAIO_DO_CANTO
  // O gasto só perto da borda: longe dela ele não muda nada e custa caro.
  if (gasto > 0 && d > -3.5 && d < 1.5) {
    // Lido ao longo da beira mais perto: a mordida sempre sai dela, nunca abre um furo no meio da pedra.
    const deLado = qx > qy
    const beira = deLado ? (x < meioX ? 1.5 : 5.5) : y < meioY ? 9.5 : 13.5
    const n = ruido((deLado ? y : x) * 0.2 + c.sal * 3.1, beira + c.sal * 0.37 + z * 0.04)
    // No canto ela some: a mordida encostada nele deixava a ponta da pedra solta, como um chifre.
    const longeDoCanto = limitar((deLado ? qx - qy : qy - qx) / 6, 0, 1)
    d += (n > CORTE_DA_MORDIDA ? (n - CORTE_DA_MORDIDA) * FUNDO_DA_MORDIDA : n * 0.45) * gasto * longeDoCanto
  }
  if (c.quebra !== undefined) {
    const falta = (z - c.quebra.altura(x, y)) * 0.6
    if (falta > d) d = falta
  }
  return d
}

// ---------- as capas: o que muda de uma ameia para a outra ----------

/** O desenho da laje de capa de uma ameia: onde passam as juntas dela (a contar do meio) ou a rachadura. */
interface Laje {
  readonly meioX: number
  readonly meioY: number
  readonly meiaX: number
  readonly meiaY: number
  readonly tipo: number
  readonly corteX: number
  readonly corteY: number
  readonly luz: number
  readonly racha: Forma | null
  readonly sal: number
}

/** A rachadura fina que entra por um lado da laje e morre no meio dela: uma linha quebrada que quase não sai do rumo. */
function rachadura(a: Corpo): Forma {
  const [mx, my] = [(a.x1 - a.x0) / 2, (a.y1 - a.y0) / 2]
  const [cx, cy] = [(a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2]
  const daDireita = hash(a.sal, 21, 77) < 0.5 ? -1 : 1
  let x = cx + daDireita * mx
  let y = cy + (hash(a.sal, 22, 77) - 0.5) * my
  const rumo = (hash(a.sal, 43, 77) - 0.5) * 0.3
  const pontos: Ponto[] = [[x, y]]
  for (let i = 0; i < 6; i += 1) {
    x -= daDireita * mx * (0.16 + 0.12 * hash(a.sal, 23 + i, 77))
    y += my * (rumo + (hash(a.sal, 33 + i, 77) - 0.5) * 0.3)
    pontos.push([x, y])
  }
  return cadeia(pontos, 0)
}

function lajeDaAmeia(a: Corpo): Laje {
  const [meiaX, meiaY] = [(a.x1 - a.x0) / 2, (a.y1 - a.y0) / 2]
  // Ameias vizinhas nunca têm a mesma laje.
  const tipo = (Math.floor(a.sal / 7) * 3 + Math.floor(hash(a.sal, 9, 77) * 1.6)) % 4
  return {
    meioX: (a.x0 + a.x1) / 2,
    meioY: (a.y0 + a.y1) / 2,
    meiaX,
    meiaY,
    tipo,
    corteX: (hash(a.sal, 11, 77) - 0.5) * 0.9 * meiaX,
    corteY: (hash(a.sal, 13, 77) - 0.5) * 0.5 * meiaY,
    luz: (hash(a.sal, 2, 33) - 0.5) * 0.09,
    racha: tipo === 3 ? rachadura(a) : null,
    sal: a.sal,
  }
}

// ---------- a muralha ----------

/** As fiadas de pedra numa face: de que altura a que altura, o passo das pedras e a semente. */
interface Fiada {
  readonly de: number
  readonly ate: number
  readonly passo: number
  readonly sal: number
}

/** O que o quebrado recebe para pôr as pedras caídas na mesma pilha. */
export interface ObraDaMuralha {
  readonly f: Fatiador
  readonly q: number
  readonly k: number
  /** A altura do peitoril (px). */
  readonly zMuro: number
  readonly pedra: MaterialDaPeca
  readonly tons: TonsDaMuralha
}

const SEM_QUINA = { bisel: 0, contorno: 0 } as const

/**
 * A muralha inteira (o muro, as ameias e as capas) na pilha, com as sombras no chão. `fim` recebe o fatiador antes de
 * ele fechar: é onde o quebrado põe as pedras caídas.
 */
export function levantarMuralha(c: ContextoDoMovel, cena: Cena, planta: PlantaDaMuralha, fim?: (o: ObraDaMuralha) => void): void {
  const pedra = c.m.pedra
  const tons = tonsDaMuralha(pedra)
  const { k } = planta
  const f = novoFatiador(c.peca, cena, c.giro)
  const q = f.q
  cena.corDoPiso = tons.escuro
  const [zMuro, zDente, zCapa] = [k * ALTO_DO_MURO, k * ALTO_DO_DENTE, k * ALTO_DA_CAPA]
  const aba = k * ABA_DA_CAPA
  const [sombraX, sombraY] = rumoDaSombra(q)
  // Para que lado da tela vão o x e o y do objeto: 1 = para longe da luz (a direita ou embaixo).
  const sinalX = q === 0 || q === 1 ? 1 : -1
  const sinalY = q === 0 || q === 3 ? 1 : -1
  const lajes = new Map<Corpo, Laje>(planta.ameias.map((a) => [a, lajeDaAmeia(a)]))

  const distanciaDoMuro = (x: number, y: number, z: number): number => {
    const gasto = 0.5 * limitar(planta.ateAEmenda(x, y) / 8, 0, 1)
    let d = distanciaDoCorpo(planta.muro[0], z, zCapa, 0, gasto, x, y)
    for (let i = 1; i < planta.muro.length; i += 1) d = Math.min(d, distanciaDoCorpo(planta.muro[i], z, zCapa, 0, gasto, x, y))
    return d
  }

  /** Quanto da sombra das ameias cai no ponto do peitoril (0 a 1). */
  const sombraDasAmeias = (x: number, y: number): number => {
    let s = 0
    for (let j = 1; j <= AMOSTRAS_DA_SOMBRA && s < 1; j += 1) {
      const h = ((zCapa - zMuro) * j) / AMOSTRAS_DA_SOMBRA
      const px = x - sombraX * h
      const py = y - sombraY * h
      const a = planta.qualAmeia(px, py)
      // A ameia arrancada só faz sombra até onde sobrou pedra.
      if (a.quebra !== undefined && a.quebra.altura(px, py) < zMuro + h) continue
      s = Math.max(s, 0.5 - distanciaDoCorpo(a, zMuro, zCapa, 0, 0, px, py) / (2 * BORDA_DA_SOMBRA))
    }
    return s < 1 ? s : 1
  }

  /** A pedra que quebrou: em planos de quina viva, sem junta nem limo, clara só onde a quebra está fresca. */
  const pintarQuebra = (s: Float32Array, corpo: Corpo, quebra: Quebra, x: number, y: number): void => {
    const fresca = corpo.fresca === undefined ? 1 : corpo.fresca(x, y)
    pintarPedra(s, fresca < 1 ? tons.face : tons.fratura, mancha(x * 1.9, y * 1.9, 71) * 0.65)
    if (fresca > 0 && fresca < 1) tingir(s, tons.fratura.meio, fresca)
    s[3] += quebra.luz(x, y) * (0.55 + 0.45 * fresca) + 0.02 - 0.1 * (1 - fresca)
  }

  // ---- a face: as fiadas, as juntas desencontradas, a pedra acesa em cima à esquerda, a água que escorre ----
  const face = (z: number, tom: TomDaPedra, fiadas: readonly Fiada[], naAmeia: boolean): Textura => {
    const abre = 1 - z / zCapa
    return (_u, _v, x, y, _p, s) => {
      const corpo = naAmeia ? planta.qualAmeia(x, y) : planta.qualMuro(x, y, q)
      const oeste = x - corpo.x0 + corpo.taludeX * abre
      const leste = corpo.x1 - x
      const norte = y - corpo.y0
      const sul = corpo.y1 + corpo.taludeY * abre - y
      // Na tela: a distância até a beira de baixo (a face que se vê), até a da esquerda e a da direita, e o comprido.
      let perto = q === 0 ? sul : q === 1 ? leste : q === 2 ? norte : oeste
      const esquerda = q === 0 ? oeste : q === 1 ? sul : q === 2 ? leste : norte
      const direita = q === 0 ? leste : q === 1 ? norte : q === 2 ? oeste : sul
      let a = q === 0 ? x : q === 1 ? -y : q === 2 ? -x : y
      const abreNaEsquerda = (q === 0 ? corpo.taludeX : q === 1 ? corpo.taludeY : 0) > 0
      const abreNaDireita = (q === 2 ? corpo.taludeX : q === 3 ? corpo.taludeY : 0) > 0
      const abreNaFrente = (q === 0 ? corpo.taludeY : q === 3 ? corpo.taludeX : 0) > 0
      // A tira do talude que olha para o lado é lida pelo comprido dela. Na 3/4 cada fatia mostra um palmo da frente e
      // quase nada do lado, e a quina corta a fatia nessa proporção: cortada ao meio, ela saía em dentes de serra.
      const quina = (perto * ABRE_POR_PX) / (abreNaFrente ? 1 + ABRE_POR_PX : 1)
      const noLado = (abreNaEsquerda && esquerda < quina) || (abreNaDireita && direita < quina)
      if (noLado) {
        perto = Math.min(esquerda, direita)
        a = q === 0 ? y : q === 1 ? x : q === 2 ? -y : -x
      }
      const quebra = corpo.quebra
      if (quebra !== undefined && quebra.noAlto(x, y, z)) {
        pintarQuebra(s, corpo, quebra, x, y)
        return
      }
      // A altura contínua dentro da fatia: sem ela cada fatia da 3/4 saía como uma folha de papel.
      const rampa = noLado ? 1 / ABRE_POR_PX : abreNaFrente ? 1 / (1 + ABRE_POR_PX) : 1
      const zz = z + limitar(perto, 0, PASSO / rampa) * rampa
      const zw = naAmeia ? zz : zz + ruido(a * 0.07 + 3.1, noLado ? 9.7 : 1.7) * 1.7
      let fiada = fiadas[0]
      for (let i = 1; i < fiadas.length; i += 1) if (zw >= fiadas[i].de) fiada = fiadas[i]
      const aw = a + ruido(zz * 0.15 + fiada.sal * 5.3, a * 0.02) * 1.5
      let deTras = LONGE
      let daFrente = LONGE
      let numero = 0
      if (naAmeia) {
        // A ameia tem uma junta só, ou nenhuma, longe das quinas dela.
        const sorte = hash(corpo.sal, 5, 401)
        if (sorte > 0.4) {
          const corte = esquerda - (esquerda + direita) * (0.28 + 0.5 * (sorte - 0.4)) + (aw - a)
          numero = corte >= 0 ? 1 : 0
          if (corte >= 0) deTras = corte
          else daFrente = -corte
        }
      } else {
        acharPedra(aw, fiada.passo, fiada.sal + (noLado ? 40 : 0))
        numero = PEDRA[2]
        if (noLado || aw - PEDRA[0] > planta.pontas[0] + PONTA_SEM_JUNTA) deTras = PEDRA[0]
        if (noLado || aw + PEDRA[1] < planta.pontas[1] - PONTA_SEM_JUNTA) daFrente = PEDRA[1]
      }
      pintarPedra(s, tom, mancha(a, zz * 1.15 + fiada.sal * 37, naAmeia ? corpo.sal : 1) * 0.95)
      let luz = (hash(numero, fiada.sal, naAmeia ? corpo.sal : 32) - 0.5) * 0.16
      let junta = 0
      const deBaixo = zw - fiada.de
      const deCima = fiada.ate - zw
      // Na boca do vão a fiada de cima acaba na quina do peitoril, que pega luz; debaixo da ameia, numa junta.
      const naBoca = !naAmeia && fiada.ate >= zMuro && deCima < 3 && !debaixoDaAmeia(x, y)
      const l1 = luzDaQuina(deTras, 0.1)
      const l2 = luzDaQuina(daFrente, -0.07)
      const l3 = luzDaQuina(deBaixo, -0.09)
      const l4 = naBoca ? 0.2 * suave(2.8, 0.2, fiada.ate - zz) : luzDaQuina(deCima, 0.12)
      if (deTras < MEIA_JUNTA) junta = l1
      else luz += l1
      if (daFrente < MEIA_JUNTA) junta = Math.min(junta, l2)
      else luz += l2
      if (deBaixo < MEIA_JUNTA) junta = Math.min(junta, l3)
      else luz += l3
      if (!naBoca && deCima < MEIA_JUNTA) junta = Math.min(junta, l4)
      else luz += l4
      luz += junta - 0.07 + (0.16 * zz) / zCapa
      if (zz < 3.5) luz -= 0.13 * (1 - zz / 3.5)
      // Debaixo da capa, a sombra dela.
      if (naAmeia && zDente - zz < 5) luz -= 0.2 * (1 - Math.max(0, zDente - zz) / 5)
      // A água que desce da boca e das juntas: riscos largos, tortos e poucos.
      const agua = ruido(a * 0.16 + 11.3, zz * 0.03 + 4.1)
      if (agua > 0.2) luz -= (agua - 0.2) * (naAmeia ? 0.4 : 0.75)
      if (noLado) luz += 0.05
      else {
        const lado = esquerda < direita ? esquerda : direita
        if (lado < QUINA_DO_LADO) {
          const naEsquerda = esquerda < direita
          if (naEsquerda && abreNaEsquerda) luz += 0.12 * (1 - lado / QUINA_DO_LADO)
          else if (lado < 0.85) luz -= 0.2
          else luz += (naEsquerda ? 0.13 : -0.11) * (1 - (lado - 0.85) / (QUINA_DO_LADO - 0.85))
        }
      }
      s[3] += luz
    }
  }
  const debaixoDaAmeia = (x: number, y: number): boolean => {
    const a = planta.qualAmeia(x, y)
    return q % 2 === 0 ? x > a.x0 && x < a.x1 : y > a.y0 && y < a.y1
  }

  // ---- a capa: a laje do alto de cada ameia, com a junta dela e o gasto do tempo ----
  const alto: Textura = (_u, _v, x, y, _p, s) => {
    const a = lajes.get(planta.qualAmeia(x, y))
    if (a === undefined) return
    const lx = x - a.meioX
    const ly = y - a.meioY
    pintarPedra(s, tons.capa, mancha(x, y, a.sal + 3) * 1.05 + 0.06)
    // A laje é um nada abaulada: o lado da luz mais claro, o outro mais escuro.
    let luz = a.luz - 0.055 * ((sinalX * lx) / a.meiaX) - 0.045 * ((sinalY * ly) / a.meiaY)
    if (a.racha !== null) {
      const r = a.racha.d(x, y)
      if (r < 0.7) luz -= 0.26 * (1 - r / 0.7) * (0.45 + 0.55 * Math.min(1, Math.abs(lx) / a.meiaX))
      else if (r < 2 && a.racha.d(x + sinalX * 0.6, y + sinalY * 0.6) > r) luz += 0.07
    } else {
      const torto = ruido(x * 0.12 + a.sal, y * 0.12) * 1.5
      const emX = lx - a.corteX + torto
      const emY = ly - a.corteY + torto
      if (a.tipo !== 0) luz += luzDaQuina(emY < 0 ? -emY : emY, emY * sinalY > 0 ? 0.13 : -0.09)
      if (a.tipo === 0 || (a.tipo === 2 && emY > MEIA_JUNTA)) luz += luzDaQuina(emX < 0 ? -emX : emX, emX * sinalX > 0 ? 0.13 : -0.09)
    }
    s[3] += luz
  }

  // ---- o peitoril dos vãos: mais baixo, na sombra da ameia ----
  const peitoril: Textura = (_u, _v, x, y, _p, s) => {
    const dePe = planta.dePe(x, y)
    const aoLongo = dePe ? y : x
    pintarPedra(s, tons.peitoril, mancha(x, y, 23))
    const torto = ruido(aoLongo * 0.11 + 4.4, (dePe ? x : y) * 0.11) * 1.5
    acharPedra(aoLongo + torto, k * PASSO_DO_PEITORIL, 57)
    let luz = 0.03 + luzDaQuina(PEDRA[0], 0.09) + luzDaQuina(PEDRA[1], -0.07)
    const ameia = distanciaDoCorpo(planta.qualAmeia(x, y), zMuro, zCapa, 0, 0, x, y)
    if (ameia < 3.5) luz -= 0.17 * (1 - (ameia < 0 ? 0 : ameia) / 3.5)
    s[3] += luz - 0.36 * sombraDasAmeias(x, y)
  }

  // ---- as fatias ----
  const fiadasDoMuro: readonly Fiada[] = [
    { de: 0, ate: k * EMENDA_DAS_FIADAS, passo: k * PASSO_DA_FIADA_DE_BAIXO, sal: 11 },
    { de: k * EMENDA_DAS_FIADAS, ate: zMuro, passo: k * PASSO_DA_FIADA_DE_CIMA, sal: 12 },
  ]
  const fiadaDaAmeia: readonly Fiada[] = [{ de: zMuro, ate: zDente, passo: k, sal: 13 }]
  const fiadaDaCapa: readonly Fiada[] = [{ de: zDente, ate: zCapa + 0.6, passo: k, sal: 14 }]
  // A camada é a própria altura: na 3/4 o que está na frente num pixel é sempre o mais alto que cai nele.
  const fatia = (z: number, b: Caixa, d: Forma['d'], textura: Textura, quina: { readonly bisel: number; readonly contorno: number }): void => {
    f.fatia(z, z, { b, d }, pedra, { tabua: 0, ...quina, textura, semente: 1 })
  }
  /** A caixa dos corpos na altura `z`. */
  const caixaEm = (corpos: readonly Corpo[], z: number, folga: number): Caixa => {
    const abre = 1 - z / zCapa
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const a of corpos) {
      x0 = Math.min(x0, a.x0 - a.taludeX * abre - folga)
      y0 = Math.min(y0, a.y0 - folga)
      x1 = Math.max(x1, a.x1 + folga)
      y1 = Math.max(y1, a.y1 + a.taludeY * abre + folga)
    }
    return [x0, y0, x1, y1]
  }
  /** As faixas da fatia que podem aparecer: no giro 0, a da frente (e a do talude da esquerda); nos outros, tudo. */
  const faixas = (b: Caixa): readonly Caixa[] => {
    if (q !== 0) return [b]
    const daFrente: Caixa = [b[0], b[3] - FAIXA_A_VISTA - 1, b[2], b[3]]
    return planta.muro.some((m) => m.taludeX > 0) ? [daFrente, [b[0], b[1], b[0] + FAIXA_A_VISTA + 1, b[3]]] : [daFrente]
  }
  const inteiras = planta.ameias.filter((a) => a.quebra === undefined)
  const quebradas = planta.ameias.filter((a) => a.quebra !== undefined)

  const zs = alturas(0, zMuro, PASSO)
  zs.forEach((z, i) => {
    const d = (x: number, y: number): number => distanciaDoMuro(x, y, z)
    const b = caixaEm(planta.muro, z, 0.6)
    if (i === zs.length - 1) {
      fatia(z, b, d, peitoril, { bisel: 1.4, contorno: 0.26 })
      return
    }
    const textura = face(z, tons.face, fiadasDoMuro, false)
    for (const faixa of faixas(b)) fatia(z, faixa, d, textura, SEM_QUINA)
  })
  const daBeira = planta.muro[0].quebra
  if (daBeira !== undefined) {
    for (const z of alturas(0, zMuro, PASSO_DA_BEIRA_QUEBRADA).slice(0, -1)) {
      if (z < daBeira.maisBaixa - PASSO) continue
      const b = caixaEm(planta.muro, z, 0.6)
      const onde: Caixa = [Math.max(b[0], daBeira.onde[0]), b[1], Math.min(b[2], daBeira.onde[2]), b[3]]
      fatia(z, onde, (x, y) => distanciaDoMuro(x, y, z), face(z, tons.face, fiadasDoMuro, false), SEM_QUINA)
    }
  }
  const levantar = (de: number, ate: number, a: number, tom: TomDaPedra, fiadas: readonly Fiada[], ehACapa: boolean): void => {
    const lista = alturas(de, ate, PASSO).slice(1)
    lista.forEach((z, i) => {
      const noAlto = ehACapa && i === lista.length - 1
      const textura = noAlto ? alto : face(z, tom, fiadas, true)
      const quina = noAlto ? { bisel: 2.2, contorno: 0.3 } : SEM_QUINA
      if (inteiras.length > 0) {
        const b = caixaEm(inteiras, z, a + 0.6)
        const d = (x: number, y: number): number => {
          const qual = planta.qualAmeia(x, y)
          return qual.quebra === undefined ? distanciaDoCorpo(qual, z, zCapa, a, 1, x, y) : LONGE
        }
        // No canto as ameias não estão em fila: a faixa da frente de uma passa pelo meio da outra.
        const emFila = planta.muro.length === 1
        for (const faixa of noAlto || !emFila ? [b] : faixas(b)) fatia(z, faixa, d, textura, quina)
      }
    })
    if (quebradas.length === 0) return
    const finas = alturas(de, ate, PASSO_DA_QUEBRA).slice(1)
    finas.forEach((z, i) => {
      const noAlto = ehACapa && i === finas.length - 1
      const textura = noAlto ? alto : face(z, tom, fiadas, true)
      for (const qual of quebradas) {
        const quebra = qual.quebra
        if (quebra === undefined || z > quebra.maisAlta + PASSO) continue
        const b = caixaEm([qual], z, a + 0.6)
        const d = (x: number, y: number): number => distanciaDoCorpo(qual, z, zCapa, a, GASTO_DA_QUEBRADA, x, y)
        if (noAlto || q !== 0) {
          fatia(z, b, d, textura, noAlto ? { bisel: 2.2, contorno: 0.3 } : SEM_QUINA)
          continue
        }
        // De frente: a faixa da frente e, de onde a quebra começa para cima, o lugar dela.
        fatia(z, [b[0], b[3] - FAIXA_A_VISTA - 1, b[2], b[3]], d, textura, SEM_QUINA)
        if (z < quebra.maisBaixa - PASSO) continue
        fatia(z, [Math.max(b[0], quebra.onde[0]), Math.max(b[1], quebra.onde[1]), Math.min(b[2], quebra.onde[2]), Math.min(b[3], quebra.onde[3])], d, textura, SEM_QUINA)
      }
    })
  }
  levantar(zMuro, zDente, 0, tons.face, fiadaDaAmeia, false)
  levantar(zDente, zCapa, aba, tons.faceDaCapa, fiadaDaCapa, true)
  fim?.({ f, q, k, zMuro, pedra, tons })
  f.fechar()
  cena.sombras.push(...sombrasDaMuralha(planta, q, zMuro, zCapa))
}

// ---------- as pedras caídas ----------

/** A altura da aresta clara no alto da face da pedra solta, e a do escuro do encosto no pé dela (px). */
const ARESTA_DA_SOLTA = 1.4
const PE_DA_SOLTA = 2
/** Para onde o escuro do encosto da pedra solta se desloca (px): para baixo à direita, a sombra dela. */
const SOMBRA_DA_SOLTA: readonly [number, number] = [1.1, 0.85]
/** Quanto o lado do bloco escuro aparece embaixo à direita, por px de altura dele. */
const LADO_DA_ESCURA: readonly [number, number] = [0.22, 0.3]

/**
 * Uma pedra solta (o bloco caído, o cascalho) de planta `pontos`, deitada na altura `z0`, com `alto` px: a face lisa e
 * escura, com uma aresta clara só em cima, e o alto claro, um lado dele ainda fresco da quebra. Cada lado da pedra é um
 * plano só: a luz sai de para onde ele olha, que é a mesma em todas as fatias (medida pela distância até a quina, ela
 * mudava de fatia para fatia e a face saía em zigue-zague). Em volta do pé, o escuro do encosto, um nada para baixo à
 * direita (a sombra da própria pedra).
 *
 * ESCURA (15/12/2026, a crítica: os merlões caídos liam como papéis claros colados no muro): o bloco tombado mostra para
 * cima a face de fora, escura e gasta, com a quebra clara só num fio de uma beira; e um lado de pedra aparece embaixo à
 * direita, a espessura do bloco deitado torto, também de cima.
 */
export function pedraSolta(o: ObraDaMuralha, pontos: readonly Ponto[], z0: number, alto: number, sal: number, escura = false): void {
  const { f, q, pedra, tons } = o
  const forma = poligono(pontos)
  const ax = naTela(1, 0, q)[0]
  const bx = naTela(0, 1, q)[0]
  const paraODireito = noObjeto(0.8, 0, q)
  const [mx, my] = [(forma.b[0] + forma.b[2]) / 2, (forma.b[1] + forma.b[3]) / 2]
  const meio = Math.max(2, (forma.b[2] - forma.b[0]) / 2)
  const escuro: MaterialDaPeca = { classe: 'liso', rgb: tons.escuro }
  const base = { tabua: 0, semente: 3 }
  const [sx, sy] = SOMBRA_DA_SOLTA
  const crescida: Forma = { b: [forma.b[0] - 1.6 + sx, forma.b[1] - 1.6 + sy, forma.b[2] + 1.6 + sx, forma.b[3] + 1.6 + sy], d: (x, y) => forma.d(x - sx, y - sy) - 1.2 }
  f.fatia(z0 + 0.02, z0 + 0.02, crescida, escuro, { ...base, bisel: 0, contorno: 0, alfa: 0.5, suave: 2.4 })
  if (escura) {
    // A espessura do bloco deitado torto: o lado dele, escuro, saindo embaixo à direita do alto.
    const [lx, ly] = [alto * LADO_DA_ESCURA[0], alto * LADO_DA_ESCURA[1]]
    const lado: Forma = { b: [forma.b[0], forma.b[1], forma.b[2] + lx, forma.b[3] + ly], d: (x, y) => Math.min(forma.d(x, y), forma.d(x - lx, y - ly)) }
    const doLado: Textura = (_u, _v, x, y, _p, s) => {
      pintarPedra(s, tons.face, mancha(x * 1.4, y * 1.4, sal + 5) * 0.4 - 0.75)
      s[3] += -0.14
    }
    f.fatia(z0 + alto * 0.45, z0 + alto * 0.45, lado, pedra, { ...base, bisel: 0, contorno: 0.3, textura: doLado })
  }
  const zs = alturas(z0, z0 + alto, PASSO_DA_PEDRA_SOLTA).slice(1)
  zs.forEach((z, i) => {
    if (i === zs.length - 1) {
      const doAlto: Textura = escura
        ? (_u, _v, x, y, _p, s) => {
          // A face de fora virada para cima: escura, gasta, e a quebra clara só num fio da beira de cima, à esquerda.
          pintarPedra(s, tons.face, mancha(x * 1.3, y * 1.3, sal) * 0.5 - 0.45)
          tingir(s, tons.fratura.claro, 0.6 * suave(0.75, 0.95, -((x - mx) * 0.6 + (y - my) * 0.8) / meio + ruido(x * 0.3 + sal, y * 0.3) * 0.25))
          s[3] += ruido(x * 0.4 + sal, y * 0.4) * 0.08 - 0.04
        }
        : (_u, _v, x, y, _p, s) => {
          pintarPedra(s, tons.capa, mancha(x * 1.3, y * 1.3, sal) + 0.1)
          // O lado que se soltou do muro ainda está claro.
          tingir(s, tons.fratura.claro, 0.5 * suave(0.15, 0.4, (x - mx) / meio + ruido(x * 0.3 + sal, y * 0.3) * 0.8 - ((y - my) / meio) * 0.3))
          s[3] += ruido(x * 0.4 + sal, y * 0.4) * 0.1
        }
      f.fatia(z, z, forma, pedra, { ...base, bisel: 0, contorno: 0, textura: doAlto })
      return
    }
    const daFace: Textura = (_u, _v, x, y, _p, s) => {
      const a = ax * x + bx * y
      const zz = z + limitar(-forma.d(x, y), 0, PASSO_DA_PEDRA_SOLTA)
      pintarPedra(s, tons.face, mancha(a, zz, sal) * 0.45 - 0.3)
      // De -1 (o lado olha para a esquerda, a da luz) a 1 (para a direita).
      const olha = (forma.d(x + paraODireito[0], y + paraODireito[1]) - forma.d(x - paraODireito[0], y - paraODireito[1])) / 1.6
      let luz = -0.1 - 0.07 * olha
      if (zz - z0 < PE_DA_SOLTA) luz -= 0.08
      if (z0 + alto - zz < ARESTA_DA_SOLTA) {
        tingir(s, tons.capa.claro, 0.85)
        luz = 0.04
      }
      s[3] += luz
    }
    f.fatia(z, z, forma, pedra, { ...base, bisel: 0, contorno: 0, textura: daFace })
  })
}

// ---------- as sombras no chão ----------

function cortada(s: Sombra, corte: Caixa): Sombra {
  return { ...s, forma: dentroDe(s.forma, caixa(corte[0], corte[1], corte[2], corte[3])) }
}

/**
 * A sombra de cada trecho do muro e de cada ameia, cada uma da sua altura (no chão de trás do canto aparecem os
 * dentes), e o encosto do pé. O talude é mais aberto que a luz: na frente só o encosto escurece o chão.
 */
function sombrasDaMuralha(planta: PlantaDaMuralha, q: number, zMuro: number, zCapa: number): Sombra[] {
  const corte = planta.corteDaSombra
  const cantos = (c: Corpo): Ponto[] => [[c.x0, c.y0], [c.x1, c.y0], [c.x1, c.y1], [c.x0, c.y1]]
  const sombras: Sombra[] = []
  const [rx, ry] = noObjeto(2.2, 3.4, q)
  for (const c of planta.muro) {
    sombras.push(cortada(sombraDoPrisma(cantos(c), zMuro, q, 0.3, 2), corte))
    const pe = caixa(c.x0 - c.taludeX, c.y0, c.x1, c.y1 + c.taludeY, RAIO_DO_CANTO)
    const largo: Forma = { b: [pe.b[0] + rx, pe.b[1] + ry, pe.b[2] + rx, pe.b[3] + ry], d: (x, y) => pe.d(x - rx, y - ry) }
    sombras.push(cortada({ forma: largo, z: 0, forca: 0.3, suave: 3 }, corte), cortada(contato(pe, 0.4), corte))
  }
  for (const a of planta.ameias) if (a.quebra === undefined) sombras.push(cortada(sombraDoPrisma(cantos(a), zCapa, q, 0.28, 2.6), corte))
  return sombras
}

// ---------- o parapeito reto ----------

/** A ameia que perdeu um canto: qual delas (fração do comprimento) e o tamanho da lasca, em travessas. */
const ONDE_LASCOU = 0.62
const LASCA = 0.21
const FUNDO_DA_LASCA = 0.23

/** O canto lascado: um plano que desce da capa até a quina da frente à direita. */
function comCantoLascado(a: Corpo, k: number, q: number): Corpo {
  const zCapa = k * ALTO_DA_CAPA
  const onde: Caixa = [a.x1 - k * LASCA * 1.7, a.y1 - k * LASCA * 1.5, a.x1 + 3, a.y1 + k * TALUDE + 3]
  const altura = (x: number, y: number): number => {
    // Quanto o ponto entra na lasca, medido da linha que corta o canto (px).
    const entra = k * LASCA - ((a.x1 - x) * 0.62 + (a.y1 - y) * 0.78)
    return entra <= 0 ? Infinity : zCapa - 0.4 - (entra * FUNDO_DA_LASCA) / LASCA
  }
  return { ...a, quebra: quebraEmPlanos(onde, altura, zCapa + TETO_DA_QUEBRA, q, a.sal, k * 0.12) }
}

/** A planta do trecho reto de `w` px com a travessa `k`: uma ameia por travessa, as pontas no meio do vão. */
export function plantaReta(w: number, k: number, q: number, mexer?: (ameia: Corpo, i: number) => Corpo, quebraDoMuro?: Quebra): PlantaDaMuralha {
  const n = Math.max(1, Math.round(w / k))
  const passo = w / n
  const lascada = Math.min(n - 1, Math.floor(n * ONDE_LASCOU))
  const ameias: Corpo[] = []
  for (let i = 0; i < n; i += 1) {
    // Nenhuma ameia é igual à outra: a largura e o lugar fogem um pouco.
    const meia = (passo * PARTE_DA_AMEIA * (1 + 0.08 * (hash(i, 1, 211) - 0.5))) / 2
    const meio = -w / 2 + (i + 0.5) * passo + passo * 0.03 * (hash(i, 2, 211) - 0.5)
    const inteira: Corpo = { x0: meio - meia, x1: meio + meia, y0: k * COSTAS, y1: k * FRENTE, taludeX: 0, taludeY: k * TALUDE, sal: 300 + i * 7 }
    if (mexer !== undefined) ameias.push(mexer(inteira, i))
    else ameias.push(i === lascada ? comCantoLascado(inteira, k, q) : inteira)
  }
  const muro: Corpo = { x0: -w / 2, x1: w / 2, y0: k * (COSTAS + RECUO_DO_PEITORIL), y1: k * FRENTE, taludeX: 0, taludeY: k * TALUDE, sal: 200, quebra: quebraDoMuro }
  return {
    k,
    muro: [muro],
    ameias,
    qualAmeia: (x) => ameias[limitar(Math.floor((x + w / 2) / passo), 0, n - 1)],
    qualMuro: () => muro,
    ateAEmenda: (x) => w / 2 - Math.abs(x),
    corteDaSombra: [-w / 2 - FOLGA_NA_EMENDA, -LONGE, w / 2 + FOLGA_NA_EMENDA, LONGE],
    dePe: () => false,
    pontas: [-w / 2, w / 2],
  }
}

export const montarParapeitoComAmeias: MontarMovel = (c, cena) => {
  levantarMuralha(c, cena, plantaReta(c.w, c.h, quartosDoGiro(c.giro)))
}

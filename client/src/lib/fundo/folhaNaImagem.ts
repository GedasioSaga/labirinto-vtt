/**
 * A PORTA DESENHADA ABERTA (23/12/2026, item 27): a folha virada para dentro da sala, ou o arco dela, passa da faixa que
 * `paredesTapadas.ts` tapa, e continua à vista dos jogadores. A planta não diz isso; só a imagem. Aqui se procura, de cada lado
 * de uma porta secreta, um desenho que sai do vão, passa da faixa e não se repete ao longo do resto da parede. Pura.
 *
 * Na dúvida, responde que sim: um aviso a mais custa menos que uma promessa falsa. O móvel encostado na porta dá aviso, e o
 * risco fino da cor da junta do piso passa sem ser visto, como a folha pintada da mesma cor do piso (tábua sobre tábua).
 */
import type { CopiaPequena } from './aparencia'
import { FUNDO, type PortaTapada } from './paredesTapadas'
import { QUARTOS_POR_CASA } from './quartosDeCasa'

/** Até onde se olha, em casas: para dentro da sala, e além das pontas do vão. */
const PARA_DENTRO = 1.75
const ALEM_DO_VAO = 1
/** Onde o desenho tem de começar para ser da porta: já fora do corpo dela, ainda na faixa. */
const COMECO = 0.3
const PX_POR_CASA_MAXIMO = 64
/** O raio da média pela qual se divide: a luz pintada muda devagar, a folha tem beira. */
const RAIO_DA_LUZ = 0.35
/** O piso comum é o que aparece nesta parte das janelas de meia casa ao longo da parede: o barril de um canto não conta. */
const JANELA = 0.5
const PARTE_DAS_JANELAS = 0.3
const DEGRAU_DA_COR = 18
const DEGRAUS = 32
/** O escuro quase preto não vira contraste. */
const PISO_DA_LUZ = 12
const CINZA = 128
/** Duas leituras: a crua acha o arco fino; a alisada, a folha de cor parecida com a da junta do piso, que é larga e a junta não. */
const ALISADAS = [0, 0.05]
/** O salto entre px do mesmo risco, e quanto dele tem de sobrar fora da faixa, em casas quadradas. */
const SALTO = 2
const A_VISTA = 0.008

interface Recorte {
  readonly largura: number
  readonly altura: number
  /** Por px, a cor em degraus, sem a luz do lugar; -1 = fora da imagem. */
  readonly cor: Int32Array
}

type LadoDaPorta = PortaTapada['lados'][number]

/** A média de um canal no quadrado em volta de um px, de qualquer raio. */
function medias(cru: Int16Array, canal: number, largura: number, altura: number): (c: number, l: number, raio: number) => number {
  const daLinha = largura + 1
  const soma = new Float64Array(daLinha * (altura + 1))
  for (let l = 0; l < altura; l += 1) {
    for (let c = 0; c < largura; c += 1) {
      const i = (l + 1) * daLinha + c + 1
      soma[i] = Math.max(0, cru[(l * largura + c) * 3 + canal]) + soma[i - 1] + soma[i - daLinha] - soma[i - daLinha - 1]
    }
  }
  return (c, l, raio) => {
    const [c0, c1, l0, l1] = [Math.max(0, c - raio), Math.min(largura, c + raio + 1), Math.max(0, l - raio) * daLinha, Math.min(altura, l + raio + 1) * daLinha]
    return ((soma[l1 + c1] - soma[l0 + c1] - soma[l1 + c0] + soma[l0 + c0]) * daLinha) / ((l1 - l0) * (c1 - c0))
  }
}

/** A imagem ao longo da parede, virada para que a linha 0 seja a parede. */
function recortar(copia: CopiaPequena, grid: number, { x, y, ux, uy }: PortaTapada['reta'], para: number, de: number, ate: number, porCasa: number, alisada: number): Recorte {
  const [largura, altura] = [Math.max(1, Math.round((ate - de) * porCasa)), Math.round(PARA_DENTRO * porCasa)]
  const cru = new Int16Array(largura * altura * 3).fill(-1)
  for (let l = 0; l < altura; l += 1) {
    for (let c = 0; c < largura; c += 1) {
      const [s, n] = [de + (c + 0.5) / porCasa, (para * (l + 0.5)) / porCasa]
      const px = Math.floor((x + ux * s - uy * n) * grid * copia.escala)
      const py = Math.floor((y + uy * s + ux * n) * grid * copia.escala)
      if (px < 0 || py < 0 || px >= copia.largura || py >= copia.altura) continue
      const i = (py * copia.largura + px) * 4
      cru.set([copia.px[i], copia.px[i + 1], copia.px[i + 2]], (l * largura + c) * 3)
    }
  }
  const cor = new Int32Array(largura * altura)
  for (let canal = 0; canal < 3; canal += 1) {
    const media = medias(cru, canal, largura, altura)
    const daLuz = Math.max(1, Math.round(RAIO_DA_LUZ * porCasa))
    const fino = Math.round(alisada * porCasa)
    for (let i = 0; i < cor.length; i += 1) {
      const [c, l] = [i % largura, Math.floor(i / largura)]
      const semALuz = CINZA * ((media(c, l, fino) + PISO_DA_LUZ) / (media(c, l, daLuz) + PISO_DA_LUZ) - 1)
      const degrau = Math.min(DEGRAUS - 1, Math.max(0, Math.round(semALuz / DEGRAU_DA_COR) + DEGRAUS / 2))
      cor[i] = cru[i * 3] < 0 ? -1 : cor[i] * DEGRAUS + degrau
    }
  }
  return { largura, altura, cor }
}

/** As cores do piso comum ao longo da parede, com as vizinhas delas; vazio = parede de menos para dizer. */
function coresDoPiso(copia: CopiaPequena, grid: number, porta: PortaTapada, lado: LadoDaPorta, porCasa: number, alisada: number): ReadonlySet<number> {
  const vezes = new Map<number, number>()
  let janelas = 0
  const doComodo = lado.livres.map(([de, ate]) => [Math.max(de, lado.comodo[0]), Math.min(ate, lado.comodo[1])]).filter(([de, ate]) => ate - de >= JANELA)
  for (const [de, ate] of doComodo.length > 0 ? doComodo : lado.livres) {
    const recorte = recortar(copia, grid, porta.reta, lado.para, de, ate, porCasa, alisada)
    const daJanela = Math.round(JANELA * porCasa)
    for (let c0 = 0; c0 + daJanela <= recorte.largura; c0 += daJanela) {
      const cores = new Set<number>()
      for (let l = Math.floor(COMECO * porCasa); l < recorte.altura; l += 1) for (let c = c0; c < c0 + daJanela; c += 1) cores.add(recorte.cor[l * recorte.largura + c])
      for (const cor of cores) vezes.set(cor, (vezes.get(cor) ?? 0) + 1)
      janelas += 1
    }
  }
  const piso = new Set<number>()
  for (const [cor, n] of vezes) {
    if (cor < 0 || n < janelas * PARTE_DAS_JANELAS) continue
    for (let r = -1; r <= 1; r += 1) for (let g = -1; g <= 1; g += 1) for (let b = -1; b <= 1; b += 1) piso.add(cor + (r * DEGRAUS + g) * DEGRAUS + b)
  }
  return piso
}

function folhaPassaDaFaixa(copia: CopiaPequena, grid: number, colunas: number, porta: PortaTapada, lado: LadoDaPorta, alisada: number): boolean {
  const porCasa = Math.min(PX_POR_CASA_MAXIMO, grid * copia.escala)
  const piso = coresDoPiso(copia, grid, porta, lado, porCasa, alisada)
  if (piso.size === 0) return false
  const { x, y, ux, uy } = porta.reta
  const [de, ate] = [porta.vao[0] - ALEM_DO_VAO, porta.vao[1] + ALEM_DO_VAO]
  const { largura, altura, cor } = recortar(copia, grid, porta.reta, lado.para, de, ate, porCasa, alisada)
  const tapados = new Set(lado.quartos.map(({ quarto }) => quarto))
  const tapado = (i: number): boolean => {
    const [s, n] = [de + ((i % largura) + 0.5) / porCasa, (lado.para * (Math.floor(i / largura) + 0.5)) / porCasa]
    return tapados.has(Math.floor((y + uy * s + ux * n) * QUARTOS_POR_CASA) * colunas + Math.floor((x + ux * s - uy * n) * QUARTOS_POR_CASA))
  }
  const doDesenho = (i: number): boolean => cor[i] >= 0 && !piso.has(cor[i])
  const visto = new Uint8Array(cor.length)
  const fila: number[] = []
  const entrar = (i: number): void => {
    if (visto[i] === 1 || !doDesenho(i)) return
    visto[i] = 1
    fila.push(i)
  }
  const [c0, c1] = [Math.floor((porta.vao[0] - de) * porCasa), Math.min(largura, Math.ceil((porta.vao[1] - de) * porCasa))]
  for (let l = Math.floor(COMECO * porCasa); l < FUNDO * porCasa; l += 1) for (let c = c0; c < c1; c += 1) entrar(l * largura + c)
  let aVista = 0
  for (let i = fila.pop(); i !== undefined; i = fila.pop()) {
    const [c, l] = [i % largura, Math.floor(i / largura)]
    if (l >= FUNDO * porCasa && !tapado(i)) aVista += 1
    for (let dl = -SALTO; dl <= SALTO; dl += 1) for (let dc = -SALTO; dc <= SALTO; dc += 1) if (l + dl >= 0 && l + dl < altura && c + dc >= 0 && c + dc < largura) entrar((l + dl) * largura + c + dc)
  }
  return aVista >= A_VISTA * porCasa * porCasa
}

const respostas = new WeakMap<PortaTapada, { readonly copia: CopiaPequena; readonly lados: number }>()

/** Em quantos dos lados tapados desta porta secreta a folha ou o arco dela passa da faixa. */
export function ladosComAFolhaAVista(copia: CopiaPequena, grid: number, colunas: number, porta: PortaTapada): number {
  const guardada = respostas.get(porta)
  if (guardada?.copia === copia) return guardada.lados
  const lados = porta.lados.filter((lado) => ALISADAS.some((alisada) => folhaPassaDaFaixa(copia, grid, colunas, porta, lado, alisada))).length
  respostas.set(porta, { copia, lados })
  return lados
}

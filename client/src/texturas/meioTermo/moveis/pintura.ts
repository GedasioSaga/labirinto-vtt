/**
 * PINTURA DE PAREDE (folha aprovada em 28/11/2026, `docs/design/pintura-objeto/`). EM PÉ, desenhada DE FRENTE nas
 * duas vistas, rente à parede, como a tapeçaria: a PAREDE é a beira de cima da pegada (giro 0), onde ficam o PREGO e
 * o CORDÃO em V até as duas argolas; a MOLDURA cai embaixo, com a PINTURA na janela. O giro deita a imagem.
 *
 * A pintura é a versão (`versoes/pinturaVersoes.ts`; a de partida, a Paisagem, é esta). A moldura (madeira escura,
 * dourada, ferro) e o tamanho (pequeno em pé, médio deitado, grande de corpo inteiro) chegam juntos na `variante`
 * (`lib/mobilia/pintura.ts`, `opcoesDaVariante`). Na versão "Imagem sua" a janela sai com a tela escura: a imagem do
 * mestre vem por cima, na tela do mapa (`pixi/imagemDaPintura.ts`), e a tela escura é o que fica se ela não abrir.
 *
 * Cores da folha: madeira escura = a Nogueira do app; ferro = o Ferro do app; dourada = um latão velho mais apagado
 * que o Latão, para o ouro não estourar.
 */
import { geometriaDaPintura, opcoesDaVariante, type MolduraDaPintura, type TamanhoDaPintura } from '../../../lib/mobilia/pintura'
import { QUARTO, materialDaPeca, type MontarMovel } from './contexto'
import { caixa, capsula, dentroDe, elipse, menos, poligono, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type CriarPeca, type MaterialDaPeca, type Textura } from './motor'
import { ANGULO_DA_PINCELADA, CAMADAS_DA_PINTURA, formaCheia, formaDoTraco, rgbDoHex, type Camada, type PinturaDeFabrica } from './pinturaArte'

export type ConteudoDaPintura = PinturaDeFabrica | 'imagemSua'

/** O latão velho da moldura dourada (`#9f8650`, a cor Atual da folha). */
const LATAO_VELHO: MaterialDaPeca = { classe: 'metal', rgb: [0x9f, 0x86, 0x50] }
/** A tela escura atrás da imagem do mestre (a que aparece se a imagem não abrir). */
const TELA_ESCURA: MaterialDaPeca = { classe: 'tecido', fio: 'linho', rgb: [0x2e, 0x2a, 0x25] }
/** O cordão e o prego. */
const CORDAO: MaterialDaPeca = { classe: 'liso', rgb: [0x85, 0x71, 0x52] }

function materialDaMoldura(moldura: MolduraDaPintura): MaterialDaPeca {
  if (moldura === 'dourada') return LATAO_VELHO
  return materialDaPeca(moldura === 'ferro' ? 'ferro' : 'nogueira')
}

/** A luz de cada lado do perfil: o de cima e o da esquerda pegam a luz (cima à esquerda). */
const LUZ_DO_LADO = { topo: 0.07, esq: 0.04, dir: -0.05, base: -0.08 } as const

/** A sombra do quadro na parede: rasa e macia, como a da tapeçaria. */
const ALTURA_DA_SOMBRA = 0.05
const FORCA_DA_SOMBRA = 0.32

/** A pincelada leve por cima da tinta (a folha tem pinceladas, grão e verniz; aqui um ruído só, na direção da pincelada). */
const LUZ_DA_PINCELADA = 0.045

interface Retangulo {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

function transladar(f: Forma, ox: number, oy: number): Forma {
  return { b: [f.b[0] + ox, f.b[1] + oy, f.b[2] + ox, f.b[3] + oy], d: (x, y) => f.d(x - ox, y - oy) }
}

/** A tinta: a cor chapada ou o degradê da folha, com a pincelada na direção da pintura. */
function tinta(camada: Camada, oy: number, angulo: number): Textura {
  const ca = Math.cos(angulo)
  const sa = Math.sin(angulo)
  const grad = camada.grad
  const de = grad === undefined ? null : rgbDoHex(grad[2])
  const ate = grad === undefined ? null : rgbDoHex(grad[3])
  return (_u, _v, x, y, p, s) => {
    if (grad !== undefined && de !== null && ate !== null) {
      const t = Math.min(1, Math.max(0, (y - oy - grad[0]) / (grad[1] - grad[0] || 1)))
      s[0] = de[0] + (ate[0] - de[0]) * t
      s[1] = de[1] + (ate[1] - de[1]) * t
      s[2] = de[2] + (ate[2] - de[2]) * t
    }
    const ao = x * ca + y * sa
    const atravessa = y * ca - x * sa
    s[3] += ruido(ao * 0.22 + p.su, atravessa * 0.95 + p.sv) * LUZ_DA_PINCELADA
  }
}

/** As camadas da pintura, recortadas pela janela `J` (px do protótipo, a origem no meio da pegada). */
function pintarConteudo(P: CriarPeca, L: Cena['partes'], J: Retangulo, conteudo: PinturaDeFabrica): void {
  const jw = J.x1 - J.x0
  const jh = J.y1 - J.y0
  const janela = caixa(0, 0, jw, jh)
  const angulo = ANGULO_DA_PINCELADA[conteudo]
  for (const [i, camada] of CAMADAS_DA_PINTURA[conteudo](jw, jh).entries()) {
    const forma = camada.linha === undefined ? formaCheia(camada.d) : formaDoTraco(camada.d, camada.linha)
    if (forma === null) continue
    const recorte = camada.clip === undefined ? null : formaCheia(camada.clip)
    const dentro = dentroDe(recorte === null ? forma : dentroDe(forma, recorte), janela)
    const cor = rgbDoHex(camada.cor ?? camada.grad?.[3] ?? '#808080')
    L.push(P(transladar(dentro, J.x0, J.y0), { classe: 'liso', rgb: cor }, { bisel: 0, contorno: 0, alfa: camada.alfa ?? 1, suave: camada.macio ?? 0, textura: tinta(camada, J.y0, angulo), semente: 300 + i }))
  }
}

/** Os quatro lados do perfil, de fora (`R`) para dentro (`J`), cada um com a luz e o veio do seu lado. */
function ladosDoPerfil(R: Retangulo, J: Retangulo): readonly (readonly [Forma, number, number])[] {
  const lado = (pontos: readonly Ponto[], luz: number, eixo: number): readonly [Forma, number, number] => [poligono(pontos), luz, eixo]
  return [
    lado([[R.x0, R.y0], [R.x1, R.y0], [J.x1, J.y0], [J.x0, J.y0]], LUZ_DO_LADO.topo, 0),
    lado([[R.x1, R.y0], [R.x1, R.y1], [J.x1, J.y1], [J.x1, J.y0]], LUZ_DO_LADO.dir, QUARTO),
    lado([[R.x0, R.y1], [J.x0, J.y1], [J.x1, J.y1], [R.x1, R.y1]], LUZ_DO_LADO.base, 0),
    lado([[R.x0, R.y0], [J.x0, J.y0], [J.x0, J.y1], [R.x0, R.y1]], LUZ_DO_LADO.esq, QUARTO),
  ]
}

/** O retângulo `R` recuado `k` px de cada lado. */
function recuado(R: Retangulo, k: number): Retangulo {
  return { x0: R.x0 + k, y0: R.y0 + k, x1: R.x1 - k, y1: R.y1 - k }
}

function caixaDe(R: Retangulo): Forma {
  return caixa(R.x0, R.y0, R.x1, R.y1)
}

/** A moldura: o perfil em quatro lados, o filete de dentro e os enfeites de cada tipo. */
function montarMoldura(P: CriarPeca, L: Cena['partes'], R: Retangulo, J: Retangulo, moldura: MolduraDaPintura): void {
  const mat = materialDaMoldura(moldura)
  const fw = J.x0 - R.x0
  const metal = moldura === 'madeira' ? undefined : moldura === 'dourada' ? 0.5 : 0.42
  for (const [i, [forma, luz, eixo]] of ladosDoPerfil(R, J).entries()) {
    L.push(P(forma, mat, { tabua: 0, eixo, bisel: Math.max(0.8, fw * 0.35), contorno: 0.24, luz, semente: 200 + i, projeta: { dist: Math.max(0.8, fw * 0.3), forca: 0.34 }, ...(metal === undefined ? {} : { metal }) }))
  }
  // O filete escuro junto da janela (o rebaixo onde a tela encaixa).
  const filete = Math.max(0.6, fw * 0.2)
  L.push(P(menos(caixaDe(recuado(J, -filete)), caixaDe(J)), mat, { tabua: 0, bisel: 0.3, tom: 0.62, contorno: 0.1, semente: 210 }))
  if (moldura === 'dourada') {
    // As contas no meio do perfil e as rosetas nos quatro cantos.
    const meio = recuado(R, fw * 0.45)
    const passo = Math.max(2.4, fw * 0.55)
    const rc = Math.max(0.55, fw * 0.12)
    const contas: [number, number][] = []
    for (let x = meio.x0 + passo; x < meio.x1 - passo * 0.5; x += passo) contas.push([x, meio.y0], [x, meio.y1])
    for (let y = meio.y0 + passo; y < meio.y1 - passo * 0.5; y += passo) contas.push([meio.x0, y], [meio.x1, y])
    for (const [i, [x, y]] of contas.entries()) L.push(P(elipse(x, y, rc, rc), mat, { bisel: rc, contorno: 0.2, metal: 0.6, tom: 1.08, semente: 220 + (i % 17) }))
    const rr = Math.max(1.2, fw * 0.42)
    for (const [i, [x, y]] of [[R.x0, R.y0], [R.x1, R.y0], [R.x1, R.y1], [R.x0, R.y1]].entries()) {
      const cx = x + (x === R.x0 ? fw / 2 : -fw / 2)
      const cy = y + (y === R.y0 ? fw / 2 : -fw / 2)
      L.push(P(elipse(cx, cy, rr, rr), mat, { bisel: rr * 0.8, contorno: 0.28, metal: 0.62, tom: 1.05, semente: 240 + i, projeta: { dist: 0.6, forca: 0.28 } }))
      L.push(P(elipse(cx, cy, rr * 0.42, rr * 0.42), mat, { bisel: rr * 0.3, contorno: 0.2, metal: 0.55, tom: 0.85, semente: 244 + i }))
    }
  } else if (moldura === 'ferro') {
    // As chapas dos cantos com um rebite cada.
    const k = fw * 0.95
    const rr = Math.max(0.6, fw * 0.16)
    for (const [i, [x, y]] of [[R.x0, R.y0], [R.x1, R.y0], [R.x1, R.y1], [R.x0, R.y1]].entries()) {
      const sx = x === R.x0 ? 1 : -1
      const sy = y === R.y0 ? 1 : -1
      L.push(P(caixa(Math.min(x, x + sx * k), Math.min(y, y + sy * k), Math.max(x, x + sx * k), Math.max(y, y + sy * k), 0.3), mat, { tabua: 0, bisel: 0.5, contorno: 0.3, metal: 0.4, tom: 0.86, semente: 250 + i }))
      L.push(P(elipse(x + (sx * k) / 2, y + (sy * k) / 2, rr, rr), mat, { bisel: rr, contorno: 0.26, metal: 0.6, tom: 1.15, semente: 254 + i }))
    }
  }
}

/** O PREGO na parede (a beira de cima da pegada) e o CORDÃO em V até as duas argolas da moldura. */
function montarCordao(P: CriarPeca, L: Cena['partes'], R: Retangulo, yParede: number, g: number, moldura: MolduraDaPintura): void {
  const yPrego = yParede + g * 0.035
  const dx = (R.x1 - R.x0) * 0.3
  const yArgola = R.y0 + g * 0.004
  const r = Math.max(0.45, g * 0.0045)
  for (const [i, lado] of [-1, 1].entries()) L.push(P(capsula(lado * dx, yArgola, 0, yPrego, r), CORDAO, { bisel: 0.3, contorno: 0.2, semente: 260 + i }))
  const argola = moldura === 'dourada' ? LATAO_VELHO : materialDaPeca('ferro')
  const ra = Math.max(1, g * 0.012)
  for (const [i, lado] of [-1, 1].entries()) {
    L.push(P(menos(elipse(lado * dx, yArgola, ra, ra), elipse(lado * dx, yArgola, ra * 0.5, ra * 0.5)), argola, { bisel: 0.4, contorno: 0.24, metal: 0.55, semente: 262 + i }))
  }
  const rp = Math.max(1.2, g * 0.016)
  L.push(P(elipse(0, yPrego, rp, rp), materialDaPeca('ferro'), { bisel: rp * 0.8, contorno: 0.3, metal: 0.6, tom: 1.2, semente: 264 }))
}

/** A pintura com este conteúdo (a de fábrica, ou a janela da imagem do mestre). */
export function montarPinturaDe(conteudo: ConteudoDaPintura): MontarMovel {
  return (c, cena) => {
    const { w, h, hw, hh, g, peca: P } = c
    const { moldura, tamanho }: { moldura: MolduraDaPintura; tamanho: TamanhoDaPintura } = opcoesDaVariante(c.variante)
    const { fora, janela } = geometriaDaPintura(tamanho, moldura, [w / g, h / g])
    const X = (f: number): number => -hw + f * w
    const Y = (f: number): number => -hh + f * h
    const R = { x0: X(fora.x0), y0: Y(fora.y0), x1: X(fora.x1), y1: Y(fora.y1) }
    const J = { x0: X(janela.x0), y0: Y(janela.y0), x1: X(janela.x1), y1: Y(janela.y1) }
    const L = cena.partes
    // A sombra de quadro pendurado: rasa, um pouco para baixo e para a direita da moldura.
    cena.sombras.push({ forma: caixa(R.x0, R.y0, R.x1, R.y1, 0.6), z: g * ALTURA_DA_SOMBRA, forca: FORCA_DA_SOMBRA, suave: 1.6 })
    if (conteudo === 'imagemSua') L.push(P(caixa(J.x0 - 0.5, J.y0 - 0.5, J.x1 + 0.5, J.y1 + 0.5), TELA_ESCURA, { bisel: 0, contorno: 0, semente: 299 }))
    else pintarConteudo(P, L, J, conteudo)
    montarMoldura(P, L, R, J, moldura)
    montarCordao(P, L, R, -hh, g, moldura)
  }
}

/** A de partida: a Paisagem. */
export const montarPintura: MontarMovel = montarPinturaDe('paisagem')

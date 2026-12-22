/**
 * MOEDAS EM PILHA vistas de cima (22/12/2026, família "Miudezas de mesa" do item 16 do goal): quatro pilhinhas de moeda,
 * de alturas diferentes e um pouco tortas, com umas moedas soltas em volta. É a mesa de jogo, a da taverna, a do agiota
 * e a do capitão; também vai no chão do cofre, ao lado do monte de ouro.
 *
 * De cima uma pilha é um disco igual a uma moeda só. Quem diz a ALTURA é a beira das moedas de baixo, que aparece em
 * meias-luas do lado da sombra (cada moeda sobe um tanto para o lado da luz e sai um pouco do prumo), e a sombra no
 * tampo, que anda mais na pilha mais alta. As pilhas ficam ENCOSTADAS e as soltas em volta: em duas fileiras, como
 * estavam na terceira volta, a 64 px por casa o conjunto lia como um W de ouro. Uma moeda encostada de pé numa pilha
 * aparece em elipse e quebra a conta de discos iguais.
 *
 * A 25% de zoom sobra um punhado de pontos de ouro juntos: "tem dinheiro na mesa".
 *
 * Sem material escolhido: ouro, prata e cobre são fixos. As outras versões estão em `versoes/moedasEmPilhaVersoes.ts`.
 */
import { hash, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { dentroDe, elipse, elipseGirada, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { luzNaCoisa, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'

/** A medida de partida (px do protótipo): 0,4 x 0,3 casa. */
export const PEGADA_DAS_MOEDAS: Ponto = [22.4, 16.8]
/** O escuro levantado: o marrom apagado da sombra do ouro. */
export const ESCURO_DAS_MOEDAS: Rgb = [0x52, 0x42, 0x30]

// ---------- os metais ----------

/**
 * O metal de uma moeda. A ficha é ESCURA de propósito: a luz do chanfro multiplica até 1,34, e o ouro claro da paleta
 * estourava em branco na beira. Quem o traz de volta ao tom certo é a cara, clareada na textura. O ouro acompanha o do
 * `monteDeMoedasDeOuro` e o da ferragem do baú, um pouco mais pálido que o da descrição: do lado deles, o da descrição
 * saía laranja.
 */
export interface Cunhagem {
  readonly metal: MaterialDaPeca
  /** Quanto a cara clareia. */
  readonly cara: number
  /** O brilho na beira, do lado da luz. */
  readonly brilho: Rgb
}

export const OURO: Cunhagem = { metal: { classe: 'metal', rgb: [0xab, 0x8a, 0x4c] }, cara: 0.22, brilho: [0xd8, 0xc4, 0x92] }
export const PRATA: Cunhagem = { metal: { classe: 'metal', rgb: [0x9c, 0x9f, 0x9c] }, cara: 0.23, brilho: [0xee, 0xee, 0xe6] }
export const COBRE: Cunhagem = { metal: { classe: 'metal', rgb: [0xa0, 0x6a, 0x4a] }, cara: 0.16, brilho: [0xe6, 0xba, 0x9a] }

/** O raio de uma moeda (px do protótipo): perto de 6 px na tela a 64 px por casa. */
export const RAIO_DA_MOEDA = 2.5

// ---------- a moeda e a pilha ----------

/** A cara da moeda: o campo claro, o sulco da orla e a efígie, um relevo que pega a luz de um lado. */
function texDaCara(x: number, y: number, r: number, { cara, brilho }: Cunhagem, luz: Ponto, sem: number): Textura {
  const virada = hash(sem, 1, 8700) * 6.28
  return (_u, _v, px, py, _p, s, escala) => {
    const dx = (px - x) / r
    const dy = (py - y) / r
    const longe = Math.sqrt(dx * dx + dy * dy)
    if (longe < 0.73) s[3] += cara
    s[3] -= 0.3 * traco((longe - 0.7) * r, 0.2, escala)
    if (longe >= 0.6) {
      // O brilho curto na orla: sem ele o ouro lia como caramelo.
      const paraALuz = (dx * luz[0] + dy * luz[1]) / longe
      if (paraALuz > 0.7) tingir(s, brilho, 0.9 * ((paraALuz - 0.7) / 0.3) * traco((longe - 0.84) * r, 0.36, escala))
    } else {
      // A efígie: um borrão de relevo, torto e diferente em cada moeda.
      const relevo = longe * (1 + 0.28 * Math.sin(3 * Math.atan2(dy, dx) + virada))
      if (relevo < 0.46) s[3] += 0.15 * (dx * luz[0] + dy * luz[1])
      else s[3] -= 0.05
    }
  }
}

export interface Moeda {
  readonly x: number
  readonly y: number
  readonly r?: number
  readonly tom?: number
  /** A boca por onde a moeda aparece (a do saquinho): o que passa dela não se vê. */
  readonly dentro?: Forma
  readonly sem: number
}

/** Uma moeda deitada, com a sombra que ela faz no que está embaixo, `degrau` px abaixo. */
export function moeda(c: ContextoDoMovel, cena: Cena, m: Moeda, de: Cunhagem, degrau = 0.8): void {
  const r = m.r ?? RAIO_DA_MOEDA
  const inteira = elipse(m.x, m.y, r, r)
  cena.partes.push(
    c.peca(m.dentro === undefined ? inteira : dentroDe(inteira, m.dentro), de.metal, {
      tabua: 0,
      bisel: r * 0.24,
      contorno: 0.34,
      metal: 0,
      tom: (m.tom ?? 1) * (0.97 + 0.06 * hash(m.sem, 2, 8700)),
      textura: texDaCara(m.x, m.y, r, de, luzNaCoisa(c.giro, 0), m.sem),
      semente: m.sem,
      projeta: { dist: degrau, forca: 0.4, suave: 0.45 },
    }),
  )
}

/** Uma moeda solta no tampo, com a sombra dela. */
export function moedaSolta(c: ContextoDoMovel, cena: Cena, m: Moeda, de: Cunhagem): void {
  const r = m.r ?? RAIO_DA_MOEDA
  const forma = elipse(m.x, m.y, r, r)
  cena.sombras.push(contato(forma, 0.32), { forma, z: 1.8, forca: 0.3, suave: 0.7 })
  moeda(c, cena, m, de)
}

/** Uma moeda encostada numa pilha, quase de pé: de cima ela é uma elipse. `ang` = de que lado está a pilha (rad). */
export function moedaEncostada(c: ContextoDoMovel, cena: Cena, x: number, y: number, ang: number, de: Cunhagem, sem: number): void {
  const deitada = (r: number, fora: number): Forma => elipseGirada(x + Math.cos(ang) * fora, y + Math.sin(ang) * fora, r * 0.56, r, ang)
  const forma = deitada(RAIO_DA_MOEDA, 0)
  cena.sombras.push(contato(forma, 0.32), { forma, z: 3.2, forca: 0.32, suave: 0.7 })
  cena.partes.push(c.peca(forma, de.metal, { tabua: 0, bisel: 0.55, contorno: 0.3, metal: 0, tom: 0.92, semente: sem, projeta: { dist: 1, forca: 0.36, suave: 0.6 } }))
  cena.partes.push(c.peca(deitada(RAIO_DA_MOEDA * 0.7, 0.12), de.metal, { tabua: 0, bisel: 0.3, contorno: 0.18, metal: 0, tom: 1 + de.cara, semente: sem + 1 }))
}

/** A que distância, e para onde (rad, a partir do rumo da luz), cada moeda sai de cima da de baixo. */
const FORA_DO_PRUMO = 0.86
const TORTO = 0.95
/** O rumo da luz na imagem: a pilha sobe para lá, e as beiras das de baixo aparecem do lado da sombra. */
const RUMO_DA_LUZ = Math.atan2(-0.8, -0.42)
/** O lado da moeda, uma mais escura e a seguinte menos: com um tom só, as beiras viram uma parede lisa. */
const TOM_DO_LADO: Ponto = [0.82, 1]

/**
 * Uma pilha de `n` moedas com o pé em (x, y). As de baixo só mostram a meia-lua da beira: são discos lisos e mais
 * escuros; a de cima é a moeda inteira. A sombra no tampo é a da altura toda.
 */
export function pilhaDeMoedas(c: ContextoDoMovel, cena: Cena, x: number, y: number, n: number, de: Cunhagem, sem: number): void {
  const r = RAIO_DA_MOEDA
  const pe = elipse(x, y, r, r)
  cena.sombras.push(contato(pe, 0.36), { forma: pe, z: 1.6 + n * 1.7, forca: 0.36, suave: 0.8 })
  let [cx, cy] = [x, y]
  for (let i = 0; i < n; i += 1) {
    if (i > 0) {
      const rumo = RUMO_DA_LUZ + (hash(i, sem, 8710) - 0.5) * 2 * TORTO
      const passo = FORA_DO_PRUMO * (0.8 + 0.4 * hash(i, sem, 8711))
      cx += Math.cos(rumo) * passo
      cy += Math.sin(rumo) * passo
    }
    if (i === n - 1) moeda(c, cena, { x: cx, y: cy, tom: 1.02, sem: sem + i }, de, 0.7)
    else cena.partes.push(c.peca(elipse(cx, cy, r, r), de.metal, { tabua: 0, bisel: 0.3, contorno: 0.36, metal: 0, tom: TOM_DO_LADO[i % 2], semente: sem + i, projeta: { dist: 0.5, forca: 0.3, suave: 0.35 } }))
  }
}

export const montarMoedasEmPilha: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DAS_MOEDAS
  noTamanho(c, cena, PEGADA_DAS_MOEDAS, (alvo) => {
    // As soltas primeiro: as pilhas ficam por cima da sombra delas.
    moedaSolta(c, alvo, { x: 5.4, y: -5.6, sem: 8720 }, OURO)
    moedaSolta(c, alvo, { x: 8.5, y: -1.6, tom: 0.94, sem: 8721 }, OURO)
    moedaSolta(c, alvo, { x: 7.8, y: 4.8, tom: 0.92, sem: 8722 }, OURO)
    moedaSolta(c, alvo, { x: 5.6, y: 3.6, tom: 1.02, sem: 8723 }, OURO)
    moedaSolta(c, alvo, { x: -6.4, y: 5, tom: 0.96, sem: 8724 }, OURO)
    pilhaDeMoedas(c, alvo, 2, -1.2, 4, OURO, 8740)
    pilhaDeMoedas(c, alvo, -8, 0.6, 2, OURO, 8750)
    pilhaDeMoedas(c, alvo, -3, 0.6, 6, OURO, 8760)
    moedaEncostada(c, alvo, 5.2, -0.9, Math.PI - 0.1, OURO, 8730)
    pilhaDeMoedas(c, alvo, -0.2, 4.6, 3, OURO, 8770)
  })
}

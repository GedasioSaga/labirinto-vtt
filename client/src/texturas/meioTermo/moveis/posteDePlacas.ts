/**
 * POSTE DE PLACAS (22/12/2026, item 16 do goal, família "Feira e carga da vila"): o poste da encruzilhada visto de cima,
 * com as tábuas em ponta de seta apontando cada uma para um caminho. A placa de seta de antes é uma seta solta no chão, sem
 * poste; aqui o poste é o centro do desenho e as placas saem dele em alturas diferentes.
 *
 * A 25% de zoom sobram o disco claro do topo do poste, as setas saindo dele sem ângulo repetido e, do lado, a sombra
 * comprida: o poste risca o chão e cada placa solta a dela lá longe. É a sombra solta que diz "está no alto"; sem ela o
 * desenho lia como tábuas jogadas no chão.
 *
 * As placas têm comprimento, tom e altura diferentes de propósito, e nunca o mesmo vão entre duas: com tudo igual e
 * espalhado por igual ele virava asterisco. A de cima faz sombra na de baixo, e cada uma passa um pouco do poste para o
 * outro lado, onde está pregada. As letras são riscos entalhados: nada para ler, mas dá para ver que é escrita.
 *
 * Aqui ficam o de DUAS placas (o desenho de partida) e as peças que todos usam; o de quatro, o de seis, o quebrado e o da
 * neve estão em `versoes/posteDePlacasVersoes.ts`. Materiais: `placas` e `poste`, duas madeiras.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from './motor'
import { levada, porNoLugar, prego, type Lugar } from './apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, noTamanho, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { preso } from './apoioDaPolvoraCaixaEMochila'
import { comVeio, ESCURO_DA_CARGA, NO_MEIO, pedrinha } from './apoioDaFeiraECargaDaVila'

/** A medida de partida (px do protótipo): 1,8 x 1,6 casas, com o poste no meio. */
const PEGADA_DO_POSTE: Ponto = [100.8, 89.6]
/** O raio do poste e o alto dele (px): passa um pouco de uma casa. */
export const RAIO_DO_TRONCO = 6.2
const ALTO_DO_POSTE = 67
/** A meia largura de uma placa (px): 0,16 casa de lado a lado. Com 0,13 ela sumia no chão de terra a 64 px por casa. */
export const MEIA_PLACA = 4.6

/** A madeira velha e a clara para onde cada placa puxa, e o topo cortado do poste. */
const LAVADA: Rgb = [0x9a, 0x8a, 0x74]
const NOVA: Rgb = [0xc4, 0x9c, 0x6a]
const TOPO_DO_POSTE: Rgb = [0xea, 0xd9, 0xb4]
const TINTA_ENTALHADA: Rgb = [0x4d, 0x3c, 0x30]

export interface Placa {
  /** O rumo da seta (rad) e onde ela está pregada; sem lugar, é no poste. */
  readonly ang: number
  readonly em?: Ponto
  /** Px do prego até a ponta da seta e do prego até o outro lado. */
  readonly ate: number
  readonly rabo: number
  /** A altura dela (px): é o passo da sombra no chão. */
  readonly alto: number
  /** -1 = lavada de chuva, 0 = a madeira da ficha, 1 = nova. */
  readonly idade: number
  /** O outro lado dela: reto, em rabo de andorinha ou partido. */
  readonly fim: 'reto' | 'andorinha' | 'partido'
  /** Quantas letras em cada palavra. */
  readonly palavras: readonly number[]
  readonly sem: number
  /** Px até a placa de baixo: o passo da sombra nela. */
  readonly degrau?: number
}

/** O contorno de uma placa, com a seta para +x: a beira gasta, a ponta e o jeito do outro lado. */
function contornoDaPlaca({ ate, rabo, fim, sem }: Placa): Ponto[] {
  const m = MEIA_PLACA
  const torta = (k: number): number => (hash(k, sem, 1101) - 0.5) * 0.7
  // A seta não é simétrica: serrada à mão, um ombro fica mais atrás que o outro.
  const [ombroA, ombroB] = [ate - 9.4 + torta(1) * 3, ate - 9.4 + torta(2) * 3]
  const lados = (y: number, de: number, para: number, k: number): Ponto[] => [0.25, 0.5, 0.75].map((t, i) => [de + (para - de) * t, y + torta(k + i)])
  const voltas: Record<Placa['fim'], Ponto[]> = {
    reto: [[-rabo + torta(3), m], [-rabo + torta(4), -m]],
    andorinha: [[-rabo, m], [-rabo + 3.6, torta(5)], [-rabo, -m]],
    partido: [[-rabo + 2.6, m], [-rabo - 0.6, m * 0.52], [-rabo + 3, m * 0.24], [-rabo - 2.2, -m * 0.2], [-rabo + 1.8, -m * 0.5], [-rabo + 0.4, -m]],
  }
  return [...lados(-m, -rabo, ombroA, 10), [ombroA, -m - 0.2], [ate - 0.7, -0.6 + torta(6)], [ate - 0.7, 0.6 + torta(6)], [ombroB, m + 0.2], ...lados(m, ombroB, -rabo, 20), ...voltas[fim]]
}

/** Os jeitos de letra, em traços de uma caixa de 1 por 1: nenhum é letra de verdade, todos têm cara de uma. */
const LETRAS: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[0, 0, 0, 1], [0, 0, 1, 0.5], [1, 0.5, 0, 1]],
  [[0, 1, 0.5, 0], [0.5, 0, 1, 1]],
  [[0, 0, 0, 1], [0, 1, 1, 1]],
  [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.5, 1, 0.5]],
  [[0.5, 0, 0.5, 1]],
  [[0, 0, 1, 0], [0.5, 0, 0.5, 1]],
  [[0, 0, 1, 1], [1, 0, 0, 1]],
]
/** A letra (px): larga, alta e o vão até a próxima; e o vão entre duas palavras. */
const LETRA: Ponto = [1.9, 3.7]
const ENTRE_LETRAS = 1.35
const ENTRE_PALAVRAS = 2.6

/** O escrito da placa: os traços entalhados, com o fio claro da beira de baixo de cada um. `vira` = a placa aponta para a esquerda, e as letras ficam de pé. */
function entalhe(palavras: readonly number[], x0: number, sem: number, vira: boolean): Risco {
  const tracos: (readonly [number, number, number, number])[] = []
  let x = x0
  palavras.forEach((letras, p) => {
    for (let i = 0; i < letras; i += 1) {
      const sobe = (hash(i + p * 9, sem, 1102) - 0.5) * 0.6
      for (const [ax, ay, bx, by] of LETRAS[Math.floor(hash(i + p * 9, sem, 1103) * LETRAS.length * 0.9999)]) {
        tracos.push([x + ax * LETRA[0], sobe + (ay - 0.5) * LETRA[1], x + bx * LETRA[0], sobe + (by - 0.5) * LETRA[1]])
      }
      x += LETRA[0] + ENTRE_LETRAS
    }
    x += ENTRE_PALAVRAS
  })
  const longe = (px: number, py: number): number => {
    let perto = Infinity
    for (const [ax, ay, bx, by] of tracos) {
      if (px < Math.min(ax, bx) - 2 || px > Math.max(ax, bx) + 2) continue
      const [dx, dy] = [bx - ax, by - ay]
      const t = preso(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1)
      perto = Math.min(perto, Math.hypot(px - ax - dx * t, py - ay - dy * t))
    }
    return perto
  }
  const fim = x - ENTRE_LETRAS - ENTRE_PALAVRAS
  return (px, py, s, escala) => {
    const [lx, ly] = vira ? [x0 + fim - px, -py] : [px, py]
    const claro = vira ? longe(lx + 0.5, ly + 0.6) : longe(lx - 0.5, ly - 0.6)
    s[3] += 0.16 * traco(claro, 0.36, escala)
    tingir(s, TINTA_ENTALHADA, 0.9 * traco(longe(lx, ly), 0.44, escala))
  }
}

/** O rumo do poste a que uma placa está pregada, no referencial do móvel. */
const noPrego = ({ em: [x, y] = [0, 0], ang }: Placa): Lugar => ({ x, y, ang })

/** Uma placa inteira: a sombra dela lá no chão, a tábua com o veio, a racha, os pregos e as letras. */
export function porPlaca(c: ContextoDoMovel, cena: Cena, madeira: MaterialDaPeca, q: Placa): Forma {
  const lugar = noPrego(q)
  const por = porNoLugar(c, cena, lugar)
  const forma = poligono(contornoDaPlaca(q))
  const noMovel = levada(forma, lugar)
  cena.sombras.push({ forma: noMovel, z: q.alto, solta: true, suave: 1 + q.alto * 0.022, forca: 0.36 - q.alto * 0.0016 })
  // Um pouco mais clara que a da ficha, para sair do chão, sem deixar de ser a que foi escolhida.
  const crua = { ...madeira, rgb: misturar(madeira.rgb, NOVA, 0.4) }
  const cor = q.idade < 0 ? misturar(crua.rgb, LAVADA, -q.idade * 0.8) : misturar(crua.rgb, NOVA, q.idade * 0.8)
  const luz = luzNaCoisa(c.giro, q.ang)
  const escrito = entalhe(q.palavras, RAIO_DO_TRONCO + 5.2, q.sem, Math.cos(q.ang) < 0)
  // A racha entra pela ponta ou pelo rabo, no sentido do veio.
  const daPonta = hash(q.sem, 7, 1104) < 0.5
  const [rachaDe, rachaY] = [daPonta ? q.ate - 4 : -q.rabo, (hash(q.sem, 8, 1104) - 0.5) * 4]
  const rachaL = 7 + 6 * hash(q.sem, 9, 1104)
  por(forma, { ...crua, rgb: cor }, {
    eixo: q.ang,
    tabua: 0,
    bisel: 0.8,
    contorno: 0.32,
    tom: 0.89,
    semente: q.sem,
    projeta: { dist: q.degrau ?? 2.4, forca: 0.44, suave: 1.1 },
    textura: comVeio(lugar, (px, py, s, escala) => {
      // Empenada: a tábua velha vira calha, um lado para a luz e o outro contra ela.
      s[3] += claridade(luz, 0, (py / MEIA_PLACA) * 0.2) + ruido(px * 0.11 + q.sem, py * 0.3) * 0.16
      const naRacha = (daPonta ? rachaDe - px : px - rachaDe) / rachaL
      if (naRacha > 0 && naRacha < 1) s[3] -= 0.5 * (1 - naRacha) * traco(py - rachaY - ruido(px * 0.4, q.sem) * 1.2, 0.5 * (1 - naRacha) + 0.12, escala)
      escrito(px, py, s, escala)
    }),
  })
  return noMovel
}

/** Os dois pregos de uma placa, um de cada lado do poste. */
export function porPregos(c: ContextoDoMovel, cena: Cena, q: Placa): void {
  const por = porNoLugar(c, cena, noPrego(q))
  prego(por, RAIO_DO_TRONCO + 2.6, -1.7, 0.8)
  prego(por, RAIO_DO_TRONCO + 2.7, 1.8, 0.8)
}

/** O chão em volta do pé: as pedras que calçam o poste. */
export function porCalco(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, pedras: readonly (readonly [graus: number, longe: number, r: number])[], sem: number): void {
  const por = porNoLugar(c, cena, NO_MEIO)
  pedras.forEach(([graus, longe, r], i) => {
    const a = (graus * Math.PI) / 180
    pedrinha(cena, por, x + Math.cos(a) * longe, y + Math.sin(a) * longe, r, sem + i)
  })
}

/** Px entre um anel da madeira e o outro, no topo do poste. */
const ENTRE_ANEIS = 1.25
/** A beira de um poste nunca é um círculo perfeito. */
export const voltaDoPoste = ([x, y]: Ponto, r: number, sem: number): Forma =>
  poligono(Array.from({ length: 24 }, (_, i): Ponto => {
    const [a, raio] = [(i / 24) * Math.PI * 2, r * (0.97 + 0.09 * (hash(i, sem, 1111) - 0.5))]
    return [x + Math.cos(a) * raio, y + Math.sin(a) * raio]
  }))

/** O topo do poste, por cima de tudo: o corte claro com os anéis e a casca em volta. A sombra vai do pé até ele. */
export function porTopoDoPoste(c: ContextoDoMovel, cena: Cena, madeira: MaterialDaPeca, [x, y]: Ponto, sem: number): void {
  const pe = elipse(x, y, RAIO_DO_TRONCO, RAIO_DO_TRONCO)
  cena.sombras.push({ forma: pe, z: ALTO_DO_POSTE, suave: 2.2, forca: 0.32 }, contato(pe, 0.32))
  const por = porNoLugar(c, cena, NO_MEIO)
  por(voltaDoPoste([x, y], RAIO_DO_TRONCO, sem), liso(misturar(madeira.rgb, ESCURO_DA_CARGA, 0.3)), { bisel: 1.5, contorno: 0.24, semente: sem, projeta: { dist: 3.2, forca: 0.5, suave: 1.1 } })
  // O cerne fica fora do centro, e uma racha fina vai dele até a beira.
  const [mx, my, racha] = [x + (hash(sem, 1, 1112) - 0.5) * 1.8, y + (hash(sem, 2, 1112) - 0.5) * 1.8, hash(sem, 3, 1112) * Math.PI * 2]
  const corte = RAIO_DO_TRONCO * 0.8
  por(voltaDoPoste([x, y], corte, sem + 1), liso(misturar(madeira.rgb, TOPO_DO_POSTE, 0.78)), {
    bisel: 0.5,
    contorno: 0.12,
    semente: sem + 1,
    textura: (_u, _v, px, py, _p, s, escala) => {
      const [dx, dy] = [px - mx, py - my]
      const longe = Math.hypot(dx, dy) + ruido(px * 0.42 + sem, py * 0.42) * 1.1
      const volta = longe / ENTRE_ANEIS
      s[3] -= 0.2 * traco((volta - Math.floor(volta) - 0.5) * ENTRE_ANEIS, 0.26, escala) + 0.3 * traco(longe - 0.2, 0.5, escala)
      // O alburno, por fora, é mais escuro que o cerne.
      tingir(s, madeira.rgb, 0.3 * preso((longe - corte * 0.55) / 2, 0, 1))
      const [ao, de] = [dx * Math.cos(racha) + dy * Math.sin(racha), -dx * Math.sin(racha) + dy * Math.cos(racha)]
      if (ao > 0) s[3] -= 0.55 * traco(de - ruido(ao * 0.5, sem) * 0.9, 0.16 + 0.07 * ao, escala)
    },
  })
}

/** Desenha na medida de partida e leva ao tamanho da pegada, por igual nos dois lados. */
export function noPoste(c: ContextoDoMovel, cena: Cena, desenhar: (cena: Cena) => void): void {
  noTamanho(c, cena, PEGADA_DO_POSTE, (partida) => {
    partida.corDoPiso = ESCURO_DA_CARGA
    desenhar(partida)
  })
}

export const grau = (g: number): number => (g * Math.PI) / 180

/** O poste inteiro: o calço, as placas da mais baixa para a mais alta e o topo. */
export function porPosteInteiro(c: ContextoDoMovel, cena: Cena, placas: readonly Placa[], onde: Ponto, sem: number): void {
  porCalco(c, cena, onde, [[24, 8.6, 2.6], [74, 9, 3.1], [128, 8.4, 2.4], [196, 8.8, 2.9], [250, 8.2, 2.5], [312, 8.8, 3]], sem + 50)
  for (const placa of placas) {
    porPlaca(c, cena, c.m.placas, { ...placa, em: onde })
    porPregos(c, cena, { ...placa, em: onde })
  }
  porTopoDoPoste(c, cena, c.m.poste, onde, sem)
}

export const montarPosteDePlacas: MontarMovel = (c, cena) => {
  noPoste(c, cena, (partida) => {
    porPosteInteiro(
      c,
      partida,
      [
        { ang: grau(134), ate: 50, rabo: 10, alto: 46, idade: -0.5, fim: 'reto', palavras: [5, 3], sem: 2010 },
        { ang: grau(-24), ate: 50, rabo: 11, alto: 58, idade: 0.45, fim: 'andorinha', palavras: [3, 4], sem: 2020, degrau: 3 },
      ],
      [-1.5, -5],
      2000,
    )
  })
}

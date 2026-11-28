/**
 * PLACA DE TRÂNSITO (lote L11 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Cidade
 * moderna): a chapa de alumínio no alto do poste, com o desenho genérico das placas de rua (nenhuma marca, nenhum
 * pacote de jogo). As cinco versões:
 *
 * - PARE (a 1ª, `montarPlacaDeTransito`): o octógono vermelho de filete branco com "PARE";
 * - PREFERÊNCIA: o triângulo de ponta para baixo, branco de borda vermelha larga;
 * - PROIBIDO ESTACIONAR: o círculo branco de anel vermelho, o "E" preto e a barra vermelha em diagonal;
 * - PEDESTRES: o losango amarelo de filete preto com o pedestre andando;
 * - VELOCIDADE: o círculo branco de anel vermelho com o "40".
 *
 * De cima a placa aparece DE FRENTE, como a placa de loja e a placa de seta (a convenção do mapa de mesa: de cima de
 * verdade ela seria um risco): a chapa com a beira de alumínio à mostra, a pintura um nada desbotada pelo sol, e as
 * letras e os números em traço de ponta redonda. O GIRO É DESFEITO no desenho (`desgirarCena`): o texto fica sempre
 * de pé na tela e a sombra, sempre para baixo à direita. No chão, a sombra comprida do poste e a da chapa no alto.
 *
 * Na 3/4 (perfil `DERIVADO`, como a placa de seta) a chapa é um tampo no ar com a pintura inteira, e o poste é a coluna
 * fina debaixo da beira de baixo dela (fora do meio da chapa: a pintura sobe com a chapa, não com o poste).
 * Pegada de partida: 0,5 x 0,5 casa; o desenho escala com o menor lado. Sem material escolhido: as cores de placa são
 * fixas, contidas (o vermelho e o amarelo ficam abaixo de 0,6 de saturação, nenhum canal acima de 245).
 */
import { anel, cadeia, capsula, elipse, poligono, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { MontarMovel } from './contexto'
import { desgirarCena, quartosDoGiro } from './pipaDeitada'

/** As tintas de placa: vermelho, branco, amarelo e preto contidos; a beira de alumínio da chapa. */
const VERMELHO: MaterialDaPeca = { classe: 'liso', rgb: [0x9c, 0x4c, 0x44] }
const BRANCO: MaterialDaPeca = { classe: 'liso', rgb: [0xde, 0xdb, 0xd1] }
const AMARELO: MaterialDaPeca = { classe: 'liso', rgb: [0xc2, 0xa4, 0x5c] }
const PRETO: MaterialDaPeca = { classe: 'liso', rgb: [0x3e, 0x3d, 0x3c] }
const ALUMINIO: MaterialDaPeca = { classe: 'metal', rgb: [0x9a, 0x9b, 0x98] }
/** A meia pegada de partida (px do protótipo): as medidas abaixo valem nela. */
const MEIA_DE_PARTIDA = 14
/** A altura da chapa no poste, em casas (a sombra dela cai longe). */
const ALTURA = 1.35
/** Onde o poste encontra a chapa (px na pegada de partida, para baixo do meio) e o quanto a coluna passa da chapa. */
const PE_DO_POSTE = 10
const POSTE_A_MAIS = 0.5

type Desenho = (t: Traco, s: number) => void

/** O que cada desenho de placa recebe: as duas formas de pôr tinta na chapa. */
interface Traco {
  /** Uma chapa ou uma camada de tinta (a última por cima). */
  camada(f: Forma, mat: MaterialDaPeca, semente: number, contorno?: number): void
  /** Um traço de letra (a linha quebrada pelos pontos, de ponta redonda). */
  letra(pontos: readonly Ponto[], r: number, mat: MaterialDaPeca, semente: number): void
}

/** O sol e a poeira na pintura: manchas largas e o grão fino da tinta de placa. */
const texDesbotada: Textura = (_u, _v, x, y, _p, s) => {
  s[3] += ruido(x * 0.35 + 3, y * 0.35) * 0.045 + ruido(x * 1.4, y * 1.4 + 9) * 0.02
}

/** Os pontos da caixa unitária (0..1, y para baixo) levados para a caixa (x0, y0, w, h). */
function naCaixa(pontos: readonly Ponto[], x0: number, y0: number, w: number, h: number): Ponto[] {
  return pontos.map(([u, v]): Ponto => [x0 + u * w, y0 + v * h])
}

/** As letras e os números da caixa unitária, cada um uma lista de traços. */
const LETRAS: Readonly<Record<string, readonly (readonly Ponto[])[]>> = {
  P: [[[0, 1], [0, 0], [0.7, 0], [1, 0.15], [1, 0.39], [0.7, 0.54], [0, 0.54]]],
  A: [[[0, 1], [0.5, 0], [1, 1]], [[0.2, 0.66], [0.8, 0.66]]],
  R: [[[0, 1], [0, 0], [0.7, 0], [1, 0.14], [1, 0.37], [0.7, 0.51], [0, 0.51]], [[0.5, 0.51], [1, 1]]],
  E: [[[1, 0], [0, 0], [0, 1], [1, 1]], [[0, 0.5], [0.8, 0.5]]],
  '4': [[[0.74, 1], [0.74, 0], [0, 0.66], [1, 0.66]]],
}

/** Uma palavra centrada em (0, cy): a altura das letras `h`, a largura de cada uma `w` e o vão `vao`. */
function palavra(t: Traco, texto: string, cy: number, h: number, w: number, vao: number, r: number, mat: MaterialDaPeca, semente: number): void {
  const total = texto.length * w + (texto.length - 1) * vao
  ;[...texto].forEach((ch, i) => {
    const x0 = -total / 2 + i * (w + vao)
    for (const traco of LETRAS[ch] ?? []) t.letra(naCaixa(traco, x0, cy - h / 2, w, h), r, mat, semente + i)
  })
}

/** O polígono regular de `n` lados de raio `r` (ao canto), girado de `giro`. */
function regular(n: number, r: number, giro: number): Forma {
  const pontos: Ponto[] = Array.from({ length: n }, (_, i) => {
    const a = giro + (i / n) * Math.PI * 2
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
  return poligono(pontos)
}

const disco = (r: number): Forma => elipse(0, 0, r, r)

/** PARE: o octógono vermelho com o filete branco e as letras brancas. */
const pare: Desenho = (t, s) => {
  const oitavo = Math.PI / 8
  t.camada(regular(8, 13.4 * s, oitavo), ALUMINIO, 7201, 0.24)
  t.camada(regular(8, 12.7 * s, oitavo), VERMELHO, 7202)
  t.camada(regular(8, 11.6 * s, oitavo), BRANCO, 7203)
  t.camada(regular(8, 10.7 * s, oitavo), VERMELHO, 7204)
  palavra(t, 'PARE', 0.2 * s, 5 * s, 3.5 * s, 1.15 * s, 0.62 * s, BRANCO, 7210)
}

/** PREFERÊNCIA: o triângulo de ponta para baixo, a borda vermelha larga e o miolo branco. */
const preferencia: Desenho = (t, s) => {
  // Os cantos levados para o incentro (y = -0,48 casa de partida): cada camada é o mesmo triângulo, menor.
  const cantos: readonly Ponto[] = [[-12.6, -7.4], [12.6, -7.4], [0, 12.4]]
  const meio = -0.48
  const triangulo = (k: number): Forma => poligono(cantos.map(([x, y]): Ponto => [x * k * s, (meio + (y - meio) * k) * s]))
  t.camada(cadeiaFechada(triangulo(1.04), 0.8 * s), ALUMINIO, 7221, 0.24)
  t.camada(cadeiaFechada(triangulo(0.98), 0.9 * s), VERMELHO, 7222)
  t.camada(cadeiaFechada(triangulo(0.6), 0.5 * s), BRANCO, 7223)
}

/** O polígono com os cantos arredondados de `r` (a chapa de verdade não tem quina viva). */
function cadeiaFechada(f: Forma, r: number): Forma {
  return { b: [f.b[0] - r, f.b[1] - r, f.b[2] + r, f.b[3] + r], d: (x, y) => f.d(x, y) - r }
}

/** PROIBIDO ESTACIONAR: o anel vermelho, o "E" preto e a barra vermelha por cima, de cima à esquerda para baixo. */
const proibidoEstacionar: Desenho = (t, s) => {
  t.camada(disco(13.2 * s), ALUMINIO, 7231, 0.24)
  t.camada(disco(12.6 * s), VERMELHO, 7232)
  t.camada(disco(10 * s), BRANCO, 7233)
  palavra(t, 'E', 0, 8.4 * s, 4.8 * s, 0, 0.95 * s, PRETO, 7234)
  const d = 7 * s
  t.letra([[-d, -d], [d, d]], 1.25 * s, VERMELHO, 7236)
}

/** PEDESTRES: o losango amarelo de filete preto e o pedestre andando, de perfil para a direita. */
const pedestres: Desenho = (t, s) => {
  t.camada(regular(4, 13.6 * s, 0), ALUMINIO, 7241, 0.24)
  t.camada(regular(4, 12.9 * s, 0), PRETO, 7242)
  t.camada(regular(4, 11.7 * s, 0), AMARELO, 7243)
  const r = 0.72 * s
  t.camada(elipse(0.9 * s, -5.2 * s, 1.35 * s, 1.35 * s), PRETO, 7244)
  t.letra([[0.5 * s, -3.4 * s], [-0.4 * s, 1.1 * s]], r * 1.25, PRETO, 7245)
  t.letra([[-3.4 * s, -0.4 * s], [0.1 * s, -2.6 * s], [2.9 * s, -0.2 * s]], r, PRETO, 7246)
  t.letra([[-0.4 * s, 1.1 * s], [-2.8 * s, 3.6 * s], [-3.9 * s, 5.9 * s]], r, PRETO, 7247)
  t.letra([[-0.4 * s, 1.1 * s], [1.4 * s, 3.4 * s], [2.6 * s, 5.9 * s]], r, PRETO, 7248)
}

/** VELOCIDADE: o anel vermelho e o "40" preto (o quatro em traços, à esquerda; o zero, um anel de elipse). */
const velocidade: Desenho = (t, s) => {
  t.camada(disco(13.2 * s), ALUMINIO, 7251, 0.24)
  t.camada(disco(12.6 * s), VERMELHO, 7252)
  t.camada(disco(9.8 * s), BRANCO, 7253)
  const [h, w, r, meio] = [8.4 * s, 4.6 * s, 0.9 * s, 2.9 * s]
  for (const traco of LETRAS['4']) t.letra(naCaixa(traco, -meio - w / 2, -h / 2, w, h), r, PRETO, 7254)
  t.camada(anel(meio, 0, w / 2, h / 2, w / 2 - 2 * r, h / 2 - 2 * r), PRETO, 7256)
}

/** Monta a placa de pé NA TELA e devolve a cena ao referencial do objeto (o giro é desfeito: o texto fica de pé). */
function placa(desenho: Desenho): MontarMovel {
  return (c, cena) => {
    const s = Math.min(c.hw, c.hh) / MEIA_DE_PARTIDA
    const H = ALTURA * c.g
    const tela: Cena = { partes: [], sombras: [] }
    // O POSTE: a coluna fina debaixo da beira de baixo da chapa, um nada mais alta que ela (o topo dele é dela e não da
    // chapa); a peça vem antes da pintura, que a cobre de cima. A sombra comprida sai da coluna.
    const poste = elipse(0, PE_DO_POSTE * s, 0.95 * s, 0.95 * s)
    tela.sombras.push({ forma: poste, z: H + POSTE_A_MAIS, forca: 0.3 })
    tela.partes.push(c.peca(poste, ALUMINIO, { tabua: 0, bisel: 0.5 * s, contorno: 0.2, metal: 0.3, semente: 7200 }))
    // A chapa de alumínio (a 1ª camada de alumínio do desenho) é o contorno da placa: o tampo no ar tem a forma dela.
    let chapa: Forma | undefined
    const t: Traco = {
      camada(f, mat, semente, contorno = 0.06) {
        if (mat === ALUMINIO && !chapa) chapa = f
        tela.partes.push(
          mat === ALUMINIO
            ? c.peca(f, mat, { tabua: 0, bisel: 0.7 * s, contorno, metal: 0.3, semente })
            : c.peca(f, mat, { tabua: 0, bisel: 0.25 * s, contorno, textura: texDesbotada, semente }),
        )
      },
      letra(pontos, r, mat, semente) {
        tela.partes.push(c.peca(pontos.length === 2 ? capsula(pontos[0][0], pontos[0][1], pontos[1][0], pontos[1][1], r) : cadeia(pontos, r), mat, { tabua: 0, bisel: 0, contorno: 0, textura: texDesbotada, semente }))
      },
    }
    desenho(t, s)
    // A chapa no alto: um tampo no ar com a forma da placa (a sombra dela e a altura da 3/4); um disco aqui sobrava
    // cinza em volta do triângulo e do losango na 3/4.
    tela.sombras.push({ forma: chapa ?? disco(13 * s), z: H, solta: true, forca: 0.24 })
    // Sem giro a tela já é o objeto (`desgirarCena` só aceita de 1 a 3 quartos de volta).
    const quartos = quartosDoGiro(c.giro)
    if (quartos === 0) {
      cena.partes.push(...tela.partes)
      cena.sombras.push(...tela.sombras)
    } else desgirarCena(tela, quartos, cena)
  }
}

/** PARE, a 1ª versão (o desenho de `MONTADORES`). */
export const montarPlacaDeTransito: MontarMovel = placa(pare)
export const montarPlacaDeTransitoPreferencia: MontarMovel = placa(preferencia)
export const montarPlacaDeTransitoProibidoEstacionar: MontarMovel = placa(proibidoEstacionar)
export const montarPlacaDeTransitoPedestres: MontarMovel = placa(pedestres)
export const montarPlacaDeTransitoVelocidade: MontarMovel = placa(velocidade)

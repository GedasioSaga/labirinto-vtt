/**
 * CISTERNA de cima (pedido do mestre de 08/12/2026, o esgoto; só cenário): o poço grande e redondo aberto no chão. A
 * BORDA é um anel de blocos de pedra rentes ao chão, cada um do seu tom e da sua largura, com as quinas gastas e o
 * limo verde-oliva na beira de dentro, onde a umidade sobe; em volta, no chão, o anel úmido. Dentro, a PAREDE desce
 * em três fiadas de pedra que escurecem com a fundura (a de cima acesa do lado que olha para a luz, a sombra da borda
 * em meia-lua do outro lado), e lá embaixo o FUNDO escuro em degradê, com a água parada e um brilho fraco nela.
 *
 * A 25% de zoom sobram o anel claro da borda e o disco escuro com o ponto de brilho: um buraco fundo com água.
 *
 * É CHÃO (`ehMovelDoChao`), como o bueiro e o fosso do salão: nada sobe, a fundura é pintada; na 3/4 (DERIVADO, sem
 * sombra com altura) sai igual à vista de cima. As correntes por cima são a Corrente pendurada, que o mestre põe em
 * cima. Medidas do menor meio lado (3 x 3 casas de partida; esticada, continua redonda). Material: `pedra` (a borda e
 * a parede; padrão: granito). A água, o limo e o úmido são fixos.
 */
import { hash } from '../../ruido'
import { elipse, elipseGirada } from './formas'
import { ruido, texturaDaClasse, type MaterialDaPeca, type Textura } from './motor'
import type { MontarMovel } from './contexto'
import { anelExato, escuroDe, passo, pedraRustica, viradaParaALuz } from './fossoDeArena'
import { quartosDoGiro } from './pipaDeitada'

/** Os raios, em fração do menor meio lado: a beira de fora da borda e a boca (onde a parede começa a descer). */
const RAIO_DE_FORA = 0.95
const RAIO_DA_BOCA = 0.69
/** Quantos blocos dão a volta, o quanto a largura de cada um foge da média e o tom da borda (mais clara que o chão). */
const BLOCOS = 17
const LARGURA_VARIA = 0.3
const TOM_DA_BORDA = 0.94
/** As fiadas da parede, em fração do raio da boca (a perspectiva aperta as de baixo), e os blocos de cada uma. */
const FIADAS: readonly (readonly [number, number, number])[] = [
  [1, 0.875, 24],
  [0.875, 0.775, 21],
  [0.775, 0.69, 18],
]
/** Onde a parede acaba e começa o poço escuro, e onde a água aparece (fração do raio da boca). */
const PE_DA_PAREDE = 0.69
const BEIRA_DA_AGUA = 0.52
/** O quanto a parede acende virada para a luz e o quanto a fundura apaga (luz somada no fundo). */
const LUZ_DA_PAREDE = 0.22
const FUNDURA = 0.78
/** A pedra da parede, a água do fundo (verde-escura, a do esgoto), o limo e o úmido do chão. */
const AGUA: MaterialDaPeca = { classe: 'liso', rgb: [0x3a, 0x47, 0x3c] }
const LIMO = [0x5a, 0x63, 0x3c] as const
const UMIDO = [0x34, 0x3a, 0x2e] as const
const REFLEXO: MaterialDaPeca = { classe: 'liso', rgb: [0xa6, 0xb8, 0xa8] }

/**
 * O POÇO por dentro: as três fiadas de pedra (as juntas escuras, cada bloco do seu tom) que escurecem com a fundura e
 * acendem do lado que olha para a luz, o limo que escorre nelas e, abaixo do pé da parede, o escuro que desce até a
 * água parada (a ondinha larga mal se vê). Lido no referencial do objeto; a luz vem da tela (`viradaParaALuz`).
 */
function texDoPoco(rBoca: number, q: number, daPedra: Textura | null): Textura {
  return (u, v, x, y, p, s, escala) => {
    const r = Math.hypot(x, y)
    const rr = r / rBoca
    const fundo = passo(1, 0.42, rr)
    if (rr > PE_DA_PAREDE - 0.02) {
      if (daPedra !== null) daPedra(u, v, x, y, p, s, escala)
      const a = Math.atan2(y, x)
      let luz = 0
      for (const [i, [de, ate, n]] of FIADAS.entries()) {
        if (rr > de || rr < ate) continue
        // A junta de cima da fiada e as juntas de lado, desencontradas de uma fiada para a outra.
        const fatia = ((a / (2 * Math.PI)) * n + i * 0.5 + 10) % 1
        const deLado = Math.min(fatia, 1 - fatia) * ((2 * Math.PI * r) / n)
        const bloco = Math.floor(((a / (2 * Math.PI)) * n + i * 0.5 + 10) % n)
        luz += (hash(bloco, i, 8841) - 0.5) * 0.14
        luz -= passo(1.1, 0.2, (de - rr) * rBoca) * 0.32 + passo(1, 0.2, deLado) * 0.28
      }
      luz -= passo(1.1, 0.2, Math.abs(rr - PE_DA_PAREDE) * rBoca) * 0.3
      // A parede de dentro olha para o meio: acende do lado em que essa direção vai para a luz.
      luz += viradaParaALuz(-x / (r || 1), -y / (r || 1), q) * LUZ_DA_PAREDE * (1 - fundo)
      // O limo escorre da borda em fios largos.
      const limo = passo(0.05, 0.4, ruido(Math.cos(a) * 3.1 + 4, Math.sin(a) * 3.1) + ruido(r * 0.08, a * 2) * 0.3) * passo(1, 0.8, rr) * 0.55
      for (let k = 0; k < 3; k += 1) s[k] += (LIMO[k] - s[k]) * limo
      s[3] += luz - FUNDURA * fundo
      return
    }
    // O poço escuro e a água no fundo: a cor vai da pedra para a água, e a ondinha larga mal se vê.
    const agua = passo(PE_DA_PAREDE, BEIRA_DA_AGUA, rr)
    for (let k = 0; k < 3; k += 1) s[k] += (AGUA.rgb[k] - s[k]) * agua
    const onda = ruido(x * 0.06 + 2, y * 0.06 + 7) * 0.06 + ruido(x * 0.2, y * 0.2) * 0.02
    s[3] += onda * agua - FUNDURA * fundo + 0.1 * passo(BEIRA_DA_AGUA, 0, rr)
  }
}

/** A borda de pedra com o limo na beira de dentro (a umidade que sobe do poço) e o verde nas juntas. */
function texDaBorda(rBoca: number, k: number, daPedra: Textura | null): Textura {
  return (u, v, x, y, p, s, escala) => {
    if (daPedra !== null) daPedra(u, v, x, y, p, s, escala)
    const r = Math.hypot(x, y)
    const a = Math.atan2(y, x)
    const limo = passo(rBoca + 6 * k, rBoca + 0.8 * k, r) * passo(-0.2, 0.35, ruido(Math.cos(a) * 2.4 + 1, Math.sin(a) * 2.4 + 9) + ruido(x * 0.3, y * 0.3) * 0.35) * 0.6
    for (let i = 0; i < 3; i += 1) s[i] += (LIMO[i] - s[i]) * limo
    s[3] -= limo * 0.08
  }
}

export const montarCisterna: MontarMovel = (c, cena) => {
  const { hw, hh, peca: P } = c
  const pedra = c.m.pedra
  const daPedra = texturaDaClasse(pedra.classe)
  const L = cena.partes
  const R = Math.min(hw, hh)
  if (!(R > 0)) return
  const k = R / 84
  const rFora = R * RAIO_DE_FORA
  const rBoca = R * RAIO_DA_BOCA
  const q = quartosDoGiro(c.giro)
  // O escuro em que o pixel escuro demais é levantado: o da água funda (o poço não vira preto chapado).
  cena.corDoPiso = escuroDe(AGUA)

  // O ANEL ÚMIDO no chão em volta da borda, mole, sem beira.
  L.push(P(anelExato(0, 0, rFora - 2 * k, rFora + 5 * k), { classe: 'liso', rgb: UMIDO }, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.38, suave: 3 * k, semente: 9101 }))
  // O LEITO das juntas da borda: o disco escuro debaixo dos blocos.
  L.push(P(elipse(0, 0, rFora - 0.5 * k, rFora - 0.5 * k), pedra, { tabua: 0, bisel: 0.6, tom: 0.5, contorno: 0.24, semente: 9102 }))
  // O POÇO: a parede, o escuro e a água; a borda faz a sombra em meia-lua do lado da luz (o recesso).
  L.push(P(elipse(0, 0, rBoca + 0.6 * k, rBoca + 0.6 * k), pedra, { tabua: 0, bisel: 0, contorno: 0.2, tom: 0.78, recesso: { k: 11 * k, forca: 0.5 }, textura: texDoPoco(rBoca, q, daPedra), semente: 9103 }))
  // O BRILHO fraco da água lá no fundo e a volta da ondinha em torno dele.
  const rAgua = rBoca * BEIRA_DA_AGUA
  L.push(P(elipseGirada(rAgua * 0.22, rAgua * 0.3, rAgua * 0.46, rAgua * 0.12, -0.5), REFLEXO, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.32, suave: 2.2 * k, semente: 9104 }))
  L.push(P(anelExato(rAgua * 0.12, rAgua * 0.1, rAgua * 0.5, rAgua * 0.56), REFLEXO, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.07, suave: 1.2 * k, semente: 9105 }))

  // Os BLOCOS da borda: cada um da sua largura (a soma fecha a volta), do seu tom e com as quinas gastas; um ou outro
  // lascado na beira de fora.
  const borda = texDaBorda(rBoca, k, daPedra)
  const larguras = Array.from({ length: BLOCOS }, (_, i) => 1 + (hash(i, 3, 9110) - 0.5) * 2 * LARGURA_VARIA)
  const soma = larguras.reduce((a, b) => a + b, 0)
  let a0 = 0.17
  for (let i = 0; i < BLOCOS; i += 1) {
    const da = (2 * Math.PI * larguras[i]) / soma
    const lasca = hash(i, 4, 9110) < 0.3 ? hash(i, 5, 9110) : undefined
    const forma = pedraRustica(0, 0, rBoca, rFora - 1.6 * k * hash(i, 1, 9110), a0, da, 1.4 * k, 9120 + i, lasca)
    L.push(P(forma, pedra, { tabua: 0, arco: { cx: 0, cy: 0, r: (rBoca + rFora) / 2, a0: a0 + da / 2 }, bisel: 2.2 * k, tom: (0.9 + 0.18 * hash(i, 2, 9110)) * TOM_DA_BORDA, contorno: 0.26, textura: borda, semente: 9130 + i }))
    a0 += da
  }
}

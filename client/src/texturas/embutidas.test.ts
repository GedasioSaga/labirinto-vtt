/**
 * A BIBLIOTECA INICIAL medida, não só olhada: cada ladrilho
 * - repete sem emenda (a diferença entre a última coluna e a primeira é a de
 *   duas colunas vizinhas quaisquer);
 * - não estoura: sem branco puro, saturação no máximo a das cores de bioma do
 *   mapa do usuário (a mais forte, o #bd993f das dunas, tem croma 0,49), e o
 *   contraste de luz contido;
 * - não tem listra fina: a variação de pixel para pixel é pequena e parecida
 *   nas duas direções;
 * - sai igual toda vez (cada tela pinta a sua, e todas precisam ver o mesmo).
 */
import { describe, expect, it } from 'vitest'
import {
  AREIAS_DA_ARTE_NOVA, ASSOALHOS_DA_ARTE_NOVA, CAVERNAS_DA_ARTE_NOVA, CLAROS_DA_ARTE_NOVA, FOLHICOS_DA_ARTE_NOVA,
  GRAMAS_DA_ARTE_NOVA, LAJES_DA_ARTE_NOVA, NEVES_DA_ARTE_NOVA, TERRAS_DA_ARTE_NOVA, VULCANICAS_DA_ARTE_NOVA,
} from './chaos/daArteNova'
import { TEXTURAS_EMBUTIDAS } from './embutidas'
import { pixelsDoLadrilho } from './ladrilhos'

/** Mede na metade da resolução de verdade de cada ladrilho (256 → 128, 512 → 256): o mesmo pixel em toda textura. */
const LADO_PADRAO = 256

interface Medidas {
  emendaX: number
  emendaY: number
  vizinhoX: number
  vizinhoY: number
  maiorCanal: number
  cromaMedia: number
  cromaMaxima: number
  desvioDaLuz: number
  faixaDaLuz: number
}

function luzDe(d: Uint8ClampedArray, i: number): number {
  return (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255
}

function medir(d: Uint8ClampedArray, lado: number): Medidas {
  const L = (x: number, y: number) => luzDe(d, (y * lado + x) * 4)
  let emendaX = 0
  let emendaY = 0
  let vizinhoX = 0
  let vizinhoY = 0
  for (let k = 0; k < lado; k += 1) {
    emendaX += Math.abs(L(lado - 1, k) - L(0, k))
    emendaY += Math.abs(L(k, lado - 1) - L(k, 0))
  }
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado - 1; x += 1) {
      vizinhoX += Math.abs(L(x + 1, y) - L(x, y))
      vizinhoY += Math.abs(L(y, x + 1) - L(y, x))
    }
  }
  const luzes: number[] = []
  let maiorCanal = 0
  let somaCroma = 0
  let cromaMaxima = 0
  for (let i = 0; i < d.length; i += 4) {
    maiorCanal = Math.max(maiorCanal, d[i], d[i + 1], d[i + 2])
    const croma = (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255
    somaCroma += croma
    cromaMaxima = Math.max(cromaMaxima, croma)
    luzes.push(luzDe(d, i))
  }
  const media = luzes.reduce((a, b) => a + b, 0) / luzes.length
  const desvio = Math.sqrt(luzes.reduce((a, b) => a + (b - media) ** 2, 0) / luzes.length)
  const ordem = [...luzes].sort((a, b) => a - b)
  const faixa = ordem[Math.floor(ordem.length * 0.99)] - ordem[Math.floor(ordem.length * 0.01)]
  return {
    emendaX: emendaX / lado,
    emendaY: emendaY / lado,
    vizinhoX: vizinhoX / (lado * (lado - 1)),
    vizinhoY: vizinhoY / (lado * (lado - 1)),
    maiorCanal,
    cromaMedia: somaCroma / (d.length / 4),
    cromaMaxima,
    desvioDaLuz: desvio,
    faixaDaLuz: faixa,
  }
}

/** O nome que o painel mostra: o da textura e, quando ela é uma forma de um grupo, o da forma. */
function rotulo(t: (typeof TEXTURAS_EMBUTIDAS)[number]): string {
  return t.forma === undefined ? t.nome : `${t.nome} (${t.forma.nome})`
}

describe('biblioteca inicial de texturas', () => {
  it('tem as texturas pedidas (os chãos de masmorra no fim), com id e nome únicos', () => {
    const ids = TEXTURAS_EMBUTIDAS.map((t) => t.id)
    // O Cascalho (CHÃO E CAMINHO, 12/11/2026) logo depois da Terra; os Pisos de madeira, os Pisos de pedra e a Base
    // militar (14/11/2026) no fim, depois do Chão de metal; as Pedras com lama (15/11/2026) no fim dos Pisos de pedra.
    // O lote das referências (15/11/2026): a Grama escura no fim do Campo, o Mármore negro e a Moldura entalhada no fim
    // dos Pisos de pedra, e os Pisos de cerâmica, o Linóleo verde e a Rua de tijolos no fim da lista.
    // A leva de 24/11/2026: a Terra rachada depois da Terra, as Lajotas de masmorra, as Tábuas com frestas e o Ladrilho
    // azulado no fim dos cartões deles, e o Tijolo de cela, o Granito salpicado e o Lajeado poligonal no fim da lista.
    expect(ids).toEqual([
      // A arte nova (22/12/2026, item 16): as areias com ondinhas, as quatro gramas, o folhiço, a terra batida e os pisos gastos, cada
      // cartão logo depois do parente de antes.
      'areia', 'duna', 'areia-com-ondas', 'areia-com-ondas-em-pe', 'areia-com-ondas-molhada', 'areia-com-ondas-deserto', 'areia-com-ondas-laranja',
      // As areias em volta das cidades (30/12/2026).
      'areia-do-deserto', 'areia-de-ferro', 'neve-em-volta', 'mata-em-volta', 'pantano-em-volta', 'terra-seca-em-volta',
      'grama', 'grama-amarela', 'grama-morta', 'grama-escura', 'grama-calma', 'grama-seca',
      'grama-de-laminas', 'grama-de-laminas-curta', 'grama-de-laminas-alta', 'grama-de-laminas-mata', 'grama-de-laminas-noite',
      'grama-com-folhagem-miuda', 'grama-com-folhagem', 'grama-com-folhagem-mata', 'grama-com-folhagem-noite',
      'capim-de-outono', 'capim-de-outono-ferrugem', 'capim-de-outono-seco', 'grama-gasta', 'grama-gasta-umida', 'grama-gasta-cinza', 'grama-gasta-terra',
      'floresta', 'bosque', 'pinheiros', 'chao-de-floresta', 'folhico-da-mata', 'folhico-da-mata-ralo', 'folhico-da-mata-molhado', 'folhico-da-mata-noite',
      'pantano', 'terra', 'terra-rachada', 'terra-batida', 'terra-batida-lisa', 'terra-batida-ocre', 'terra-batida-escura', 'terra-batida-fria',
      'cascalho', 'pedra', 'neve', 'conves', 'lajotas', 'lajotas-escuras', 'piso-de-masmorra', 'calcamento', 'chao-de-metal', 'chao-de-metal-xadrez', 'chao-de-metal-grade', 'chao-de-metal-paineis',
      'assoalho-claro', 'tabua-envernizada', 'taco-espinha', 'parque-cesta', 'madeira-gasta', 'troncos', 'tabuas-com-frestas', 'assoalho-empenado', 'assoalho-empenado-avermelhado', 'assoalho-empenado-bege', 'assoalho-empenado-em-pe', 'assoalho-empenado-remendado',
      'paralelepipedo', 'marmore', 'pedra-musgo', 'laje-de-templo', 'rocha-de-caverna', 'basalto-hexagonal', 'pedras-com-lama', 'marmore-negro', 'moldura-entalhada', 'marmore-com-faixa', 'marmore-com-faixa-em-pe', 'ladrilho-azulado', 'laje-gasta', 'laje-gasta-mato', 'laje-gasta-terra', 'laje-gasta-areia', 'laje-gasta-patio',
      // O 2º lote da arte nova: três lajes de interior e as duas cavernas depois delas, as neves depois do gelo, a
      // vulcânica entre as cinzas e o basalto, e o claro de sol depois da sombra de pintar.
      'laje-de-quina-clara', 'laje-de-quina-clara-gasta', 'laje-de-quina-clara-trincada', 'laje-de-quina-clara-falhada', 'laje-de-quina-clara-com-areia',
      'lajeado-miudo', 'lajeado-miudo-tabaco', 'lajeado-miudo-ardosia', 'lajeado-miudo-falhado', 'blocos-misturados', 'blocos-misturados-miudo', 'blocos-misturados-mordido', 'blocos-misturados-noite',
      'caverna-lisa', 'caverna-lisa-quase-lisa', 'caverna-lisa-esverdeada', 'caverna-lisa-petroleo', 'caverna-lisa-lilas',
      'caverna-de-lascas', 'caverna-de-lascas-cinza', 'caverna-de-lascas-terra', 'caverna-de-lascas-laranja', 'caverna-de-lascas-clara',
      // O subsolo (29/12/2026): três cartões de duas formas, logo depois das cavernas de antes.
      'caverna-com-cristais', 'caverna-com-cristais-ambar', 'caverna-umida', 'caverna-umida-musgo', 'tunel-com-rodas', 'tunel-com-rodas-em-pe',
      'concreto', 'asfalto-faixa', 'lona-camuflagem', 'piso-de-borracha', 'chapa-de-pouso',
      'azulejo-verde', 'azulejo-branco', 'losangos-bege', 'losangos-amarelos', 'escamas-cinza', 'estrelinhas', 'bolinhas-pretas',
      'linoleo-verde', 'rua-de-tijolos', 'tijolo-de-cela', 'granito-salpicado', 'lajeado-poligonal',
      'tabuleiro-marmore', 'tabuleiro-madeira', 'tabuleiro-jardim', 'tabuleiro-vermelho', 'tabuleiro-diagonal',
      // O cartão Esgoto (08/12/2026): as Lajotas do esgoto e a Galeria redonda logo antes do Tijolo de esgoto.
      'chao-de-mina', 'lajotas-do-esgoto', 'galeria-redonda', 'tijolo-de-esgoto', 'calcada-em-leque', 'rua-de-lama',
      'terra-arada', 'neve-pisada', 'gelo', 'neve-de-cacos', 'neve-de-cacos-grandes', 'neve-de-cacos-manchas', 'neve-de-cacos-luar',
      'neve-com-cisco', 'neve-com-cisco-rala', 'neve-com-cisco-cheia', 'neve-rala', 'neve-rala-cheia', 'neve-rala-terra',
      'cinzas', 'pedra-vulcanica', 'pedra-vulcanica-calma', 'pedra-vulcanica-chocolate', 'pedra-vulcanica-quente', 'basalto-com-brasa', 'mosaico-de-engrenagem',
      // A casa de máquinas (29/12/2026): quatro cartões de duas formas, ao lado do mosaico.
      'ferro-rebitado', 'ferro-rebitado-latao', 'grade-sobre-o-vao', 'grade-sobre-o-vao-canos', 'piso-de-latao', 'piso-de-latao-losangos', 'madeira-com-friso', 'madeira-com-friso-em-pe',
      // As bases no céu (30/12/2026): três cartões de duas formas.
      'pedra-do-ceu', 'pedra-do-ceu-fiadas', 'mosaico-do-ceu', 'mosaico-do-ceu-escamas', 'grade-sobre-a-nuvem', 'grade-sobre-a-nuvem-remendada',
      // A base de transmissão (30/12/2026): um cartão de sete formas.
      'laje-de-base', 'laje-de-base-faixa-azul', 'laje-de-base-faixa-azul-em-pe', 'laje-de-base-faixa-vermelha', 'laje-de-base-faixa-vermelha-em-pe', 'laje-de-base-faixa-amarela', 'laje-de-base-faixa-amarela-em-pe',
      'faixa-de-pedestres', 'faixa-de-pedestres-em-pe', 'calcada-portuguesa', 'arenito-em-lajes',
      // A leva de 14/12/2026: o cartão Chapa de ferro e o piso manchado.
      'chapa-enferrujada', 'chapa-azulada', 'chapa-vinho', 'chao-manchado-de-composto',
      // E a sombra de pintar por cima de outro chão.
      'sombra-lisa', 'claro-de-sol', 'claro-de-sol-dia', 'claro-de-sol-luar',
      // A leva de 15/12/2026.
      'grade-sobre-composto',
      'placa-creme',
      'faixa-de-perigo',
      'mar-de-fumaca',
      'mar-de-fumaca-escura',
      // O vulcão (30/12/2026): três cartões de duas formas, no fim.
      'crosta-com-brasa', 'crosta-com-brasa-viva', 'cinza-funda', 'cinza-funda-com-pedras', 'obsidiana', 'obsidiana-com-brasa',
      // O dieselpunk (31/12/2026): seis cartões de duas formas.
      'concreto-com-trilho', 'concreto-com-trilho-em-pe', 'chapa-xadrez', 'chapa-xadrez-com-oleo', 'grelha-sobre-vapor', 'grelha-sobre-vapor-verde',
      'ladrilho-de-fabrica', 'ladrilho-de-fabrica-gasto', 'asfalto-com-oleo', 'asfalto-com-oleo-remendado', 'patio-de-carvao', 'patio-de-carvao-com-trilha',
      // A Marinha (31/12/2026): quatro cartões de duas formas.
      'conves-de-navio', 'conves-de-navio-cinzento', 'chapa-antiderrapante', 'chapa-antiderrapante-azul', 'patio-rosa-dos-ventos', 'patio-rosa-dos-ventos-gasto', 'concreto-do-cais', 'concreto-do-cais-molhado',
      // O frostpunk (31/12/2026): seis cartões de duas formas e a neve derretida, no fim.
      'neve-de-rua', 'neve-de-rua-com-treno', 'gelo-rachado', 'gelo-rachado-com-neve', 'passarela-com-neve', 'passarela-com-neve-em-pe',
      'chapa-aquecida', 'chapa-aquecida-fria', 'grelha-com-gelo', 'grelha-com-gelo-apagada', 'terra-congelada', 'terra-congelada-com-geada', 'neve-derretida',
    ])
    // As formas de um grupo dividem o nome do cartão; o nome da forma as separa.
    expect(new Set(TEXTURAS_EMBUTIDAS.map(rotulo)).size).toBe(ids.length)
  })

  for (const textura of TEXTURAS_EMBUTIDAS) {
    describe(rotulo(textura), () => {
      const LADO = (textura.lado ?? LADO_PADRAO) / 2
      const pixels = pixelsDoLadrilho(textura.cor, LADO)
      const m = medir(pixels, LADO)

      it('repete sem emenda nas duas direções', () => {
        // A emenda é só mais um par de vizinhos: no máximo 1,6 vez a média deles (e algum ruído de amostra).
        expect(m.emendaX).toBeLessThanOrEqual(m.vizinhoX * 1.6 + 0.004)
        expect(m.emendaY).toBeLessThanOrEqual(m.vizinhoY * 1.6 + 0.004)
      })

      it('não estoura: sem branco puro, saturação e contraste contidos', () => {
        expect(m.maiorCanal).toBeLessThanOrEqual(245)
        expect(m.cromaMaxima).toBeLessThanOrEqual(0.5)
        expect(m.cromaMedia).toBeLessThanOrEqual(0.42)
        expect(m.desvioDaLuz).toBeLessThanOrEqual(0.09)
        expect(m.faixaDaLuz).toBeLessThanOrEqual(0.4)
      })

      it('não tem listra fina: pouca variação de pixel a pixel, igual nas duas direções', () => {
        expect(m.vizinhoX).toBeLessThanOrEqual(0.035)
        expect(m.vizinhoY).toBeLessThanOrEqual(0.035)
        if (textura.casas !== undefined) {
          // Chão desenhado (tábua, lajota): a junta se repete numa direção por
          // natureza. Em troca, ela tem de ser macia: metade da variação de
          // pixel a pixel que as outras podem ter, nas duas direções.
          expect(Math.max(m.vizinhoX, m.vizinhoY)).toBeLessThanOrEqual(0.0175)
          return
        }
        const razao = m.vizinhoX / m.vizinhoY
        expect(razao).toBeGreaterThan(0.6)
        expect(razao).toBeLessThan(1 / 0.6)
      })

      it('sai igual toda vez, e a volta inteira (u + 1) cai na mesma cor', () => {
        expect(pixelsDoLadrilho(textura.cor, 16)).toEqual(pixelsDoLadrilho(textura.cor, 16))
        for (const [u, v] of [
          [0.13, 0.71],
          [0.5, 0.02],
          [0.97, 0.44],
        ]) {
          const a = textura.cor(u, v)
          const b = textura.cor(u + 1, v + 1)
          for (const desloca of [16, 8, 0]) expect(Math.abs(((a >> desloca) & 255) - ((b >> desloca) & 255))).toBeLessThanOrEqual(2)
        }
      })
    })
  }
})

/** Fração dos pixels (amostrados numa grade de 128×128) cujo vermelho fica abaixo de `limite`. */
function fracaoComVermelhoAbaixo(cor: (u: number, v: number) => number, limite: number): number {
  const n = 128
  let conta = 0
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (((cor((x + 0.5) / n, (y + 0.5) / n) >> 16) & 255) < limite) conta += 1
  return conta / (n * n)
}

function texturaDe(id: string) {
  const t = TEXTURAS_EMBUTIDAS.find((x) => x.id === id)
  if (t === undefined) throw new Error(`a textura ${id} sumiu da biblioteca`)
  return t
}

describe('Bosque e Pântano (pedido de 10/10/2026)', () => {
  it('Bosque: as copas da Floresta, espaçadas, com o capim aparecendo entre elas', () => {
    // A copa tem o vermelho baixo das cores da Floresta (#177c5c...); o capim, não.
    const copa = fracaoComVermelhoAbaixo(texturaDe('bosque').cor, 56)
    expect(copa).toBeGreaterThan(0.15)
    expect(copa).toBeLessThan(0.45)
    // A Floresta continua fechada: quase tudo é copa.
    expect(fracaoComVermelhoAbaixo(texturaDe('floresta').cor, 56)).toBeGreaterThan(0.9)
  })

  it('Pântano: água em parte do chão (nem lago nem campo), com período três vezes o de antes', () => {
    // A água (#2f6b66, #3d7f77) tem o vermelho bem abaixo do mato (#5c8f71, #6f9673).
    const agua = fracaoComVermelhoAbaixo(texturaDe('pantano').cor, 66)
    expect(agua).toBeGreaterThan(0.2)
    expect(agua).toBeLessThan(0.5)
    expect(texturaDe('pantano').escala).toBeGreaterThanOrEqual(3 * 48)
  })

  it('Chão de floresta: o verde escuro do mapa (#1f3a1f), sem copa nem preto, e de contraste baixo', () => {
    const lado = 128
    const d = pixelsDoLadrilho(texturaDe('chao-de-floresta').cor, lado)
    const m = medir(d, lado)
    // Escuro, mas não preto: a luz média perto da do #1f3a1f (~0,19).
    const luzMedia = Array.from({ length: lado * lado }, (_, k) => luzDe(d, k * 4)).reduce((a, b) => a + b, 0) / (lado * lado)
    expect(luzMedia).toBeGreaterThan(0.15)
    expect(luzMedia).toBeLessThan(0.26)
    // Contraste baixo (pino, nome e ficha leem por cima): bem abaixo do limite das outras.
    expect(m.desvioDaLuz).toBeLessThan(0.03)
    expect(m.faixaDaLuz).toBeLessThan(0.12)
  })

  it('ladrilho grande só com mais pixels: nenhuma textura fica com menos de 3,5 pixels por px do protótipo', () => {
    for (const t of TEXTURAS_EMBUTIDAS) expect((t.lado ?? LADO_PADRAO) / t.escala).toBeGreaterThanOrEqual(3.5)
  })
})

describe('chãos de masmorra, medidos em casas da grade', () => {
  const luzDaCor = (c: number) => (0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255)) / 255

  it('Convés: quatro tábuas por casa (a junta escurece entre elas), oito casas por ladrilho', () => {
    const conves = texturaDe('conves')
    expect(conves.casas).toBe(8)
    const filas = 8 * 4
    let juntaMaisEscura = 0
    let total = 0
    for (let k = 0; k < filas; k += 1) {
      for (const u of [0.11, 0.37, 0.62, 0.89]) {
        // Com a meia tábua de deslocamento, a junta da fila k fica em (k - 0,5)/32 e o meio da tábua em k/32.
        const junta = luzDaCor(conves.cor(u, (k + 0.5) / filas))
        const meio = luzDaCor(conves.cor(u, k / filas))
        if (junta < meio) juntaMaisEscura += 1
        total += 1
      }
    }
    expect(juntaMaisEscura / total).toBeGreaterThan(0.9)
  })

  it('Lajotas: pedra clara (entre o cinza e o bege), sem branco', () => {
    const d = pixelsDoLadrilho(texturaDe('lajotas').cor, 128)
    let soma = 0
    for (let i = 0; i < d.length; i += 4) soma += luzDe(d, i)
    const media = soma / (d.length / 4)
    expect(media).toBeGreaterThan(0.7)
    expect(media).toBeLessThan(0.85)
  })
})

/** FNV-1a de 32 bits dos pixels: a impressão digital do ladrilho. */
function impressaoDigital(d: Uint8ClampedArray): number {
  let h = 0x811c9dc5
  for (let i = 0; i < d.length; i += 1) h = Math.imul(h ^ d[i], 0x01000193) >>> 0
  return h
}

describe('Lajotas de pedra em duas formas, Clara e Escura (pedido de 10/10/2026)', () => {
  it('as duas formam o grupo "lajotas": a clara primeiro, com o mesmo nome de cartão', () => {
    expect(texturaDe('lajotas').forma).toEqual({ grupo: 'lajotas', nome: 'Clara' })
    expect(texturaDe('lajotas-escuras').forma).toEqual({ grupo: 'lajotas', nome: 'Escura' })
    expect(texturaDe('lajotas-escuras').nome).toBe(texturaDe('lajotas').nome)
    expect(texturaDe('lajotas-escuras').casas).toBe(texturaDe('lajotas').casas)
    expect(texturaDe('lajotas-escuras').lado).toBe(texturaDe('lajotas').lado)
  })

  it('a Clara é pixel a pixel a de antes: mapa salvo com Lajotas não muda', () => {
    // Medida na versão de 3ee11a2b, antes da forma Escura existir.
    expect(impressaoDigital(pixelsDoLadrilho(texturaDe('lajotas').cor, 128))).toBe(1658562967)
  })

  it('a Escura é grafite neutro: escura sem ser preta, sem tom, a junta mais escura que a pedra', () => {
    const escura = texturaDe('lajotas-escuras')
    const d = pixelsDoLadrilho(escura.cor, 128)
    let soma = 0
    let menorCanal = 255
    let maiorCroma = 0
    for (let i = 0; i < d.length; i += 4) {
      soma += luzDe(d, i)
      menorCanal = Math.min(menorCanal, d[i], d[i + 1], d[i + 2])
      maiorCroma = Math.max(maiorCroma, Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]))
    }
    const media = soma / (d.length / 4)
    // A pedra #4a4946 tem luz ~0,28; a junta #353432 puxa um pouco para baixo.
    expect(media).toBeGreaterThan(0.24)
    expect(media).toBeLessThan(0.31)
    // Sem preto: nem a junta desce do #282828.
    expect(menorCanal).toBeGreaterThanOrEqual(0x28)
    // Grafite neutro: no máximo uns poucos níveis entre o canal maior e o menor.
    expect(maiorCroma).toBeLessThanOrEqual(8)
    // A junta horizontal (entre duas filas) escurece a pedra, nunca clareia.
    const filas = 16
    let juntaMaisEscura = 0
    let total = 0
    for (let k = 0; k < filas; k += 1) {
      for (const u of [0.11, 0.37, 0.62, 0.89]) {
        // Com a meia fila de deslocamento, a junta da fila k fica em (k + 0,5)/16 e o meio da lajota em k/16.
        const junta = luzDaCor(escura.cor(u, (k + 0.5) / filas))
        const meio = luzDaCor(escura.cor(u, k / filas))
        if (junta < meio) juntaMaisEscura += 1
        total += 1
      }
    }
    expect(juntaMaisEscura / total).toBeGreaterThan(0.9)
  })
})

function luzDaCor(c: number): number {
  return (0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255)) / 255
}

/** A cor média do ladrilho e a luz de cada pixel. */
function mediaELuzes(d: Uint8ClampedArray): { r: number; g: number; b: number; croma: number; luzes: number[] } {
  let r = 0
  let g = 0
  let b = 0
  let croma = 0
  const luzes: number[] = []
  for (let i = 0; i < d.length; i += 4) {
    r += d[i]
    g += d[i + 1]
    b += d[i + 2]
    croma += (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255
    luzes.push(luzDe(d, i))
  }
  const n = d.length / 4
  return { r: r / n, g: g / n, b: b / n, croma: croma / n, luzes }
}

/** Matiz em graus (0 = vermelho, 60 = amarelo, 120 = verde) de uma cor com r ≥ g ≥ b ou g ≥ r ≥ b. */
function matiz(r: number, g: number, b: number): number {
  const maior = Math.max(r, g, b)
  const menor = Math.min(r, g, b)
  if (maior === r) return (60 * (g - b)) / (maior - menor)
  return 60 * (2 + (b - r) / (maior - menor))
}

function correlacao(a: readonly number[], b: readonly number[]): number {
  const ma = a.reduce((s, x) => s + x, 0) / a.length
  const mb = b.reduce((s, x) => s + x, 0) / b.length
  let cov = 0
  let va = 0
  let vb = 0
  for (let i = 0; i < a.length; i += 1) {
    cov += (a[i] - ma) * (b[i] - mb)
    va += (a[i] - ma) ** 2
    vb += (b[i] - mb) ** 2
  }
  return cov / Math.sqrt(va * vb)
}

/** A digital (FNV-1a, 128 px) do ladrilho do Campo verde desde 10/11/2026. */
const DIGITAL_DO_CAMPO_VERDE = 1606870568

/** Média de caixa (`caixa` px, ímpar por construção) nas duas direções, dando a volta: o ladrilho repete. */
function borrarNaVolta(v: Float64Array, lado: number, caixa: number): Float64Array {
  const meia = Math.floor(caixa / 2)
  const linhas = new Float64Array(lado * lado)
  const saida = new Float64Array(lado * lado)
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      let s = 0
      for (let k = -meia; k <= meia; k += 1) s += v[y * lado + ((x + k + lado) % lado)]
      linhas[y * lado + x] = s / (2 * meia + 1)
    }
  }
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      let s = 0
      for (let k = -meia; k <= meia; k += 1) s += linhas[((y + k + lado) % lado) * lado + x]
      saida[y * lado + x] = s / (2 * meia + 1)
    }
  }
  return saida
}

function desvio(v: Float64Array): number {
  let media = 0
  for (const x of v) media += x
  media /= v.length
  let soma = 0
  for (const x of v) soma += (x - media) ** 2
  return Math.sqrt(soma / v.length)
}

describe('Campo em duas formas, Verde e Amarelo (pedido de 13/10/2026)', () => {
  it('as duas formam o grupo "grama": a verde primeiro, com o mesmo nome de cartão e o mesmo tamanho', () => {
    expect(texturaDe('grama').forma).toEqual({ grupo: 'grama', nome: 'Verde' })
    expect(texturaDe('grama-amarela').forma).toEqual({ grupo: 'grama', nome: 'Amarelo' })
    expect(texturaDe('grama-amarela').nome).toBe(texturaDe('grama').nome)
    expect(texturaDe('grama-amarela').escala).toBe(texturaDe('grama').escala)
    expect(texturaDe('grama-amarela').lado).toBe(texturaDe('grama').lado)
  })

  it('a Verde é pixel a pixel a do campo que não repete (10/11/2026): daqui em diante, só muda de propósito', () => {
    // Até 10/11/2026 a digital era 1018597982 (a de 07a2a7e2, antes da forma Amarela). O mestre pediu a grama sem o
    // padrão repetido: as manchas e as moitas saíram do ladrilho (hoje vêm da posição no mapa, `vidaDoCampo`) e o
    // ladrilho ficou só com o capim de perto. A cor média é a de antes (teste em `meioTermo/chaoNoMundo.test.ts`).
    expect(impressaoDigital(pixelsDoLadrilho(texturaDe('grama').cor, 128))).toBe(DIGITAL_DO_CAMPO_VERDE)
  })

  it('o ladrilho do Campo não tem marco: borrado em 8% do lado, quase não sobra mancha de luz nem de tom para repetir', () => {
    // O que tem o tamanho de uma moita volta a cada ladrilho (3 casas no mapa) e vira grade. Antes de 10/11/2026 o
    // ladrilho borrado guardava 1,49 nível de luz e 10,5 de tom (R - B) no Verde (4,3 no Amarelo): eram as manchas.
    for (const id of ['grama', 'grama-amarela', 'grama-escura']) {
      const lado = 128
      const d = pixelsDoLadrilho(texturaDe(id).cor, lado)
      const luz = new Float64Array(lado * lado)
      const tom = new Float64Array(lado * lado)
      for (let i = 0; i < lado * lado; i += 1) {
        luz[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]
        tom[i] = d[i * 4] - d[i * 4 + 2]
      }
      const caixa = Math.round(lado * 0.08)
      expect(desvio(borrarNaVolta(borrarNaVolta(luz, lado, caixa), lado, caixa)), `${id}: mancha de luz`).toBeLessThan(0.9)
      expect(desvio(borrarNaVolta(borrarNaVolta(tom, lado, caixa), lado, caixa)), `${id}: mancha de tom`).toBeLessThan(1)
    }
  })

  it('o Campo declara a vida que o ladrilho deixou de ter (tom largo, moitas e touceiras por posição), e fora ele só a arte nova', () => {
    expect(texturaDe('grama').vida).toBeDefined()
    expect(texturaDe('grama-amarela').vida).toBeDefined()
    expect(texturaDe('grama-escura').vida).toBeDefined()
    // Os 80 chãos de 22/12/2026 (item 16) já nasceram com ela: a mancha larga nunca mora no ladrilho.
    const daArteNova = new Set([
      ...AREIAS_DA_ARTE_NOVA, ...GRAMAS_DA_ARTE_NOVA, ...FOLHICOS_DA_ARTE_NOVA, ...TERRAS_DA_ARTE_NOVA, ...ASSOALHOS_DA_ARTE_NOVA, ...LAJES_DA_ARTE_NOVA,
      ...CAVERNAS_DA_ARTE_NOVA, ...NEVES_DA_ARTE_NOVA, ...VULCANICAS_DA_ARTE_NOVA, ...CLAROS_DA_ARTE_NOVA,
    ])
    expect(daArteNova.size).toBe(80)
    expect([...daArteNova].filter((t) => t.vida === undefined)).toEqual([])
    expect(TEXTURAS_EMBUTIDAS.filter((t) => t.vida !== undefined && !daArteNova.has(t)).map((t) => t.id)).toEqual([
      'grama', 'grama-amarela', 'grama-escura', 'grama-calma', 'grama-seca',
      // As duas cavernas do subsolo (29/12/2026); o túnel com marca de roda é o Chão de mina com sulcos, e não tem vida como ele.
      'caverna-com-cristais', 'caverna-com-cristais-ambar', 'caverna-umida', 'caverna-umida-musgo',
      // O vulcão (30/12/2026).
      'crosta-com-brasa', 'crosta-com-brasa-viva', 'cinza-funda', 'cinza-funda-com-pedras', 'obsidiana', 'obsidiana-com-brasa',
      // A Marinha (31/12/2026): quatro cartões de duas formas.
      'conves-de-navio', 'conves-de-navio-cinzento', 'chapa-antiderrapante', 'chapa-antiderrapante-azul', 'patio-rosa-dos-ventos', 'patio-rosa-dos-ventos-gasto', 'concreto-do-cais', 'concreto-do-cais-molhado',
    ])
  })

  it('a Escura (lote das referências, 15/11/2026) é a quarta forma: verde fundo e apagado, com o desenho da Verde', () => {
    expect(texturaDe('grama-escura').forma).toEqual({ grupo: 'grama', nome: 'Escura' })
    expect(texturaDe('grama-escura').nome).toBe(texturaDe('grama').nome)
    expect(texturaDe('grama-escura').escala).toBe(texturaDe('grama').escala)
    expect(texturaDe('grama-escura').lado).toBe(texturaDe('grama').lado)
    const verde = mediaELuzes(pixelsDoLadrilho(texturaDe('grama').cor, 128))
    const escura = mediaELuzes(pixelsDoLadrilho(texturaDe('grama-escura').cor, 128))
    const luzMedia = (l: readonly number[]) => l.reduce((s, x) => s + x, 0) / l.length
    // Fundo: bem mais escura que a Verde, sem chegar ao breu (a ficha e a árvore ainda leem por cima).
    expect(luzMedia(escura.luzes)).toBeLessThan(luzMedia(verde.luzes) - 0.15)
    expect(luzMedia(escura.luzes)).toBeGreaterThan(0.3)
    // Verde de grama (nem a mata azulada da Floresta, ~160°, nem oliva), e apagada: no máximo a saturação da Verde.
    const m = matiz(escura.r, escura.g, escura.b)
    expect(m).toBeGreaterThan(95)
    expect(m).toBeLessThan(130)
    expect(escura.croma).toBeLessThanOrEqual(verde.croma)
    // O mesmo desenho: tufos e domos nos mesmos lugares.
    expect(correlacao(escura.luzes, verde.luzes)).toBeGreaterThan(0.85)
  })

  it('a Amarela é palha dourada contida (nem limão nem laranja), com a luz e o desenho da Verde', () => {
    const verde = mediaELuzes(pixelsDoLadrilho(texturaDe('grama').cor, 128))
    const amarela = mediaELuzes(pixelsDoLadrilho(texturaDe('grama-amarela').cor, 128))
    // Dourado: o vermelho passa o verde, que passa bem o azul; matiz entre o
    // laranja (~30°) e o limão (~58°), longe dos dois.
    expect(amarela.r).toBeGreaterThan(amarela.g)
    expect(amarela.g).toBeGreaterThan(amarela.b + 40)
    const m = matiz(amarela.r, amarela.g, amarela.b)
    expect(m).toBeGreaterThan(40)
    expect(m).toBeLessThan(52)
    // Contida: no máximo a saturação média da Verde.
    expect(amarela.croma).toBeLessThanOrEqual(verde.croma)
    // A mesma luz da Verde (o mesmo campo noutra estação)...
    const luzMedia = (l: readonly number[]) => l.reduce((s, x) => s + x, 0) / l.length
    expect(Math.abs(luzMedia(amarela.luzes) - luzMedia(verde.luzes))).toBeLessThan(0.04)
    // ...e o mesmo desenho: manchas, moitas e tufos nos mesmos lugares.
    expect(correlacao(amarela.luzes, verde.luzes)).toBeGreaterThan(0.85)
  })
})

describe('Calçamento (pedido de 13/10/2026)', () => {
  it('chão de masmorra medido em casas, nítido de perto (128 px por casa)', () => {
    const calcamento = texturaDe('calcamento')
    expect(calcamento.nome).toBe('Calçamento')
    expect(calcamento.casas).toBe(8)
    expect((calcamento.lado ?? LADO_PADRAO) / (calcamento.casas ?? 1)).toBeGreaterThanOrEqual(128)
  })

  it('cinza-pedra escuro e neutro: escuro sem ser preto, sem tom', () => {
    const d = pixelsDoLadrilho(texturaDe('calcamento').cor, 256)
    const { r, g, b, luzes } = mediaELuzes(d)
    const media = luzes.reduce((s, x) => s + x, 0) / luzes.length
    // Na família das Lajotas escuras (#4a4946, luz ~0,28), a pedra um nada mais clara.
    expect(media).toBeGreaterThan(0.25)
    expect(media).toBeLessThan(0.32)
    let menorCanal = 255
    let maiorCroma = 0
    for (let i = 0; i < d.length; i += 4) {
      menorCanal = Math.min(menorCanal, d[i], d[i + 1], d[i + 2])
      maiorCroma = Math.max(maiorCroma, Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]))
    }
    // Sem preto: nem a junta desce do #282828.
    expect(menorCanal).toBeGreaterThanOrEqual(0x28)
    // Neutro, um nada quente (o vermelho não fica abaixo do azul): sem tom azulado nem castanho.
    expect(maiorCroma).toBeLessThanOrEqual(8)
    expect(r).toBeGreaterThanOrEqual(b)
    expect(r - b).toBeLessThan(6)
    expect(g).toBeGreaterThanOrEqual(b)
  })

  it('pedras soltas, umas duas por casa de lado: a junta escura corta cada fileira umas duas vezes por casa', () => {
    const calcamento = texturaDe('calcamento')
    const casas = calcamento.casas ?? 1
    const amostrasPorCasa = 128
    const fileiras = 16
    let juntas = 0
    for (let k = 0; k < fileiras; k += 1) {
      const v = (k + 0.37) / fileiras
      const luzes = Array.from({ length: casas * amostrasPorCasa }, (_, i) => luzDaCor(calcamento.cor((i + 0.5) / (casas * amostrasPorCasa), v)))
      // Na junta: mais perto da cor da junta (#353432) que da pedra (a mediana da fileira).
      const pedra = [...luzes].sort((a, b) => a - b)[Math.floor(luzes.length / 2)]
      const limiar = (pedra + luzDaCor(0x353432)) / 2
      for (let i = 0; i < luzes.length; i += 1) if (luzes[i] < limiar && luzes[(i + luzes.length - 1) % luzes.length] >= limiar) juntas += 1
    }
    const porCasa = juntas / (fileiras * casas)
    expect(porCasa).toBeGreaterThan(1.5)
    expect(porCasa).toBeLessThan(2.8)
  })
})

describe('Grama e folhas (item 16, 22/12/2026)', () => {
  it('as três com capim não leem como camuflagem: a mancha do tamanho de uma folha pesa bem menos que o desenho das lâminas', () => {
    // O conselho da arte reprovou as primeiras, silhuetas chapadas de até 1,2 casa: borrado em um quarto de casa, o
    // ladrilho delas guardava mais mancha que desenho miúdo (1,04 a 1,13 vezes). Na grama de lâminas, a aprovada, é 0,45.
    const lado = 256
    for (const id of ['grama-com-folhagem', 'grama-com-folhagem-mata', 'grama-com-folhagem-noite']) {
      const d = pixelsDoLadrilho(texturaDe(id).cor, lado)
      const luz = Float64Array.from({ length: lado * lado }, (_, i) => luzDe(d, i * 4))
      const mancha = borrarNaVolta(luz, lado, lado / (texturaDe(id).casas ?? 1) / 4)
      expect(desvio(mancha) / desvio(luz.map((l, i) => l - mancha[i])), id).toBeLessThan(0.6)
    }
  })
})

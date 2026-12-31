/**
 * A PONTE DE TRELIÇA E A SOMBRA DO COLOSSO (31/12/2026, `docs/planos/megaestruturas/LISTA.md`): a ponte cobre o chão que sobra entre dois buracos, e a
 * treliça que desce dos dois lados tapa a parede deles, para o olho ler vão, e não rocha. Ela é igual dos dois lados: virada em qualquer rumo,
 * serve. A sombra é só tinta no chão, sem barrar nada: é por ela que, de cima, se vê o tamanho do que a faz.
 */
import type { Rgb } from '../../../ruido'
import { naRepeticao, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { sorte } from '../basesNoCeu/apoio'
import { sujo } from '../dieselpunk/apoio'
import { barra, caixa, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { FULIGEM, juntos, naMedida, porRachadura, porRebites, rebitesNaReta, type Estado, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'

const VAO: Rgb = [0x1c, 0x1a, 0x20]
const FERRO_VELHO: Rgb = [0x74, 0x5a, 0x4a]
const FERRO_CLARO: Rgb = [0x8e, 0x74, 0x60]
const CHAPA: Rgb = [0x7a, 0x7c, 0x7c]
/** A meia largura do tabuleiro em que se anda, o lombo da treliça e até onde ela desce, em px de 56 por casa. */
const [TABULEIRO, LOMBO, FUNDO] = [76, 88, 134]
/** De quanto em quanto a treliça cruza. */
const PASSO = 66

/** As chapas atravessadas do tabuleiro, cada uma num tom, com o piso riscado de não escorregar. */
const emChapas = (n: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const i = Math.floor(x / 44)
  s[3] += (sorte(i * 13 + n) - 0.5) * 0.16
  s[3] -= 0.22 * dentro(Math.min(naRepeticao(x, 44), 44 - naRepeticao(x, 44)) - 0.9, 1)
  s[3] += 0.05 * dentro(Math.abs(naRepeticao(x + (Math.floor(y / 9) % 2 === 0 ? y : -y), 9) - 4.5) - 1.2, 0.9)
}
/** O que desce some no escuro do vão. */
const some = (de: number, ate: number): Pincel => (_x, y, s) => { puxar(s, VAO, 0.72 * Math.max(0, Math.min(1, (Math.abs(y) - de) / (ate - de)))) }

/** Um trecho inteiro da ponte, de `x0` a `x1`. */
function trecho(o: Obra, x0: number, x1: number, estado: Estado, n: number, roido?: Forma): void {
  const cortado = (f: Forma): Forma => (roido === undefined ? f : menos(f, roido))
  for (const lado of [-1, 1]) {
    const [y0, y1] = lado < 0 ? [-FUNDO - 4, -TABULEIRO] : [TABULEIRO, FUNDO + 4]
    o.chapa(cortado(caixa(x0, y0, x1, y1)), 0.2, VAO, n, { camada: 1, alfa: 0.86, contorno: 0, bisel: 0, suave: 5 })
    for (let i = 0, x = x0 + 10; x < x1 - 20; i += 1, x += PASSO) {
      const ate = Math.min(x1 - 6, x + PASSO)
      o.bloco(cortado(barra(x, lado * LOMBO, ate, lado * FUNDO, 3.4)), 1, 5, FERRO_VELHO, n + 10 + i, { camada: 1, bisel: 1, contorno: 0.42, pincel: juntos(some(LOMBO, FUNDO + 26), sujo(estado, n + i)) })
      o.bloco(cortado(barra(ate, lado * LOMBO, x, lado * FUNDO, 3.4)), 1, 5, FERRO_VELHO, n + 30 + i, { camada: 1, bisel: 1, contorno: 0.42, pincel: juntos(some(LOMBO, FUNDO + 26), sujo(estado, n + i)) })
    }
    o.bloco(cortado(caixa(x0, lado * FUNDO - 4, x1, lado * FUNDO + 4, 1)), 1, 6, FERRO_VELHO, n + 50, { camada: 1, bisel: 1.2, contorno: 0.44, pincel: juntos(some(LOMBO, FUNDO + 30), sujo(estado, n)) })
  }
  o.bloco(cortado(caixa(x0, -TABULEIRO - 2, x1, TABULEIRO + 2, 1.5)), 4, 14, CHAPA, n + 60, { camada: 2, bisel: 1.6, contorno: 0.5, metal: 0.12, pincel: juntos(emChapas(n), sujo(estado, n + 3)) })
  for (const lado of [-1, 1]) {
    o.chapa(cortado(caixa(x0, lado * LOMBO - 2, x1, lado * LOMBO + 20)), 14.3, FULIGEM, n + 62, { camada: 3, alfa: 0.26, contorno: 0, bisel: 0, suave: 4 })
    o.bloco(cortado(caixa(x0, lado * LOMBO - 8, x1, lado * LOMBO + 8, 2)), 14, 32, FERRO_CLARO, n + 64, { camada: 3, bisel: 2, contorno: 0.54, metal: 0.16, pincel: sujo(estado, n + 5) })
    porRebites(o, cortado(rebitesNaReta([x0 + 9, lado * LOMBO], [x1 - 9, lado * LOMBO], Math.max(4, Math.round((x1 - x0) / 22)), 1.5)), 32, FERRO_CLARO, n + 66, 3)
  }
  // As travessas de um lombo ao outro passam por baixo do tabuleiro: só a ponta aparece.
  for (let x = x0 + 24; x < x1 - 10; x += PASSO * 2) {
    for (const lado of [-1, 1]) o.bloco(cortado(caixa(x - 7, lado * LOMBO - 12, x + 7, lado * LOMBO + 12, 2)), 14, 38, FERRO_VELHO, n + 70 + x, { camada: 3, bisel: 2, contorno: 0.54, pincel: sujo(estado, n + 6) })
  }
}

const ponte = (feitio: 'inteira' | 'gasta' | 'caida'): VersaoDaMaquina => naMedida(12, 5).versao((o, a) => {
  const estado: Estado = feitio === 'inteira' ? 'nova' : 'gasta'
  if (feitio !== 'caida') {
    trecho(o, -a, a, estado, 5)
    if (feitio === 'gasta') {
      porRachadura(o, [[-a * 0.4, -60], [-a * 0.36, -24], [-a * 0.42, 8], [-a * 0.37, 44]], 14, 210, { camada: 3 })
      o.chapa(uniao(elipse(a * 0.42, 30, 26, 18), elipse(a * 0.46, 44, 18, 12)), 14.4, VAO, 220, { camada: 3, contorno: 0.4, alfa: 0.92 })
    }
    return
  }
  // Partida: sobra um toco preso em cada ponta, e o resto foi para o fundo.
  const toco = a * 0.34
  const ponta = (x: number, lado: number): Forma => uniao(uniao(elipse(x, -50, 26, 30), elipse(x - lado * 8, 12, 34, 34)), uniao(elipse(x + lado * 6, 72, 26, 30), elipse(x, -112, 40, 30)))
  trecho(o, -a, -a + toco, 'gasta', 5, ponta(-a + toco, 1))
  trecho(o, a - toco * 0.8, a, 'gasta', 105, ponta(a - toco * 0.8, -1))
  for (const [i, [x, y, ang, l]] of ([[-a * 0.36, 40, 0.5, 60], [a * 0.42, -36, -0.7, 52], [-a * 0.3, -66, 1.1, 44]] as const).entries()) {
    o.em(x, y, ang).bloco(caixa(-l, -4, l, 4, 1.5), 8, 16, FERRO_VELHO, 240 + i, { camada: 4, bisel: 1.4, contorno: 0.5, pincel: sujo('gasta', 240 + i) })
  }
})
export const ponteDeTrelica: VersoesDaMaquina = { inteira: ponte('inteira'), gasta: ponte('gasta'), caida: ponte('caida') }

// ---------- a sombra ----------

const NOITE: Rgb = [0x1b, 0x1b, 0x2b]
type Colosso = 'torre' | 'muralha' | 'muralhaEmPe' | 'gigante' | 'cidade'

/** A silhueta deitada no chão, com o pé à esquerda e a ponta à direita, numa meia medida de 1. */
const SILHUETAS: Readonly<Record<Exclude<Colosso, 'muralha' | 'muralhaEmPe'>, readonly (readonly [number, number, number, number])[]>> = {
  // O pé dela começa na beira da torre: por baixo, ela escureceria o salão de quem está dentro.
  torre: [[-0.5, -0.44, 0.1, 0.44], [0, -0.33, 0.52, 0.33], [0.4, -0.2, 0.92, 0.2], [0.9, -0.06, 1.16, 0.06], [-0.2, -0.58, 0.44, -0.42], [-0.4, 0.42, 0.62, 0.58]],
  gigante: [[-1, -0.46, 0.36, 0.46], [0.3, -0.26, 0.86, 0.26], [-0.5, -0.82, 0.3, -0.44], [-0.5, 0.44, 0.42, 0.82], [0.84, -0.18, 1.02, -0.06], [0.84, 0.06, 1.02, 0.18]],
  cidade: [[-0.9, -0.7, 0.3, 0.7], [0.2, -0.5, 0.56, -0.16], [0.2, 0.06, 0.84, 0.3], [0.2, 0.44, 0.5, 0.6]],
}

/** A casa encostada no meio da barragem (`regras/megaestruturas/barragem.ts`), contada do meio da sombra, em casas. O chão dela não escurece. */
const CASA_AO_PE = [-8.45, -0.95, 5.25, 7.15] as const // as const: os quatro lados

/** A sombra de uma parede comprida: o pé corre ao longo dela, e as torres saltam na beira de longe. `comprida` e `funda` são as meias medidas. */
const daParede = (comprida: number, funda: number): readonly (readonly (readonly [number, number])[])[] => [
  [[-comprida, -funda], [comprida - 2 * funda * 0.62, -funda], [comprida - funda * 0.5, funda * 0.56], [-comprida + funda * 0.76, funda * 0.56]],
  ...[-0.72, -0.08, 0.6].map((u) => {
    const de = u * (comprida - funda)
    return [[de, funda * 0.4], [de + funda * 0.7, funda * 0.4], [de + funda * 0.7, funda * 0.94], [de, funda * 0.94]] as const // as const: os cantos são pares
  }),
]

const sombra = (qual: Colosso, comCasa = false): VersaoDaMaquina => naMedida(16, 16).versao((o, a, b) => {
  const lado = Math.min(a, b)
  // A da muralha corre ao longo dela, com o pé em cima ou, em pé, à esquerda; as outras deitam na diagonal.
  const emPe = qual === 'muralhaEmPe'
  const reta = qual === 'muralha' || qual === 'muralhaEmPe'
  const q = reta ? o : o.em(0, 0, Math.PI / 4)
  const partes = reta
    ? (emPe ? daParede(b, a) : daParede(a, b)).map((pontos) => poligono(pontos.map(([x, y]): Ponto => (emPe ? [y, x] : [x, y]))))
    : SILHUETAS[qual].map(([x0, y0, x1, y1]) => caixa(x0 * lado, y0 * lado, x1 * lado, y1 * lado, lado * 0.04))
  const inteira = partes.reduce((soma, parte) => uniao(soma, parte))
  const [c0, l0, c1, l1] = (emPe ? [CASA_AO_PE[1], CASA_AO_PE[0], CASA_AO_PE[3], CASA_AO_PE[2]] : CASA_AO_PE).map((v) => v * 56)
  const forma = comCasa ? menos(inteira, caixa(c0, l0, c1, l1)) : inteira
  // Duas manchas, uma dentro da outra: a beira amolece para longe, como a sombra de quem é muito alto.
  q.chapa(forma, 0.1, NOITE, 1, { camada: 1, alfa: 0.26, contorno: 0, bisel: 0, suave: lado * 0.07 })
  q.chapa(forma, 0.2, NOITE, 2, { camada: 1, alfa: 0.24, contorno: 0, bisel: 0, suave: lado * 0.022 })
})
export const sombraDeColosso: VersoesDaMaquina = {
  torre: sombra('torre'), muralha: sombra('muralha'), gigante: sombra('gigante'), cidade: sombra('cidade'),
  muralhaComCasa: sombra('muralha', true), muralhaEmPe: sombra('muralhaEmPe'), muralhaEmPeComCasa: sombra('muralhaEmPe', true),
}

/**
 * O MUSEU: o saguão com o esqueleto gigante, e os salões em volta, cada um com o seu piso e o seu acervo. A fachada tem escadaria e colunas; o prédio
 * é todo de salas com porta, e o telhado de cada uma só some com a ficha dentro. Pura.
 */
import type { TipoMobilia } from '../../types/map'
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { bilheteiro, comecarObra, porTamanho, type JeitoDaPeca, type Obra, type PlantaDoLugar } from './planta'

const LAJES = 'arenito-em-lajes'

type Acervo = 'joias' | 'armas' | 'pinturas' | 'vasos' | 'fosseis'

interface Salao {
  /** Esquerda, topo, direita e fundo, em casas a partir do canto do prédio. */
  readonly caixa: readonly [number, number, number, number]
  readonly acervo: Acervo
  readonly chao: string
  /** Onde se passa para o vizinho, e a aresta que já é dele. */
  readonly porta: Ponto
  readonly semParede: readonly number[]
}

interface Traco {
  readonly lados: Ponto
  readonly canto: Ponto
  readonly saguao: readonly [number, number, number, number]
  readonly saloes: readonly Salao[]
  readonly esqueleto: number
}

const TRACOS: Readonly<Record<TamanhoDoLugar, Traco>> = {
  pequeno: {
    lados: [22, 20], canto: [3, 2.4], saguao: [0, 5, 16, 11.6], esqueleto: 0.95,
    saloes: [
      { caixa: [0, 0, 8, 5], acervo: 'joias', chao: 'assoalho-claro', porta: [4, 5], semParede: [2] },
      { caixa: [8, 0, 16, 5], acervo: 'armas', chao: 'ladrilho-azulado', porta: [12, 5], semParede: [2, 3] },
    ],
  },
  medio: {
    lados: [32, 27], canto: [3.4, 2.6], saguao: [7.6, 6, 17.6, 17], esqueleto: 1.15,
    saloes: [
      { caixa: [0, 6, 7.6, 17], acervo: 'pinturas', chao: 'assoalho-claro', porta: [7.6, 12.6], semParede: [1] },
      { caixa: [17.6, 6, 25.2, 17], acervo: 'armas', chao: 'ladrilho-azulado', porta: [17.6, 12.6], semParede: [3] },
      { caixa: [2, 0, 12.6, 6], acervo: 'joias', chao: 'tabuleiro-marmore', porta: [10, 6], semParede: [2] },
      { caixa: [12.6, 0, 23.2, 6], acervo: 'vasos', chao: 'losangos-bege', porta: [15.2, 6], semParede: [2, 3] },
    ],
  },
  grande: {
    lados: [43, 34], canto: [4, 3], saguao: [10, 8, 25, 22], esqueleto: 1.6,
    saloes: [
      { caixa: [0, 5, 10, 14], acervo: 'pinturas', chao: 'assoalho-claro', porta: [10, 11], semParede: [1] },
      { caixa: [0, 14, 10, 22], acervo: 'vasos', chao: 'losangos-bege', porta: [10, 18], semParede: [0, 1] },
      { caixa: [25, 5, 35, 14], acervo: 'armas', chao: 'ladrilho-azulado', porta: [25, 11], semParede: [3] },
      { caixa: [25, 14, 35, 22], acervo: 'fosseis', chao: 'granito-salpicado', porta: [25, 18], semParede: [0, 3] },
      { caixa: [10, 0, 25, 8], acervo: 'joias', chao: 'tabuleiro-marmore', porta: [17.5, 8], semParede: [2] },
    ],
  },
}

export function plantaDoMuseu(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const { lados: [w, h], canto: [ox, oy], saguao: s, saloes, esqueleto } = TRACOS[tamanho]
  const o = comecarObra(semente, w, h)
  const [cx, frente] = [ox + (s[0] + s[2]) / 2, oy + s[3]]
  const portao: Ponto = [cx + o.entre(-0.4, 0.4), h - 1.6]
  o.terreno('grama-calma')

  // A praça da frente, com a escadaria larga, e a alameda que chega nela.
  const meia = porTamanho(tamanho, 6.4, 6, 8.4)
  o.canteiro([[cx - meia - 1, frente - 0.6], [cx + meia + 1, frente - 0.6], [cx + meia + 1.4, frente + 2.6], [cx + 3.4, frente + 4.2], [cx - 3.2, frente + 4.4], [cx - meia - 1.3, frente + 2.4]], LAJES, 0.5)
  o.alameda(1.7, LAJES, [[portao[0], h - 0.2], portao, [cx, frente + 2]], 0.4)
  o.passagem(1.2, [[cx, frente + 2], [cx, frente - 1.6]])
  const escada = porTamanho(tamanho, 0.62, 0.7, 0.9)
  o.peca('lanceDeDegraus', [cx, frente + 0.3 + escada], { vezes: escada, folga: 0 })
  for (const lado of [-1, 1]) for (const [i, longe] of [1.75, 3.1, porTamanho(tamanho, 4.4, 4.4, 5.6)].entries()) o.peca('colunaLisa', [cx + lado * longe, frente + porTamanho(tamanho, 0.55, 0.55, 0.72) + (i === 2 ? 0.05 : 0)], { vezes: porTamanho(tamanho, 0.9, 1, 1.15), folga: 0 })

  // As salas: o saguão primeiro, que leva o nome; a parede entre duas é de uma só.
  const caixa = ([a, b, c, d]: readonly [number, number, number, number]): readonly Ponto[] => [[ox + a, oy + b], [ox + c, oy + b], [ox + c, oy + d], [ox + a, oy + d]]
  const comum = { redonda: false, teto: 'telhas', parede: 'parede-caiada', espessura: 18 } as const
  o.sala({ ...comum, pontos: caixa(s), chao: 'marmore-com-faixa', principal: true })
  o.porta({ em: [cx, frente], vao: 2, tipo: 'double' })
  for (const salao of saloes) {
    o.sala({ ...comum, pontos: caixa(salao.caixa), chao: salao.chao, semParede: salao.semParede })
    o.porta({ em: [ox + salao.porta[0], oy + salao.porta[1]], vao: 1.5, tipo: 'double' })
  }

  // O saguão: o esqueleto atravessado, o tapete que leva a ele, as estátuas nos cantos.
  const [sx, sy] = [ox + (s[0] + s[2]) / 2, oy + s[1]]
  const doOsso = esqueleto * 4
  o.peca('esqueletoGigante', [sx, sy + (tamanho === 'pequeno' ? 2.6 : 2.1 + doOsso / 2)], { vezes: esqueleto, versao: o.escolhe(['pescoco', 'chifres']), folga: 0, ...(tamanho === 'grande' ? { giro: o.entre(-6, 6) } : {}) })
  if (tamanho !== 'pequeno') o.peca('tapeteLongo', [cx, frente - 2.5], { vezes: 1.1, folga: 0 })
  for (const lado of [-1, 1]) {
    o.peca('estatua', [cx + lado * ((s[2] - s[0]) / 2 - 1.1), frente - 1.1], { vezes: 1.3, folga: 0, versao: lado < 0 ? 'heroi' : 'dama' })
    if (tamanho === 'grande') o.peca('vitrineDeMuseu', [cx + lado * 5, frente - 3], { giro: lado * 90, vezes: 1.1, versao: lado < 0 ? 'vasos' : 'joias', folga: 0 })
  }
  for (const { caixa: [a, b, c, d], acervo, porta } of saloes) mobiliar(o, acervo, [ox + a, oy + b, ox + c, oy + d], [ox + porta[0], oy + porta[1]])
  for (const c of [s, ...saloes.map((x) => x.caixa)]) o.reservarCaixa([ox + (c[0] + c[2]) / 2, oy + (c[1] + c[3]) / 2], c[2] - c[0] + 0.5, c[3] - c[1] + 0.5)

  // O jardim: as duas estátuas grandes, os canteiros e o bosque dos lados.
  o.peca('portalDoPasseio', portao, { placa: true, versao: 'madeira', vezes: 1.22 })
  const bilheteria = o.perto('bilheteria', [portao[0] + 4.4, portao[1] - 1.4], { giro: o.entre(-8, 8), versao: 'pedra' }, 2.2)
  o.perto('estatuaEquestre', [cx - meia - 0.6, frente + 3.8], { vezes: 1.4, giro: o.entre(-12, 12) }, 2.4)
  o.perto('laranjeiraEmCanteiro', [cx + meia + 0.4, frente + 3.4], { vezes: 1.3 }, 2)
  o.bancos('bancoDePraca', porTamanho(tamanho, 1, 2, 3), [portao, [cx, frente + 3]], 1.7)
  for (const lado of [-1, 1]) o.perto('lampiao', [cx + lado * 2.8, frente + 3.6 + o.entre(-0.4, 0.4)], { versao: 'posteAGas', vezes: 1.7 }, 1.6)
  for (let i = 0; i < porTamanho(tamanho, 3, 5, 7); i += 1) o.perto('canteiroDeFlores', [o.entre(3, w - 3), o.entre(frente + 1, h - 2)], { giro: o.entre(0, 180), vezes: o.entre(1.1, 1.5) }, 3)
  o.beiraDeArvores(porTamanho(tamanho, 9, 13, 18), 3.6)
  o.moitasSoltas(porTamanho(tamanho, 2, 4, 6), 3)

  return o.pronta(
    [
      { onde: { sala: 0 }, parte: 0.4, fazer: 'passeia', nome: 'Saguão do museu' },
      ...saloes.map((_, i) => ({ onde: { sala: i + 1 }, parte: 0.4 / saloes.length, fazer: 'passeia' as const, nome: 'Salão do museu' })),
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > frente + 1.6) }, parte: 0.2, fazer: 'passeia', nome: 'Escadaria do museu' },
      ...bilheteiro(bilheteria),
    ],
    [portao[0], h - 1],
    [[cx, frente - 1.4], ...saloes.map(({ caixa: [a, b, c, d], porta }): Ponto => {
      const [x, y] = [ox + porta[0], oy + porta[1]]
      return [x + Math.sign(ox + (a + c) / 2 - x) * (porta[0] === a || porta[0] === c ? 1 : 0), y + Math.sign(oy + (b + d) / 2 - y) * (porta[1] === b || porta[1] === d ? 1 : 0)]
    })],
  )
}

/** O acervo de um salão: as peças grandes no meio, as de parede em volta, e o corredor da porta livre. */
function mobiliar(o: Obra, acervo: Acervo, [x0, y0, x1, y1]: readonly [number, number, number, number], [px, py]: Ponto): void {
  const [mx, my, w, h] = [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0]
  const deitado = w >= h
  const livre = (x: number, y: number, longe: number): boolean => Math.hypot(x - px, y - py) > longe
  const por = (tipo: TipoMobilia, x: number, y: number, jeito: JeitoDaPeca, longe = 1.7): void => {
    if (livre(x, y, longe)) o.peca(tipo, [x, y], { ...jeito, folga: 0 })
  }
  /** Pontos encostados nas paredes, com o giro que põe as costas nelas. */
  const naParede = (passo: number, folga: number): { readonly x: number; readonly y: number; readonly giro: number }[] => {
    const lista: { readonly x: number; readonly y: number; readonly giro: number }[] = []
    for (let x = x0 + passo * 0.7; x < x1 - passo * 0.4; x += passo * o.entre(0.9, 1.15)) lista.push({ x, y: y0 + folga, giro: 0 }, { x: x1 - (x - x0), y: y1 - folga, giro: 180 })
    for (let y = y0 + passo; y < y1 - passo * 0.8; y += passo * o.entre(0.9, 1.15)) lista.push({ x: x0 + folga, y, giro: 270 }, { x: x1 - folga, y: y1 - (y - y0), giro: 90 })
    return lista
  }
  const noMeio = (tipo: TipoMobilia, jeitos: readonly JeitoDaPeca[], passo: number): void => {
    for (const [i, jeito] of jeitos.entries()) {
      const t = (i - (jeitos.length - 1) / 2) * passo
      const fora = (i % 2 === 0 ? -1 : 1) * 0.35
      por(tipo, deitado ? mx + t : mx + fora, deitado ? my + fora + 0.2 : my + t, { ...jeito, giro: (jeito.giro ?? 0) + (deitado ? 0 : 90) + o.entre(-4, 4) }, 1.9)
    }
  }
  if (acervo === 'joias') {
    noMeio('vitrineDeMuseu', [{ versao: 'joias', vezes: 1.3 }, { versao: 'joias', vezes: 1.1 }, { versao: 'elmos', vezes: 1.2 }].slice(0, w > 9 || h > 9 ? 3 : 2), 3.3)
    for (const { x, y, giro } of naParede(3.4, 0.35)) por('pintura', x, y, { giro, versao: o.escolhe(['retrato', 'castelo', 'mar']) })
    for (const [dx, dy] of [[-1, -1], [1, -1]] as const) por('vaso', mx + dx * (w / 2 - 0.6), my + dy * (h / 2 - 0.6), { vezes: 1.4 })
  } else if (acervo === 'armas') {
    noMeio('vitrineDeMuseu', [{ versao: 'elmos', vezes: 1.3 }, { versao: 'elmos', vezes: 1.1 }].slice(0, w > 9 || h > 9 ? 2 : 1), 4)
    for (const { x, y, giro } of naParede(2.5, 0.75)) por('armadura', x, y, { giro, vezes: 1.1 })
  } else if (acervo === 'pinturas') {
    noMeio('bancoDePedra', [{ vezes: 1.1 }, { vezes: 1.1 }], 4.4)
    por('tapete', mx, my, { giro: deitado ? 0 : 90, vezes: 1.4 }, 0)
    for (const { x, y, giro } of naParede(1.9, 0.35)) por('pintura', x, y, { giro, vezes: o.entre(1, 1.35), versao: o.escolhe(['paisagem', 'retrato', 'naturezaMorta', 'mar', 'castelo', 'abstrato']) })
  } else if (acervo === 'vasos') {
    noMeio('vitrineDeMuseu', [{ versao: 'vasos', vezes: 1.3 }, { versao: 'vasos', vezes: 1.1 }], 3.8)
    for (const { x, y, giro } of naParede(2.6, 0.85)) por('estatua', x, y, { giro, vezes: 1.05, versao: o.escolhe(['heroi', 'cavaleiro', 'rei', 'dama']) })
  } else {
    por('esqueletoGigante', mx, my + 0.4, { versao: 'desmontado', vezes: 0.85 }, 0)
    for (const { x, y, giro } of naParede(3.6, 0.35)) por('pintura', x, y, { giro, versao: 'paisagem' })
  }
}

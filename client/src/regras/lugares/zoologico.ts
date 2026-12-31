/**
 * O ZOOLÓGICO: os recintos de formas diferentes, cada um com o chão, o abrigo e o bicho dele, atrás de um cercado que barra o passo e deixa ver, e a
 * alameda que dá a volta entre eles. Todo recinto tem portão: o tratador e a ficha entram. Pura.
 */
import type { MaterialDaParede } from '../../types/map'
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import { dentroDoContorno, distanciaAoTrecho, type Ponto } from '../cidade/contas'
import { bilheteiro, comecarObra, porTamanho, virarPara, type PlantaDoLugar } from './planta'

const CAMINHO = 'terra-batida'

type Bicho = 'leao' | 'elefante' | 'girafa' | 'pinguins' | 'tartaruga' | 'aves'

interface Recinto {
  readonly em: Ponto
  readonly raios: Ponto
  readonly bicho: Bicho
  /** De que lado fica o portão, em radianos: 0 = leste, para baixo é positivo. */
  readonly portao: number
  /** Quanto a forma ondula, e em quantas pontas. */
  readonly forma: readonly [number, number]
}

const DO_BICHO: Readonly<Record<Bicho, { readonly chao: string; readonly beira: string; readonly abrigo: 'toca' | 'casinha' | 'gelo'; readonly cerca: MaterialDaParede }>> = {
  leao: { chao: 'areia', beira: 'cascalho', abrigo: 'toca', cerca: 'pedra-rustica' },
  elefante: { chao: 'grama-seca', beira: 'grama-escura', abrigo: 'casinha', cerca: 'troncos' },
  girafa: { chao: 'grama-seca', beira: 'grama-escura', abrigo: 'casinha', cerca: 'troncos' },
  pinguins: { chao: 'neve', beira: 'cascalho', abrigo: 'gelo', cerca: 'pedra-rustica' },
  tartaruga: { chao: 'areia', beira: 'grama-escura', abrigo: 'toca', cerca: 'bambu' },
  aves: { chao: 'grama-seca', beira: 'grama-escura', abrigo: 'casinha', cerca: 'bambu' },
}

const TRACOS: Readonly<Record<TamanhoDoLugar, { readonly lados: Ponto; readonly praca: Ponto; readonly recintos: readonly Recinto[] }>> = {
  pequeno: {
    lados: [25, 21], praca: [12.4, 10.8],
    recintos: [
      { em: [5.9, 6.2], raios: [4.3, 4.5], bicho: 'leao', portao: 0.5, forma: [0.1, 3] },
      { em: [18.4, 5.4], raios: [5, 3.7], bicho: 'pinguins', portao: 2.2, forma: [0.08, 2] },
      { em: [19.4, 14.4], raios: [4, 4.2], bicho: 'tartaruga', portao: 3.4, forma: [0.1, 4] },
    ],
  },
  medio: {
    lados: [38, 30], praca: [18.4, 16.4],
    recintos: [
      { em: [7.6, 7.8], raios: [5.8, 5.6], bicho: 'leao', portao: 0.7, forma: [0.1, 3] },
      { em: [19.4, 5.8], raios: [4.9, 4], bicho: 'pinguins', portao: 1.7, forma: [0.08, 2] },
      { em: [30.4, 8.6], raios: [6, 6], bicho: 'elefante', portao: 2.5, forma: [0.09, 5] },
      { em: [7.2, 21.2], raios: [5, 5.2], bicho: 'aves', portao: -0.4, forma: [0.12, 4] },
      { em: [30, 22.4], raios: [6, 4.9], bicho: 'girafa', portao: 3.5, forma: [0.09, 3] },
    ],
  },
  grande: {
    lados: [50, 38], praca: [24.4, 20.6],
    recintos: [
      { em: [8.6, 8.8], raios: [6.6, 6.4], bicho: 'leao', portao: 0.7, forma: [0.1, 3] },
      { em: [22.4, 6.4], raios: [5.4, 4.6], bicho: 'pinguins', portao: 1.7, forma: [0.08, 2] },
      { em: [38.6, 9.4], raios: [8.4, 6.6], bicho: 'elefante', portao: 2.3, forma: [0.09, 5] },
      { em: [7.4, 22.6], raios: [5, 4.8], bicho: 'aves', portao: -0.2, forma: [0.12, 4] },
      { em: [42, 23.4], raios: [5.6, 4.9], bicho: 'girafa', portao: 3.3, forma: [0.09, 3] },
      { em: [12.8, 32.2], raios: [5, 3.9], bicho: 'tartaruga', portao: -0.9, forma: [0.1, 4] },
      { em: [37.4, 32.2], raios: [5.4, 3.9], bicho: 'aves', portao: -2.2, forma: [0.1, 2] },
    ],
  },
}

/** Os quatro cantos de uma peça virada, todos do lado de dentro do cercado e com folga dele? */
function cabeNoCercado(cerca: readonly Ponto[], [x, y]: Ponto, [largura, fundo]: Ponto, giro: number): boolean {
  const [c, s] = [Math.cos((giro * Math.PI) / 180), Math.sin((giro * Math.PI) / 180)]
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([sx, sy]) => {
    const [dx, dy] = [(sx * largura) / 2, (sy * fundo) / 2]
    const [px, py] = [x + dx * c - dy * s, y + dx * s + dy * c]
    return dentroDoContorno(cerca, px, py) && cerca.every((p, i) => distanciaAoTrecho(px, py, p[0], p[1], cerca[(i + 1) % cerca.length][0], cerca[(i + 1) % cerca.length][1]) > 0.16)
  })
}

export function plantaDoZoologico(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const { lados: [w, h], praca, recintos } = TRACOS[tamanho]
  const o = comecarObra(semente, w, h)
  const [px, py] = praca
  const daPraca = porTamanho(tamanho, 2.6, 3.4, 4)
  const portao: Ponto = [px + o.entre(-0.6, 0.6), h - 1.6]
  o.terreno('grama-calma')

  const contornos = recintos.map(({ em: [x, y], raios: [rx, ry], forma: [quanto, pontas] }) => {
    const vira = o.entre(0, 6)
    return (folga: number, quantos: number, desde = 0): Ponto[] => Array.from({ length: quantos }, (_, i) => {
      const a = desde + (i / quantos) * Math.PI * 2
      const r = 1 + quanto * Math.sin(a * pontas + vira) + 0.03 * Math.sin(a * 7 + vira)
      return [x + Math.cos(a) * (rx * r + folga), y + Math.sin(a) * (ry * r + folga)]
    })
  })
  // As alamedas: do portão à praça, e da praça ao portão de cada recinto, por fora dos outros.
  o.alameda(1.5, CAMINHO, [[portao[0], h - 0.2], portao, [px + 0.5, (portao[1] + py) / 2 + 0.6], [px, py + daPraca - 0.4]], 0.7)
  for (const [i, { portao: a }] of recintos.entries()) {
    const [boca] = contornos[i](0.9, 1, a)
    const [longe] = contornos[i](porTamanho(tamanho, 1.4, 1.9, 2.2), 1, a + (a > 1.2 && a < 2 ? 0 : 0.16))
    o.alameda(1.1, CAMINHO, [[px + Math.sign(longe[0] - px) * daPraca * 0.5, py + Math.sign(longe[1] - py) * daPraca * 0.4], [(px + longe[0]) / 2 + 0.3, (py + longe[1]) / 2 - 0.3], longe, boca], 0.7)
  }
  o.largo(praca, daPraca, 'lajeado-poligonal', 0.4)

  // O mapa junta as peças do mesmo material numa camada só: todas as beiras antes de todos os chãos, e nenhum recinto usa o material da relva ou das alamedas.
  for (const [i, { bicho }] of recintos.entries()) o.canteiro(contornos[i](0.5, 48), DO_BICHO[bicho].beira, 0.7)
  for (const [i, { bicho }] of recintos.entries()) o.canteiro(contornos[i](-0.15, 48), DO_BICHO[bicho].chao, 0.4)
  for (const [i, { em, raios, bicho, portao: a }] of recintos.entries()) {
    const { abrigo, cerca } = DO_BICHO[bicho]
    // Uma aresta do cercado olha para o portão.
    const lados = Math.round((raios[0] + raios[1]) * 1.25)
    const cantos = contornos[i](0, lados, a - Math.PI / lados)
    o.cercar(cantos, { material: cerca, espessura: cerca === 'pedra-rustica' ? 16 : 11, vazado: true })
    o.porta({ em: [(cantos[0][0] + cantos[1][0]) / 2, (cantos[0][1] + cantos[1][1]) / 2], vao: 1.3, tipo: 'gate' })
    const menor = Math.min(raios[0] / 2.5, raios[1] / 2.1)
    const oposto = a + Math.PI + o.entre(-0.3, 0.3)
    const bichoEm: Ponto = [em[0] - Math.cos(oposto) * raios[0] * 0.14, em[1] - Math.sin(oposto) * raios[1] * 0.14]
    o.peca('bichoDoZoologico', bichoEm, { versao: bicho, vezes: Math.min(1.9, menor * 0.86), giro: o.entre(-14, 14), folga: 0 })
    // O abrigo fica do lado oposto ao portão, com a boca para dentro, o mais perto do cercado que cabe.
    const vezes = porTamanho(tamanho, 0.95, 1.1, 1.2)
    const noRumo = (parte: number): Ponto => [em[0] + Math.cos(oposto) * raios[0] * parte, em[1] + Math.sin(oposto) * raios[1] * parte]
    let parte = 0.72
    while (parte > 0.3 && !cabeNoCercado(cantos, noRumo(parte), o.medida('abrigoDoBicho', { versao: abrigo, vezes }), virarPara(noRumo(parte), em))) parte -= 0.02
    o.peca('abrigoDoBicho', noRumo(parte), { versao: abrigo, vezes, giro: virarPara(noRumo(parte), em), folga: 0 })
    if (bicho !== 'pinguins' && bicho !== 'leao') for (const lado of [-1, 1]) o.arvore([em[0] + Math.cos(oposto + lado * 1.1) * raios[0] * 0.72, em[1] + Math.sin(oposto + lado * 1.1) * raios[1] * 0.72], o.entre(1.9, 2.7))
    // Duas caixas em cruz seguem a roda melhor que uma só: os cantos de fora ficam livres para as flores.
    o.reservarCaixa(em, raios[0] * 2.3, raios[1] * 1.5)
    o.reservarCaixa(em, raios[0] * 1.5, raios[1] * 2.3)
  }

  // A praça: a fonte no grande, a estátua nos outros; os bancos e o quiosque em volta.
  o.peca(porTamanho(tamanho, 'estatua', 'fonteDancante', 'fonteDancante'), praca, { vezes: porTamanho(tamanho, 1.4, 0.66, 0.84), folga: 0 })
  o.perto('quiosqueDePalha', [px + daPraca + 1.6, py + porTamanho(tamanho, 3.4, 4.6, 5.4)], { vezes: 1.1, versao: 'listrado' }, 3)
  o.perto('carrinhoDeDoces', [portao[0] - 3.6, portao[1] - 2.4], { versao: 'algodaoDoce', giro: o.entre(0, 40) }, 2.4)
  o.peca('portalDoPasseio', portao, { placa: true, versao: 'comBandeiras' })
  const bilheteria = o.perto('bilheteria', [portao[0] + 4.2, portao[1] - 0.8], { giro: o.entre(-8, 8), versao: 'madeira' }, 2.2)
  o.bancos('bancoDePraca', porTamanho(tamanho, 2, 3, 5), [portao, [px + 0.5, (portao[1] + py) / 2 + 0.6], [px, py + daPraca]], 1.5)
  for (const [dx, dy] of [[-2.4, 3.2], [2.2, -3]] as const) o.perto('lampiao', [px + dx * (daPraca / 3), py + dy * (daPraca / 3)], { versao: 'posteAGas', vezes: 1.7 }, 1.6)
  for (let i = 0; i < porTamanho(tamanho, 3, 5, 8); i += 1) o.perto('canteiroDeFlores', [o.entre(4, w - 4), o.entre(4, h - 4)], { giro: o.entre(0, 180), vezes: o.entre(1.1, 1.5) }, 3)
  o.beiraDeArvores(porTamanho(tamanho, 10, 15, 22), 3.8)
  o.moitasSoltas(porTamanho(tamanho, 4, 7, 12), 3.2)

  return o.pronta(
    [
      { onde: { casas: o.casasDosCaminhos() }, parte: 1, fazer: 'passeia', nome: 'Visitantes do zoológico' },
      ...bilheteiro(bilheteria),
    ],
    [portao[0], h - 1],
    [[px, py + daPraca - 0.7], ...recintos.map(({ portao: a }, i) => contornos[i](1.2, 1, a)[0])],
  )
}

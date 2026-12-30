/**
 * O JARDIM PÚBLICO: a fonte no cruzamento, o lago de cintura fina com a ponte em cima dela, o coreto, o labirinto de sebe com a estátua no meio
 * e a pérgola no caminho do mirante. As alamedas fecham uma volta: do portão à fonte, ao coreto, à ponte e ao portão de novo. Pura.
 */
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { fazerLabirinto } from './labirinto'
import { comecarObra, porTamanho, virarPara, type PlantaDoLugar } from './planta'

const SAIBRO = 'terra-batida'
const LAJES = 'calcada-portuguesa'

interface Traco {
  readonly lados: Ponto
  readonly fonte: Ponto
  readonly raioDaFonte: number
  readonly coreto: Ponto
  readonly labirinto: Ponto
  readonly celas: Ponto
  readonly lago: Ponto
  /** O meio comprimento do lago; a cintura tem perto de um terço dele. */
  readonly raioDoLago: number
  readonly mirante: Ponto
}

const TRACOS: Readonly<Record<TamanhoDoLugar, Traco>> = {
  pequeno: { lados: [29, 24], fonte: [14, 13.4], raioDaFonte: 3, coreto: [5.8, 6.2], labirinto: [17, 2.8], celas: [4, 4], lago: [6.7, 16.2], raioDoLago: 4.6, mirante: [23.8, 17.2] },
  medio: { lados: [39, 29], fonte: [18.2, 16], raioDaFonte: 4.1, coreto: [7.6, 7.4], labirinto: [21.6, 3.2], celas: [6, 5], lago: [8.8, 19.6], raioDoLago: 6, mirante: [32.6, 20.6] },
  grande: { lados: [48, 36], fonte: [22.8, 19.4], raioDaFonte: 4.5, coreto: [9, 8.4], labirinto: [27.4, 3.8], celas: [8, 7], lago: [10.6, 24.6], raioDoLago: 8, mirante: [40.6, 26.6] },
}

export function plantaDoJardim(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const t = TRACOS[tamanho]
  const [w, h] = t.lados
  const o = comecarObra(semente, w, h)
  const [fx, fy] = t.fonte
  const [lx, ly] = t.lago
  const portao: Ponto = [fx + o.entre(-0.3, 0.9), h - 1.6]
  o.terreno('grama-calma')

  // O lago: duas bacias e uma cintura fina, um pouco torto.
  const torto = o.entre(-0.16, 0.16)
  const naBeira = (i: number, quantos: number): Ponto => {
    const a = (i / quantos) * Math.PI * 2
    const r = t.raioDoLago * (0.68 + 0.32 * Math.cos(2 * a) + 0.04 * Math.sin(3 * a + 1))
    return [lx + Math.cos(a + torto) * r, ly + Math.sin(a + torto) * r]
  }
  const beira = Array.from({ length: 22 }, (_, i) => naBeira(i, 22))
  const daMargem: Ponto[] = Array.from({ length: 60 }, (_, i) => {
    const [x, y] = naBeira(i, 60)
    return [lx + (x - lx) * 1.1, ly + (y - ly) * 1.16]
  })

  // As alamedas.
  const cintura = t.raioDoLago * 0.36
  const chegada: Ponto[] = [[portao[0], h - 0.2], portao, [fx + o.entre(-0.5, 0.5), (portao[1] + fy + t.raioDaFonte) / 2], [fx, fy + t.raioDaFonte - 0.5]]
  const aoCoreto: Ponto[] = [[fx - t.raioDaFonte + 0.5, fy - 0.6], [(fx + t.coreto[0]) / 2 - 0.4, (fy + t.coreto[1]) / 2 + 1.5], [t.coreto[0] + 1.6, t.coreto[1] + 2.4]]
  const daVolta: Ponto[] = [[t.coreto[0], t.coreto[1] + 2.6], [lx - 0.9, ly - cintura - 2.6], [lx, ly - cintura - 0.6], [lx, ly + cintura + 0.6], [lx + 1.4, Math.min(h - 3, ly + cintura + 2.4)], portao]
  const aoMirante: Ponto[] = [[fx + t.raioDaFonte - 0.5, fy + 0.6], [(fx + t.mirante[0]) / 2, (fy + t.mirante[1]) / 2 - 0.9], t.mirante]
  const boca: Ponto = [t.labirinto[0], t.labirinto[1] + (Math.floor(t.celas[1] / 2) + 0.5) * 2]
  const aoLabirinto: Ponto[] = [[fx + 0.4, fy - t.raioDaFonte + 0.5], [fx + 0.7, (fy - t.raioDaFonte + boca[1]) / 2], [boca[0] - 0.9, boca[1]], [boca[0] + 0.4, boca[1]]]
  o.alameda(1.3, SAIBRO, chegada)
  o.alameda(1.1, SAIBRO, aoCoreto)
  o.alameda(1.05, SAIBRO, daVolta)
  o.alameda(1.1, SAIBRO, aoMirante)
  o.alameda(1.05, SAIBRO, aoLabirinto)
  o.largo(t.mirante, 1.9, LAJES, 0.3)
  o.largo(t.fonte, t.raioDaFonte, LAJES, 0.3)

  // A água, com a ponte na cintura. As bacias ficam reservadas.
  o.canteiro(daMargem, 'areia', 0.7)
  o.agua(beira)
  for (const lado of [-1, 1]) {
    for (const [longe, r] of [[0.34, 0.36], [0.66, 0.46]] as const) o.reservar([lx + Math.cos(torto) * lado * t.raioDoLago * longe, ly + Math.sin(torto) * lado * t.raioDoLago * longe], t.raioDoLago * r + 0.4)
  }
  o.peca('ponte', [lx, ly], { giro: 90, vezes: (cintura * 2 + 1.7) / 4, folga: 0 })

  o.peca('fonteDancante', t.fonte, { versao: 'redonda', folga: 0, vezes: porTamanho(tamanho, 0.72, 0.9, 1.05) })
  o.peca('coreto', t.coreto, { versao: porTamanho(tamanho, undefined, 'grande', 'grande'), folga: 0, vezes: porTamanho(tamanho, 1.1, 0.95, 1.1) })

  // O labirinto: a sebe aparada, a estátua na clareira.
  const [ox, oy] = t.labirinto
  const { sebes, meio, parada } = fazerLabirinto(t.celas[0], t.celas[1], 'esquerda', porTamanho(tamanho, 1, 2, 4), o.sorte)
  const [largo, alto] = [t.celas[0] * 2, t.celas[1] * 2]
  o.canteiro([[ox - 0.3, oy - 0.3], [ox + largo + 0.3, oy - 0.3], [ox + largo + 0.3, oy + alto + 0.3], [ox - 0.3, oy + alto + 0.3]], 'cascalho', 0.4)
  for (const [de, ate] of sebes) o.muro({ de: [ox + de[0], oy + de[1]], ate: [ox + ate[0], oy + ate[1]], material: 'sebe', espessura: 24 })
  o.peca('estatua', [ox + meio[0] + 0.15, oy + meio[1]], { vezes: 1.15, folga: 0 })
  // O labirinto ocupa a caixa dele inteira.
  for (let x = ox + 2; x < ox + largo; x += 2) for (let y = oy + 2; y < oy + alto; y += 2) o.reservar([x, y], 2.2)

  // A pérgola por cima da alameda do mirante, e o mirante com a estátua grande.
  const [p, q] = [aoMirante[1], aoMirante[2]]
  o.peca('pergolaComTrepadeira', [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], { giro: (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI, vezes: 1.35 })
  o.perto('estatuaEquestre', [t.mirante[0] + 2.9, t.mirante[1] + 0.4], { giro: 90, vezes: 1.2 }, 1.6)
  o.perto('estatua', [fx - t.raioDaFonte - 1.4, fy + 2.6], {}, 2.4)
  o.perto('estatua', [fx + t.raioDaFonte + 1.6, fy + 3.4], {}, 2.4)

  // O portão, e o canteiro em flor: em arcos quebrados em volta da fonte, nunca a volta toda.
  o.peca('portalDoPasseio', portao, { placa: true, versao: 'madeira' })
  for (let i = 0; i < porTamanho(tamanho, 6, 9, 13); i += 1) {
    const a = 0.5 + i * 0.62 + o.entre(-0.12, 0.12)
    const r = t.raioDaFonte + o.entre(0.85, 1.25)
    const em: Ponto = [fx + Math.cos(a) * r, fy + Math.sin(a) * r]
    const jeito = { giro: virarPara(em, t.fonte) + o.entre(-10, 10), folga: 0.15, vezes: 1.25 }
    if (o.cabe('canteiroDeFlores', em, jeito)) o.peca('canteiroDeFlores', em, jeito)
  }
  for (let i = 0; i < porTamanho(tamanho, 2, 4, 7); i += 1) o.perto('canteiroDeFlores', [o.entre(4, w - 4), o.entre(4, h - 4)], { giro: o.entre(0, 180), vezes: o.entre(1, 1.4) }, 3)
  for (const em of [[t.coreto[0] - 1.6, t.coreto[1] + 4.2], [portao[0] + 3.6, portao[1] - 2.6]] as const) o.perto('laranjeiraEmCanteiro', em, {}, 2.4)
  o.bancos('bancoDePraca', porTamanho(tamanho, 1, 2, 3), aoCoreto, 1.1)
  o.bancos('bancoDePraca', porTamanho(tamanho, 1, 1, 3), aoMirante, 1.1)
  o.bancos('bancoDePraca', porTamanho(tamanho, 1, 2, 3), chegada.slice(1), 1.3)
  for (const [x, y] of [chegada[2], aoCoreto[1], aoMirante[1], daVolta[1]]) o.perto('lampiao', [x - 1.9, y + 1.1], { versao: 'posteAGas', vezes: 1.7 }, 1.8)
  o.beiraDeArvores(porTamanho(tamanho, 11, 15, 22), 4)
  o.moitasSoltas(porTamanho(tamanho, 4, 7, 13), 3.4)

  return o.pronta(
    [
      { onde: { casas: o.casasDosCaminhos().filter(([c, l]) => Math.hypot(c + 0.5 - lx, l + 0.5 - ly) > cintura + 0.6) }, parte: 1, fazer: 'passeia', nome: 'Passeio do jardim' },
      { onde: { casas: [[Math.floor(t.coreto[0]), Math.floor(t.coreto[1])], [Math.floor(t.coreto[0]) - 1, Math.floor(t.coreto[1])]] }, quantos: 2, fazer: 'trabalha', nome: 'Músicos do coreto' },
    ],
    [portao[0], h - 1],
    [[fx, fy + t.raioDaFonte - 0.8], [t.coreto[0] + 1.6, t.coreto[1] + 2.6], [lx, ly], t.mirante, [ox + parada[0], oy + parada[1]]],
  )
}

/**
 * A FEIRA NOTURNA: as ruas tortas que se cruzam num largo, as barracas em curva dos dois lados, cada uma com o seu giro e o seu pano, os arcos de
 * lanternas por cima, os braseiros e o palco com os músicos. As barracas são de enfeite: a loja é outra coisa. Pura.
 */
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { comecarObra, porTamanho, virarPara, type PlantaDoLugar } from './planta'

const RUA = 'paralelepipedo'
const TERRA = 'terra-batida'

interface Traco {
  readonly lados: Ponto
  readonly largo: Ponto
  readonly raioDoLargo: number
  readonly palco: Ponto
  /** As ruas, da ponta até o largo ou de ponta a ponta. A primeira é a da entrada. */
  readonly ruas: readonly (readonly Ponto[])[]
}

const TRACOS: Readonly<Record<TamanhoDoLugar, Traco>> = {
  pequeno: {
    lados: [22, 19], largo: [11, 8.6], raioDoLargo: 2.9, palco: [11.4, 3.7],
    ruas: [[[10.4, 18.8], [10.4, 17.2], [9.6, 14], [11, 10.6]], [[4.4, 10.8], [6.6, 9.6], [9, 8.8]], [[13, 8.6], [15.6, 9.8], [17.5, 12.6]]],
  },
  medio: {
    lados: [33, 26], largo: [16.6, 11.2], raioDoLargo: 3.8, palco: [16.8, 4.2],
    ruas: [
      [[16.8, 25.8], [16.8, 24.2], [15, 20.4], [17.2, 16.8], [16.6, 14]],
      [[4.7, 15.4], [7, 12.6], [10, 12.8], [13.6, 11.2]],
      [[19.6, 11.2], [23.4, 13.4], [26.2, 12], [28.3, 14.8]],
      [[23.4, 13.4], [23, 17.4], [26.2, 20.6]],
    ],
  },
  grande: {
    lados: [45, 34], largo: [22.6, 14.4], raioDoLargo: 4.6, palco: [23, 5.4],
    ruas: [
      [[22.8, 33.8], [22.8, 32.2], [20.6, 27.6], [23.6, 23], [22.6, 18]],
      [[4.8, 20.2], [7.6, 16.4], [12, 17], [18.6, 14.6]],
      [[26.4, 14.4], [31.4, 17], [36.6, 15], [40.2, 18.2]],
      [[31.4, 17], [31, 22.6], [35, 27.2], [39.8, 27.6]],
      [[12, 17], [12.8, 22.4], [9.4, 27.4]],
      [[7, 16.4], [8.4, 10.6], [13.4, 7.4]],
    ],
  },
}

export function plantaDaFeiraNoturna(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const { lados: [w, h], largo, raioDoLargo, palco, ruas } = TRACOS[tamanho]
  const o = comecarObra(semente, w, h)
  const meia = porTamanho(tamanho, 1.25, 1.4, 1.5)
  const portao = ruas[0][1]
  const tortas = ruas.map((rua, r) => rua.map(([x, y], i): Ponto => (r === 0 && i < 2) || i === 0 || i === rua.length - 1 ? [x, y] : [x + o.entre(-0.4, 0.4), y + o.entre(-0.4, 0.4)]))
  o.terreno('grama-calma')

  // A terra pisada em volta das ruas, e o calçamento por cima.
  for (const [r, rua] of tortas.entries()) o.pisado(meia + 2.6, TERRA, r === 0 ? rua.slice(2) : rua)
  o.canteiro(Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2
    const r = raioDoLargo + 2.6 + 0.4 * Math.sin(a * 3 + 1) + 0.3 * Math.sin(a * 5)
    return [largo[0] + Math.cos(a) * r, largo[1] + Math.sin(a) * r]
  }), TERRA, 1)
  for (const rua of tortas) o.alameda(meia, RUA, rua, 0.3)
  o.largo(largo, raioDoLargo, RUA, 0.3)

  // O palco no largo, com os braseiros da boca de cena; a música é a de festa, que o mestre troca ou cala.
  const doPalco = porTamanho(tamanho, 1.35, 1.6, 2)
  o.peca('palcoDeBardo', palco, { vezes: doPalco, folga: 0.1, mais: { som: { fonte: 'pronto:danca', volume: 0.5, alcance: porTamanho(tamanho, 10, 14, 18) } } })
  for (const lado of [-1, 1]) o.perto('braseiro', [palco[0] + lado * (1.5 * doPalco + 0.8), palco[1] + doPalco], { folga: 0.1 }, 0.8)

  // As barracas: o balcão para a rua, os giros sorteados, e de vez em quando um vão com barris ou a carrocinha.
  const versoes = ['comida', 'tecidos', 'brinquedos'] as const
  let qual = Math.floor(o.entre(0, 3))
  const arcos: { readonly em: Ponto; readonly giro: number }[] = []
  for (const [r, rua] of tortas.entries()) {
    const comprida = comprimento(rua)
    for (const lado of [-1, 1]) {
      for (let s = (r === 0 ? 4.4 : 1.2) + o.entre(0, 1) + (lado > 0 ? 0.9 : 0); s < comprida - 0.6;) {
        const { em: [x, y], reto: [dx, dy] } = noTraco(rua, s)
        const [nx, ny] = [-dy * lado, dx * lado]
        const vezes = o.entre(0.98, 1.16)
        const em: Ponto = [x + nx * (meia + 0.35 + vezes), y + ny * (meia + 0.35 + vezes)]
        const giro = virarPara(em, [x, y]) + o.entre(-11, 11)
        if (o.sorte() < 0.05) {
          o.perto('carrinhoDeDoces', em, { giro, versao: o.escolhe(['algodaoDoce', 'pipoca', 'sorvete']), folga: 0.1, vezes: 1.1 }, 0.8)
          s += 1.8
          continue
        }
        const jeito: JeitoDaBarraca = { giro, vezes, versao: versoes[qual % 3], folga: 0.12, ...(qual % 2 === 0 ? {} : { outraCor: true }) }
        if (!o.cabe('barracaDaFeira', em, jeito)) {
          s += 0.5
          continue
        }
        o.peca('barracaDaFeira', em, jeito)
        qual += o.sorte() < 0.7 ? 1 : 2
        s += o.entre(3.3, 3.8)
      }
    }
    for (let s = r === 0 ? 4 : 2.6; s < comprida - 1; s += o.entre(4.2, 5.4)) {
      const { em, reto: [dx, dy] } = noTraco(rua, s)
      arcos.push({ em, giro: (Math.atan2(dy, dx) * 180) / Math.PI + 90 + o.entre(-8, 8) })
    }
  }
  const deArco = ['redondas', 'compridas', 'estrelas'] as const
  for (const [i, { em, giro }] of arcos.entries()) o.peca('arcoDeLanternas', em, { giro: ((giro + 90) % 180) - 90, versao: deArco[i % 3], vezes: porTamanho(tamanho, 0.82, 0.9, 0.96), folga: 0 })

  // As mesas no largo, os braseiros nas esquinas e o que sobrou das carroças.
  for (let i = 0; i < porTamanho(tamanho, 2, 4, 7); i += 1) {
    const a = o.entre(0.2, 2.9)
    const em: Ponto = [largo[0] + Math.cos(a) * raioDoLargo * 0.62, largo[1] + Math.sin(a) * raioDoLargo * 0.62]
    if (Math.abs(em[0] - largo[0]) > 1.2) o.peca('mesaRedonda', em, { vezes: 1.05, folga: 0 })
  }
  for (const rua of tortas.slice(1)) o.perto('braseiro', [rua[0][0] + 1, rua[0][1] + meia + 0.8], { folga: 0.1 }, 1.6)
  for (const tipo of porTamanho(tamanho, ['barril', 'caixa', 'barril'] as const, ['barril', 'caixa', 'barril', 'fardoAmarrado', 'carroca'] as const, ['barril', 'caixa', 'barril', 'fardoAmarrado', 'carroca', 'caixa', 'barril', 'carroca'] as const)) {
    const { em: [x, y] } = noTraco(o.escolhe(tortas), o.entre(3, 8))
    o.perto(tipo, [x + o.entre(-4, 4), y + o.entre(-4, 4)], { giro: o.entre(0, 180), folga: 0.12 }, 2.6)
  }
  o.peca('portalDoPasseio', portao, { placa: true, versao: 'comLuzes' })
  o.beiraDeArvores(porTamanho(tamanho, 9, 14, 20), 3.6)
  o.moitasSoltas(porTamanho(tamanho, 1, 3, 6), 3)

  const [bx, by] = [Math.floor(palco[0]), Math.floor(palco[1] - 0.1)]
  return o.pronta(
    [
      { onde: { casas: o.casasDosCaminhos() }, parte: 1, fazer: 'passeia', nome: 'Gente da feira' },
      { onde: { casas: [[bx - 1, by], [bx + 1, by]] }, quantos: 2, fazer: 'trabalha', nome: 'Músicos da feira' },
    ],
    [portao[0], h - 1],
    [[largo[0], largo[1] + 0.6], ...tortas.slice(1).map((rua): Ponto => noTraco(rua, 1.2).em)],
  )
}

type JeitoDaBarraca = NonNullable<Parameters<ReturnType<typeof comecarObra>['peca']>[2]>

const comprimento = (rua: readonly Ponto[]): number => rua.slice(1).reduce((soma, [x, y], i) => soma + Math.hypot(x - rua[i][0], y - rua[i][1]), 0)

/** O ponto a `s` casas do começo da rua, e para onde ela vai ali. */
function noTraco(rua: readonly Ponto[], s: number): { readonly em: Ponto; readonly reto: Ponto } {
  let falta = s
  for (let i = 1; i < rua.length; i += 1) {
    const [[ax, ay], [bx, by]] = [rua[i - 1], rua[i]]
    const longe = Math.hypot(bx - ax, by - ay) || 1
    if (falta <= longe || i === rua.length - 1) {
      const t = Math.min(1, falta / longe)
      return { em: [ax + (bx - ax) * t, ay + (by - ay) * t], reto: [(bx - ax) / longe, (by - ay) / longe] }
    }
    falta -= longe
  }
  return { em: rua[0], reto: [1, 0] }
}

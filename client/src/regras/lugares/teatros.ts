/**
 * OS DOIS TEATROS. O AO AR LIVRE: a concha do palco e os degraus de pedra em meia-lua no terreno, com o corredor no meio. O FECHADO: o saguão, a
 * plateia e a coxia em três salas com porta, cada uma com o seu telhado, o palco de cortina e as poltronas em filas curvas. Puro.
 */
import type { TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { bilheteiro, comecarObra, porTamanho, virarPara, type PlantaDoLugar } from './planta'

const LAJES = 'lajeado-poligonal'

export function plantaDoTeatroAberto(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  /** Os aros de degraus, em vezes o tamanho de fábrica (o arco vai de pouco mais da metade até 8 casas). */
  const aros = porTamanho<readonly number[]>(tamanho, [0.95], [1.3], [1.05, 1.95])
  const maior = aros[aros.length - 1]
  const vao = 1.2
  const doPalco = porTamanho(tamanho, 0.95, 1.2, 1.5)
  const w = Math.ceil((8 * maior + vao) * 2 + 7.6)
  const fundoDoPalco = 4.5 * doPalco
  const [cx, frente]: Ponto = [w / 2, 2.8 + fundoDoPalco]
  const h = Math.ceil(frente + 0.4 + 8 * maior + 5)
  const o = comecarObra(semente, w, h)
  o.terreno('grama-calma')

  // O chão da orquestra, em leque diante do palco, e o corredor que desce até ele.
  const leque: Ponto[] = [[cx - 4.4 * doPalco, frente - 0.6]]
  for (let i = 0; i <= 18; i += 1) {
    const a = Math.PI - (i / 18) * Math.PI
    const r = 4.7 * aros[0] + vao + 0.5
    leque.push([cx + Math.cos(a) * r, frente + 0.2 + Math.sin(a) * r])
  }
  leque.push([cx + 4.4 * doPalco, frente - 0.6])
  const degrausDeTerra: Ponto[] = Array.from({ length: 61 }, (_, i) => {
    const a = Math.PI * (1.05 - (i / 60) * 1.1)
    const r = 8 * maior + vao + 0.7 + 0.3 * Math.sin(a * 9)
    return [cx + Math.cos(a) * r, frente + 0.2 + Math.sin(a) * r]
  })
  o.canteiro(degrausDeTerra, 'terra-batida', 0.8)
  o.canteiro(leque, LAJES, 0.2)
  o.alameda(1.15, LAJES, [[cx, h - 0.2], [cx + o.entre(-0.2, 0.2), h - 2], [cx, frente + 1.6]], 0.3)

  o.peca('palcoDeTeatro', [cx, frente - fundoDoPalco / 2], { versao: 'concha', vezes: doPalco, folga: 0 })
  for (const vezes of aros) {
    const r = 4 * vezes
    o.peca('arquibancadaEmArco', [cx + r + vao, frente + 0.4 + r], { giro: 180, vezes, versao: 'pedra', folga: 0 })
    o.peca('arquibancadaEmArco', [cx - r - vao, frente + 0.4 + r], { giro: 270, vezes, versao: 'pedra', folga: 0 })
  }
  // Os braseiros marcam a boca de cena; o portal, a chegada.
  for (const lado of [-1, 1]) {
    o.peca('braseiro', [cx + lado * (4 * doPalco + 0.7), frente + 0.2 + o.entre(-0.2, 0.2)], { folga: 0 })
    o.perto('bandeiraComprida', [cx + lado * (4 * doPalco + 1.5), frente - 2.2], {}, 1.2)
    o.perto('lampiao', [cx + lado * 2.3, h - 3.4 + o.entre(-0.4, 0.4)], { versao: 'posteAGas', vezes: 1.7 }, 1.4)
  }
  o.peca('portalDoPasseio', [cx, h - 1.6], { placa: true, versao: 'comBandeiras' })
  const bilheteria = o.perto('bilheteria', [cx + 4.3, h - 2.3], { giro: o.entre(-8, 8), versao: 'madeira' }, 2.2)
  o.perto('carroca', [cx - 5.4 * doPalco - 1.2, frente - 2.6], { giro: o.entre(60, 110) }, 2)
  for (const tipo of ['caixa', 'bau', 'harpa'] as const) o.perto(tipo, [cx + 5.4 * doPalco + o.entre(0, 1.4), frente - 2.4 + o.entre(-1, 1.4)], { giro: o.entre(-30, 30), folga: 0.12 }, 2)
  o.beiraDeArvores(porTamanho(tamanho, 10, 14, 19), 4)

  const casas: Ponto[] = []
  for (let l = Math.floor(frente); l < h; l += 1) {
    for (let c = 0; c < w; c += 1) {
      const [dx, dy] = [Math.abs(c + 0.5 - cx) - vao, l + 0.5 - frente - 0.4]
      const r = Math.hypot(dx, dy)
      if (dx > 0.4 && dy > 0.4 && aros.some((vezes) => r > 5 * vezes && r < 7.5 * vezes)) casas.push([c, l])
    }
  }
  const r = 6.2 * aros[0]
  return o.pronta(
    [
      { onde: { casas }, parte: 0.85, fazer: 'assiste', nome: 'Plateia ao ar livre' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > frente + 8 * maior) }, parte: 0.15, fazer: 'passeia', nome: 'Chegada do teatro' },
      { onde: { casas: [[Math.floor(cx) - 1, Math.floor(frente - fundoDoPalco * 0.35)], [Math.floor(cx) + 1, Math.floor(frente - fundoDoPalco * 0.35)]] }, quantos: 2, fazer: 'trabalha', nome: 'Músicos do palco' },
      ...bilheteiro(bilheteria),
    ],
    [cx, h - 1],
    [[cx, frente + 1.4], [cx, frente - fundoDoPalco * 0.4], [cx + vao + r * Math.SQRT1_2, frente + 0.4 + r * Math.SQRT1_2], [cx - vao - r * Math.SQRT1_2, frente + 0.4 + r * Math.SQRT1_2]],
  )
}

export function plantaDoTeatroFechado(tamanho: TamanhoDoLugar, semente: number): PlantaDoLugar {
  const largo = porTamanho(tamanho, 12, 16, 22)
  const [daCoxia, daPlateia, doSaguao] = porTamanho(tamanho, [4, 11, 4] as const, [5, 14, 5] as const, [6, 19, 6] as const)
  const [x0, y0] = [5, 3]
  const [x1, yCoxia, yPlateia, ySaguao] = [x0 + largo, y0 + daCoxia, y0 + daCoxia + daPlateia, y0 + daCoxia + daPlateia + doSaguao]
  const [w, h] = [largo + 10, ySaguao + 7]
  const o = comecarObra(semente, w, h)
  const cx = x0 + largo / 2
  o.terreno('grama-calma')

  // O largo diante da fachada, e o beco dos artistas ao lado.
  o.canteiro([[x0 - 1.4, ySaguao - 1.2], [x1 + 1.4, ySaguao - 1.6], [x1 + 1.9, ySaguao + 2.6], [cx + 4.4, h - 1.5], [cx - 4.2, h - 1.3], [x0 - 1.8, ySaguao + 2.9]], LAJES, 0.5)
  o.alameda(1.5, LAJES, [[cx, h - 0.2], [cx, ySaguao - 0.5]], 0.4)
  o.alameda(1, 'cascalho', [[x0 - 1.4, ySaguao + 1.6], [x0 - 1.6, (y0 + ySaguao) / 2], [x0 - 1.3, y0 + daCoxia / 2]], 0.7)
  o.passagem(1, [[cx, ySaguao], [cx, yCoxia + 7]])

  const caixa = (a: number, b: number): readonly Ponto[] => [[x0, a], [x1, a], [x1, b], [x0, b]]
  const comum = { redonda: false, teto: 'telhas', parede: 'parede-caiada', espessura: 18 } as const
  const saguao = o.sala({ ...comum, pontos: caixa(yPlateia, ySaguao), chao: 'marmore' })
  const plateia = o.sala({ ...comum, pontos: caixa(yCoxia, yPlateia), chao: 'assoalho-claro', principal: true, semParede: [2] })
  const coxia = o.sala({ ...comum, pontos: caixa(y0, yCoxia), chao: 'assoalho-claro', semParede: [2] })
  o.porta({ em: [cx, ySaguao], vao: 2, tipo: 'double' })
  o.porta({ em: [cx, yPlateia], vao: 2, tipo: 'double' })
  o.porta({ em: [x0 + 1.5, yCoxia], vao: 1, tipo: 'normal' })
  o.porta({ em: [x0, y0 + Math.floor(daCoxia / 2) + 0.5], vao: 1, tipo: 'normal' })

  // O palco encosta na coxia; as filas fazem curva em volta de um ponto dentro dele.
  const doPalco = porTamanho(tamanho, 1, 1.3, 1.8)
  o.peca('palcoDeTeatro', [cx, yCoxia + 0.25 + 2.25 * doPalco], { versao: 'cortinaAberta', vezes: doPalco, folga: 0 })
  const boca = yCoxia + 0.25 + 4.5 * doPalco
  const centro: Ponto = [cx, boca - porTamanho(tamanho, 3.4, 4, 6)]
  const deFora = porTamanho(tamanho, 1, 2, 2)
  for (let y = boca + 1.7; y <= yPlateia - 1.5; y += 1.5) {
    const r = y - centro[1]
    for (const lado of [-1, 1]) {
      for (let k = 0; k <= deFora - 1; k += 1) {
        const a = Math.PI / 2 - (lado * (1.15 + 1.6 + k * 3.3)) / r
        const em: Ponto = [centro[0] + Math.cos(a) * r, centro[1] + Math.sin(a) * r]
        // Fora da parede, e nunca ao lado do palco.
        if (Math.abs(em[0] - cx) + 1.6 > largo / 2 - 0.2 || em[1] < boca + 0.9) continue
        // A poltrona olha para o norte: vira-se para o palco com meia volta.
        o.peca('poltronasDeTeatro', em, { giro: virarPara(em, centro) + 180, versao: 'veludo', folga: 0 })
      }
    }
  }
  o.peca('tapeteLongo', [cx, (boca + 1 + yPlateia) / 2], { vezes: Math.max(1, (yPlateia - boca - 1.4) / 4), folga: 0 })
  for (const lado of [-1, 1]) {
    o.peca('lampiao', [cx + lado * (largo / 2 - 0.7), boca + 0.1], { vezes: 1.4, folga: 0 })
    o.peca('vaso', [cx + lado * (largo / 2 - 0.8), yPlateia - 0.8], { vezes: 1.5, folga: 0 })
  }

  // O saguão: o balcão de um lado, a espera do outro, o lustre e o tapete no meio.
  const meioDoSaguao = (yPlateia + ySaguao) / 2
  o.peca('tapeteRedondo', [cx, meioDoSaguao], { vezes: 1.25, folga: 0 })
  o.peca('lustreDeVelas', [cx, meioDoSaguao], { folga: 0 })
  o.peca('balcao', [cx + largo * 0.3, meioDoSaguao + 0.2], { vezes: 1.2, folga: 0 })
  o.peca('sofa', [cx - largo * 0.32, yPlateia + 0.95], { folga: 0 })
  o.peca('estatua', [cx - largo * 0.42, ySaguao - 1], { folga: 0 })
  for (const [dx, y] of [[-0.18, ySaguao - 0.8], [0.18, yPlateia + 0.8], [0.44, yPlateia + 0.9]] as const) o.peca('vaso', [cx + largo * dx, y], { vezes: 1.3, folga: 0 })

  // A coxia: a roupa, os baús, o piano e o que serve ao cenário.
  const doFundo = ['araraDeRoupas', 'bau', 'piano', 'caixa', 'araraDeRoupas', 'harpa'] as const
  doFundo.slice(0, porTamanho(tamanho, 4, 6, 6)).forEach((tipo, i, todos) => {
    o.peca(tipo, [x0 + 3.6 + ((largo - 5) * i) / (todos.length - 1), y0 + (i % 2 === 0 ? 0.9 : 1.7) + o.entre(-0.1, 0.4)], { giro: o.entre(-12, 12), folga: 0 })
  })

  // Reserva o prédio inteiro para o que vem de fora não entrar nele.
  for (let x = x0 + 1.5; x < x1; x += 2) for (let y = y0 + 1.5; y < ySaguao; y += 2) o.reservar([x, y], 1.8)
  o.peca('portalDoPasseio', [cx, ySaguao + 1.15], { placa: true, versao: 'comLuzes', folga: 0 })
  for (const lado of [-1, 1]) {
    o.perto('lampiao', [cx + lado * 2.6, h - 2.6], { versao: 'posteAGas', vezes: 1.7 }, 1.4)
    o.perto('laranjeiraEmCanteiro', [cx + lado * (largo * 0.34), ySaguao + 1.2], {}, 1)
  }
  o.bancos('bancoDePraca', 2, [[cx - largo * 0.36, h - 3.4], [cx + largo * 0.36, h - 3.4]], 0.3)
  o.perto('carroca', [x1 - 1, ySaguao + 3.2], { giro: o.entre(-20, 20) }, 2)
  o.perto('canteiroDeFlores', [x0 + 1.4, ySaguao + 3.6], { giro: o.entre(-20, 20) }, 2)
  o.beiraDeArvores(porTamanho(tamanho, 9, 11, 14), 3.2)

  return o.pronta(
    [
      { onde: { sala: plateia }, parte: 0.75, fazer: 'assiste', senta: true, nome: 'Plateia do teatro' },
      { onde: { sala: saguao }, parte: 0.25, fazer: 'passeia', nome: 'Saguão do teatro' },
      { onde: { sala: coxia }, quantos: 2, fazer: 'trabalha', nome: 'Coxia do teatro' },
    ],
    [cx, h - 1],
    [[cx + 3.4, meioDoSaguao + 1], [cx, boca + 1], [cx, yCoxia + 2.25 * doPalco + 0.6], [x0 + 1.5, y0 + 2.6]],
  )
}

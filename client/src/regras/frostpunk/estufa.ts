/** A ESTUFA E O REFEITÓRIO: a horta debaixo do vidro embaçado, aquecida, a cozinha com os panelões e o salão das mesas compridas. Pura. */
import type { Ponto } from '../cidade/contas'
import { porTamanho } from '../lugares/planta'
import { ANEXO, ESTUFA, SALAO } from './cara'
import { comodo, obraDoFrio, type Frio } from './obra'

export const plantaDaEstufa: Frio = (pedido) => {
  const { tamanho } = pedido
  const [w, h] = porTamanho(tamanho, [33, 25], [39, 29], [48, 34])
  const [x0, y0, y1] = [3.2, 4.2, h - 6.2]
  const xs = porTamanho(tamanho, 14.6, 17.4, 21.6)
  const yc = y0 + porTamanho(tamanho, 5, 5.6, 6.8)
  const o = obraDoFrio(pedido, w, h, { calorEm: [xs, (y0 + y1) / 2] })
  const [estufa, cozinha, salao] = [comodo(x0, y0, xs, y1), comodo(xs, y0, w - 3.4, yc), comodo(xs, yc, w - 3.4, y1)]
  const [ge, gs] = [(x0 + xs) / 2, xs + (w - 3.4 - xs) * 0.42]
  const naPassagem = yc + 2.2
  const patio = comodo(1.2, y1 + 0.4, w - 1.2, h - 0.5)
  const noNorte = comodo(1.2, 0.5, w - 1.2, y0 - 0.3)

  o.terreno()
  o.rua(1, [[gs, h - 0.8], [gs, y1 + 0.3]])
  o.rua(0.8, [[gs, y1 + 2.6], [ge, y1 + 2.4], [ge, y1 + 0.3]])
  const naEstufa = o.quarto(estufa, ESTUFA, { chao: 'terra-arada', semParede: [1], ...(o.emRuina ? { semTeto: true } : {}) })
  const naCozinha = o.quarto(cozinha, ANEXO, { chao: 'concreto' })
  const noSalao = o.quarto(salao, SALAO, { chao: 'madeira-gasta', principal: true, semParede: [0] })
  o.porta([ge, y1], 2, 'double', 'deitada')
  o.porta([gs, y1], 2, 'double', 'deitada')
  o.porta([xs, naPassagem], 1, 'normal', 'emPe')
  const naCozinhaX = w - 3.4 - 1.8
  o.porta([naCozinhaX, yc], 1, 'normal', 'deitada')
  o.passagem(0.6, [[ge, y1 - 1], [ge, y0 + 2]])
  o.passagem(0.55, [[ge, naPassagem], [xs + 1.4, naPassagem], [gs, naPassagem]])
  o.passagem(0.6, [[gs, y1 - 1], [gs, naPassagem]])
  o.passagem(0.5, [[gs, naPassagem], [naCozinhaX, naPassagem], [naCozinhaX, yc - 1.4]])
  o.chao(comodo(ge - 0.75, y0 + 0.4, ge + 0.75, y1 - 0.4), 'tabuas-com-frestas', 0.1, true)
  o.chao(comodo(cozinha.x0 + 0.5, y0 + 0.4, cozinha.x0 + 5.2, yc - 0.5), 'chapa-aquecida', 0.3, true)

  // A horta: canteiros de tamanhos e plantas diferentes dos dois lados da grelha, um pouco tortos.
  const PLANTAS = ['legumes', 'repolhos', 'aboboras', 'legumes', 'repolhos'] as const // as const: a lista é fixa
  const [esquerda, direita] = [comodo(x0 + 0.3, y0 + 0.4, ge - 0.8, y1 - 0.4), comodo(ge + 0.8, y0 + 0.4, xs - 0.3, y1 - 0.4)]
  for (const [lado, c] of [esquerda, direita].entries()) {
    o.solto(c, 'plantacaoEmFileiras', [(c.x0 + c.x1) / 2, lado === 0 ? y0 + 2.4 : y1 - 2.6], { folga: 0.12, giro: o.escolhe([0, 180]), vezes: porTamanho(tamanho, 0.9, 1, 1.2) }, 2)
    for (let i = 0; i < porTamanho(tamanho, 4, 6, 9); i += 1) o.solto(c, 'horta', [o.entre(c.x0 + 1, c.x1 - 1), o.entre(c.y0 + 1, c.y1 - 1)], { versao: PLANTAS[(i + lado) % PLANTAS.length], giro: o.escolhe([0, 90, 0]) + o.entre(-4, 4), vezes: o.entre(0.95, 1.25), folga: 0.16 }, 3)
    o.solto(c, 'canteiroDeFlores', [c.x0 + 1, (c.y0 + c.y1) / 2], { folga: 0.1, giro: 90 }, 3)
  }
  o.naParede(estufa, 'oeste', 'canosDeParede', 0.3)
  o.naParede(estufa, 'oeste', 'canosDeParede', 0.72)
  o.naParede(estufa, 'norte', 'barril', 0.06)
  o.naParede(estufa, 'norte', 'sacosDeGrao', 0.9)
  // O fogareiro não tem versão apagada: congelada ou em ruína, a estufa fica sem ele.
  for (const [x, y] of [[x0 + 1.4, y1 - 1.6], [xs - 1.3, y0 + 1.6]] satisfies Ponto[]) o.soSe(o.funcionando, () => o.solto(estufa, 'salamandra', [x, y], { folga: 0.12 }, 4))

  // A cozinha e o salão: as panelas de um lado, as mesas compridas do outro, cada uma no seu passo.
  o.naParede(cozinha, 'norte', 'panelaoDoRefeitorio', 0.24, { versao: 'cheio' })
  o.naParede(cozinha, 'norte', 'fogaoALenhaDeFerro', 0.5)
  o.naParede(cozinha, 'norte', 'pia', 0.62)
  o.naParede(cozinha, 'norte', 'prateleiraDeDeposito', 0.78)
  o.naParede(cozinha, 'oeste', 'prateleiraDePotes', 0.7)
  o.naParede(cozinha, 'leste', 'sacosEmPilha', 0.4)
  o.solto(cozinha, 'mesa', [xs + 3.4, yc - 1.5], { folga: 0.4, giro: o.entre(-3, 3) }, 2)
  o.solto(cozinha, 'caixoteAberto', [naCozinhaX - 2.6, yc - 1.1], { versao: 'verdura', folga: 0.1 }, 2)
  for (let i = 0; i < porTamanho(tamanho, 5, 7, 12); i += 1) {
    const larga = salao.x1 - salao.x0
    const giro = o.entre(-3, 3) + (i % 3 === 2 ? 90 : 0)
    const mesa = o.solto(salao, 'mesaDeBanquete', [salao.x0 + 2.4 + ((i * 0.37 + 0.1) % 1) * (larga - 4.8), naPassagem + 1.8 + ((i * 0.61) % 1) * (y1 - naPassagem - 3)], { giro, folga: 0.85 }, 4)
    if (mesa === null) continue
    const a = ((giro + 90) * Math.PI) / 180
    for (const lado of [-1, 1]) o.solto(salao, 'bancoCorrido', [mesa[0] + Math.cos(a) * 0.86 * lado + o.entre(-0.3, 0.3), mesa[1] + Math.sin(a) * 0.86 * lado], { giro: giro + o.entre(-3, 3), folga: 0.04 }, 0.4)
  }
  o.naParede(salao, 'leste', 'fogaoALenhaDeFerro', 0.5)
  o.naParede(salao, 'leste', 'sacosEmPilha', 0.84)
  o.naParede(salao, 'sul', 'prateleiraDeDeposito', 0.74)
  o.naParede(salao, 'sul', 'barril', 0.9)
  o.naParede(salao, 'oeste', 'relogioDePonto', 0.6)

  // Fora: a torre que aquece a horta, o silo da comida e a fila do sopão.
  o.marcante([patio, noNorte], 'torreDeCalor', [x0 + 2, h - 3], { versao: 'nova', giro: o.deQuarto() })
  o.marcante([patio, comodo(1.2, 0.5, w - 1.2, h - 0.5)], 'siloComFaixa', [w - 4.6, h - 3], { versao: 'gasto', vezes: porTamanho(tamanho, 0.8, 0.9, 1), giro: o.deQuarto() })
  o.solto(patio, 'placaDeRua', [gs - 2.6, y1 + 1.6], { placa: true, vezes: 1.3, folga: 0.1 }, 3)
  o.solto(patio, 'sinoDeTurno', [gs + 2.8, y1 + 1.8], { versao: 'tocando', folga: 0.1 }, 3)
  o.poste([gs + 1.9, h - 2])
  o.poste([ge - 2, y1 + 1.4])
  o.solto(patio, 'treno', [(ge + gs) / 2, h - 2.2], { versao: 'deCarga', giro: 90 + o.entre(-12, 12), folga: 0.15 }, 3)
  o.solto(patio, 'caixoteNevado', [ge + 2.4, h - 2], { versao: 'trio', giro: o.entre(0, 90), folga: 0.12 }, 2)
  o.tralha(comodo(1.2, 0.6, w - 1.2, h - 0.6), porTamanho(tamanho, 4, 6, 9))
  for (const c of [estufa, salao, patio]) o.soSe(o.emRuina, () => o.entulhar(c, 3))
  o.geloNasParedes(estufa, 2)
  o.geloNasParedes(salao, 3)
  o.beiraBrava(porTamanho(tamanho, 5, 7, 10))
  o.neveNosCantos(porTamanho(tamanho, 22, 28, 38), [estufa, cozinha, salao])
  return o.pronta(
    [
      { onde: { sala: naEstufa }, quantos: porTamanho(tamanho, 1, 2, 3), fazer: 'trabalha', nome: 'Horta' },
      { onde: { sala: naCozinha }, quantos: 2, fazer: 'trabalha', nome: 'Cozinha' },
      { onde: { sala: noSalao }, parte: 0.4, fazer: 'passeia', nome: 'Refeitório' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > y1) }, parte: 0.4, fazer: 'passeia', nome: 'Fila do sopão' },
    ],
    [gs, h - 0.8],
    [[gs, y1 - 1.2], [xs - 1.2, naPassagem], [ge, y0 + 2], [naCozinhaX, yc - 1.3], [ge, y1 + 1.4]],
  )
}

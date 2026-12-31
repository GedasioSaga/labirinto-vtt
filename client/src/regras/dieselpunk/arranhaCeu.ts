/**
 * O ARRANHA-CÉU DÉCO: o saguão com a estátua, os escritórios e a diretoria com terraço, três andares sobre a mesma pegada. O elevador em gaiola
 * para nos três, com a escada de metal do lado. Pura.
 */
import type { Ponto } from '../cidade/contas'
import { porTamanho, type PlantaDoLugar } from '../lugares/planta'
import { COROA, DECO, VIDRO } from './cara'
import { comodo, obraDaIndustria, type Comodo, type Industria, type ObraDaIndustria } from './obra'

const LADO_DO_ELEVADOR = 2
const LANCE = 2.8

export const plantaDoArranhaCeu: Industria = ({ tamanho, semente, chamines, estado }) => {
  const [w, h] = porTamanho(tamanho, [24, 24], [27, 27], [34, 32])
  const [x0, x1, y0, y1] = [3, w - 3, 4, h - 6]
  const yc = y0 + porTamanho(tamanho, 5, 5.8, 7)
  const gx = (x0 + x1) / 2 - 1.4
  const [fundos, salao] = [comodo(x0, y0, x1, yc), comodo(x0, yc, x1, y1)]

  // O poço: o elevador no canto e um lance de escada para cada andar, no mesmo lugar em todos.
  const elevador: Ponto = [x1 - 1.5, yc + 1.6]
  const subida = (qual: number): readonly [Ponto, Ponto] => [[x1 - 4.1 - qual * 2, yc + 0.7 + LANCE], [x1 - 4.1 - qual * 2, yc + 0.7]]
  const oPoco = (o: ObraDaIndustria): void => {
    o.reservarCaixa(elevador, LADO_DO_ELEVADOR + 0.4, LADO_DO_ELEVADOR + 0.4)
    for (const qual of [0, 1]) o.reservarCaixa([subida(qual)[0][0], yc + 0.7 + LANCE / 2], 1.5, LANCE)
    // Quem sai de um e entra no outro anda na faixa da frente.
    o.passagem(0.7, [[elevador[0], yc + LANCE + 1.6], [subida(1)[0][0], yc + LANCE + 1.6]])
    o.passagem(0.6, [[elevador[0], yc + LANCE + 1.6], [elevador[0], yc + 2.6]])
    for (const qual of [0, 1]) o.passagem(0.5, [[subida(qual)[0][0], yc + LANCE + 1.6], subida(qual)[0]])
  }
  const naFrente: Ponto = [subida(0)[0][0], yc + LANCE + 1.6]
  const mesasSoltas = (o: ObraDaIndustria, c: Comodo, quantas: number): void => {
    for (let i = 0; i < quantas; i += 1) {
      const coluna = i % 2
      o.mesaComCadeira(c, 'mesaDeEscritorio', [c.x0 + 2.4 + coluna * 3.4 + o.entre(-0.3, 0.3), c.y0 + 2 + Math.floor(i / 2) * 2.7 + coluna * 0.7], { giro: o.escolhe([0, 180]) + o.entre(-6, 6), versao: o.escolhe(['arrumada', 'cheiaDePapel', 'cheiaDePapel']) }, 'cadeiraGiratoria', o.escolhe(['deCouro', 'deCouroGasta']))
    }
  }

  // ---------- o térreo ----------
  const o = obraDaIndustria(semente, w, h)
  o.terreno('asfalto-com-oleo', 0.6)
  o.chao(comodo(x0 - 1.5, y0 - 1.5, x1 + 1.5, y1 + 2.6), 'ladrilho-de-fabrica-gasto', 0.4)
  const noSaguao = o.quarto(salao, { ...COROA, chao: 'marmore', principal: true })
  const nosFundos = o.quarto(fundos, { ...DECO, chao: 'ladrilho-de-fabrica', semParede: [2] })
  o.porta([gx, y1], 3, 'double', 'deitada')
  o.porta([gx - 2.4, yc], 1, 'normal', 'deitada')
  o.passagem(0.8, [[gx, h - 0.7], [gx, yc + LANCE + 1.6], naFrente])
  o.passagem(0.6, [[gx, yc + LANCE + 1.6], [gx - 2.4, yc + 1.5], [gx - 2.4, yc - 1.8]])
  oPoco(o)
  o.solto(salao, 'estatua', [x0 + 2.6, y1 - 2.4], { versao: 'deco', vezes: porTamanho(tamanho, 1.1, 1.5, 1.7), folga: 0.3 }, 3)
  o.naParede(salao, 'oeste', 'balcaoDeAtendimento', 0.3, { versao: 'aberto', vezes: 1.2 })
  o.naParede(salao, ['leste', 'sul', 'oeste', 'norte'], 'sofaModerno', 0.72)
  o.solto(salao, 'mesaRedonda', [x1 - 2.8, y1 - 2.6], { vezes: 0.8 }, 1.4)
  o.naParede(salao, 'sul', 'vaso', 0.24, { vezes: 1.5 })
  o.naParede(salao, 'sul', 'vaso', 0.68, { vezes: 1.5 })
  o.naParede(salao, 'norte', 'relogioDePe', 0.1)
  o.naParede(salao, 'sul', 'luminariaDeChao', 0.95, { versao: 'arco' })
  o.naParede(fundos, 'norte', 'armarioDeFerro', 0.1)
  o.naParede(fundos, 'norte', 'armarioDeFerro', 0.16)
  o.naParede(fundos, 'norte', 'quadroDeDisjuntores', 0.4)
  o.naParede(fundos, 'leste', 'caldeiraAVapor', 0.5)
  o.naParede(fundos, 'norte', 'prateleiraDeDeposito', 0.7)
  o.solto(fundos, 'pilhaTortaDeCaixotes', [x1 - 5.6, yc - 1.6], { giro: o.entre(-12, 12), versao: 'trio' })
  o.naParede(fundos, 'oeste', 'pia', 0.6)
  const rua = comodo(1, y1 + 0.4, w - 1, h - 0.4)
  o.peca('letreiroDeco', [gx + 5, y1 + 0.78], { folga: 0, placa: true, vezes: 0.9 })
  o.solto(rua, 'carroAntigo', [gx + 6.4, h - 2.3], { giro: o.entre(-3, 3), vezes: 1.2, folga: 0.2 }, 3)
  o.solto(rua, 'lampiao', [gx - 3, h - 2.5], { versao: 'posteDeRua', vezes: 1.4 })
  o.solto(rua, 'bancoDePraca', [x0 + 2.2, y1 + 1.5], { giro: 0 })
  o.solto(rua, 'hidrante', [x1 - 0.8, h - 3])
  o.chamines([comodo(0.6, 0.4, w - 0.6, y0 - 0.1)], chamines ?? 0)

  // ---------- os escritórios ----------
  const p = obraDaIndustria(semente + 1, w, h)
  const noPrimeiro = p.quarto(salao, { ...DECO, chao: 'assoalho-claro' })
  p.quarto(fundos, { ...DECO, chao: 'assoalho-claro', semParede: [2], ...(estado === 'emRuina' ? { semTeto: true } : {}) })
  p.porta([gx, yc], 1, 'normal', 'deitada')
  p.passagem(0.65, [naFrente, [gx, yc + LANCE + 1.6], [gx, yc - 2.2]])
  oPoco(p)
  mesasSoltas(p, comodo(x0, yc + 0.4, gx - 0.7, y1), porTamanho(tamanho, 3, 5, 8))
  mesasSoltas(p, comodo(gx + 0.8, yc + LANCE + 2.4, x1, y1), porTamanho(tamanho, 2, 4, 6))
  p.naParede(salao, 'oeste', 'gaveteiroDeArquivo', 0.95, { versao: 'fileira' })
  p.naParede(salao, 'norte', 'bebedouro', 0.06)
  p.naParede(salao, 'norte', 'armarioDeFerro', 0.26)
  p.naParede(salao, 'norte', 'armarioDeFerro', 0.31)
  p.naParede(salao, 'leste', 'vaso', 0.62, { vezes: 1.3 })
  p.solto(fundos, 'mesaDeMapas', [x0 + 4.2, (y0 + yc) / 2 + 0.1], { versao: 'deMetal', giro: o.entre(-2, 2), folga: 0.5 }, 1.2)
  p.naParede(fundos, 'norte', 'quadroBranco', 0.3, { versao: 'croqui' })
  p.solto(fundos, 'mesaDeEscritorio', [x1 - 5, (y0 + yc) / 2 + 0.3], { giro: p.entre(-8, 8), versao: 'cheiaDePapel', vezes: 1.2 }, 1.4)
  p.naParede(fundos, 'leste', 'estanteDeRolos', 0.4)
  p.naParede(fundos, 'norte', 'gravadorDeRolo', 0.78)
  p.naParede(fundos, 'norte', 'gaveteiroDeArquivo', 0.92)

  // ---------- a diretoria e o terraço ----------
  const q = obraDaIndustria(semente + 2, w, h)
  const yt = y1 - porTamanho(tamanho, 3.4, 4, 5)
  const [ante, terraco] = [comodo(x0, yc, x1, yt), comodo(x0, yt, x1, y1)]
  const naDiretoria = q.quarto(fundos, { ...DECO, chao: 'assoalho-claro', semParede: [2] })
  q.quarto(ante, { ...DECO, chao: 'marmore' })
  q.chao(terraco, 'ladrilho-de-fabrica', 0)
  for (const [de, ate] of [[[x0, yt], [x0, y1]], [[x0, y1], [x1, y1]], [[x1, y1], [x1, yt]]] satisfies [Ponto, Ponto][]) q.muro({ de, ate, ...VIDRO, material: 'aco-rebitado', espessura: 8 })
  q.porta([gx, yc], 2, 'double', 'deitada')
  q.porta([gx, yt], 2, 'double', 'deitada')
  const daqui = Math.min(yt - 0.9, naFrente[1])
  q.passagem(0.6, [[naFrente[0], daqui], [gx, daqui]])
  q.passagem(0.65, [[gx, yt + 1.6], [gx, yc - 1.9]])
  oPoco(q)
  // O tapete passa por baixo da mesa: os dois vão no lugar certo, sem procurar vão.
  q.peca('tapeteComBarra', [x0 + 3.8, (y0 + yc) / 2 + 0.1], { versao: 'liso', folga: 0 })
  q.peca('mesaDeEscritorio', [x0 + 4.3, (y0 + yc) / 2 + 0.1], { giro: 90, versao: 'cheiaDePapel', vezes: 1.4, folga: 0 })
  q.peca('cadeiraGiratoria', [x0 + 3.1, (y0 + yc) / 2 + 0.1], { giro: 270, versao: 'deCouro', vezes: 1.2, folga: 0 })
  q.naParede(fundos, 'norte', 'cofre', 0.06)
  q.naParede(fundos, 'norte', 'pintura', 0.42, { versao: 'abstrato' })
  q.naParede(fundos, 'leste', 'sofaModerno', 0.45)
  q.naParede(fundos, 'norte', 'radioComRetratos', 0.78)
  q.naParede(ante, 'oeste', 'mesaDeEscritorio', 0.4)
  q.solto(ante, 'estatua', [x0 + 5.4, (yc + yt) / 2], { versao: 'deco', vezes: 0.9, folga: 0.3 }, 2)
  q.naParede(ante, 'sul', 'sofaModerno', 0.72)
  q.naParede(ante, 'sul', 'vaso', 0.6, { vezes: 1.4 })
  q.naParede(ante, 'leste', 'gaveteiroDeArquivo', 0.9)
  q.naParede(ante, 'norte', 'vaso', 0.1, { vezes: 1.4 })
  q.solto(terraco, 'mesaRedonda', [x0 + 3.2, yt + 1.9], { folga: 0.4 })
  q.solto(terraco, 'cadeira', [x0 + 4.4, yt + 1.9], { giro: 90, folga: 0.02 }, 0.8)
  q.solto(terraco, 'cadeira', [x0 + 2, yt + 1.9], { giro: 270, folga: 0.02 }, 0.8)
  q.solto(terraco, 'holofoteDeVigia', [x1 - 2, yt + 1.9], { versao: 'deBusca', giro: 0 })
  if (estado === 'emRuina') {
    o.entulhar(salao, 4)
    p.entulhar(salao, 4)
    p.entulhar(fundos, 2)
    q.entulhar(terraco, 2)
    // O poço sem o elevador: o cabo caiu com as vigas.
    for (const obra of [o, p, q]) obra.peca('vigaCaida', elevador, { giro: obra.entre(0, 180), folga: 0 })
  }
  const pronta: PlantaDoLugar = o.pronta(
    [
      { onde: { sala: noSaguao }, parte: 0.4, fazer: 'passeia', nome: 'Saguão' },
      { onde: { sala: nosFundos }, quantos: 1, fazer: 'trabalha', nome: 'Zelador' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > y1) }, parte: 0.2, fazer: 'passeia', nome: 'Calçada da torre' },
    ],
    [gx, h - 0.8],
    [[gx, y1 - 1.4], naFrente, [gx - 2.4, yc - 1.6], [elevador[0], yc + LANCE + 1.6]],
  )
  return {
    ...pronta,
    andares: [
      p.andar(1, [{ onde: { sala: noPrimeiro }, parte: 0.5, fazer: 'trabalha', nome: 'Escritórios' }], [naFrente, [subida(1)[0][0], naFrente[1]], [gx, yc - 2]]),
      q.andar(2, [{ onde: { sala: naDiretoria }, quantos: 2, fazer: 'trabalha', nome: 'Diretoria' }], [[subida(1)[0][0], daqui], [gx, yc - 1.7], [gx, yt + 1.5]]),
    ],
    escadas: [0, 1].map((qual) => ({ de: subida(qual)[0], ate: subida(qual)[1], largura: 1.3, noAndar: qual, leva: qual + 1 })),
    elevadores: [{ em: elevador, largura: LADO_DO_ELEVADOR, altura: LADO_DO_ELEVADOR, paradas: [0, 1, 2] }],
  }
}

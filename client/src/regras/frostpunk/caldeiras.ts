/** A CASA DAS CALDEIRAS: o salão de tijolo congelado com as caldeiras sobre a grelha, o comando atrás do vidro embaçado, os silos e o tubo que sai pela neve. Pura. */
import type { Ponto } from '../cidade/contas'
import { porTamanho } from '../lugares/planta'
import { ANEXO, SALAO, VIDRO } from './cara'
import { comodo, obraDoFrio, type Frio } from './obra'

export const plantaDasCaldeiras: Frio = (pedido) => {
  const { tamanho, estado } = pedido
  const [w, h] = porTamanho(tamanho, [33, 27], [40, 31], [49, 37])
  const [x0, y0, y1] = [3.4, 6.4, h - 6]
  const xs = w - porTamanho(tamanho, 10.6, 13, 15.6)
  const ym = y1 - porTamanho(tamanho, 5.6, 6.2, 7)
  const o = obraDoFrio(pedido, w, h, { calorEm: [(x0 + xs) / 2, (y0 + y1) / 2] })
  const [salao, deposito, comando] = [comodo(x0, y0, xs, y1), comodo(xs, y0, w - 3.4, ym), comodo(xs, ym, w - 3.4, y1)]
  const [patio, norte] = [comodo(1.2, y1 + 0.4, w - 1.2, h - 0.5), comodo(1.2, 0.5, w - 1.2, y0 - 0.3)]
  const gx = x0 + (xs - x0) * 0.46
  const [doDeposito, doComando] = [ym - 1.8, y1 - 1.8]

  o.terreno()
  o.mancha([w - 7, y0 - 2], 3, 'patio-de-carvao')
  o.rua(1.1, [[gx, h - 0.8], [gx, y1 + 0.3]])
  const noSalao = o.quarto(salao, SALAO, { chao: 'chapa-xadrez-com-oleo', principal: true, semParede: [1] })
  o.quarto(deposito, ANEXO, { chao: 'terra-batida-fria', semParede: [3], ...(estado === 'emRuina' ? { semTeto: true } : {}) })
  const noComando = o.quarto(comando, ANEXO, { chao: 'madeira-gasta', semParede: [0, 3] })
  o.muro({ de: [xs, y0], ate: [xs, ym], material: SALAO.parede, espessura: 18, pintado: true })
  o.muro({ de: [xs, ym], ate: [xs, y1], ...VIDRO })
  o.porta([gx, y1], 3, 'gate', 'deitada')
  o.porta([xs, doDeposito], 2, 'double', 'emPe')
  o.porta([xs, doComando], 1, 'normal', 'emPe')
  o.passagem(0.75, [[gx, y1 - 1], [gx, y0 + 2]])
  o.passagem(0.6, [[gx, doDeposito], [xs + 2, doDeposito]])
  o.passagem(0.55, [[gx, doComando], [xs + 1.5, doComando]])
  o.chao(comodo(gx - 1.05, y0 + 0.5, gx + 1.05, y1 - 0.5), 'grelha-com-gelo', 0.15, true)
  o.chao(comodo(x0 + 0.6, y0 + 0.6, gx - 1.6, y1 - 2), 'chapa-aquecida', 0.35, true)

  // As caldeiras: a colossal no fundo e as de fornalha em volta, com os canos saindo delas.
  const [esquerda, direita] = [comodo(x0 + 0.2, y0 + 0.2, gx - 1, y1 - 0.2), comodo(gx + 1, y0 + 0.2, xs - 0.2, y1 - 0.2)]
  o.marcante([esquerda, direita], 'caldeiraColossal', [(esquerda.x0 + esquerda.x1) / 2, y0 + 3], { versao: 'acesa', folga: 0.25 })
  if (tamanho !== 'pequeno') o.solto(direita, 'caldeiraColossal', [(direita.x0 + direita.x1) / 2, y0 + 3.4], { versao: 'acesa', folga: 0.2 }, 2)
  for (let i = 0; i < porTamanho(tamanho, 2, 2, 4); i += 1) o.solto(i % 2 === 0 ? esquerda : direita, 'caldeiraDeFornalha', [i % 2 === 0 ? (esquerda.x0 + esquerda.x1) / 2 : (direita.x0 + direita.x1) / 2, y1 - 2.6 - Math.floor(i / 2) * 4.2 + o.entre(-0.5, 0.5)], { versao: o.escolhe(['acesa', 'gasta', 'acesa']), giro: i % 2 === 0 ? 0 : 180, folga: 0.18 }, 2.2)
  o.naParede(esquerda, 'oeste', 'painelDeValvulas', 0.4)
  o.naParede(esquerda, 'oeste', 'canosDeParede', 0.72)
  o.naParede(esquerda, 'norte', 'canosDeParede', 0.2)
  o.naParede(direita, 'norte', 'canosDeParede', 0.7)
  o.naParede(direita, 'sul', 'relogioDePonto', 0.4)
  o.naParede(direita, 'sul', 'carrinhoDeFerramentas', 0.8)
  o.naParede(esquerda, 'sul', 'barril', 0.2)

  // O carvão chega pelo depósito.
  o.naParede(deposito, 'norte', 'pilhaDeMinerio', 0.2, { versao: 'carvao', vezes: 2.6 })
  o.naParede(deposito, 'norte', 'pilhaDeMinerio', 0.6, { versao: 'carvao', vezes: 2 })
  o.solto(deposito, 'carrinhoDeMina', [xs + 3.4, doDeposito - 1.8], { versao: 'comCarvao', giro: o.entre(-30, 30), vezes: 1.3, folga: 0.12 }, 2)
  o.naParede(deposito, 'leste', 'picaretaEPa', 0.5)
  o.naParede(deposito, 'leste', 'sacosEmPilha', 0.8)

  // O comando olha as caldeiras pelo vidro.
  o.mesaComCadeira(comando, 'mesaDeComando', [xs + 2, ym + 2.2], { giro: 270, folga: 0.1 }, 'cadeiraGiratoria')
  o.naParede(comando, 'leste', 'gaveteiroDeArquivo', 0.3)
  o.naParede(comando, 'leste', 'fogaoALenhaDeFerro', 0.6)
  o.naParede(comando, 'norte', 'quadroDeDisjuntores', 0.7)
  o.naParede(comando, 'sul', 'armarioDeFerro', 0.8)
  o.naParede(comando, 'sul', 'mesaDeEscritorio', 0.46)

  // Fora: os silos com a faixa, o tubo por cima da neve e o carvão do turno.
  const silo = porTamanho(tamanho, 0.8, 0.95, 1)
  o.marcante([norte], 'siloComFaixa', [x0 + 3, y0 - 3], { versao: 'novo', vezes: Math.min(silo, (norte.y1 - norte.y0 - 0.5) / 4), giro: o.deQuarto() })
  o.marcante([norte], 'siloComFaixa', [x0 + 8, y0 - 3], { versao: 'gasto', vezes: Math.min(silo, (norte.y1 - norte.y0 - 0.5) / 4), giro: o.deQuarto() })
  o.solto(norte, 'tuboGigante', [(x0 + 12 + w - 2) / 2, y0 - 2.4], { versao: o.escolhe(['comGelo', 'inteiro']), folga: 0.1 }, 3)
  o.solto(patio, 'postoDeCarvao', [w - 6, h - 3], { versao: 'cheio', giro: o.entre(-6, 6) }, 4)
  o.solto(patio, 'torreDeCalor', [x0 + 1.6, h - 2.8], { versao: 'gasta', giro: o.deQuarto() }, 3)
  o.solto(patio, 'placaDeRua', [gx - 3, y1 + 1.5], { placa: true, vezes: 1.3, folga: 0.1 }, 3)
  o.poste([gx + 2.2, y1 + 1.4])
  o.poste([w - 9.6, y1 + 1.6])
  o.solto(patio, 'pilhaDeMinerio', [gx + 4.4, h - 2.2], { versao: 'carvaoComNeve', vezes: 2.2, giro: o.entre(0, 360) }, 3)
  if (estado === 'emRuina') for (const c of [esquerda, direita, deposito, patio]) o.entulhar(c, 2)
  o.tralha(comodo(1.2, 0.6, w - 1.2, h - 0.6), porTamanho(tamanho, 3, 5, 8))
  o.geloNasParedes(salao, 3)
  o.geloNasParedes(comando, 2)
  o.neveNosCantos(porTamanho(tamanho, 20, 28, 38), [salao, deposito, comando])
  o.beiraBrava(porTamanho(tamanho, 5, 7, 10))
  return o.pronta(
    [
      { onde: { sala: noSalao }, parte: 0.3, fazer: 'trabalha', nome: 'Foguistas' },
      { onde: { sala: noComando }, quantos: 2, fazer: 'trabalha', nome: 'Comando das válvulas' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > y1) }, parte: 0.2, fazer: 'passeia', nome: 'Entrada das caldeiras' },
    ],
    [gx, h - 0.8],
    [[gx, y1 - 1], [gx, y0 + 2.2], [xs + 1.8, doDeposito], [xs + 1.4, doComando]] satisfies Ponto[],
  )
}

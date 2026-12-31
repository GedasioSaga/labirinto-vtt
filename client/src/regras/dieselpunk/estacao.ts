/** A ESTAÇÃO E O PÁTIO DE MANOBRA: três linhas de carga com desvio e um trem a diesel, o saguão, a sala do chefe e a oficina. Pura. */
import type { Ponto } from '../cidade/contas'
import { porTamanho, type TrilhoDaPlanta } from '../lugares/planta'
import { ANEXO, GALPAO } from './cara'
import { comodo, obraDaIndustria, type Industria } from './obra'

/** O que a linha toma para cada lado do meio dela, em casas: o trem passa por ali. */
const MEIA_LINHA = 1.45

export const plantaDaEstacao: Industria = ({ tamanho, semente, chamines, estado }) => {
  const [w, h] = porTamanho(tamanho, [38, 28], [46, 30], [56, 34])
  const o = obraDaIndustria(semente, w, h)
  const [linhaA, linhaB, linhaC] = [5, 9, 12.8]
  const [cais, frente, y1] = [14.8, 17, h - 5]
  const [saguao, chefe, oficina] = [comodo(4, frente, 17, y1), comodo(17, frente, 23, y1), comodo(w - 16, frente, w - 4, y1)]
  o.terreno('patio-de-carvao', 0.7)
  o.chao(comodo(2.2, cais, w - 2.2, h - 1), 'concreto', 0.6)

  // As linhas: duas que cruzam o pátio, ligadas pelo desvio, e a terceira que sai da segunda e morre na oficina.
  const d = w * 0.36
  const trilhos: readonly TrilhoDaPlanta[] = [
    { tipo: 'carga', pontos: [[0.6, linhaA], [w * 0.5, linhaA], [w - 0.6, linhaA]] },
    { tipo: 'carga', pontos: [[0.6, linhaB], [w * 0.5, linhaB], [w - 0.6, linhaB]] },
    { tipo: 'carga', pontos: [[w * 0.12, linhaA], [w * 0.12 + 3.6, linhaA + 0.5], [w * 0.12 + 9.4, linhaB - 0.5], [w * 0.12 + 13, linhaB]] },
    { tipo: 'carga', pontos: [[d, linhaB], [d + 3.6, linhaB + 0.5], [d + 9, linhaC - 0.4], [d + 12.4, linhaC], [w - 4.4, linhaC]] },
  ]
  for (const y of [linhaA, linhaB]) o.reservarCaixa([w / 2, y], w, MEIA_LINHA * 2)
  o.reservarCaixa([w * 0.12 + 6.5, (linhaA + linhaB) / 2], 13, linhaB - linhaA)
  o.reservarCaixa([(d + w - 4.4) / 2, (linhaB + linhaC) / 2 + 0.7], w - 4.4 - d, linhaC - linhaB + 1.5)

  const noSaguao = o.quarto(saguao, { ...ANEXO, vestir: GALPAO.vestir, chao: 'ladrilho-de-fabrica', principal: true })
  const noChefe = o.quarto(chefe, { ...ANEXO, chao: 'ladrilho-de-fabrica-gasto', semParede: [3], ...(estado === 'emRuina' ? { semTeto: true } : {}) })
  const naOficina = o.quarto(oficina, { ...GALPAO, chao: 'chapa-xadrez-com-oleo' })
  const gx = 10.5
  o.porta([gx, y1], 2, 'double', 'deitada')
  o.porta([gx, frente], 2, 'double', 'deitada')
  o.porta([17, y1 - 1.8], 1, 'normal', 'emPe')
  o.porta([oficina.x0 + 4, frente], 3, 'gate', 'deitada')
  o.porta([oficina.x0, y1 - 1.8], 1, 'normal', 'emPe')
  o.passagem(0.75, [[gx, h - 0.7], [gx, cais + 0.9]])
  o.passagem(0.65, [[4, cais + 0.9], [w - 5, cais + 0.9]])
  o.passagem(0.6, [[gx, y1 - 1.8], [18.6, y1 - 1.8]])
  o.passagem(0.6, [[oficina.x0 - 1.6, cais + 0.9], [oficina.x0 - 1.6, y1 - 1.8], [oficina.x0 + 1.6, y1 - 1.8]])
  o.passagem(0.6, [[oficina.x0 + 4, frente], [oficina.x0 + 4, y1 - 1.4]])

  // O saguão: a bilheteria, os bancos de quem espera, a banca e o relógio.
  o.naParede(saguao, 'oeste', 'balcaoDeAtendimento', 0.42, { versao: 'comVidro' })
  o.naParede(saguao, 'oeste', 'relogioDePe', 0.78)
  for (const [x, giro] of [[gx - 3.6, 0], [gx + 3.4, 4], [gx - 3.2, 180]] as const) o.solto(saguao, 'bancoDeEspera', [x, giro === 180 ? frente + 3.6 : frente + 2.4], { giro: giro + o.entre(-4, 4), versao: o.escolhe(['tres', 'comMesinha']) }, 1.2)
  o.naParede(saguao, 'leste', 'telefoneConcha', 0.3)
  o.naParede(saguao, 'sul', 'mapaDeParede', 0.2)
  o.naParede(saguao, 'sul', 'bauDeViagem', 0.82, { versao: 'comMaletas' })
  o.solto(saguao, 'mala', [gx + 4.4, frente + 3.7], { giro: o.entre(0, 180) })

  // O chefe: o telégrafo na mesa, o mapa das linhas e o rádio.
  o.mesaComCadeira(chefe, 'mesaDeEscritorio', [20.2, frente + 2.2], { giro: 180 + o.entre(-4, 4), versao: 'cheiaDePapel' }, 'cadeiraGiratoria', 'deCouro')
  o.naParede(chefe, 'leste', 'mapaDeParede', 0.4, { versao: 'comAlfinetes' })
  o.naParede(chefe, 'sul', 'bancadaDeRadio', 0.66, { versao: 'deMetal' })
  o.naParede(chefe, 'norte', 'gaveteiroDeArquivo', 0.14, { versao: 'deMadeira' })
  o.naParede(chefe, 'norte', 'relogioDePonto', 0.84)

  // A oficina: o motor aberto no chão e as máquinas em volta.
  o.solto(oficina, 'motorADiesel', [oficina.x0 + 9.2, y1 - 2.2], { versao: 'partido', giro: o.entre(-5, 5), vezes: 0.8, folga: 0.2 }, 1.6)
  o.solto(oficina, 'guinchoDeMotor', [oficina.x0 + 9.2, frente + 1.9], { giro: o.entre(-16, 16) }, 1.4)
  o.naParede(oficina, 'norte', 'bancadaDeFerramentas', 0.62)
  o.naParede(oficina, 'oeste', 'tornoDeVolante', 0.3)
  o.naParede(oficina, 'leste', 'estanteDePneus', 0.2)
  o.naParede(oficina, 'leste', 'furadeiraDeColuna', 0.5)
  o.naParede(oficina, 'sul', 'tamborQuimico', 0.24)
  o.naParede(oficina, 'sul', 'tamborQuimico', 0.34, { versao: 'aberto' })
  o.naParede(oficina, 'norte', 'armarioDeFerro', 0.94)

  // O pátio: os postes atrás das linhas, a guarita, o carvão e a carga no cais.
  const [norte, noCais, rua] = [comodo(2, 0.6, w - 2, linhaA - MEIA_LINHA), comodo(2.6, cais, w - 2.6, frente - 0.2), comodo(1.6, y1 + 0.3, w - 1.6, h - 0.5)]
  for (const f of [0.22, 0.47, 0.75]) o.solto(norte, 'posteDeFio', [w * f + o.entre(-0.8, 0.8), 2.2], { giro: 90, vezes: 1.2 })
  o.solto(norte, 'pilhaDeMinerio', [w * 0.35, 2.5], { versao: 'carvao', vezes: 1.7 })
  o.solto(norte, 'conteiner', [w * 0.61, 2.3], { giro: o.entre(-6, 6) })
  o.solto(comodo(23.4, frente - 0.4, oficina.x0 - 2.4, y1), 'guaritaDePedra', [(23 + oficina.x0) / 2 - 0.8, frente + 1.4], { versao: 'comAmeias' }, 3)
  o.solto(comodo(23.4, frente, oficina.x0 - 2.4, h - 1), 'holofoteDeVigia', [(23 + oficina.x0) / 2 - 0.8, y1 - 0.4], { giro: 180, versao: 'deBusca' }, 3)
  o.solto(noCais, 'paletesDeMadeira', [5, cais + 0.3], { giro: 8, folga: 0.05 }, 1)
  o.peca('letreiroDeco', [gx + 5.2, y1 + 0.78], { folga: 0, placa: true })
  o.solto(rua, 'caminhaoAntigo', [w - 13, h - 2.6], { versao: 'deCarga', giro: o.entre(-5, 5), folga: 0.2 }, 3)
  o.solto(rua, 'lampiao', [gx - 2.4, h - 2.8], { versao: 'posteDeRua', vezes: 1.4 })
  o.solto(rua, 'lampiao', [gx + 9.4, h - 2.4], { versao: 'posteDeRua', vezes: 1.4 })
  o.chamines(comodo(23.4, frente, w - 1.6, h - 0.8), chamines ?? 1, [[oficina.x0 - 4.4, y1 - 2.4], [w - 6.6, h - 2.6], [oficina.x0 - 5.4, h - 2.4], [oficina.x0 + 1.4, h - 2.4], [25.4, frente + 2], [w - 10, h - 2.2]])
  if (estado === 'emRuina') {
    o.entulhar(saguao, 3)
    o.entulhar(oficina, 3)
    o.entulhar(rua, 3)
  }
  const pronta = o.pronta(
    [
      { onde: { sala: noSaguao }, parte: 0.45, fazer: 'fila', nome: 'Quem espera o trem' },
      { onde: { sala: noChefe }, quantos: 1, fazer: 'trabalha', nome: 'Chefe da estação' },
      { onde: { sala: naOficina }, quantos: 3, fazer: 'trabalha', nome: 'Mecânicos' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l >= Math.floor(cais)) }, parte: 0.45, fazer: 'passeia', nome: 'Cais da estação' },
    ],
    [gx, h - 0.8],
    [[gx, y1 - 1.8], [18.4, y1 - 1.8], [gx, cais + 0.9], [w - 6, cais + 0.9], [oficina.x0 + 1.4, y1 - 1.8], [oficina.x0 + 4, y1 - 1.6]] satisfies Ponto[],
  )
  return { ...pronta, trilhos, trem: { trilho: 0, em: [w * 0.72, linhaA], vagoes: [{ tipo: 'diesel' }, { tipo: 'minerio' }, ...(tamanho === 'pequeno' ? [] : [{ tipo: 'tanque' } as const]), { tipo: 'fechado' }], sozinho: true } }
}

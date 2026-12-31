/** A REFINARIA à beira do rio verde: os tanques e os canos no pátio, a casa de bombas, o laboratório e a boca que despeja na margem. Pura. */
import type { Ponto } from '../cidade/contas'
import { porTamanho } from '../lugares/planta'
import { ANEXO, CASA_DE_ACO } from './cara'
import { comodo, obraDaIndustria, type Industria } from './obra'

/** O verde grosso do que sai dos canos. */
const RIO_VERDE = '#66752f'

export const plantaDaRefinaria: Industria = ({ tamanho, semente, chamines, estado }) => {
  const [w, h] = porTamanho(tamanho, [38, 28], [44, 32], [52, 37])
  const o = obraDaIndustria(semente, w, h)
  const [fases, margem] = [[o.entre(0, 6), o.entre(0, 6)], 5.4]
  const beira = (x: number): number => margem + 0.55 * Math.sin(x * 0.42 + fases[0]) + 0.3 * Math.sin(x * 0.93 + fases[1])
  o.terreno('terra-batida-escura', 0.7)
  const passos = Array.from({ length: Math.round(w - 2.4) + 1 }, (_, i) => 1.2 + i)
  const volta = [...passos].reverse()
  // As duas pontas do rio fecham em curva: o lugar também fica bem no meio de um campo.
  const ponta = (x: number): number => Math.min(1, Math.sqrt(Math.min(x - 1.2, passos[passos.length - 1] - x) / 2.4))
  const noRio = (x: number, y: number): Ponto => [x, 3 + (y - 3) * ponta(x)]
  o.agua([...passos.map((x) => noRio(x, 0.6 + 0.25 * Math.sin(x * 0.7))), ...volta.slice(1, -1).map((x) => noRio(x, beira(x)))], { tipo: 'lago', cor: RIO_VERDE })
  o.reservarCaixa([w / 2, 2.9], w, 6.4)
  // A boca do cano despeja na margem: ela tem o lugar dela, com o rio por baixo.
  o.peca('tubulao', [w * 0.4, margem + 1.7], { versao: 'boca', giro: 270, vezes: 0.7 })

  const y1 = h - 5.6
  const [bombas, lab] = [comodo(3.2, y1 - 8, 14.2, y1), comodo(w - 12.4, y1 - 7, w - 3.2, y1)]
  const patio = comodo(1.6, margem + 1, w - 1.6, h - 0.6)
  const gx = (bombas.x1 + lab.x0) / 2
  const nasBombas = o.quarto(bombas, { ...CASA_DE_ACO, chao: 'chapa-xadrez-com-oleo', principal: true })
  const noLab = o.quarto(lab, { ...ANEXO, chao: 'ladrilho-de-fabrica', ...(estado === 'emRuina' ? { semTeto: true } : {}) })
  const meio = y1 - 3.7
  o.porta([bombas.x1, meio], 2, 'double', 'emPe')
  o.porta([lab.x0, meio], 1, 'normal', 'emPe')
  o.passagem(0.8, [[gx, h - 0.7], [gx, margem + 3]])
  o.passagem(0.65, [[bombas.x0 + 2.4, meio], [lab.x0 + 2.4, meio]])
  o.passagem(0.6, [[gx, margem + 3], [w * 0.4 + 2, margem + 2.6]])
  o.chao(comodo(gx - 1.6, margem + 1.2, gx + 1.6, h - 0.3), 'asfalto-com-oleo', 0.5)
  // As lajes dos tanques e a da frente param na rua: nos outros lugares o concreto fica por cima do asfalto, e o terreno só empilha numa ordem.
  for (const [de, ate] of [[2, gx - 1.9], [gx + 1.9, w - 2]] as const) {
    o.chao(comodo(de, margem + 1.9, ate, y1 - 8.6), 'concreto', 0.5)
    o.chao(comodo(de + 0.4, y1 - 0.2, ate, h - 1.5), 'concreto', 0.5)
  }

  // A casa de bombas.
  o.solto(bombas, 'bombaDePistao', [bombas.x0 + 3, bombas.y0 + 1.9], { folga: 0.2 }, 1.2)
  o.marcante([bombas], 'motorADiesel', [bombas.x0 + 6.4, y1 - 1.5], { folga: 0.1, versao: o.escolhe(['girando', 'gasto']) })
  o.naParede(bombas, 'norte', 'painelDeValvulas', 0.62, { versao: 'comManometros' })
  o.naParede(bombas, 'norte', 'quadroDeDisjuntores', 0.86)
  o.naParede(bombas, 'oeste', 'canoGrosso', 0.4, { versao: 'comValvula' })
  o.naParede(bombas, 'oeste', 'tamborQuimico', 0.62)
  o.naParede(bombas, 'leste', 'extintor', 0.2)

  // O laboratório, onde se prova o óleo.
  o.solto(lab, 'mesaDeLaboratorio', [lab.x0 + 4.4, lab.y0 + 2.4], { giro: o.entre(-3, 3), folga: 0.3 }, 1)
  o.naParede(lab, 'norte', 'capelaDeExaustao', 0.2)
  o.naParede(lab, 'norte', 'estanteDeReagentes', 0.62)
  o.naParede(lab, 'leste', 'armarioDeInflamaveis', 0.3)
  o.naParede(lab, 'leste', 'lavaOlhos', 0.6)
  o.naParede(lab, 'sul', 'gaveteiroDeArquivo', 0.42)
  o.mesaComCadeira(lab, 'mesaDeEscritorio', [lab.x0 + 6.6, y1 - 1.3], { giro: 180, versao: 'cheiaDePapel' }, 'cadeiraGiratoria')

  // O pátio: os tanques desencontrados, a coluna, os silos e a bomba de balancim, com os canos até a margem.
  const deTanques = comodo(2.4, margem + 1.3, w - 2.4, bombas.y0 - 0.3)
  const tanques = porTamanho(tamanho, 3, 4, 6)
  for (let i = 0; i < tanques; i += 1) {
    // Vão nas duas metades do pátio: o meio é da rua que desce até o rio.
    const x = 5 + ((w - 10) * i) / (tanques - 1) + (i === 0 || i === tanques - 1 ? 0 : i < tanques / 2 ? -1.2 : 1.2)
    o.marcante([deTanques, patio], 'tanqueDeCombustivel', [x, margem + (i % 2 === 0 ? 3.2 : 4.2)], { versao: 'rebitado', vezes: o.entre(0.82, 1.15), giro: o.deQuarto(), folga: 0.25 })
  }
  o.solto(patio, 'destiladorIndustrial', [gx + 3.4, bombas.y0 + 0.6], { folga: 0.25, giro: o.entre(-6, 6) }, 3)
  o.marcante([patio], 'siloDeGraos', [gx - 3, y1 - 6.4], { versao: 'bateria', vezes: porTamanho(tamanho, 1, 1.15, 1.3), giro: o.deQuarto() })
  o.solto(patio, 'colunaDeDescarga', [gx + 3, y1 - 0.6], { folga: 0.25 }, 3)
  o.solto(patio, 'bombaDePetroleo', [gx - 3.2, h - 3.4], { giro: o.entre(-8, 8), folga: 0.3 }, 3)
  for (const [x, y, versao] of [[w * 0.62, margem + 1.7, 'vazandoOleo'], [w * 0.62 + 1.02, margem + 1.7, 'reto'], [w * 0.62 + 2.04, margem + 1.7, 'comRegistro']] as const) if (o.cabe('canoGrosso', [x, y], { folga: 0 })) o.peca('canoGrosso', [x, y], { versao, folga: 0 })
  o.marcante([patio], 'caminhaoAntigo', [lab.x0 + 3.6, h - 2.7], { versao: 'deTanque', giro: 180 + o.entre(-4, 4) })
  o.chamines([patio], chamines ?? porTamanho(tamanho, 2, 3, 4))
  o.peca('letreiroDeco', [bombas.x0 + 5.6, y1 + 0.78], { folga: 0, placa: true })
  o.solto(patio, 'tamborQuimico', [bombas.x0 + 4, y1 + 2.4], { giro: 30 })
  o.solto(patio, 'tamborQuimico', [bombas.x0 + 5.1, y1 + 2.9], { giro: 75, versao: 'tombado' })
  for (const [x, y] of [[gx + 1.6, h - 3.2], [bombas.x1 + 1, y1 - 7.4]] satisfies Ponto[]) o.solto(patio, 'lampiao', [x, y], { versao: 'posteDeRua', vezes: 1.4 })
  if (estado === 'emRuina') {
    o.entulhar(patio, 5)
    o.entulhar(lab, 3)
    o.entulhar(bombas, 2)
  }
  return o.pronta(
    [
      { onde: { sala: nasBombas }, quantos: 3, fazer: 'trabalha', nome: 'Turma das bombas' },
      { onde: { sala: noLab }, quantos: 2, fazer: 'trabalha', nome: 'Laboratório' },
      { onde: { casas: o.casasDosCaminhos() }, parte: 0.4, fazer: 'trabalha', nome: 'Pátio dos tanques' },
    ],
    [gx, h - 0.8],
    [[gx, margem + 3], [bombas.x0 + 2.4, meio], [lab.x0 + 2.4, meio], [w * 0.4 + 2, margem + 2.6]],
  )
}

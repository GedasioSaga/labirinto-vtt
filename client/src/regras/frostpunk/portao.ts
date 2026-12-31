/** O PORTÃO DA CIDADE: a muralha de gelo de ponta a ponta, o portão de engrenagem no meio, uma guarita de cada lado e as torres que seguram o frio do lado de dentro. Pura. */
import type { Ponto } from '../cidade/contas'
import { porTamanho } from '../lugares/planta'
import { GUARITA, MURALHA } from './cara'
import { comodo, obraDoFrio, type Frio } from './obra'

/** A muralha para um fio antes da coluna: encostada nela, as duas se cruzariam. */
const ENCOSTA = 0.06

export const plantaDoPortao: Frio = (pedido) => {
  const { tamanho, estado } = pedido
  const [w, h] = porTamanho(tamanho, [35, 26], [43, 30], [53, 36])
  const gx = w / 2
  const ym = h * 0.56
  const o = obraDoFrio(pedido, w, h, { calorEm: [gx, h * 0.2] })
  const vezes = porTamanho(tamanho, 1, 1.2, 1.4)
  const meioPortao = o.medida('portaoDeEngrenagem', { vezes })[0] / 2 + ENCOSTA
  const [larg, fundo] = porTamanho(tamanho, [5.4, 4.4], [6, 4.8], [7, 5.4])
  const longe = meioPortao + 1.4
  const guaritas = [comodo(gx - longe - larg, ym - fundo, gx - longe, ym), comodo(gx + longe, ym - fundo, gx + longe + larg, ym)] as const // as const: são sempre duas, a da esquerda e a da direita
  const [dentro, fora] = [comodo(1.2, 0.6, w - 1.2, ym - 0.7), comodo(1.2, ym + 0.8, w - 1.2, h - 0.6)]
  const torto = o.entre(-2.4, 2.4)

  o.terreno()
  o.rua(1.5, [[gx, h - 0.8], [gx + torto * 0.4, (h + ym) / 2 + 0.8], [gx, ym + 1.4], [gx, ym - 3]], 'neve-de-rua-com-treno')
  o.rua(1.2, [[gx, ym - 3], [gx - torto, h * 0.26], [gx - torto * 0.6, 1]])
  o.peca('portaoDeEngrenagem', [gx, ym], { vezes, versao: 'aberto', folga: 0 })
  o.muro({ de: [0.9, ym], ate: [gx - meioPortao, ym], ...MURALHA })
  o.muro({ de: [gx + meioPortao, ym], ate: [w - 0.9, ym], ...MURALHA })
  const nasGuaritas = guaritas.map((c) => o.quarto(c, GUARITA, { chao: 'chapa-xadrez', semParede: [2], ...(c === guaritas[0] ? { principal: true } : {}) }))
  guaritas.forEach((c, i) => {
    const px = i === 0 ? c.x1 : c.x0
    const py = c.y0 + 1.5
    o.porta([px, py], 1, 'normal', 'emPe')
    o.passagem(0.5, [[px, py], [gx, py]])
    const [longeDaPorta, perto] = i === 0 ? (['oeste', 'leste'] as const) : (['leste', 'oeste'] as const) // as const: são lados do cômodo
    o.naParede(c, 'norte', i === 0 ? 'mesaDeEscritorio' : 'beliche', 0.3)
    o.naParede(c, longeDaPorta, 'fogaoALenhaDeFerro', 0.7)
    o.naParede(c, longeDaPorta, i === 0 ? 'suporteDeArmas' : 'armarioDeFerro', 0.24)
    o.naParede(c, 'sul', i === 0 ? 'painelDeValvulas' : 'bauDeViagem', 0.5)
    o.naParede(c, perto, 'barril', 0.86)
  })

  // Do lado de dentro, o calor: as torres, o carvão e o sino do turno.
  o.marcante([dentro], 'torreDeCalor', [gx - 4.6, h * 0.22], { versao: 'nova', giro: o.deQuarto() })
  o.marcante([dentro], 'torreDeCalor', [gx + 5, h * 0.18], { versao: 'gasta', giro: o.deQuarto() })
  o.marcante([dentro], 'siloComFaixa', [w - 5, 3.4], { versao: 'novo', giro: o.deQuarto(), vezes: porTamanho(tamanho, 0.9, 1, 1.1) })
  const casa = o.casa([w * 0.13 + 1.2, h * 0.2 + 0.6], [gx - torto, h * 0.3], 'alojamento', { larg: 5, fundo: 4.2 })
  o.rua(0.6, [casa.fora, [gx - torto, h * 0.3]])
  o.solto(dentro, 'postoDeCarvao', [w - 6, h * 0.34], { versao: 'cheio', giro: o.entre(-8, 8) }, 4)
  o.solto(dentro, 'sinoDeTurno', [gx + 3.4, h * 0.32], { versao: 'tocando', folga: 0.15 }, 3)
  o.poste([gx - 3, h * 0.36])
  o.solto(dentro, 'automatoDeQuatroPatas', [w * 0.32, h * 0.12 + 1.4], { versao: estado === undefined || estado === 'funcionando' ? 'andando' : 'parado', giro: o.entre(-30, 30), vezes: 0.9 }, 4)
  // Do lado de fora, o frio: a fila de trenós, a cerca caída e a neve alta.
  o.solto(fora, 'placaDeRua', [gx - 4.4, ym + 2.4], { placa: true, vezes: 1.3, folga: 0.1 }, 3)
  o.solto(fora, 'torreDeVigia', [w * 0.16, ym + 3], { versao: 'comNeve' }, 4)
  o.solto(fora, 'trenoAVapor', [w * 0.74, h - 4], { giro: o.entre(150, 210), folga: 0.25 }, 4)
  o.solto(fora, 'treno', [w * 0.32, h - 3.2], { versao: 'deCarga', giro: o.entre(40, 130), folga: 0.15 }, 3)
  o.solto(fora, 'cerca', [w * 0.86, ym + 3.4], { versao: 'comNeve', giro: o.entre(-20, 20), folga: 0.12 }, 3)
  o.solto(fora, 'cerca', [w * 0.08 + 1, h - 4], { versao: 'comNeve', giro: o.entre(50, 90), folga: 0.12 }, 3)
  o.poste([gx + 4, ym + 2.8])
  o.poste([gx - 3.4, h - 4])
  o.solto(fora, 'caixoteNevado', [gx + 5.4, h - 2.6], { versao: 'trio', giro: o.entre(0, 90), folga: 0.12 }, 3)
  o.tralha(dentro, porTamanho(tamanho, 3, 5, 8))
  o.tralha(fora, porTamanho(tamanho, 4, 6, 9))
  if (estado === 'emRuina') {
    o.entulhar(dentro, 4)
    o.entulhar(fora, 3)
  }
  if (o.frio > 0) for (const x of [w * 0.12, w * 0.22, w * 0.8, w * 0.92]) {
    const em: Ponto = [x + o.entre(-1, 1), ym + 0.86]
    const jeito = { versao: o.escolhe(['grosso', 'naBeirada']), folga: 0.02 }
    if (o.cabe('geloPendurado', em, jeito)) o.peca('geloPendurado', em, jeito)
  }
  o.neveNosCantos(porTamanho(tamanho, 24, 32, 44), [comodo(1.4, ym - 0.6, gx - longe - larg, ym + 0.6), comodo(gx + longe + larg, ym - 0.6, w - 1.4, ym + 0.6)])
  o.beiraBrava(porTamanho(tamanho, 7, 9, 13))
  return o.pronta(
    [
      ...nasGuaritas.map((sala) => ({ onde: { sala }, quantos: 1, fazer: 'trabalha' as const, nome: 'Guarda do portão' })), // as const: um dos fazeres da gente
      { onde: { casas: o.casasDosCaminhos() }, parte: 0.4, fazer: 'passeia', nome: 'Passagem do portão' },
    ],
    [gx, h - 0.8],
    [[gx, ym - 3], ...guaritas.map((c, i): Ponto => [i === 0 ? c.x1 - 1.2 : c.x0 + 1.2, c.y0 + 1.5]), casa.dentro, [gx - torto * 0.6, 1.6]],
  )
}

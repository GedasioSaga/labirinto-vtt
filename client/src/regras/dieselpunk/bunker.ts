/** O BUNKER: a casamata, os dentes de concreto e o arame em cima; embaixo o corredor, o comando, o dormitório, o paiol e o gerador. Duas descidas. Pura. */
import type { Ponto } from '../cidade/contas'
import { porTamanho } from '../lugares/planta'
import { CASAMATA, SUBSOLO } from './cara'
import { comodo, obraDaIndustria, type Industria } from './obra'

const LANCE = 2.6

export const plantaDoBunker: Industria = ({ tamanho, semente, chamines, estado }) => {
  const [w, h] = porTamanho(tamanho, [28, 23], [31, 25], [37, 29])
  const [x0, x1, y0, y1] = [3, w - 3, 3, h - 3]
  const [ca, cb] = [y0 + porTamanho(tamanho, 5.2, 5.8, 7), y0 + porTamanho(tamanho, 8, 8.8, 10)]
  const meio = (ca + cb) / 2
  const [casamata, saida] = [comodo(x0 + 2.4, ca - 2.4, x0 + 11, cb + 2.6), comodo(w - 9, meio - 2, w - 4, meio + 2)]
  const [descidaA, descidaB]: readonly (readonly [Ponto, Ponto])[] = [[[x0 + 8.4, meio], [x0 + 8.4 - LANCE, meio]], [[w - 7.6, meio], [w - 7.6 + LANCE, meio]]]

  // ---------- em cima ----------
  const o = obraDaIndustria(semente, w, h)
  const campo = comodo(1.4, 0.6, w - 1.4, h - 0.6)
  const gx = x0 + 6
  o.terreno('grama-escura', 0.9)
  o.canteiro([[x0 + 1, ca - 3.4], [x0 + 12.6, ca - 3], [w - 3, meio - 3], [w - 2.8, meio + 3], [x0 + 13, cb + 4], [gx + 2, h - 1.4], [gx - 2.4, h - 1.2], [x0 + 0.6, cb + 3.4]], 'terra-batida-escura', 1)
  const naCasamata = o.quarto(casamata, { ...CASAMATA, chao: 'concreto', principal: true })
  o.quarto(saida, { ...CASAMATA, espessura: 20, chao: 'concreto', ...(estado === 'emRuina' ? { semTeto: true } : {}) })
  o.porta([gx, casamata.y1], 2, 'double', 'deitada')
  o.porta([saida.x0, meio], 1, 'normal', 'emPe')
  o.passagem(0.8, [[gx, h - 0.7], [gx, casamata.y1 - 1.2]])
  o.passagem(0.6, [[gx, casamata.y1 - 1.2], [descidaA[0][0] + 0.9, meio]])
  o.passagem(0.6, [[gx, casamata.y1 + 1.8], [x0 + 12.6, casamata.y1 + 1.8], [saida.x0 - 1.4, meio], [saida.x0 + 1.4, meio]])
  for (const [[a, y], [b]] of [descidaA, descidaB]) o.reservarCaixa([(a + b) / 2, y], LANCE + 0.4, 1.6)
  // A placa e o que faz a cara do posto entram antes da carga solta: são eles que têm lugar certo.
  o.peca('letreiroDeco', [gx + 5.6, casamata.y1 + 3.4], { placa: true, vezes: 0.8, folga: 0 })
  o.marcante([campo], 'tanqueDeGuerra', [x0 + 15.4, h - 4.6], { versao: o.escolhe(['medio', 'deDoisCanhoes']), giro: o.entre(-10, 10), folga: 0.25 })
  o.naParede(casamata, 'norte', 'canhaoDeCasamata', 0.4, { versao: 'pronto', vezes: 0.8 })
  o.naParede(casamata, 'norte', 'caixasDeMunicao', 0.86)
  o.naParede(casamata, 'oeste', 'radioDeCampanha', 0.6)
  o.naParede(casamata, ['leste', 'sul', 'oeste'], 'suporteDeArmas', 0.62)
  o.solto(campo, 'holofoteDeVigia', [x0 + 14, ca - 3], { giro: 180, versao: 'deBusca' }, 3)
  o.solto(campo, 'canhaoAntiaereo', [w - 7, h - 5.4], { folga: 0.3, giro: o.entre(0, 360) }, 3)
  for (const [x, y, giro] of [[x0 + 12, h - 2, -8], [w - 4.4, h - 7.4, 74], [w * 0.62, 1.9, 5], [2.6, h * 0.5, 82]] as const) o.solto(campo, 'barreiraDeConcreto', [x, y], { versao: 'dentes', giro: giro + o.entre(-6, 6), vezes: 1.4 }, 4)
  for (const [x, y, giro] of [[gx - 4, h - 2.2, 6], [gx + 4.4, h - 1.8, -9], [w * 0.8, h - 2, 4], [w * 0.36, 1.8, -5]] as const) o.solto(campo, 'arameFarpado', [x, y], { giro: giro + o.entre(-8, 8), vezes: 1.3 }, 4)
  for (const [x, y, giro] of [[gx + 2.4, casamata.y1 + 1, 0], [gx - 2.6, casamata.y1 + 1.1, 12], [w - 9.8, h - 6.6, 100]] as const) o.solto(campo, 'sacosDeAreia', [x, y], { giro, versao: o.escolhe(['mureta', 'pilhaAlta']) }, 4)
  o.solto(campo, 'ouricoAntitanque', [x0 + 8.2, h - 3], { giro: 20 }, 2)
  o.solto(campo, 'ouricoAntitanque', [w - 3.6, h - 3.8], { giro: 65 }, 2)
  o.solto(campo, 'sirene', [w - 5.4, meio - 4], { vezes: 1.2 }, 3)
  o.chamines([campo], chamines ?? 0)

  // ---------- embaixo ----------
  const s = obraDaIndustria(semente + 1, w, h)
  const [xa, xb, xc] = [x0 + porTamanho(tamanho, 7, 8, 10), x1 - porTamanho(tamanho, 5, 6.4, 8), x0 + porTamanho(tamanho, 8.6, 10, 13)]
  const [corredor, dormitorio, comando, paiol, gerador, refeitorio] = [comodo(x0, ca, x1, cb), comodo(x0, y0, xa, ca), comodo(xa, y0, xb, ca), comodo(xb, y0, x1, ca), comodo(x0, cb, xc, y1), comodo(xc, cb, x1, y1)]
  s.quarto(corredor, { ...SUBSOLO, chao: 'concreto' })
  const noDormitorio = s.quarto(dormitorio, { ...SUBSOLO, chao: 'concreto', semParede: [2] })
  const noComando = s.quarto(comando, { ...SUBSOLO, chao: 'chapa-xadrez', semParede: [2, 3] })
  s.quarto(paiol, { ...SUBSOLO, chao: 'grelha-sobre-vapor', semParede: [2, 3] })
  const noGerador = s.quarto(gerador, { ...SUBSOLO, chao: 'chapa-xadrez-com-oleo', semParede: [0] })
  s.quarto(refeitorio, { ...SUBSOLO, chao: 'ladrilho-de-fabrica-gasto', semParede: [0, 3] })
  const portas: readonly Ponto[] = [[x0 + 2, ca], [(xa + xb) / 2 + 0.6, ca], [xb + 1.6, ca], [xc - 2.2, cb], [xc + 3, cb]]
  for (const em of portas) s.porta(em, 1, 'normal', 'deitada')
  s.passagem(0.65, [[x0 + 0.9, meio], [x1 - 0.9, meio]])
  for (const [x, y] of portas) s.passagem(0.55, [[x, meio], [x, y < meio ? y - 1.5 : y + 1.5]])

  for (const [t, lado] of [[0.18, 'norte'], [0.5, 'norte'], [0.86, 'norte'], [0.8, 'leste']] as const) s.naParede(dormitorio, lado, 'beliche', t)
  s.naParede(dormitorio, 'oeste', 'armarioDeFerro', 0.72)
  s.naParede(comando, 'norte', 'mapaDeParede', 0.3, { versao: 'comAlfinetes' })
  s.naParede(comando, 'norte', 'bancadaDeRadio', 0.8, { versao: 'deMetal', vezes: 0.9 })
  s.solto(comando, 'mesaDeMapas', [(xa + xb) / 2 - 1.2, (y0 + ca) / 2 + 0.7], { versao: 'completa', vezes: porTamanho(tamanho, 0.7, 0.8, 0.8), giro: s.entre(-3, 3), folga: 0.12 }, 2.4)
  s.naParede(comando, 'leste', 'radarDeParede', 0.4)
  s.naParede(paiol, 'norte', 'caixasDeMunicao', 0.3)
  s.naParede(paiol, 'norte', 'pilhaDeBalasDeCanhao', 0.72)
  s.naParede(paiol, 'leste', 'caixasDeMunicao', 0.7)
  s.solto(gerador, 'motorADiesel', [(x0 + xc) / 2 - 0.6, (cb + y1) / 2 + 0.7], { folga: 0.2, vezes: porTamanho(tamanho, 0.8, 1, 1) }, 1.4)
  s.naParede(gerador, 'oeste', 'tamborQuimico', 0.2)
  s.naParede(gerador, 'sul', 'quadroDeDisjuntores', 0.8)
  for (const [x, y] of [[xc + 5.4, cb + 2.7], [xc + 8.6, cb + 3.1]] satisfies Ponto[]) {
    const mesa = s.solto(refeitorio, 'mesa', [x, y], { giro: s.entre(-4, 4), folga: 0.7 }, 1.4)
    if (mesa !== null) for (const [dx, dy, giro] of [[-0.5, -0.95, 0], [0.5, 0.95, 180], [-0.4, 0.95, 180]] as const) s.solto(refeitorio, 'banqueta', [mesa[0] + dx, mesa[1] + dy], { giro: giro + s.entre(-12, 12), folga: 0.02 }, 0.4)
  }
  s.naParede(refeitorio, 'sul', 'fogaoAGas', 0.5)
  s.naParede(refeitorio, 'sul', 'pia', 0.62)
  s.naParede(refeitorio, 'sul', 'prateleiraDeDeposito', 0.84)
  s.naParede(refeitorio, 'leste', 'mesaDeEscritorio', 0.4)
  if (estado === 'emRuina') {
    o.entulhar(campo, 4)
    s.entulhar(refeitorio, 3)
    s.entulhar(comando, 2)
    s.entulhar(gerador, 2)
  }
  const pronta = o.pronta(
    [
      { onde: { sala: naCasamata }, quantos: 2, fazer: 'trabalha', nome: 'Guarnição da casamata' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > casamata.y1) }, parte: 0.4, fazer: 'passeia', nome: 'Ronda do posto' },
    ],
    [gx, h - 0.8],
    [[gx, casamata.y1 - 1.2], [descidaA[0][0] + 0.6, meio], [saida.x0 + 1.2, meio]],
  )
  return {
    ...pronta,
    andares: [s.andar(-1, [
      { onde: { sala: noComando }, quantos: 3, fazer: 'trabalha', nome: 'Comando' },
      { onde: { sala: noDormitorio }, parte: 0.2, fazer: 'passeia', nome: 'Dormitório' },
      { onde: { sala: noGerador }, quantos: 1, fazer: 'trabalha', nome: 'Mecânico' },
    ], [...portas.map(([x, y]): Ponto => [x, y < meio ? y - 1.3 : y + 1.3]), [x0 + 1, meio], [x1 - 1, meio]])],
    escadas: [descidaA, descidaB].map(([de, ate]) => ({ de, ate, largura: 1.3, noAndar: 0, leva: -1 })),
  }
}

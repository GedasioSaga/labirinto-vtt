/** O POSTO NA NEVASCA: a casa do rádio, a enfermaria e o alojamento em volta do pátio, com os trenós, a torre de vigia, as barracas e o balão. Pura. */
import type { Ponto } from '../cidade/contas'
import { porTamanho } from '../lugares/planta'
import { ANEXO, LATA } from './cara'
import { comodo, obraDoFrio, type Frio } from './obra'

export const plantaDoPosto: Frio = (pedido) => {
  const { tamanho, estado } = pedido
  const [w, h] = porTamanho(tamanho, [31, 27], [38, 31], [46, 37])
  const o = obraDoFrio(pedido, w, h)
  const meio: Ponto = [w * 0.5, h * 0.56]
  const [larg, fundo] = porTamanho(tamanho, [8.6, 6], [9.6, 6.6], [11.4, 7.4])
  const radio = comodo(3, 4.4, 3 + larg, 4.4 + fundo)
  const enfermaria = comodo(w - 3.4 - larg, 3.4, w - 3.4, 3.4 + fundo)
  const campo = comodo(1.2, 1, w - 1.2, h - 0.8)
  const [pr, pe] = [radio.x0 + larg * 0.62, enfermaria.x0 + larg * 0.4]

  o.terreno()
  o.rua(1.1, [[meio[0], h - 0.8], meio, [meio[0] - 1, h * 0.42]], 'neve-de-rua-com-treno')
  o.rua(0.8, [meio, [pr, radio.y1 + 2], [pr, radio.y1 + 0.3]])
  o.rua(0.8, [meio, [pe, enfermaria.y1 + 2.2], [pe, enfermaria.y1 + 0.3]])
  const noRadio = o.quarto(radio, LATA, { chao: 'chapa-xadrez', principal: true })
  const naEnfermaria = o.quarto(enfermaria, ANEXO, { chao: 'madeira-gasta', ...(estado === 'emRuina' ? { semTeto: true } : {}) })
  o.porta([pr, radio.y1], 1, 'normal', 'deitada')
  o.porta([pe, enfermaria.y1], 2, 'double', 'deitada')
  o.naParede(radio, 'norte', 'bancadaDeRadio', 0.34, { versao: 'ligada' })
  o.naParede(radio, 'norte', 'mapaDeParede', 0.78, { versao: 'comAlfinetes' })
  o.naParede(radio, 'leste', 'fogaoALenhaDeFerro', 0.3)
  o.solto(radio, 'cadeiraGiratoria', [radio.x0 + larg * 0.34, radio.y0 + 1.9], { giro: 180 + o.entre(-16, 16), folga: 0.04 }, 1)
  o.solto(radio, 'mesaDeMapas', [radio.x0 + larg * 0.32, radio.y0 + fundo * 0.66], { vezes: 0.7, giro: o.entre(-3, 3), folga: 0.12 }, 1.6)
  o.naParede(radio, 'oeste', 'armarioDeFerro', 0.86)
  o.naParede(radio, 'leste', 'gaveteiroDeArquivo', 0.76)
  o.naParede(radio, 'sul', 'beliche', 0.2)
  for (const t of porTamanho(tamanho, [0.16, 0.5], [0.12, 0.42, 0.7], [0.1, 0.34, 0.6])) o.naParede(enfermaria, 'norte', 'macaComLencol', t)
  o.naParede(enfermaria, 'leste', 'armarioDeRemedios', 0.3)
  o.naParede(enfermaria, 'leste', 'fogaoALenhaDeFerro', 0.7)
  o.naParede(enfermaria, ['oeste', 'sul'], 'mesaDeInstrumentos', 0.5)
  o.naParede(enfermaria, 'sul', 'mesaDeEscritorio', 0.84)
  o.naParede(enfermaria, 'oeste', 'pia', 0.84)
  o.solto(enfermaria, 'biomboHospitalar', [enfermaria.x0 + larg * 0.3, enfermaria.y0 + 2.6], { giro: 90, folga: 0.05 }, 2)

  // O alojamento e as barracas, cada um virado para o pátio.
  const alojamento = o.casa([w * 0.14 + 1.6, h * 0.66], meio, 'alojamento', { larg: 5.2, fundo: 4.4 })
  const casas = [alojamento, ...(tamanho === 'grande' ? [o.casa([w * 0.9 - 2, h * 0.5], meio, 'despensa', { larg: 4.8, fundo: 4 })] : [])]
  for (const { fora } of casas) o.rua(0.6, [fora, meio])
  o.marcante([campo], 'balaoDeCesto', [w * 0.79, h * 0.78], { versao: 'deExploracao', vezes: porTamanho(tamanho, 0.9, 1, 1.1), giro: o.deQuarto() })
  o.marcante([campo], 'torreDeVigia', [meio[0] - 5, h - 3.4], { versao: 'comNeve' })
  o.solto(campo, 'trenoAVapor', [meio[0] + 4.4, h * 0.5], { giro: o.entre(-24, 24), folga: 0.2 }, 4)
  o.solto(campo, 'treno', [meio[0] - 3, h * 0.72], { versao: 'deCacadores', giro: o.entre(60, 120), folga: 0.15 }, 3)
  o.solto(campo, 'treno', [meio[0] + 3, h - 3], { versao: 'deCarga', giro: o.entre(-30, 30), folga: 0.15 }, 3)
  o.solto(campo, 'tendaMilitar', [w * 0.34, h - 3], { versao: 'comNeve', giro: o.entre(-12, 12) }, 4)
  o.solto(campo, 'tendaMilitar', [enfermaria.x1 - 2, enfermaria.y1 + 2.6], { versao: 'enfermaria', giro: o.entre(-8, 8) }, 4)
  o.solto(campo, 'antenaMastro', [(radio.x1 + enfermaria.x0) / 2, 3.6], { vezes: porTamanho(tamanho, 0.7, 0.8, 1), giro: o.deQuarto() }, 2.4)
  o.solto(campo, 'torreDeCalor', [meio[0] + 3, h * 0.36], { versao: 'nova', giro: o.deQuarto() }, 4)
  o.solto(campo, 'placaDeRua', [meio[0] + 2.2, h - 2.2], { placa: true, vezes: 1.3, folga: 0.1 }, 3)
  o.solto(campo, estado === undefined || estado === 'funcionando' ? 'fogueira' : 'fogueiraApagada', [meio[0] - 2.6, meio[1] + 0.6], { folga: 0.2 }, 3)
  for (const em of [[radio.x1 + 1, radio.y1 + 1], [meio[0] + 2.2, h - 4.6], [pe + 2.4, enfermaria.y1 + 1.4]] satisfies Ponto[]) o.poste(em)
  for (const [x, y] of [[radio.x0 + 1.6, radio.y1 + 1.2], [enfermaria.x0 - 1.4, enfermaria.y0 + 3], [w * 0.62, h - 2]] satisfies Ponto[]) o.solto(campo, 'caixoteNevado', [x, y], { versao: o.escolhe(['caixote', 'barril', 'trio']), giro: o.entre(0, 90), folga: 0.12 }, 3)
  o.solto(campo, 'arvoreSeca', [w * 0.05 + 1.4, h * 0.42], { versao: 'comGelo', giro: o.entre(0, 360) }, 3)
  o.tralha(campo, porTamanho(tamanho, 5, 8, 13))
  if (estado === 'emRuina') {
    o.entulhar(radio, 1)
    o.entulhar(enfermaria, 2)
    o.entulhar(campo, 5)
  }
  o.geloNasParedes(radio, 2)
  o.geloNasParedes(enfermaria, 2)
  o.neveNosCantos(porTamanho(tamanho, 26, 36, 50), [radio, enfermaria])
  o.beiraBrava(porTamanho(tamanho, 7, 10, 14))
  return o.pronta(
    [
      { onde: { sala: noRadio }, quantos: 2, fazer: 'trabalha', nome: 'Rádio' },
      { onde: { sala: naEnfermaria }, quantos: 2, fazer: 'trabalha', nome: 'Enfermaria' },
      { onde: { sala: alojamento.sala }, quantos: 1, fazer: 'passeia', nome: 'Alojamento' },
      { onde: { casas: o.casasDosCaminhos() }, parte: 0.4, fazer: 'passeia', nome: 'Pátio do posto' },
    ],
    [meio[0], h - 0.8],
    [[pr, radio.y1 - 1.2], [pe, enfermaria.y1 - 1.2], ...casas.map(({ dentro }) => dentro)],
  )
}

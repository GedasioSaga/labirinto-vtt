/** A USINA: a sala das máquinas com os turbogeradores sobre a grelha, a sala de comando atrás do vidro, a caldeira, as torres e os postes. Pura. */
import type { Ponto } from '../cidade/contas'
import { porTamanho } from '../lugares/planta'
import { ANEXO, SALA_DAS_MAQUINAS, VIDRO } from './cara'
import { comodo, obraDaIndustria, type Industria } from './obra'

export const plantaDaUsina: Industria = ({ tamanho, semente, chamines, estado }) => {
  const [w, h] = porTamanho(tamanho, [32, 27], [38, 31], [48, 38])
  const o = obraDaIndustria(semente, w, h)
  const [x0, y0, y1] = [3.4, 8.6, h - 6.4]
  const xs = w - 12.6
  const ym = y1 - 6.4
  const [maquinas, caldeira, comando] = [comodo(x0, y0, xs, y1), comodo(xs, y0, w - 3.4, ym), comodo(xs, ym, w - 3.4, y1)]
  const patio = comodo(1.4, y1 + 0.4, w - 1.4, h - 0.5)
  const [torres, gx] = [comodo(1, 0.4, w - 1, y0 - 0.2), x0 + (xs - x0) * 0.5]

  o.terreno('concreto', 0.7)
  o.canteiro([[w - 11, 2], [w - 4, 2.6], [w - 2.4, y0 + 3], [xs, y0 + 1]], 'patio-de-carvao-com-trilha', 0.8)
  const nasMaquinas = o.quarto(maquinas, { ...SALA_DAS_MAQUINAS, chao: 'ladrilho-de-fabrica', principal: true, semParede: [1] })
  const naCaldeira = o.quarto(caldeira, { ...ANEXO, chao: 'chapa-xadrez-com-oleo', semParede: [3], ...(estado === 'emRuina' ? { semTeto: true } : {}) })
  const noComando = o.quarto(comando, { ...ANEXO, chao: 'ladrilho-de-fabrica', semParede: [0, 3] })
  o.muro({ de: [xs, y0], ate: [xs, ym], material: SALA_DAS_MAQUINAS.parede, espessura: 18, pintado: true })
  o.muro({ de: [xs, ym], ate: [xs, y1], ...VIDRO })
  const [daCaldeira, doComando] = [ym - 1.9, y1 - 1.9]
  o.porta([gx, y1], 3, 'gate', 'deitada')
  o.porta([xs, daCaldeira], 2, 'double', 'emPe')
  o.porta([xs, doComando], 1, 'normal', 'emPe')
  o.passagem(0.75, [[gx, h - 0.7], [gx, y0 + 2]])
  o.passagem(0.65, [[gx, daCaldeira], [xs + 2, daCaldeira]])
  o.passagem(0.6, [[gx, doComando], [xs + 1.6, doComando]])
  o.chao(comodo(gx - 1, y0 + 0.5, gx + 1, y1 - 0.5), 'grelha-sobre-vapor-verde', 0.2, true)

  // As máquinas dos dois lados do corredor, cada uma um pouco fora da linha da outra.
  const [esquerda, direita] = [comodo(x0, y0, gx - 0.9, y1), comodo(gx + 0.9, y0, xs, y1)]
  const maiores = porTamanho(tamanho, 2, 3, 4)
  for (let i = 0; i < maiores; i += 1) {
    const y = y0 + 1.9 + ((y1 - y0 - 3.4) * i) / Math.max(1, maiores - 1)
    o.solto(esquerda, 'turbogerador', [(x0 + gx) / 2 - 0.3 + o.entre(-0.5, 0.5), y], { giro: i % 2 === 0 ? 0 : 180, folga: 0.2, versao: o.escolhe(['girando', 'girando', 'gasto']) }, 1.6)
  }
  o.solto(direita, 'dinamoGigante', [(gx + xs) / 2 + 0.6, y0 + 2.5], { folga: 0.25 }, 2.4)
  o.solto(direita, 'turbogerador', [(gx + xs) / 2 + 0.5, (daCaldeira + doComando) / 2], { folga: 0.15 }, 1.4)
  o.naParede(esquerda, 'norte', 'quadroDeDisjuntores', 0.14)
  o.naParede(esquerda, 'oeste', 'painelDeValvulas', 0.32)
  o.naParede(esquerda, 'oeste', 'carrinhoDeFerramentas', 0.7)
  o.naParede(direita, 'norte', 'caixaDeForca', 0.94)
  o.naParede(direita, 'sul', 'extintor', 0.86)
  o.naParede(direita, 'sul', 'relogioDePonto', 0.3)

  // A caldeira, com o carvão do lado.
  o.solto(caldeira, 'caldeiraColossal', [xs + 5.9, y0 + 2.9], { folga: 0.2 }, 2)
  o.naParede(caldeira, 'norte', 'pilhaDeMinerio', 0.12, { versao: 'carvao', vezes: 1.4 })
  o.naParede(caldeira, 'leste', 'ferramentasSoltas', 0.9)
  o.solto(caldeira, 'carrinhoDeMina', [xs + 2.2, y0 + 3.6], { versao: 'comCarvao', giro: o.entre(60, 110) })

  // O comando olha as máquinas pelo vidro.
  o.solto(comando, 'mesaDeComando', [xs + 2.3, ym + 2.2], { giro: 270, versao: 'deUsina', folga: 0.1 }, 1)
  o.solto(comando, 'cadeiraGiratoria', [xs + 3.5, ym + 2.2], { giro: 90 + o.entre(-15, 15), versao: 'deCouro', folga: 0.05 }, 0.6)
  o.naParede(comando, 'norte', 'consoleDeControle', 0.72, { versao: 'deMetal' })
  o.naParede(comando, 'leste', 'gaveteiroDeArquivo', 0.36)
  o.naParede(comando, 'leste', 'radioDeMesa', 0.6)
  o.naParede(comando, 'sul', 'armarioDeFerro', 0.8)

  // Fora: as torres de concreto, os postes com o fio esticado, e as chaminés.
  o.solto(torres, 'torreDeResfriamento', [x0 + 5.4, 4.6], { versao: 'deConcreto', folga: 0.2, giro: o.entre(0, 360) }, 3)
  if (tamanho !== 'pequeno') o.solto(torres, 'torreDeResfriamento', [x0 + 12.4, 4.2], { versao: 'deConcreto', vezes: 0.9, folga: 0.2, giro: o.entre(0, 360) }, 3)
  o.chamines(torres, chamines ?? porTamanho(tamanho, 1, 2, 3), [[w - 9.6, 4.6], [w - 13.4, 3.4], [w * 0.56, 5.4], [w * 0.5, 2.6], [w - 6.6, 5.6], [w - 16.4, 5.6]])
  o.peca('letreiroDeco', [gx + 5.4, y1 + 0.78], { folga: 0, placa: true })
  for (const [x, y] of [[x0 + 1.4, h - 3.4], [x0 + 6.8, h - 2.8], [w - 6, h - 3.2]] satisfies Ponto[]) o.solto(patio, 'posteDeFio', [x, y], { giro: 90, vezes: 1.2 })
  o.solto(patio, 'geradorDeFora', [w - 9.6, y1 + 2.3], { giro: o.entre(-5, 5), versao: 'enferrujado' })
  o.solto(patio, 'canoGrosso', [x0 + 3.6, y1 + 1.2], { giro: 90 })
  o.solto(patio, 'tamborQuimico', [gx - 3, y1 + 1.7], { giro: 20 })
  o.solto(patio, 'caminhaoAntigo', [gx + 6.4, h - 2.6], { giro: 180 + o.entre(-5, 5), versao: 'deTanque', folga: 0.2 }, 3)
  if (estado === 'emRuina') {
    o.entulhar(esquerda, 3)
    o.entulhar(direita, 2)
    o.entulhar(caldeira, 3)
    o.entulhar(patio, 2)
  }
  return o.pronta(
    [
      { onde: { sala: nasMaquinas }, parte: 0.4, fazer: 'trabalha', nome: 'Turma das máquinas' },
      { onde: { sala: naCaldeira }, quantos: 2, fazer: 'trabalha', nome: 'Foguistas' },
      { onde: { sala: noComando }, quantos: 2, fazer: 'trabalha', nome: 'Sala de comando' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > y1) }, parte: 0.2, fazer: 'passeia', nome: 'Entrada da usina' },
    ],
    [gx, h - 0.8],
    [[gx, y1 - 1], [gx, y0 + 2.2], [xs + 1.8, daCaldeira], [xs + 1.5, doComando]],
  )
}

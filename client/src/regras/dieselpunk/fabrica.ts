/** A FÁBRICA DE MOTORES: o salão com as linhas de esteira, a prensa e o forno; a casa de força; o escritório atrás do vidro aramado; a doca. Pura. */
import type { Ponto } from '../cidade/contas'
import { porTamanho } from '../lugares/planta'
import { ANEXO, GALPAO, VIDRO } from './cara'
import { comodo, obraDaIndustria, type Industria } from './obra'

export const plantaDaFabrica: Industria = ({ tamanho, semente, chamines, estado }) => {
  const [w, h] = porTamanho(tamanho, [31, 26], [36, 29], [44, 34])
  const o = obraDaIndustria(semente, w, h)
  const [x0, y0, y1] = [3, 5.5, h - 7]
  const xs = w - 12
  const ym = y1 - 6.4
  const [salao, forca, sala] = [comodo(x0, y0, xs, y1), comodo(xs, y0, w - 3, ym), comodo(xs, ym, w - 3, y1)]
  const doca = comodo(1.6, y1 + 0.4, w - 1.6, h - 0.6)
  const gx = x0 + 2.6

  o.terreno('asfalto-com-oleo', 0.7)
  o.canteiro([[x0 + 1, 1.6], [w - 5, 1.3], [w - 3.6, y0], [x0, y0]], 'patio-de-carvao', 0.8)
  const noSalao = o.quarto(salao, { ...GALPAO, chao: 'concreto', principal: true, semParede: [1] })
  const naForca = o.quarto(forca, { ...ANEXO, chao: 'chapa-xadrez', semParede: [3], ...(estado === 'emRuina' ? { semTeto: true } : {}) })
  const noEscritorio = o.quarto(sala, { ...ANEXO, chao: 'ladrilho-de-fabrica', semParede: [0, 3] })
  o.muro({ de: [xs, y0], ate: [xs, ym], material: GALPAO.parede, espessura: 16, pintado: true })
  o.muro({ de: [xs, ym], ate: [xs, y1], ...VIDRO })
  const daForca = y0 + 4.4
  o.porta([gx, y1], 3, 'gate', 'deitada')
  o.porta([xs, daForca], 2, 'double', 'emPe')
  o.porta([xs, y1 - 1.7], 1, 'normal', 'emPe')
  o.porta([w - 4.6, y1], 1, 'normal', 'deitada')

  // Os corredores: do portão ao fundo, e dele à casa de força e ao escritório.
  o.passagem(0.7, [[gx, h - 0.6], [gx, daForca], [xs + 1.5, daForca]])
  o.passagem(0.65, [[gx, y1 - 1.7], [xs + 1.4, y1 - 1.7]])
  o.passagem(0.6, [[w - 4.6, h - 1.7], [w - 4.6, y1 - 1.6]])
  o.passagem(0.6, [[gx, h - 1.7], [w - 4.6, h - 1.7]])
  o.chao(comodo(gx + 1.1, daForca + 0.95, xs - 0.6, y1 - 2.5), 'chapa-xadrez-com-oleo', 0.3, true)

  // As linhas de montagem: a carga entra por uma ponta, passa pela prensa e sai do outro lado.
  const linhas = porTamanho(tamanho, 1, 2, 3)
  const vaoDasLinhas = (y1 - 2.5 - (daForca + 0.9)) / linhas
  const comeco = gx + 1.5
  const cabem = Math.floor((xs - 0.9 - comeco - 2.5) / 4)
  const folga = xs - 0.9 - comeco - 2.4 - cabem * 4.02
  const cargas = o.escolhe([['pecas', 'caixas', 'pecas'], ['caixas', 'pecas', 'carvao'], ['pecas', 'carvao', 'caixas']])
  for (let l = 0; l < linhas; l += 1) {
    const y = daForca + 0.9 + vaoDasLinhas * (l + 0.5)
    // Nenhuma linha repete a de cima: a prensa muda de lugar, a carga é outra e o começo recua.
    const daPrensa = 1 + ((l + Math.floor(o.sorte() * 2)) % Math.max(1, cabem - 1))
    const carga = cargas[l]
    const giro = l % 2 === 0 ? 0 : 180
    let x = comeco + (l % 2 === 0 ? 0 : folga)
    for (let i = 0; i <= cabem; i += 1) {
      const largo = i === daPrensa ? 2.4 : 4
      if (i === daPrensa) o.peca('prensaHidraulica', [x + 1.2, y], { folga: 0, versao: o.escolhe(['batendo', 'batendo', 'gasta']) })
      else o.peca('esteiraDeCarga', [x + 2, y], { giro, folga: 0, versao: carga })
      x += largo + 0.02
    }
  }
  // O fundo do salão: o forno, a panela e as ferramentas de quem funde.
  o.solto(salao, 'fornoDeFundicao', [x0 + 7, y0 + 1.9], { folga: 0.15, versao: o.escolhe(['aceso', 'gasto']) })
  o.solto(salao, 'cadinhoDeFundicao', [x0 + 11, y0 + 1.8], { folga: 0.2 })
  o.naParede(salao, 'norte', 'pilhaDeLingotes', 0.68)
  o.naParede(salao, ['norte', 'sul', 'oeste'], 'bancadaDeFerramentas', 0.8)
  if (tamanho !== 'pequeno') o.naParede(salao, ['norte', 'oeste', 'sul'], 'eixoDeTransmissao', 0.94)
  o.naParede(salao, 'oeste', 'prateleiraDeDeposito', 0.45)
  o.naParede(salao, 'oeste', 'carrinhoDeFerramentas', 0.62)
  o.naParede(salao, 'oeste', 'tamborQuimico', 0.3)
  o.naParede(salao, 'sul', 'relogioDePonto', 0.24)
  o.naParede(salao, 'sul', 'armarioDeFerro', 0.42)
  o.naParede(salao, 'sul', 'armarioDeFerro', 0.47)
  o.naParede(salao, 'sul', 'bancoDeEspera', 0.6)
  o.peca('ponteRolante', [xs - 4.8, daForca + 0.2], { folga: 0, versao: o.escolhe(['andando', 'comCarga']) })
  o.peca('sirene', [xs - 1, y0 + 0.95], { folga: 0 })

  // A casa de força.
  o.marcante([forca], 'motorADiesel', [xs + 5, (daForca + ym) / 2 + 0.6], { folga: 0.15, versao: o.escolhe(['girando', 'gasto']), vezes: porTamanho(tamanho, 0.85, 1, 1) })
  o.naParede(forca, 'norte', 'quadroDeDisjuntores', 0.24)
  o.naParede(forca, 'norte', 'caldeiraAVapor', 0.62)
  o.naParede(forca, 'leste', 'tamborQuimico', 0.32)
  o.naParede(forca, 'leste', 'tamborQuimico', 0.86, { versao: 'aberto' })

  // O escritório.
  o.mesaComCadeira(sala, 'mesaDeEscritorio', [xs + 3.4, ym + 2.4], { giro: 90 + o.entre(-5, 5), versao: 'cheiaDePapel' }, 'cadeiraGiratoria', 'deCouro')
  o.mesaComCadeira(sala, 'mesaDeEscritorio', [xs + 6.4, ym + 2.2], { giro: 90 + o.entre(-5, 5) }, 'cadeiraGiratoria', 'deCouroGasta')
  o.naParede(sala, 'norte', 'gaveteiroDeArquivo', 0.1, { versao: 'deMadeira' })
  o.naParede(sala, 'norte', 'gaveteiroDeArquivo', 0.18, { versao: 'aberto' })
  o.naParede(sala, 'norte', 'quadroBranco', 0.56, { versao: 'croqui' })
  o.naParede(sala, 'leste', 'cofre', 0.2)
  o.naParede(sala, 'sul', 'cabideDeParede', 0.35)

  // A doca e o pátio da frente.
  o.peca('letreiroDeco', [(gx + xs) / 2 + 1.2, y1 + 0.78], { folga: 0, placa: true })
  o.marcante([doca], 'caminhaoAntigo', [gx + 6.4, h - 4.2], { giro: o.entre(-3, 3), versao: o.escolhe(['deLona', 'deCarga']), folga: 0.2 })
  o.solto(doca, 'paletesDeMadeira', [xs - 4.6, y1 + 2.3], { giro: o.entre(-12, 12) }, 5)
  o.solto(doca, 'pilhaTortaDeCaixotes', [xs - 2.8, y1 + 2.4], { giro: o.entre(-16, 16), versao: 'trio' })
  o.solto(doca, 'bombaDeGasolina', [xs + 1.8, y1 + 2.2], { giro: 0 })
  o.solto(doca, 'tamborQuimico', [xs + 3.4, y1 + 1.6], { giro: 40, versao: 'tombado' })
  for (const [x, y] of [[gx - 2.1, y1 + 1.5], [xs + 0.2, h - 1.4], [w - 3, y1 + 2.1]] satisfies Ponto[]) o.solto(doca, 'lampiao', [x, y], { versao: 'posteDeRua', vezes: 1.4 })
  const fundos = comodo(1, 0.4, w - 1, y0 - 0.2)
  o.chamines([fundos], chamines ?? porTamanho(tamanho, 2, 3, 4))
  o.solto(fundos, 'pilhaDeMinerio', [w * 0.62, 3.8], { versao: 'carvao', vezes: 1.3 })
  if (estado === 'emRuina') {
    o.entulhar(salao, 5)
    o.entulhar(forca, 3)
    o.entulhar(doca, 3)
  }
  return o.pronta(
    [
      { onde: { sala: noSalao }, parte: 0.5, fazer: 'trabalha', nome: 'Operários da linha' },
      { onde: { sala: naForca }, quantos: 1, fazer: 'trabalha', nome: 'Maquinista' },
      { onde: { sala: noEscritorio }, quantos: 2, fazer: 'trabalha', nome: 'Escritório' },
      { onde: { casas: o.casasDosCaminhos().filter(([, l]) => l > y1) }, parte: 0.25, fazer: 'passeia', nome: 'Pátio da fábrica' },
    ],
    [gx, h - 0.8],
    [[gx, y1 - 1.7], [xs - 2, y1 - 1.7], [xs - 2, daForca], [xs + 1.4, daForca], [xs + 1.3, y1 - 1.7], [w - 4.6, y1 - 1.6]],
  )
}

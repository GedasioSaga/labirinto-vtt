/** A FORTALEZA: a rocha no mar, duas muralhas com andar e a torre de três andares no meio. Em anéis, os muros são redondos; em estrela, os cantos de fora avançam. */
import { dentroDoContorno, type Ponto } from '../../cidade/contas'
import { comFolga, poligonoDoMuro, terraTorta } from '../formas'
import { anelDeMuralha, bateria, canhoesNaMuralha, canhoesNasTorres, paraFora, porticoComNome } from '../muros'
import { andando, apontarPara, comecarObra, longe, type Obra, type PlantaDaBase } from '../obra'
import { cargas, comCais, enfeitar, ENFEITES_DO_PATIO as E, guarnicao, notaDosVizinhos, pedrasDaCosta, porCais, porPredios, porTerra, verdeEmVolta, volta, type Pedido } from '../partes'
import { torreCentral } from '../torreCentral'

/** Os cantos de uma estrela de seis pontas cortadas, com o lado do portão reto no sul. */
function estrela(o: Obra, [cx, cy]: Ponto, [rx, ry]: Ponto, ladoDoPortao: number): Ponto[] {
  const base = cy + ry * 0.86
  const pontas = [150, 205, 270, 335, 30].map((g) => ((g + o.entre(-4, 4)) * Math.PI) / 180)
  const cantos: Ponto[] = [[cx + ladoDoPortao / 2, base], [cx - ladoDoPortao / 2, base]]
  pontas.forEach((a, i) => {
    cantos.push([cx + Math.cos(a) * rx * 0.98, cy + Math.sin(a) * ry * 0.98])
    if (i === pontas.length - 1) return
    const m = (a + (pontas[i + 1] < a ? pontas[i + 1] + Math.PI * 2 : pontas[i + 1])) / 2
    cantos.push([cx + Math.cos(m) * rx * 0.8, cy + Math.sin(m) * ry * 0.8])
  })
  return cantos.map(([x, y]) => [Math.round(x * 2) / 2, Math.round(y * 2) / 2])
}

export function fortaleza(jeito: 'aneis' | 'estrela', semente: number, [W, H]: Ponto, { predios, canhoes, noMar }: Pedido): PlantaDaBase {
  const o = comecarObra(semente, W, H)
  const meio: Ponto = [W / 2, H / 2 - 1.5]
  const [rx, ry] = [W / 2 - 14, H / 2 - 15.5]
  const fora = jeito === 'aneis' ? poligonoDoMuro(o, meio, [rx, ry], 9, 24, 0.5, 2.2) : estrela(o, meio, [rx, ry], 24)
  const dentro = poligonoDoMuro(o, [meio[0], meio[1] - 1], jeito === 'aneis' ? [rx * 0.47, ry * 0.47] : [rx * 0.4, ry * 0.4], jeito === 'aneis' ? 6 : 5, 20, 0.25, 2.2)
  const n = fora.length
  const doPortao = andando(fora[0], fora[1], longe(fora[0], fora[1]) / 2)
  // O lado do fundo mais perto do norte leva o portão pequeno, que desce ao cais.
  const doFundo = fora.map((_, i) => i).filter((i) => longe(fora[i], fora[(i + 1) % n]) >= 20.5 && i !== 0).reduce((m, i) => (m < 0 || fora[i][1] + fora[(i + 1) % n][1] < fora[m][1] + fora[(m + 1) % n][1] ? i : m), -1)
  const rocha = terraTorta(o, [W / 2, H / 2 - 1.5], [W / 2 - 5.5, H / 2 - 8], 0.4, 2.4)
  // Ao sul a rocha acaba num canal, e a ponte levadiça o cruza até a pedra do outro lado.
  const ponta = comCais(rocha, doPortao, [0, 1], 7, 0.8)
  const doNorte = doFundo < 0 ? null : andando(fora[doFundo], fora[(doFundo + 1) % n], longe(fora[doFundo], fora[(doFundo + 1) % n]) / 2)
  const rumo: Ponto = doNorte === null ? [0, -1] : [(doNorte[0] - meio[0]) / longe(doNorte, meio), (doNorte[1] - meio[1]) / longe(doNorte, meio)]
  const caisDoNorte = doNorte === null ? null : comCais(ponta.contorno, doNorte, rumo, 4, 4.5)
  porTerra(o, noMar ? (caisDoNorte ?? ponta).contorno : rocha, noMar, { chao: 'rocha-de-caverna', praia: 'cascalho', faixa: 1.2 })
  o.canteiro(comFolga(fora, -0.2), 'cascalho', 0.3)
  o.canteiro(comFolga(dentro, -0.2), 'laje-de-base', 0.3)
  const anel = anelDeMuralha(o, fora, { portoes: doFundo < 0 ? [0] : [0, doFundo], escadaCada: 2 })
  const miolo = anelDeMuralha(o, dentro, { portoes: [0], escadaCada: 2 })
  const [sai] = anel.portoes
  porticoComNome(o, sai, 4.2)
  const PONTE = 5
  const aPonte: Ponto = [doPortao[0], ponta.ponta[1] + 1.2 + PONTE / 2]
  const doOutroLado: Ponto = [doPortao[0], Math.min(H - 2.6, aPonte[1] + PONTE / 2 + 1.6)]
  o.caminho(2, 'laje-de-base', [sai.fora, [doPortao[0], ponta.ponta[1] + 1.2]], 0.3)
  if (noMar) {
    // A pedra do outro lado do canal: quem chega de barco ou de mapa ao lado começa por ela.
    const pedra = terraTorta(o, doOutroLado, [7, 2.4], 0.3, 2.6)
    porTerra(o, pedra, true, { chao: 'rocha-de-caverna', praia: 'cascalho', faixa: 0.7 })
    o.peca('ponteLevadica', aPonte, { giro: 90, lados: [PONTE + 1.4, 3.6], versao: 'baixada' })
  }
  o.caminho(1.6, null, [doPortao, doOutroLado])
  if (noMar && caisDoNorte !== null) {
    porCais(o, caisDoNorte, 'concreto-do-cais')
    const doMar = anel.portoes.find((p) => doNorte !== null && longe(p.em, doNorte) < 1)
    if (doMar !== undefined) o.caminho(1.8, 'laje-de-base', [doMar.fora, caisDoNorte.raiz], 0.3)
    // O portão do mar fecha a água ao lado do cais, com a corrente do outro lado.
    const lado: Ponto = [-rumo[1], rumo[0]]
    const agua = (d: number): Ponto => [caisDoNorte.ponta[0] + lado[0] * d - rumo[0] * 0.6, caisDoNorte.ponta[1] + lado[1] * d - rumo[1] * 0.6]
    for (const [tipo, d, versao] of [['portaoDoMar', 5.3, 'fechado'], ['correnteDoPorto', -6.2, 'comBoias']] as const) {
      const em = agua(d)
      if (!o.naTerra(em)) o.peca(tipo, em, { giro: apontarPara(agua(0), agua(1)), versao })
    }
  }
  const [centro, ladoDaTorre]: readonly [Ponto, number] = [[meio[0], meio[1] - 2.5], jeito === 'aneis' ? 13 : 11]
  torreCentral(o, centro, ladoDaTorre)
  // A volta em redor da torre fica livre: sem ela, um mastro ou um canteiro fecha a escada da muralha de dentro.
  const aBeira = ladoDaTorre / 2 + 1.1
  const cantosDaVolta = ([[1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]] as const).map(([i, j]): Ponto => [centro[0] + i * aBeira, centro[1] + j * aBeira]) // as const: pares de sinais
  o.caminho(1.3, null, cantosDaVolta)
  const noAlto = canhoesNaMuralha(o, anel, canhoes.muralha)
  const nasTorres = canhoesNasTorres(o, anel, canhoes.torres)
  const resto = nasTorres > 0 ? canhoesNasTorres(o, miolo, nasTorres) : 0
  if (noAlto + resto > 0) o.faltou(`${noAlto + resto} ${noAlto + resto === 1 ? 'canhão' : 'canhões'} no alto`)
  const [entra] = miolo.portoes
  o.caminho(1.8, 'laje-de-base', [sai.dentro, entra.fora], 0.3)
  const entreOsMuros = (p: Ponto): boolean => dentroDoContorno(fora, p[0], p[1]) && !dentroDoContorno(comFolga(dentro, 3.2), p[0], p[1])
  const nota = notaDosVizinhos(o, doPortao)
  porPredios(o, predios, { area: fora, margem: 3.4, patio: meio, alcance: Math.max(rx, ry), entrePredios: 2.2, escala: 0.82, nota: (em, tipo) => nota(em, tipo) + (entreOsMuros(em) ? 0 : 60) })
  let faltam = canhoes.bateria
  for (let i = 1; i < n && faltam > 0; i += 1) {
    const [a, b] = [fora[i], fora[(i + 1) % n]]
    const em = paraFora(andando(a, b, longe(a, b) / 2), a, b, -6)
    if (bateria(o, em, paraFora(em, a, b, 20), i % 2 === 0 ? 'morteiroDeCerco' : 'casamata', 5, entreOsMuros)) faltam -= 1
  }
  if (faltam > 0) o.faltou(faltam === 1 ? 'uma bateria' : `${faltam} baterias`)
  const patio: Ponto = [entra.dentro[0], entra.dentro[1] + 0.5]
  enfeitar(o, dentro, patio, [E.mastro, E.canteiros(2), E.holofotes(2), E.morteiros(2)])
  enfeitar(o, fora, meio, [E.estatua, E.treino, E.caixaDAgua, E.sinais, E.hastes, E.altoFalantes, E.sirene, E.alvos(3), E.holofotes(8), E.gerador, E.morteiros(8), E.sacos(4), E.canteiros(4), E.bancos(3)], entreOsMuros)
  cargas(o, fora, 14)
  if (noMar) pedrasDaCosta(o, rocha, 46)
  verdeEmVolta(o, rocha, 16, (p) => !dentroDoContorno(comFolga(fora, 4.5), p[0], p[1]), 0)
  guarnicao(o, [
    { area: volta([sai.dentro[0], sai.dentro[1] - 3], 13, 7), peso: 3, fazer: 'passeia', nome: 'Pátio de fora' }, { area: volta(patio, 9, 5), peso: 2, fazer: 'passeia', nome: 'Pátio da torre' },
    { area: noMar && caisDoNorte !== null ? caisDoNorte.caixa : [], peso: 1, fazer: 'trabalha', nome: 'Cais' },
  ])
  return o.pronta(doOutroLado)
}

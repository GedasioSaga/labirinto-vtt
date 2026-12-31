/** A BASE GIGANTE: o muro de fora e, dentro dele, a muralha com andar em volta do comando. O estaleiro vive das docas; o quartel-general, da tropa. */
import { dentroDoContorno, type Ponto } from '../../cidade/contas'
import { comFolga, poligonoDoMuro, terraTorta } from '../formas'
import { anelDeMuralha, bateria, canhoesNaMuralha, canhoesNasTorres, muroFino, paraFora, porticoComNome } from '../muros'
import { andando, apontarPara, comecarObra, longe, type PlantaDaBase } from '../obra'
import { cargas, comCais, enfeitar, ENFEITES_DO_PATIO as E, guarnicao, notaDosVizinhos, pedrasDaCosta, porCais, porDoca, porPatio, porPredios, porTerra, verdeEmVolta, volta, type Pedido } from '../partes'

export function baseGigante(jeito: 'estaleiro' | 'quartel', semente: number, [W, H]: Ponto, { predios, canhoes, noMar }: Pedido): PlantaDaBase {
  const o = comecarObra(semente, W, H)
  const estaleiro = jeito === 'estaleiro'
  const [rx, ry] = [W / 2 - 12, H / 2 - 12]
  const meio: Ponto = [W / 2, H / 2 - 1.5]
  const muro = poligonoDoMuro(o, meio, [rx, ry], estaleiro ? 9 : 10, 26, 0.55, 4)
  const n = muro.length
  const portao = andando(muro[0], muro[1], longe(muro[0], muro[1]) / 2)
  // O anel de dentro: no estaleiro ele fica a oeste e deixa o leste para as docas; no quartel fica no meio, maior.
  const doAnel: Ponto = estaleiro ? [W / 2 - rx * 0.42, H / 2 - ry * 0.12] : [W / 2 + o.torto(0, 2), H / 2 - ry * 0.16]
  const anel = poligonoDoMuro(o, doAnel, estaleiro ? [rx * 0.42, ry * 0.56] : [rx * 0.54, ry * 0.58], estaleiro ? 6 : 7, 22, 0.5, 2.6)
  const lestes = muro.map((_, i) => i).filter((i) => muro[i][0] > W / 2 + rx * 0.7 && muro[(i + 1) % n][0] > W / 2 + rx * 0.7)
  const terra = terraTorta(o, [W / 2, H / 2 - 1], [W / 2 - 4, H / 2 - 4.5], 0.3, 4.4)
  const cais = comCais(terra, portao, [0, 1], 5, 5.5)
  const K = 1.7
  // Os eixos das docas, uma em cada metade do lado leste.
  const eixos = estaleiro ? [H / 2 - ry * 0.42, H / 2 + ry * 0.24] : [H / 2 - ry * 0.02]
  const docas = eixos.reduce<ReturnType<typeof comCais>[]>((feitas, y) => [...feitas, comCais(feitas.at(-1)?.contorno ?? cais.contorno, [W / 2 + rx * 0.4, y], [1, 0], 5.4 * K + 1, 2.5)], [])
  porTerra(o, noMar ? (docas.at(-1) ?? cais).contorno : terra, noMar)
  o.canteiro(comFolga(muro, -0.2), 'concreto', 0.3)
  o.canteiro(comFolga(anel, -0.2), 'laje-de-base', 0.3)
  const fino = muroFino(o, muro, { nus: 2, semMuro: lestes })
  const grosso = anelDeMuralha(o, anel, { portoes: [0], escadaCada: 2 })
  if (noMar) porCais(o, cais, 'concreto-do-cais')
  const fora: Ponto = [portao[0], noMar ? cais.raiz[1] : H - 1]
  o.caminho(2.2, 'laje-de-base', [fino.portoes[0]?.fora ?? portao, fora], 0.3)
  o.caminho(2.2, null, [portao, fora])
  const oPortao = fino.portoes[0]
  if (oPortao !== undefined) porticoComNome(o, oPortao, 2.6)
  docas.forEach((d, i) => {
    o.canteiro(d.caixa, 'concreto-do-cais', 0)
    porDoca(o, d, K, i === 0 ? 'comNavio' : 'alagada')
  })
  // A rua larga: do portão ao do anel, e dela para as docas.
  const doPortao = grosso.portoes[0]
  const esquina: Ponto = [portao[0], Math.max(doPortao.fora[1] + 2, portao[1] - ry * 0.28)]
  o.caminho(2.2, 'laje-de-base', [fino.portoes[0]?.dentro ?? portao, esquina, [doPortao.fora[0], esquina[1]], doPortao.fora], 0.3)
  if (docas.length > 0) o.caminho(1.8, 'laje-de-base', [esquina, [W / 2 + rx * 0.3, esquina[1]], [W / 2 + rx * 0.3, eixos[0]]], 0.3)
  const patio: Ponto = [doAnel[0], doAnel[1] + ry * 0.12]
  porPatio(o, patio, 5.6, doPortao.em)
  const noAlto = canhoesNaMuralha(o, grosso, canhoes.muralha) + canhoesNasTorres(o, grosso, canhoes.torres)
  if (noAlto > 0) o.faltou(`${noAlto} ${noAlto === 1 ? 'canhão' : 'canhões'} no alto`)
  // Dentro do anel, quem manda e o que se guarda; fora dele, o resto da base.
  const { comando, almirante, arsenal, radio, ...resto } = predios
  const [umArsenal, outros] = [Math.min(1, arsenal), Math.max(0, arsenal - 1)]
  porPredios(o, { comando, almirante, arsenal: umArsenal, radio }, { area: anel, margem: 3.6, patio, alcance: Math.max(rx, ry), entrePredios: 1.8, escala: 0.9 })
  const entreOsMuros = (p: Ponto): boolean => !dentroDoContorno(comFolga(anel, 4), p[0], p[1])
  o.reservar(doAnel, [6, 6])
  const nota = notaDosVizinhos(o, portao)
  porPredios(o, { ...resto, arsenal: outros }, { area: muro, margem: 2.2, patio: esquina, alcance: W * 0.6, entrePredios: 2.6, nota: (em, tipo) => nota(em, tipo) + (entreOsMuros(em) ? 0 : 60) })
  let faltam = canhoes.bateria
  for (let k = 0; k < n * 2 && faltam > 0; k += 1) {
    const i = (3 + k * 2) % n
    if (i === 0 || lestes.includes(i)) continue
    const [a, b] = [muro[i], muro[(i + 1) % n]]
    const em = paraFora(andando(a, b, longe(a, b) * (k < n ? 0.5 : 0.28)), a, b, -5)
    if (bateria(o, em, paraFora(em, a, b, 20), k % 3 === 2 ? 'casamata' : 'canhaoGiratorioDuplo', 4, (p) => dentroDoContorno(muro, p[0], p[1]) && entreOsMuros(p))) faltam -= 1
  }
  if (faltam > 0) o.faltou(faltam === 1 ? 'uma bateria' : `${faltam} baterias`)
  enfeitar(o, anel, patio, [E.estatua, E.mastro, E.sinais, E.altoFalantes, E.canteiros(4), E.bancos(4), E.gerador])
  enfeitar(o, muro, esquina, [E.arquibancada, E.treino, E.treino, E.comando, E.antena, E.hastes, E.radar, E.caixaDAgua, E.tanque, E.holofotes(9), E.altoFalantes, E.sirene, E.alvos(3), E.canteiros(5), E.sacos(5), E.bancos(5), E.morteiros(6)], entreOsMuros)
  // Os contêineres do estaleiro, em pilhas tortas perto das docas.
  if (estaleiro) o.vezes(7, () => void o.perto('conteiner', [W / 2 + rx * o.entre(0.2, 0.7), H / 2 + ry * o.entre(-0.8, 0.7)], { giro: o.escolhe([0, 90, 4, 86]), folga: 0.3 }, 4, (p) => dentroDoContorno(comFolga(muro, -3), p[0], p[1])))
  o.vezes(estaleiro ? 2 : 1, (i) => {
    const em: Ponto = [W / 2 + rx * 0.62, H / 2 + ry * (i === 0 ? -0.78 : 0.62)]
    o.perto('guindasteDePorto', em, { giro: apontarPara(em, [W, em[1]]), lados: [5, 3.4] }, 5)
  })
  cargas(o, muro, estaleiro ? 20 : 14)
  if (noMar) pedrasDaCosta(o, terra, 26)
  verdeEmVolta(o, terra, 60, (p) => !dentroDoContorno(comFolga(muro, 2.4), p[0], p[1]), 0.15)
  guarnicao(o, [
    { area: volta(patio, 9, 7), peso: 4, fazer: 'passeia', nome: 'Pátio' }, { area: volta(esquina, 12, 7), peso: 3, fazer: 'passeia', nome: 'Largo' },
    ...docas.map((d) => ({ area: volta(andando(d.ponta, d.raiz, 12), 14, 9), peso: 2, fazer: 'trabalha' as const, nome: 'Doca' })), // as const: um dos três afazeres
    { area: noMar ? cais.caixa : [], peso: 1, fazer: 'trabalha', nome: 'Cais' },
  ])
  return o.pronta(noMar ? cais.ponta : fora)
}

/** A BASE MÉDIA: em volta do pátio, com a muralha do lado do mar; ou em volta da doca, que abre o muro para o navio entrar. */
import { dentroDoContorno, type Ponto } from '../../cidade/contas'
import { comFolga, poligonoDoMuro, terraTorta } from '../formas'
import { anelDeMuralha, bateria, canhoesNaMuralha, canhoesNasTorres, muroFino, paraFora, porticoComNome } from '../muros'
import { andando, comecarObra, longe, type PlantaDaBase } from '../obra'
import { cargas, comCais, enfeitar, ENFEITES_DO_PATIO as E, guarnicao, notaDosVizinhos, pedrasDaCosta, porCais, porDoca, porPatio, porPredios, porTerra, verdeEmVolta, volta, type Pedido } from '../partes'

export function baseMedia(jeito: 'patio' | 'doca', semente: number, [W, H]: Ponto, { predios, canhoes, noMar }: Pedido): PlantaDaBase {
  const o = comecarObra(semente, W, H)
  const meio: Ponto = [W / 2, H / 2 - 1.5]
  const daDoca = jeito === 'doca'
  const muro = poligonoDoMuro(o, daDoca ? [W / 2 - 1.5, H / 2 - 1.5] : meio, [W / 2 - 10.5, H / 2 - 10.5], daDoca ? 6 : 7, 22, 0.6, 3.6)
  const n = muro.length
  const portao = andando(muro[0], muro[1], longe(muro[0], muro[1]) / 2)
  // A muralha com andar olha para o norte, onde o mar é aberto; os outros lados têm o muro fino.
  const doNorte = muro.map((_, i) => i).filter((i) => (muro[i][1] + muro[(i + 1) % n][1]) / 2 < meio[1] - (H / 2 - 10.5) * 0.55)
  // O lado da doca é o mais a leste: ele fica sem muro.
  const doLeste = muro.map((_, i) => i).reduce((m, i) => (muro[i][0] + muro[(i + 1) % n][0] > muro[m][0] + muro[(m + 1) % n][0] ? i : m), 0)
  const terra = terraTorta(o, [W / 2, H / 2 - 1], [W / 2 - 3.5, H / 2 - 4], 0.35, 4)
  const cais = comCais(terra, portao, [0, 1], 4, 5)
  const eixo: Ponto = [muro[doLeste][0], (muro[doLeste][1] + muro[(doLeste + 1) % n][1]) / 2]
  const K = 1.35
  const doca = daDoca ? comCais(cais.contorno, [meio[0], eixo[1]], [1, 0], 5.4 * K + 1, 2.5) : null
  porTerra(o, noMar ? (doca ?? cais).contorno : terra, noMar)
  o.canteiro(comFolga(muro, -0.2), 'laje-de-base', 0.3)
  const fino = muroFino(o, muro, { nus: 1, semMuro: [...doNorte, ...(daDoca && !doNorte.includes(doLeste) ? [doLeste] : [])] })
  const grosso = anelDeMuralha(o, muro, { portoes: [], escadaCada: 1, semMuralha: muro.map((_, i) => i).filter((i) => !doNorte.includes(i)) })
  if (noMar) porCais(o, cais, 'concreto-do-cais')
  const fora: Ponto = [portao[0], noMar ? cais.raiz[1] : H - 1]
  o.caminho(1.8, 'laje-de-base', [fino.portoes[0]?.fora ?? portao, fora], 0.3)
  o.caminho(1.8, null, [portao, fora])
  const oPortao = fino.portoes[0]
  if (oPortao !== undefined) porticoComNome(o, oPortao, 2.6)
  const patio: Ponto = daDoca ? [meio[0] - W * 0.12, meio[1] + 3] : [meio[0] + o.torto(0, 2), meio[1] + 3]
  porPatio(o, patio, daDoca ? 4 : 5.2, portao)
  if (doca !== null) {
    o.canteiro(doca.caixa, 'concreto-do-cais', 0)
    const em = porDoca(o, doca, K, 'comNavio')
    o.caminho(1.2, null, [patio, andando(em, patio, (13 * K) / 2 + 2)])
  }
  const alto = { contorno: muro, portoes: [], lados: grosso.lados }
  const semMuralha = canhoesNaMuralha(o, alto, canhoes.muralha)
  const semTorre = canhoesNasTorres(o, { ...alto, portoes: fino.portoes }, canhoes.torres)
  if (semMuralha + semTorre > 0) o.faltou(`${semMuralha + semTorre} ${semMuralha + semTorre === 1 ? 'canhão' : 'canhões'} no alto`)
  porPredios(o, predios, { area: muro, margem: 3.4, patio, alcance: W / 2 - 6, escala: 0.94, nota: notaDosVizinhos(o, portao) })
  const semMuro = (p: Ponto): boolean => !dentroDoContorno(comFolga(muro, 4), p[0], p[1])
  let faltam = canhoes.bateria
  // As baterias do chão ficam dentro, encostadas no lado do mar que não tem muralha.
  for (let i = 1; i < n && faltam > 0; i += 1) {
    if (doNorte.includes(i) || (daDoca && i === doLeste)) continue
    const [a, b] = [muro[i], muro[(i + 1) % n]]
    const em = paraFora(andando(a, b, longe(a, b) / 2), a, b, -4.4)
    if (bateria(o, em, paraFora(em, a, b, 20), 'canhaoGiratorioDuplo', 5, (p) => dentroDoContorno(muro, p[0], p[1]))) faltam -= 1
  }
  if (faltam > 0) o.faltou(faltam === 1 ? 'uma bateria' : `${faltam} baterias`)
  enfeitar(o, muro, patio, [
    ...(daDoca ? [E.radar] : [E.estatua, E.antena]), E.mastro, E.altoFalantes, E.treino, E.sino, E.alvos(2), E.holofotes(4), E.caixaDAgua, E.canteiros(daDoca ? 2 : 4), E.gerador, E.sacos(3), E.bancos(4), E.morteiros(3),
  ])
  cargas(o, muro, daDoca ? 9 : 6)
  if (noMar) pedrasDaCosta(o, terra, 16)
  verdeEmVolta(o, terra, 34, semMuro, 0.15)
  guarnicao(o, [{ area: volta(patio, 9, 7), peso: 4, fazer: 'passeia', nome: 'Pátio' }, { area: noMar ? cais.caixa : [], peso: 1, fazer: 'trabalha', nome: 'Cais' }])
  return o.pronta(noMar ? cais.ponta : fora)
}

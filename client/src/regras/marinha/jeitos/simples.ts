/** A BASE SIMPLES: um posto na ponta da terra. O de vigia tem a torre no canto e olha longe; o fortim tem a torre no meio do muro e uma bateria. */
import { dentroDoContorno, type Ponto } from '../../cidade/contas'
import { comFolga, poligonoDoMuro, terraTorta } from '../formas'
import { bateria, muroFino, paraFora, porticoComNome, torreSolta } from '../muros'
import { andando, apontarPara, comecarObra, longe, type PlantaDaBase } from '../obra'
import { cargas, comCais, enfeitar, ENFEITES_DO_PATIO as E, guarnicao, notaDosVizinhos, pedrasDaCosta, porCais, porPatio, porPredios, porTerra, verdeEmVolta, volta, type Pedido } from '../partes'

export function baseSimples(jeito: 'vigia' | 'fortim', semente: number, [W, H]: Ponto, { predios, canhoes, noMar }: Pedido): PlantaDaBase {
  const o = comecarObra(semente, W, H)
  const meio: Ponto = [W / 2 + o.torto(0, 0.8), H / 2 - (jeito === 'vigia' ? 1.5 : 0.4)]
  const muro = poligonoDoMuro(o, meio, jeito === 'vigia' ? [W / 2 - 7.5, H / 2 - 7.5] : [W / 2 - 8.5, H / 2 - 8.5], jeito === 'vigia' ? 6 : 7, 10, 0.6, jeito === 'vigia' ? 3.6 : 4.4)
  const portao = andando(muro[0], muro[1], longe(muro[0], muro[1]) / 2)
  const terra = terraTorta(o, [W / 2, H / 2 - 1], [W / 2 - 2.6, H / 2 - 3.4], 0.4, 3.8)
  const cais = comCais(terra, portao, [0, 1], 3, 4.6)
  porTerra(o, noMar ? cais.contorno : terra, noMar)
  o.canteiro(comFolga(muro, -0.2), 'laje-de-base', 0.3)
  // A torre com a escada fica num canto do fundo (vigia) ou no meio do muro do fundo (fortim), sempre virada para o pátio.
  const canto = jeito === 'vigia' ? muro[o.sorte() < 0.5 ? 2 : muro.length - 1] : andando(muro[3], muro[4], longe(muro[3], muro[4]) / 2)
  const daTorre = andando(canto, meio, 2.6)
  const anel = muroFino(o, muro.map((p) => p), { nus: 2 })
  if (noMar) porCais(o, cais, 'conves-de-navio-cinzento')
  const fora: Ponto = [portao[0], noMar ? cais.raiz[1] : H - 1]
  o.caminho(1.4, 'cascalho', [anel.portoes[0]?.fora ?? portao, fora], 0.4)
  o.caminho(1.4, null, [portao, fora])
  const oPortao = anel.portoes[0]
  if (oPortao !== undefined) porticoComNome(o, oPortao, 2.6)
  torreSolta(o, daTorre, meio)
  const alto = andando(daTorre, meio, -0.8)
  if (canhoes.torres > 0) o.peca('canhaoGiratorioDuplo', alto, { giro: apontarPara(meio, daTorre), canhao: true, lados: [3.6, 1.8] })
  else o.peca('telescopio', alto)
  const patio: Ponto = [meio[0] + (canto[0] > meio[0] ? 1.5 : -1.5), meio[1] + 3.4]
  porPatio(o, patio, 2.4, [portao[0], portao[1] - 1])
  const nota = notaDosVizinhos(o, portao)
  porPredios(o, predios, { area: muro, margem: 1.5, patio, alcance: Math.max(W, H) / 2, entrePredios: 1.4, escala: 0.72, nota })
  const praiaLivre = (p: Ponto): boolean => !dentroDoContorno(comFolga(muro, 2.6), p[0], p[1])
  let faltam = canhoes.bateria
  for (const i of [4, 2, 5, 3]) {
    if (faltam === 0 || muro[i] === undefined) continue
    const [a, b] = [muro[i], muro[(i + 1) % muro.length]]
    const em = paraFora(andando(a, b, longe(a, b) / 2), a, b, 3.4)
    const alvo = paraFora(em, a, b, 20)
    if ((jeito === 'fortim' && bateria(o, em, alvo, 'canhaoLongo', 5, praiaLivre)) || bateria(o, em, alvo, 'casamata', 5, praiaLivre)) faltam -= 1
  }
  if (faltam > 0) o.faltou(faltam === 1 ? 'uma bateria' : `${faltam} baterias`)
  enfeitar(o, muro, patio, [E.mastro, E.holofotes(2), jeito === 'vigia' ? E.sinais : E.morteiros(2), E.sacos(2), E.gerador, E.sino, E.bancos(1)])
  cargas(o, muro, 3)
  if (noMar) pedrasDaCosta(o, terra, 9)
  verdeEmVolta(o, terra, 16, praiaLivre, 0.15)
  guarnicao(o, [{ area: volta(patio, 6, 5), peso: 3, fazer: 'passeia', nome: 'Pátio' }, { area: noMar ? cais.caixa : [], peso: 1, fazer: 'trabalha', nome: 'Cais' }])
  return o.pronta(noMar ? cais.ponta : fora)
}

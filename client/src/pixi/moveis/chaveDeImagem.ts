import { jeitoDoFio } from '../../lib/mobilia/fio'
import { chaveDoTracado } from '../../lib/mobilia/muroDeFogo'
import { ehMovelDeImagem } from '../../lib/mobilia/moveisDeImagem'
import { PALETAS, pinturaEmVigor } from '../../lib/mobilia/pinturaDoObjeto'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { GRADE_DE_REFERENCIA } from '../../texturas/meioTermo/moveis'
import { pedirImagemDoMovel, pedirImagemPintada } from '../../texturas/moveisDeImagem/carregador'
import { planejarCordao } from '../../texturas/moveisDeImagem/planejarCordao'
import { planejarFio } from '../../texturas/moveisDeImagem/planejarFio'
import { planejarMovelDeImagem } from '../../texturas/moveisDeImagem/planejar'
import type { ChaveDaPlanta } from './chaveDesenhada'
import { nivelDeResolucao, PASSO_DAS_CASAS, passosNaChave, type MovelParaImagem } from './chaveDoMovel'

/*
 * A CHAVE DO MÓVEL DE IMAGEM (20/12/2026, lote 1 da taverna; `lib/mobilia/moveisDeImagem.ts`): o PNG pronto do estúdio
 * entra no raster dos móveis pelo mesmo caminho da planta do Desenhado (a chave com `planejar`), em QUALQUER estilo do
 * mapa e em qualquer vista: o móvel de imagem não tem outro desenho com textura. O texto começa com `I|` e nunca bate
 * com a chave do Atual nem com a do Desenhado. A imagem não traz giro pintado: a tela gira o móvel inteiro.
 */

/**
 * A chave do móvel de imagem, ou `'esperando'` (o PNG ainda chega: sai o desenho de linhas e o dono repinta no
 * aviso), ou `null` (o tipo não é de imagem, ou a imagem não veio).
 */
export function chaveDoMovelDeImagem(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, gradeDoMapa?: number): ChaveDaPlanta | 'esperando' | null {
  const tipo = prop.mobilia
  if (!ehMovelDeImagem(tipo)) return null
  const grade = gradeDoMapa !== undefined && Number.isFinite(gradeDoMapa) && gradeDoMapa > 0 ? gradeDoMapa : GRADE_DE_REFERENCIA
  const casasW = Math.max(PASSO_DAS_CASAS, prop.width / grade)
  const casasH = Math.max(PASSO_DAS_CASAS, prop.height / grade)
  const nivel = nivelDeResolucao(cameraScale, rendererResolution)
  // O fio não tem PNG: o desenho sai da linha do mestre, e a chave leva o traço (`chaveDoTracado`).
  const fio = jeitoDoFio(tipo)
  if (fio !== null) {
    const { tracado } = prop
    if (fio === 'cordao') {
      // O cordão tem cor à escolha: as tintas entram na chave e no desenho.
      const tintas = pinturaEmVigor(prop) ?? PALETAS.salao.prontas[0]
      const texto = ['I', `g${grade}`, tipo, passosNaChave(casasW), passosNaChave(casasH), tintas.corpo, tintas.faixa, chaveDoTracado(tracado)].join('|')
      return { texto, nivel, grade, casasW, casasH, naoGira: false, planejar: (px) => planejarCordao(casasW, casasH, tracado, tintas, px) }
    }
    const texto = ['I', `g${grade}`, tipo, passosNaChave(casasW), passosNaChave(casasH), chaveDoTracado(tracado)].join('|')
    return { texto, nivel, grade, casasW, casasH, naoGira: false, planejar: (px) => planejarFio(fio, casasW, casasH, tracado, px) }
  }
  const versao = normalizarVersaoDoMovel(tipo, prop.mobiliaVersao)
  const pintura = pinturaEmVigor(prop)
  const img = pintura === null ? pedirImagemDoMovel(tipo, versao) : pedirImagemPintada(tipo, versao, pintura)
  if (img === null || img === 'esperando') return img
  // A versão e as tintas só entram no texto de quem as tem: a chave dos outros continua a mesma.
  const texto = ['I', `g${grade}`, tipo, passosNaChave(casasW), passosNaChave(casasH), ...(versao === undefined ? [] : [versao]), ...(pintura === null ? [] : [pintura.corpo, pintura.faixa])].join('|')
  return { texto, nivel, grade, casasW, casasH, naoGira: false, planejar: (px) => planejarMovelDeImagem(img, tipo, { casasW, casasH }, px) }
}

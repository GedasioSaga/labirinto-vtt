/**
 * TANQUE DE VIDRO (14/12/2026): um cilindro de vidro em pé, de quase duas casas de largura e mais de duas de altura, preso
 * entre dois anéis de latão por quatro tirantes. O líquido lilás é turvo e tem uma lâmpada no fundo; quatro mangueiras
 * saem do pé, uma em cada canto, e um cano volta da tampa para o anel de baixo.
 *
 * Três versões, cada uma com a sua construção: COM LÍQUIDO (esta), COM UM VULTO (uma pessoa embrulhada em pano, só
 * silhueta, sem rosto) e QUEBRADO (a frente estourada, meia tampa, o prato apagado, a poça e os cacos no chão).
 *
 * TAMANHO. Tudo acompanha o menor lado da pegada, a altura também. AS DUAS VISTAS saem da mesma descrição
 * (`doCorpoEmPe/corpo.ts`, `tubosEmDuasVistas.ts`). Perfil da 3/4: `{ modo: 'derivado', espessura: 0, alturaSolta: 2.4 * G }`.
 */
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import type { Cena } from './motor'
import { montarNasDuasVistas, sementeDoObjeto, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'
import { PISO_DE_AMEIXA, tonsDoMetalVelho } from './doTubulao/chapa'
import { anelDeCima, canoDaTampa, canoDePe, mangueiraDoCanto, mangueiraSolta, pe, sombrasDoTanque, tirantes, type Mangueira } from './doTanqueDeVidro/ferragem'
import { paredeCheia, tampaDeVidro } from './doTanqueDeVidro/liquido'
import { frenteQuebrada, interiorQuebrado, pocaECacos, tampaQuebrada } from './doTanqueDeVidro/quebrado'
import { LADO_DA_PEGADA, type Tanque } from './doTanqueDeVidro/obra'

type Versao = 'liquido' | 'vulto' | 'quebrado'

/** As mangueiras de cada versão: na quebrada, a da frente à esquerda se soltou. */
function mangueirasDe(q: Tanque, olhar: Olhar, versao: Versao): Mangueira[] {
  const presas = (versao === 'quebrado' ? [0, 2, 3] : [0, 1, 2, 3]).map((i) => mangueiraDoCanto(q, i, olhar))
  return versao === 'quebrado' ? [...presas, mangueiraSolta(q, olhar)] : presas
}

/** O tanque inteiro, de baixo para cima. */
function tanqueInteiro(q: Tanque, olhar: Olhar, versao: Versao): PecaNaVista[] {
  const mangueiras = mangueirasDe(q, olhar, versao)
  // De cima o anel tapa a saída de todas; na 3/4, as da frente passam por cima dele.
  const porCima = mangueiras.filter((m) => olhar === 1 && m.naFrente)
  const porBaixo = mangueiras.filter((m) => !porCima.includes(m))
  const quebrado = versao === 'quebrado'
  const vidro = quebrado ? [interiorQuebrado(q, olhar), ...(olhar === 1 ? [frenteQuebrada(q)] : [])] : olhar === 1 ? [paredeCheia(q, versao === 'vulto')] : []
  return [
    ...(quebrado ? pocaECacos(q) : []),
    ...porBaixo.flatMap((m) => m.pecas),
    ...pe(q, olhar, !quebrado),
    ...canoDePe(q, olhar, 127),
    // Pela frente estourada se veem os tirantes de trás.
    ...(quebrado ? tirantes(q, olhar, 'tras', () => 120) : []),
    ...vidro,
    ...tirantes(q, olhar, 'frente', () => 120),
    anelDeCima(q, olhar),
    quebrado ? tampaQuebrada(q, olhar) : tampaDeVidro(q, olhar, versao === 'vulto'),
    ...canoDaTampa(q, olhar),
    ...porCima.flatMap((m) => m.pecas),
  ]
}

function montarVersao(c: ContextoDoMovel, cena: Cena, versao: Versao): void {
  const k = Math.min(c.w, c.h) / LADO_DA_PEGADA
  const matFerro = materialDaPeca('ferro')
  const base = { k, kd: Math.sqrt(k), latao: tonsDoMetalVelho(c.m.base, 0.86), ferro: tonsDoMetalVelho(matFerro, 0.98), matLatao: c.m.base, matFerro, semente: sementeDoObjeto(c) }
  montarNasDuasVistas(c, cena, (quartos) => {
    const q: Tanque = { ...base, quartos }
    return {
      corDoPiso: PISO_DE_AMEIXA,
      sombras: sombrasDoTanque(q, mangueirasDe(q, 0, versao)),
      pecas: (olhar) => tanqueInteiro(q, olhar, versao),
    }
  })
}

/** Com o líquido aceso. */
export const montarTanqueDeVidro: MontarMovel = (c, cena) => montarVersao(c, cena, 'liquido')
/** Com alguém embrulhado em pano lá dentro: só a silhueta. */
export const montarTanqueComVulto: MontarMovel = (c, cena) => montarVersao(c, cena, 'vulto')
/** Quebrado: a frente estourada, a poça e os cacos. */
export const montarTanqueQuebrado: MontarMovel = (c, cena) => montarVersao(c, cena, 'quebrado')

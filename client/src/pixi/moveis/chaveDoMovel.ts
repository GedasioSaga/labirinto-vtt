import type { Prop, TipoMobilia } from '../../types/map'
import { cordaDaCerca, ehCama, formaDoTapete, normalizarCorDeTecido, normalizarCorDoMovel, varianteDoFogo, varianteDosPratos, vistaDoMovel, voltaDaCerca } from '../../lib/mobilia'
import { varianteDaLapide, varianteDoId } from '../../lib/mobilia/pecasNovas'
import { ehMovelDePilha, varianteDaPilha } from '../../lib/mobilia/pilhas'
import { varianteDoChafariz } from '../../lib/mobilia/chafariz'
import { varianteDaPonte } from '../../lib/mobilia/ponte'
import { varianteDaCova } from '../../lib/mobilia/cova'
import { ehMontanha, varianteDaMontanha } from '../../lib/mobilia/montanha'
import { ehPintura, varianteDaPintura } from '../../lib/mobilia/pintura'
import { ehDesenhadaComTinta, paletaDoObjeto, pinturaEmVigor } from '../../lib/mobilia/pinturaDoObjeto'
import { formaDoMoinho } from '../../lib/mobilia/cataVento'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { ehDirigivel, varianteDoDirigivel } from '../../lib/mobilia/dirigivel'
import { temQuatroCores } from '../../lib/mobilia/doMovelDaArteNova/ids'
import { desenhoApagado } from '../../lib/mobilia/efeitosDaPeca'
import { sombrasNovasLigadas } from '../../lib/sombra'
import { CURVE_EPSILON_PX, curvaForTurnDegrees, turnDegreesForCurva } from '../../lib/stairCurve'
import { LUGARES_DE_MATERIAL, materialMaisPerto, type OpcaoDeMaterial } from '../../texturas/meioTermo/materiais'
import { GRADE_DE_REFERENCIA, montarCena, temTextura, type DesenhoDoMovel, type ParteDoMovel } from '../../texturas/meioTermo/moveis'
import { ehMovelDeImagem } from '../../lib/mobilia/moveisDeImagem'
import { perfilDoTresQuartos, pintaOGiroNaTresQuartos, subidaDoPontoNaTresQuartos } from '../../texturas/meioTermo/moveis/tresQuartos'
import { pivoNoObjeto } from '../../lib/mobilia/animadores'
import { G } from '../../texturas/meioTermo/moveis/contexto'
import { DE_ANTES_COM_COR } from '../../texturas/meioTermo/moveis/dieselpunk/deAntes'
import { desvioDaProjecao } from '../../texturas/meioTermo/moveis/motor'
import { ehMovelQueAcende } from '../../lib/mobilia/fogoDeCasa'
import { chaveDoTracado } from '../../lib/mobilia/muroDeFogo'
import { movelQueMexe as movelQueMexeDoRegistro, vaporDoMovel as vaporDoMovelDoRegistro } from '../../texturas/meioTermo/moveis/pecasQueMexem'

/*
 * A CHAVE DA IMAGEM DO MÓVEL (saiu de `rasterDosMoveis.ts` na Fase 3 da
 * arrumação, 11/12/2026): o nível, a pegada, a curva da cerca, o texto e a
 * semente da chave, e as contas pequenas que a silhueta pede (giro pintado,
 * sombra da peça, vapor, parte parada). O raster (`rasterDosMoveis.ts`)
 * reexporta o que era público. Teste: `rasterDosMoveis.chaves.test.ts`.
 */

/** A vista dos móveis na chave da imagem: "de cima com volume" ou a 3/4 do mapa (MT11). */
export type VistaDoMapa = 'de-cima' | 'tres-quartos'

export const NIVEL_MAXIMO = 3
/** Passo da pegada na chave, em casas: 0,5, 0,6, 0,7 e 0,8 caem exatos. */
export const PASSO_DAS_CASAS = 0.1
/** A volta redonda (de 5 em 5 graus) que a cerca curva usa quando ela cabe na tolerância da flecha. */
export const PASSO_DA_CURVA = 5
/**
 * Passo da FLECHA da cerca curva na chave, em casas da grade de referência (1
 * px de mundo na grade de 50): a imagem sai a no máximo meio passo (0,01 casa)
 * da curva que a alça e o contorno mostram, em qualquer comprimento. Com a
 * volta de 5 em 5 graus o erro crescia com a cerca (flecha = c/2 · tan(θ/4):
 * ~0,05 casa em 10 casas, ~0,55 em 100) e volta abaixo de 2,5° saía reta.
 */
export const PASSO_DA_FLECHA = 0.02
/**
 * Peças da leva de 14/12/2026 que saem diferentes umas das outras, como a lápide: o mapa as põe às dezenas, e a fileira de
 * tambores não pode parecer carimbo. O número é quantos jeitos cada uma tem; o de cada objeto sai do id dele
 * (`varianteDoId`), e a mesma peça guarda no máximo esse tanto de imagens por tamanho.
 */
const JEITOS_PELO_ID: Readonly<Partial<Record<TipoMobilia, number>>> = { tamborQuimico: 5, vigaTrelicada: 4, guardaCorpoDeAco: 4, respiroBlindado: 6, pierTorto: 4, posteDeTora: 4 }

export interface ChaveDoMovel {
  readonly desenho: DesenhoDoMovel
  readonly vistaDoMapa: VistaDoMapa
  readonly forma: string
  /** A volta que a imagem desenha, em graus (0 = reta). */
  readonly curva: number
  /** A curva no texto da chave: 'r' (reta), 'g<graus>' (volta redonda) ou 'f<passos da flecha>'. */
  readonly chaveDaCurva: string
  readonly nivel: number
  /** Com as sombras novas do mapa ligadas, a imagem sai sem a sombra no chão (a de uma peça na outra fica). */
  readonly semChao?: true
}

/** O que a silhueta passa para cá: o tamanho e a aparência do móvel. */
export type MovelParaImagem = Pick<
  Prop,
  'width' | 'height' | 'mobilia' | 'mobiliaCor' | 'mobiliaCorDaLinha' | 'mobiliaVista' | 'mobiliaCurva' | 'mobiliaForma' | 'mobiliaVersao' | 'mobiliaCorDoTravesseiro' | 'mobiliaCorDoCobertor' | 'tracado' | 'emCima'
> &
  // A lápide e as peças de `JEITOS_PELO_ID` leem o id: a variação do desenho sai dele (`varianteDoId`).
  // O giro: o quarto de volta é pintado na imagem (`giroDaImagem`).
  // Os efeitos da máquina: o fogo e o vidro desligados na ficha saem apagados na imagem.
  Partial<Pick<Prop, 'id' | 'rotation' | 'efeitos'>> &
  // A peça cuja folha anda num nó à parte (`pixi/passagens/`): a imagem é a parte parada.
  { readonly semFolha?: true }

/**
 * O giro que a IMAGEM já traz pintado, em graus, em quartos de volta (o mais
 * perto do giro do objeto). A tela gira a imagem só pelo resto
 * (`rotation - giroDaImagem`), então a sombra e a luz ficam fixas no mapa.
 *
 * Pintam o quarto: a placa de seta (no desenho dela) e, NAS DUAS VISTAS, todo
 * móvel derivado da 3/4 (`pintaOGiroNaTresQuartos`): de cima, a cama girada
 * tinha a sombra virada para outro lado (achado V2 de 12/11/2026; antes, de
 * cima, só a placa). O móvel desenhado em pé (a lápide, a ponte, o chafariz,
 * os troncos: o perfil `em-pe`) gira a imagem inteira, como na 3/4, com a
 * sombra junto: o desenho dele pinta a luz sem saber do giro.
 *
 * `_vista`: a regra é a mesma nas duas vistas desde 12/11/2026; o parâmetro
 * fica para quem já chama com a vista.
 */
export function giroDaImagem(prop: Pick<MovelParaImagem, 'mobilia' | 'mobiliaVista' | 'rotation'>, _vista?: 'tres-quartos'): number {
  const pinta = prop.mobilia === 'placaDeSeta' || (prop.mobilia !== undefined && pintaOGiroNaTresQuartos(prop.mobilia, vistaDoMovel(prop)))
  if (!pinta) return 0
  const quartos = Math.round((prop.rotation ?? 0) / 90)
  return Number.isFinite(quartos) ? (((quartos % 4) + 4) % 4) * 90 : 0
}

/** Pixels da imagem por px de mundo: 1, 2 ou 3 (a 4x a cama passava de 50 ms). */
export function nivelDeResolucao(cameraScale: number, rendererResolution: number): number {
  const pedido = Math.ceil(cameraScale * rendererResolution)
  return Number.isFinite(pedido) ? Math.min(NIVEL_MAXIMO, Math.max(1, pedido)) : 1
}

function arredondar(valor: number, passo: number): number {
  return Math.round(valor / passo) * passo
}

/** Pegada EXATA em casas na grade de referência (o desenho), nunca menos de um passo. */
function casasDe(px: number): number {
  return Math.max(PASSO_DAS_CASAS, px / GRADE_DE_REFERENCIA)
}

/** A pegada na chave: um número inteiro de passos (sem a sujeira de 0,1 x 7 = 0,7000000000000001). */
export function passosNaChave(casas: number): number {
  return Math.round(casas / PASSO_DAS_CASAS)
}

/**
 * Material no lugar da cor: cada campo de cor que o móvel já tem vira o
 * material mais perto da lista do lugar (`materialMaisPerto`). As camas (a de
 * solteiro e a de casal, `ehCama`) usam os 3 campos de hoje (madeira,
 * cobertor, travesseiro); o resto, a "Cor" (o material principal) e a "Cor
 * da linha" (o segundo).
 */
export function materiaisDoMovel(prop: MovelParaImagem, tipo: DesenhoDoMovel['tipo']): OpcaoDeMaterial[] {
  const cores =
    ehCama(tipo)
      ? [normalizarCorDoMovel(prop.mobiliaCor), normalizarCorDeTecido(tipo, prop.mobiliaCorDoCobertor), normalizarCorDeTecido(tipo, prop.mobiliaCorDoTravesseiro)]
      : [
          normalizarCorDoMovel(prop.mobiliaCor), normalizarCorDoMovel(prop.mobiliaCorDaLinha),
          ...(temQuatroCores(tipo) ? [normalizarCorDeTecido(tipo, prop.mobiliaCorDoCobertor), normalizarCorDeTecido(tipo, prop.mobiliaCorDoTravesseiro)] : []),
        ]
  return LUGARES_DE_MATERIAL[tipo].map((lugar, i) => materialMaisPerto(cores[i], lugar))
}

/** Texto do desenho, sem o nível e com a pegada arredondada: dele sai a semente. */
function textoDoDesenho(chave: Omit<ChaveDoMovel, 'nivel'>): string {
  const d = chave.desenho
  const partes = [d.tipo, chave.vistaDoMapa, d.lado, d.materiais.join(','), chave.forma, chave.chaveDaCurva, passosNaChave(d.casasW), passosNaChave(d.casasH)]
  // A variação (só a lápide) e o giro pintado (só a placa, fora do 0) entram no fim e só quando existem:
  // a chave dos outros tipos, e a da placa sem giro, fica a mesma de antes.
  if (d.variante !== undefined) partes.push(`v${d.variante}`)
  if (d.giro !== undefined) partes.push(`q${d.giro}`)
  // A VERSÃO (I0-a) entra no fim, separada da variante (o fogo, a pilha, a lápide): as duas convivem no mesmo objeto.
  // Ausente (a 1ª versão) não entra, e a chave de todo objeto de antes fica a mesma.
  if (d.versao !== undefined) partes.push(`w${d.versao}`)
  // A máquina com o fogo ou o vidro desligado na ficha: é outra imagem. Ligada não leva nada, e a chave dela fica a mesma.
  if (d.apagada === true) partes.push('a0')
  // As duas tintas do mestre na peça desenhada por código (30/12/2026). As de fábrica não levam nada.
  if (d.tintas !== undefined) partes.push(`t${d.tintas.corpo}${d.tintas.faixa}`)
  // A PARTE do móvel que mexe (I0-e): a parada ou uma peça; a imagem inteira não leva nada, e a chave dela fica a mesma.
  if (d.parte !== undefined) partes.push(`p${d.parte}`)
  return partes.join('|')
}

/** A flecha (px de mundo) que a volta `graus` dá na corda da cerca, a mesma conta do desenho de linhas. */
function flechaDaVolta(graus: number, corda: number): number {
  return curvaForTurnDegrees(graus, corda)
}

/**
 * A curva da cerca na chave e no desenho, quantizada pela FLECHA. A volta
 * redonda de 5 em 5 graus fica quando cabe na tolerância (meio passo de
 * flecha, invisível): as cercas curtas de 88° e 92° continuam dividindo a
 * imagem de 90°. Fora disso, a flecha vai para o passo mais perto (nunca zero
 * se o app mostra a curva). Reta (ou flecha que o app não desenha) = 'r'.
 */
export function curvaDaCerca(prop: MovelParaImagem, grade: number = GRADE_DE_REFERENCIA): { curva: number; chaveDaCurva: string } {
  const volta = voltaDaCerca({ mobilia: prop.mobilia, mobiliaCurva: prop.mobiliaCurva })
  const corda = cordaDaCerca(prop.width, prop.height)
  if (volta === 0 || corda === null) return { curva: 0, chaveDaCurva: 'r' }
  const flecha = flechaDaVolta(volta, corda.comprimento)
  if (Math.abs(flecha) < CURVE_EPSILON_PX) return { curva: 0, chaveDaCurva: 'r' }
  // O passo da flecha é em casas: o Atual usa a grade de referência; o Desenhado, a do mapa.
  const tolerancia = (PASSO_DA_FLECHA / 2) * grade
  const redonda = arredondar(volta, PASSO_DA_CURVA)
  if (redonda !== 0 && Math.abs(flechaDaVolta(redonda, corda.comprimento) - flecha) <= tolerancia) return { curva: redonda, chaveDaCurva: `g${redonda}` }
  const passo = PASSO_DA_FLECHA * grade
  const passos = Math.round(flecha / passo) || Math.sign(flecha)
  return { curva: turnDegreesForCurva(passos * passo, corda.comprimento), chaveDaCurva: `f${passos}` }
}

/** O texto da chave inteira, o que o cache guarda. */
export function textoDaChave(chave: ChaveDoMovel): string {
  return `${textoDoDesenho(chave)}|${chave.nivel}${chave.semChao === true ? '|c0' : ''}`
}

const FNV_BASE = 2166136261
const FNV_PRIMO = 16777619
/** A semente fica pequena: entra multiplicada nas coordenadas do ruído, e número grande perde a fração. */
export const SEMENTES = 1000

function sementeDoTexto(texto: string): number {
  let h = FNV_BASE
  for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), FNV_PRIMO)
  return (h >>> 0) % SEMENTES
}

/** As duas tintas da peça desenhada com elas, só quando o mestre trocou alguma: de fábrica, a chave e a imagem ficam as de antes. */
function tintasDaPeca(prop: MovelParaImagem): Pick<DesenhoDoMovel, 'tintas'> {
  const tintas = ehDesenhadaComTinta(prop.mobilia, prop.mobiliaVersao) ? pinturaEmVigor(prop) : null
  if (tintas === null) return {}
  const [deFabrica] = paletaDoObjeto(prop.mobilia).prontas
  return tintas.corpo === deFabrica.corpo && tintas.faixa === deFabrica.faixa ? {} : { tintas }
}

/** A chave da imagem do móvel, ou `null` se o tipo ainda não tem desenho com textura. */
export function chaveDoMovel(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos', parte?: ParteDoMovel): ChaveDoMovel | null {
  const tipo = prop.mobilia
  // O móvel de imagem (20/12/2026) não tem desenho por código: sem o PNG pronto (`chaveDeImagem.ts`), sai o de linhas.
  if (!temTextura(tipo) || ehMovelDeImagem(tipo)) return null
  const giro = giroDaImagem(prop)
  const jeitos = JEITOS_PELO_ID[tipo]
  const semSemente = {
    tipo,
    lado: vistaDoMovel(prop),
    materiais: materiaisDoMovel(prop, tipo),
    casasW: casasDe(prop.width),
    casasH: casasDe(prop.height),
    semente: 0,
    ...(prop.mobilia === 'lapide' ? { variante: varianteDaLapide(prop.id) } : {}),
    // O tambor, a viga, o guarda-corpo e o respiro (14/12/2026): o jeito sai do id, como na lápide.
    ...(jeitos !== undefined ? { variante: varianteDoId(prop.id, jeitos) } : {}),
    // Os pratos: a forma (cheio, vazio, pilha) é a variante do desenho.
    ...(prop.mobilia === 'pratos' ? { variante: varianteDosPratos(prop) } : {}),
    // A lareira, a fornalha e o forno de pão: o fogo (aceso, apagado) é a variante do desenho (as brasas e o halo só no aceso).
    // O holofote (14/11/2026) também: a lente acesa ou escura.
    ...(ehMovelQueAcende(prop.mobilia) ? { variante: varianteDoFogo(prop) } : {}),
    // Os troncos e o feno: a forma (toras ou lenha; fardos ou monte) é a variante do desenho.
    ...(ehMovelDePilha(prop.mobilia) ? { variante: varianteDaPilha(prop.mobilia, prop.mobiliaForma) } : {}),
    // O chafariz: a forma e a água (o prato cheio ou seco, a espuma) são a variante do desenho.
    ...(prop.mobilia === 'chafariz' ? { variante: varianteDoChafariz(prop.mobiliaForma) } : {}),
    // A ponte: a forma (madeira, pedra, corda) é a variante do desenho.
    ...(prop.mobilia === 'ponte' ? { variante: varianteDaPonte(prop.mobiliaForma) } : {}),
    // A cova (07/11/2026): a versão do Atual (fresca, antiga, com pedras) é a variante do desenho.
    ...(prop.mobilia === 'cova' ? { variante: varianteDaCova(prop.mobiliaForma) } : {}),
    // A montanha (16/11/2026): com neve é a variante 1; sem neve fica sem variante (a chave de partida).
    ...(ehMontanha(prop.mobilia) && varianteDaMontanha(prop.mobiliaForma) === 1 ? { variante: 1 } : {}),
    // A pintura (28/11/2026): a moldura e o tamanho são a variante do desenho; madeira e médio ficam sem variante.
    ...(ehPintura(prop.mobilia) && varianteDaPintura(prop.mobiliaForma) !== 0 ? { variante: varianteDaPintura(prop.mobiliaForma) } : {}),
    // O dirigível (30/12/2026): os gomos, as hélices, a escada e o emblema; o de fábrica fica sem variante.
    ...(ehDirigivel(prop.mobilia) && varianteDoDirigivel(prop) !== 0 ? { variante: varianteDoDirigivel(prop) } : {}),
    // O moinho de torre (03/11/2026) é a variante 1; o Clássico fica sem variante, com a chave (e a semente) de antes.
    ...(prop.mobilia === 'moinho' && formaDoMoinho(prop.mobiliaForma) === 'torre' ? { variante: 1 } : {}),
    // Na semente o giro entra só na placa de seta, como sempre: girar a cama não troca o veio dela.
    ...(prop.mobilia === 'placaDeSeta' && giro !== 0 ? { giro } : {}),
    // O muro de fogo (15/11/2026): o traço do mestre é o desenho inteiro.
    ...(prop.mobilia === 'muroDeFogo' && prop.tracado !== undefined ? { tracado: prop.tracado } : {}),
  }
  // O traço do muro entra na chave no lugar da curva da cerca (o muro não tem volta): muros de traços diferentes
  // não dividem a imagem, e os de traço igual (o copiado e colado), sim.
  const parcial = { vistaDoMapa: 'de-cima' as VistaDoMapa, forma: formaDoTapete(prop), ...curvaDaCerca(prop), ...(prop.mobilia === 'muroDeFogo' ? { chaveDaCurva: chaveDoTracado(prop.tracado) } : {}) }
  // A semente sai sempre do desenho "de cima": o mesmo móvel tem o mesmo veio nas duas vistas.
  // A cor que uma peça antiga ganhou depois fica de fora: o arame e o gerador dos mapas de antes seguem com o mesmo grão.
  const semente = sementeDoTexto(textoDoDesenho({ ...parcial, desenho: Object.hasOwn(DE_ANTES_COM_COR, tipo) ? { ...semSemente, materiais: [] } : semSemente }))
  // O desenho leva a forma do tapete, a volta da cerca (já quantizada pela flecha) e o quarto de volta pintado
  // (que entra no texto da chave: até 4 imagens por móvel girado): é o que a cena da imagem lê.
  // A VERSÃO (I0-a) entra DEPOIS da semente: trocar a versão não troca o veio da madeira nem o desenho das pedras.
  const versao = normalizarVersaoDoMovel(tipo, prop.mobiliaVersao)
  // A PARTE (I0-e) e o fogo desligado (a máquina) também entram depois da semente: o veio é o da imagem inteira e acesa.
  const desenho = { ...semSemente, semente, forma: parcial.forma, curva: parcial.curva, ...(giro !== 0 ? { giro } : {}), ...(versao !== undefined ? { versao } : {}), ...(desenhoApagado(prop) ? { apagada: true as const } : {}), ...tintasDaPeca(prop), ...(parte !== undefined ? { parte } : {}) }
  const nivel = nivelDeResolucao(cameraScale, rendererResolution)
  // Depois da semente também: ligar as sombras não troca o veio.
  const chao: Pick<ChaveDoMovel, 'semChao'> = sombrasNovasLigadas() ? { semChao: true } : {}
  if (vista !== 'tres-quartos') return { ...parcial, desenho, nivel, ...chao }
  // 3/4 (MT11): outra imagem (a vista entra no texto da chave), com o mesmo quarto de volta pintado.
  return { ...parcial, vistaDoMapa: 'tres-quartos', desenho: { ...desenho, vista }, nivel, ...chao }
}

/**
 * Para onde cai a sombra que a peça `indice` projeta na parte parada (29/11/2026), em px de mundo, no plano da
 * imagem: a maior distância das partes dela, contra a luz (para baixo à direita). A tela gira a sombra em volta do
 * pivô deslocado por isto, e ela fica sempre do mesmo lado da peça, gire como girar. `null` = a peça não projeta.
 * As partes com distância menor erram de leve quando a peça gira (a diferença das distâncias, no máximo).
 */
export function desvioDaSombraDaPeca(prop: MovelParaImagem, indice: number): { x: number; y: number } | null {
  const chave = chaveDoMovel(prop, 1, 1, undefined, `peca:${indice}`)
  if (chave === null || !(chave.desenho.casasW > 0) || !(chave.desenho.casasH > 0)) return null
  let dist = 0
  for (const parte of montarCena(chave.desenho).partes) if (parte.projeta !== undefined) dist = Math.max(dist, parte.projeta.dist)
  if (dist <= 0) return null
  const desvio = desvioDaProjecao(dist)
  return { x: (desvio.x * prop.width) / (chave.desenho.casasW * G), y: (desvio.y * prop.height) / (chave.desenho.casasH * G) }
}

/**
 * Quanto a boca do vapor sobe na tela na vista 3/4 (29/11/2026), em px de mundo: o mesmo que a 3/4 derivada faz com
 * o que a vista de cima desenha na boca (`subidaDoPontoNaTresQuartos`), na cena sem o quarto de volta (a boca do
 * registro está no plano do objeto). 0 = sem vapor, sem textura ou nada sobe.
 */
export function subidaDoVaporNaTresQuartos(prop: MovelParaImagem): number {
  const tipo = prop.mobilia
  if (!temTextura(tipo)) return 0
  const vapor = vaporDoMovelDoRegistro(tipo, normalizarVersaoDoMovel(tipo, prop.mobiliaVersao), varianteDoDirigivel(prop))
  const chave = chaveDoMovel(prop, 1, 1)
  if (vapor === null || chave === null || !(chave.desenho.casasH > 0)) return 0
  const { casasW, casasH, lado } = chave.desenho
  const pv = pivoNoObjeto(vapor.animacao, vapor.escala, casasW * G, casasH * G)
  const z = subidaDoPontoNaTresQuartos(montarCena({ ...chave.desenho, giro: 0 }), perfilDoTresQuartos(tipo, lado), pv.x, pv.y)
  return (z * prop.height) / (casasH * G)
}

/** O mesmo para os pontos da peça em que a imagem do mestre vai (30/12/2026), cada um em frações 0..1 da pegada. A cena é montada uma vez só. */
export function subidasNaTresQuartos(prop: MovelParaImagem, pontos: readonly { readonly x: number; readonly y: number }[]): number[] {
  const tipo = prop.mobilia
  const chave = temTextura(tipo) ? chaveDoMovel(prop, 1, 1) : null
  if (!temTextura(tipo) || chave === null || !(chave.desenho.casasH > 0)) return pontos.map(() => 0)
  const { casasW, casasH, lado } = chave.desenho
  const [cena, perfil] = [montarCena({ ...chave.desenho, giro: 0 }), perfilDoTresQuartos(tipo, lado)]
  return pontos.map(({ x, y }) => (subidaDoPontoNaTresQuartos(cena, perfil, (x - 0.5) * casasW * G, (y - 0.5) * casasH * G) * prop.height) / (casasH * G))
}

/**
 * O MÓVEL QUE MEXE no mapa (I0-e, 29/11/2026): a imagem de baixo é só a PARTE PARADA (`parada`), e as peças vêm por
 * cima, num nó da tela (`pecasQueMexem.ts`), no repouso com "menos movimento". Na 3/4 (`vista`), na versão que não
 * mexe e em tipo sem textura: `undefined`, a imagem inteira de sempre.
 */
export function parteParadaDoMovel(prop: Pick<MovelParaImagem, 'mobilia' | 'mobiliaVersao' | 'semFolha'>, vista?: 'tres-quartos'): ParteDoMovel | undefined {
  const tipo = prop.mobilia
  if (vista !== undefined || !temTextura(tipo)) return undefined
  if (prop.semFolha === true) return 'parada'
  return movelQueMexeDoRegistro(tipo, normalizarVersaoDoMovel(tipo, prop.mobiliaVersao), varianteDoDirigivel(prop)) === null ? undefined : 'parada'
}

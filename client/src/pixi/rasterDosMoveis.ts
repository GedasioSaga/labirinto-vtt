import { BufferImageSource, Texture } from 'pixi.js'
import type { Prop } from '../types/map'
import { cordaDaCerca, ehCama, ehMovelDeCimaDaMesa, ehMovelDoChao, formaDoTapete, geometriaDaCerca, normalizarCorDeTecido, normalizarCorDoMovel, varianteDoFogo, varianteDosPratos, vistaDoMovel, voltaDaCerca } from '../lib/mobilia'
import { varianteDaLapide } from '../lib/mobilia/pecasNovas'
import { ehMovelDePilha, varianteDaPilha } from '../lib/mobilia/pilhas'
import { varianteDoChafariz } from '../lib/mobilia/chafariz'
import { varianteDaPonte } from '../lib/mobilia/ponte'
import { varianteDaCova } from '../lib/mobilia/cova'
import { ehMontanha, varianteDaMontanha } from '../lib/mobilia/montanha'
import { ehPintura, varianteDaPintura } from '../lib/mobilia/pintura'
import { formaDoMoinho } from '../lib/mobilia/cataVento'
import { normalizarVersaoDoMovel } from '../lib/mobilia/versoes'
import { CURVE_EPSILON_PX, curvaForTurnDegrees, turnDegreesForCurva } from '../lib/stairCurve'
import { FATIA_DO_LADRILHO_MS } from '../texturas/ladrilhos'
import { LUGARES_DE_MATERIAL, materialMaisPerto, type OpcaoDeMaterial } from '../texturas/meioTermo/materiais'
import { escalaDoNivel, GRADE_DE_REFERENCIA, montarCena, preparoDaCena, temTextura, type DesenhoDoMovel, type ParteDoMovel } from '../texturas/meioTermo/moveis'
import { perfilDoTresQuartos, pintaOGiroNaTresQuartos, subidaDoPontoNaTresQuartos } from '../texturas/meioTermo/moveis/tresQuartos'
import { pivoNoObjeto } from '../lib/mobilia/animadores'
import { G } from '../texturas/meioTermo/moveis/contexto'
import { BYTES_DE_TRABALHO_POR_PIXEL, desvioDaProjecao, limitesDaCena, pintarCenaEmPassos, type Cena, type LimitesDaImagem } from '../texturas/meioTermo/moveis/motor'
import { desenhadoLigado } from '../lib/estiloDoMapa'
import { ehMovelQueAcende } from '../lib/mobilia/fogoDeCasa'
import { CASA_DO_FOGO_PX, tamanhoDoFogo } from '../lib/mobilia/fogo'
import { chaveDoTracado } from '../lib/mobilia/muroDeFogo'
import { assinarMoveisDesenhados, BYTES_DE_TRABALHO_DO_DESENHADO, pedirMovelDesenhado, pintarMovelDesenhado, raioDoHaloDoLampiao, tomDoLugar, type HaloDoMovel } from '../texturas/desenhado/moveis'
import { planejarMovel, type GeometriaDaCercaEmCasas, type MovelCarregado, type Pedido } from '../texturas/desenhado/movel'
import { pedirTrechoDesenhado, planejarTrecho, type PlanoDaPlanta } from '../texturas/desenhado/trecho'
import { pedirVasoDesenhado, planejarVaso } from '../texturas/desenhado/vaso'
import { varianteDoGiro } from '../lib/carimbos'
import { movelQueMexe as movelQueMexeDoRegistro, vaporDoMovel as vaporDoMovelDoRegistro } from '../texturas/meioTermo/moveis/pecasQueMexem'

// O MÓVEL QUE MEXE (I0-e, 29/11/2026): a tela (`pecasQueMexem.ts`, `vaporDosMoveis.ts`) lê o registro por este
// módulo, que já carrega sob demanda; nada do desenho dos móveis entra no pacote de partida.
export { movelQueMexe, vaporDoMovel, TIPOS_COM_PECA_QUE_MEXE, TIPOS_COM_VAPOR, type MovelQueMexe, type PecaQueMexe, type VaporDoMovel } from '../texturas/meioTermo/moveis/pecasQueMexem'
export type { ParteDoMovel } from '../texturas/meioTermo/moveis'

/**
 * IMAGEM PRONTA DOS MÓVEIS do Meio-Termo (plano
 * `docs/planos/meio-termo-texturas-objetos-2026-10-23.md`, seções 2 e 5, MT2).
 *
 * Cada móvel vira a CHAVE da imagem: {tipo, vista do mapa, Frente/Lado,
 * materiais, forma, curva (de 5 em 5 graus), pegada em casas (de 0,1 em 0,1),
 * nível de resolução 1|2|3}. Móveis com a mesma chave dividem a mesma imagem;
 * a semente do veio é o hash da chave SEM o nível, para o veio não pular ao
 * mudar o zoom. Só a CHAVE arredonda a pegada: o desenho usa o tamanho exato
 * do primeiro móvel que pediu a imagem (o baú de 1 x 0,6 sai 1 x 0,6).
 *
 * Quem desenha abre uma PASSADA por dono (o `Graphics`): o que ele pede e o
 * que ele cola ficam contados por dono. Assim:
 * - a FILA (fatias de 8 ms, o ritmo de `texturas/ladrilhos.ts`) pula a imagem
 *   que nenhum dono pediu na última passada (o zoom que cruza os níveis 1, 2 e
 *   3 não gera os três);
 * - pronta a imagem, o dono que a pediu é chamado para se repintar (sai o
 *   desenho de linhas provisório; a chave de repintura do jogador não muda);
 * - a imagem que sai do cache só é destruída (`destroy(true)`, que solta a
 *   cópia da placa: a fonte de bytes não tem coleta automática no Pixi 8)
 *   quando nenhum dono a cola mais;
 * - a cena com conta cara antes das peças (a montanha, 16/11/2026: o relevo da
 *   grande leva dezenas de ms) não é montada no pedido: o PREPARO dela anda na
 *   fila, em passos, e só então a cena é montada e pintada (`comecarDepois`).
 *   Montada no pedido, abrir um mapa com 7 montanhas travava a tela de uma vez.
 *
 * Cache LRU por bytes, 64 MB no computador e 24 MB com `pointer: coarse`:
 * conta a imagem duas vezes (os bytes na CPU e a cópia na placa) e o buffer
 * de trabalho da imagem que está sendo pintada. A poda não tira a imagem em
 * pintura, nem a da passada aberta, nem a que algum dono pediu na última
 * passada dele.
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
 * Tipos de comprimento livre (a cerca): a imagem é cortada em LADRILHOS de até
 * `LADO_MAXIMO_DA_IMAGEM` de lado e a escala do nível só cai quando a soma dos
 * pixels passa de `PIXELS_MAXIMOS_EM_LADRILHOS`. Numa imagem só, cortada no
 * lado máximo, a cerca de 20 casas no nível 3 saía com 0,91 pixel por px em
 * vez de 2,68 (mourão e fio viravam borrão) e a de 100 no nível 1, com 0,18.
 * A sebe e o tapete longo (MT5) também têm comprimento livre e saem do mesmo jeito.
 */
// O muro de fogo (15/11/2026) também: o traço do mestre atravessa o mapa, e a caixa dele é a do traço inteiro.
const TIPOS_EM_LADRILHOS: ReadonlySet<string> = new Set(['cerca', 'sebe', 'tapeteLongo', 'muroDeFogo'])
const MEGABYTE = 1024 * 1024
export const TETO_NO_COMPUTADOR = 64 * MEGABYTE
export const TETO_NO_TOQUE = 24 * MEGABYTE
/**
 * Lado máximo da imagem em pixels: móvel enorme ganha menos pixels por px, não
 * uma textura que a placa recusa. 1024 e não 2048: o buffer de trabalho tem 24
 * bytes por pixel (24 MB a 1024 x 1024; seriam 96 MB a 2048).
 */
export const LADO_MAXIMO_DA_IMAGEM = 1024
/**
 * Teto de pixels de um móvel em ladrilhos, todos somados: o de uma imagem do
 * lado máximo (4 MB de RGBA, 8 MB com as duas cópias), então a cerca longa
 * nunca pesa mais que um móvel enorme pesava. Medido (a escala que sobra, da
 * do nível; antes, numa imagem só): cerca reta de até 40 casas nos níveis 1 a
 * 3 e de 100 no nível 1, 1,00; de 100 casas no nível 3, 0,79 (antes 0,07).
 * LIMITE: a curva conta a caixa inteira, com o miolo vazio do arco: 40 casas
 * com 90° no nível 3 saem com 0,35 (antes 0,17); 100 casas com 180°, 0,10.
 */
export const PIXELS_MAXIMOS_EM_LADRILHOS = LADO_MAXIMO_DA_IMAGEM * LADO_MAXIMO_DA_IMAGEM
const BYTES_POR_PIXEL = 4
/** A imagem pronta mora duas vezes: os bytes na CPU e a cópia na placa. */
const COPIAS_DA_IMAGEM = 2

export interface ChaveDoMovel {
  readonly desenho: DesenhoDoMovel
  readonly vistaDoMapa: VistaDoMapa
  readonly forma: string
  /** A volta que a imagem desenha, em graus (0 = reta). */
  readonly curva: number
  /** A curva no texto da chave: 'r' (reta), 'g<graus>' (volta redonda) ou 'f<passos da flecha>'. */
  readonly chaveDaCurva: string
  readonly nivel: number
}

/** O que a silhueta passa para cá: o tamanho e a aparência do móvel. */
export type MovelParaImagem = Pick<
  Prop,
  'width' | 'height' | 'mobilia' | 'mobiliaCor' | 'mobiliaCorDaLinha' | 'mobiliaVista' | 'mobiliaCurva' | 'mobiliaForma' | 'mobiliaVersao' | 'mobiliaCorDoTravesseiro' | 'mobiliaCorDoCobertor' | 'tracado'
> &
  // Só a lápide lê o id: a variação do desenho sai dele (`varianteDaLapide`).
  // O giro: o quarto de volta é pintado na imagem (`giroDaImagem`).
  Partial<Pick<Prop, 'id' | 'rotation'>>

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
function passosNaChave(casas: number): number {
  return Math.round(casas / PASSO_DAS_CASAS)
}

/**
 * Material no lugar da cor: cada campo de cor que o móvel já tem vira o
 * material mais perto da lista do lugar (`materialMaisPerto`). As camas (a de
 * solteiro e a de casal, `ehCama`) usam os 3 campos de hoje (madeira,
 * cobertor, travesseiro); o resto, a "Cor" (o material principal) e a "Cor
 * da linha" (o segundo).
 */
function materiaisDoMovel(prop: MovelParaImagem, tipo: DesenhoDoMovel['tipo']): OpcaoDeMaterial[] {
  const cores =
    ehCama(tipo)
      ? [normalizarCorDoMovel(prop.mobiliaCor), normalizarCorDeTecido(tipo, prop.mobiliaCorDoCobertor), normalizarCorDeTecido(tipo, prop.mobiliaCorDoTravesseiro)]
      : [normalizarCorDoMovel(prop.mobiliaCor), normalizarCorDoMovel(prop.mobiliaCorDaLinha)]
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
function curvaDaCerca(prop: MovelParaImagem, grade: number = GRADE_DE_REFERENCIA): { curva: number; chaveDaCurva: string } {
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
  return `${textoDoDesenho(chave)}|${chave.nivel}`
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

/** A chave da imagem do móvel, ou `null` se o tipo ainda não tem desenho com textura. */
export function chaveDoMovel(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos', parte?: ParteDoMovel): ChaveDoMovel | null {
  const tipo = prop.mobilia
  if (!temTextura(tipo)) return null
  const giro = giroDaImagem(prop)
  const semSemente = {
    tipo,
    lado: vistaDoMovel(prop),
    materiais: materiaisDoMovel(prop, tipo),
    casasW: casasDe(prop.width),
    casasH: casasDe(prop.height),
    semente: 0,
    ...(prop.mobilia === 'lapide' ? { variante: varianteDaLapide(prop.id) } : {}),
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
  const semente = sementeDoTexto(textoDoDesenho({ ...parcial, desenho: semSemente }))
  // O desenho leva a forma do tapete, a volta da cerca (já quantizada pela flecha) e o quarto de volta pintado
  // (que entra no texto da chave: até 4 imagens por móvel girado): é o que a cena da imagem lê.
  // A VERSÃO (I0-a) entra DEPOIS da semente: trocar a versão não troca o veio da madeira nem o desenho das pedras.
  const versao = normalizarVersaoDoMovel(tipo, prop.mobiliaVersao)
  // A PARTE (I0-e) também entra depois da semente: a parada e as peças têm o veio da imagem inteira.
  const desenho = { ...semSemente, semente, forma: parcial.forma, curva: parcial.curva, ...(giro !== 0 ? { giro } : {}), ...(versao !== undefined ? { versao } : {}), ...(parte !== undefined ? { parte } : {}) }
  const nivel = nivelDeResolucao(cameraScale, rendererResolution)
  if (vista !== 'tres-quartos') return { ...parcial, desenho, nivel }
  // 3/4 (MT11): outra imagem (a vista entra no texto da chave), com o mesmo quarto de volta pintado.
  return { ...parcial, vistaDoMapa: 'tres-quartos', desenho: { ...desenho, vista }, nivel }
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
  const vapor = vaporDoMovelDoRegistro(tipo, normalizarVersaoDoMovel(tipo, prop.mobiliaVersao))
  const chave = chaveDoMovel(prop, 1, 1)
  if (vapor === null || chave === null || !(chave.desenho.casasH > 0)) return 0
  const { casasW, casasH, lado } = chave.desenho
  const pv = pivoNoObjeto(vapor.animacao, vapor.escala, casasW * G, casasH * G)
  const z = subidaDoPontoNaTresQuartos(montarCena({ ...chave.desenho, giro: 0 }), perfilDoTresQuartos(tipo, lado), pv.x, pv.y)
  return (z * prop.height) / (casasH * G)
}

/**
 * O MÓVEL QUE MEXE no mapa (I0-e, 29/11/2026): a imagem de baixo é só a PARTE PARADA (`parada`), e as peças vêm por
 * cima, num nó da tela (`pecasQueMexem.ts`), no repouso com "menos movimento". Na 3/4 (`vista`), na versão que não
 * mexe e em tipo sem textura: `undefined`, a imagem inteira de sempre.
 */
export function parteParadaDoMovel(prop: Pick<MovelParaImagem, 'mobilia' | 'mobiliaVersao'>, vista?: 'tres-quartos'): ParteDoMovel | undefined {
  const tipo = prop.mobilia
  if (vista !== undefined || !temTextura(tipo)) return undefined
  return movelQueMexeDoRegistro(tipo, normalizarVersaoDoMovel(tipo, prop.mobiliaVersao)) === null ? undefined : 'parada'
}

// ---------- DESENHADO (plano de 29/10/2026, F3; CONTRATO.md 10.8) ----------

/**
 * A chave do móvel no Desenhado: o móvel carregado do pacote e o pedido da conta
 * (`texturas/desenhado/movel.ts`). O texto começa com `D|` e leva o quarto de volta
 * pintado (`q<k>`; a tela gira só o resto): nunca bate com a chave do Atual.
 */
export interface ChaveDesenhada {
  readonly texto: string
  readonly movel: MovelCarregado
  readonly pedido: Pedido
  readonly nivel: number
  readonly halo: HaloDoMovel
  /** A grade do mapa (px de mundo por casa): dela saem as casas do pedido e a resolução da imagem. */
  readonly grade: number
  /**
   * A sombra sai À PARTE, para a camada única das sombras (F3d). Não no tapete (fica no chão,
   * por baixo da camada) nem nos pratos (ficam por cima da mesa): neles ela vai na imagem.
   */
  readonly sombraAParte: boolean
}

/**
 * A chave Desenhada de uma PLANTA (sebe, jardineira e vaso; CONTRATO 9.5 e 9.6, F3d): o
 * plano sai da conta dela (`texturas/desenhado/trecho.ts`, `vaso.ts`). O texto começa com
 * `D|` como a do móvel e nunca bate com a do Atual.
 */
export interface ChaveDaPlanta {
  readonly texto: string
  readonly nivel: number
  readonly grade: number
  readonly casasW: number
  readonly casasH: number
  readonly naoGira: boolean
  readonly planejar: (pxPorCasa: number) => PlanoDaPlanta | null
}

const PLANTAS: ReadonlySet<string> = new Set(['sebe', 'jardineira', 'vaso'])

/** A sebe, a jardineira e o vaso: no Desenhado são trecho e carimbo de destino móvel, não móvel do pacote. */
function ehPlanta(tipo: string | undefined): boolean {
  return tipo !== undefined && PLANTAS.has(tipo)
}

/**
 * A chave Desenhada da planta, ou `'esperando'` (o pacote dela ainda chega: sai o Atual e o
 * dono repinta no aviso), ou `null` (fica o Atual). O vaso não leva o giro na chave, só a
 * forma (k = `varianteDoGiro`): a imagem não gira. A sebe e a jardineira levam o giro
 * inteiro (a imagem sai já na tela) e a sebe, a curva quantizada da cerca.
 */
export function chaveDaPlanta(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos', gradeDoMapa?: number): ChaveDaPlanta | 'esperando' | null {
  const tipo = prop.mobilia
  if (!ehPlanta(tipo) || vista === 'tres-quartos' || !desenhadoLigado() || !temTextura(tipo)) return null
  const grade = gradeDoMapa !== undefined && Number.isFinite(gradeDoMapa) && gradeDoMapa > 0 ? gradeDoMapa : GRADE_DE_REFERENCIA
  const material = materiaisDoMovel(prop, tipo)[0]
  const casasW = Math.max(PASSO_DAS_CASAS, prop.width / grade)
  const casasH = Math.max(PASSO_DAS_CASAS, prop.height / grade)
  const giroDoObjeto = Number.isFinite(prop.rotation) ? (prop.rotation ?? 0) : 0
  const nivel = nivelDeResolucao(cameraScale, rendererResolution)
  const base = ['D', `g${grade}`, tipo, material ?? '', passosNaChave(casasW), passosNaChave(casasH)]
  const comMaterial = material !== undefined ? { material } : {}
  if (tipo === 'vaso') {
    const vaso = pedirVasoDesenhado(tipo)
    if (vaso === null || vaso === 'esperando') return vaso
    const pedido = { casasW, casasH, giro: giroDoObjeto, ...comMaterial }
    return { texto: [...base, `k${varianteDoGiro(giroDoObjeto)}`].join('|'), nivel, grade, casasW, casasH, naoGira: true, planejar: (px) => planejarVaso(vaso, pedido, px) }
  }
  const trecho = pedirTrechoDesenhado(tipo)
  if (trecho === null || trecho === 'esperando') return trecho
  const giro = ((Math.round(giroDoObjeto) % 360) + 360) % 360
  const cerca = trecho.p.curva ? cercaEmCasas(prop, grade) : undefined
  if (trecho.p.curva && cerca === undefined) return null
  const pedido = { casasW, casasH, giro, ...(cerca !== undefined ? { cerca: cerca.geometria } : {}), ...comMaterial }
  return { texto: [...base, cerca?.chaveDaCurva ?? 'r', `g${giro}`].join('|'), nivel, grade, casasW, casasH, naoGira: false, planejar: (px) => planejarTrecho(trecho, pedido, px) }
}

/** A forma do objeto que escolhe a variante (`quando.forma`): a do painel, o tapete redondo, o tamanho do fogo. */
function formaDoPedido(prop: MovelParaImagem, tipo: string): string | undefined {
  if (tipo === 'tapete') return formaDoTapete(prop)
  if (tipo === 'fogo') return tamanhoDoFogo(prop.width, prop.height, CASA_DO_FOGO_PX) ?? undefined
  return prop.mobiliaForma
}

/** O texto da chave desenhada sem o nível. */
function textoDesenhado(prop: MovelParaImagem, pedido: Pedido, chaveDaCurva: string, giro: string, grade: number): string {
  const partes = ['D', `g${grade}`, prop.mobilia, pedido.vista, pedido.opcoes.join(','), pedido.forma ?? '', pedido.variacao ?? '', chaveDaCurva, passosNaChave(pedido.casasW), passosNaChave(pedido.casasH), giro]
  return partes.join('|')
}

/**
 * A chave Desenhada do móvel, ou `'esperando'` (as imagens do tipo ainda chegam: sai o
 * Atual e o dono repinta no aviso), ou `null` (o tipo não tem desenho, a vista é a 3/4, ou
 * o mapa não é Desenhado: fica o Atual, sem aviso).
 */
export function chaveDesenhada(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos', gradeDoMapa?: number): ChaveDesenhada | 'esperando' | null {
  const tipo = prop.mobilia
  if (vista === 'tres-quartos' || !desenhadoLigado() || !temTextura(tipo)) return null
  // As pontas, a cerca, o tapete e o centro fixo medem em casas DO MAPA (a grade 64 não é a 50).
  const grade = gradeDoMapa !== undefined && Number.isFinite(gradeDoMapa) && gradeDoMapa > 0 ? gradeDoMapa : GRADE_DE_REFERENCIA
  const lado = vistaDoMovel(prop)
  const movel = pedirMovelDesenhado(tipo, lado)
  if (movel === null || movel === 'esperando') return movel
  const opcoes = materiaisDoMovel(prop, tipo)
  const lugares = LUGARES_DE_MATERIAL[tipo].map((l) => l.id)
  // O pacote e o app têm de concordar nos lugares (a mesa de prova confere; aqui não confia).
  if (lugares.join(',') !== movel.p.lugares.join(',')) return null
  const giroDoObjeto = Number.isFinite(prop.rotation) ? (prop.rotation ?? 0) : 0
  const quartos = (((Math.round(giroDoObjeto / 90) % 4) + 4) % 4)
  const forma = formaDoPedido(prop, tipo)
  const base = {
    vista: lado,
    opcoes,
    tons: opcoes.map((_o, i) => tomDoLugar(opcoes, i, lugares)),
    casasW: Math.max(PASSO_DAS_CASAS, prop.width / grade),
    casasH: Math.max(PASSO_DAS_CASAS, prop.height / grade),
    giro: quartos * 90,
    ...(forma !== undefined ? { forma } : {}),
    ...(tipo === 'lapide' ? { variacao: varianteDaLapide(prop.id) } : {}),
  }
  // O halo do fogo aceso é só da lareira e da fornalha: o forno de pão não tem pacote Desenhado (não chega aqui).
  const halo = tipo === 'lampiao' ? 'lampiao' : (tipo === 'lareira' || tipo === 'fornalha') && prop.mobiliaForma !== 'apagado' ? tipo : null
  const nivel = nivelDeResolucao(cameraScale, rendererResolution)
  const sombraAParte = !ehMovelDoChao(tipo) && !ehMovelDeCimaDaMesa(tipo)
  // A cerca por peças (CONTRATO 10.12) é montada já no giro da tela, com os mourões do app.
  const cerca = movel.p.pecas !== undefined && tipo === 'cerca' ? cercaEmCasas(prop, grade) : undefined
  if (cerca !== undefined) {
    const giro = ((Math.round(giroDoObjeto) % 360) + 360) % 360
    const pedido: Pedido = { ...base, giro, cerca: cerca.geometria }
    return { texto: textoDesenhado(prop, pedido, cerca.chaveDaCurva, `g${giro}`, grade), movel, pedido, nivel, halo, grade, sombraAParte }
  }
  const pedido: Pedido = base
  return { texto: textoDesenhado(prop, pedido, 'r', `q${quartos}`, grade), movel, pedido, nivel, halo, grade, sombraAParte }
}

/** Os mourões e o arco da cerca do app em casas (a geometria não depende da escala), com a curva quantizada da chave. */
function cercaEmCasas(prop: MovelParaImagem, grade: number): { geometria: GeometriaDaCercaEmCasas; chaveDaCurva: string } | undefined {
  const { curva, chaveDaCurva } = curvaDaCerca(prop, grade)
  const g = geometriaDaCerca(prop.width, prop.height, curva)
  if (g === null) return undefined
  const k = 1 / grade
  const arco = g.arco === null ? null : { center: { x: g.arco.center.x * k, y: g.arco.center.y * k }, radius: g.arco.radius * k, startAngle: g.arco.startAngle, sweep: g.arco.sweep }
  return { geometria: { mouroes: g.mouroes.map((q) => ({ x: q.x * k, y: q.y * k })), arco }, chaveDaCurva }
}

/** O texto inteiro da chave desenhada (com o nível): o que o cache guarda. */
function textoDaChaveDesenhada(cd: Pick<ChaveDesenhada, 'texto' | 'nivel'>): string {
  return `${cd.texto}|${cd.nivel}`
}

/** O teto de bytes do aparelho: menor com dedo (celular, tablet). */
export function tetoDeBytesDoAparelho(): number {
  const toque = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  return toque ? TETO_NO_TOQUE : TETO_NO_COMPUTADOR
}

/** Um pedaço da imagem com textura própria: onde ele fica (px do protótipo) e o tamanho dele em pixels. */
export interface LadrilhoDaImagem {
  readonly textura: Texture
  readonly limites: LimitesDaImagem
}

/** A imagem de um móvel, pronta ou ainda na fila, e onde ela fica em px do protótipo. */
export interface ImagemDoMovel {
  /** A textura do primeiro ladrilho: a imagem inteira, no móvel que não é cortado. */
  readonly textura: Texture
  /** A imagem inteira (todos os ladrilhos juntos). */
  readonly limites: LimitesDaImagem
  /** Os pedaços a colar: um só (a imagem inteira) ou, na cerca longa, os ladrilhos que têm alguma coisa. */
  readonly ladrilhos: readonly LadrilhoDaImagem[]
  /** Pixels da imagem por px do protótipo. */
  readonly S: number
  /** A pegada (exata) em que a imagem foi desenhada. */
  readonly casasW: number
  readonly casasH: number
  readonly nivel: number
  readonly pronta: boolean
  /**
   * O giro que a imagem já traz pintado, em graus: a tela gira só `rotation - giroPintado`.
   * O Atual: o quarto de volta na placa de seta e nos móveis derivados (`giroDaImagem`); 0 no resto. O Desenhado: o quarto de volta
   * de todo móvel (CONTRATO 10.8, item 1); a cerca por peças, o giro inteiro.
   */
  readonly giroPintado: number
  /** O quarto de volta pintado é ímpar: o x da imagem corre na altura do objeto. */
  readonly trocaEixos: boolean
  /**
   * DESENHADO (F3d): a sombra À PARTE, a cobertura em branco pré-multiplicado, nos mesmos
   * limites do corpo. O palco a põe na camada única das sombras dos móveis (`drawProps.ts`),
   * a 0,25: duas sombras que se cruzam não escurecem em dobro. Ausente = a sombra está na
   * imagem (o Atual, o tapete, os pratos).
   */
  readonly sombra?: LadrilhoDaImagem
  /** O vaso (CONTRATO 9.4): a imagem nunca gira, em giro nenhum (a forma já vem do giro). */
  readonly naoGira?: boolean
}

/**
 * Onde colar a imagem (ou um ladrilho dela, `parte`), em px de mundo em volta
 * do centro do objeto: a pegada desenhada esticada até o tamanho dele.
 */
export function retanguloNoMundo(imagem: ImagemDoMovel, largura: number, altura: number, parte: LimitesDaImagem = imagem.limites): { x: number; y: number; w: number; h: number } {
  const kx = imagem.trocaEixos ? altura / (imagem.casasH * G) : largura / (imagem.casasW * G)
  const ky = imagem.trocaEixos ? largura / (imagem.casasW * G) : altura / (imagem.casasH * G)
  const { x0, y0, W, H } = parte
  return { x: x0 * kx, y: y0 * ky, w: (W / imagem.S) * kx, h: (H / imagem.S) * ky }
}

/** Um ladrilho em pixels da imagem inteira: o canto (múltiplo do lado máximo) e o tamanho. */
export interface CorteDaImagem {
  readonly i0: number
  readonly j0: number
  readonly W: number
  readonly H: number
}

/** O ladrilho em px do protótipo: os mesmos pontos de amostra da imagem inteira, a partir do canto dele. */
function limitesDoCorte(limites: LimitesDaImagem, corte: CorteDaImagem, S: number): LimitesDaImagem {
  if (corte.i0 === 0 && corte.j0 === 0 && corte.W === limites.W && corte.H === limites.H) return limites
  return { x0: limites.x0 + corte.i0 / S, y0: limites.y0 + corte.j0 / S, W: corte.W, H: corte.H }
}

/**
 * Corta a imagem em ladrilhos de até `LADO_MAXIMO_DA_IMAGEM`, com o canto em
 * múltiplo dele: o ruído de arredondamento (de 64 em 64 pixels) e os pontos
 * de amostra continuam os da imagem inteira, sem emenda.
 */
function cortarEmLadrilhos(limites: LimitesDaImagem): CorteDaImagem[] {
  const L = LADO_MAXIMO_DA_IMAGEM
  const cortes: CorteDaImagem[] = []
  for (let j0 = 0; j0 < limites.H; j0 += L) {
    for (let i0 = 0; i0 < limites.W; i0 += L) cortes.push({ i0, j0, W: Math.min(L, limites.W - i0), H: Math.min(L, limites.H - j0) })
  }
  return cortes
}

/** O passo extra quando o arredondamento dos limites ainda deixa a imagem acima do teto. */
const AJUSTE_DA_ESCALA = 0.99

/**
 * A escala e os ladrilhos de um tipo de comprimento livre (a cerca): a escala
 * do nível inteira enquanto a imagem couber em `PIXELS_MAXIMOS_EM_LADRILHOS`;
 * acima disso, cai o necessário.
 */
export function escalaEmLadrilhos(nivel: number, cena: Cena): { S: number; limites: LimitesDaImagem; cortes: CorteDaImagem[] } {
  let S = escalaDoNivel(nivel)
  let limites = limitesDaCena(cena, S)
  if (limites.W * limites.H > PIXELS_MAXIMOS_EM_LADRILHOS) {
    S *= Math.sqrt(PIXELS_MAXIMOS_EM_LADRILHOS / (limites.W * limites.H))
    limites = limitesDaCena(cena, S)
    while (limites.W * limites.H > PIXELS_MAXIMOS_EM_LADRILHOS) {
      S *= AJUSTE_DA_ESCALA
      limites = limitesDaCena(cena, S)
    }
  }
  return { S, limites, cortes: cortarEmLadrilhos(limites) }
}

/** A escala, a imagem inteira e os cortes de qualquer móvel: um corte só, fora a cerca. */
export function escalaECortes(tipo: string, nivel: number, cena: Cena): { S: number; limites: LimitesDaImagem; cortes: CorteDaImagem[] } {
  if (TIPOS_EM_LADRILHOS.has(tipo)) return escalaEmLadrilhos(nivel, cena)
  const { S, limites } = escalaELimites(nivel, cena)
  return { S, limites, cortes: [{ i0: 0, j0: 0, W: limites.W, H: limites.H }] }
}

interface Entrada extends ImagemDoMovel {
  readonly chave: string
  /** A cena adiada (`comecarDepois`) só ganha a imagem depois do preparo: até lá, nenhum ladrilho e limites vazios. */
  textura: Texture
  limites: LimitesDaImagem
  ladrilhos: readonly LadrilhoDaImagem[]
  S: number
  /** Bytes da imagem pronta (as duas cópias). */
  bytes: number
  /** Bytes do buffer de trabalho enquanto ela é pintada. */
  bytesDeTrabalho: number
  /** A cena adiada, antes de montada: os pixels que a imagem terá, pela pegada (para a prévia do nível 1). */
  pixelsPrevistos?: number
  readonly passos: Generator<void, void, void>
  pronta: boolean
  /** Começou a pintar: o buffer de trabalho existe. */
  emPintura: boolean
  /** Saiu do cache; a fila pula, e a textura é destruída quando nenhum dono a cola. */
  retirada: boolean
  destruida: boolean
  /** Quantos donos pediram esta imagem na última passada deles. */
  pedidos: number
  /** Quantos donos a colam agora (na última passada deles). */
  colagens: number
  /** Pedida fora de passada (teste, pré-carga): a fila não pula por falta de dono. */
  avulsa: boolean
}

/** O que um dono pediu e colou na última passada, e como chamá-lo para se repintar. */
interface Dono {
  readonly pedidas: ReadonlySet<Entrada>
  readonly coladas: ReadonlySet<Entrada>
  readonly repintar: () => void
}

interface PassadaAberta {
  readonly dono: object
  readonly pedidas: Set<Entrada>
  readonly coladas: Set<Entrada>
  readonly repintar: () => void
}

/** O que a silhueta precisa numa passada: a imagem pedida e a que dá para colar já (ela, pronta, ou a de outro nível). */
export interface ImagemParaDesenhar {
  readonly pedida: ImagemDoMovel
  readonly mostrar: ImagemDoMovel | null
}

export interface OpcoesDoRaster {
  readonly tetoDeBytes?: number
  /** Agenda a próxima fatia (padrão: `setTimeout(…, 0)`, que dá a vez ao navegador). */
  readonly agendar?: (fatia: () => void) => void
  readonly agora?: () => number
  readonly fatiaMs?: number
}

/** A escala da imagem no nível, menor se o móvel for tão grande que passaria do lado máximo. */
export function escalaELimites(nivel: number, cena: Cena): { S: number; limites: LimitesDaImagem } {
  let S = escalaDoNivel(nivel)
  let limites = limitesDaCena(cena, S)
  const maior = Math.max(limites.W, limites.H)
  if (maior > LADO_MAXIMO_DA_IMAGEM) {
    // A conta dos limites arredonda para cima: um pixel de folga garante o lado máximo.
    S *= (LADO_MAXIMO_DA_IMAGEM - 1) / maior
    limites = limitesDaCena(cena, S)
  }
  return { S, limites }
}

/** Pinta os ladrilhos um depois do outro, uma linha por passo (a textura sobe só no fim de todos). */
function* pintarLadrilhosEmPassos(cena: Cena, S: number, pedacos: readonly { limites: LimitesDaImagem; pixels: Uint8ClampedArray }[]): Generator<void, void, void> {
  for (const p of pedacos) yield* pintarCenaEmPassos(cena, S, p.limites, p.pixels, true)
}

/** A imagem de uma cena montada: a escala, os ladrilhos (texturas ainda transparentes), os pixels de cada um e os bytes. */
function imagemDaCena(chave: ChaveDoMovel, cena: Cena): {
  S: number
  limites: LimitesDaImagem
  ladrilhos: LadrilhoDaImagem[]
  pedacos: { limites: LimitesDaImagem; pixels: Uint8ClampedArray }[]
  bytes: number
  bytesDeTrabalho: number
} {
  const { S, limites, cortes } = escalaECortes(chave.desenho.tipo, chave.nivel, cena)
  const pedacos = cortes.map((corte) => {
    const parte = limitesDoCorte(limites, corte, S)
    const pixels = new Uint8ClampedArray(parte.W * parte.H * BYTES_POR_PIXEL)
    // Bytes já multiplicados pelo alfa (a pintura compõe assim): a placa não multiplica de novo.
    const source = new BufferImageSource({ resource: pixels, width: parte.W, height: parte.H, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' })
    return { textura: new Texture({ source }), limites: parte, pixels }
  })
  return {
    S,
    limites,
    ladrilhos: pedacos.map(({ textura, limites: parte }) => ({ textura, limites: parte })),
    pedacos,
    bytes: pedacos.reduce((soma, p) => soma + p.pixels.byteLength, 0) * COPIAS_DA_IMAGEM,
    // Um ladrilho por vez: o buffer de trabalho é o do maior.
    bytesDeTrabalho: Math.max(...pedacos.map((p) => p.limites.W * p.limites.H)) * BYTES_DE_TRABALHO_POR_PIXEL,
  }
}

/**
 * Caça 12/11 (O5): acima disto (pixels da imagem pedida, somados os ladrilhos), o móvel sem imagem nenhuma pronta
 * pinta antes o nível 1 e afia depois. A torre de pedra 3 x 3 de perto (nível 3, 3/4, grade 64) tem ~654 mil e levava
 * 1,3 s para aparecer; a prévia dela tem 1/9 disso. Barril, mesa e poço ficam abaixo: não pintam duas vezes.
 */
export const PIXELS_PARA_PREVIA = 250_000

function pixelsDaImagem(e: Pick<Entrada, 'ladrilhos' | 'pixelsPrevistos'>): number {
  if (e.ladrilhos.length === 0) return e.pixelsPrevistos ?? 0
  let soma = 0
  for (const l of e.ladrilhos) soma += l.limites.W * l.limites.H
  return soma
}

/** Os outros níveis, do mais perto para o mais longe (o de cima primeiro no empate: mais nítido). */
function niveisVizinhos(nivel: number): number[] {
  const vizinhos: number[] = []
  for (let d = 1; d < NIVEL_MAXIMO; d += 1) {
    if (nivel + d <= NIVEL_MAXIMO) vizinhos.push(nivel + d)
    if (nivel - d >= 1) vizinhos.push(nivel - d)
  }
  return vizinhos
}

export class RasterDosMoveis {
  /** Imagens começadas (cada uma é gerada uma vez só enquanto estiver no cache). */
  geradas = 0
  /** Imagens que terminaram de gerar. */
  prontas = 0
  /** Texturas destruídas (saíram do cache e ninguém mais as cola). */
  destruidas = 0
  /** Imagens que a fila pulou porque nenhum dono as pediu na última passada. */
  puladas = 0
  private bytesNoCache = 0
  private readonly cache = new Map<string, Entrada>()
  private readonly fila: Entrada[] = []
  private readonly donos = new Map<object, Dono>()
  /** A entrada de cada imagem devolvida (a imagem É a entrada, vista só pelo lado público). */
  private readonly entradas = new WeakMap<ImagemDoMovel, Entrada>()
  private aberta: PassadaAberta | null = null
  /** DESENHADO: os donos que pintaram o Atual enquanto as imagens de um tipo chegavam. */
  private readonly esperandoODesenhado = new Map<object, () => void>()
  /** DESENHADO: as chaves cuja conta não tem a forma (ou não cabe): ficam no Atual sem tentar de novo. */
  private readonly semPlano = new Set<string>()
  private bombaAgendada = false
  private readonly tetoDeBytes: number
  private readonly agendar: (fatia: () => void) => void
  private readonly agora: () => number
  private readonly fatiaMs: number

  constructor(opcoes: OpcoesDoRaster = {}) {
    this.tetoDeBytes = opcoes.tetoDeBytes ?? tetoDeBytesDoAparelho()
    this.agendar = opcoes.agendar ?? ((fatia) => setTimeout(fatia, 0))
    this.agora = opcoes.agora ?? (() => performance.now())
    this.fatiaMs = opcoes.fatiaMs ?? FATIA_DO_LADRILHO_MS
    // O raster vive a sessão inteira (um por janela): a assinatura não precisa sair.
    assinarMoveisDesenhados(() => this.repintarQuemEsperava())
  }

  get bytes(): number {
    return this.bytesNoCache
  }

  get teto(): number {
    return this.tetoDeBytes
  }

  /** Tem a imagem desta chave guardada? (Não mexe na ordem do LRU.) */
  guardada(chave: string): boolean {
    return this.cache.has(chave)
  }

  /** Quantas imagens esperam na fila (a que está sendo pintada conta). */
  get naFila(): number {
    return this.fila.length
  }

  /**
   * Abre a passada de um dono (o `Graphics` que vai se pintar). Tudo o que ele
   * pedir e colar até `fecharPassada` substitui o da passada anterior dele.
   * `repintar` é chamado quando uma imagem que ele pediu fica pronta.
   */
  abrirPassada(dono: object, repintar: () => void): void {
    if (this.aberta !== null) this.fecharPassada()
    this.aberta = { dono, pedidas: new Set(), coladas: new Set(), repintar }
  }

  /** Fecha a passada aberta: acerta as contagens e destrói o que saiu do cache e ninguém mais cola. */
  fecharPassada(): void {
    const aberta = this.aberta
    if (aberta === null) return
    this.aberta = null
    const antes = this.donos.get(aberta.dono)
    this.trocarContagens(antes?.pedidas, aberta.pedidas, 'pedidos')
    this.trocarContagens(antes?.coladas, aberta.coladas, 'colagens')
    if (aberta.pedidas.size === 0 && aberta.coladas.size === 0) this.donos.delete(aberta.dono)
    else this.donos.set(aberta.dono, { pedidas: aberta.pedidas, coladas: aberta.coladas, repintar: aberta.repintar })
  }

  /** O dono sumiu (o `Graphics` foi destruído): o que ele pedia e colava deixa de contar. */
  soltarDono(dono: object): void {
    if (this.aberta?.dono === dono) this.aberta = null
    this.esperandoODesenhado.delete(dono)
    const antes = this.donos.get(dono)
    if (antes === undefined) return
    this.donos.delete(dono)
    this.trocarContagens(antes.pedidas, new Set(), 'pedidos')
    this.trocarContagens(antes.coladas, new Set(), 'colagens')
  }

  private trocarContagens(antes: ReadonlySet<Entrada> | undefined, depois: ReadonlySet<Entrada>, campo: 'pedidos' | 'colagens'): void {
    for (const e of depois) if (antes === undefined || !antes.has(e)) e[campo] += 1
    if (antes === undefined) return
    for (const e of antes) {
      if (depois.has(e)) continue
      e[campo] -= 1
      if (campo === 'colagens' && e.colagens === 0 && e.retirada) this.destruir(e)
    }
  }

  /**
   * A imagem do móvel nesta câmera: a guardada, ou uma nova, transparente,
   * que entra na fila. `null` = o tipo ainda não tem desenho com textura.
   */
  imagemDoMovel(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos'): ImagemDoMovel | null {
    const chave = chaveDoMovel(prop, cameraScale, rendererResolution, vista)
    if (chave === null) return null
    return this.pedir(chave)
  }

  /**
   * A imagem pedida e a que dá para colar já: ela mesma se pronta; senão a
   * pronta de outro nível do mesmo desenho (a troca de zoom não volta ao
   * desenho de linhas); senão nenhuma.
   */
  imagemParaDesenhar(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos', gradeDoMapa?: number, parte?: ParteDoMovel): ImagemParaDesenhar | null {
    // A parte do móvel que mexe (I0-e) só existe no Atual: o Desenhado não tem as peças separadas.
    const desenhada = parte !== undefined ? null : ehPlanta(prop.mobilia) ? chaveDaPlanta(prop, cameraScale, rendererResolution, vista, gradeDoMapa) : chaveDesenhada(prop, cameraScale, rendererResolution, vista, gradeDoMapa)
    if (desenhada === 'esperando' && this.aberta !== null) this.esperandoODesenhado.set(this.aberta.dono, this.aberta.repintar)
    if (desenhada !== null && desenhada !== 'esperando') {
      const pronta = this.imagemDesenhada(desenhada, prop, cameraScale, rendererResolution, vista)
      if (pronta !== null) return pronta
    }
    const chave = chaveDoMovel(prop, cameraScale, rendererResolution, vista, parte)
    if (chave === null) return null
    const pedida = this.pedir(chave)
    if (pedida.pronta) return { pedida, mostrar: pedida }
    for (const nivel of niveisVizinhos(chave.nivel)) {
      const vizinha = this.cache.get(textoDaChave({ ...chave, nivel }))
      if (vizinha !== undefined && vizinha.pronta) {
        this.tocar(vizinha)
        return { pedida, mostrar: vizinha }
      }
    }
    this.pedirPrevia(chave, pedida)
    return { pedida, mostrar: null }
  }

  /**
   * Caça 12/11 (O5): nenhum nível pronto e a imagem pedida é grande. O nível 1 do mesmo móvel entra na fila logo
   * antes da pedida e conta como pedido deste dono: quando ele fica pronto, o dono se repinta e cola o nível 1 (a
   * mesma imagem, menos nítida) até a pedida chegar. A ordem das outras imagens na fila não muda.
   */
  private pedirPrevia(chave: ChaveDoMovel, pedida: Entrada): void {
    if (chave.nivel <= 1 || pedida.emPintura || pedida.retirada || pixelsDaImagem(pedida) <= PIXELS_PARA_PREVIA) return
    const previa = this.pedir({ ...chave, nivel: 1 })
    if (previa.pronta || previa.emPintura || previa.retirada) return
    const naFilaPrevia = this.fila.indexOf(previa)
    const naFilaPedida = this.fila.indexOf(pedida)
    if (naFilaPedida < 0 || (naFilaPrevia >= 0 && naFilaPrevia < naFilaPedida)) return
    if (naFilaPrevia >= 0) this.fila.splice(naFilaPrevia, 1)
    this.fila.splice(this.fila.indexOf(pedida), 0, previa)
  }

  /**
   * DESENHADO: a imagem pedida e a que dá para colar já: ela, a pronta de outro nível,
   * ou a do Atual do mesmo móvel (já guardada) enquanto a Desenhada pinta. `null` = a
   * conta não tem a forma pedida: fica o Atual.
   */
  private imagemDesenhada(cd: ChaveDesenhada | ChaveDaPlanta, prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos'): ImagemParaDesenhar | null {
    const texto = textoDaChaveDesenhada(cd)
    if (this.semPlano.has(texto)) return null
    const pedida = this.cache.get(texto) ?? this.comecarDesenhado(texto, cd)
    if (pedida === null) return null
    this.tocar(pedida)
    if (this.aberta !== null) this.aberta.pedidas.add(pedida)
    else pedida.avulsa = true
    if (pedida.pronta) return { pedida, mostrar: pedida }
    for (const nivel of niveisVizinhos(cd.nivel)) {
      const vizinha = this.cache.get(textoDaChaveDesenhada({ texto: cd.texto, nivel }))
      if (vizinha !== undefined && vizinha.pronta) {
        this.tocar(vizinha)
        return { pedida, mostrar: vizinha }
      }
    }
    const atual = chaveDoMovel(prop, cameraScale, rendererResolution, vista)
    if (atual !== null) {
      for (const nivel of [atual.nivel, ...niveisVizinhos(atual.nivel)]) {
        const doAtual = this.cache.get(textoDaChave({ ...atual, nivel }))
        if (doAtual !== undefined && doAtual.pronta) {
          this.tocar(doAtual)
          return { pedida, mostrar: doAtual }
        }
      }
    }
    return { pedida, mostrar: null }
  }

  /**
   * A imagem Desenhada nova, transparente, na fila. A escala é a do nível (o nível 1 = 50
   * px por casa, um pixel por px de mundo), menor se a camada passaria do lado máximo.
   */
  private comecarDesenhado(texto: string, cd: ChaveDesenhada | ChaveDaPlanta): Entrada | null {
    if ('planejar' in cd) return this.comecarPlanta(texto, cd)
    const S0 = escalaDoNivel(cd.nivel)
    // O nível conta px de tela por 50 px de mundo; numa grade maior a casa ocupa mais tela.
    const pxDoNivel = S0 * G * (cd.grade / GRADE_DE_REFERENCIA)
    const raioDoHalo = cd.halo === 'lampiao' ? raioDoHaloDoLampiao(cd.pedido.casasW, cd.pedido.casasH, pxDoNivel) + 1 : 0
    let plano = planejarMovel(cd.movel, cd.pedido, pxDoNivel, raioDoHalo)
    if (plano !== null && Math.max(plano.W, plano.H) > LADO_MAXIMO_DA_IMAGEM) {
      const px = (pxDoNivel * (LADO_MAXIMO_DA_IMAGEM - 8)) / Math.max(plano.W, plano.H)
      plano = planejarMovel(cd.movel, cd.pedido, px, cd.halo === 'lampiao' ? raioDoHaloDoLampiao(cd.pedido.casasW, cd.pedido.casasH, px) + 1 : 0)
    }
    if (plano === null || Math.max(plano.W, plano.H) > LADO_MAXIMO_DA_IMAGEM) {
      this.semPlano.add(texto)
      return null
    }
    const halo = cd.halo
    return this.registrarDesenhada(texto, cd.nivel, cd.pedido.casasW, cd.pedido.casasH, plano, {
      trocaEixos: plano.cerca === undefined && (plano.giroPintado / 90) % 2 === 1,
      naoGira: false,
      comSombra: cd.sombraAParte,
      passos: (pixels, sombra) => pintarMovelDesenhado(plano, halo, pixels, sombra ?? undefined),
    })
  }

  /**
   * A PLANTA Desenhada nova (sebe, jardineira, vaso; F3d), na fila: a conta dela
   * (`texturas/desenhado/trecho.ts`, `vaso.ts`) no nível pedido, menor se passaria do lado máximo.
   */
  private comecarPlanta(texto: string, cd: ChaveDaPlanta): Entrada | null {
    const pxDoNivel = escalaDoNivel(cd.nivel) * G * (cd.grade / GRADE_DE_REFERENCIA)
    let plano = cd.planejar(pxDoNivel)
    if (plano !== null && Math.max(plano.W, plano.H) > LADO_MAXIMO_DA_IMAGEM) plano = cd.planejar((pxDoNivel * (LADO_MAXIMO_DA_IMAGEM - 8)) / Math.max(plano.W, plano.H))
    if (plano === null || Math.max(plano.W, plano.H) > LADO_MAXIMO_DA_IMAGEM) {
      this.semPlano.add(texto)
      return null
    }
    const pintar = plano.pintar
    return this.registrarDesenhada(texto, cd.nivel, cd.casasW, cd.casasH, plano, {
      trocaEixos: false,
      naoGira: cd.naoGira,
      comSombra: true,
      passos: (pixels, sombra) => pintar(pixels, sombra ?? new Uint8ClampedArray(pixels.length)),
    })
  }

  /** A entrada Desenhada (móvel ou planta): o corpo e, com `comSombra`, a textura da sombra à parte. */
  private registrarDesenhada(
    texto: string,
    nivel: number,
    casasW: number,
    casasH: number,
    plano: Pick<PlanoDaPlanta, 'W' | 'H' | 'cx' | 'cy' | 'pxPorCasa' | 'giroPintado'>,
    como: { trocaEixos: boolean; naoGira: boolean; comSombra: boolean; passos: (pixels: Uint8ClampedArray, sombra: Uint8ClampedArray | null) => Generator<void, void, void> },
  ): Entrada {
    const S = plano.pxPorCasa / G
    const novaTextura = (bytes: Uint8ClampedArray): Texture =>
      new Texture({ source: new BufferImageSource({ resource: bytes, width: plano.W, height: plano.H, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) })
    const pixels = new Uint8ClampedArray(plano.W * plano.H * BYTES_POR_PIXEL)
    const textura = novaTextura(pixels)
    const limites: LimitesDaImagem = { x0: -plano.cx / S, y0: -plano.cy / S, W: plano.W, H: plano.H }
    const sombraPx = como.comSombra ? new Uint8ClampedArray(pixels.length) : null
    const sombra = sombraPx === null ? undefined : { textura: novaTextura(sombraPx), limites }
    const entrada: Entrada = {
      chave: texto,
      textura,
      ladrilhos: [{ textura, limites }],
      limites,
      S,
      casasW,
      casasH,
      nivel,
      giroPintado: plano.giroPintado,
      trocaEixos: como.trocaEixos,
      ...(sombra !== undefined ? { sombra } : {}),
      ...(como.naoGira ? { naoGira: true } : {}),
      bytes: (pixels.byteLength + (sombraPx?.byteLength ?? 0)) * COPIAS_DA_IMAGEM,
      bytesDeTrabalho: plano.W * plano.H * BYTES_DE_TRABALHO_DO_DESENHADO,
      passos: como.passos(pixels, sombraPx),
      pronta: false,
      emPintura: false,
      retirada: false,
      destruida: false,
      pedidos: 0,
      colagens: 0,
      avulsa: false,
    }
    this.geradas += 1
    this.entradas.set(entrada, entrada)
    this.cache.set(texto, entrada)
    this.bytesNoCache += entrada.bytes
    this.podar(entrada)
    this.fila.push(entrada)
    this.agendarBomba()
    return entrada
  }

  /** As imagens de um tipo Desenhado chegaram: quem pintou o Atual esperando por elas repinta. */
  private repintarQuemEsperava(): void {
    const repinturas = [...this.esperandoODesenhado.values()]
    this.esperandoODesenhado.clear()
    for (const repintar of repinturas) repintar()
  }

  /** O dono da passada aberta colou esta imagem: ela não é destruída enquanto ele a colar. */
  marcarColada(imagem: ImagemDoMovel): void {
    const entrada = this.entradas.get(imagem)
    if (entrada !== undefined && !entrada.destruida) this.aberta?.coladas.add(entrada)
  }

  private pedir(chave: ChaveDoMovel): Entrada {
    const texto = textoDaChave(chave)
    const entrada = this.cache.get(texto) ?? this.comecar(texto, chave)
    this.tocar(entrada)
    if (this.aberta !== null) this.aberta.pedidas.add(entrada)
    else entrada.avulsa = true
    return entrada
  }

  /** Usada agora: vai para o fim da fila do LRU. */
  private tocar(entrada: Entrada): void {
    this.cache.delete(entrada.chave)
    this.cache.set(entrada.chave, entrada)
  }

  private comecar(texto: string, chave: ChaveDoMovel): Entrada {
    const preparo = preparoDaCena(chave.desenho)
    if (preparo !== null) return this.comecarDepois(texto, chave, preparo)
    const cena = montarCena(chave.desenho)
    const imagem = imagemDaCena(chave, cena)
    const entrada: Entrada = {
      chave: texto,
      textura: imagem.ladrilhos[0].textura,
      ladrilhos: imagem.ladrilhos,
      limites: imagem.limites,
      S: imagem.S,
      ...this.pegadaDaChave(chave),
      bytes: imagem.bytes,
      bytesDeTrabalho: imagem.bytesDeTrabalho,
      passos: pintarLadrilhosEmPassos(cena, imagem.S, imagem.pedacos),
      pronta: false,
      emPintura: false,
      retirada: false,
      destruida: false,
      pedidos: 0,
      colagens: 0,
      avulsa: false,
    }
    return this.registrar(texto, entrada)
  }

  /** O que a imagem guarda da chave: a pegada, o nível e o giro pintado. */
  private pegadaDaChave(chave: ChaveDoMovel): Pick<Entrada, 'casasW' | 'casasH' | 'nivel' | 'giroPintado' | 'trocaEixos'> {
    return {
      casasW: chave.desenho.casasW,
      casasH: chave.desenho.casasH,
      nivel: chave.nivel,
      giroPintado: chave.desenho.giro ?? 0,
      // Quarto ímpar pintado: o x da imagem corre na altura do objeto (o mesmo do Desenhado).
      trocaEixos: ((chave.desenho.giro ?? 0) / 90) % 2 === 1,
    }
  }

  /**
   * A cena com PREPARO (a montanha): a entrada entra na fila sem imagem (nenhum ladrilho, nenhum byte) e os passos
   * dela são o preparo, a cena montada com o que ele guardou e a pintura. Assim o pedido (a passada de desenho, ao
   * abrir o mapa ou ao pôr a peça) não monta relevo nenhum, e a conta cara anda nas fatias de 8 ms da fila.
   */
  private comecarDepois(texto: string, chave: ChaveDoMovel, preparo: Generator<void, void, void>): Entrada {
    const S = escalaDoNivel(chave.nivel)
    const ladoPrevisto = (casas: number): number => Math.min(LADO_MAXIMO_DA_IMAGEM, Math.ceil(casas * G * S))
    const dona: { entrada: Entrada | null } = { entrada: null }
    const entrada: Entrada = {
      chave: texto,
      textura: Texture.EMPTY,
      ladrilhos: [],
      limites: { x0: 0, y0: 0, W: 0, H: 0 },
      S,
      ...this.pegadaDaChave(chave),
      bytes: 0,
      bytesDeTrabalho: 0,
      pixelsPrevistos: ladoPrevisto(chave.desenho.casasW) * ladoPrevisto(chave.desenho.casasH),
      passos: this.prepararEPintar(dona, chave, preparo),
      pronta: false,
      emPintura: false,
      retirada: false,
      destruida: false,
      pedidos: 0,
      colagens: 0,
      avulsa: false,
    }
    dona.entrada = entrada
    return this.registrar(texto, entrada)
  }

  /** Os passos da cena adiada: o preparo, a imagem (as contas de bytes passam a valer) e a pintura. */
  private *prepararEPintar(dona: { entrada: Entrada | null }, chave: ChaveDoMovel, preparo: Generator<void, void, void>): Generator<void, void, void> {
    yield* preparo
    const entrada = dona.entrada
    if (entrada === null) return
    const cena = montarCena(chave.desenho)
    const imagem = imagemDaCena(chave, cena)
    // A fila só anda com a entrada em pintura (o buffer de trabalho já conta): troca o zero pelo de verdade.
    this.bytesNoCache += imagem.bytes - entrada.bytes
    if (entrada.emPintura) this.bytesNoCache += imagem.bytesDeTrabalho - entrada.bytesDeTrabalho
    entrada.textura = imagem.ladrilhos[0].textura
    entrada.ladrilhos = imagem.ladrilhos
    entrada.limites = imagem.limites
    entrada.S = imagem.S
    entrada.bytes = imagem.bytes
    entrada.bytesDeTrabalho = imagem.bytesDeTrabalho
    entrada.pixelsPrevistos = undefined
    this.podar(entrada)
    yield
    yield* pintarLadrilhosEmPassos(cena, imagem.S, imagem.pedacos)
  }

  private registrar(texto: string, entrada: Entrada): Entrada {
    this.geradas += 1
    this.entradas.set(entrada, entrada)
    this.cache.set(texto, entrada)
    this.bytesNoCache += entrada.bytes
    this.podar(entrada)
    this.fila.push(entrada)
    this.agendarBomba()
    return entrada
  }

  /**
   * Em uso agora: algum dono a pediu na última passada, ou a passada aberta já
   * a pediu ou colou. Só colada (a imagem de outro nível no lugar da pedida,
   * enquanto ela não fica pronta) pode sair do cache; a textura espera o dono
   * se repintar sem ela para ser destruída.
   */
  private emUso(e: Entrada): boolean {
    if (e.pedidos > 0) return true
    return this.aberta !== null && (this.aberta.pedidas.has(e) || this.aberta.coladas.has(e))
  }

  /**
   * Tira as mais antigas até caber no teto. Fica a que acabou de entrar
   * (`poupar`, mesmo sozinha acima dele), a que está sendo pintada e a que
   * está em uso; sai a pronta (ou a que nem começou e ninguém pede).
   */
  private podar(poupar: Entrada): void {
    if (this.bytesNoCache <= this.tetoDeBytes) return
    for (const e of [...this.cache.values()]) {
      if (this.bytesNoCache <= this.tetoDeBytes) return
      if (e === poupar || e.emPintura || this.emUso(e)) continue
      this.retirar(e)
    }
  }

  private retirar(e: Entrada): void {
    if (e.retirada) return
    e.retirada = true
    this.cache.delete(e.chave)
    this.bytesNoCache -= e.bytes
    if (e.emPintura) {
      e.emPintura = false
      this.bytesNoCache -= e.bytesDeTrabalho
    }
    if (e.colagens === 0) this.destruir(e)
  }

  private destruir(e: Entrada): void {
    if (e.destruida) return
    e.destruida = true
    this.destruidas += 1
    for (const l of e.ladrilhos) l.textura.destroy(true)
    e.sombra?.textura.destroy(true)
  }

  private agendarBomba(): void {
    if (this.bombaAgendada) return
    this.bombaAgendada = true
    this.agendar(() => this.bombear())
  }

  /** Ninguém quer mais: nenhum dono a pediu na última passada (e não foi pedida avulsa). */
  private abandonada(e: Entrada): boolean {
    return !e.avulsa && !this.emUso(e)
  }

  /**
   * Uma fatia: anda as imagens da fila, uma linha por vez, até passar de
   * `fatiaMs` (ao menos uma linha por fatia, para a fila sempre andar). Pula a
   * que saiu do cache e a que nenhum dono pediu na última passada; no fim
   * chama para se repintar os donos que pediram as que ficaram prontas.
   */
  private bombear(): void {
    this.bombaAgendada = false
    const inicio = this.agora()
    let primeira = true
    const aRepintar = new Set<Dono>()
    while (this.fila.length > 0) {
      if (!primeira && this.agora() - inicio >= this.fatiaMs) break
      primeira = false
      const entrada = this.fila[0]
      if (entrada.retirada || this.abandonada(entrada)) {
        this.fila.shift()
        if (!entrada.retirada) {
          this.puladas += 1
          this.retirar(entrada)
        }
        continue
      }
      if (!entrada.emPintura) {
        entrada.emPintura = true
        this.bytesNoCache += entrada.bytesDeTrabalho
      }
      let passo = entrada.passos.next()
      while (passo.done !== true && this.agora() - inicio < this.fatiaMs) passo = entrada.passos.next()
      if (passo.done !== true) break
      this.fila.shift()
      entrada.emPintura = false
      this.bytesNoCache -= entrada.bytesDeTrabalho
      entrada.pronta = true
      this.prontas += 1
      for (const l of entrada.ladrilhos) l.textura.source.update()
      entrada.sombra?.textura.source.update()
      for (const dono of this.donos.values()) if (dono.pedidas.has(entrada)) aRepintar.add(dono)
    }
    if (this.fila.length > 0) this.agendarBomba()
    for (const dono of aRepintar) dono.repintar()
  }
}

let padrao: RasterDosMoveis | null = null

/** O raster da sessão (criado na primeira imagem pedida). */
export function rasterDosMoveis(): RasterDosMoveis {
  padrao ??= new RasterDosMoveis()
  return padrao
}

/** Troca o raster da sessão num teste (fila controlada, teto pequeno); `null` volta ao padrão. */
export function trocarRasterNoTeste(raster: RasterDosMoveis | null): void {
  padrao = raster
}

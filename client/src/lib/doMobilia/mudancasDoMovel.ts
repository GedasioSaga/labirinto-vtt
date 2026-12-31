import type { LuminosoDoObjeto } from '../../types/mapa/objetos'
import type { DesgasteDoObjeto, FogoDoMovel, FormaDoTapete, FormaDosPratos, Prop, TipoMobilia, VistaMobilia } from '../../types/map'
import { comMudancaNaForma, mostraImagemNoDirigivel, type FormaDoDirigivel } from '../mobilia/dirigivel'
import { temQuatroCores } from '../mobilia/doMovelDaArteNova/ids'
import { ehPecaNova } from '../mobilia/pecasNovas'
import { ofereceDesenhoEmLinhas } from '../mobilia/desenhoDoMovel'
import { nasceOculto } from '../mobilia/doMovelDaArteNova/moveis'
import { ehMovelQueAcende } from '../mobilia/fogoDeCasa'
import { CASAS_DA_FORMA_DA_PILHA, ehMovelDePilha, formaDaPilha, formaDoMovelDePilha, normalizarFormaDaPilha, type FormaDaPilha } from '../mobilia/pilhas'
import {
  aguaDoChafariz,
  ehChafariz,
  formaDoChafariz,
  gravarFormaDoChafariz,
  type AguaDoChafariz,
  type FormaDoChafariz,
} from '../mobilia/chafariz'
import { ehMovelDeVento, formaDoMoinho, gravarFormaDoVento, ventoDoMovel, type FormaDoMoinho, type VentoDoMovel } from '../mobilia/cataVento'
import { ehPonte, gravarFormaDaPonte, type FormaDaPonte } from '../mobilia/ponte'
import { ehCova, gravarFormaDaCova, type FormaDaCova } from '../mobilia/cova'
import { ehMontanha, gravarNeveDaMontanha, type NeveDaMontanha } from '../mobilia/montanha'
import {
  aceitaImagemDoMestre,
  ehPintura,
  gravarOpcoesDaPintura,
  MEDIDAS_DO_TAMANHO,
  mesmaImagemDaPintura,
  normalizarImagemDaPintura,
  opcoesDaPintura,
  VERSAO_IMAGEM_SUA,
  type ImagemDaPintura,
  type MolduraDaPintura,
  type TamanhoDaPintura,
} from '../mobilia/pintura'
import { ehObjetoTracado } from '../mobilia/fio'
import { comDetector, detectorEmVigor, lerDetector, type MudancaDoDetector } from '../mobilia/detector'
import { comRelogioECorridaLidos, comRelogioECorridaMudados, lerRelogio, type MudancaDaCorrida } from '../mobilia/relogioECorrida'
import { comEfeitos, efeitosComAMudanca, lerEfeitos, type MudancaDosEfeitos } from '../mobilia/efeitosDaPeca'
import { comLuminoso, lerLuminoso, luminosoEmVigor } from '../mobilia/luminosos'
import { comLuzDaPeca, lerLuzDaPeca, type MudancaDaLuz } from '../mobilia/luzDaPeca'
import { pecaQueAbre } from '../../regras/abreEFecha/tabela'
import { lerTracadoDoMuro } from '../mobilia/muroDeFogo'
import { normalizarVersaoDoMovel, versoesDoMovel } from '../mobilia/versoes'
import { comPegadaDaVersao, pegadaDeFabrica } from './tamanhoDaVersao'
import {
  tamanhoPadrao,
  normalizarFormaDoMovel,
  comFormaGravada,
  comDesenhoGravado,
  ehTipoMobilia,
  aceitaVista,
  normalizarFormaDoTapete,
  formaDoTapete,
  normalizarVistaDoMovel,
  vistaDoMovel,
  normalizarDesenhoDoMovel,
  normalizarTresQuartosDoMovel,
  comTresQuartosGravado,
  ehCama,
  normalizarCurvaDaCerca,
  comCurvaGravada,
  ehMovelDoChao,
  ehMovelQueBarra,
  nasceBarrando,
  nasceSoltoPorEscolha,
} from './catalogo'


/*
 * MUDANÇAS DO MÓVEL (saíram de `lib/mobilia.ts` na Fase 3 da arrumação): a
 * troca de tipo, de vista, de forma e de cada opção do móvel, as cores, a
 * aparência, e a leitura do arquivo e o recorte do jogador. `mobilia.ts`
 * continua exportando tudo o que exportava daqui.
 */

/** `prop` com a vista na forma que o mapa guarda: o campo só existe quando é `'lado'`. */
function comVistaGravada(prop: Prop, vista: 'lado' | undefined): Prop {
  const { mobiliaVista: _vista, ...semVista } = prop
  return vista === undefined ? semVista : { ...semVista, mobiliaVista: vista }
}

/**
 * "Barra a passagem" no tipo novo: a escolha do mestre vai junto; sem ela, o móvel fica como o tipo nasce. O `false` da
 * carroça nova é de nascença, não escolha: virando torre, ela barra.
 */
function comAPassagemDoTipoNovo(movel: Prop, tipoDeAntes: TipoMobilia | undefined, tipo: TipoMobilia): Prop {
  const { barraPassagem: antes, ...resto } = movel
  const deNascenca = antes === false && nasceSoltoPorEscolha(tipoDeAntes)
  const barra = antes === undefined || deNascenca ? nasceBarrando(tipo) : antes
  return ehMovelDoChao(tipo) || barra === ehMovelQueBarra(tipo) ? resto : { ...resto, barraPassagem: barra }
}

/** A peça que nasce com o Oculto ligado também nasce assim pela troca de tipo. Sair dela não desliga nada: quem revela é o mestre. */
function comOOcultoDoTipoNovo(movel: Prop, tipoDeAntes: TipoMobilia | undefined, tipo: TipoMobilia): Prop {
  return nasceOculto(tipo) && !nasceOculto(tipoDeAntes) ? { ...movel, secret: true } : movel
}

/**
 * O "Tipo" do painel: o mesmo móvel com outro tipo. Centro, giro, camada,
 * trava, ocultos (`comOOcultoDoTipoNovo`), piso, rótulo e aparência ficam; o tamanho vai para o padrão
 * do tipo novo, na versão em que ele abre (o da mesa não serve para o barril).
 * `x`/`y` são o centro, então o tamanho novo não tira o móvel do lugar. A vista
 * de lado fica só se o tipo novo também tem vista (com o tamanho de lado dele);
 * num tipo sem vista, some.
 * Na PEÇA NOVA (MT4) o "Preencher" desligado não vai junto: ela sai sempre com
 * textura e o painel dela não tem como religá-lo.
 */
export function movelComOutroTipo(prop: Prop, tipo: TipoMobilia, grade: number): Prop {
  const vista = normalizarVistaDoMovel(tipo, prop.mobiliaVista)
  // A forma é só do tapete e dos pratos, como a curva é só da cerca: outro tipo não tem o que guardar.
  const forma = normalizarFormaDoTapete(tipo, prop.mobiliaForma)
  // A VERSÃO (I0-a) é do tipo: no tipo novo fica só se ele conhece o mesmo id; senão some (o tipo novo abre na 1ª).
  const versao = normalizarVersaoDoMovel(tipo, prop.mobiliaVersao)
  const trocado = comFormaGravada(
    { ...comVistaGravada(prop, vista), mobilia: tipo, ...pegadaDeFabrica(tipo, versao, grade, vista ?? 'frente', forma ?? 'retangular') },
    normalizarFormaDoMovel(tipo, prop.mobiliaForma),
  )
  // As cores de tecido são só das camas: outro tipo não tem travesseiro nem cobertor (da de solteiro para a de
  // casal, e de volta, elas ficam).
  // O traço é só do muro de fogo, e é do tamanho que ele tinha: com o tamanho padrão do tipo novo, sai (o muro
  // que vem de outro tipo nasce reto).
  const curvado = comVersaoGravada(
    comTracadoGravado(semTecidoForaDaCama(comCurvaGravada(trocado, normalizarCurvaDaCerca(tipo, prop.mobiliaCurva))), undefined),
    versao,
  )
  // A versão em linhas só existe nos 11 de antes (MT12): a peça nova sai sempre com textura.
  // A IMAGEM DO MESTRE é só da pintura: outro tipo não tem janela.
  const comImagem = comImagemGravada(curvado, normalizarImagemDaPintura(tipo, prop.mobiliaImagem))
  // As luzes que andam, o letreiro, as escolhas do pórtico, os efeitos da máquina e a luz escolhida só ficam no tipo que também os tem.
  const comPassagem = comAPassagemDoTipoNovo(ofereceDesenhoEmLinhas(tipo) ? comImagem : comDesenhoGravado(comImagem, undefined), prop.mobilia, tipo)
  const movel = comLuzDaPeca(comEfeitos(comDetector(comLuminoso(comOOcultoDoTipoNovo(comPassagem, prop.mobilia, tipo), prop.luminoso), prop.detector), prop.efeitos), prop.luz)
  // O "Abre e fecha" é da grade, da jaula e do portão: a cadeira que era jaula não guarda tranca nem chave.
  const { abreEFecha, ...semRegras } = movel
  const daPassagem = abreEFecha === undefined || pecaQueAbre(tipo) !== undefined ? movel : semRegras
  // As escolhas da placa de pressão também são só dela.
  const { placa, ...semPlaca } = daPassagem
  const comRegras = placa === undefined || tipo === 'placaDePressao' ? daPassagem : semPlaca
  if (!ehPecaNova(tipo) || !('mobiliaPreenchido' in comRegras)) return comRegras
  const { mobiliaPreenchido: _preenchido, ...semPreenchido } = comRegras
  return semPreenchido
}

/**
 * A "Vista" do painel (Frente | Lado): o mesmo móvel na outra vista. O tamanho
 * vai para o padrão do tipo nessa vista (no tapete, o da forma dele); centro,
 * giro, camada, trava, ocultos, piso, rótulo e aparência ficam. Só `'lado'` é
 * gravado. Tipo sem vista devolve o mesmo objeto.
 */
export function movelComOutraVista(prop: Prop, vista: VistaMobilia, grade: number): Prop {
  const tipo = prop.mobilia
  if (!aceitaVista(tipo)) return prop
  return { ...comVistaGravada(prop, vista === 'lado' ? 'lado' : undefined), ...tamanhoPadrao(tipo, vista, grade, formaDoTapete(prop)) }
}

/**
 * A "Forma" do painel (Retangular | Redondo), só no tapete: o mesmo tapete na
 * outra forma, no tamanho padrão dela na vista atual (como trocar o tipo).
 * Centro, giro, vista, camada, trava, ocultos, piso, rótulo e aparência ficam.
 * Só `'redondo'` é gravado. Outro tipo devolve o mesmo objeto.
 */
/**
 * A "Forma" dos PRATOS (Prato cheio | Prato vazio | Pilha): os mesmos pratos
 * na outra forma, no MESMO tamanho (a mesa posta não muda de pegada). Só
 * `'vazio'` e `'pilha'` são gravados. Outro tipo devolve o mesmo objeto.
 */
export function pratosComOutraForma(prop: Prop, forma: FormaDosPratos): Prop {
  if (prop.mobilia !== 'pratos') return prop
  return comFormaGravada(prop, forma === 'cheio' ? undefined : forma)
}

/**
 * O "Fogo" da LAREIRA e da FORNALHA (Aceso | Apagado): o mesmo móvel com o
 * fogo no outro estado, no MESMO tamanho. Só `'apagado'` é gravado. Outro
 * tipo devolve o mesmo objeto.
 */
export function movelComOutroFogo(prop: Prop, fogo: FogoDoMovel): Prop {
  if (!ehMovelQueAcende(prop.mobilia)) return prop
  return comFormaGravada(prop, fogo === 'apagado' ? 'apagado' : undefined)
}

/**
 * A "Forma" dos TRONCOS (Pilha de toras | Lenha empilhada) e do FENO (Fardos
 * empilhados | Monte de feno): o mesmo objeto na outra forma, na PEGADA DELA
 * na grade do mapa (`CASAS_DA_FORMA_DA_PILHA`), como a forma do tapete.
 * Centro, giro, camada, trava, ocultos, piso, rótulo e material ficam. Só a
 * segunda forma é gravada. Outro tipo, ou forma do outro objeto, devolve o
 * mesmo objeto.
 */
export function movelComOutraFormaDaPilha(prop: Prop, forma: FormaDaPilha, grade: number): Prop {
  const tipo = prop.mobilia
  if (!ehMovelDePilha(tipo) || !formaDoMovelDePilha(tipo, forma)) return prop
  const casas = CASAS_DA_FORMA_DA_PILHA[forma]
  return { ...comFormaGravada(prop, normalizarFormaDaPilha(tipo, forma)), width: casas.largura * grade, height: casas.altura * grade }
}

/** A forma dos troncos ou do feno deste objeto (`undefined` em outro tipo). */
export function formaDaPilhaDoMovel(prop: Pick<Prop, 'mobilia' | 'mobiliaForma'>): FormaDaPilha | undefined {
  return ehMovelDePilha(prop.mobilia) ? formaDaPilha(prop.mobilia, prop.mobiliaForma) : undefined
}

/**
 * A "Forma" do CHAFARIZ (Redondo | Quadrado): o mesmo chafariz na outra
 * forma, no MESMO tamanho (as duas formas têm a mesma pegada de partida, e o
 * mestre pode ter esticado). A água fica como estava. Outro tipo devolve o
 * mesmo objeto.
 */
export function movelComOutraFormaDoChafariz(prop: Prop, forma: FormaDoChafariz): Prop {
  if (!ehChafariz(prop.mobilia)) return prop
  return comFormaGravada(prop, gravarFormaDoChafariz(forma, aguaDoChafariz(prop.mobiliaForma)))
}

/**
 * A "Água" do CHAFARIZ (Ligada | Desligada): o mesmo chafariz com a água no
 * outro estado, no mesmo tamanho e na mesma forma. Só o desligado é gravado.
 * Outro tipo devolve o mesmo objeto.
 */
export function movelComOutraAguaDoChafariz(prop: Prop, agua: AguaDoChafariz): Prop {
  if (!ehChafariz(prop.mobilia)) return prop
  return comFormaGravada(prop, gravarFormaDoChafariz(formaDoChafariz(prop.mobiliaForma), agua))
}

/**
 * O "Vento" dos objetos de vento (Girando | Parado): o mesmo objeto com as pás
 * no outro estado, no mesmo tamanho. Só o Parado é gravado. Outro tipo devolve
 * o mesmo objeto.
 */
export function movelComOutroVento(prop: Prop, vento: VentoDoMovel): Prop {
  if (!ehMovelDeVento(prop.mobilia)) return prop
  // O moinho de torre continua de torre (a forma e o vento moram no mesmo campo).
  const forma = prop.mobilia === 'moinho' ? formaDoMoinho(prop.mobiliaForma) : 'classico'
  return comFormaGravada(prop, gravarFormaDoVento(forma, vento))
}

/**
 * A "Forma" do MOINHO (Clássico | Torre): o mesmo moinho na outra forma, no
 * MESMO tamanho (as duas têm a pegada de 2 x 2, e o mestre pode ter esticado).
 * O vento (girando ou parado) fica como estava. Outro tipo devolve o mesmo
 * objeto.
 */
export function movelComOutraFormaDoMoinho(prop: Prop, forma: FormaDoMoinho): Prop {
  if (prop.mobilia !== 'moinho') return prop
  return comFormaGravada(prop, gravarFormaDoVento(forma, ventoDoMovel(prop.mobiliaForma)))
}

/**
 * A "Forma" da PONTE (Madeira | Pedra | Corda): a mesma ponte na outra forma,
 * no MESMO tamanho (as três têm a mesma pegada de partida, e o mestre pode ter
 * esticado). Outro tipo devolve o mesmo objeto.
 */
export function movelComOutraFormaDaPonte(prop: Prop, forma: FormaDaPonte): Prop {
  if (!ehPonte(prop.mobilia)) return prop
  return comFormaGravada(prop, gravarFormaDaPonte(forma))
}

/**
 * A "Versão" da COVA (Fresca | Antiga | Com pedras): a mesma cova na outra
 * versão, no MESMO tamanho (as três têm a pegada de 1 x 2, e o mestre pode ter
 * esticado). Outro tipo devolve o mesmo objeto.
 */
/** A montanha com a neve escolhida (a pegada fica); outro tipo volta igual. */
export function movelComOutraNeveDaMontanha(prop: Prop, neve: NeveDaMontanha): Prop {
  if (!ehMontanha(prop.mobilia)) return prop
  return comFormaGravada(prop, gravarNeveDaMontanha(neve))
}

export function movelComOutraFormaDaCova(prop: Prop, forma: FormaDaCova): Prop {
  if (!ehCova(prop.mobilia)) return prop
  return comFormaGravada(prop, gravarFormaDaCova(forma))
}

/** O objeto com esta versão gravada (`undefined` = a 1ª, sem o campo). A mesma versão devolve o mesmo objeto. */
function comVersaoGravada(prop: Prop, versao: string | undefined): Prop {
  if (prop.mobiliaVersao === versao) return prop
  const { mobiliaVersao: _versao, ...semVersao } = prop
  return versao === undefined ? semVersao : { ...semVersao, mobiliaVersao: versao }
}

/** O objeto com esta imagem do mestre (`undefined` = sem o campo). A mesma imagem devolve o mesmo objeto. */
function comImagemGravada(prop: Prop, imagem: ImagemDaPintura | undefined): Prop {
  if (mesmaImagemDaPintura(prop.mobiliaImagem, imagem)) return prop
  const { mobiliaImagem: _imagem, ...semImagem } = prop
  return imagem === undefined ? semImagem : { ...semImagem, mobiliaImagem: imagem }
}

/**
 * A "Versão" do painel (I0-a, `lib/mobilia/versoes.ts`): o mesmo objeto na outra versão, no mesmo centro. O tamanho só
 * muda se uma das duas tem o dela e o mestre não esticou (`comPegadaDaVersao`). A 1ª apaga o campo. Tipo sem versão, ou
 * versão que o tipo não conhece, devolve o mesmo objeto.
 */
export function movelComOutraVersao(prop: Prop, versao: string, grade: number): Prop {
  const versoes = versoesDoMovel(prop.mobilia)
  if (versoes === undefined || !versoes.opcoes.some((opcao) => opcao.id === versao)) return prop
  return comVersaoGravada(comPegadaDaVersao(prop, versao, grade), normalizarVersaoDoMovel(prop.mobilia, versao))
}

/** O que o painel da PINTURA troca (`components/PinturaControls.tsx`): o campo ausente fica como está. */
export interface MudancaDaPintura {
  readonly versao?: string
  readonly moldura?: MolduraDaPintura
  readonly tamanho?: TamanhoDaPintura
  readonly imagem?: ImagemDaPintura
}

/**
 * A PINTURA com a mudança do painel (28/11/2026): a pintura (a versão), a moldura, o tamanho e a imagem do mestre.
 * O TAMANHO troca a pegada pela da folha (`MEDIDAS_DO_TAMANHO`), no mesmo centro; a moldura, a pintura e a imagem
 * não mexem nela. Os outros com imagem (a bandeira comprida, o tapete com barra, a torre-farol e o círculo de pouso) trocam só a versão e a imagem. Outro tipo, ou
 * nada mudando, devolve o mesmo objeto.
 */
export function movelComOutraPintura(prop: Prop, mudanca: MudancaDaPintura, grade: number): Prop {
  if (!aceitaImagemDoMestre(prop.mobilia)) return prop
  const ehQuadro = ehPintura(prop.mobilia)
  const atual = opcoesDaPintura(prop.mobiliaForma)
  const tamanho = (ehQuadro ? mudanca.tamanho : undefined) ?? atual.tamanho
  let movel = ehQuadro ? comFormaGravada(prop, gravarOpcoesDaPintura(mudanca.moldura ?? atual.moldura, tamanho)) : prop
  if (mudanca.imagem !== undefined) movel = comImagemGravada(movel, normalizarImagemDaPintura(prop.mobilia, mudanca.imagem))
  if (mudanca.versao !== undefined) movel = movelComOutraVersao(movel, mudanca.versao, grade)
  if (tamanho === atual.tamanho) return movel
  const [largura, altura] = MEDIDAS_DO_TAMANHO[tamanho].pegada
  return { ...movel, width: largura * grade, height: altura * grade }
}

export function movelComOutraForma(prop: Prop, forma: FormaDoTapete, grade: number): Prop {
  if (prop.mobilia !== 'tapete') return prop
  return { ...comFormaGravada(prop, forma === 'redondo' ? 'redondo' : undefined), ...tamanhoPadrao('tapete', vistaDoMovel(prop), grade, forma) }
}

/** Cor que o móvel aceita: `#rgb` ou `#rrggbb`, sem nada em volta. */
const COR_DO_MOVEL = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

/**
 * A cor do móvel na forma única que o mapa guarda: `#rrggbb` minúsculo (`#rgb`
 * vira `#rrggbb`). Qualquer outra coisa — nome de cor, `url(...)`, número,
 * espaço em volta — vira `undefined`. É a mesma porta na leitura do arquivo, na
 * edição, na travessia para o jogador e no desenho: o valor acaba no Pixi e no
 * `<input type="color">`, então só passa o que é cor de fato.
 */
export function normalizarCorDoMovel(valor: unknown): string | undefined {
  if (typeof valor !== 'string') return undefined
  const achado = COR_DO_MOVEL.exec(valor)
  if (achado === null) return undefined
  const digitos = achado[1].toLowerCase()
  return digitos.length === 3 ? `#${Array.from(digitos, (d) => d + d).join('')}` : `#${digitos}`
}

/**
 * Cor de TECIDO da cama (travesseiro e cobertor): só nas camas (`ehCama`: a de
 * solteiro e a de casal) e nas peças do céu, que guardam nela a 3ª e a 4ª cor (`temQuatroCores`), e só `#rrggbb` normalizada (a mesma porta da "Cor").
 * Em outro tipo, ou cor torta, vira `undefined`. É a porta da leitura do
 * arquivo, da edição, da travessia para o jogador e do desenho.
 */
export function normalizarCorDeTecido(tipo: TipoMobilia | undefined, valor: unknown): string | undefined {
  return ehCama(tipo) || temQuatroCores(tipo) ? normalizarCorDoMovel(valor) : undefined
}

/**
 * Paleta de tecido, um clique para o travesseiro e o cobertor. Tons de pano
 * tingido, contidos: nenhum passa de ~45% de saturação (HSL), para não
 * estourar sobre o chão chapado do minimapa. O branco é quebrado (linho), não #fff.
 */
export const PALETA_DE_TECIDO: readonly { nome: string; cor: string }[] = [
  { nome: 'Branco', cor: '#e6e1d6' },
  { nome: 'Creme', cor: '#d6c49e' },
  { nome: 'Cinza', cor: '#8c8a84' },
  { nome: 'Vermelho', cor: '#9a3f36' },
  { nome: 'Azul', cor: '#46638a' },
  { nome: 'Verde', cor: '#55704a' },
  { nome: 'Roxo', cor: '#6c5280' },
  { nome: 'Castanho', cor: '#7a5838' },
]

/**
 * Pedido de aparência vindo do painel. Chave ausente = não mexe; `preenchido:
 * true` e cor `null` = volta ao padrão (o campo sai do objeto). As cores de
 * tecido só valem na cama: em outro tipo o pedido não muda nada.
 */
export interface AparenciaDoMovelPatch {
  preenchido?: boolean
  cor?: string | null
  corDaLinha?: string | null
  corDoTravesseiro?: string | null
  corDoCobertor?: string | null
  /**
   * O DESENHO com o Meio-Termo (MT12): `'linhas'` pede a versão de antes, `null`
   * volta à textura (o campo sai do objeto). Só os tipos com versão em linhas
   * (`ofereceDesenhoEmLinhas`) aceitam; nos outros o pedido não muda nada.
   */
  desenho?: 'linhas' | null
  /** As luzes que andam e o texto do letreiro (26/12/2026): só o que mudou; o resto fica como estava. */
  luminoso?: LuminosoDoObjeto
  /** O tempo, a luz e o volume do pórtico detector (28/12/2026), e o "Só apita com metal": só o que mudou; o resto fica como estava. */
  detector?: MudancaDoDetector
  /** Os efeitos da máquina (29/12/2026): de cada um, só o que mudou; o resto fica como estava. */
  efeitos?: MudancaDosEfeitos
  /** Os gomos, as hélices, a escada e o emblema do dirigível (30/12/2026): só o que mudou. */
  voo?: Partial<FormaDoDirigivel>
  /** A imagem do mestre no emblema do dirigível. A dos quadros e dos panos entra por `movelComOutraPintura`. */
  emblema?: ImagemDaPintura
  /** A hora em que o relógio fica parado (31/12/2026); `null` = volta a marcar a da cena. */
  relogio?: { readonly hora: number } | null
  /** A corrida de animais (31/12/2026): só o que mudou. */
  corrida?: MudancaDaCorrida
  /** A cor, o alcance e a força da luz da peça (29/12/2026): só o que mudou; `null` volta ao de fábrica. */
  luz?: MudancaDaLuz
}

interface AparenciaDoMovel {
  preenchido: boolean
  cor: string | undefined
  corDaLinha: string | undefined
  corDoTravesseiro: string | undefined
  corDoCobertor: string | undefined
}

/** `prop` com a aparência na forma que o mapa guarda: cada campo só quando foge do padrão. */
function comAparenciaGravada(prop: Prop, aparencia: AparenciaDoMovel): Prop {
  const {
    mobiliaPreenchido: _preenchido,
    mobiliaCor: _cor,
    mobiliaCorDaLinha: _corDaLinha,
    mobiliaCorDoTravesseiro: _corDoTravesseiro,
    mobiliaCorDoCobertor: _corDoCobertor,
    ...semAparencia
  } = prop
  return {
    ...semAparencia,
    ...(aparencia.preenchido ? {} : { mobiliaPreenchido: false }),
    ...(aparencia.cor === undefined ? {} : { mobiliaCor: aparencia.cor }),
    ...(aparencia.corDaLinha === undefined ? {} : { mobiliaCorDaLinha: aparencia.corDaLinha }),
    ...(aparencia.corDoTravesseiro === undefined ? {} : { mobiliaCorDoTravesseiro: aparencia.corDoTravesseiro }),
    ...(aparencia.corDoCobertor === undefined ? {} : { mobiliaCorDoCobertor: aparencia.corDoCobertor }),
  }
}

/** A cor depois do pedido: sem pedido fica a de antes, `null` tira, cor torta é ignorada (fica a de antes). */
function corDepoisDoPedido(antes: string | undefined, pedido: string | null | undefined): string | undefined {
  if (pedido === undefined) return antes
  if (pedido === null) return undefined
  return normalizarCorDoMovel(pedido) ?? antes
}

/**
 * "Preencher", "Cor", "Cor da linha" e, na cama, "Cor do travesseiro" e "Cor
 * do cobertor" do painel aplicados ao móvel. Cor torta não apaga a cor que
 * havia: o pedido é ignorado, como o arquivo faria.
 */
export function comAparenciaDoMovel(antes: Prop, patch: AparenciaDoMovelPatch): Prop {
  const formado = patch.voo === undefined ? antes : comFormaGravada(antes, comMudancaNaForma(antes, patch.voo))
  const prop = patch.emblema === undefined ? formado : comImagemGravada(formado, normalizarImagemDaPintura(antes.mobilia, patch.emblema))
  const pintado = comAparenciaGravada(prop, {
    preenchido: patch.preenchido ?? prop.mobiliaPreenchido !== false,
    cor: corDepoisDoPedido(prop.mobiliaCor, patch.cor),
    corDaLinha: corDepoisDoPedido(prop.mobiliaCorDaLinha, patch.corDaLinha),
    corDoTravesseiro: normalizarCorDeTecido(prop.mobilia, corDepoisDoPedido(prop.mobiliaCorDoTravesseiro, patch.corDoTravesseiro)),
    corDoCobertor: normalizarCorDeTecido(prop.mobilia, corDepoisDoPedido(prop.mobiliaCorDoCobertor, patch.corDoCobertor)),
  })
  const desenhado = comDesenhoGravado(pintado, desenhoDepoisDoPedido(prop, patch.desenho))
  const iluminado = patch.luz === undefined ? desenhado : comLuzDaPeca(desenhado, { ...prop.luz, ...patch.luz })
  const comOEfeito = patch.efeitos === undefined ? iluminado : comEfeitos(iluminado, efeitosComAMudanca(prop.efeitos, patch.efeitos))
  const daMesa = comRelogioECorridaMudados(comOEfeito, patch)
  const detectado = patch.detector === undefined ? daMesa : comDetector(daMesa, { ...detectorEmVigor(prop), ...patch.detector })
  if (patch.luminoso === undefined) return detectado
  // `lerLuminoso` só guarda o que difere de como nasce: ligar de novo e voltar ao texto de fábrica tiram o campo.
  const { texto, forca } = luminosoEmVigor(prop)
  return comLuminoso(detectado, { texto, forca, desligado: prop.luminoso?.desligado, ...patch.luminoso })
}

/** O desenho depois do pedido: sem pedido fica o de antes, `null` tira, `'linhas'` só no tipo que tem a versão em linhas. */
function desenhoDepoisDoPedido(prop: Prop, pedido: 'linhas' | null | undefined): 'linhas' | undefined {
  if (pedido === undefined) return prop.mobiliaDesenho
  if (pedido === null) return undefined
  return ofereceDesenhoEmLinhas(prop.mobilia) ? 'linhas' : prop.mobiliaDesenho
}

/** Os dois objetos têm a mesma aparência de móvel ("Preencher", as três cores da cama, "Cor da linha", o desenho e a vista 3/4). */
export function mesmaAparenciaDoMovel(a: Prop, b: Prop): boolean {
  return (
    a.mobiliaPreenchido === b.mobiliaPreenchido &&
    a.mobiliaCor === b.mobiliaCor &&
    a.mobiliaCorDaLinha === b.mobiliaCorDaLinha &&
    a.mobiliaCorDoTravesseiro === b.mobiliaCorDoTravesseiro &&
    a.mobiliaCorDoCobertor === b.mobiliaCorDoCobertor &&
    a.mobiliaDesenho === b.mobiliaDesenho &&
    a.mobiliaTresQuartos === b.mobiliaTresQuartos &&
    a.emCima === b.emCima &&
    a.desgaste === b.desgaste &&
    a.luminoso === b.luminoso &&
    a.detector === b.detector &&
    a.efeitos === b.efeitos &&
    a.relogio === b.relogio &&
    a.corrida === b.corrida &&
    a.mobiliaForma === b.mobiliaForma &&
    a.mobiliaImagem === b.mobiliaImagem &&
    a.luz === b.luz
  )
}

/** O DESGASTE do móvel (22/12/2026, item 19): só `'velho'` ou `'queimado'`; o resto some (a cor de sempre). */
export function normalizarDesgaste(valor: unknown): DesgasteDoObjeto | undefined {
  return valor === 'velho' || valor === 'queimado' ? valor : undefined
}

/** COISA EM CIMA, DESGASTE, a marca da Caverna, as luzes que andam (`luminosos.ts`), a luz escolhida (`luzDaPeca.ts`), o pórtico (`detector.ts`) e os efeitos da máquina (`efeitosDaPeca.ts`) lidos do disco: só o conhecido. Nada a consertar: o mesmo objeto. */
function comAcabamentoGravado(bruto: Prop): Prop {
  const aceso = 'luminoso' in bruto ? comLuminoso(bruto, bruto.luminoso) : bruto
  const iluminado = 'luz' in aceso ? comLuzDaPeca(aceso, aceso.luz) : aceso
  const doPortico = 'detector' in iluminado ? comDetector(iluminado, iluminado.detector) : iluminado
  const prop = 'efeitos' in doPortico ? comEfeitos(doPortico, doPortico.efeitos) : doPortico
  const desgaste = normalizarDesgaste(prop.desgaste)
  const marcasCertas = (!('emCima' in prop) || prop.emCima === true) && (!('daCaverna' in prop) || prop.daCaverna === true)
  if (marcasCertas && (!('desgaste' in prop) || desgaste !== undefined)) return prop
  const { emCima, daCaverna, desgaste: _bruto, ...resto } = prop
  return { ...resto, ...(emCima === true ? { emCima } : {}), ...(daCaverna === true ? { daCaverna } : {}), ...(desgaste === undefined ? {} : { desgaste }) }
}

/** `prop` sem as cores de tecido quando ele não é uma cama (`ehCama`): elas só valem nas camas. */
function semTecidoForaDaCama(prop: Prop): Prop {
  if (ehCama(prop.mobilia) || temQuatroCores(prop.mobilia) || (!('mobiliaCorDoTravesseiro' in prop) && !('mobiliaCorDoCobertor' in prop))) return prop
  const { mobiliaCorDoTravesseiro: _corDoTravesseiro, mobiliaCorDoCobertor: _corDoCobertor, ...semTecido } = prop
  return semTecido
}

/** O TRAÇO do muro de fogo e dos fios no disco: só neles, e só o que `lerTracadoDoMuro` aceita; limpo, é o mesmo array. */
export function normalizarTracadoDoMuro(tipo: TipoMobilia | undefined, tracado: unknown): Prop['tracado'] {
  return ehObjetoTracado(tipo) ? lerTracadoDoMuro(tracado) : undefined
}

/** O objeto com este traço (`undefined` = sem o campo). O mesmo traço devolve o mesmo objeto. */
function comTracadoGravado(prop: Prop, tracado: Prop['tracado']): Prop {
  if (tracado !== undefined) return prop.tracado === tracado ? prop : { ...prop, tracado }
  if (!('tracado' in prop)) return prop
  const { tracado: _tracado, ...semTracado } = prop
  return semTracado
}

/**
 * Objeto comum: tira o tipo, a aparência e a vista de móvel, se houver (sem
 * tipo, a aparência não tem o que pintar nem a vista o que virar).
 */
function semNadaDeMovel(prop: Prop): Prop {
  if (
    !('tracado' in prop) &&
    !('mobilia' in prop) &&
    !('mobiliaPreenchido' in prop) &&
    !('mobiliaCor' in prop) &&
    !('mobiliaCorDaLinha' in prop) &&
    !('mobiliaVista' in prop) &&
    !('mobiliaCurva' in prop) &&
    !('mobiliaForma' in prop) &&
    !('mobiliaVersao' in prop) &&
    !('mobiliaImagem' in prop) &&
    !('mobiliaCorDoTravesseiro' in prop) &&
    !('mobiliaCorDoCobertor' in prop) &&
    !('mobiliaDesenho' in prop) &&
    !('mobiliaTresQuartos' in prop) &&
    !('emCima' in prop) &&
    !('desgaste' in prop) &&
    !('abreEFecha' in prop) &&
    !('placa' in prop) &&
    !('luminoso' in prop) &&
    !('detector' in prop) &&
    !('efeitos' in prop) &&
    !('relogio' in prop) &&
    !('corrida' in prop) &&
    !('largada' in prop) &&
    !('corridaNaTela' in prop) &&
    !('luz' in prop) &&
    !('daCaverna' in prop)
  ) {
    return prop
  }
  const {
    mobilia: _tipo,
    mobiliaPreenchido: _preenchido,
    mobiliaCor: _cor,
    mobiliaCorDaLinha: _corDaLinha,
    mobiliaVista: _vista,
    mobiliaCurva: _curva,
    mobiliaForma: _forma,
    mobiliaVersao: _versao,
    mobiliaImagem: _imagem,
    mobiliaCorDoTravesseiro: _corDoTravesseiro,
    mobiliaCorDoCobertor: _corDoCobertor,
    mobiliaDesenho: _desenho,
    mobiliaTresQuartos: _tresQuartos,
    emCima: _emCima,
    desgaste: _desgaste,
    abreEFecha: _abreEFecha,
    placa: _placa,
    luminoso: _luminoso,
    detector: _detector,
    efeitos: _efeitos,
    relogio: _relogio,
    corrida: _corrida,
    largada: _largada,
    corridaNaTela: _corridaNaTela,
    luz: _luz,
    daCaverna: _daCaverna,
    tracado: _tracado,
    ...comum
  } = prop
  return comum
}

/**
 * Leitura do disco: tipo do catálogo fica; qualquer outro valor (arquivo
 * editado à mão, versão futura com móvel que esta não conhece) some, e o
 * objeto continua no mapa como objeto comum, sem a aparência nem a vista de
 * móvel. Com tipo válido, a aparência e a vista passam pela mesma porta da
 * edição: "Preencher" só guarda o desligado, cor só `#rrggbb` normalizada (a
 * torta some), vista só `'lado'` num tipo com vista (o resto some). Sem nada a
 * consertar, devolve o mesmo objeto.
 */
export function propMobiliaFromFile(prop: Prop): Prop {
  if (!ehTipoMobilia(prop.mobilia)) return semNadaDeMovel(prop)
  // MURO DE FOGO: o traço só no muro, só pontos de 0 a 1, até o teto; o torto some.
  // DESENHO (Meio-Termo): só `'linhas'`; o resto some.
  // VISTA 3/4 DESTE MÓVEL: só `true` ou `false`; o resto some (o móvel segue o mapa).
  // COISA EM CIMA e DESGASTE (22/12/2026): só `true`, e só `'velho'` ou `'queimado'` (`comAcabamentoGravado`).
  const lido = comTresQuartosGravado(comTracadoGravado(comDesenhoGravado(comFormaGravada(
    comCurvaGravada(
      comVistaGravada(
        comAparenciaGravada(prop, {
          preenchido: prop.mobiliaPreenchido !== false,
          cor: normalizarCorDoMovel(prop.mobiliaCor),
          corDaLinha: normalizarCorDoMovel(prop.mobiliaCorDaLinha),
          // CAMA EM TRÊS CORES: só na cama, só `#rrggbb`; o resto some.
          corDoTravesseiro: normalizarCorDeTecido(prop.mobilia, prop.mobiliaCorDoTravesseiro),
          corDoCobertor: normalizarCorDeTecido(prop.mobilia, prop.mobiliaCorDoCobertor),
        }),
        normalizarVistaDoMovel(prop.mobilia, prop.mobiliaVista),
      ),
      // CERCA CURVA: só na cerca, número finito até meia volta; o resto some.
      normalizarCurvaDaCerca(prop.mobilia, prop.mobiliaCurva),
    ),
    // TAPETE: só `'redondo'`, e só no tapete; PRATOS: só `'vazio'` e `'pilha'`; o resto some.
    normalizarFormaDoMovel(prop.mobilia, prop.mobiliaForma),
  ), normalizarDesenhoDoMovel(prop.mobilia, prop.mobiliaDesenho)), normalizarTracadoDoMuro(prop.mobilia, prop.tracado)), normalizarTresQuartosDoMovel(prop.mobilia, prop.mobiliaTresQuartos))
  // VERSÃO (I0-a): só um id da tabela do tipo que não seja o 1º; o resto (a versão futura, a de outro tipo) some.
  // A IMAGEM DO MESTRE (a pintura, 28/11/2026): só a referência de mídia e números finitos na faixa; o resto some.
  // O RELÓGIO e a CORRIDA (31/12/2026): só na peça deles; a largada e o trecho da jogadora nunca vêm do disco.
  const comVersao = comRelogioECorridaLidos(comAcabamentoGravado(comImagemGravada(comVersaoGravada(lido, normalizarVersaoDoMovel(prop.mobilia, prop.mobiliaVersao)), normalizarImagemDaPintura(prop.mobilia, prop.mobiliaImagem))))
  const mesmo =
    comVersao.tracado === prop.tracado &&
    mesmaAparenciaDoMovel(comVersao, prop) &&
    comVersao.daCaverna === prop.daCaverna &&
    comVersao.largada === prop.largada &&
    comVersao.corridaNaTela === prop.corridaNaTela &&
    comVersao.mobiliaVista === prop.mobiliaVista &&
    comVersao.mobiliaCurva === prop.mobiliaCurva &&
    comVersao.mobiliaForma === prop.mobiliaForma &&
    comVersao.mobiliaVersao === prop.mobiliaVersao &&
    comVersao.mobiliaImagem === prop.mobiliaImagem &&
    comVersao.mobiliaDesenho === prop.mobiliaDesenho
  return mesmo ? prop : comVersao
}

/**
 * O MÓVEL como o jogador o recebe: a PORTA ÚNICA da travessia (`lib/fogFilter.ts`).
 * Só os campos que o desenho dele pinta, cada um pela mesma porta da leitura
 * do arquivo (a travessia não confia no mapa do mestre: colar, acervo e a
 * cópia de recuperação não passam pela leitura). Só o que difere do padrão
 * vira campo, na ordem de sempre. Objeto sem tipo do catálogo: nada.
 */
export function mobiliaParaJogador(prop: Prop): Partial<Prop> {
  if (prop.mobilia === undefined) return {}
  const paraJogador: Partial<Prop> = { mobilia: prop.mobilia }
  // A APARÊNCIA ("Preencher", "Cor", "Cor da linha"): só `#rrggbb`.
  if (prop.mobiliaPreenchido === false) paraJogador.mobiliaPreenchido = false
  const cor = normalizarCorDoMovel(prop.mobiliaCor)
  if (cor !== undefined) paraJogador.mobiliaCor = cor
  const corDaLinha = normalizarCorDoMovel(prop.mobiliaCorDaLinha)
  if (corDaLinha !== undefined) paraJogador.mobiliaCorDaLinha = corDaLinha
  // A VISTA: só `'lado'` num tipo com vista; de frente (o padrão), nada.
  const vista = normalizarVistaDoMovel(prop.mobilia, prop.mobiliaVista)
  if (vista !== undefined) paraJogador.mobiliaVista = vista
  // A CURVA da cerca: só na cerca, número finito até meia volta; a reta não vira campo.
  const curva = normalizarCurvaDaCerca(prop.mobilia, prop.mobiliaCurva)
  if (curva !== undefined) paraJogador.mobiliaCurva = curva
  // A FORMA do tapete (só `'redondo'`) e a dos pratos (só `'vazio'` e `'pilha'`).
  const forma = normalizarFormaDoMovel(prop.mobilia, prop.mobiliaForma)
  if (forma !== undefined) paraJogador.mobiliaForma = forma
  // A VERSÃO (I0-a): só um id da tabela do tipo que não seja o 1º; a 1ª não vira campo.
  const versao = normalizarVersaoDoMovel(prop.mobilia, prop.mobiliaVersao)
  if (versao !== undefined) paraJogador.mobiliaVersao = versao
  // A IMAGEM DO MESTRE na pintura, na bandeira e no tapete: só na versão "Imagem sua" (a guardada atrás de uma de fábrica não viaja),
  // e só a referência de mídia e o enquadramento. O jogador busca a mídia pela rota da sala, como o retrato.
  const imagem = normalizarImagemDaPintura(prop.mobilia, prop.mobiliaImagem)
  if (imagem !== undefined && (versao === VERSAO_IMAGEM_SUA || mostraImagemNoDirigivel(prop))) paraJogador.mobiliaImagem = imagem
  // As cores de TECIDO da cama: só na cama e só `#rrggbb`.
  const corDoTravesseiro = normalizarCorDeTecido(prop.mobilia, prop.mobiliaCorDoTravesseiro)
  if (corDoTravesseiro !== undefined) paraJogador.mobiliaCorDoTravesseiro = corDoTravesseiro
  const corDoCobertor = normalizarCorDeTecido(prop.mobilia, prop.mobiliaCorDoCobertor)
  if (corDoCobertor !== undefined) paraJogador.mobiliaCorDoCobertor = corDoCobertor
  // O TRAÇO do muro de fogo: só no muro e só o que a leitura aceita; sem ele o jogador veria a reta pelo meio.
  const tracado = normalizarTracadoDoMuro(prop.mobilia, prop.tracado)
  if (tracado !== undefined) paraJogador.tracado = tracado
  // O DESENHO (Meio-Termo): só `'linhas'` num tipo do catálogo.
  const desenho = normalizarDesenhoDoMovel(prop.mobilia, prop.mobiliaDesenho)
  if (desenho !== undefined) paraJogador.mobiliaDesenho = desenho
  // A VISTA 3/4 DESTE MÓVEL: `true` e `false` vão (o `false` é o móvel de cima num mapa em 3/4); sem escolha, nada.
  const tresQuartos = normalizarTresQuartosDoMovel(prop.mobilia, prop.mobiliaTresQuartos)
  if (tresQuartos !== undefined) paraJogador.mobiliaTresQuartos = tresQuartos
  // COISA EM CIMA e DESGASTE (22/12/2026, itens 15 e 19): só o que o desenho dele pinta.
  if (prop.emCima === true) paraJogador.emCima = true
  const desgaste = normalizarDesgaste(prop.desgaste)
  if (desgaste !== undefined) paraJogador.desgaste = desgaste
  // AS LUZES QUE ANDAM e o texto do letreiro (26/12/2026): o que o tipo tem e só o que difere de como nasce.
  const luminoso = lerLuminoso(prop.mobilia, prop.luminoso)
  if (luminoso !== undefined) paraJogador.luminoso = luminoso
  // O PÓRTICO DETECTOR (28/12/2026): só os três números; a tela dela decide o apito pelas fichas que ela vê.
  const detector = lerDetector(prop.mobilia, prop.detector)
  if (detector !== undefined) paraJogador.detector = detector
  // OS EFEITOS DA MÁQUINA (29/12/2026): só as chaves e os números que ela vê no desenho.
  const efeitos = lerEfeitos(prop.mobilia, prop.efeitos)
  if (efeitos !== undefined) paraJogador.efeitos = efeitos
  // O RELÓGIO parado (31/12/2026): os ponteiros dela ficam na mesma hora. A corrida NÃO sai daqui: ela diz quem ganha (`corridaParaJogador`).
  const relogio = lerRelogio(prop.mobilia, prop.relogio)
  if (relogio !== undefined) paraJogador.relogio = relogio
  // A LUZ ESCOLHIDA (29/12/2026): a página dela acende a peça com a mesma cor e o mesmo alcance do mestre.
  const luz = lerLuzDaPeca(prop.mobilia, prop.luz)
  if (luz !== undefined) paraJogador.luz = luz
  return paraJogador
}

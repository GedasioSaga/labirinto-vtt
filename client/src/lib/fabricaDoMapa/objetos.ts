/**
 * Objetos do mapa (props e móveis): pôr e tirar, ordem na pilha, posição e
 * camada, e cada troca de aparência do móvel (tipo, vista, forma, fogo, água,
 * vento, neve, pintura, versão, curva da cerca, três quartos).
 *
 * Saiu de `lib/mapFactory.ts` (Fase 3 da arrumação, docs/planos/arrumacao-2026-12/PLANO.md)
 * sem mudar uma linha das funções. Quem chama continua importando de `mapFactory`,
 * que reexporta daqui.
 */
import type { MapData, Prop, TipoMobilia, VistaMobilia, FormaDoTapete, FormaDosPratos, FogoDoMovel, FormaDaPilha } from '../../types/map'
import {
  aceitaCurva, aceitaVista, comAparenciaDoMovel, fogoDoMovel, formaDaPilhaDoMovel, formaDosPratos, movelComOutraFormaDaPilha, movelComOutroFogo,
  pratosComOutraForma, comCurvaGravada, formaDoTapete, mesmaAparenciaDoMovel, movelComOutraForma, movelComOutraVista, movelComOutroTipo,
  normalizarCurvaDaCerca, vistaDoMovel, movelComOutraFormaDoChafariz, movelComOutraAguaDoChafariz, movelComOutroVento, movelComOutraFormaDaPonte,
  movelComOutraFormaDoMoinho, movelComOutraFormaDaCova, comTresQuartosGravado, movelComOutraVersao, type AparenciaDoMovelPatch,
} from '../mobilia'
import { aceitaTresQuartos } from '../mobilia/vistaTresQuartos'
import { ehPonte, formaDaPonte, type FormaDaPonte } from '../mobilia/ponte'
import { ehCova, formaDaCova, type FormaDaCova } from '../mobilia/cova'
import { ehMontanha, neveDaMontanha, type NeveDaMontanha } from '../mobilia/montanha'
import { movelComOutraNeveDaMontanha, movelComOutraPintura, type MudancaDaPintura } from '../mobilia'
import { aguaDoChafariz, formaDoChafariz, type AguaDoChafariz, type FormaDoChafariz } from '../mobilia/chafariz'
import { ehMovelDeVento, formaDoMoinho, ventoDoMovel, type FormaDoMoinho, type VentoDoMovel } from '../mobilia/cataVento'
import { CASAS_DO_TAMANHO_DO_FOGO, tamanhoDoFogo, type TamanhoDoFogo } from '../mobilia/fogo'
import { ehMovelQueAcende } from '../mobilia/fogoDeCasa'
import { contextoDeCamadas } from '../camadas/consulta'
import { trocadoComOsDeCima } from '../../regras/interior/oQueEstaEmCima'

export function addProp(map: MapData, prop: Prop): MapData {
  return { ...map, props: [...map.props, prop] }
}

export function removeProp(map: MapData, propId: string): MapData {
  return { ...map, props: map.props.filter((p) => p.id !== propId) }
}

/** O mapa com `alvo` trocado por `novo` no mesmo lugar, para a troca que pode mudar a pegada: o que está em cima vai junto. */
function comOMovelTrocado(map: MapData, alvo: Prop, novo: Prop): MapData {
  return trocadoComOsDeCima(map, { ...map, props: map.props.map((p) => (p === alvo ? novo : p)) }, alvo.id)
}

/** "Pôr por cima" ou "Pôr por baixo" do menu do botão direito no objeto. */
export type LadoDaPilha = 'cima' | 'baixo'

/**
 * PÔR POR CIMA / POR BAIXO (pedido de 12/11/2026): os objetos `ids` vão para o
 * fim (cima) ou o começo (baixo) da lista, na ordem em que já estavam entre si.
 * A lista É a pilha: o último é desenhado por cima, no editor e no jogador, e
 * o clique o pega primeiro (`findPropAt`). O chão e a mesa posta seguem nas
 * faixas deles (`emOrdemDeDesenho`): o tapete "por cima" sobe só entre os de
 * chão. Nada muda (mesmo `map`) quando os objetos já estão na ponta pedida.
 */
export function reordenarObjetos(map: MapData, ids: readonly string[], lado: LadoDaPilha): MapData {
  const escolhidos = new Set(ids)
  if (!map.props.some((p) => escolhidos.has(p.id))) return map
  // Caça 12/11 (E12, decisão 16): a CAMADA manda sempre. Cada objeto só troca de lugar
  // entre os da mesma camada, nas posições que eles já ocupam na lista; os de outra
  // camada ficam onde estão. Ordem visível igual devolve o próprio mapa (sem passo vazio).
  const camadas = contextoDeCamadas(map)
  const camadaDe = (p: Prop) => camadas.camadaDe('objeto', p)
  const props = [...map.props]
  for (const camada of new Set(map.props.filter((p) => escolhidos.has(p.id)).map(camadaDe))) {
    const posicoes = props.flatMap((p, i) => (camadaDe(p) === camada ? [i] : []))
    const daCamada = posicoes.map((i) => props[i])
    const movidos = daCamada.filter((p) => escolhidos.has(p.id))
    const resto = daCamada.filter((p) => !escolhidos.has(p.id))
    const nova = lado === 'cima' ? [...resto, ...movidos] : [...movidos, ...resto]
    posicoes.forEach((posicao, k) => {
      props[posicao] = nova[k]
    })
  }
  return props.every((p, i) => p === map.props[i]) ? map : { ...map, props }
}

export function setPropPosition(map: MapData, propId: string, x: number, y: number): MapData {
  return {
    ...map,
    props: map.props.map((p) => (p.id === propId ? { ...p, x, y } : p)),
  }
}

export function setPropLayer(map: MapData, propId: string, layer: Prop['layer']): MapData {
  return {
    ...map,
    props: map.props.map((p) => (p.id === propId ? { ...p, layer } : p)),
  }
}

/**
 * "Tipo" do painel do móvel: troca o tipo no lugar (`movelComOutroTipo`), no
 * tamanho padrão do tipo novo na grade do mapa. Objeto que não é móvel, id que
 * não existe ou o mesmo tipo devolvem o MESMO mapa — a store usa isso para não
 * empilhar passo vazio no desfazer.
 */
export function trocarTipoDoMovel(map: MapData, propId: string, tipo: TipoMobilia): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia === undefined || alvo.mobilia === tipo) return map
  return comOMovelTrocado(map, alvo, movelComOutroTipo(alvo, tipo, map.grid))
}

/**
 * "Vista" do painel do móvel (Frente | Lado), só nos tipos com vista
 * (`TIPOS_COM_VISTA`): o tamanho vai para o padrão da vista nova na grade do
 * mapa; centro, giro, camada, cores, trava e rótulo ficam (`movelComOutraVista`).
 * A mesma vista, tipo sem vista ou id que não existe devolvem o MESMO mapa — a
 * store usa isso para não empilhar passo vazio no desfazer.
 */
export function trocarVistaDoMovel(map: MapData, propId: string, vista: VistaMobilia): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !aceitaVista(alvo.mobilia) || vistaDoMovel(alvo) === vista) return map
  return comOMovelTrocado(map, alvo, movelComOutraVista(alvo, vista, map.grid))
}

/**
 * "Forma" do painel do tapete (Retangular | Redondo): o tamanho vai para o
 * padrão da forma nova na vista atual, na grade do mapa; centro, giro, vista,
 * camada, cores, trava e rótulo ficam (`movelComOutraForma`). A mesma forma,
 * outro tipo ou id que não existe devolvem o MESMO mapa — a store usa isso
 * para não empilhar passo vazio no desfazer.
 */
export function trocarFormaDoTapete(map: MapData, propId: string, forma: FormaDoTapete): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'tapete' || formaDoTapete(alvo) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraForma(p, forma, map.grid) : p)) }
}

/**
 * "Forma" do painel dos PRATOS (Prato cheio | Prato vazio | Pilha), a mesa
 * posta: a pegada fica (`pratosComOutraForma`). A mesma forma, outro tipo ou
 * id que não existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
export function trocarFormaDosPratos(map: MapData, propId: string, forma: FormaDosPratos): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'pratos' || formaDosPratos(alvo) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? pratosComOutraForma(p, forma) : p)) }
}

/**
 * "Fogo" do painel da LAREIRA, da FORNALHA e do FORNO DE PÃO (Aceso | Apagado),
 * e "Luz" do HOLOFOTE (14/11/2026): a pegada fica (`movelComOutroFogo`). O
 * mesmo estado, outro tipo ou id que não existe devolvem o MESMO mapa (a store
 * não empilha passo vazio).
 */
export function trocarFogoDoMovel(map: MapData, propId: string, fogo: FogoDoMovel): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !ehMovelQueAcende(alvo.mobilia) || fogoDoMovel(alvo) === fogo) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutroFogo(p, fogo) : p)) }
}

/**
 * "Forma" do painel dos TRONCOS (Pilha de toras | Lenha empilhada) e do FENO
 * (Fardos empilhados | Monte de feno): a pegada vai para a da forma nova na
 * grade do mapa, com o centro no lugar (`movelComOutraFormaDaPilha`). A mesma
 * forma, forma do outro objeto, outro tipo ou id que não existe devolvem o
 * MESMO mapa (a store não empilha passo vazio).
 */
export function trocarFormaDaPilha(map: MapData, propId: string, forma: FormaDaPilha): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || formaDaPilhaDoMovel(alvo) === undefined || formaDaPilhaDoMovel(alvo) === forma) return map
  const trocado = movelComOutraFormaDaPilha(alvo, forma, map.grid)
  return trocado === alvo ? map : comOMovelTrocado(map, alvo, trocado)
}

/**
 * "Forma" do painel do CHAFARIZ (Redondo | Quadrado): a pegada e a água ficam
 * (`movelComOutraFormaDoChafariz`). A mesma forma, outro tipo ou id que não
 * existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
export function trocarFormaDoChafariz(map: MapData, propId: string, forma: FormaDoChafariz): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'chafariz' || formaDoChafariz(alvo.mobiliaForma) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraFormaDoChafariz(p, forma) : p)) }
}

/**
 * "Água" do painel do CHAFARIZ (Ligada | Desligada): a pegada e a forma ficam
 * (`movelComOutraAguaDoChafariz`). O mesmo estado, outro tipo ou id que não
 * existe devolvem o MESMO mapa.
 */
export function trocarAguaDoChafariz(map: MapData, propId: string, agua: AguaDoChafariz): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'chafariz' || aguaDoChafariz(alvo.mobiliaForma) === agua) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraAguaDoChafariz(p, agua) : p)) }
}

/**
 * "Vento" do painel dos objetos de VENTO (Girando | Parado): a pegada fica
 * (`movelComOutroVento`). O mesmo estado, outro tipo ou id que não existe
 * devolvem o MESMO mapa.
 */
export function trocarVentoDoMovel(map: MapData, propId: string, vento: VentoDoMovel): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !ehMovelDeVento(alvo.mobilia) || ventoDoMovel(alvo.mobiliaForma) === vento) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutroVento(p, vento) : p)) }
}

/**
 * "Forma" do painel do MOINHO (Clássico | Torre): a pegada e o vento ficam
 * (`movelComOutraFormaDoMoinho`). A mesma forma, outro tipo ou id que não
 * existe devolvem o MESMO mapa.
 */
export function trocarFormaDoMoinho(map: MapData, propId: string, forma: FormaDoMoinho): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'moinho' || formaDoMoinho(alvo.mobiliaForma) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraFormaDoMoinho(p, forma) : p)) }
}

/**
 * "Forma" do painel da PONTE (Madeira | Pedra | Corda): a pegada fica
 * (`movelComOutraFormaDaPonte`). A mesma forma, outro tipo ou id que não
 * existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
export function trocarFormaDaPonte(map: MapData, propId: string, forma: FormaDaPonte): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !ehPonte(alvo.mobilia) || formaDaPonte(alvo.mobiliaForma) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraFormaDaPonte(p, forma) : p)) }
}

/**
 * "Versão" do painel da COVA (Fresca | Antiga | Com pedras): a pegada fica
 * (`movelComOutraFormaDaCova`). A mesma versão, outro tipo ou id que não
 * existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
/**
 * "Neve" do painel da MONTANHA (Sem | Com, 16/11/2026): só o desenho muda, a pegada fica. A mesma neve, outro
 * tipo ou id que não existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
export function trocarNeveDaMontanha(map: MapData, propId: string, neve: NeveDaMontanha): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !ehMontanha(alvo.mobilia) || neveDaMontanha(alvo.mobiliaForma) === neve) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraNeveDaMontanha(p, neve) : p)) }
}

/**
 * O painel da PINTURA de parede (28/11/2026): a pintura, a moldura, o tamanho e a imagem do mestre num passo só
 * (`movelComOutraPintura`). Nada mudando, outro tipo ou id que não existe devolvem o MESMO mapa.
 */
export function trocarPintura(map: MapData, propId: string, mudanca: MudancaDaPintura): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined) return map
  const trocado = movelComOutraPintura(alvo, mudanca, map.grid)
  if (trocado === alvo) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? trocado : p)) }
}

export function trocarFormaDaCova(map: MapData, propId: string, forma: FormaDaCova): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !ehCova(alvo.mobilia) || formaDaCova(alvo.mobiliaForma) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraFormaDaCova(p, forma) : p)) }
}

/**
 * "Versão" do painel de todo tipo da tabela `lib/mobilia/versoes.ts` (I0-a, 28/11/2026): o desenho muda, e a pegada
 * só na versão que tem a dela, se o mestre não esticou (`movelComOutraVersao`). A mesma versão, versão que o tipo não
 * conhece, tipo sem versão ou id que não existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
export function trocarVersaoDoMovel(map: MapData, propId: string, versao: string): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined) return map
  const trocado = movelComOutraVersao(alvo, versao, map.grid)
  return trocado === alvo ? map : comOMovelTrocado(map, alvo, trocado)
}

/**
 * "Tamanho" do painel do FOGO (Chama, Fogaréu, Incêndio): a pegada vai para a
 * do tamanho na grade do mapa, com o centro no lugar (giro, camada, trava e
 * rótulo ficam). O mesmo tamanho, outro tipo ou id que não existe devolvem o
 * MESMO mapa — a store usa isso para não empilhar passo vazio no desfazer.
 */
export function trocarTamanhoDoFogo(map: MapData, propId: string, tamanho: TamanhoDoFogo): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'fogo' || tamanhoDoFogo(alvo.width, alvo.height, map.grid) === tamanho) return map
  const casas = CASAS_DO_TAMANHO_DO_FOGO[tamanho]
  return comOMovelTrocado(map, alvo, { ...alvo, width: casas.largura * map.grid, height: casas.altura * map.grid })
}

/**
 * CERCA CURVA: a volta da cerca `propId` em graus (`undefined` = reta), pela
 * mesma porta do arquivo (`normalizarCurvaDaCerca`: só na cerca, até meia
 * volta). Objeto que não é cerca, id que não existe ou a mesma volta devolvem
 * o MESMO mapa.
 */
export function setCurvaDaCerca(map: MapData, propId: string, volta: number | undefined): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  // A sebe (MT5) curva como a cerca (`aceitaCurva`).
  if (alvo === undefined || !aceitaCurva(alvo.mobilia)) return map
  const curvada = comCurvaGravada(alvo, normalizarCurvaDaCerca(alvo.mobilia, volta))
  return curvada === alvo ? map : { ...map, props: map.props.map((p) => (p === alvo ? curvada : p)) }
}

/**
 * "Preencher", "Cor" e "Cor da linha" do painel do móvel (`comAparenciaDoMovel`).
 * Objeto que não é móvel, id que não existe ou pedido que não muda nada (cor
 * torta, "Preencher" já ligado, "Padrão" sem cor própria) devolvem o MESMO mapa.
 */
export function setAparenciaDoMovel(map: MapData, propId: string, patch: AparenciaDoMovelPatch): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia === undefined) return map
  const pintado = comAparenciaDoMovel(alvo, patch)
  if (mesmaAparenciaDoMovel(pintado, alvo)) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? pintado : p)) }
}

/** VISTA DOS MÓVEIS da cena (`MapData.vistaDosMoveis`, Meio-Termo). `undefined`
 * volta ao padrão "de cima" e TIRA o campo. Ligar ou desligar o mapa inteiro
 * APAGA as escolhas feitas objeto por objeto (`Prop.mobiliaTresQuartos`), no
 * mesmo mapa devolvido (um passo só do desfazer). A mesma vista, sem escolha
 * por objeto para apagar, devolve o mesmo `map`. */
export function definirVistaDosMoveis(map: MapData, vista: MapData['vistaDosMoveis']): MapData {
  const comEscolha = map.props.some((p) => 'mobiliaTresQuartos' in p)
  if (map.vistaDosMoveis === vista && !comEscolha) return map
  const { vistaDosMoveis: _antes, ...semVista } = map
  const semEscolhas: Omit<MapData, 'vistaDosMoveis'> = comEscolha ? { ...semVista, props: map.props.map((p) => comTresQuartosGravado(p, undefined)) } : semVista
  return vista === undefined ? semEscolhas : { ...semEscolhas, vistaDosMoveis: vista }
}

/**
 * VISTA 3/4 POR OBJETO (pedido de 15/11/2026: "quando escolhe um objeto de
 * 3/4 ele não pode mudar os outros"): põe os móveis de `ids` em 3/4 (`true`)
 * ou de cima (`false`). `Prop.mobiliaTresQuartos` só é gravado quando difere
 * da vista do mapa; igual a ela, o campo SAI (o móvel volta a seguir o mapa).
 * Fica de fora o que a vista não muda (`aceitaTresQuartos`: objeto de imagem,
 * tapete, desenho em linhas). Nada a mudar devolve o MESMO mapa.
 */
export function definirTresQuartosDosMoveis(map: MapData, ids: readonly string[], ligada: boolean): MapData {
  const gravado = ligada === (map.vistaDosMoveis === 'tres-quartos') ? undefined : ligada
  const alvos = new Set(ids)
  let mudou = false
  const props = map.props.map((p) => {
    if (!alvos.has(p.id) || !aceitaTresQuartos(p)) return p
    const novo = comTresQuartosGravado(p, gravado)
    if (novo !== p) mudou = true
    return novo
  })
  return mudou ? { ...map, props } : map
}

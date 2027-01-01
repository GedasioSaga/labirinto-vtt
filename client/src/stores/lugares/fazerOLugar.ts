/** PÔR E MUDAR UM LUGAR PRONTO: o gesto inteiro, do pedido ao recado que a tela mostra. A conta mora em `regras/lugares/` e a gravação em `mapa/fatiaDosLugares.ts`. */
import { LADOS_DA_CENA, OUTROS_ANDARES } from '../../regras/cenaPronta/lados'
import { oQuePrende } from '../../regras/lugares/cadeado'
import { ladosDoLugar, plantaDoLugar, SEM_ESPACO } from '../../regras/lugares/montar'
import { NOME_DO_TIPO } from '../../regras/lugares/nomes'
import { cidadeDaCena } from '../../regras/populacao/quemE'
import { ehCena, ENTRADAS_DO_LUGAR, type EntradaDoLugar, type EscolhasDoLugar, type HoraDoLugar, type TipoDeCena, type TipoDeLugar } from '../../types/mapa/lugares'
import { useAdventureStore } from '../adventureStore'
import { useFerramentaDosLugares } from '../ferramentaDosLugares'
import type { CantoDoMapa, LugarFeito, ModoDeRefazer, PontoDoMapa } from '../mapa/fatiaDosLugares'
import { contarEGravar } from '../mapa/levasNaTela'
import { useMapStore } from '../mapStore'
import { useSombraDoLugar, type LugarNaMao } from '../sombraDoLugarStore'
import { cenaAbertaDaVida } from '../vidaStore'
import { mostrar } from './naTela'

export const COM_GENTE = 'O lugar ficou como estava: há jogadores no trem dele.'
/** A planta dele mudou numa versão nova do programa: não há com o que comparar as peças de hoje. */
export const NAO_DA_PARA_COMPARAR = 'Este lugar foi feito numa versão antiga, e não dá para saber o que você mexeu nele.'

/** A primeira zona de uso Parque da cidade desta cena: o passeio segue os horários dela. */
export function zonaDoParque(): string | undefined {
  const { map } = useMapStore.getState()
  return cidadeDaCena(useAdventureStore.getState().adventure?.populacao, cenaAbertaDaVida(), map)?.zonas.find((z) => z.uso === 'parque')?.id
}

/** O recado de um gesto. O lugar que mudou é mostrado inteiro. */
function contar(feito: LugarFeito | 'semEspaco' | 'comGente' | 'naoDaParaGuardar' | null, tipo: TipoDeLugar, pronto: string): void {
  const { dizer } = useFerramentaDosLugares.getState()
  if (feito === null) return dizer(oQuePrende(tipo))
  if (feito === 'comGente') return dizer(COM_GENTE)
  if (feito === 'naoDaParaGuardar') return dizer(`O lugar ficou como estava. ${NAO_DA_PARA_COMPARAR}`)
  if (feito === 'semEspaco') return dizer(SEM_ESPACO)
  mostrar(feito.lugar)
  dizer([pronto, ...feito.avisos].join(' '))
}

/** Refaz o lugar com outras escolhas, no mesmo terreno: guardando o que o mestre mexeu, ou do zero. */
export async function refazerOLugar(id: string, tipo: TipoDeLugar, muda: Partial<EscolhasDoLugar>, pronto: string, modo: ModoDeRefazer): Promise<void> {
  const { adiantarRefazer, refazerLugar } = useMapStore.getState()
  const zona = zonaDoParque()
  await contarEGravar(() => adiantarRefazer(id, muda, zona, modo), () => contar(refazerLugar(id, muda, zona, true, modo), tipo, pronto))
}

/** Troca a cor ou a gente, sem refazer. `false` = a planta de hoje é outra, e só refazendo. */
export function trocarOLugar(id: string, tipo: TipoDeLugar, muda: Partial<Pick<EscolhasDoLugar, 'cor' | 'gente'>>, pronto: string): boolean {
  const feito = useMapStore.getState().trocarLugar(id, muda, zonaDoParque())
  if (feito === 'precisaRefazer') return false
  contar(feito, tipo, pronto)
  return true
}

const CRESCEU = ' O mapa cresceu para caber.'

/** A lista dos lugares mora na ferramenta Objeto: posto de outra ferramenta, ele abre lá. */
function abrirALista(): void {
  const { activeTool, setActiveTool } = useMapStore.getState()
  if (activeTool === 'mobilia' || activeTool === 'construcao') return
  setActiveTool('mobilia')
  useFerramentaDosLugares.getState().abrir()
}

/** Põe um lugar, ou uma cena pronta: ele já nasce escolhido na lista, e a câmera o mostra inteiro. */
async function porEsteLugar(escolhas: EscolhasDoLugar, onde: PontoDoMapa | CantoDoMapa, nome = '', cresce = false): Promise<void> {
  const { adiantarLugar, porLugar } = useMapStore.getState()
  const zona = zonaDoParque()
  const dados = { ...(nome.trim() === '' ? {} : { nome: nome.trim() }), ...(zona === undefined ? {} : { zona }) }
  await contarEGravar(() => adiantarLugar(escolhas, onde, dados), () => {
    const feito = porLugar(escolhas, onde, dados, true)
    if (feito !== null && feito !== 'semEspaco') {
      useFerramentaDosLugares.getState().escolher(feito.lugar.id)
      abrirALista()
    }
    contar(feito, escolhas.tipo, `${NOME_DO_TIPO[escolhas.tipo]} no mapa. Ctrl+Z tira tudo.${cresce ? CRESCEU : ''}`)
  })
}

/** O lugar das escolhas da tela, no terreno livre mais perto do ponto ou no canto apontado. O próximo do mesmo tipo já sai diferente. */
export async function porOLugar(onde: PontoDoMapa | CantoDoMapa, cresce = false): Promise<void> {
  const { escolhas, nome, sortearOutra, nomear } = useFerramentaDosLugares.getState()
  await porEsteLugar(escolhas, onde, nome, cresce)
  sortearOutra()
  nomear('')
}

/** O tamanho, a porta e os andares do que as escolhas vão pôr. A cena pronta não tem lado. */
function sombraDoLugar(escolhas: EscolhasDoLugar): Pick<LugarNaMao, 'lados' | 'porta' | 'desniveis' | 'praia'> {
  const { tipo, entrada, tamanho } = escolhas
  if (ehCena(tipo)) return { lados: LADOS_DA_CENA[tipo], porta: null, desniveis: [0, ...OUTROS_ANDARES[tipo]] }
  const planta = plantaDoLugar(escolhas)
  return { lados: ladosDoLugar(planta, entrada), porta: { lado: entrada, nome: 'entrada' }, desniveis: [0, ...(planta.andares ?? []).map((a) => a.desnivel)], ...(tipo === 'praia' ? { praia: tamanho } : {}) }
}
/** A porta um quarto de volta adiante, no sentido do relógio. */
export const virada = (entrada: EntradaDoLugar): EntradaDoLugar => ENTRADAS_DO_LUGAR[(entrada + 1) % ENTRADAS_DO_LUGAR.length]

/** O lugar das escolhas da tela vai para a mão: a sombra anda com o mouse, e o clique o põe. */
export function pegarOLugar(): void {
  const { escolhas, nome, mudar } = useFerramentaDosLugares.getState()
  const { tipo, entrada } = escolhas
  useSombraDoLugar.getState().pegar({
    dono: 'lugar', nome: nome.trim() === '' ? NOME_DO_TIPO[tipo] : nome.trim(), ...sombraDoLugar(escolhas), por: (onde, cresce) => void porOLugar(onde, cresce),
    ...(ehCena(tipo) ? {} : { girar: () => mudar({ entrada: virada(entrada) }) }),
  })
}
// Mudar uma escolha com o lugar na mão muda a sombra.
useFerramentaDosLugares.subscribe((agora, antes) => {
  if (agora.escolhas !== antes.escolhas && useSombraDoLugar.getState().naMao?.dono === 'lugar') pegarOLugar()
})

/** A cena pronta dos botões da ferramenta Chão vai para a mão. */
export function pegarACena(tipo: TipoDeCena, hora: HoraDoLugar): void {
  const escolhas = { ...useFerramentaDosLugares.getState().escolhas, tipo, hora }
  useSombraDoLugar.getState().pegar({ dono: 'cena', nome: NOME_DO_TIPO[tipo], ...sombraDoLugar(escolhas), por: (onde, cresce) => void porEsteLugar(escolhas, onde, '', cresce) })
}

/** PÔR E MUDAR UM LUGAR PRONTO: o gesto inteiro, do pedido ao recado que a tela mostra. A conta mora em `regras/lugares/` e a gravação em `mapa/fatiaDosLugares.ts`. */
import { ehUmaCena, semACena } from '../../regras/cenaPronta/cenas'
import { LADOS_DA_CENA, OUTROS_ANDARES } from '../../regras/cenaPronta/lados'
import { oQuePrende } from '../../regras/lugares/cadeado'
import { ladosDoLugar, plantaDoLugar, SEM_ESPACO } from '../../regras/lugares/montar'
import { NOME_DO_TIPO } from '../../regras/lugares/nomes'
import { tirados } from '../../regras/lugares/quarteirao'
import { cidadeDaCena } from '../../regras/populacao/quemE'
import type { MapData } from '../../types/map'
import { ehCena, ENTRADAS_DO_LUGAR, type EntradaDoLugar, type EscolhasDoLugar, type HoraDoLugar, type TipoDeCena, type TipoDeLugar } from '../../types/mapa/lugares'
import { useAdventureStore } from '../adventureStore'
import { useFerramentaDosLugares } from '../ferramentaDosLugares'
import type { CantoDoMapa, LugarFeito, PontoDoMapa } from '../mapa/fatiaDosLugares'
import { contarEGravar } from '../mapa/levasNaTela'
import { useMapStore } from '../mapStore'
import { useSombraDoLugar, type LugarNaMao } from '../sombraDoLugarStore'
import { cenaAbertaDaVida } from '../vidaStore'
import { mostrar } from './naTela'

export const COM_GENTE = 'O lugar ficou como estava: há jogadores no trem dele.'

/** A primeira zona de uso Parque da cidade desta cena: o passeio segue os horários dela. */
export function zonaDoParque(): string | undefined {
  const { map } = useMapStore.getState()
  return cidadeDaCena(useAdventureStore.getState().adventure?.populacao, cenaAbertaDaVida(), map)?.zonas.find((z) => z.uso === 'parque')?.id
}

/** O recado de um gesto. O lugar que mudou é mostrado inteiro. */
function contar(feito: LugarFeito | 'semEspaco' | 'comGente' | null, tipo: TipoDeLugar, pronto: string): void {
  const { dizer } = useFerramentaDosLugares.getState()
  if (feito === null) return dizer(oQuePrende(tipo))
  if (feito === 'comGente') return dizer(COM_GENTE)
  if (feito === 'semEspaco') return dizer(SEM_ESPACO)
  mostrar(feito.lugar)
  dizer([pronto, ...feito.avisos].join(' '))
}

/** Refaz o lugar com outras escolhas, no mesmo terreno ou no canto apontado. */
export async function refazerOLugar(id: string, tipo: TipoDeLugar, muda: Partial<EscolhasDoLugar>, pronto: string, onde?: CantoDoMapa): Promise<void> {
  const { adiantarRefazer, refazerLugar } = useMapStore.getState()
  const zona = zonaDoParque()
  await contarEGravar(() => adiantarRefazer(id, muda, zona, onde), () => contar(refazerLugar(id, muda, zona, true, onde), tipo, pronto))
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
const virada = (entrada: EntradaDoLugar): EntradaDoLugar => ENTRADAS_DO_LUGAR[(entrada + 1) % ENTRADAS_DO_LUGAR.length]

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

/** Um lugar do mapa vai para a mão: o clique o põe no outro canto, feito de novo ali com as escolhas dele. */
export function levarOLugar(id: string, nome: string, entrada?: EntradaDoLugar): void {
  const { map, setPisoAtivo } = useMapStore.getState()
  const lugar = map.lugares?.find((l) => l.id === id)
  if (lugar === undefined) return
  const { tipo, piso = 0 } = lugar
  const escolhas = { ...lugar, entrada: entrada ?? lugar.entrada }
  setPisoAtivo(piso)
  useSombraDoLugar.getState().pegar({
    dono: 'levar', nome, ...sombraDoLugar(escolhas), piso, semEle: (m) => semOLugar(m, id),
    por: (onde, cresce) => void refazerOLugar(id, tipo, ehCena(tipo) ? {} : { entrada: escolhas.entrada }, `${nome} está no canto novo. Ctrl+Z traz de volta.${cresce ? CRESCEU : ''}`, onde),
    ...(ehCena(tipo) ? {} : { girar: () => levarOLugar(id, nome, virada(escolhas.entrada)) }),
  })
}

function semOLugar(map: MapData, id: string): MapData {
  const lugar = map.lugares?.find((l) => l.id === id)
  if (lugar === undefined) return map
  return ehUmaCena(lugar) ? semACena(map, lugar) : tirados(map, [lugar])
}

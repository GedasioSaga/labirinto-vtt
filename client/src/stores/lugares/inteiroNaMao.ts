/**
 * LEVAR PARA OUTRO CANTO: o lugar, a cena, a base ou a megaestrutura que já está no mapa vai para a mão, e a sombra dela anda com o mouse. O clique a
 * leva inteira, com tudo o que o mestre mexeu. Havendo ficha, pino ou coisa dele no terreno, a tela pergunta uma vez antes de levar.
 */
import { acharInteiro, oQueEstaNele, perguntaDasSoltas, pisosDoInteiro, semOInteiro, type Inteiro, type RefDoInteiro } from '../../regras/lugares/inteiro'
import type { PassoDoLugar } from '../../regras/lugares/levar'
import type { Ponto } from '../../regras/cidade/contas'
import { ehCena, type LugarNoMapa } from '../../types/mapa/lugares'
import { oQuePrende } from '../../regras/lugares/cadeado'
import { escolhasDaBase, useFerramentaDaMarinha } from '../ferramentaDaMarinha'
import { escolhasDaMega, useFerramentaDasMegas } from '../ferramentaDasMegas'
import { useFerramentaDosLugares } from '../ferramentaDosLugares'
import { useLivroDoMestreStore } from '../livroDoMestreStore'
import { useLugarInteiro } from '../lugarInteiroStore'
import { contarEGravar } from '../mapa/levasNaTela'
import { refazerABase } from '../marinha/fazerABase'
import { refazerAMega } from '../megaestruturas/fazerAMega'
import { TRANCADO } from '../mapa/lugarTrancado'
import { useMapStore } from '../mapStore'
import { contaNaMao, useSombraDoLugar, type LugarNaMao } from '../sombraDoLugarStore'
import { useToastStore } from '../toastStore'
import { COM_GENTE, virada, zonaDoParque } from './fazerOLugar'

const CRESCEU = ' O mapa cresceu para caber.'
function recado(texto: string): void {
  useToastStore.getState().push('info', texto, undefined, { chave: 'lugar-inteiro' })
}

/** Leva agora: a conta num quadro, a gravação no seguinte. */
async function levarAgora(ref: RefDoInteiro, passo: PassoDoLugar, comAsSoltas: boolean): Promise<void> {
  const { map: { width, height, id: cena }, adiantarLevar } = useMapStore.getState()
  await contarEGravar(() => adiantarLevar(ref, passo, comAsSoltas), () => {
    const { map, levarInteiro } = useMapStore.getState()
    if (map.id !== cena) return
    const nome = acharInteiro(map, ref)?.nome ?? ''
    const volta = levarInteiro(ref, passo, comAsSoltas)
    // A camada presa já tem o aviso dela, com o botão que a solta.
    if (volta === 'presa') return
    if (volta === 'trancado') return recado(TRANCADO(nome))
    if (volta === 'sumiu') return recado('Ele não está mais no mapa.')
    if (volta === 'naoCabe') return recado(`Não cabe ali. “${nome}” ficou onde estava.`)
    const { map: depois } = useMapStore.getState()
    useFerramentaDosLugares.getState().dizer('')
    recado(`“${nome}” está no canto novo, com tudo o que você mexeu. Ctrl+Z traz de volta.${depois.width > width || depois.height > height ? CRESCEU : ''}`)
  })
}

/** Leva o lugar inteiro `passo` casas adiante. A ficha, o pino e o que é do mestre no terreno dele esperam a resposta. */
export function levarOInteiro(ref: RefDoInteiro, passo: PassoDoLugar): void {
  if (passo.dx === 0 && passo.dy === 0) return
  const { map } = useMapStore.getState()
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null) return
  const frase = perguntaDasSoltas(oQueEstaNele(map, inteiro).soltas)
  if (frase === null) return void levarAgora(ref, passo, false)
  useLugarInteiro.getState().perguntar({
    frase, nome: inteiro.nome,
    responder: (comAsSoltas) => {
      useLugarInteiro.getState().desistir()
      void levarAgora(ref, passo, comAsSoltas)
    },
  })
}

/** Põe outro igual `passo` casas adiante e o deixa pego. */
async function copiarAgora(ref: RefDoInteiro, passo: PassoDoLugar): Promise<void> {
  const { map: { id: cena }, adiantarCopia } = useMapStore.getState()
  await contarEGravar(() => adiantarCopia(ref, passo), () => {
    const { map, copiarInteiro } = useMapStore.getState()
    if (map.id !== cena) return
    const nome = acharInteiro(map, ref)?.nome ?? ''
    const volta = copiarInteiro(ref, passo)
    if (volta === 'presa') return
    if (volta === 'sumiu') return recado('Ele não está mais no mapa.')
    if (volta === 'naoCabe') return recado(`Não cabe ali. “${nome}” não foi copiado.`)
    recado(`Outro “${nome}” no mapa, igual ao primeiro, com o que você mexeu nele. Ctrl+Z tira.`)
    if (useMapStore.getState().activeTool === 'select') useLugarInteiro.getState().pegar(volta)
  })
}

/** Por que este não gira. `undefined` = gira. */
export function porQueNaoGira(inteiro: Inteiro): string | undefined {
  if (inteiro.qual !== 'lugar') return undefined
  const { tipo } = inteiro.registro
  if (ehCena(tipo)) return 'A cena pronta não gira: as ruas e os lugares dela têm um lado só.'
  return tipo === 'praia' ? 'A praia não gira: ela fica virada para o mar.' : undefined
}

const NAO_GIROU = {
  semEspaco: 'Virado, ele não cabe no mapa, e ficou como estava.', comGente: COM_GENTE, sumiu: 'Ele não está mais no mapa.', cenaTrocada: 'A cena mudou antes de ele girar.',
  naoDaParaGuardar: 'Ele foi feito numa versão antiga, e girar perderia o que você mexeu. Ficou como estava.',
} as const // as const: uma frase para cada recusa
const girou = (nome: string, avisos: readonly string[]): string => [`“${nome}” girou um quarto de volta, com o que você mexeu. Ctrl+Z desfaz.`, ...avisos].join(' ')

async function girarOLugar({ id, tipo, entrada }: LugarNoMapa, nome: string): Promise<string> {
  const { map: { id: cena }, adiantarRefazer } = useMapStore.getState()
  const [muda, zona] = [{ entrada: virada(entrada) }, zonaDoParque()]
  let texto: string = NAO_GIROU.cenaTrocada
  await contarEGravar(() => adiantarRefazer(id, muda, zona, 'guardando'), () => {
    const { map, refazerLugar } = useMapStore.getState()
    if (map.id !== cena) return
    const volta = refazerLugar(id, muda, zona, true, 'guardando')
    texto = volta === null ? oQuePrende(tipo) : typeof volta === 'string' ? NAO_GIROU[volta] : girou(nome, volta.avisos)
  })
  return texto
}

/** O clique dado enquanto ele ainda gira não conta: a porta de onde ele parte seria a mesma. */
let girando = false
/**
 * UM QUARTO DE VOLTA em volta do meio. É o mesmo arranjo com a porta no lado seguinte, pela conta do Refazer guardando: a placa e o que só se vê de frente
 * continuam de pé, e o que o mestre mexeu, pôs ou apagou gira junto e continua contando como dele.
 */
export async function girarOInteiro(ref: RefDoInteiro): Promise<void> {
  const inteiro = acharInteiro(useMapStore.getState().map, ref)
  if (inteiro === null || girando) return
  const porque = porQueNaoGira(inteiro)
  if (porque !== undefined) return recado(porque)
  const { nome } = inteiro
  girando = true
  try {
    if (inteiro.qual === 'lugar') return recado(await girarOLugar(inteiro.registro, nome))
    const { registro } = inteiro
    useMapStore.getState().setPisoAtivo(inteiro.piso)
    const volta = inteiro.qual === 'base'
      ? await refazerABase(ref.id, { ...escolhasDaBase(inteiro.registro), entrada: virada(registro.entrada) })
      : await refazerAMega(ref.id, { ...escolhasDaMega(inteiro.registro), entrada: virada(registro.entrada) })
    // A camada presa já tem o aviso dela.
    if (volta !== 'presa') recado(typeof volta === 'string' ? NAO_GIROU[volta] : girou(nome, volta.avisos))
  } finally {
    girando = false
  }
}

/** A marca da porta na sombra. A cena pronta não tem lado. */
function portaDele(inteiro: Inteiro): LugarNaMao['porta'] {
  if (inteiro.qual === 'lugar' && ehCena(inteiro.registro.tipo)) return null
  return { lado: inteiro.registro.entrada, nome: inteiro.qual === 'base' ? 'portão' : 'entrada' }
}

/** O canto dele, em casas. */
export const cantoDele = ({ caixa }: Inteiro, grade: number): Ponto => [Math.round(caixa.minX / grade), Math.round(caixa.minY / grade)]

/** A sombra do que já está no mapa: do tamanho dele, e o terreno em que ele está conta como livre. */
export function sombraDoInteiro(inteiro: Inteiro, ref: RefDoInteiro): Pick<LugarNaMao, 'nome' | 'lados' | 'porta' | 'desniveis' | 'piso' | 'semEle' | 'praia' | 'soNoMar'> {
  const { map } = useMapStore.getState()
  const { nome, piso, caixa } = inteiro
  const noMar = inteiro.qual === 'lugar' && inteiro.registro.tipo === 'praia' && inteiro.registro.noMar === true
  return {
    nome, piso, lados: [Math.round((caixa.maxX - caixa.minX) / map.grid), Math.round((caixa.maxY - caixa.minY) / map.grid)], porta: portaDele(inteiro),
    desniveis: [...pisosDoInteiro(map, inteiro)].map((p) => p - piso), semEle: (m) => semOInteiro(m, ref),
    ...(noMar && inteiro.qual === 'lugar' ? { praia: inteiro.registro.tamanho, soNoMar: true as const } : {}), // as const: o campo só existe ligado
  }
}

/** Outro igual vai para a mão: o próximo clique no mapa o põe. */
export function pegarParaCopiar(ref: RefDoInteiro): void {
  const { map } = useMapStore.getState()
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null) return
  const de = cantoDele(inteiro, map.grid)
  // O primeiro continua onde está: a cópia não pode cair em cima dele.
  useSombraDoLugar.getState().pegar({ dono: 'copia', ...sombraDoInteiro(inteiro, ref), semEle: undefined, por: ({ em }) => void copiarAgora(ref, { dx: em[0] - de[0], dy: em[1] - de[1] }) })
}

/** Ele vai para a mão: o próximo clique no mapa o leva. */
export function pegarParaLevar(ref: RefDoInteiro): void {
  const { map, setPisoAtivo } = useMapStore.getState()
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null) return
  setPisoAtivo(inteiro.piso)
  const de = cantoDele(inteiro, map.grid)
  useSombraDoLugar.getState().pegar({ dono: 'levar', ...sombraDoInteiro(inteiro, ref), por: ({ em }) => levarOInteiro(ref, { dx: em[0] - de[0], dy: em[1] - de[1] }) })
}

/** Cabe `passo` casas adiante? `null` = cabe; senão, o porquê. */
export function porQueNaoCabe(sombra: LugarNaMao, de: Ponto, passo: PassoDoLugar): string | null {
  const { map, pisoAtivo } = useMapStore.getState()
  const { cabe, porque } = contaNaMao(sombra, map, pisoAtivo, [de[0] + passo.dx, de[1] + passo.dy])
  return cabe ? null : (porque ?? 'Não cabe ali.')
}

/** O arrasto da barrinha: onde não cabe, ele fica onde estava. */
export function levarSeCouber(ref: RefDoInteiro, sombra: LugarNaMao, de: Ponto, passo: PassoDoLugar): void {
  if (passo.dx === 0 && passo.dy === 0) return
  const porque = porQueNaoCabe(sombra, de, passo)
  if (porque === null) levarOInteiro(ref, passo)
  else recado(`“${sombra.nome}” ficou onde estava. ${porque}`)
}

/** Tira o lugar inteiro do mapa, como o botão Tirar da lista. */
export function tirarOInteiro(ref: RefDoInteiro): void {
  const { map, tirarLugar, tirarBase, tirarMega } = useMapStore.getState()
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null) return
  const saiu = `${inteiro.nome} saiu do mapa. Ctrl+Z traz de volta.`
  if (inteiro.qual === 'lugar') return recado({ saiu, cadeado: oQuePrende(inteiro.registro.tipo), trancado: TRANCADO(inteiro.nome), comGente: COM_GENTE }[tirarLugar(ref.id)])
  // A camada presa já tem o aviso dela.
  if (inteiro.qual === 'base' ? tirarBase(ref.id) : tirarMega(ref.id)) recado(saiu)
}

export function trancarOInteiro(ref: RefDoInteiro, trancar: boolean): void {
  const { map, trancarInteiro } = useMapStore.getState()
  const nome = acharInteiro(map, ref)?.nome ?? ''
  if (trancarInteiro(ref, trancar) === 'foi') recado(trancar ? `“${nome}” está trancado: nenhuma peça dele sai do lugar.` : `“${nome}” está destrancado.`)
}

export function soltarAsPecas(ref: RefDoInteiro): void {
  const { map, soltarInteiro } = useMapStore.getState()
  const nome = acharInteiro(map, ref)?.nome ?? ''
  if (soltarInteiro(ref) === 'foi') recado(`“${nome}” virou mapa comum: cada peça é sua, e ele saiu da lista. Ctrl+Z volta.`)
}

/** Abre as escolhas dele no painel do Objeto. */
export function mudarOInteiro(ref: RefDoInteiro): void {
  const { map, setActiveTool } = useMapStore.getState()
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null) return
  setActiveTool('mobilia')
  useLivroDoMestreStore.getState().abrirPagina('ficha')
  // A seção só existe depois de a página trocar.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (inteiro.qual === 'lugar') {
      useFerramentaDosLugares.getState().abrir()
      useFerramentaDosLugares.getState().escolher(inteiro.registro.id)
    } else if (inteiro.qual === 'base') {
      useFerramentaDaMarinha.getState().abrirCom(inteiro.registro.tipo)
      useFerramentaDaMarinha.getState().mudarABase(inteiro.registro)
    } else {
      useFerramentaDasMegas.getState().abrirCom(inteiro.registro.tipo)
      useFerramentaDasMegas.getState().mudarAMega(inteiro.registro)
    }
  }))
}

/**
 * LEVAR PARA OUTRO CANTO: o lugar, a cena, a base ou a megaestrutura que já está no mapa vai para a mão, e a sombra dela anda com o mouse. O clique a
 * leva inteira, com tudo o que o mestre mexeu. Havendo ficha, pino ou coisa dele no terreno, a tela pergunta uma vez antes de levar.
 */
import { acharInteiro, oQueEstaNele, perguntaDasSoltas, pisosDoInteiro, semOInteiro, type Inteiro, type RefDoInteiro } from '../../regras/lugares/inteiro'
import type { PassoDoLugar } from '../../regras/lugares/levar'
import { ehCena } from '../../types/mapa/lugares'
import { useFerramentaDosLugares } from '../ferramentaDosLugares'
import { useLugarInteiro } from '../lugarInteiroStore'
import { contarEGravar } from '../mapa/levasNaTela'
import { useMapStore } from '../mapStore'
import { useSombraDoLugar, type LugarNaMao } from '../sombraDoLugarStore'
import { useToastStore } from '../toastStore'

const CRESCEU = ' O mapa cresceu para caber.'
const recado = (texto: string): void => useToastStore.getState().push('info', texto, undefined, { chave: 'lugar-inteiro' })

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

/** A marca da porta na sombra. A cena pronta não tem lado. */
function portaDele(inteiro: Inteiro): LugarNaMao['porta'] {
  if (inteiro.qual === 'lugar' && ehCena(inteiro.registro.tipo)) return null
  return { lado: inteiro.registro.entrada, nome: inteiro.qual === 'base' ? 'portão' : 'entrada' }
}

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

/** Ele vai para a mão: o próximo clique no mapa o leva. */
export function pegarParaLevar(ref: RefDoInteiro): void {
  const { map, setPisoAtivo } = useMapStore.getState()
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null) return
  const { caixa, piso } = inteiro
  setPisoAtivo(piso)
  const de = [Math.round(caixa.minX / map.grid), Math.round(caixa.minY / map.grid)] as const // as const: um par
  useSombraDoLugar.getState().pegar({ dono: 'levar', ...sombraDoInteiro(inteiro, ref), por: ({ em }) => levarOInteiro(ref, { dx: em[0] - de[0], dy: em[1] - de[1] }) })
}

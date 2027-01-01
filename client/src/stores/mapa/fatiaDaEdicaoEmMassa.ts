/**
 * Fatia da store do mapa: a EDIÇÃO EM MASSA dos itens selecionados (22/12/2026, item 26; `lib/edicaoEmMassa/mudarVarios.ts`).
 * Cada ação é um passo do Ctrl+Z, por mais itens que mude, e nenhum quando nada muda.
 */
import type { PinturaDoObjeto } from '../../lib/mobilia/pinturaDoObjeto'
import { camadasQueSeguram, mudarVarios, semFichasDeJogador, travadosNoPiso, type MudancaEmMassa } from '../../lib/edicaoEmMassa/mudarVarios'
import type { SelectionSet } from '../../lib/selectionModel'
import { linhasLigadas } from '../../regras/ferrovia/malha'
import type { BrilhoDoAbismo, MapData } from '../../types/map'
import type { SelectionKind } from '../../types/tools'
import { useToastStore } from '../toastStore'
import type { ContextoDaStore } from './contexto'
import { barradoPeloGesto } from './gesto'
import { JA_NO_MAIOR_TAMANHO_TEXT, JA_NO_MENOR_TAMANHO_TEXT, LINHA_SE_SOLTOU_TEXT, textoDosDestravados } from './textos'

/** `soDoTipo`: só os escolhidos daquele tipo ("Mudar em" do painel). Ausente = todos. */
export interface AcoesDaEdicaoEmMassa {
  /** `null` = a cor de fábrica. Arrastar no seletor de cor é um passo só do Ctrl+Z. */
  mudarCorDosVarios: (cor: string | null, soDoTipo?: SelectionKind) => void
  /** A amostra de material: cada escolha é um passo, como na ficha do móvel. */
  mudarMaterialDosVarios: (cor: string, soDoTipo?: SelectionKind) => void
  /** As duas tintas dos objetos que pintam. `tinta`: a que está sendo arrastada no seletor, um passo só até trocar de tinta. */
  mudarPinturaDosVarios: (pintura: PinturaDoObjeto, soDoTipo?: SelectionKind, tinta?: keyof PinturaDoObjeto) => void
  /** O brilho no fundo dos abismos escolhidos; `null` = sem brilho. */
  mudarBrilhoDosVarios: (brilho: BrilhoDoAbismo | null) => void
  /** Em volta do centro de cada item. */
  mudarTamanhoDosVarios: (fator: number, soDoTipo?: SelectionKind) => void
  /** `fichasDeJogador` (ids): travar as deixa de fora; soltar solta todas. Quem tem a aventura e a sala é a tela. */
  travarOsVarios: (travado: boolean, soDoTipo?: SelectionKind, fichasDeJogador?: ReadonlySet<string>) => void
  /** Sem `tipo`, tudo o que está travado no piso: o laço e o Ctrl+A pulam o travado, e soltar um a um não serve para uma sala inteira. */
  destravarTodosDoPiso: (tipo?: SelectionKind) => void
}

/** Alguma linha de trem escolhida perdeu uma ligação: com outra bitola, a que não foi escolhida não se liga mais a ela. */
function linhaSeSoltou(antes: MapData, depois: MapData, itens: SelectionSet): boolean {
  if (antes.trilhos === depois.trilhos) return false
  const ligadas = ({ trilhos = [], grid }: MapData, id: string): number => linhasLigadas(trilhos, id, grid).size
  return itens.some(({ kind, id }) => kind === 'trilho' && ligadas(depois, id) < ligadas(antes, id))
}

export function criarFatiaDaEdicaoEmMassa({ get, passoSeMudou, barradoPelaCamada }: ContextoDaStore): AcoesDaEdicaoEmMassa {
  const escolhidos = (soDoTipo: SelectionKind | undefined): SelectionSet => {
    const { selection } = get()
    return soDoTipo === undefined ? selection : selection.filter((item) => item.kind === soDoTipo)
  }
  /** Muda, avisa as camadas travadas que seguraram algum item e diz se o mapa mudou. */
  const mudar = (mudanca: MudancaEmMassa, itens: SelectionSet, juntar?: string): boolean => {
    if (barradoPeloGesto()) return false
    const { map: antes } = get()
    barradoPelaCamada(camadasQueSeguram(antes, itens))
    // Calculado uma vez: `passoSeMudou` chama a função duas, e com 1.900 escolhidos a conta pesa.
    const depois = mudarVarios(antes, itens, mudanca)
    passoSeMudou((map) => (map === antes ? depois : mudarVarios(map, itens, mudanca)), juntar)
    return get().map !== antes
  }
  return {
    mudarCorDosVarios: (cor, soDoTipo) => {
      mudar({ tipo: 'cor', cor }, escolhidos(soDoTipo), `varios-cor:${soDoTipo ?? 'todos'}`)
    },
    mudarMaterialDosVarios: (cor, soDoTipo) => {
      mudar({ tipo: 'cor', cor }, escolhidos(soDoTipo))
    },
    mudarPinturaDosVarios: (pintura, soDoTipo, tinta) => {
      mudar({ tipo: 'pintura', pintura }, escolhidos(soDoTipo), tinta === undefined ? undefined : `varios-pintura:${tinta}:${soDoTipo ?? 'todos'}`)
    },
    mudarBrilhoDosVarios: (brilho) => {
      mudar({ tipo: 'brilho', brilho }, escolhidos('abismo'))
    },
    mudarTamanhoDosVarios: (fator, soDoTipo) => {
      const { map: antes } = get()
      const mudou = mudar({ tipo: 'tamanho', fator }, escolhidos(soDoTipo))
      // Todos no limite do tipo: sem o aviso, o botão pareceria quebrado.
      const noLimite = !mudou && fator !== 1 && camadasQueSeguram(get().map, escolhidos(soDoTipo)).length === 0
      if (noLimite) useToastStore.getState().push('info', fator > 1 ? JA_NO_MAIOR_TAMANHO_TEXT : JA_NO_MENOR_TAMANHO_TEXT, undefined, { chave: 'varios-no-limite' })
      if (linhaSeSoltou(antes, get().map, escolhidos(soDoTipo))) useToastStore.getState().push('info', LINHA_SE_SOLTOU_TEXT, undefined, { chave: 'linhas-soltas' })
    },
    travarOsVarios: (travado, soDoTipo, fichasDeJogador) => {
      const itens = escolhidos(soDoTipo)
      mudar({ tipo: 'cadeado', travado }, travado && fichasDeJogador !== undefined ? semFichasDeJogador(itens, fichasDeJogador) : itens)
    },
    destravarTodosDoPiso: (tipo) => {
      if (barradoPeloGesto()) return
      const { map: antes, pisoAtivo } = get()
      const travados = travadosNoPiso(antes, pisoAtivo, tipo)
      barradoPelaCamada(camadasQueSeguram(antes, travados))
      passoSeMudou((map) => mudarVarios(map, travados, { tipo: 'cadeado', travado: false }))
      // O que soltou pode estar fora da vista: o aviso diz quantos foram.
      const soltos = travados.length - travadosNoPiso(get().map, pisoAtivo, tipo).length
      if (soltos > 0) useToastStore.getState().push('info', textoDosDestravados(soltos), undefined, { chave: 'destravados' })
    },
  }
}

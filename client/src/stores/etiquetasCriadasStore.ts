import { create } from 'zustand'
import { catalogoComEtiqueta, catalogoSemEtiqueta, etiquetasLidasEm, lerCatalogoDeEtiquetas, type LeitorDeEtiqueta } from '../lib/batalha/conjuntoDeEtiquetas'
import { etiquetasUsadas } from '../lib/batalha/etiquetas'
import { catalogoDeCondicoes } from '../lib/condicoes/catalogo'
import { lerEtiquetasDaPasta, mudarEtiquetasDaPasta } from '../lib/etiquetasNoDisco'
import type { Personagem } from '../lib/personagem'
import { useAcervoDaFichaStore } from './acervoDaFichaStore'
import { personagensAtivos, useAdventureStore } from './adventureStore'
import { useCatalogoStore } from './catalogoStore'
import { lugarDasCondicoesAberto, useCondicoesPropriasStore, type LugarDasCondicoes } from './condicoesPropriasStore'
import { useConjuntoDeEtiquetasStore } from './conjuntoDeEtiquetasStore'
import { useMundoDoLivroStore } from './mundoDoLivroStore'
import { useToastStore } from './toastStore'

/**
 * O CATÁLOGO DE ETIQUETAS DO MESTRE (pedido de 04/12/2026, docs/design/kit-magnetico/PLANO.md "Etiquetas para
 * escolher"): as etiquetas criadas pelo "+ Nova etiqueta" do seletor. Mora onde mora a lista de condições criadas
 * (`stores/condicoesPropriasStore.ts`), pelo mesmo `lugarDasCondicoesAberto`: na pasta aberta (`etiquetas.json`, ao lado
 * do `condicoes.json`, `lib/etiquetasNoDisco.ts`) ou, sem pasta (mapa solto, aventura não salva, o navegador), neste
 * computador (`localStorage`). Diferente das condições, não há migração do computador para a pasta: o catálogo nasceu
 * agora, sem lista de antes.
 *
 * `ligarOConjuntoDeEtiquetas` liga as fontes do app ao seletor (`conjuntoDeEtiquetasStore`, puro).
 */

const CHAVE = 'lb-etiquetas-criadas'
const NO_COMPUTADOR = 'computador'

function lerDoComputador(): string[] {
  try {
    const cru = window.localStorage.getItem(CHAVE)
    return cru === null ? [] : lerCatalogoDeEtiquetas(JSON.parse(cru))
  } catch {
    return []
  }
}

function gravarNoComputador(catalogo: readonly string[]): void {
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(catalogo))
  } catch {
    // Sem armazenamento o catálogo vale enquanto o app estiver aberto.
  }
}

function avisar(tipo: 'info' | 'error', texto: string): void {
  useToastStore.getState().push(tipo, texto, undefined, { chave: 'etiquetas-no-disco' })
}

interface EtiquetasCriadasState {
  catalogo: readonly string[]
  lugar: string
  criar: (nome: string) => boolean
  apagar: (nome: string) => void
  /** A pasta aberta mudou: o catálogo passa a ser o do lugar novo. Nunca rejeita: o que o disco recusar vira aviso. */
  mudarDeLugar: (lugar: LugarDasCondicoes) => Promise<void>
}

/** A pasta do lugar de agora, já pedida ao sistema; `null` = neste computador. */
let pastaDeAgora: Promise<string> | null = null
/** Sobe a cada troca de lugar: o que ainda chegar do lugar de antes não entra. */
let geracao = 0

export const useEtiquetasCriadasStore = create<EtiquetasCriadasState>()((set, get) => {
  /** Grava onde o catálogo mora; na pasta, ler-mudar-gravar sobre o disco de agora. O disco recusou: vale até fechar o app. */
  const persistir = (mudar: (lista: readonly string[]) => readonly string[]): void => {
    const pasta = pastaDeAgora
    if (pasta === null) {
      gravarNoComputador(get().catalogo)
      return
    }
    const minha = geracao
    void pasta
      .then((caminho) => mudarEtiquetasDaPasta(caminho, mudar))
      .then(
        (gravadas) => {
          if (minha === geracao) set({ catalogo: gravadas.etiquetas })
        },
        (erro: unknown) => avisar('error', `${erro instanceof Error ? erro.message : String(erro)} A mudança vale até você fechar o app.`),
      )
  }

  return {
    catalogo: lerDoComputador(),
    lugar: NO_COMPUTADOR,

    criar: (nome) => {
      const catalogo = catalogoComEtiqueta(get().catalogo, nome)
      if (catalogo === null) return false
      set({ catalogo })
      persistir((lista) => catalogoComEtiqueta(lista, nome) ?? lista)
      return true
    },

    apagar: (nome) => {
      const catalogo = catalogoSemEtiqueta(get().catalogo, nome)
      if (catalogo === get().catalogo) return
      set({ catalogo })
      persistir((lista) => catalogoSemEtiqueta(lista, nome))
    },

    mudarDeLugar: async (lugar) => {
      if (lugar.chave === get().lugar) return
      geracao += 1
      const minha = geracao
      if (lugar.pasta === null) {
        pastaDeAgora = null
        set({ lugar: lugar.chave, catalogo: lerDoComputador() })
        return
      }
      const pasta = lugar.pasta()
      pasta.catch(() => undefined)
      pastaDeAgora = pasta
      // O catálogo do lugar de antes sai da tela na hora: as criadas de outra pasta não ficam à mão enquanto esta abre.
      set({ lugar: lugar.chave, catalogo: [] })
      try {
        const lidas = await lerEtiquetasDaPasta(await pasta)
        if (minha !== geracao) return
        set({ catalogo: lidas.etiquetas })
        if (lidas.aviso !== null) avisar(lidas.podeGravar ? 'info' : 'error', lidas.aviso)
      } catch (erro) {
        if (minha !== geracao) return
        avisar('error', `Não foi possível abrir o catálogo de etiquetas desta pasta: ${erro instanceof Error ? erro.message : String(erro)}`)
      }
    },
  }
})

/** Liga o catálogo à pasta aberta, como a lista de condições (`seguirAPastaDasCondicoes`). Só o app (Tauri). */
export function seguirAPastaDasEtiquetas(): () => void {
  const acertar = (): void => {
    void useEtiquetasCriadasStore.getState().mudarDeLugar(lugarDasCondicoesAberto())
  }
  acertar()
  return useAdventureStore.subscribe(acertar)
}

/** As técnicas das fichas (cada cartão de cada aba) que leem alguma etiqueta. */
function leitoresDasFichas(personagens: readonly Personagem[]): LeitorDeEtiqueta[] {
  return personagens.flatMap((personagem) => Object.values(personagem.abas ?? {}).flatMap((cartoes) => cartoes.map((cartao) => ({ nome: cartao.nome.trim() || 'Técnica sem nome', etiquetas: etiquetasLidasEm(cartao) }))))
}

/** Cada coisa inteira (a entrada do livro, a condição montada, o item com os blocos) e as etiquetas que ela lê. */
function leitoresDe(coisas: readonly { nome: string }[]): LeitorDeEtiqueta[] {
  return coisas.map((coisa) => ({ nome: coisa.nome.trim() || 'Sem nome', etiquetas: etiquetasLidasEm(coisa) }))
}

/**
 * Liga as fontes do app ao seletor de etiquetas: as técnicas das fichas e do livro aberto, as condições (de fábrica e
 * criadas) e os itens do Acervo que leem etiqueta; as etiquetas postas nas fichas e nos itens do Acervo;
 * o catálogo do mestre e o criar e apagar dele. Refaz só quando uma fonte troca. Devolve o desligamento.
 */
export function ligarOConjuntoDeEtiquetas(): () => void {
  let antes: readonly unknown[] = []
  const acertar = (): void => {
    const daAventura = personagensAtivos(useAdventureStore.getState())
    // As fichas do livro aberto (Livros › sistema › Jogadores, NPCs): com a aventura fechada, as únicas.
    const doMundo = useMundoDoLivroStore.getState().daPasta
    const livro = useCatalogoStore.getState().itens
    const condicoes = useCondicoesPropriasStore.getState().catalogo
    const acervo = useAcervoDaFichaStore.getState().itens
    const criadas = useEtiquetasCriadasStore.getState().catalogo
    const agora = [daAventura, doMundo, livro, condicoes, acervo, criadas]
    if (agora.length === antes.length && agora.every((fonte, i) => fonte === antes[i])) return
    antes = agora
    const personagens = doMundo === null || doMundo === daAventura ? daAventura : [...daAventura, ...doMundo]
    const leitores = [
      ...leitoresDasFichas(personagens),
      ...leitoresDe(livro),
      ...leitoresDe(catalogoDeCondicoes(condicoes)),
      ...leitoresDe(acervo),
    ].filter((leitor) => leitor.etiquetas.length > 0)
    useConjuntoDeEtiquetasStore.setState({ leitores, usadas: etiquetasUsadas(acervo, personagens), criadas })
  }
  useConjuntoDeEtiquetasStore.setState({
    catalogo: {
      criar: (nome) => useEtiquetasCriadasStore.getState().criar(nome),
      apagar: (nome) => useEtiquetasCriadasStore.getState().apagar(nome),
    },
  })
  acertar()
  const desligamentos = [useAdventureStore.subscribe(acertar), useMundoDoLivroStore.subscribe(acertar), useCatalogoStore.subscribe(acertar), useCondicoesPropriasStore.subscribe(acertar), useAcervoDaFichaStore.subscribe(acertar), useEtiquetasCriadasStore.subscribe(acertar)]
  return () => {
    for (const desligar of desligamentos) desligar()
    useConjuntoDeEtiquetasStore.setState({ leitores: [], usadas: [], criadas: [], catalogo: null })
  }
}

import { useCallback, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { catalogoDeCondicoes, comOsModelos } from '../../../lib/condicoes/catalogo'
import { chaveDaCondicao } from '../../../lib/condicoes/modelo'
import { renomearCondicao, type RenomeacaoDaCondicao } from '../../../lib/condicoes/renomear'
import { nomeDaCondicaoPosta, usosDaCondicao, type FontesDosUsos, type UsoDaCondicao } from '../../../lib/condicoes/usos'
import type { Personagem } from '../../../lib/personagem'
import { useCatalogoStore } from '../../../stores/catalogoStore'
import { atualizarSelosEmCampo, lembrarVersaoDeAntes, renomearSelosNasBatalhas, selosComARegraDeAntes, trocarCondicaoEmTodasAsCenas } from '../../../stores/condicoesNasCenas'
import { useCondicoesPropriasStore } from '../../../stores/condicoesPropriasStore'
import { useMundoDoLivroStore } from '../../../stores/mundoDoLivroStore'
import type { CondicaoPropria } from '../../../types/map'
import { CONDICOES_DO_KIT_MAGNETICO } from '../../batalha/editor/kitMagnetico'
import { gravarNoMundo } from '../../livros/comum'
import { EditorPuroDaCondicao, type AberturaDoEditor, type EmCampoNoEditor, type GravacaoDoEditor, type UsosNoEditor } from './EditorPuroDaCondicao'
import { EfeitoDesligadoNaAventura } from './EfeitoDesligadoNaAventura'
import type { MotorDoBoneco } from './registro'

export type { AberturaDoEditor } from './EditorPuroDaCondicao'

/**
 * O EDITOR DA CONDIÇÃO NO APP (rework das condições, PLANO.md E6, D13): a casca do host em volta do editor puro
 * (condições personalizáveis, E5, `EditorPuroDaCondicao`). Livros › Condições, o painel do token, o "Pôr condição" do
 * menu e o "Virar condição nova" abrem ESTE editor, no modo "Salvar no catálogo". De fábrica não se edita: o "Usar como
 * modelo" abre uma cópia (`AberturaDoEditor` 'modelo').
 *
 * Aqui mora só o que toca as stores: o catálogo das criadas, os usos (as fichas da pasta, o catálogo do livro), o
 * gravar, a troca nos tokens de todas as cenas e o renomear nos lugares (D5), com o Desfazer. A tela e a regra do
 * rascunho são do puro.
 */

export interface EditorDaCondicaoProps {
  abertura: AberturaDoEditor
  onFechar: () => void
  /** Gravou no catálogo; `nova` = a condição nasceu agora. */
  onSalvou?: (condicao: CondicaoPropria, nova: boolean) => void
  /** Apagar a criada aberta (o painel do token). Ausente = sem o botão. */
  onApagar?: (condicao: CondicaoPropria) => void
  /** As fichas da pasta (os usos e o renomear); ausente = as do livro aberto, se houver. */
  personagens?: readonly Personagem[]
  /** O motor do boneco (E5). */
  motor?: MotorDoBoneco
  /** Uma frase a mais em "Onde ela aparece" (o painel do token: em quantas fichas e cenas ela está). */
  nota?: string
}

function quantos(n: number, um: string, varios: string): string {
  return n === 1 ? `1 ${um}` : `${n} ${varios}`
}

/** O nome do lugar na lista do renomear: a condição, o item do catálogo ou a ficha. */
function nomeDoLugar(uso: UsoDaCondicao): string {
  return uso.lugar.tipo === 'condicao' ? uso.lugar.condicaoNome : uso.lugar.tipo === 'catalogo' ? uso.lugar.itemNome : uso.lugar.personagemNome
}

/** As fontes dos usos e do renomear: as fichas (as dadas, senão as do livro aberto), o catálogo do livro e as criadas. */
function fontesDeAgora(personagens: readonly Personagem[] | undefined, criadas: readonly CondicaoPropria[]): FontesDosUsos {
  return { personagens: personagens ?? useMundoDoLivroStore.getState().daPasta ?? [], catalogo: useCatalogoStore.getState().itens, criadas }
}

/** Grava a renomeação nos três lugares; devolve o Desfazer. As fichas só com o livro aberto (o funil das fichas é o do mundo). */
async function gravarRenomeacao(original: CondicaoPropria, final: CondicaoPropria, feita: RenomeacaoDaCondicao, fontes: FontesDosUsos): Promise<(() => void) | null> {
  const criadasAntes = fontes.criadas ?? []
  const criadasMudadas = feita.criadas.filter((criada, indice) => criada !== criadasAntes[indice] && criada.id !== final.id)
  const store = useCondicoesPropriasStore.getState()
  if (!store.salvarVarias([final, ...criadasMudadas])) return null
  const itensAntes = fontes.catalogo ?? []
  const itensMudados = feita.catalogo.filter((item, indice) => item !== itensAntes[indice])
  for (const item of itensMudados) await useCatalogoStore.getState().salvarEntrada(item)
  const fichasAntes = new Map((fontes.personagens ?? []).map((personagem) => [personagem.id, personagem]))
  const fichasMudadas = new Set(feita.personagens.filter((personagem) => fichasAntes.get(personagem.id) !== personagem).map((personagem) => personagem.id))
  const comLivro = useMundoDoLivroStore.getState().aberto !== null && fichasMudadas.size > 0
  if (comLivro) await gravarNoMundo((lista) => renomearCondicao(original, final.nome, { ...fontes, personagens: lista }).personagens.slice())
  return () => {
    useCondicoesPropriasStore.getState().salvarVarias([original, ...criadasAntes.filter((criada) => criadasMudadas.some((mudada) => mudada.id === criada.id))])
    const voltam = itensAntes.filter((item) => itensMudados.some((mudado) => mudado.id === item.id))
    void voltam.reduce<Promise<void>>((fila, item) => fila.then(() => useCatalogoStore.getState().salvarEntrada(item)), Promise.resolve())
    if (comLivro) void gravarNoMundo((lista) => lista.map((personagem) => (fichasMudadas.has(personagem.id) ? (fichasAntes.get(personagem.id) ?? personagem) : personagem)))
  }
}

/** Depois de gravar: a editada vai também aos tokens de todas as cenas, e a renomeada aos selos das batalhas ligadas. */
function espalharGravada(final: CondicaoPropria, salvo: CondicaoPropria | null): void {
  if (salvo === null) return
  // B36: o selo em campo segue com a regra de antes até o mestre mandar atualizar; a versão que saiu diz o que era dela.
  lembrarVersaoDeAntes(salvo)
  trocarCondicaoEmTodasAsCenas(final)
  // PENDENCIAS nº 13: renomeada, os selos dela nas batalhas ligadas levam o nome novo (os tokens, pela linha de cima).
  if (chaveDaCondicao(salvo.nome) !== chaveDaCondicao(final.nome)) renomearSelosNasBatalhas(salvo.nome, final.nome)
}

/** Grava a condição (e só ela) no catálogo e espalha. */
function gravarSo(final: CondicaoPropria, salvo: CondicaoPropria | null, texto: string): GravacaoDoEditor {
  if (!useCondicoesPropriasStore.getState().salvar(final)) return { tipo: 'falhou', texto: 'Não deu para salvar: a lista de condições está cheia, ou algum campo não passou na leitura.' }
  espalharGravada(final, salvo)
  return { tipo: 'gravou', texto }
}

/** "Renomear também nos N lugares": grava nos três lugares, espalha, e devolve o Desfazer que volta o nome de antes em tudo. */
async function renomearNosLugares(salvo: CondicaoPropria, final: CondicaoPropria, feita: RenomeacaoDaCondicao, fontes: FontesDosUsos): Promise<GravacaoDoEditor> {
  const desfazerTudo = await gravarRenomeacao(salvo, final, feita, fontes)
  if (desfazerTudo === null) return { tipo: 'falhou', texto: 'Não deu para renomear: alguma condição não passou na leitura, ou a lista está cheia.' }
  espalharGravada(final, salvo)
  return {
    tipo: 'gravou',
    texto: `"${final.nome}" salva e renomeada em ${quantos(feita.trocados.length, 'lugar', 'lugares')}.`,
    desfazer: () => {
      desfazerTudo()
      lembrarVersaoDeAntes(final)
      // O nome de antes volta também nos tokens (a cópia inteira e o prazo) e nos selos das batalhas ligadas.
      trocarCondicaoEmTodasAsCenas(salvo)
      renomearSelosNasBatalhas(final.nome, salvo.nome)
      return { salvo, texto: 'Renomear desfeito: o nome de antes voltou em todos os lugares.' }
    },
  }
}

const EM_CAMPO: EmCampoNoEditor = { quantos: selosComARegraDeAntes, atualizar: atualizarSelosEmCampo }

export function EditorDaCondicao({ abertura, onFechar, onSalvou, onApagar, personagens, motor, nota }: EditorDaCondicaoProps) {
  const criadas = useCondicoesPropriasStore((state) => state.catalogo)
  const catalogo = useMemo(() => catalogoDeCondicoes(criadas), [criadas])
  // LC (kit magnético): as condições do kit entram no "Começar de" como modelo, se o mestre ainda não tem uma com o nome.
  const comSombreadas = useMemo(() => comOsModelos(catalogoDeCondicoes(criadas, { comSombreadas: true }), CONDICOES_DO_KIT_MAGNETICO), [criadas])
  const fontes = useMemo(() => fontesDeAgora(personagens, criadas), [personagens, criadas])
  const nomeDaCondicao = useMemo(() => nomeDaCondicaoPosta(criadas), [criadas])
  const usosDe = useCallback(
    (salvo: CondicaoPropria): UsosNoEditor => ({
      usos: usosDaCondicao(salvo, fontes),
      fichas: (fontes.personagens ?? []).filter((personagem) => (personagem.condicoes ?? []).some((posta) => posta.condId === salvo.id)).length,
    }),
    [fontes],
  )

  /** O Salvar do catálogo: o nome trocado com uso pergunta pelos lugares; senão grava direto. */
  const gravar = (final: CondicaoPropria, salvo: CondicaoPropria | null): GravacaoDoEditor => {
    if (salvo !== null && chaveDaCondicao(salvo.nome) !== chaveDaCondicao(final.nome)) {
      const agora = fontesDeAgora(personagens, criadas)
      const feita = renomearCondicao(salvo, final.nome, agora)
      if (feita.motivo === 'renomeou' && feita.trocados.length > 0) {
        return {
          tipo: 'perguntar',
          pergunta: {
            texto: `"${salvo.nome}" aparece com o nome de antes em ${quantos(feita.trocados.length, 'lugar', 'lugares')}. Com o nome novo, eles deixam de achá-la, a não ser que mudem também.`,
            lugares: feita.trocados.map(nomeDoLugar),
            tambem: () => renomearNosLugares(salvo, final, feita, agora),
            soAqui: () => gravarSo(final, salvo, `"${final.nome}" salva. Os outros lugares ficaram com o nome de antes.`),
          },
        }
      }
    }
    return gravarSo(final, salvo, `"${final.nome}" salva no catálogo. Já dá para pôr na ficha, nas habilidades e nos itens.`)
  }

  return (
    <EditorPuroDaCondicao
      modo={{ tipo: 'catalogo', abertura, gravar }}
      catalogo={catalogo}
      comSombreadas={comSombreadas}
      usosDe={usosDe}
      nomeDaCondicao={nomeDaCondicao}
      onFechar={onFechar}
      onSalvou={onSalvou}
      onApagar={onApagar}
      motor={motor}
      nota={nota}
      emCampo={EM_CAMPO}
      AvisoDoEfeito={EfeitoDesligadoNaAventura}
    />
  )
}

/**
 * Abre o editor fora da árvore de quem chamou (o menu do token fecha ao clicar fora, e levaria o editor junto):
 * uma raiz própria no `body`, desmontada ao fechar.
 */
export function abrirEditorDaCondicao(props: Omit<EditorDaCondicaoProps, 'onFechar'> & { onFechar?: () => void }): void {
  const lugar = document.createElement('div')
  document.body.append(lugar)
  const raiz = createRoot(lugar)
  const fechar = () => {
    props.onFechar?.()
    // Fora do evento que pediu: desmontar a raiz no meio do próprio render dela é proibido.
    window.setTimeout(() => {
      raiz.unmount()
      lugar.remove()
    }, 0)
  }
  raiz.render(<EditorDaCondicao {...props} onFechar={fechar} />)
}

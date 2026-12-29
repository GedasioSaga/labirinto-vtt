import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { ITEM_SEM_NOME, MUNICOES_POR_ARMA_MAX, type ItemDoCatalogo } from '../lib/acervoDeItens'
import { useAcervoDeItensStore } from '../stores/acervoDeItensStore'
import { regraDaCoisa } from '../lib/livros/catalogo'
import { gravarRegraDaArma } from '../stores/armasNaFonte'
import { useCatalogoStore } from '../stores/catalogoStore'
import { sistemaPorId, useRpgStore } from '../stores/rpgStore'
import { mochilaMoraNaFicha, useAdventureStore } from '../stores/adventureStore'
import { useCondicoesPropriasStore } from '../stores/condicoesPropriasStore'
import { cleanItemName, ITEM_DESCRICAO_MAX, ITEM_NAME_MAX_LENGTH, ITEM_QUANTIDADE_MAX } from '../lib/items'
import type { AlvoDoAcervo } from '../lib/party'
import { ALVOS_MAX } from '../lib/batalha/combate'
import { testeNoBoneco } from '../lib/batalha/aoAcertarDoItem'
import { novoPersonagem } from '../lib/personagem'
// Rework das condições (E7): registra as criadas da pasta nos seletores; só o app abre este editor.
import './batalha/editor/pecas/condicoesDoApp'
import { CampoDeEtiquetas } from './SugestoesDeEtiqueta'
import { TIPOS_QUE_EMPILHAM, PARTES_DO_EQUIPAMENTO, type AtaqueDoItem, type BonusDoEquipamento } from '../lib/itens/modelo'
import {
  ACOES_DO_ITEM,
  alcanceGuardado,
  alcanceLido,
  frasesDoItem,
  itemComOsCamposAntigos,
  itemParaOEditor,
  NUMERO_DO_ITEM_MAX,
  PECAS_POR_BLOCO_MAX,
  PENTE_MAX,
  ROTULO_DA_PARTE,
  ROTULO_DO_BONUS,
  TIPOS_QUE_ATACAM,
  type OndeDaPeca,
} from '../lib/itens/editorDoItem'
import { primeiroNumero } from '../lib/itens/conversao/comum'
import { ehDeMetal } from '../regras/metalNaMochila'
import { CampoDoAlcance } from './batalha/alcance/CampoDoAlcance'
import { CampoInteiro, Marcar } from './batalha/blocos/controles'
import { ImagemOuIniciais } from './FichaPecas'
import { CloseIcon } from './icons'
import { PinImageDrop } from './PinImageDrop'
import { DarAFichas } from './DarAFichas'
// Fase 3 da arrumação: os pedaços da janela moram em janelaDoItem/ (contas, campos, ganchos, luz e peças).
import { CAMPOS_FIXOS_DO_BONUS, chaveDoAlvo, comEtiquetas, comLuz, comMetal, comoOpcoes, comOutroTipo, comPecas, FOCAVEIS, mensagemDe, MODOS_DA_BALA, precoDoTexto, TIPOS_COM_ETIQUETA } from './janelaDoItem/ajudantes'
import { CampoEscolha, CamposDaRecarga, CamposDoAtaque, EscolhaDoTipo, PainelConfira, Secao } from './janelaDoItem/campos'
import { useMunicoesDoAcervo, useNomesDasCondicoes, useSistemaDoEditor } from './janelaDoItem/ganchos'
import { LuzDoItemCampos } from './janelaDoItem/LuzDoItemCampos'
import { PecasDoBloco } from './janelaDoItem/pecasDoBloco'
import './ItemDoCatalogoDialog.css'

/**
 * O EDITOR DO ITEM (docs/design/itens-rework/PLANO.md, etapa E2; protótipo aprovado
 * docs/design/itens-rework/prototipo.html). Primeiro o mestre diz o que o item É (o tipo); só
 * aparecem os campos daquele tipo, uma vez cada: dano, ação e alcance do ataque; o golpe da
 * híbrida; o pente e a recarga; o dano da bala; o uso do consumível; o que a roupa dá; e o "Ao
 * acertar" ou "Ao usar", com as mesmas peças das técnicas. Trocar de tipo esconde o que não serve
 * e não apaga: voltando, os números estão lá. "O que acontece" é a frase do item, ao vivo.
 *
 * O Acervo é a fonte: salvar aqui atualiza as cópias nas mochilas sozinho (`stores/itensNaFonte.ts`).
 * Até a batalha passar a ler os blocos (E6), o Salvar também põe em dia os campos de antes
 * (`itemComOsCamposAntigos`) e o dano na regra do livro ligada, para a mesa não divergir.
 *
 * A imagem chega pelos três caminhos da do token (colar, soltar, escolher), até 2 MB.
 */

export interface ItemDoCatalogoDialogProps {
  item: ItemDoCatalogo
  /** Item que ainda não está no acervo: sem "Apagar" nem "Dar", e o Salvar cria. */
  novo: boolean
  categorias: readonly string[]
  alvos: readonly AlvoDoAcervo[]
  onSalvar: (item: ItemDoCatalogo) => Promise<void>
  onApagar: () => Promise<void>
  /**
   * `false` = não deu (o token saiu da cena). Sem ele a janela não mostra o
   * "Dar a…": a página Itens do livro já põe na mochila pelo "Pôr em".
   */
  onDar?: (alvo: AlvoDoAcervo, quantidade: number) => boolean
  onClose: () => void
  /** Colar ou soltar: grava a imagem e devolve a referência. */
  imagemDoBlob: (fonte: Blob) => Promise<string>
  /** "Escolher imagem…": `null` = cancelou. */
  escolherImagem: () => Promise<string | null>
}

export function ItemDoCatalogoDialog({ item, novo, alvos, onSalvar, onApagar, onDar, onClose, imagemDoBlob, escolherImagem }: ItemDoCatalogoDialogProps) {
  const tituloId = useId()
  const idBase = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const apertouNoFundo = useRef(false)
  const sistema = useSistemaDoEditor()
  const livroAberto = useCatalogoStore((state) => (state.podeGravar ? state.sistemaId : null))
  const entradasDoLivro = useCatalogoStore((state) => state.itens)
  const regraDoLivro = useMemo(() => {
    const entrada = regraDaCoisa(entradasDoLivro, item.id)
    return entrada !== undefined && entrada.tipo === 'arma' ? entrada : undefined
  }, [entradasDoLivro, item.id])
  const [aberto] = useState(() => itemParaOEditor(item, regraDoLivro))
  const [rascunho, setRascunho] = useState(aberto.item)
  /** ITENS REFEITOS, E6c: o último "Testar no boneco", preso ao rascunho que testou (mexeu no item, o resultado some). */
  const [teste, setTeste] = useState<{ de: typeof rascunho; linhas: string[] } | null>(null)
  const criadas = useCondicoesPropriasStore((state) => state.catalogo)
  /** O item como está gravado (o de abrir, completado; depois, o último salvo): "mudou" compara com ele. */
  const [gravado, setGravado] = useState(aberto.item)
  /** O editor montou peças do texto de antes (a bala de prata): há o que salvar mesmo sem o mestre mexer. */
  const [montouAoAbrir, setMontouAoAbrir] = useState(aberto.avisos.length > 0)
  const [precoTexto, setPrecoTexto] = useState(item.preco === null ? '' : String(item.preco))
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [confirmarApagar, setConfirmarApagar] = useState(false)
  // Itens refeitos (E3): a ficha recebe pelo "Dar a…" das fichas (`DarAFichas`); aqui ficam só os tokens SEM ficha (A3).
  // Antes da migração (a mochila ainda mora no boneco), a ficha não é a dona: tudo vai pelo token, como antes.
  const mochilaNaFicha = useAdventureStore(mochilaMoraNaFicha)
  const semFicha = useMemo(() => (mochilaNaFicha ? alvos.filter((alvo) => alvo.personagemId === undefined) : alvos), [alvos, mochilaNaFicha])
  const [alvoEscolhido, setAlvoEscolhido] = useState(semFicha[0] === undefined ? '' : chaveDoAlvo(semFicha[0]))
  const [quantidade, setQuantidade] = useState(1)
  const [resultadoDoDar, setResultadoDoDar] = useState<string | null>(null)
  const condicoes = useNomesDasCondicoes()
  const acervo = useAcervoDeItensStore((state) => state.itens)
  const municoes = useMunicoesDoAcervo(rascunho.id)
  const atributos = useMemo(() => sistema.atributos.map((atributo) => ({ valor: atributo.id, rotulo: atributo.nome })), [sistema])
  const nomeDoAtributo = useMemo(() => {
    const porId = new Map(sistema.atributos.map((atributo) => [atributo.id, atributo.nome]))
    return (id: string) => porId.get(id) ?? id
  }, [sistema])

  const preco = precoDoTexto(precoTexto)
  // O que o editor só completou ao abrir (os blocos de partida do tipo) não conta como mudança; o que ele montou do texto de antes, sim.
  const mudou = novo || rascunho !== gravado || montouAoAbrir || preco !== gravado.preco
  const tipo = rascunho.tipo

  useEffect(() => {
    const quemAbriu = document.activeElement
    dialogRef.current?.focus()
    return () => {
      if (quemAbriu instanceof HTMLElement && quemAbriu !== document.body && quemAbriu.isConnected) quemAbriu.focus()
    }
  }, [])

  /**
   * O botão apertado fica desligado enquanto grava (e o Salvar continua
   * desligado depois, sem mudança) e o foco cai no corpo da página. Ali o Esc
   * não chega à janela: no mundo do livro ele fechava o livro inteiro. Acabou
   * de gravar e o foco está num botão desligado ou no corpo: volta para a janela.
   */
  useEffect(() => {
    if (ocupado) return
    const ativo = document.activeElement
    if (ativo === null || ativo === document.body || ativo.matches(':disabled')) dialogRef.current?.focus()
  }, [ocupado])

  // LC-3 (nº 15): a peça Condição diz o que a criada do mestre faz (as mesmas `criadas` do "Testar no boneco").
  const frases = useMemo(
    () =>
      frasesDoItem(rascunho, {
        nomeDoItem: (id) => acervo.find((candidato) => candidato.id === id)?.nome ?? null,
        nomeDoAtributo,
        armasQueAceitam: (municaoId) => acervo.filter((arma) => arma.id !== rascunho.id && (arma.pente?.aceita ?? arma.municoes ?? []).includes(municaoId)).map((arma) => arma.nome),
        criadas,
      }),
    [rascunho, acervo, nomeDoAtributo, criadas],
  )

  const trocarImagem = async (pegar: () => Promise<string | null>) => {
    setErro(null)
    setOcupado(true)
    try {
      const imagem = await pegar()
      if (imagem !== null) setRascunho((atual) => ({ ...atual, imagem }))
    } catch (falha) {
      setErro(mensagemDe(falha))
    } finally {
      setOcupado(false)
    }
  }

  /** O dano da arma na regra do livro ligada, quando ela guarda só um número (a fórmula escrita à mão fica). */
  const levarODanoAoLivro = async (salvo: ItemDoCatalogo) => {
    if (regraDoLivro === undefined || livroAberto === null || salvo.ataque === undefined || salvo.tipo === undefined || !TIPOS_QUE_ATACAM.has(salvo.tipo)) return
    const sistemaDoLivro = sistemaPorId(useRpgStore.getState().biblioteca, livroAberto)
    if (sistemaDoLivro === undefined) return
    const danoAntes = (regraDoLivro.campos.dano ?? '').trim()
    if (danoAntes !== '' && !/^\d+$/.test(danoAntes)) return
    if (primeiroNumero(danoAntes) === salvo.ataque.dano) return
    await gravarRegraDaArma({ ...regraDoLivro, campos: { ...regraDoLivro.campos, dano: String(salvo.ataque.dano) } }, sistemaDoLivro)
  }

  const salvar = async () => {
    if (preco === undefined) {
      setErro('O preço é um número inteiro de berries (ou vazio, sem preço).')
      return
    }
    if (tipo === undefined) {
      setErro('Escolha o que o item é (o tipo) para salvar.')
      return
    }
    setErro(null)
    setOcupado(true)
    try {
      const salvo = itemComOsCamposAntigos({ ...rascunho, nome: cleanItemName(rascunho.nome) || ITEM_SEM_NOME, preco }, nomeDoAtributo)
      await onSalvar(salvo)
      await levarODanoAoLivro(salvo)
      // Com o salvo como base, "nada mudou" volta a valer e o "Dar" libera.
      setRascunho(salvo)
      setGravado(salvo)
      setMontouAoAbrir(false)
      if (novo) onClose()
    } catch (falha) {
      setErro(mensagemDe(falha))
    } finally {
      setOcupado(false)
    }
  }

  const apagar = async () => {
    setOcupado(true)
    try {
      await onApagar()
      onClose()
    } catch (falha) {
      setErro(mensagemDe(falha))
      setOcupado(false)
    }
  }

  const dar = () => {
    const alvo = semFicha.find((candidato) => chaveDoAlvo(candidato) === alvoEscolhido)
    if (alvo === undefined || onDar === undefined) return
    const quantos = item.empilhavel ? quantidade : 1
    const deu = onDar(alvo, quantos)
    setResultadoDoDar(deu ? `Dado a ${alvo.nome}${quantos > 1 ? ` (×${quantos})` : ''}.` : `Não deu: ${alvo.nome} não está mais na cena.`)
  }

  const tecla = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const focaveis = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCAVEIS) ?? [])
    const primeiro = focaveis[0]
    const ultimo = focaveis[focaveis.length - 1]
    if (primeiro === undefined || ultimo === undefined) return
    if (event.shiftKey && (document.activeElement === primeiro || document.activeElement === dialogRef.current)) {
      event.preventDefault()
      ultimo.focus()
    } else if (!event.shiftKey && document.activeElement === ultimo) {
      event.preventDefault()
      primeiro.focus()
    }
  }

  const cliqueNoFundo = (event: MouseEvent<HTMLDivElement>) => {
    if (apertouNoFundo.current && event.target === event.currentTarget) onClose()
    apertouNoFundo.current = false
  }

  const mudarAtaque = (ataque: AtaqueDoItem) => setRascunho((atual) => ({ ...atual, ataque }))
  const empilhaSozinho = tipo !== undefined && TIPOS_QUE_EMPILHAM.has(tipo)
  const blocoDasPecas: OndeDaPeca | null = tipo === 'consumivel' ? 'uso' : tipo !== undefined && tipo !== 'equipamento' && tipo !== 'outros' ? 'acerto' : null
  const marcarMunicao = (id: string, marcada: boolean) =>
    setRascunho((atual) => {
      if (atual.pente === undefined) return atual
      const aceita = marcada ? [...atual.pente.aceita, id].slice(0, MUNICOES_POR_ARMA_MAX) : atual.pente.aceita.filter((escolhida) => escolhida !== id)
      return { ...atual, pente: { ...atual.pente, aceita } }
    })
  const mudarBonus = (indice: number, bonus: BonusDoEquipamento) =>
    setRascunho((atual) => (atual.equipamento === undefined ? atual : { ...atual, equipamento: { ...atual.equipamento, bonus: atual.equipamento.bonus.map((antes, i) => (i === indice ? bonus : antes)) } }))
  const confira = rascunho.confira ?? []

  return createPortal(
    <div className="lb-dialog-backdrop" onMouseDown={(event) => (apertouNoFundo.current = event.target === event.currentTarget)} onClick={cliqueNoFundo}>
      <div ref={dialogRef} className="lb-panel lb-dialog lb-item-janela lb-edi" role="dialog" aria-modal="true" aria-labelledby={tituloId} tabIndex={-1} onKeyDown={tecla}>
        <header className="lb-dialog__head lb-item-janela__topo">
          <h2 id={tituloId} className="lb-dialog__title">
            {novo ? 'Item novo' : `Editar ${item.nome}`}
          </h2>
          <button type="button" className="lb-iconbtn lb-iconbtn--sm" aria-label="Fechar" onClick={onClose}>
            <CloseIcon size={16} />
          </button>
        </header>
        <div className="lb-dialog__body lb-scroll lb-item-janela__corpo">
          {confira.length > 0 && (
            <PainelConfira
              lista={confira}
              onConferido={(indice) =>
                setRascunho((atual) => {
                  const resto = (atual.confira ?? []).filter((_, i) => i !== indice)
                  const { confira: _antes, ...sem } = atual
                  return resto.length === 0 ? sem : { ...sem, confira: resto }
                })
              }
            />
          )}
          {montouAoAbrir && aberto.avisos.map((aviso) => (
            <p key={aviso} className="lb-edi-aviso" role="status">
              {aviso}
            </p>
          ))}
          <EscolhaDoTipo tipo={tipo} onEscolher={(novoTipo) => setRascunho((atual) => (atual.tipo === novoTipo ? atual : comOutroTipo(atual, novoTipo)))} />

          <Secao titulo="Nome, imagem e preço">
            <div className="lb-item-janela__imagem-linha">
              <div className="lb-item-janela__imagem">
                <ImagemOuIniciais imagem={rascunho.imagem} nome={rascunho.nome} alt={`Imagem de ${rascunho.nome}`} />
              </div>
              <div className="lb-item-janela__imagem-acoes">
                <PinImageDrop rotulo="Colar ou soltar imagem do item" onImage={(fonte) => void trocarImagem(() => imagemDoBlob(fonte))} />
                <div className="lb-item-janela__botoes">
                  <button type="button" className="lb-btn lb-btn--compact" disabled={ocupado} onClick={() => void trocarImagem(escolherImagem)}>
                    {rascunho.imagem === null ? 'Escolher imagem…' : 'Trocar imagem…'}
                  </button>
                  {rascunho.imagem !== null && (
                    <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => setRascunho({ ...rascunho, imagem: null })}>
                      Tirar imagem
                    </button>
                  )}
                </div>
                <p className="lb-field__hint">PNG, JPG, WEBP ou GIF, até 2 MB.</p>
              </div>
            </div>
            <div className="lb-item-janela__linha">
              <label className="lb-field" htmlFor={`${idBase}-nome`}>
                <span className="lb-label">Nome</span>
                <input id={`${idBase}-nome`} className="lb-input" value={rascunho.nome} maxLength={ITEM_NAME_MAX_LENGTH} placeholder="Ex.: Bala de Prata" onChange={(event) => setRascunho({ ...rascunho, nome: event.target.value })} />
              </label>
              <label className="lb-field" htmlFor={`${idBase}-preco`}>
                <span className="lb-label">Preço (berries)</span>
                <input id={`${idBase}-preco`} className="lb-input" inputMode="numeric" placeholder="Sem preço" value={precoTexto} aria-invalid={preco === undefined} onChange={(event) => setPrecoTexto(event.target.value)} />
              </label>
            </div>
          </Secao>

          {tipo === 'hibrida' && rascunho.golpe !== undefined && (
            <Secao titulo="Como golpeia" sub="O golpe corpo a corpo da híbrida. Não gasta bala.">
              <div className="lb-edi-grade">
                <CampoInteiro rotulo="Dano do golpe" valor={rascunho.golpe.dano} minimo={0} maximo={NUMERO_DO_ITEM_MAX} onChange={(dano) => setRascunho((atual) => (atual.golpe === undefined ? atual : { ...atual, golpe: { ...atual.golpe, dano } }))} />
                <CampoEscolha rotulo="Soma no golpe" valor={rascunho.golpe.soma} opcoes={[{ valor: '', rotulo: 'Nada' }, ...atributos]} onMudar={(soma) => setRascunho((atual) => (atual.golpe === undefined ? atual : { ...atual, golpe: { ...atual.golpe, soma } }))} />
                <CampoEscolha rotulo="Ação" valor={rascunho.golpe.acao} opcoes={comoOpcoes(ACOES_DO_ITEM)} onMudar={(acao) => setRascunho((atual) => (atual.golpe === undefined ? atual : { ...atual, golpe: { ...atual.golpe, acao } }))} />
                {/* Bugs de 28/11/2026: o teto de alvos do golpe; o item de antes, sem ele, mostra o do tiro até mexer. */}
                <CampoInteiro rotulo="Alvos do golpe" valor={rascunho.golpe.alvos ?? rascunho.ataque?.alvos ?? 1} minimo={1} maximo={ALVOS_MAX} onChange={(alvos) => setRascunho((atual) => (atual.golpe === undefined ? atual : { ...atual, golpe: { ...atual.golpe, alvos } }))} />
              </div>
              <CampoDoAlcance
                valor={alcanceLido(rascunho.golpe.alcance)}
                cor="azul"
                onChange={(nova) =>
                  setRascunho((atual) => {
                    if (atual.golpe === undefined) return atual
                    const { alcance: _antes, ...sem } = atual.golpe
                    return { ...atual, golpe: nova === null ? sem : { ...sem, alcance: alcanceGuardado(nova) } }
                  })
                }
              />
            </Secao>
          )}

          {tipo !== undefined && TIPOS_QUE_ATACAM.has(tipo) && rascunho.ataque !== undefined && <CamposDoAtaque tipo={tipo} ataque={rascunho.ataque} atributos={atributos} onMudar={mudarAtaque} />}

          {(tipo === 'fogo' || tipo === 'hibrida') && rascunho.pente !== undefined && (
            <Secao titulo="Munição e recarga" sub="A arma só diz quais balas servem e quantas cabem no pente. As balas moram na mochila e vão para o pente na recarga.">
              <div className="lb-edi-grade">
                <CampoInteiro rotulo="Capacidade do pente" valor={rascunho.pente.capacidade} minimo={1} maximo={PENTE_MAX} onChange={(capacidade) => setRascunho((atual) => (atual.pente === undefined ? atual : { ...atual, pente: { ...atual.pente, capacidade } }))} />
                <CamposDaRecarga recarga={rascunho.pente.recarga} ajudaDoTempo="Até a arma poder atirar de novo." onMudar={(recarga) => setRascunho((atual) => (atual.pente === undefined ? atual : { ...atual, pente: { ...atual.pente, recarga } }))} />
              </div>
              <fieldset className="lb-item-janela__municoes">
                <legend className="lb-label">Munições que aceita</legend>
                {municoes.length === 0 ? (
                  <p className="lb-field__hint">Nenhuma munição no Acervo ainda. Crie uma com Novo item, tipo Munição.</p>
                ) : (
                  municoes.map((municao) => (
                    <label key={municao.id} className="lb-item-janela__marca">
                      <input type="checkbox" checked={rascunho.pente?.aceita.includes(municao.id) === true} onChange={(event) => marcarMunicao(municao.id, event.target.checked)} />
                      <span>{municao.nome}</span>
                    </label>
                  ))
                )}
              </fieldset>
            </Secao>
          )}

          {tipo === 'arremesso' && (
            <Secao titulo="Recarga" sub="Quanto custa ter o próximo na mão. Fora da batalha é na hora.">
              <div className="lb-edi-grade">
                <CamposDaRecarga
                  recarga={rascunho.arremesso?.recarga}
                  ajudaDoTempo={rascunho.arremesso?.volta === true ? 'Quando volta para a mão.' : 'Até o próximo ir para a mão.'}
                  onMudar={(recarga) => setRascunho((atual) => ({ ...atual, arremesso: { ...atual.arremesso, recarga } }))}
                />
              </div>
              <Marcar
                rotulo={rascunho.arremesso?.volta === true ? 'Volta para a mão: como um boomerang, não sai da mochila' : 'Volta para a mão (desligado: cada um que é jogado sai da mochila)'}
                marcado={rascunho.arremesso?.volta === true}
                onChange={(volta) =>
                  setRascunho((atual) => {
                    const { volta: _antes, ...sem } = atual.arremesso ?? {}
                    return { ...atual, arremesso: volta ? { ...sem, volta: true } : sem }
                  })
                }
              />
            </Secao>
          )}

          {tipo === 'municao' && rascunho.bala !== undefined && (
            <Secao titulo="Dano da bala" sub="Ação, alvos e alcance vêm da arma que atira. Aqui fica só o que a bala muda.">
              <div className="lb-edi-seg" role="radiogroup" aria-label="Como a bala mexe no dano">
                {MODOS_DA_BALA.map(({ modo, rotulo }) => (
                  <button key={modo} type="button" role="radio" aria-checked={rascunho.bala?.modo === modo} onClick={() => setRascunho((atual) => (atual.bala === undefined ? atual : { ...atual, bala: { ...atual.bala, modo } }))}>
                    {rotulo}
                  </button>
                ))}
              </div>
              <div className="lb-edi-grade">
                {rascunho.bala.modo !== 'atributo' ? (
                  <CampoInteiro rotulo={rascunho.bala.modo === 'soma' ? 'Quanto soma' : 'Dano novo'} valor={rascunho.bala.valor} minimo={0} maximo={NUMERO_DO_ITEM_MAX} onChange={(valor) => setRascunho((atual) => (atual.bala === undefined ? atual : { ...atual, bala: { ...atual.bala, valor } }))} />
                ) : (
                  <>
                    <CampoEscolha rotulo="Atributo" valor={rascunho.bala.atributo ?? ''} opcoes={atributos} onMudar={(atributo) => setRascunho((atual) => (atual.bala === undefined ? atual : { ...atual, bala: { ...atual.bala, atributo } }))} />
                    <CampoInteiro rotulo="Dividido por" valor={rascunho.bala.divisor ?? 1} minimo={1} maximo={10} onChange={(divisor) => setRascunho((atual) => (atual.bala === undefined ? atual : { ...atual, bala: { ...atual.bala, divisor } }))} />
                  </>
                )}
              </div>
              <Marcar
                rotulo="Perfurante: o tiro vai direto no HP, sem gastar o Escudo"
                marcado={rascunho.bala.perfurante === true}
                onChange={(marcado) =>
                  setRascunho((atual) => {
                    if (atual.bala === undefined) return atual
                    const { perfurante: _antes, ...semPerfurar } = atual.bala
                    return { ...atual, bala: marcado ? { ...semPerfurar, perfurante: true } : semPerfurar }
                  })
                }
              />
              <p className="lb-field__hint">Para uma arma aceitar esta bala, marque-a na arma, em Munição e recarga.</p>
            </Secao>
          )}

          {tipo === 'consumivel' && rascunho.uso !== undefined && (
            <Secao titulo="Como usa" sub="Ação e alcance ficam só aqui. O que ele faz vai em Ao usar, logo abaixo. Sem efeito, usar não gasta e o mestre narra.">
              <div className="lb-edi-grade">
                <CampoEscolha rotulo="Ação na batalha" valor={rascunho.uso.acao} opcoes={comoOpcoes(ACOES_DO_ITEM)} onMudar={(acao) => setRascunho((atual) => (atual.uso === undefined ? atual : { ...atual, uso: { ...atual.uso, acao } }))} />
                <div className="lb-field">
                  <span className="lb-label">Onde dá para usar</span>
                  <Marcar rotulo="Na batalha" marcado={rascunho.uso.onde.batalha} onChange={(batalha) => setRascunho((atual) => (atual.uso === undefined ? atual : { ...atual, uso: { ...atual.uso, onde: { ...atual.uso.onde, batalha } } }))} />
                  <Marcar rotulo="Fora da batalha" marcado={rascunho.uso.onde.fora} onChange={(fora) => setRascunho((atual) => (atual.uso === undefined ? atual : { ...atual, uso: { ...atual.uso, onde: { ...atual.uso.onde, fora } } }))} />
                </div>
              </div>
              <CampoDoAlcance
                valor={alcanceLido(rascunho.uso.alcance)}
                cor="verde"
                onChange={(nova) =>
                  setRascunho((atual) => {
                    if (atual.uso === undefined) return atual
                    const { alcance: _antes, ...sem } = atual.uso
                    return { ...atual, uso: nova === null ? sem : { ...sem, alcance: alcanceGuardado(nova) } }
                  })
                }
              />
            </Secao>
          )}

          {tipo === 'equipamento' && rascunho.equipamento !== undefined && (
            <Secao titulo="Como veste" sub="Sem regra inventada: a roupa dá só o que você escrever aqui, nos campos que a ficha já tem (CA, Escudo, Vantagem, atributos).">
              <CampoEscolha
                rotulo="Onde veste"
                valor={rascunho.equipamento.parte}
                opcoes={PARTES_DO_EQUIPAMENTO.map((parte) => ({ valor: parte, rotulo: ROTULO_DA_PARTE[parte] }))}
                onMudar={(texto) => {
                  const parte = PARTES_DO_EQUIPAMENTO.find((candidata) => candidata === texto)
                  if (parte !== undefined) setRascunho((atual) => (atual.equipamento === undefined ? atual : { ...atual, equipamento: { ...atual.equipamento, parte } }))
                }}
              />
              {rascunho.equipamento.bonus.length === 0 ? (
                <p className="lb-edi-nota">Nenhum bônus ainda: vestida, não muda nada na ficha.</p>
              ) : (
                <ul className="lb-edi-pecas">
                  {rascunho.equipamento.bonus.map((bonus, indice) => (
                    <li key={indice} className="lb-edi-peca">
                      <div className="lb-edi-peca__campos">
                        <CampoEscolha
                          rotulo="Enquanto vestido, dá"
                          valor={bonus.campo === 'atributo' ? `atributo:${bonus.em ?? ''}` : bonus.campo}
                          opcoes={[...CAMPOS_FIXOS_DO_BONUS.map((campo) => ({ valor: campo, rotulo: ROTULO_DO_BONUS[campo] })), ...atributos.map((atributo) => ({ valor: `atributo:${atributo.valor}`, rotulo: atributo.rotulo }))]}
                          onMudar={(texto) => {
                            const campo = CAMPOS_FIXOS_DO_BONUS.find((candidato) => candidato === texto)
                            mudarBonus(indice, campo !== undefined ? { campo, n: bonus.n } : { campo: 'atributo', n: bonus.n, em: texto.replace(/^atributo:/, '') })
                          }}
                        />
                        {bonus.campo === 'vantagem' || bonus.campo === 'desvantagem' ? (
                          <label className="lb-field">
                            <span className="lb-label">Em</span>
                            <input className="lb-input" maxLength={30} value={bonus.em ?? ''} placeholder="Ex.: Furtividade" onChange={(event) => mudarBonus(indice, { ...bonus, em: event.target.value })} />
                          </label>
                        ) : (
                          <CampoInteiro rotulo="Quanto" valor={bonus.n} minimo={-20} maximo={99} onChange={(n) => mudarBonus(indice, { ...bonus, n })} />
                        )}
                      </div>
                      <button
                        type="button"
                        className="lb-iconbtn lb-iconbtn--sm"
                        aria-label="Tirar este bônus"
                        onClick={() => setRascunho((atual) => (atual.equipamento === undefined ? atual : { ...atual, equipamento: { ...atual.equipamento, bonus: atual.equipamento.bonus.filter((_, i) => i !== indice) } }))}
                      >
                        <CloseIcon size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="lb-edi-mais">
                <button
                  type="button"
                  className="lb-btn lb-btn--compact"
                  disabled={rascunho.equipamento.bonus.length >= PECAS_POR_BLOCO_MAX}
                  onClick={() => setRascunho((atual) => (atual.equipamento === undefined ? atual : { ...atual, equipamento: { ...atual.equipamento, bonus: [...atual.equipamento.bonus, { campo: 'ca', n: 1 }] } }))}
                >
                  + Bônus
                </button>
              </div>
            </Secao>
          )}

          {blocoDasPecas !== null && (
            <PecasDoBloco
              onde={blocoDasPecas}
              guardadas={blocoDasPecas === 'uso' ? rascunho.aoUsar : rascunho.aoAcertar}
              item={rascunho}
              condicoes={condicoes}
              sistema={sistema}
              onMudar={(pecas) => setRascunho((atual) => comPecas(atual, blocoDasPecas, pecas))}
            />
          )}

          {tipo !== undefined && (
            <Secao titulo="Opções">
              <LuzDoItemCampos idBase={idBase} luz={rascunho.luz} onMudar={(luz) => setRascunho((atual) => comLuz(atual, luz))} />
              <Marcar
                rotulo="Empilha na mochila: vários ocupam uma vaga só, com o número"
                marcado={rascunho.empilhavel}
                bloqueio={empilhaSozinho ? 'Liga sozinho neste tipo.' : null}
                onChange={(empilhavel) => setRascunho((atual) => ({ ...atual, empilhavel }))}
              />
              <Marcar
                rotulo="É de metal: faz apitar o detector que só apita com metal"
                marcado={ehDeMetal(rascunho)}
                bloqueio={null}
                onChange={(metal) => setRascunho((atual) => comMetal(atual, metal))}
              />
              {/* Kit magnético (D5): o material da arma, da armadura e da munição ("Metálico"), lido pelas regras «só em». */}
              {TIPOS_COM_ETIQUETA.has(tipo) && (
                <CampoDeEtiquetas
                  idBase={`${idBase}-etiquetas`}
                  etiquetas={rascunho.etiquetas ?? []}
                  dica="O material ou o jeito do item (Metálico, Madeira). Vale com ele equipado e no golpe com ele: as regras «só em quem é…» e «com Metálico» leem daqui."
                  onMudar={(etiquetas) => setRascunho((atual) => comEtiquetas(atual, etiquetas))}
                />
              )}
            </Secao>
          )}

          <Secao titulo="Descrição" sub={tipo === 'outros' ? 'Para Outros, é o que vale. Escreva como o item é.' : 'Opcional. Só para ambientar: as regras já estão nos campos.'}>
            <label className="lb-field" htmlFor={`${idBase}-descricao`}>
              <span className="lb-label lb-edi-sr">Descrição</span>
              <textarea id={`${idBase}-descricao`} className="lb-input lb-textarea" value={rascunho.descricao} maxLength={ITEM_DESCRICAO_MAX} placeholder="Ex.: Pau com pano embebido em óleo." onChange={(event) => setRascunho({ ...rascunho, descricao: event.target.value })} />
            </label>
          </Secao>

          {tipo !== undefined && (
            <section className="lb-edi-frase" aria-label="O que acontece">
              <p className="lb-label">O que acontece</p>
              <p aria-live="polite">{frases.join(' ')}</p>
              <button
                type="button"
                className="lb-btn lb-btn--compact"
                disabled={blocoDasPecas !== 'acerto'}
                aria-describedby={`${idBase}-testar`}
                onClick={() => setTeste({ de: rascunho, linhas: testeNoBoneco(novoPersonagem(sistema, 'npc', 'Boneco de treino'), rascunho.nome, rascunho, criadas).linhas })}
              >
                Testar no boneco de treino
              </button>
              <span id={`${idBase}-testar`} className="lb-field__hint">
                {blocoDasPecas === 'acerto' ? 'O boneco tem 100 de vida e não reage: o acerto passa pelas mesmas regras da batalha.' : 'O teste no boneco é para o que acerta: armas, arremesso e munição.'}
              </span>
              {teste !== null && teste.de === rascunho && (
                <ul className="lb-edi-teste" role="status" aria-label="Resultado do teste">
                  {teste.linhas.map((linha) => (
                    <li key={linha}>{linha}</li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {erro !== null && (
            <p className="lb-field__error" role="alert">
              {erro}
            </p>
          )}
          <div className="lb-item-janela__salvar">
            {!novo &&
              (confirmarApagar ? (
                <span className="lb-item-janela__confirma" role="group" aria-label="Confirmar apagar">
                  <span>Apagar do acervo? Quem já tem o item continua com ele.</span>
                  <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => setConfirmarApagar(false)}>
                    Manter
                  </button>
                  <button type="button" className="lb-btn lb-btn--danger lb-btn--compact" disabled={ocupado} onClick={() => void apagar()}>
                    Apagar
                  </button>
                </span>
              ) : (
                <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => setConfirmarApagar(true)}>
                  Apagar…
                </button>
              ))}
            <button type="button" className="lb-btn lb-btn--primary" disabled={ocupado || !mudou} onClick={() => void salvar()}>
              {novo ? 'Criar item' : 'Salvar'}
            </button>
          </div>
          {!novo && mochilaNaFicha && <DarAFichas item={acervo.find((salvo) => salvo.id === item.id) ?? item} bloqueado={mudou ? 'Salve antes de dar: a ficha recebe o item como ele está no acervo.' : null} />}
          {!novo && onDar !== undefined && semFicha.length > 0 && (
            <section className="lb-item-janela__dar" aria-labelledby={`${idBase}-dar`}>
              <h3 id={`${idBase}-dar`} className="lb-item-janela__subtitulo">
                {mochilaNaFicha ? 'Dar a um token sem ficha' : 'Dar a…'}
              </h3>
              <div className="lb-item-janela__linha">
                <select
                  className="lb-input"
                  aria-label="Personagem que recebe o item"
                  value={alvoEscolhido}
                  onChange={(event) => {
                    setAlvoEscolhido(event.target.value)
                    setResultadoDoDar(null)
                  }}
                >
                  {semFicha.map((alvo) => (
                    <option key={chaveDoAlvo(alvo)} value={chaveDoAlvo(alvo)}>
                      {alvo.nome} · {alvo.cena}
                    </option>
                  ))}
                </select>
                {item.empilhavel && (
                  <input
                    className="lb-input lb-item-janela__qtd"
                    type="number"
                    min={1}
                    max={ITEM_QUANTIDADE_MAX}
                    aria-label="Quantidade"
                    value={quantidade}
                    onChange={(event) => setQuantidade(Math.min(Math.max(Math.trunc(Number(event.target.value)) || 1, 1), ITEM_QUANTIDADE_MAX))}
                  />
                )}
                <button type="button" className="lb-btn" disabled={mudou} title={mudou ? 'Salve antes de dar.' : undefined} onClick={dar}>
                  Dar
                </button>
              </div>
              {mudou && <p className="lb-item-janela__dica">Salve antes de dar: o token recebe o item como ele está no acervo.</p>}
              <p className="lb-item-janela__resultado" aria-live="polite">
                {resultadoDoDar}
              </p>
            </section>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

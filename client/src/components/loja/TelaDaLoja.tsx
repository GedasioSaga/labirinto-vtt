/**
 * A TELA DO MESTRE: o Acervo de um lado, a loja no meio, os ajustes do outro. O que se muda na coisa muda em cima dela, e o que cada pessoa
 * olha e oferece aparece embaixo, na hora. Só muda o mapa (`mudarALoja`): quem conta para as jogadoras é a sessão.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { novoItemDoCatalogo, type ItemDoCatalogo } from '../../lib/acervoDeItens'
import { imagemDoItemDoBlob } from '../../lib/imagemDoItem'
import { LOJA_NOME_MAX, precoEmMoedas, semPreco } from '../../lib/loja'
import { Icone } from '../../loja/Icone'
import { TelaDela } from '../../loja/jogadora/TelaDela'
import '../../loja/loja.css'
import '../../loja/casa.css'
import { criarArrasto, type Arrasto } from '../../loja/palco/arrasto'
import type { NaBandeja, Palco } from '../../loja/palco/palco'
import { botao, el, icone } from '../../loja/palco/pecas'
import type { NomeDoIcone } from '../../loja/palco/tracos'
import type { MostraDaVitrine, OndeCai, PecaDaVitrine } from '../../loja/palco/vitrine'
import { usePalco } from '../../loja/usePalco'
import { LUGAR_DE_FABRICA } from '../../regras/loja/cenarios'
import * as M from '../../regras/loja/doMestre'
import { POR_PAGINA, prateleiraDe, prateleirasDe } from '../../regras/loja/doPino'
import { PRATELEIRA_NOME_MAX } from '../../regras/loja/leitura'
import { regrasDaLoja } from '../../regras/loja/regrasDoPino'
import { mexidaDaRenovacao } from '../../regras/loja/renovar'
import { PRIMEIRO_DIA } from '../../regras/colheita/registro'
import { lerOAcervoSeFaltar, useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { applyItemsInScene, useAdventureStore } from '../../stores/adventureStore'
import { useLojaAoVivoStore } from '../../stores/lojaAoVivoStore'
import { useMapStore } from '../../stores/mapStore'
import { useModelosDeLojaStore } from '../../stores/modelosDeLojaStore'
import type { LojaItem, Pin } from '../../types/map'
import { useImagemDaMesa } from '../ImagemDaMesa'
import { AcervoDaLoja } from './AcervoDaLoja'
import { AjustesDaLoja, type AbaDaLoja } from './AjustesDaLoja'
import { AoVivo } from './AoVivo'
import { Seg } from './campos'
import { coisaDaLoja, porQue, SO_MOEDAS_INTEIRAS, type Carga } from './tipos'
import { useGestosDaLoja } from './useGestosDaLoja'

const TEMPO_DO_RECADO_MS = 3200
const CONTAS = [{ texto: '−10%', vezes: 0.9, dica: 'Baixar 10%' }, { texto: '+10%', vezes: 1.1, dica: 'Subir 10%' }, { texto: 'Metade', vezes: 0.5, dica: 'Cortar pela metade' }]
type AlvoDoPreco = 'loja' | 'prateleira' | 'escolhidas'
type Alvo = OndeCai & { no: HTMLElement; nova?: true; dono?: true; fora?: true }

/** Várias de uma vez: a que já estava na loja fica como está, e o recado diz. */
const porExtenso = (novas: number, repetidas: number): string => {
  const entraram = novas === 0 ? 'Nada novo.' : novas === 1 ? '1 coisa na loja.' : `${novas} coisas na loja.`
  return repetidas === 0 ? entraram : `${entraram} ${repetidas === 1 ? '1 já estava aqui' : `${repetidas} já estavam aqui`}.`
}

const novoId = (): string => `item_${crypto.randomUUID()}`
const novaPrateleiraId = (): string => `s${crypto.randomUUID().slice(0, 8)}`
/** O preço que a plaqueta mostra; `null` = sem preço, e ela não vai à venda. */
const precoNaPlaqueta = (item: LojaItem): number | null => (semPreco(item) ? null : precoEmMoedas(item))
const SEM_PRECO = 'sem preço'
const semExtensao = (nome: string): string => nome.replace(/[.][a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim()

export default function TelaDaLoja({ pinId, aoFechar }: { pinId: string; aoFechar: () => void }) {
  const pin = useMapStore((s) => s.map.pins.find((p) => p.id === pinId))
  useEffect(() => {
    lerOAcervoSeFaltar()
    void useModelosDeLojaStore.getState().recarregar()
  }, [])
  const existe = pin !== undefined
  useEffect(() => {
    if (!existe) aoFechar()
  }, [existe, aoFechar])
  return pin === undefined ? null : <LojaAberta pin={pin} aoFechar={aoFechar} />
}

function LojaAberta({ pin, aoFechar }: { pin: Pin; aoFechar: () => void }) {
  const pinId = pin.id
  const map = useMapStore((s) => s.map)
  const acervo = useAcervoDeItensStore((s) => s.itens)
  const aoVivo = useLojaAoVivoStore((s) => s.lojas).find((l) => l.pinId === pinId && l.mapId === map.id)
  const loja = useMemo(() => M.lojaDoMestre(map, pin), [map, pin])
  const regras = useMemo(() => regrasDaLoja(map, pin), [map, pin])
  const prateleiras = prateleirasDe(loja)
  const dia = useAdventureStore((s) => s.adventure?.agenda?.agora.dia) ?? PRIMEIRO_DIA
  const renova = regras.renova.liga
  // O estoque do dia, também quando quem abre é o mestre. Fora do Ctrl+Z, como a entrada de uma jogadora: não foi uma edição dele.
  useEffect(() => {
    const { map: agora } = useMapStore.getState()
    const deAgora = agora.pins.find((p) => p.id === pinId)
    const mexida = !renova || deAgora === undefined ? null : mexidaDaRenovacao(deAgora, regrasDaLoja(agora, deAgora), dia)
    if (mexida !== null) applyItemsInScene({ mochilas: [], loja: mexida })
  }, [pinId, dia, renova])
  const { mudar, mudarRegra, andar } = useGestosDaLoja(pinId)

  const raiz = useRef<HTMLDivElement>(null)
  const vidro = useRef<HTMLDivElement>(null)
  const resolver = useImagemDaMesa()
  const { palco, versao } = usePalco(vidro, { tela: 'mestre', resolver, pinId, mudo: false })
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set())
  const [aba, setAba] = useState<AbaDaLoja>('lugar')
  const [renomeando, setRenomeando] = useState<string | null>(null)
  const [alvoDoPreco, setAlvoDoPreco] = useState<AlvoDoPreco>('loja')
  const [recado, setRecado] = useState<{ texto: string; ruim: boolean } | null>(null)
  const [espiando, setEspiando] = useState<string | null>(null)
  const ultima = useRef<string | null>(null)
  /** As que nasceram aqui, de uma imagem solta: o Acervo aprende o nome e o preço junto. */
  const nascidas = useRef(new Set<string>())
  const focarEm = useRef<string | null>(null)
  const arrasto = useRef<Arrasto<Carga> | null>(null)
  /** O campo do nome da prateleira. É o mesmo do começo ao fim: as abas se refazem em volta dele (a prateleira abriu, outra chegou), e o que já se escreveu fica. */
  const nomeando = useRef<{ id: string; no: HTMLInputElement; novo: boolean } | null>(null)
  const refazendo = useRef(false)

  const escolhidas = loja.itens.filter((item) => marcadas.has(item.id)).map((item) => item.id)
  const avisar = (texto: string, ruim = false): void => setRecado({ texto, ruim })
  const naAberta = palco?.vitrine.aberta()

  // ------------------------------------------------------------------ pôr, escolher e mudar
  const vindasDe = (coisas: readonly ItemDoCatalogo[]): LojaItem[] => coisas.map((coisa) => M.mercadoriaDoAcervo(coisa, useAcervoDeItensStore.getState().itens, novoId()))
  function chegaram(ids: readonly string[], novas: number, repetidas: number, de: HTMLCanvasElement | null | undefined): void {
    if (palco === null || ids.length === 0) return
    setMarcadas(new Set())
    palco.som.tocar(novas > 3 ? 'punhado' : 'pousa', 0.7)
    if (ids.length > 1) avisar(porExtenso(novas, repetidas))
    // Depois de a vitrine se refazer com elas.
    requestAnimationFrame(() => {
      palco.vitrine.achar(ids[ids.length - 1])
      const nicho = ids.length === 1 ? palco.vitrine.nichoDe(ids[0]) : null
      if (nicho === null) return
      if (novas === 0 || de === null || de === undefined) return palco.movimento.receber(nicho.quadro)
      nicho.no.dataset.espera = ''
      palco.movimento.voar(palco.fotos.copia(de), palco.movimento.lugarDe(de), palco.movimento.lugarDe(nicho.quadro), () => {
        delete nicho.no.dataset.espera
        palco.movimento.receber(nicho.quadro)
      }, { arco: 20, ms: 250 })
    })
  }
  function por(coisas: readonly ItemDoCatalogo[], de?: HTMLCanvasElement | null, onde: M.OndePor = { prateleira: naAberta }): string[] {
    const { ids, novas, repetidas } = M.porNaLoja(loja, vindasDe(coisas), onde)
    if (ids.length === 0) {
      avisar('A loja está cheia.', true)
      return []
    }
    // A mesma conta, na loja da hora de gravar.
    const vindas = vindasDe(coisas)
    let postas = { ids, novas, repetidas }
    mudar((l) => {
      const p = M.porNaLoja(l, vindas, onde)
      postas = p
      return p.loja
    })
    chegaram(postas.ids, postas.novas, postas.repetidas, de)
    return postas.ids
  }
  function porEmPrateleira(nome: string, coisas: readonly ItemDoCatalogo[]): void {
    const igual = nome === '' ? undefined : prateleiras.find((s) => s.nome === nome.trim().slice(0, PRATELEIRA_NOME_MAX))
    if (igual !== undefined) return void por(coisas, null, { prateleira: igual.id })
    if (!M.cabePrateleira(loja)) return avisar('Não cabe outra prateleira.', true)
    const id = novaPrateleiraId()
    const vindas = vindasDe(coisas)
    let postas: { ids: string[]; novas: number; repetidas: number } = { ids: [], novas: 0, repetidas: 0 }
    mudar((l) => {
      const p = M.porNaLoja(M.criarPrateleira(l, id, nome), vindas, { prateleira: id })
      postas = p
      return p.loja
    })
    chegaram(postas.ids, postas.novas, postas.repetidas, null)
    if (nome === '') abrirPrateleira(id)
  }
  function abrirPrateleira(id: string): void {
    setRenomeando(id)
    requestAnimationFrame(() => palco?.vitrine.abrir(id))
  }
  function criarPrateleira(comEstas: readonly string[] = []): void {
    if (!M.cabePrateleira(loja)) return avisar('Não cabe outra prateleira.', true)
    const id = novaPrateleiraId()
    mudar((l) => M.moverMercadorias(M.criarPrateleira(l, id, ''), comEstas, { prateleira: id }))
    abrirPrateleira(id)
  }
  function tirar(ids: readonly string[]): void {
    mudar((l) => M.tirarMercadorias(l, ids))
    palco?.som.tocar('pega', 0.6)
    setMarcadas(new Set())
  }
  function escolher(id: string): void {
    ultima.current = id
    setMarcadas(new Set([id]))
    setAba('coisa')
  }
  /** Muda o nome ou o preço pela plaqueta. O campo volta a mostrar o que a loja tem, e a plaqueta nova traz o que mudou. `false` = o que se escreveu não é preço. */
  function escrever(id: string, que: string, campo: HTMLInputElement): boolean {
    const texto = campo.value
    campo.value = campo.defaultValue
    const item = loja.itens.find((x) => x.id === id)
    if (item === undefined) return true
    if (que === 'preco' && M.precoEscrito(texto) === undefined) {
      avisar(SO_MOEDAS_INTEIRAS, true)
      return false
    }
    const nome = que === 'nome' && texto.trim() !== '' && texto !== item.nome ? texto.trim() : undefined
    const escrito = que === 'preco' && texto !== String(precoNaPlaqueta(item) ?? '') ? M.precoEscrito(texto) : undefined
    const preco = escrito === item.preco ? undefined : escrito
    if (nome === undefined && preco === undefined) return true
    const doAcervo = item.acervo !== undefined && nascidas.current.has(item.acervo.itemId) ? acervo.find((x) => x.id === item.acervo?.itemId) : undefined
    mudar((l) => M.mudarMercadorias(l, [id], { ...(nome === undefined ? {} : { nome }), ...(preco === undefined ? {} : { preco: doAcervo === undefined ? preco : '' }) }))
    if (doAcervo !== undefined) useAcervoDeItensStore.getState().salvarItem({ ...doAcervo, ...(nome === undefined ? {} : { nome }), ...(preco === undefined ? {} : { preco: preco === '' ? null : Number(preco) }) }).catch((erro: unknown) => avisar(porQue(erro), true))
    return true
  }
  /** Leva o cursor para o campo quando a plaqueta dele existir de novo. */
  const focarCampo = (chave: string): void => {
    focarEm.current = chave
    requestAnimationFrame(() => {
      if (focarEm.current !== chave) return
      focarEm.current = null
      const campo = palco?.vitrine.no.querySelector<HTMLInputElement>(`[data-k="${CSS.escape(chave)}"]`)
      campo?.focus({ preventScroll: true })
      campo?.select()
    })
  }
  /** Enter no nome vai ao preço; no preço, ao da coisa seguinte. Tab anda no mesmo campo. */
  function teclarNaPlaqueta(e: KeyboardEvent, campo: HTMLInputElement): void {
    const { m: id, que } = campo.dataset
    if (id === undefined || que === undefined || palco === null) return
    if (e.key === 'Escape') {
      e.stopPropagation()
      campo.value = campo.defaultValue
      return campo.blur()
    }
    if (e.key !== 'Enter' && (e.key !== 'Tab' || e.altKey)) return
    const campos = [...palco.vitrine.no.querySelectorAll<HTMLInputElement>('.plaqueta input')].filter((c) => c.dataset.que === que)
    const seguinte = e.key === 'Enter' && que === 'nome' ? `preco-${id}` : campos[campos.indexOf(campo) + (e.shiftKey ? -1 : 1)]?.dataset.k
    if (!escrever(id, que, campo)) {
      // Fica no mesmo campo, já escolhido, para escrever de novo.
      e.preventDefault()
      return campo.select()
    }
    if (seguinte === undefined) {
      if (e.key === 'Enter') campo.blur()
      return
    }
    e.preventDefault()
    focarCampo(seguinte)
  }

  // ------------------------------------------------------------------ imagem do computador, solta ou colada
  async function guardarImagem(arquivo: File): Promise<string | null> {
    try {
      return await imagemDoItemDoBlob(arquivo)
    } catch (erro) {
      avisar(`Não consegui usar ${arquivo.name}: ${porQue(erro)}.`, true)
      return null
    }
  }
  /** Cada imagem vira uma coisa do Acervo, pelo mesmo caminho do "Item novo". */
  async function trazer(arquivos: readonly File[]): Promise<ItemDoCatalogo[]> {
    const coisas: ItemDoCatalogo[] = []
    for (const arquivo of arquivos) {
      const imagem = await guardarImagem(arquivo)
      if (imagem === null) continue
      const vazio = novoItemDoCatalogo()
      const coisa = { ...vazio, nome: semExtensao(arquivo.name) || vazio.nome, imagem }
      try {
        await useAcervoDeItensStore.getState().salvarItem(coisa)
      } catch (erro) {
        avisar(porQue(erro), true)
        break
      }
      nascidas.current.add(coisa.id)
      coisas.push(coisa)
    }
    return coisas
  }
  async function comArquivos(arquivos: readonly File[], alvo: Alvo | null): Promise<void> {
    if (alvo?.dono === true) {
      const imagem = arquivos.length === 0 ? null : await guardarImagem(arquivos[0])
      if (imagem !== null) mudar((l) => M.mudarVitrine(l, { quem: { ...l.vitrine.quem, imagem } }))
      return
    }
    const coisas = await trazer(arquivos)
    if (coisas.length === 0) return
    if (alvo?.nova === true) return porEmPrateleira('', coisas)
    const [primeira] = por(coisas, null, alvo ?? { prateleira: naAberta })
    if (primeira === undefined) return
    escolher(primeira)
    avisar('Escreva o nome e o preço dela. Sem preço, os jogadores não a veem.')
    focarCampo(`nome-${primeira}`)
  }

  // ------------------------------------------------------------------ o arrasto
  function alvoEm(e: { clientX: number; clientY: number }, carga: Carga): Alvo | null {
    const sob = document.elementFromPoint(e.clientX, e.clientY)
    if (sob === null || palco === null) return null
    const aba_ = sob.closest<HTMLElement>('.aba-loja')
    if (aba_ !== null) {
      const { prateleira, nova } = aba_.dataset
      const aTal = prateleira === undefined || prateleira === 'tudo' ? undefined : prateleira
      if (carga.tipo === 'prateleira') return aTal === undefined || aTal === carga.id ? null : { no: aba_, prateleira: aTal }
      return nova !== undefined ? { no: aba_, nova: true } : { no: aba_, prateleira: aTal }
    }
    if (carga.tipo === 'prateleira') return null
    const deQuem = sob.closest<HTMLElement>('.quem__imagem')
    if (deQuem !== null && carga.tipo === 'acervo') return { no: deQuem, dono: true }
    const acervo_ = sob.closest<HTMLElement>('.acervo')
    if (acervo_ !== null && carga.tipo === 'vitrine') return { no: acervo_, fora: true }
    if (sob.closest('.vidro') === null) return null
    return { no: palco.vitrine.no, ...(palco.vitrine.ondeCai(palco.ponto(e)) ?? { prateleira: palco.vitrine.aberta() }) }
  }
  const aceso = useRef<HTMLElement | null>(null)
  function mostrarAlvo(alvo: Alvo | null): void {
    if (aceso.current !== null && aceso.current !== alvo?.no) delete aceso.current.dataset.alvo
    aceso.current = alvo?.no ?? null
    if (alvo !== null) alvo.no.dataset.alvo = ''
    palco?.vitrine.mostrarFresta(alvo)
  }
  function soltar(carga: Carga, alvo: Alvo): void {
    const { prateleira, antesDe } = alvo
    if (carga.tipo === 'prateleira') return prateleira === undefined ? undefined : mudar((l) => M.moverPrateleira(l, carga.id, prateleira))
    if (carga.tipo === 'vitrine') {
      if (alvo.fora === true) return tirar(carga.ids)
      if (alvo.nova === true) return criarPrateleira(carga.ids)
      mudar((l) => M.moverMercadorias(l, carga.ids, { prateleira, antesDe }))
      return palco?.som.tocar('pousa', 0.7)
    }
    const [primeira] = carga.coisas
    if (alvo.dono === true) {
      const { imagem, nome } = primeira
      if (imagem === null) return avisar(`${nome} não tem imagem.`, true)
      return mudar((l) => M.mudarVitrine(l, { quem: { nome: l.vitrine.quem?.nome ?? nome, imagem } }))
    }
    // Pasta solta com todas as prateleiras à vista vira uma prateleira com o nome dela.
    if (alvo.nova === true || (carga.pasta !== undefined && palco?.vitrine.aberta() === undefined)) return porEmPrateleira(carga.pasta ?? '', carga.coisas)
    por(carga.coisas, null, { prateleira, antesDe })
  }

  // ------------------------------------------------------------------ a vitrine de mexer
  function clicarNaVitrine(e: MouseEvent): void {
    const alvo = e.target
    if (!(alvo instanceof Element) || palco === null || alvo.closest('input, button:not(.peca), .convite') !== null) return
    const id = alvo.closest<HTMLElement>('.nicho')?.dataset.m
    if (id === undefined) return setMarcadas(new Set())
    const novas = new Set(escolhidas)
    if (e.shiftKey && ultima.current !== null) {
      const pagina = palco.vitrine.naPagina()
      const [a, b] = [pagina.indexOf(ultima.current), pagina.indexOf(id)].sort((x, y) => x - y)
      for (const x of pagina.slice(Math.max(0, a), b + 1)) novas.add(x)
    } else if (e.ctrlKey || e.metaKey) {
      if (!novas.delete(id)) novas.add(id)
      ultima.current = id
    } else return escolher(id)
    if (novas.size > 1) setAlvoDoPreco('escolhidas')
    setMarcadas(novas)
    setAba('coisa')
  }
  function apertarNaVitrine(e: PointerEvent): void {
    const alvo = e.target
    if (!(alvo instanceof Element) || palco === null || alvo.closest('input, .nicho__botoes, .aba-loja__x') !== null) return
    const prateleira = alvo.closest<HTMLElement>('.aba-loja')?.dataset.prateleira
    if (prateleira !== undefined && prateleira !== 'tudo') return arrasto.current?.comecar(e, () => ({ carga: { tipo: 'prateleira', id: prateleira }, quantas: 1, quadros: [], texto: prateleiras.find((s) => s.id === prateleira)?.nome }))
    const id = alvo.closest<HTMLElement>('.nicho')?.dataset.m
    if (id === undefined) return
    arrasto.current?.comecar(e, () => {
      const ids = marcadas.has(id) ? escolhidas : [id]
      return { carga: { tipo: 'vitrine', ids }, quantas: ids.length, quadros: [id, ...ids.filter((x) => x !== id)].flatMap((x) => palco.vitrine.nichoDe(x)?.quadro ?? []) }
    })
  }
  function teclar(e: KeyboardEvent): void {
    const alvo = e.target
    const escrevendo = alvo instanceof Element && alvo.closest('input:not([type="range"]), select, textarea') !== null
    if (e.key === 'Escape') {
      if (espiando !== null) setEspiando(null)
      else if (escrevendo && alvo instanceof HTMLElement) alvo.blur()
      else if (escolhidas.length > 0) setMarcadas(new Set())
      else aoFechar()
      return
    }
    if (escrevendo) return
    if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
      e.preventDefault()
      const refazer = e.shiftKey || e.key.toLowerCase() === 'y'
      if (!andar(refazer)) avisar(refazer ? 'Nada para refazer aqui.' : 'Nada para desfazer aqui.')
      return
    }
    if ((e.key !== 'Delete' && e.key !== 'Backspace') || escolhidas.length === 0) return
    e.preventDefault()
    tirar(escolhidas)
  }

  // O palco e a janela não são do React: os ouvintes chamam sempre o gesto de agora.
  const gestos = useRef({ alvoEm, mostrarAlvo, soltar, clicarNaVitrine, apertarNaVitrine, teclar, comArquivos, teclarNaPlaqueta, escrever })
  useLayoutEffect(() => {
    gestos.current = { alvoEm, mostrarAlvo, soltar, clicarNaVitrine, apertarNaVitrine, teclar, comArquivos, teclarNaPlaqueta, escrever }
  })
  useEffect(() => {
    const no = raiz.current
    if (palco === null || no === null) return
    const fim = new AbortController()
    const { signal } = fim
    arrasto.current = criarArrasto<Carga, Alvo>(no, palco.fotos, { alvoEm: (e, carga) => gestos.current.alvoEm(e, carga), mostrar: (alvo) => gestos.current.mostrarAlvo(alvo), soltar: (carga, alvo) => gestos.current.soltar(carga, alvo) })
    palco.vitrine.no.addEventListener('click', (e) => gestos.current.clicarNaVitrine(e), { signal })
    palco.vitrine.no.addEventListener('pointerdown', (e) => gestos.current.apertarNaVitrine(e), { signal })
    palco.vitrine.abas.addEventListener('dblclick', (e) => {
      const id = e.target instanceof Element ? e.target.closest<HTMLElement>('.aba-loja')?.dataset.prateleira : undefined
      if (id !== undefined && id !== 'tudo') setRenomeando(id)
    }, { signal })
    const comArquivo = (e: DragEvent): boolean => e.dataTransfer?.types.includes('Files') === true
    const SOLTA: Carga = { tipo: 'acervo', coisas: [] }
    no.addEventListener('dragover', (e) => {
      if (!comArquivo(e)) return
      e.preventDefault()
      gestos.current.mostrarAlvo(gestos.current.alvoEm(e, SOLTA))
    }, { signal })
    no.addEventListener('dragleave', (e) => {
      if (e.relatedTarget === null) gestos.current.mostrarAlvo(null)
    }, { signal })
    no.addEventListener('drop', (e) => {
      if (!comArquivo(e)) return
      e.preventDefault()
      e.stopPropagation()
      const alvo = gestos.current.alvoEm(e, SOLTA)
      gestos.current.mostrarAlvo(null)
      void gestos.current.comArquivos([...(e.dataTransfer?.files ?? [])], alvo)
    }, { signal })
    window.addEventListener('paste', (e) => {
      const arquivos = [...(e.clipboardData?.files ?? [])]
      if (arquivos.length === 0) return
      e.preventDefault()
      e.stopPropagation()
      void gestos.current.comArquivos(arquivos, null)
    }, { capture: true, signal })
    // Sem foco em nada daqui, a tecla iria aos atalhos do mapa, atrás da loja: o Delete apagaria o que está escolhido lá.
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof Node && no.contains(e.target)) return
      if (e.target !== document.body && e.target !== document) return
      e.stopPropagation()
      gestos.current.teclar(e)
    }, { capture: true, signal })
    no.focus({ preventScroll: true })
    return () => {
      fim.abort()
      arrasto.current?.fechar()
      arrasto.current = null
    }
  }, [palco])

  useEffect(() => {
    if (recado === null) return
    const some = window.setTimeout(() => setRecado(null), TEMPO_DO_RECADO_MS)
    return () => window.clearTimeout(some)
  }, [recado])

  // ------------------------------------------------------------------ o que a vitrine mostra
  const naMao = useMemo(() => {
    const conta = new Map<string, number>()
    for (const { tela } of aoVivo?.pessoas ?? []) for (const { id, n } of tela?.mesa.leva ?? []) conta.set(id, (conta.get(id) ?? 0) + n)
    return conta
  }, [aoVivo])
  function campoDaPlaqueta(item: LojaItem, que: 'nome' | 'preco', valor: string): HTMLInputElement {
    const campo = el('input', { class: `plaqueta__${que}`, k: `${que}-${item.id}`, ...(que === 'preco' ? { style: { '--letras': String(Math.max(2, (valor || SEM_PRECO).length)) } } : {}), attr: { 'data-que': que, 'data-m': item.id, 'aria-label': `${que === 'nome' ? 'Nome' : 'Preço'} de ${item.nome}`, autocomplete: 'off', value: valor, ...(que === 'nome' ? { title: item.nome, maxlength: LOJA_NOME_MAX } : { inputmode: 'numeric', placeholder: SEM_PRECO }) } })
    campo.addEventListener('change', () => void gestos.current.escrever(item.id, que, campo))
    campo.addEventListener('keydown', (e) => gestos.current.teclarNaPlaqueta(e, campo))
    campo.addEventListener('focus', () => campo.select())
    return campo
  }
  function pecaDe(item: LojaItem): PecaDaVitrine {
    const preco = precoNaPlaqueta(item)
    const resta = item.estoque === undefined ? null : item.estoque - (naMao.get(item.id) ?? 0)
    const acabou = resta !== null && resta < 1
    const olham = (aoVivo?.pessoas ?? []).flatMap(({ nome, tela }, i) => (tela?.mesa.deperto?.id === item.id ? [{ nome, cor: i % 3 }] : []))
    const mexer = (ic: NomeDoIcone, rotulo: string, muda: (de: LojaItem) => M.MudancaNaCoisa, ligado?: boolean): HTMLButtonElement =>
      botao({ class: 'nicho__bt', k: `${ic}-${item.id}`, attr: { title: rotulo, 'aria-label': `${rotulo}: ${item.nome}`, 'aria-pressed': ligado }, aoClicar: () => mudar((l) => {
        const agora = l.itens.find((x) => x.id === item.id)
        return agora === undefined ? l : M.mudarMercadorias(l, [item.id], muda(agora))
      }) }, icone(ic))
    return {
      id: item.id, coisa: coisaDaLoja(item), expor: item.expor, destaque: item.destaque === true, prateleira: prateleiraDe(item, prateleiras), estado: acabou ? 'fora' : 'livre',
      tom: item.escondida === true ? 'segredo' : preco === null ? 'aviso' : item.novidade === true && regras.novidade.liga ? 'novidade' : '', escolhida: marcadas.has(item.id),
      rotulo: `${item.nome || 'Sem nome'}, ${preco === null ? SEM_PRECO : `${preco} moedas`}, ${item.estoque ?? 'não acaba'}. Editar.`,
      plaqueta: { chave: ['mestre', item.nome, preco], fazer: () => [campoDaPlaqueta(item, 'nome', item.nome), el('span', { class: 'plaqueta__preco' }, el('i', { class: 'moeda' }), campoDaPlaqueta(item, 'preco', preco === null ? '' : String(preco)))] },
      marca: {
        chave: ['mestre', item.estoque, resta, item.destaque, item.escondida, item.nome, olham],
        fazer: () => [
          el('div', { class: 'nicho__sinais' }, item.destaque === true && icone('estrela'), item.escondida === true && icone('semOlho')),
          (acabou || (item.estoque !== undefined && item.estoque !== 1)) && el('span', { class: 'nicho__quantos', texto: acabou ? (item.estoque === 0 ? 'acabou' : 'na bandeja') : `×${item.estoque}` }),
          olham.length > 0 && el('span', { class: 'olhares' }, olham.map(({ nome, cor }) => el('i', { class: 'pessoa__disco', attr: { 'data-cor': cor, title: `${nome} está olhando` }, texto: nome.slice(0, 1) }))),
          el('div', { class: 'nicho__botoes' },
            mexer('estrela', 'Em destaque', (de) => ({ destaque: de.destaque !== true }), item.destaque === true),
            mexer('semOlho', 'Escondida, debaixo do balcão', (de) => ({ escondida: de.escondida !== true }), item.escondida === true),
            mexer('menos', 'Menos uma', (de) => (de.estoque === undefined ? {} : { estoque: Math.max(naMao.get(de.id) ?? 0, de.estoque - 1) })),
            mexer('mais', 'Mais uma', (de) => ({ estoque: (de.estoque ?? 0) + 1 })),
            botao({ class: 'nicho__bt', k: `tira-${item.id}`, attr: { title: 'Tirar da loja', 'aria-label': `Tirar ${item.nome} da loja` }, aoClicar: () => tirar([item.id]) }, icone('lixo'))),
        ],
      },
    }
  }
  function abaDaPrateleira(s: { id: string; nome: string }): ReturnType<NonNullable<MostraDaVitrine['aba']>> {
    const aberta = naAberta === s.id
    const campo = (): HTMLInputElement => {
      if (nomeando.current?.id === s.id) return nomeando.current.no
      const no = el('input', { class: 'aba-loja__campo', k: `nome-da-${s.id}`, attr: { value: s.nome, maxlength: PRATELEIRA_NOME_MAX, 'aria-label': 'Nome da prateleira' } })
      const acabar = (): void => {
        // Sair do lugar por um instante, com as abas se refazendo, não é acabar de escrever.
        if (refazendo.current) return
        setRenomeando(null)
        mudar((l) => M.mudarPrateleira(l, s.id, no.value))
      }
      no.addEventListener('blur', acabar)
      no.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') no.blur()
        if (e.key !== 'Escape') return
        e.stopPropagation()
        no.value = s.nome
        no.blur()
      })
      nomeando.current = { id: s.id, no, novo: true }
      return no
    }
    return {
      chave: [renomeando === s.id, aberta, prateleiras.length],
      ...(renomeando === s.id ? { campo } : {}),
      fazer: () => aberta && renomeando !== s.id && prateleiras.length > 1 && botao({ class: 'aba-loja__x', k: `x-${s.id}`, attr: { title: 'Tirar a prateleira. As coisas vão para a vizinha.', 'aria-label': `Tirar a prateleira ${s.nome}` }, aoClicar: () => mudar((l) => M.tirarPrateleira(l, s.id)) }, icone('fechar')),
    }
  }
  /** De quem é a bandeja no balcão: a que conversa, senão a que tem algo nela, senão a primeira. */
  const naFrente = aoVivo?.pessoas.find((p) => p.negocio !== null) ?? aoVivo?.pessoas.find((p) => p.leva.length + p.entrega.length > 0) ?? aoVivo?.pessoas[0]

  useLayoutEffect(() => {
    if (palco === null) return
    mostrarNoPalco(palco)
  })
  function mostrarNoPalco(p: Palco): void {
    Object.assign(p.cena.dataset, { modo: 'mestre', lista: 'false', animo: 'calma' })
    const vazia = loja.itens.length === 0
    if (renomeando === null) nomeando.current = null
    refazendo.current = true
    p.vitrine.mostrar({
      prateleiras, porPagina: loja.vitrine.porPagina ?? POR_PAGINA, soComVarias: false, pecas: loja.itens.map(pecaDe), aba: abaDaPrateleira,
      maisAbas: () => el('span', { class: 'aba-loja', attr: { 'data-nova': '' } }, botao({ class: 'aba-loja__nome', k: 'nova-prateleira', attr: { title: 'Solte aqui uma pasta para ela virar prateleira' }, aoClicar: () => criarPrateleira() }, icone('mais'), 'Prateleira')),
      convite: { chave: ['mestre', vazia], fazer: () => el('div', { class: 'convite convite--mestre' }, el('strong', { texto: vazia ? 'A vitrine está vazia' : 'Esta prateleira está vazia' }), el('p', { texto: 'Arraste do Acervo uma coisa, várias, ou uma pasta inteira. Uma imagem do computador também pode ser solta aqui.' })) },
    })
    refazendo.current = false
    if (nomeando.current?.novo === true) {
      nomeando.current.novo = false
      nomeando.current.no.focus({ preventScroll: true })
      nomeando.current.no.select()
    }
    p.vestir(loja.vitrine.cenario ?? LUGAR_DE_FABRICA, loja.vitrine.fundo)
    p.nomear(loja.nome, loja.vitrine.quem, [])
    const mesa = naFrente?.tela?.mesa
    p.servir(mesa === undefined ? [] : [...mesa.leva.map((x): NaBandeja => ({ ...x, lado: 'leva' })), ...mesa.entrega.map((x): NaBandeja => ({ ...x, lado: 'entrega' }))], naFrente === undefined ? 'Ninguém na loja' : `A bandeja de ${naFrente.nome} está vazia`,
      (x, lugar, foto) => el('div', { class: 'posta', style: lugar, attr: { 'data-id': x.id, title: x.nome } }, foto, x.n > 1 && el('span', { class: 'posta__n', texto: `×${x.n}` })))
    p.escrever(mesa?.bilhetes.at(-1) ?? null)
  }

  // ------------------------------------------------------------------ preço em lote
  const alvoAgora: AlvoDoPreco = alvoDoPreco === 'escolhidas' && escolhidas.length === 0 ? (naAberta === undefined ? 'loja' : 'prateleira') : alvoDoPreco === 'prateleira' && naAberta === undefined ? 'loja' : alvoDoPreco
  const doAlvo = alvoAgora === 'escolhidas' ? escolhidas : loja.itens.filter((item) => alvoAgora === 'loja' || prateleiraDe(item, prateleiras) === naAberta).map((item) => item.id)
  const aplicar = (vezes: number): void => {
    mudar((l) => M.precoEmLote(l, doAlvo, vezes))
    avisar(`Preço de ${doAlvo.length === 1 ? '1 coisa' : `${doAlvo.length} coisas`} mudado.`)
  }
  const espiada = aoVivo?.pessoas.find((p) => p.playerId === espiando)

  return (
    <div className="lj loja-do-mestre" data-tela="mestre" role="dialog" aria-modal="true" aria-label={`Loja: ${loja.nome || 'sem nome'}`} ref={raiz} tabIndex={-1} data-versao={versao} onKeyDown={(e) => {
      e.stopPropagation()
      teclar(e.nativeEvent)
    }}>
      <header className="loja-do-mestre__topo">
        <h1>{loja.nome || 'Loja'}</h1>
        <button type="button" className="gr-bt gr-bt--mini" title="Ctrl+Z" onClick={() => !andar(false) && avisar('Nada para desfazer aqui.')}><Icone nome="desfazer" />Desfazer</button>
        <button type="button" className="gr-bt gr-bt--mini" onClick={aoFechar}><Icone nome="fechar" />Fechar a loja</button>
      </header>
        <main className="mestre">
          {palco === null ? <aside className="coluna" /> : <AcervoDaLoja fotos={palco.fotos} naLoja={new Set(loja.itens.flatMap((item) => item.acervo?.itemId ?? []))} aoPor={por} aoPorEmPrateleira={porEmPrateleira} aoArquivos={(arquivos) => void comArquivos(arquivos, null)} comecarArrasto={(e, pegar) => arrasto.current?.comecar(e, pegar)} avisar={avisar} />}
          <div className="mestre__meio">
            <div className="vidro" ref={vidro} />
            <div className="lotes" role="group" aria-label="Preço e arrumação de várias">
              <span className="lotes__rot">Mudar o preço de</span>
              <Seg<AlvoDoPreco> nome="De quais" valor={alvoAgora} aoMudar={setAlvoDoPreco} opcoes={[{ id: 'loja', texto: 'Loja toda', parado: loja.itens.length === 0 }, { id: 'prateleira', texto: 'Esta prateleira', parado: naAberta === undefined }, { id: 'escolhidas', texto: escolhidas.length > 0 ? `Escolhidas (${escolhidas.length})` : 'Escolhidas', parado: escolhidas.length === 0 }]} />
              {CONTAS.map(({ texto, vezes, dica }) => <button key={texto} type="button" className="gr-bt gr-bt--mini" title={dica} disabled={doAlvo.length === 0} onClick={() => aplicar(vezes)}>{texto}</button>)}
              <form className="junto" onSubmit={(e) => {
                e.preventDefault()
                const pct = Number(new FormData(e.currentTarget).get('pct'))
                if (Number.isFinite(pct) && pct !== 0) aplicar(Math.max(0, 1 + pct / 100))
              }}>
                <input name="pct" type="number" className="gr-texto gr-texto--num" placeholder="%" min={-95} max={900} aria-label="Outra porcentagem" />
                <button type="submit" className="gr-bt gr-bt--mini" disabled={doAlvo.length === 0}>Mudar</button>
              </form>
              <div className="lotes__arruma" role="group" aria-label="Arrumar por">
                <span className="lotes__rot">Arrumar por</span>
                {([['preco', 'Preço'], ['nome', 'Nome'], ['tipo', 'Tipo']] as const).map(([como, texto]) => <button key={como} type="button" className="gr-bt gr-bt--mini" disabled={doAlvo.length === 0} onClick={() => mudar((l) => M.arrumar(l, doAlvo, como))}>{texto}</button>)}
              </div>
            </div>
            <AoVivo pinId={pinId} loja={aoVivo} avisar={avisar} aoEspiar={setEspiando} />
          </div>
          {palco !== null && <AjustesDaLoja pinId={pinId} fotos={palco.fotos} loja={loja} regras={regras} aba={aba} aoTrocarDeAba={setAba} escolhidas={escolhidas} aoTirar={tirar} guardarImagem={guardarImagem} mudar={mudar} mudarRegra={mudarRegra} aoVivo={aoVivo} avisar={avisar} />}
        </main>
      <div className="recado" role="status" data-visivel={recado !== null} data-tom={recado?.ruim === true ? 'ruim' : ''}>{recado?.texto}</div>
      {espiada?.tela != null && (
        <div className="espiar" role="dialog" aria-label={`A tela de ${espiada.nome}`}>
          <header>
            <h2>A tela de {espiada.nome}</h2>
            <button type="button" className="gr-bt" onClick={() => setEspiando(null)}><Icone nome="fechar" />Voltar à minha</button>
          </header>
          <div className="espiar__tela">
            <TelaDela key={espiada.playerId} pinId={pinId} vitrine={espiada.tela.vitrine} mesa={espiada.tela.mesa} nome={espiada.nome} resolver={resolver} respostas={SEM_RESPOSTAS} aoFazer={naoFaz} aoSair={() => setEspiando(null)} soLer />
          </div>
        </div>
      )}
    </div>
  )
}
const SEM_RESPOSTAS: readonly never[] = []
const naoFaz = (): null => null

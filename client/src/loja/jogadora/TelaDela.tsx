/**
 * A TELA DELA: a vitrine, o balcão e a faixa de baixo. Pega com o mouse, olha de perto, põe na bandeja, pechincha e fecha a conta. Ela só manda
 * a intenção: a coisa voa na hora, mas quem diz se valeu é o mestre, na mesa que chega de volta. É a mesma tela que o mestre abre para ver a dela.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ResolverDeImagem } from '../../lib/midia'
import { guardar, lerGuardado } from '../../lib/movimento'
import { pesoDaOferta } from '../../regras/loja/pechincha'
import type { CoisaNaVitrine, MesaDela, NegocioParaEla, VagaNaLoja, VitrineParaEla } from '../../regras/loja/vista'
import type { AcaoDaLoja } from '../../tipos/rede'
import { Icone } from '../Icone'
import '../loja.css'
import '../casa.css'
import type { Lugar } from '../palco/movimento'
import { CAIXA, type NaBandeja, type Palco } from '../palco/palco'
import { botao, el, moedas } from '../palco/pecas'
import type { PecaDaVitrine } from '../palco/vitrine'
import { SEM_SOM, usePalco } from '../usePalco'
import { CadernoDela } from './Caderno'
import { DesfechoDela, FazeresDaConversa, ReguaDela, cabeNaRegua, ofertaDePartida } from './Conversa'
import { CartaDePerto, GenteNaLoja, ListaDela, avisoDaCoisa, quantasHa } from './DePerto'
import { ContaDela, FazeresDela, MochilaDela, porQueNao } from './Faixa'
import { criarPegar } from './pegar'
import type { RespostaDaLoja } from './respostas'

const TEMPO_DO_DESFECHO_MS = 1500
const TEMPO_DO_CARIMBO_MS = 1100
const TEMPO_DO_RECADO_MS = 3200
const TEMPO_DA_BOLSA_MS = 340
/** Dali para cima, a moeda que cai é um punhado. */
const PUNHADO = 30
const MEIO_DO_PALCO = 1200
const EM_LISTA = 'loja.lista'

export interface PropsDaTelaDela {
  pinId: string
  vitrine: VitrineParaEla
  mesa: MesaDela
  /** O nome da ficha dela. */
  nome: string
  resolver: ResolverDeImagem
  respostas: readonly RespostaDaLoja[]
  /** Manda o gesto e devolve o nome do pedido; `null` = não saiu. */
  aoFazer: (acao: AcaoDaLoja) => string | null
  aoSair: () => void
  /** O mestre olhando a tela dela: nada responde. */
  soLer?: boolean
}
interface Esperando {
  aoValer?: () => void
  aoNegar?: () => void
}
type Fazer = (acao: AcaoDaLoja, como?: Esperando & { segura?: boolean }) => void
interface Saida {
  bolsa: Lugar | null
  mochila: Lugar | null
  coisas: { foto: HTMLCanvasElement; de: Lugar; compra: boolean }[]
  tinha: number
}

function pecaDe(m: CoisaNaVitrine, mesa: MesaDela): PecaDaVitrine {
  const aviso = avisoDaCoisa(m, mesa)
  return {
    id: m.id, coisa: m, expor: m.expor, destaque: m.destaque === true, prateleira: m.prateleira, estado: aviso === null || aviso === 'peça ao mestre' ? 'livre' : 'fora',
    tom: aviso !== null ? 'aviso' : m.doBalcao === true ? 'segredo' : m.novidade === true ? 'novidade' : '',
    rotulo: `${m.nome}, ${aviso ?? `${m.preco ?? 0} moedas`}. Olhar de perto.`,
    plaqueta: { chave: [m.nome, aviso, m.preco, m.resta], fazer: () => [el('span', { class: 'plaqueta__nome', texto: m.nome }), aviso !== null || m.preco === null ? el('span', { class: 'plaqueta__aviso', texto: aviso ?? '' }) : el('span', { class: 'plaqueta__preco' }, moedas(m.preco), m.resta > 1 && el('small', { texto: quantasHa(m.resta) }))] },
    marca: { chave: m.novidade === true, fazer: () => m.novidade === true && el('span', { class: 'fita', texto: 'novidade' }) },
  }
}
const convite = { chave: 'vazia', fazer: () => el('p', { class: 'convite', texto: 'A vitrine está vazia. Volte daqui a pouco.' }) }

/** A balança responde à mão dela; com essa ajuda desligada, só ao que já foi oferecido. */
function naBalanca(palco: Palco, n: NegocioParaEla, oferta: number, ajuda: boolean): void {
  const valor = n.fim === 'aceito' ? (n.valor ?? n.pedido) : oferta
  const conta = ajuda ? valor : n.oferta
  const peso = n.fim === 'aceito' || conta === null ? 0 : n.fim === 'perdeu' ? 1 : pesoDaOferta(n, conta)
  palco.pesar({ peso: n.lado === 'compra' ? peso : -peso, moedas: valor, coisas: n.coisas })
}
function naEtiqueta(palco: Palco, n: NegocioParaEla): void {
  const valor = n.fim === 'aceito' ? (n.valor ?? n.pedido) : n.pedido
  const antes = [n.etiqueta, ...n.marcas.filter((x) => x.de === 'loja').map((x) => x.valor)].filter((x, i, todos) => x !== todos[i - 1])
  if (antes.at(-1) === valor) antes.pop()
  palco.etiquetar({ rotulo: n.lado === 'compra' ? 'a loja pede' : 'a loja paga', valor, antes, final: n.ultima && n.fim === null })
}

export function TelaDela({ pinId, vitrine, mesa, nome, resolver, respostas, aoFazer, aoSair, soLer = false }: PropsDaTelaDela) {
  const host = useRef<HTMLDivElement>(null)
  const [semSom, setSemSom] = useState(() => lerGuardado(SEM_SOM) === '1')
  const [emLista, setEmLista] = useState(() => lerGuardado(EM_LISTA) === '1')
  const { palco, versao } = usePalco(host, { tela: 'jogadora', resolver, pinId, mudo: semSom || soLer })
  const [carta, setCarta] = useState<{ id: string; lado: 'esquerda' | 'direita' | 'lista' } | null>(null)
  const [caderno, setCaderno] = useState(false)
  const [ofertaDela, setOfertaDela] = useState<number | null>(null)
  const [recado, setRecado] = useState<{ texto: string; ruim: boolean } | null>(null)
  const [bolsaNaTela, setBolsaNaTela] = useState<number | null>(null)
  const [segurando, setSegurando] = useState<string | null>(null)
  const pendentes = useRef(new Map<string, Esperando>())
  const voando = useRef(new Set<string>())
  const saida = useRef<Saida | null>(null)
  const carimboAte = useRef(0)

  const { negocio } = mesa
  const conversando = negocio !== null
  const vende = vitrine.tem.includes('vender')
  // Com o fiado ligado, a conversa pode passar da bolsa: ela combina o preço e pendura.
  const alcance = vitrine.tem.includes('fiado') ? Number.MAX_SAFE_INTEGER : mesa.bolsa
  const oferta = negocio === null ? 0 : cabeNaRegua(negocio, ofertaDela ?? ofertaDePartida(negocio, alcance), alcance)
  const naCarta = carta === null ? undefined : vitrine.itens.find((m) => m.id === carta.id)

  const avisar = (texto: string, ruim = false): void => setRecado({ texto, ruim })
  const fazer: Fazer = (acao, { segura = false, ...espera } = {}) => {
    if (soLer) return
    const pedido = aoFazer(acao)
    if (pedido === null) {
      avisar('Sem ligação com a mesa. Tente de novo.', true)
      espera.aoNegar?.()
      return
    }
    pendentes.current.set(pedido, espera)
    if (segura) setSegurando(pedido)
  }

  function fecharCarta(): void {
    if (carta === null) return
    const volta = palco?.vitrine.nichoDe(carta.id)?.peca
    setCarta(null)
    fazer({ t: 'olhar' })
    volta?.focus({ preventScroll: true })
  }
  function abrirCarta(id: string): void {
    if (palco === null) return
    if (conversando) {
      // Com a balança na mesa nada se pega: diz por quê e mostra a saída, em vez de não responder ao clique.
      avisar('Há uma pechincha aberta. Para sair dela, aperte “Deixar no preço da etiqueta”.')
      const largar = palco.frente.querySelector('[data-k="largar"]')
      if (largar !== null) palco.movimento.recusar(largar)
      return
    }
    if (carta?.id === id) return fecharCarta()
    const nicho = emLista ? null : palco.vitrine.nichoDe(id)
    const lugar = nicho === null ? null : palco.movimento.lugarDe(nicho.no)
    setCaderno(false)
    setCarta({ id, lado: lugar === null ? 'lista' : lugar.x + lugar.w / 2 > MEIO_DO_PALCO ? 'esquerda' : 'direita' })
    fazer({ t: 'olhar', m: id })
    palco.som.tocar('pega', 0.6)
  }

  /** Manda o gesto e leva a coisa de onde estava até onde vai parar. O voo sai já; se o mestre recusar, o que foi escondido volta. */
  function levar(acao: AcaoDaLoja, id: string, foto: HTMLCanvasElement | null, de: Lugar | null, para: Lugar | null, chegada: () => Element | null, voa: boolean, solto: boolean): void {
    if (palco === null) return
    const mostrar = (): void => {
      voando.current.delete(id)
      const ali = chegada()
      if (ali instanceof HTMLElement) delete ali.dataset.espera
    }
    if (!voa || foto === null || de === null || para === null) {
      fazer(acao, { aoValer: () => palco.som.tocar('pousa') })
      return
    }
    voando.current.add(id)
    fazer(acao, { aoNegar: mostrar })
    palco.som.tocar('pega')
    palco.movimento.voar(palco.fotos.copia(foto), de, para, () => {
      mostrar()
      const ali = chegada()
      if (ali !== null) palco.movimento.receber(ali)
      palco.som.tocar('pousa')
    }, { arco: solto ? 0 : 46, ms: solto ? 170 : 330 })
  }
  const naBandeja = (id: string): Element | null => palco?.bandeja.querySelector(`[data-id="${CSS.escape(id)}"]`) ?? null
  const naMochila = (id: string): Element | null => palco?.frente.querySelector(`.coisa[data-id="${CSS.escape(id)}"]`) ?? null
  const lugarDe = (no: Element | null | undefined): Lugar | null => (no == null || palco === null ? null : palco.movimento.lugarDe(no))
  const por = (id: string, foto: HTMLCanvasElement | null, de: Lugar | null, voa: boolean, solto = false): void => levar({ t: 'por', m: id }, id, foto, de, palco?.vagaNaBandeja(id) ?? null, () => naBandeja(id), voa, solto)
  const entregar = (id: string, foto: HTMLCanvasElement | null, de: Lugar | null, voa: boolean, solto = false): void => levar({ t: 'entregar', v: id }, id, foto, de, palco?.vagaNaBandeja(id) ?? null, () => naBandeja(id), voa, solto)
  function devolver(x: Pick<NaBandeja, 'id' | 'lado'>, foto: HTMLCanvasElement | null, de: Lugar | null, voa: boolean, solto = false): void {
    const daLoja = x.lado === 'leva'
    const casa = (): Element | null => (daLoja ? (palco?.vitrine.nichoDe(x.id)?.quadro ?? null) : naMochila(x.id))
    levar(daLoja ? { t: 'tirar', m: x.id } : { t: 'desentregar', v: x.id }, `volta-${x.id}`, foto, de, lugarDe(casa()), casa, voa, solto)
  }
  function daMochila(x: VagaNaLoja, no: HTMLElement, voa: boolean): void {
    if (conversando || palco === null) return
    const nao = porQueNao(x, mesa, vende)
    if (nao === null) return entregar(x.v, no.querySelector('canvas'), lugarDe(no), voa)
    if (!vende && x.presente !== true) return
    if (x.usa === true) avisar('Tire do corpo antes de vender.', true)
    else if (x.paga === 0 && x.presente !== true) avisar('A loja não quer isto.', true)
    palco.movimento.recusar(no)
  }

  function pagar(fiado?: true): void {
    if (palco === null) return
    // O que está na bandeja se guarda antes de mandar: quando a venda valer, a bandeja nova já chegou vazia.
    const coisas = [...mesa.leva.map((x) => ({ id: x.id, compra: true })), ...mesa.entrega.map((x) => ({ id: x.id, compra: false }))].flatMap(({ id, compra }) => {
      const quadro = naBandeja(id)?.querySelector('canvas')
      return quadro == null ? [] : [{ compra, foto: palco.fotos.copia(quadro), de: palco.movimento.lugarDe(quadro) }]
    })
    saida.current = { coisas, tinha: mesa.bolsa, bolsa: lugarDe(palco.frente.querySelector('.bolsa')), mochila: lugarDe(palco.frente.querySelector('.mochila__coisas')) }
    fecharCarta()
    fazer({ t: 'pagar', saldo: mesa.conta.saldo, ...(fiado === undefined ? {} : { fiado }) }, { segura: true, aoNegar: () => void (saida.current = null) })
  }
  /** O número da bolsa anda até o valor novo, em um terço de segundo. */
  function contarBolsa(de: number, para: number): void {
    if (palco === null) return
    const comeco = performance.now()
    const passo = (agora: number): void => {
      const p = Math.min(1, (agora - comeco) / TEMPO_DA_BOLSA_MS)
      setBolsaNaTela(p < 1 ? Math.round(de + (para - de) * (1 - (1 - p) ** 3)) : null)
      if (p < 1) requestAnimationFrame(passo)
    }
    requestAnimationFrame(passo)
  }
  function selar({ saldo, levou, vendeu }: Extract<RespostaDaLoja, { t: 'selo' }>): void {
    if (palco === null) return
    const foi = saida.current
    saida.current = null
    // Pagar a conta ou o sinal não leva nem traz nada: as moedas dizem, sem carimbo.
    if (levou + vendeu > 0) {
      carimboAte.current = performance.now() + TEMPO_DO_CARIMBO_MS
      palco.carimbar(levou > 0 ? 'Vendido' : saldo === 0 ? 'Recebido' : 'Comprado')
      window.setTimeout(() => palco.carimbar(null), TEMPO_DO_CARIMBO_MS)
    }
    if (foi === null) return palco.som.tocar('punhado')
    const { mochila, bolsa, tinha } = foi
    for (const x of foi.coisas) palco.movimento.voar(x.foto, x.de, x.compra && mochila !== null ? { x: mochila.x + mochila.w / 2 - 34, y: mochila.y + 20, w: 68, h: 68 } : CAIXA, () => undefined, { ms: 380 })
    if (saldo === 0 || bolsa === null) return palco.som.tocar('pousa')
    setBolsaNaTela(tinha)
    palco.movimento.jogarMoedas(Math.abs(saldo), saldo > 0 ? bolsa : CAIXA, saldo > 0 ? CAIXA : bolsa, () => {
      palco.som.tocar(Math.abs(saldo) > PUNHADO ? 'punhado' : 'moeda')
      contarBolsa(tinha, tinha - saldo)
    })
  }

  const disputar = (m: string): void => fazer({ t: 'disputar', m }, { segura: true })
  const oferecer = (): void => fazer({ t: 'oferecer', valor: oferta }, { segura: true })
  const largar = (): void => fazer({ t: 'largar' }, { segura: true })
  /** Fecha o que está por cima; sem nada por cima, sai da loja. */
  function escapar(): void {
    if (carta !== null) return fecharCarta()
    if (caderno) return setCaderno(false)
    if (negocio !== null) return negocio.fim === null ? largar() : undefined
    palco?.som.tocar('porta')
    aoSair()
  }

  // O palco não é do React: os ouvintes dele chamam sempre o gesto de agora.
  const gestos = useRef({ abrirCarta, fecharCarta, devolver, por, entregar, escapar, fazer, selar, largar, mesa, conversando, vende, cartaAberta: carta !== null })
  useLayoutEffect(() => {
    gestos.current = { abrirCarta, fecharCarta, devolver, por, entregar, escapar, fazer, selar, largar, mesa, conversando, vende, cartaAberta: carta !== null }
  })

  useEffect(() => {
    if (palco === null || soLer) return
    const fim = new AbortController()
    const { signal } = fim
    palco.som.tocar('porta', 0.8)
    palco.cena.addEventListener('click', (e) => {
      const m = e.target instanceof Element ? e.target.closest<HTMLElement>('.nicho')?.dataset.m : undefined
      if (m !== undefined) gestos.current.abrirCarta(m)
      else if (gestos.current.cartaAberta && !e.composedPath().some((x) => x instanceof Element && x.matches('.carta, .listagem'))) gestos.current.fecharCarta()
    }, { signal })
    palco.sineta.addEventListener('click', () => {
      palco.tocarSineta()
      gestos.current.fazer({ t: 'sineta' })
    }, { signal })
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      e.preventDefault()
      e.stopPropagation()
      gestos.current.escapar()
    }, { capture: true, signal })
    const soltarMao = criarPegar(palco, {
      oQuePega(alvo) {
        const { mesa: agora, conversando: preso, vende: compram } = gestos.current
        if (preso || agora.pagando) return null
        const nicho = alvo.closest<HTMLElement>('.nicho[data-estado="livre"] .peca')
        const id = nicho?.closest<HTMLElement>('.nicho')?.dataset.m
        if (nicho !== null && nicho !== undefined && id !== undefined) return { lado: 'loja', id, no: nicho }
        const posta = alvo.closest<HTMLElement>('.posta')
        if (posta?.dataset.id !== undefined) return { lado: 'bandeja', id: posta.dataset.id, no: posta }
        const coisa = alvo.closest<HTMLElement>('.coisa')
        const vaga = agora.mochila.find((x) => x.v === coisa?.dataset.id)
        return coisa !== null && vaga !== undefined && porQueNao(vaga, agora, compram) === null ? { lado: 'mochila', id: vaga.v, no: coisa } : null
      },
      aoPegar: () => gestos.current.fecharCarta(),
      aoSoltar({ lado, id }, foto, de, dentro) {
        const g = gestos.current
        if (lado === 'bandeja') {
          if (!dentro) g.devolver({ id, lado: g.mesa.leva.some((x) => x.id === id) ? 'leva' : 'entrega' }, foto, de, true, true)
          return !dentro
        }
        if (!dentro) return false
        if (lado === 'loja') g.por(id, foto, de, true, true)
        else g.entregar(id, foto, de, true, true)
        return true
      },
    })
    return () => {
      fim.abort()
      soltarMao()
    }
  }, [palco, soLer])

  const vista = useRef(respostas.at(-1)?.vez ?? 0)
  useEffect(() => {
    for (const r of respostas) {
      if (r.vez <= vista.current) continue
      vista.current = r.vez
      const espera = r.pedido === undefined ? undefined : pendentes.current.get(r.pedido)
      if (r.pedido !== undefined) {
        pendentes.current.delete(r.pedido)
        setSegurando((pedido) => (pedido === r.pedido ? null : pedido))
      }
      if (r.t === 'nao') {
        palco?.som.tocar('recusa')
        setRecado({ texto: r.texto, ruim: true })
        espera?.aoNegar?.()
      } else {
        if (r.t === 'selo') gestos.current.selar(r)
        espera?.aoValer?.()
      }
    }
  }, [respostas, palco])

  useEffect(() => {
    if (recado === null) return
    const some = window.setTimeout(() => setRecado(null), TEMPO_DO_RECADO_MS)
    return () => window.clearTimeout(some)
  }, [recado])

  const fim = negocio?.fim ?? null
  useEffect(() => {
    if (negocio === null) setOfertaDela(null)
  }, [negocio])
  useEffect(() => {
    if (fim === 'perdeu') {
      palco?.som.tocar('apaga')
      palco?.som.tocar('recusa')
    }
    if (fim === null || soLer) return
    const some = window.setTimeout(() => gestos.current.largar(), TEMPO_DO_DESFECHO_MS)
    return () => window.clearTimeout(some)
  }, [fim, palco, soLer])

  const pecaDaBandeja = useCallback((x: NaBandeja, lugar: Record<string, string>, foto: HTMLCanvasElement): HTMLElement => {
    const b = botao({
      class: 'posta', k: `posta-${x.id}`, style: lugar, attr: { 'data-id': x.id, 'aria-label': `${x.nome}, ${x.n}. ${x.lado === 'leva' ? 'Devolver à prateleira' : 'Guardar na mochila'}.` },
      aoClicar(e) {
        const g = gestos.current
        if (!g.conversando) g.devolver(x, foto, palco?.movimento.lugarDe(foto) ?? null, e.detail > 0)
      },
    }, foto, x.n > 1 && el('span', { class: 'posta__n', texto: `×${x.n}` }), el('span', { class: 'posta__preco', attr: { 'data-lado': x.lado, 'data-combinada': x.combinada === true }, texto: x.lado === 'leva' ? String(x.valor) : x.presente === true ? 'presente' : `+${x.valor}` }))
    if (voando.current.has(x.id)) b.dataset.espera = ''
    return b
  }, [palco])

  useLayoutEffect(() => {
    if (palco === null) return
    Object.assign(palco.cena.dataset, { modo: negocio === null ? 'loja' : 'conversa', lista: String(emLista), animo: mesa.animo })
    palco.vitrine.mostrar({ prateleiras: vitrine.prateleiras, porPagina: vitrine.porPagina, soComVarias: true, convite, pecas: vitrine.itens.map((m) => pecaDe(m, mesa)) })
    palco.vestir(vitrine.cenario, vitrine.fundo)
    palco.nomear(vitrine.nome, vitrine.quem, vitrine.noticias.map((x) => ({ nome: `${x.nome}.`, texto: `O preço ${x.sobe ? 'subiu' : 'caiu'}.` })))
    palco.servir([...mesa.leva.map((x): NaBandeja => ({ ...x, lado: 'leva' })), ...mesa.entrega.map((x): NaBandeja => ({ ...x, lado: 'entrega' }))], 'Arraste para cá o que quiser levar', pecaDaBandeja)
    palco.escrever(mesa.bilhetes.at(-1) ?? null)
  }, [palco, versao, vitrine, mesa, negocio, emLista, pecaDaBandeja])

  useLayoutEffect(() => {
    if (palco === null) return
    if (negocio === null) {
      if (performance.now() >= carimboAte.current) palco.carimbar(null)
      palco.etiquetar(null)
      palco.pesar({ peso: 0, moedas: 0, coisas: [] })
      palco.acender(false, 1)
      return
    }
    naEtiqueta(palco, negocio)
    naBalanca(palco, negocio, oferta, vitrine.tem.includes('balanca'))
    palco.carimbar(negocio.fim === 'aceito' ? 'Fechado' : negocio.fim === 'perdeu' ? 'Hoje não' : null, negocio.fim === 'aceito' ? 'bom' : 'ruim')
    palco.acender(negocio.fim === null, negocio.paciencia === null ? 1 : negocio.paciencia / Math.max(1, negocio.pacienciaMax ?? 1))
  }, [palco, versao, negocio, oferta, vitrine.tem])

  const verEm = (lista: boolean): void => {
    if (lista === emLista) return
    guardar(EM_LISTA, lista ? '1' : null)
    setEmLista(lista)
    fecharCarta()
  }
  const trocarDeSom = (): void => {
    guardar(SEM_SOM, semSom ? null : '1')
    setSemSom(!semSom)
  }

  return (
    <div className="lj loja-dela" data-tela="jogadora" role="dialog" aria-modal={!soLer} aria-label={vitrine.nome || 'Loja'} inert={soLer}>
      {!soLer && (
        <header className="topo">
          <h1>{vitrine.nome || 'Loja'}</h1>
          <span className="topo__vao" />
          <div className="gr-seg" role="group" aria-label="Como ver a loja">
            <button type="button" className="gr-seg__op" aria-pressed={!emLista} onClick={() => verEm(false)}><Icone nome="cena" />Vitrine</button>
            <button type="button" className="gr-seg__op" aria-pressed={emLista} onClick={() => verEm(true)}><Icone nome="lista" />Lista</button>
          </div>
          <button type="button" className="gr-bt gr-bt--so-ic" aria-label={semSom ? 'Ligar o som' : 'Desligar o som'} title={semSom ? 'Ligar o som' : 'Desligar o som'} onClick={trocarDeSom}><Icone nome={semSom ? 'mudo' : 'som'} /></button>
        </header>
      )}
      <div className="loja-dela__palco" ref={host} />
      <div className="recado" role="status" data-visivel={recado !== null} data-tom={recado?.ruim === true ? 'ruim' : ''}>{recado?.texto}</div>
      {palco !== null && createPortal(
        <div className="faixa">
          <MochilaDela fotos={palco.fotos} nome={nome} mesa={mesa} vende={vende} bolsa={bolsaNaTela ?? mesa.bolsa} aoEntregar={daMochila} />
          <section className="meio" data-modo={conversando ? 'conversa' : 'conta'}>
            {negocio === null ? <ContaDela vitrine={vitrine} mesa={mesa} /> : negocio.fim !== null ? <DesfechoDela negocio={negocio} /> : <ReguaDela negocio={negocio} oferta={oferta} bolsa={alcance} aoMexer={setOfertaDela} aoOferecer={oferecer} />}
          </section>
          <section className="fazeres">
            {negocio === null
              ? <FazeresDela vitrine={vitrine} mesa={mesa} esperando={segurando !== null} caderno={caderno} aoPagar={() => pagar()} aoPendurar={() => pagar(true)} aoPresentear={() => fazer({ t: 'presentear' }, { segura: true })} aoDisputar={disputar} aoPechinchar={() => {
                  fecharCarta()
                  setCaderno(false)
                  palco.tocarSineta()
                  fazer({ t: 'pechinchar' }, { segura: true })
                }} aoCaderno={() => {
                  fecharCarta()
                  setCaderno(!caderno)
                }} aoPassarAVez={() => fazer({ t: 'passarAVez' }, { segura: true })} aoSair={() => {
                  palco.som.tocar('porta')
                  aoSair()
                }} />
              : <FazeresDaConversa negocio={negocio} oferta={oferta} bolsa={alcance} conversa={vitrine.tem.includes('conversa')} esperando={segurando !== null} aoOferecer={oferecer} aoAceitar={() => fazer({ t: 'aceitar' }, { segura: true })} aoDizer={(fala) => fazer({ t: 'dizer', fala }, { segura: true })} aoTestar={() => fazer({ t: 'testar' }, { segura: true })} aoLargar={largar} />}
          </section>
        </div>, palco.frente)}
      {palco !== null && createPortal(
        <>
          {emLista && !conversando && <ListaDela fotos={palco.fotos} itens={vitrine.itens} mesa={mesa} aoVer={abrirCarta} aoPor={(id, foto, voa) => por(id, foto, lugarDe(foto), voa)} />}
          <GenteNaLoja mesa={mesa} />
          {carta !== null && naCarta !== undefined && !conversando && (
            <CartaDePerto key={naCarta.id} fotos={palco.fotos} coisa={naCarta} mesa={mesa} lado={carta.lado} pechincha={vitrine.tem.includes('pechincha')} aoDisputar={() => disputar(naCarta.id)} aoFechar={fecharCarta} aoPor={(foto, voa) => {
              por(naCarta.id, foto, lugarDe(foto), voa)
              setCarta(null)
            }} />
          )}
          {caderno && !conversando && <CadernoDela tem={vitrine.tem} mesa={mesa} aoFazer={(acao) => fazer(acao, { segura: true })} aoFechar={() => setCaderno(false)} />}
        </>, palco.cena)}
    </div>
  )
}

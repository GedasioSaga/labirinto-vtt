/**
 * FIOS E CONEXÕES NO QUADRO DO PUZZLE (28/11): a base fixa (a parede, o painel
 * de latão ou de ferro, a grade e o amperímetro, `BaseDosFios`) e o que se mexe
 * (`PainelDosFios`): as peças, os fios, a corrente, as faíscas, o ponteiro e a
 * caixa de controles.
 *
 * No modo girar, cada peça que gira é um botão: tocar gira 90 graus no sentido
 * horário e a escolhe para a caixa. As setas andam de peça em peça; Enter,
 * Espaço ou R giram (Shift+R para trás). A corrente só corre quando a peça
 * assenta no soquete (o contato fecha no fim do giro).
 *
 * No modo pares, o fio sai de um terminal com o dedo e segue de casa em casa:
 * voltar uma casa recolhe o fio, passar por cima do próprio fio corta ali, e a
 * casa de outro fio (ou de outro terminal) acende de vermelho e não deixa passar.
 * Soltar manda o fio inteiro de uma vez; Esc desiste e devolve o fio de antes.
 * Pelo teclado, o terminal com o foco escolhe o par, as setas puxam o fio uma
 * casa e Delete o apaga. O teclado não anima.
 *
 * A tela prevê o lance (`preverGiro`, `preverCaminho`) e o host confirma pela
 * vista. Os giros de uma rajada viram um pedido só. O que cada outra pessoa
 * mexeu por último fica marcado, com o nome. Sem `onGirar` e `onLigar` (o editor,
 * Meus puzzles), tudo é só para ver.
 *
 * O fusível que falta (29/11, modo girar): sem ele, a casa dele é um soquete
 * vazio, com as duas presilhas e o contorno tracejado (`data-alvo="encaixe"`), e
 * a corrente para ali. O fusível vem da mochila como nos outros encaixes e
 * assenta de vez, já no giro certo; com corrente, o filamento dele acende.
 *
 * Os desenhos, a grade na tela, a corrente desenhada e o fio puxado moram em
 * `doPainelDosFios/`; este arquivo guarda o painel que se mexe e reexporta o
 * que exportava (`BaseDosFios`, `nomeDaPecaDeFio`).
 */
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as EventoDeTecla, type PointerEvent as EventoDePonteiro, type RefObject } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import type { TecladoDoControle } from '../ControlesDaCombinacao'
import type { EncaixeNaVista, FiosNaVista } from '../tipos'
import { ALTURA_DO_QUADRO, ANGULO_DO_PONTEIRO, GRADE, LARGURA_DO_QUADRO, LUZ_DO_CURTO, MOSTRADOR, PLACA } from './arte'
import { linhasDaCorrente } from './doPainelDosFios/correnteNaTela'
import { DesenhoDoFio, DesenhoDoFusivel, Gradientes } from './doPainelDosFios/desenhos'
import { mesmoCaminho, passoDoFio, trilhaDoFio, vizinhaRumo } from './doPainelDosFios/fioPuxado'
import { corDoFio, ladosLigados, lugarDaCasa, luzDa, nomeDaPecaDeFio, ondeNaGrade, px, py } from './doPainelDosFios/naTela'
import { energiaDaVista, formaQueGira, fusivelForaDaVista, NOME_DA_COR_DO_FIO, paresDaVista, preverCaminho, preverGiro, saidasDaPeca, SEM_COR, type EstadoDosPares } from './fios'
import { tocarSomDosFios } from './somDosFios'
import './fios.css'

export { BaseDosFios } from './doPainelDosFios/desenhos'
export { nomeDaPecaDeFio } from './doPainelDosFios/naTela'

/** O lance previsto volta se a vista não mudar neste tempo (a recusa não muda a vista). */
const ESPERA_DA_VISTA_MS = 1200
/** Os giros de uma rajada viram um pedido só: o último giro da peça, depois desta pausa. */
const RAJADA_MS = 140
const TREMOR_MS = 260
/** A corrente espera a peça assentar no soquete (o giro na tela dura 180 ms). */
const CONTATO_MS = 160
/** O estalo de quando um circuito fecha. */
const ESTALO_MS = 440

interface Desenho {
  ponteiro: number
  par: number
  caminho: number[]
  antes: number[]
  barrada: number | null
}

export interface PropsDoPainelDosFios {
  fios: FiosNaVista
  resolvido: boolean
  /** Ausentes = só para ver (o editor e Meus puzzles). */
  onGirar?: (peca: number, giro: number) => void
  onLigar?: (par: number, caminho: number[]) => void
  /** O nome de quem olha: o que ele mesmo mexeu não leva o nome. */
  eu?: string
  /** Onde a tela do jogador pendura o teclado do tabuleiro; ausente = as peças ouvem as teclas elas mesmas. */
  teclado?: RefObject<TecladoDoControle | null>
  /** O fusível que falta: o encaixe dele (o soquete vazio). `null` = a vista não o trouxe. */
  pecaQueFalta?: EncaixeNaVista | null
  /** O item da mão pode ir para o soquete (o tracejado acende, como nos outros encaixes). */
  alvoDaPeca?: boolean
  /** Tocar no soquete: pôr o item da mão (o mesmo dos outros encaixes). Ausente = só para ver. */
  onTocarEncaixe?: (encaixeId: string, botao: HTMLButtonElement) => void
}

/** O que dura a entrada do fusível que acaba de assentar. */
const ASSENTAR_MS = 420

export function PainelDosFios({ fios, resolvido, onGirar, onLigar, eu, teclado, pecaQueFalta = null, alvoDaPeca = false, onTocarEncaixe }: PropsDoPainelDosFios) {
  const id = `fi${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const modo = fios.modo
  const mexe = modo === 'girar' ? onGirar !== undefined : onLigar !== undefined
  const interativo = mexe && !resolvido
  const raiz = useRef<HTMLDivElement>(null)
  const material = fios.material
  const lado = fios.lado

  // O lance previsto; cai sozinho quando a vista muda ou quando a espera acaba.
  const [previsto, setPrevisto] = useState<{ base: FiosNaVista; vista: FiosNaVista } | null>(null)
  const vista = previsto !== null && previsto.base === fios ? previsto.vista : fios
  useEffect(() => {
    if (previsto === null || previsto.base !== fios) return
    const espera = window.setTimeout(() => setPrevisto(null), ESPERA_DA_VISTA_MS)
    return () => window.clearTimeout(espera)
  }, [previsto, fios])

  const [escolhida, setEscolhida] = useState(0)
  const [parEscolhido, setParEscolhido] = useState<{ par: number; casa: number } | null>(null)
  const [instantaneo, setInstantaneo] = useState(false)
  const [tremendo, setTremendo] = useState<number | null>(null)
  const [desenho, setDesenho] = useState<Desenho | null>(null)
  const desenhoAgora = useRef<Desenho | null>(null)
  useEffect(() => {
    if (tremendo === null) return
    const fim = window.setTimeout(() => setTremendo(null), TREMOR_MS)
    return () => window.clearTimeout(fim)
  }, [tremendo])

  // O contato: com o dedo, a corrente espera a peça assentar; o teclado e o movimento reduzido não esperam.
  const [contato, setContato] = useState<FiosNaVista | null>(null)
  const fimDoContato = useRef<number | null>(null)
  useEffect(
    () => () => {
      if (fimDoContato.current !== null) window.clearTimeout(fimDoContato.current)
    },
    [],
  )
  const vistaDaLuz = contato ?? vista

  // Os pedidos esperando a rajada acabar: o último giro de cada peça e o último fio de cada par.
  const pendentes = useRef(new Map<string, () => void>())
  const rajada = useRef<number | null>(null)
  const enviarAgora = useRef(() => {})
  useEffect(() => {
    enviarAgora.current = () => {
      rajada.current = null
      const lista = [...pendentes.current.values()]
      pendentes.current.clear()
      for (const enviar of lista) enviar()
    }
  })
  useEffect(
    () => () => {
      if (rajada.current === null) return
      window.clearTimeout(rajada.current)
      enviarAgora.current()
    },
    [],
  )
  const enfileirar = (chave: string, enviar: () => void, agora: boolean) => {
    pendentes.current.set(chave, enviar)
    if (rajada.current !== null) window.clearTimeout(rajada.current)
    if (agora) enviarAgora.current()
    else rajada.current = window.setTimeout(() => enviarAgora.current(), RAJADA_MS)
  }

  // A vista que se vê: no modo pares, o fio sendo puxado já entra nela.
  const vistaDoFio = useMemo(() => {
    if (desenho === null) return vista
    const previa = preverCaminho(vista, desenho.par, desenho.caminho)
    return previa === null || previa === 'ocupado' ? vista : previa
  }, [vista, desenho])
  const energia = useMemo(() => (modo === 'girar' ? energiaDaVista(vistaDaLuz) : null), [modo, vistaDaLuz])
  const pares = useMemo(() => (modo === 'pares' ? paresDaVista(vistaDoFio) : null), [modo, vistaDoFio])
  const linhas = useMemo(() => (energia === null ? null : linhasDaCorrente(vistaDaLuz, energia)), [energia, vistaDaLuz])
  const acesas = useMemo(() => new Set(energia?.acesas ?? []), [energia])
  const emCurto = energia !== null && energia.emCurto.length > 0

  // Os estalos: quando uma lâmpada acende ou um par liga (depois de abrir; ao abrir, nada estala).
  const [estalos, setEstalos] = useState<{ chave: string; casa: number; luz: string }[]>([])
  const fechadosAntes = useRef<Set<string> | null>(null)
  const fimDosEstalos = useRef(new Set<number>())
  useEffect(() => {
    const timers = fimDosEstalos.current
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
      timers.clear()
    }
  }, [])
  const fechados = useMemo(() => {
    const lista: { chave: string; casa: number; luz: string }[] = []
    if (energia !== null) for (const i of energia.acesas) {
      const peca = vistaDaLuz.pecas[i]
      if (peca !== undefined) lista.push({ chave: `l${i}`, casa: peca.casa, luz: luzDa(vistaDaLuz.cores ? peca.cor : SEM_COR, false).miolo })
    }
    if (pares !== null)
      pares.pares.forEach((par, i) => {
        if (!pares.ligados[i] || desenho?.par === i) return
        const luz = corDoFio(par.cor).miolo
        lista.push({ chave: `p${i}a`, casa: par.a, luz }, { chave: `p${i}b`, casa: par.b, luz })
      })
    return lista
  }, [energia, pares, vistaDaLuz, desenho])
  useEffect(() => {
    const agora = new Set(fechados.map((f) => f.chave))
    const antes = fechadosAntes.current
    fechadosAntes.current = agora
    if (antes === null) return
    const novos = fechados.filter((f) => !antes.has(f.chave)).map((f) => ({ ...f, chave: `${f.chave}-${performance.now().toFixed(0)}` }))
    if (novos.length === 0) return
    setEstalos((lista) => [...lista, ...novos].slice(-12))
    // Cada leva some sozinha; um timer por leva (cancelar no próximo render deixaria o estalo para sempre).
    const timer = window.setTimeout(() => {
      fimDosEstalos.current.delete(timer)
      setEstalos((lista) => lista.filter((e) => !novos.some((n) => n.chave === e.chave)))
    }, ESTALO_MS)
    fimDosEstalos.current.add(timer)
  }, [fechados])

  // O giro na tela anda sempre pelo lado mais curto.
  const angulos = useRef(new Map<number, { giro: number; angulo: number }>())
  const anguloDe = (indice: number, giro: number): number => {
    const antes = angulos.current.get(indice)
    if (antes === undefined) {
      angulos.current.set(indice, { giro, angulo: giro * 90 })
      return giro * 90
    }
    if (antes.giro === giro) return antes.angulo
    const delta = ((giro - antes.giro + 6) % 4) - 2
    const angulo = antes.angulo + (delta === -2 ? 2 : delta) * 90
    angulos.current.set(indice, { giro, angulo })
    return angulo
  }

  const moveis = vista.pecas.filter((peca) => peca.movel !== null)
  const atual = moveis.find((peca) => peca.movel === escolhida) ?? moveis[0]
  const pecaDe = (movel: number) => vista.pecas.find((peca) => peca.movel === movel)
  const reduzido = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

  // ---------------------------------------------------------------- girar
  const girar = (movel: number, passo: number, doTeclado: boolean) => {
    if (!interativo || modo !== 'girar') return
    const peca = pecaDe(movel)
    if (peca === undefined) return
    if (!formaQueGira(peca.forma)) {
      setTremendo(movel)
      tocarSomDosFios('preso', material)
      return
    }
    const giro = (peca.giro + passo + 4) % 4
    const nova = preverGiro(vista, movel, giro)
    if (nova === null || nova === vista) return
    setInstantaneo(doTeclado)
    setEscolhida(movel)
    if (!doTeclado && !reduzido()) {
      setContato((antes) => antes ?? vistaDaLuz)
      if (fimDoContato.current !== null) window.clearTimeout(fimDoContato.current)
      fimDoContato.current = window.setTimeout(() => {
        fimDoContato.current = null
        setContato(null)
      }, CONTATO_MS)
    } else setContato(null)
    setPrevisto({ base: fios, vista: nova })
    tocarSomDosFios('gira', material)
    const antes = energiaDaVista(vista)
    const depois = energiaDaVista(nova)
    const atraso = doTeclado ? 40 : CONTATO_MS
    if (depois.emCurto.length > 0 && antes.emCurto.length === 0) window.setTimeout(() => tocarSomDosFios('curto', material), atraso)
    else if (depois.acesas.length > antes.acesas.length) window.setTimeout(() => tocarSomDosFios('liga', material), atraso)
    enfileirar(`g${movel}`, () => onGirar?.(movel, giro), false)
  }

  /** A peça que gira mais perto no rumo da seta (a mesma linha ou coluna primeiro). */
  const vizinhaNaSeta = (movel: number, dx: number, dy: number): number | null => {
    const de = pecaDe(movel)
    if (de === undefined) return null
    const [x0, y0] = [de.casa % lado, Math.floor(de.casa / lado)]
    let melhor: { movel: number; nota: number } | null = null
    for (const peca of moveis) {
      if (peca.movel === null || peca.movel === movel) continue
      const [x, y] = [peca.casa % lado, Math.floor(peca.casa / lado)]
      const frente = dx !== 0 ? (x - x0) * dx : (y - y0) * dy
      const lado_ = dx !== 0 ? Math.abs(y - y0) : Math.abs(x - x0)
      if (frente <= 0) continue
      const nota = lado_ * (lado + 1) + frente
      if (melhor === null || nota < melhor.nota) melhor = { movel: peca.movel, nota }
    }
    return melhor?.movel ?? null
  }
  const focarPeca = (movel: number) => {
    setEscolhida(movel)
    raiz.current?.querySelector<HTMLElement>(`[data-peca="${movel}"]`)?.focus()
  }

  // ---------------------------------------------------------------- pares
  const casaNoPonto = (clienteX: number, clienteY: number): number | null => {
    const quadro = raiz.current?.getBoundingClientRect()
    if (quadro === undefined || quadro.width === 0) return null
    const passo = GRADE.lado / lado
    const coluna = Math.floor((((clienteX - quadro.left) / quadro.width) * LARGURA_DO_QUADRO - GRADE.x) / passo)
    const linha = Math.floor((((clienteY - quadro.top) / quadro.height) * ALTURA_DO_QUADRO - GRADE.y) / passo)
    return coluna < 0 || linha < 0 || coluna >= lado || linha >= lado ? null : linha * lado + coluna
  }
  const estadoDosPares = (): EstadoDosPares => paresDaVista(vista)

  /** O fio do par mudou na tela: prevê, toca e manda (agora, ou depois da rajada do teclado). */
  const ligar = (par: number, caminho: readonly number[], doTeclado: boolean) => {
    const final = caminho.length <= 1 ? [] : [...caminho]
    const antes = vista.caminhos[par] ?? []
    if (mesmoCaminho(final, antes)) return
    const nova = preverCaminho(vista, par, final)
    if (nova === null || nova === 'ocupado') {
      tocarSomDosFios('preso', material)
      return
    }
    setInstantaneo(doTeclado)
    setPrevisto({ base: fios, vista: nova })
    const ligadosAntes = paresDaVista(vista).ligados.filter(Boolean).length
    if (paresDaVista(nova).ligados.filter(Boolean).length > ligadosAntes) window.setTimeout(() => tocarSomDosFios('liga', material), 40)
    enfileirar(`p${par}`, () => onLigar?.(par, final), !doTeclado)
  }

  const apertarNaPlaca = (evento: EventoDePonteiro<HTMLDivElement>) => {
    if (!interativo || modo !== 'pares' || desenhoAgora.current !== null || evento.button !== 0) return
    const casa = casaNoPonto(evento.clientX, evento.clientY)
    if (casa === null) return
    const estado = estadoDosPares()
    const doTerminal = estado.pares.findIndex((par) => par.a === casa || par.b === casa)
    let novo: Desenho | null = null
    if (doTerminal >= 0) novo = { ponteiro: evento.pointerId, par: doTerminal, caminho: [casa], antes: [...(vista.caminhos[doTerminal] ?? [])], barrada: null }
    else {
      const doFio = vista.caminhos.findIndex((fio) => fio.includes(casa))
      const fio = vista.caminhos[doFio]
      if (doFio >= 0 && fio !== undefined) novo = { ponteiro: evento.pointerId, par: doFio, caminho: fio.slice(0, fio.indexOf(casa) + 1), antes: [...fio], barrada: null }
    }
    if (novo === null) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    evento.preventDefault()
    const par = estado.pares[novo.par]
    setParEscolhido(par === undefined ? null : { par: novo.par, casa: novo.caminho[0] ?? par.a })
    desenhoAgora.current = novo
    setDesenho(novo)
    tocarSomDosFios('puxa', material)
  }
  const moverNaPlaca = (evento: EventoDePonteiro<HTMLDivElement>) => {
    const gesto = desenhoAgora.current
    if (gesto === null || gesto.ponteiro !== evento.pointerId) return
    const alvo = casaNoPonto(evento.clientX, evento.clientY)
    if (alvo === null) return
    let caminho = gesto.caminho
    let barrada: number | null = null
    for (let passos = 0; passos < lado * 2; passos++) {
      const fim = caminho[caminho.length - 1]
      if (fim === undefined) break
      const proxima = vizinhaRumo(fim, alvo, lado)
      if (proxima === null) break
      const passo = passoDoFio(vista, gesto.par, caminho, proxima)
      if (passo.barrada !== null) barrada = passo.barrada
      if (mesmoCaminho(passo.caminho, caminho)) break
      caminho = passo.caminho
    }
    if (mesmoCaminho(caminho, gesto.caminho) && barrada === gesto.barrada) return
    if (caminho.length > gesto.caminho.length) tocarSomDosFios('puxa', material)
    if (barrada !== null && barrada !== gesto.barrada) tocarSomDosFios('preso', material)
    const novo = { ...gesto, caminho, barrada }
    desenhoAgora.current = novo
    setDesenho(novo)
  }
  const soltarNaPlaca = (evento: EventoDePonteiro<HTMLDivElement>, cancelou: boolean) => {
    const gesto = desenhoAgora.current
    if (gesto === null || gesto.ponteiro !== evento.pointerId) return
    desenhoAgora.current = null
    setDesenho(null)
    if (!cancelou) ligar(gesto.par, gesto.caminho, false)
  }

  /** Pelo teclado: o par escolhido puxa o fio uma casa no rumo da seta. */
  const puxarComSeta = (dx: number, dy: number, doTeclado: boolean) => {
    if (!interativo || modo !== 'pares') return
    const estado = estadoDosPares()
    const escolhido = parEscolhido ?? (estado.pares[0] === undefined ? null : { par: 0, casa: estado.pares[0].a })
    if (escolhido === null) return
    const fio = vista.caminhos[escolhido.par] ?? []
    const caminho = fio.length > 0 ? fio : [escolhido.casa]
    const fim = caminho[caminho.length - 1]
    if (fim === undefined) return
    const [x, y] = [(fim % lado) + dx, Math.floor(fim / lado) + dy]
    if (x < 0 || y < 0 || x >= lado || y >= lado) {
      tocarSomDosFios('preso', material)
      return
    }
    const passo = passoDoFio(vista, escolhido.par, caminho, y * lado + x)
    if (passo.barrada !== null || mesmoCaminho(passo.caminho, caminho)) {
      if (passo.barrada !== null) setTremendo(-1 - passo.barrada)
      tocarSomDosFios('preso', material)
      return
    }
    tocarSomDosFios('puxa', material)
    ligar(escolhido.par, passo.caminho, doTeclado)
  }
  const apagarFio = (par: number, doTeclado: boolean) => {
    if (!interativo || (vista.caminhos[par] ?? []).length === 0) return
    ligar(par, [], doTeclado)
  }

  // ---------------------------------------------------------------- teclado
  /** As teclas valem para a peça (ou o par) escolhida; devolve se a tecla era do painel. */
  const tecla = (evento: KeyboardEvent): boolean => {
    if (desenhoAgora.current !== null && evento.key === 'Escape') {
      desenhoAgora.current = null
      setDesenho(null)
      evento.preventDefault()
      return true
    }
    if (!interativo || evento.ctrlKey || evento.metaKey || evento.altKey) return false
    const alvo = evento.target instanceof Element ? evento.target : null
    if (alvo !== null && alvo !== document.body && raiz.current !== null && !raiz.current.contains(alvo)) return false
    const naPeca = alvo === null || alvo === document.body || alvo.closest('.qpz-fi__peca') !== null
    const k = evento.key
    const seta = k === 'ArrowLeft' ? [-1, 0] : k === 'ArrowRight' ? [1, 0] : k === 'ArrowUp' ? [0, -1] : k === 'ArrowDown' ? [0, 1] : null
    if (modo === 'girar') {
      if (atual?.movel == null) return false
      const movel = atual.movel
      if ((k === 'Enter' || k === ' ' || k === 'r') && naPeca) girar(movel, 1, true)
      else if (k === 'R' && naPeca) girar(movel, -1, true)
      else if (seta !== null && naPeca) {
        const proxima = vizinhaNaSeta(movel, seta[0] ?? 0, seta[1] ?? 0)
        if (proxima !== null) focarPeca(proxima)
      } else return false
    } else {
      if (seta !== null && naPeca) puxarComSeta(seta[0] ?? 0, seta[1] ?? 0, true)
      else if ((k === 'Delete' || k === 'Backspace') && naPeca && parEscolhido !== null) apagarFio(parEscolhido.par, true)
      else return false
    }
    evento.preventDefault()
    return true
  }
  const teclaAgora = useRef(tecla)
  useEffect(() => {
    teclaAgora.current = tecla
  })
  useEffect(() => {
    if (teclado === undefined) return
    teclado.current = (evento) => teclaAgora.current(evento)
    return () => {
      teclado.current = null
    }
  }, [teclado])

  // ---------------------------------------------------------------- textos
  // O fusível que falta: a peça dele e se ainda está fora; ao assentar (a vista do host o trouxe), entra curto e o relé estala.
  const fusivel = vista.pecaQueFalta?.peca ?? null
  const fusivelFora = fusivelForaDaVista(vista) !== null
  const foraAntes = useRef(fusivelFora)
  const [assentando, setAssentando] = useState(false)
  useEffect(() => {
    const antes = foraAntes.current
    foraAntes.current = fusivelFora
    if (!antes || fusivelFora) return
    setAssentando(true)
    tocarSomDosFios('liga', material)
    const fim = window.setTimeout(() => setAssentando(false), ASSENTAR_MS)
    return () => window.clearTimeout(fim)
  }, [fusivelFora, material])

  const deOutros = new Map(vista.ultimas.filter((ultima) => ultima.por !== '' && ultima.por !== eu).map((ultima) => [ultima.peca, ultima.por]))
  const ultima = fios.ultimas.at(-1)
  const lampadas = energia?.lampadas.length ?? 0
  const acesasAgora = energia?.acesas.length ?? 0
  const ligadosAgora = pares?.ligados.filter(Boolean).length ?? 0
  const totalDePares = pares?.pares.length ?? 0
  const contagem =
    modo === 'girar'
      ? `${acesasAgora} de ${lampadas} ${lampadas === 1 ? 'lâmpada acesa' : 'lâmpadas acesas'}`
      : `${ligadosAgora} de ${totalDePares} ${totalDePares === 1 ? 'par ligado' : 'pares ligados'}${vista.cobrir && pares !== null ? `, ${pares.cobertas} de ${pares.total} casas com fio` : ''}`
  const nomeDaUltima = (() => {
    if (ultima === undefined) return null
    if (modo === 'girar') {
      const peca = pecaDe(ultima.peca)
      return peca === undefined ? null : `${ultima.por === eu ? 'Você girou' : `${ultima.por} girou`} ${nomeDaPecaDeFio(peca, vista.cores).toLowerCase()}`
    }
    const par = pares?.pares[ultima.peca]
    return par === undefined ? null : `${ultima.por === eu ? 'Você mexeu' : `${ultima.por} mexeu`} no fio ${NOME_DA_COR_DO_FIO[par.cor] ?? ''}`
  })()
  const textoDoCurto = 'Curto-circuito: duas cores de corrente na mesma rede.'
  const leitor = resolvido
    ? modo === 'girar'
      ? 'Todas as lâmpadas acenderam.'
      : 'Todos os pares estão ligados.'
    : `${nomeDaUltima === null ? '' : `${nomeDaUltima}. `}${contagem}.${emCurto ? ` ${textoDoCurto}` : ''}`

  // O ponteiro do amperímetro: de -ângulo (nada) a perto do fim; a faixa vermelha é só do curto.
  const fracao = resolvido ? 1 : modo === 'girar' ? (lampadas === 0 ? 0 : acesasAgora / lampadas) : totalDePares === 0 ? 0 : Math.min(0.92, ligadosAgora / totalDePares)
  const anguloDoPonteiro = emCurto ? ANGULO_DO_PONTEIRO - 5 : -ANGULO_DO_PONTEIRO + fracao * (ANGULO_DO_PONTEIRO * 2 - 24)

  const par = parEscolhido === null ? undefined : pares?.pares[parEscolhido.par]
  const parAtual = par ?? pares?.pares[0]
  const indiceDoParAtual = par !== undefined && parEscolhido !== null ? parEscolhido.par : 0
  const fioDoParAtual = vista.caminhos[indiceDoParAtual] ?? []

  return (
    <div
      ref={raiz}
      className={classes('qpz-fi', `is-${modo}`, resolvido && 'is-resolvido', !interativo && 'is-parado', emCurto && 'is-curto', desenho !== null && 'is-puxando')}
      data-material={material}
      data-instantaneo={instantaneo || undefined}
      role="group"
      aria-label={
        !mexe
          ? 'Painel dos fios'
          : modo === 'girar'
            ? `Painel de ${lado} por ${lado} com ${moveis.length} ${moveis.length === 1 ? 'peça' : 'peças'} para girar: leve a corrente da fonte a todas as lâmpadas`
            : `Placa de ${lado} por ${lado}: ligue cada par de terminais da mesma cor sem cruzar os fios${vista.cobrir ? ', passando por todas as casas' : ''}`
      }
    >
      <Gradientes id={id} material={material} />
      <div className="qpz-fi__moldura" style={{ left: px(GRADE.x - 18), top: py(GRADE.y - 18), width: px(GRADE.lado + 36), height: py(GRADE.lado + 36) }} aria-hidden="true" />

      {/* Os fios com isolante de pano (modo pares), por baixo dos bornes; o ligado leva a corrente correndo. */}
      {modo === 'pares' && pares !== null && (
        <svg className="qpz-fi__fios" style={{ left: px(GRADE.x), top: py(GRADE.y), width: px(GRADE.lado), height: py(GRADE.lado) }} viewBox={`0 0 ${lado} ${lado}`} aria-hidden="true" focusable="false">
          {vistaDoFio.caminhos.map((caminho, i) => {
            if (caminho.length < 2) return null
            const cor = corDoFio(pares.pares[i]?.cor ?? 0)
            const d = trilhaDoFio(caminho, lado)
            const ligado = pares.ligados[i] === true && desenho?.par !== i
            return (
              <g key={i} className={classes('qpz-fi__fio', ligado && 'is-ligado', desenho?.par === i && 'is-puxado')}>
                <path d={d} className="qpz-fi__sombra" stroke="#000" />
                <path d={d} className="qpz-fi__contorno" stroke={cor.escuro} />
                <path d={d} className="qpz-fi__isolante" stroke={cor.isolante} />
                <path d={d} className="qpz-fi__trama" stroke={cor.escuro} />
                <path d={d} className="qpz-fi__reflexo" stroke={cor.claro} />
                {ligado && (
                  <>
                    <path d={d} className="qpz-fi__brilho" stroke={cor.luz} />
                    <path d={d} className="qpz-fi__corre" stroke={cor.miolo} />
                  </>
                )}
              </g>
            )
          })}
        </svg>
      )}

      {/* As peças, na ordem da placa: as que giram são botões (modo girar); os bornes também (modo pares, para o teclado). */}
      {vista.pecas.map((peca, indice) => {
        if (indice === fusivel) {
          const giro = <span className="qpz-fi__giro" style={{ transform: `rotate(${anguloDe(indice, peca.giro)}deg)` }} aria-hidden="true"><DesenhoDoFusivel id={id} material={material} posto={!fusivelFora} aceso={!fusivelFora && (energia?.corrente.has(peca.casa) ?? false)} /></span>
          // Posto: uma peça cravada como as outras fixas (não gira). Fora: o soquete é o botão do encaixe.
          if (!fusivelFora || pecaQueFalta === null || onTocarEncaixe === undefined) {
            return (
              <span key={indice} className={classes('qpz-fi__peca', 'is-fixa', 'is-fusivel', fusivelFora && 'is-vazio', assentando && 'is-assentando')} style={lugarDaCasa(peca.casa, lado)} aria-hidden="true">
                {giro}
              </span>
            )
          }
          return (
            <button
              key={indice}
              type="button"
              className={classes('qpz-fi__peca', 'qpz-fi__falta', 'is-fusivel', 'is-vazio', alvoDaPeca && !resolvido && 'is-pode')}
              style={lugarDaCasa(peca.casa, lado)}
              data-alvo="encaixe"
              data-enc={pecaQueFalta.id}
              aria-label={`O soquete do fusível que falta, ${ondeNaGrade(peca.casa, lado)}${alvoDaPeca ? ': ponha o fusível da mão' : ': ache o fusível e encaixe aqui'}`}
              aria-disabled={resolvido || undefined}
              onClick={(evento) => onTocarEncaixe(pecaQueFalta.id, evento.currentTarget)}
            >
              {giro}
            </button>
          )
        }
        const movel = peca.movel
        const gira = movel !== null
        const acesa = acesas.has(indice)
        const angulo = peca.forma === 'terminal' ? 0 : anguloDe(indice, peca.giro)
        const luz = luzDa(vista.cores ? peca.cor : SEM_COR, false)
        const corpo = (
          <>
            {peca.forma === 'destino' && <span className="qpz-fi__aura" style={{ '--fi-aura': luz.luz } as CSSProperties} aria-hidden="true" />}
            <span className="qpz-fi__giro" style={{ transform: `rotate(${angulo}deg)` }} aria-hidden="true">
              <DesenhoDoFio forma={peca.forma} cor={vista.cores || peca.forma === 'terminal' ? peca.cor : SEM_COR} id={id} material={material} cores={vista.cores || peca.forma === 'terminal'} gira={gira} acesa={acesa} />
            </span>
          </>
        )
        const textoBase = `${nomeDaPecaDeFio(peca, vista.cores)}, ${peca.forma === 'terminal' ? '' : `liga ${ladosLigados(saidasDaPeca(peca))}, `}${ondeNaGrade(peca.casa, lado)}`
        if (modo === 'pares' && peca.forma === 'terminal' && onLigar !== undefined && pares !== null) {
          const i = pares.pares.findIndex((p) => p.a === peca.casa || p.b === peca.casa)
          const ligado = i >= 0 && pares.ligados[i] === true
          return (
            <button
              key={indice}
              type="button"
              className={classes('qpz-fi__peca', 'is-terminal', parEscolhido?.casa === peca.casa && interativo && 'is-escolhida')}
              style={lugarDaCasa(peca.casa, lado)}
              data-casa={peca.casa}
              aria-label={`${textoBase}${ligado ? ', ligado' : i < 0 ? ', sem par' : ''}`}
              aria-disabled={!interativo || i < 0 || undefined}
              onFocus={() => i >= 0 && setParEscolhido({ par: i, casa: peca.casa })}
              onClick={() => i >= 0 && setParEscolhido({ par: i, casa: peca.casa })}
              onKeyDown={teclado === undefined ? (evento: EventoDeTecla<HTMLButtonElement>) => void tecla(evento.nativeEvent) : undefined}
            >
              {corpo}
            </button>
          )
        }
        // Fixa, ou só para ver: um desenho, nunca um botão que não faz nada.
        if (!gira || onGirar === undefined || modo !== 'girar') {
          return (
            <span key={indice} className={classes('qpz-fi__peca', gira ? 'is-movel' : 'is-fixa', `is-${peca.forma}`, acesa && 'is-acesa')} style={lugarDaCasa(peca.casa, lado)} aria-hidden="true">
              {corpo}
            </span>
          )
        }
        const deOutro = deOutros.get(movel)
        return (
          <button
            key={indice}
            type="button"
            className={classes('qpz-fi__peca', 'is-movel', `is-${peca.forma}`, atual?.movel === movel && interativo && 'is-escolhida', tremendo === movel && 'is-presa', deOutro !== undefined && 'is-de-outro')}
            style={lugarDaCasa(peca.casa, lado)}
            data-peca={movel}
            tabIndex={atual?.movel === movel ? 0 : -1}
            aria-label={textoBase}
            aria-disabled={!interativo || undefined}
            onFocus={() => setEscolhida(movel)}
            onClick={(evento) => girar(movel, 1, evento.detail === 0)}
            onKeyDown={teclado === undefined ? (evento: EventoDeTecla<HTMLButtonElement>) => void tecla(evento.nativeEvent) : undefined}
          >
            {corpo}
            {deOutro !== undefined && !resolvido && (
              <span className="qpz-fi__quem" aria-hidden="true">
                {deOutro}
              </span>
            )}
          </button>
        )
      })}

      {/* A corrente (modo girar): soma luz no cobre (screen), por cima das peças; corre da fonte para fora. */}
      {linhas !== null && (
        <svg className="qpz-fi__corrente" style={{ left: px(GRADE.x), top: py(GRADE.y), width: px(GRADE.lado), height: py(GRADE.lado) }} viewBox={`0 0 ${lado} ${lado}`} aria-hidden="true" focusable="false">
          {linhas.grupos.map((g) => (
            <g key={g.curto ? 'curto' : g.luz} className={classes('qpz-fi__rede', g.curto && 'is-curto')}>
              <path d={g.d} className="qpz-fi__halo" stroke={g.luz} />
              <path d={g.d} className="qpz-fi__nucleo" stroke={g.luz} />
              <path d={g.d} className="qpz-fi__corre" stroke={g.miolo} />
            </g>
          ))}
          {linhas.pontas.map((ponta) => (
            <circle key={ponta.chave} className="qpz-fi__ponta" cx={ponta.x} cy={ponta.y} r={0.05} fill={ponta.luz} />
          ))}
        </svg>
      )}

      {/* As faíscas do curto, nas fontes da rede em curto. */}
      {energia !== null &&
        energia.emCurto.slice(0, 4).map((indice) => {
          const fonte = vistaDaLuz.pecas[indice]
          return fonte === undefined ? null : (
            <span key={`curto-${indice}`} className="qpz-fi__chispa" style={lugarDaCasa(fonte.casa, lado)} aria-hidden="true">
              <svg viewBox="0 0 100 100" focusable="false">
                <path d="M50 8L44 30L56 34L46 58M78 22L64 40L74 46L60 64M20 30L36 44L28 50L40 66M86 64L68 60L72 72L56 76M14 70L32 66L30 78L44 80" fill="none" stroke={LUZ_DO_CURTO.miolo} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          )
        })}

      {/* O estalo de quando o circuito fecha: a lâmpada que acende, os bornes do par que ligou. */}
      {estalos.map((estalo) => (
        <span key={estalo.chave} className="qpz-fi__estalo" style={{ ...lugarDaCasa(estalo.casa, lado), '--fi-estalo': estalo.luz } as CSSProperties} aria-hidden="true">
          <svg viewBox="0 0 100 100" focusable="false">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((graus) => (
              <path key={graus} d="M50 22V8" transform={`rotate(${graus} 50 50)`} stroke={estalo.luz} strokeWidth="4" strokeLinecap="round" />
            ))}
            <circle cx="50" cy="50" r="16" fill={estalo.luz} opacity="0.7" />
          </svg>
        </span>
      ))}

      {/* A casa de outro fio, no puxar: acende de vermelho e não deixa passar. */}
      {desenho?.barrada != null && <div className="qpz-fi__alvo is-barrada" style={lugarDaCasa(desenho.barrada, lado)} aria-hidden="true" />}
      {tremendo !== null && tremendo < 0 && <div className="qpz-fi__alvo is-barrada" style={lugarDaCasa(-1 - tremendo, lado)} aria-hidden="true" />}

      {/* Onde o dedo puxa os fios (modo pares). */}
      {modo === 'pares' && interativo && (
        <div
          className="qpz-fi__toque"
          style={{ left: px(GRADE.x), top: py(GRADE.y), width: px(GRADE.lado), height: py(GRADE.lado) }}
          aria-hidden="true"
          onPointerDown={apertarNaPlaca}
          onPointerMove={moverNaPlaca}
          onPointerUp={(evento) => soltarNaPlaca(evento, false)}
          onPointerCancel={(evento) => soltarNaPlaca(evento, true)}
          onLostPointerCapture={(evento) => soltarNaPlaca(evento, true)}
        />
      )}

      {/* O nome de quem mexeu por último num fio (modo pares). */}
      {modo === 'pares' &&
        !resolvido &&
        [...deOutros].map(([i, quem]) => {
          const fio = vista.caminhos[i] ?? []
          const casa = fio[fio.length - 1] ?? pares?.pares[i]?.a
          return casa === undefined ? null : (
            <span key={`quem-${i}`} className="qpz-fi__quem is-solto" style={lugarDaCasa(casa, lado)} aria-hidden="true">
              <span>{quem}</span>
            </span>
          )
        })}

      {/* O ponteiro do amperímetro e o pino dele. */}
      <span className="qpz-fi__ponteiro" style={{ left: px(MOSTRADOR.x - 4), top: py(MOSTRADOR.y - MOSTRADOR.raio * 0.86), width: px(8), height: py(MOSTRADOR.raio * 0.86), rotate: `${anguloDoPonteiro.toFixed(1)}deg` }} aria-hidden="true">
        <span className="qpz-fi__agulha" />
      </span>
      <span className="qpz-fi__pino" style={{ left: px(MOSTRADOR.x - 11), top: py(MOSTRADOR.y - 11), width: px(22), height: py(22) }} aria-hidden="true" />

      {/* A caixa: a peça escolhida (girar) ou o par escolhido (pares); botões de 44 px. */}
      {mexe && (
        <div className="qpz-fi__controles" style={{ left: px(PLACA.x + PLACA.largura + 22), top: py(GRADE.y + 10), width: px(300) }}>
          {resolvido ? (
            <p className="qpz-fi__titulo">{modo === 'girar' ? 'Todas as lâmpadas acenderam.' : 'Todos os pares estão ligados.'}</p>
          ) : modo === 'girar' ? (
            atual === undefined || atual.movel === null ? (
              <p className="qpz-fi__titulo">Nada para girar aqui.</p>
            ) : (
              <>
                <p className="qpz-fi__titulo">{nomeDaPecaDeFio(atual, vista.cores)}</p>
                <p className="qpz-fi__estado">Liga {ladosLigados(saidasDaPeca(atual))}.</p>
                <div className="qpz-fi__botoes">
                  <button type="button" className="qpz-fi__botao" aria-label={`Girar ${nomeDaPecaDeFio(atual, vista.cores).toLowerCase()} para a esquerda`} onClick={(evento) => atual.movel !== null && girar(atual.movel, -1, evento.detail === 0)}>
                    <span aria-hidden="true">↺</span>
                  </button>
                  <button type="button" className="qpz-fi__botao" aria-label={`Girar ${nomeDaPecaDeFio(atual, vista.cores).toLowerCase()} para a direita`} onClick={(evento) => atual.movel !== null && girar(atual.movel, 1, evento.detail === 0)}>
                    <span aria-hidden="true">↻</span>
                  </button>
                </div>
                <p className="qpz-fi__contagem">{contagem}</p>
                {emCurto && <p className="qpz-fi__alerta">{textoDoCurto}</p>}
                <p className="qpz-fi__dica">Toque numa peça para girá-la 90 graus. Pelo teclado, as setas escolhem a peça e Enter gira.</p>
                {vista.cores && <p className="qpz-fi__dica">Cada lâmpada só acende com a corrente da cor dela.</p>}
              </>
            )
          ) : parAtual === undefined ? (
            <p className="qpz-fi__titulo">Nenhum par para ligar aqui.</p>
          ) : (
            <>
              <p className="qpz-fi__titulo">
                <span className="qpz-fi__amostra" style={{ background: corDoFio(parAtual.cor).isolante }} aria-hidden="true" />
                Fio {NOME_DA_COR_DO_FIO[parAtual.cor] ?? ''}
              </p>
              <p className="qpz-fi__estado">{pares?.ligados[indiceDoParAtual] === true ? 'Ligado de um terminal ao outro.' : fioDoParAtual.length > 0 ? `Puxado por ${fioDoParAtual.length} casas; falta chegar ao outro terminal.` : 'Sem fio: puxe de um dos dois terminais.'}</p>
              <div className="qpz-fi__cruz">
                {([
                  ['cima', 0, -1, '▲'],
                  ['esquerda', -1, 0, '◀'],
                  ['direita', 1, 0, '▶'],
                  ['baixo', 0, 1, '▼'],
                ] as const).map(([rumo, dx, dy, seta]) => (
                  <button key={rumo} type="button" className={`qpz-fi__botao qpz-fi__seta--${rumo}`} aria-label={`Puxar o fio ${NOME_DA_COR_DO_FIO[parAtual.cor] ?? ''} para ${rumo === 'cima' || rumo === 'baixo' ? '' : 'a '}${rumo}`} onClick={(evento) => puxarComSeta(dx, dy, evento.detail === 0)}>
                    <span aria-hidden="true">{seta}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="qpz-fi__botao qpz-fi__apagar" disabled={fioDoParAtual.length === 0} onClick={(evento) => apagarFio(indiceDoParAtual, evento.detail === 0)}>
                Apagar este fio
              </button>
              <p className="qpz-fi__contagem">{contagem}</p>
              <p className="qpz-fi__dica">Arraste de um terminal ao outro da mesma cor; os fios não se cruzam.{vista.cobrir ? ' Toda casa da placa precisa de fio.' : ''}</p>
            </>
          )}
        </div>
      )}
      <span className="qpz-fi__leitor" aria-live="polite">
        {leitor}
      </span>
    </div>
  )
}

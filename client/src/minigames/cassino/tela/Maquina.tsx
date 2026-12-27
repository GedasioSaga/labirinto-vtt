import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type Ref } from 'react'
import type { GiroNaTela } from '../../../net/protocoloDoCassino'
import { pausaDaFestaMs } from '../../../regras/cassino/festa'
import { custoDaAposta, FRENTE_DA_MAQUINA, ROLOS_PARA_ABRIR, tamanhoDaFesta, type MaquinaDoCassino, type Rodada } from '../../../regras/cassino/maquinas'
import { PuxadaEmCena, simbolosDaMaquina, type EventoDaPuxada } from '../encenacao'
import { casaDoAlto, VOLTA } from '../movimento'
import { Alavanca, type MaoNaAlavanca } from './Alavanca'
import type { SomDaMaquina } from './audio'
import { ALTURA, Corpo, LARGURA, MEDIDAS } from './corpos'
import { imagemDoSimbolo, prepararRastros, rastroDoSimbolo } from './simbolos'
import { festejando, type FestaEmCena, type ForcasDaFesta, type MaoNaFesta } from './useFestaEmCena'

/**
 * A MÁQUINA ABERTA: o corpo, os rolos, a alavanca (ou o botão) e as luzes da festa. Quem anda os rolos é a `PuxadaEmCena`; aqui ela é
 * pintada quadro a quadro, só com `transform`. Nada desta tela decide prêmio: ela mostra o que o mestre mandou.
 */

export interface MaoNaMaquina {
  /** O gesto do teclado: puxa, ou para os rolos que já correm. */
  agir(): void
  /** Só para o que já corre. */
  apressar(): void
}

interface MaquinaProps {
  ref?: Ref<MaoNaMaquina>
  maquina: MaquinaDoCassino
  giro?: GiroNaTela
  /** `false` = a puxada é de antes de a tela abrir: aparece parada. */
  encenar: boolean
  /** Muda a cada recusa do mestre: os rolos param onde estavam. */
  recusa?: number
  linhas: number
  /** O prêmio grande que ela já pode ver, em fichas: o da aposta mais o que a mesa juntou. */
  grande: number
  /** A festa que a tela mostra agora, e quem a conduz. */
  festa: FestaEmCena | null
  maoDaFesta?: MaoNaFesta
  forcas: ForcasDaFesta
  calmo: boolean
  som(): SomDaMaquina | null
  /** Manda a puxada ao mestre. `false` = não saiu, e os rolos nem arrancam. */
  aoPuxar(): boolean
  aoEscolherLinhas(linhas: number): void
  aoMexer(correndo: boolean): void
}

interface Vista {
  correndo: boolean
  pararam: number
  suspense: boolean
  /** A rodada parada no vidro. */
  rodada: Rodada | null
  indice: number
  /** Mandou parar antes de o mestre responder: os rolos param assim que ele disser no quê. */
  parando: boolean
  /** Pediu pressa nos giros grátis. */
  ligeiro: boolean
  bau: boolean
}

const CASAS = VOLTA + 4
const pct = (parte: number, todo: number): string => `${(parte / todo) * 100}%`
/** Onde a alavanca entra no corpo do antigo: o pivô dela cai no cubo dourado. */
const ALAVANCA = { x: 584, y: 178, w: 120, h: 420 }
const TROCA_DE_LINHA_MS = 900

/** Quais casas do vidro fazem o ganho `i` (coluna e altura). */
const casasDoGanho = (maquina: MaquinaDoCassino, rodada: Rodada | null, i: number): ReadonlySet<string> => {
  const ganho = rodada?.ganhos[i]
  return new Set(ganho === undefined ? [] : FRENTE_DA_MAQUINA[maquina].linhas[ganho.linha].slice(0, ganho.quantos).map((altura, rolo) => `${rolo}:${altura}`))
}

export function Maquina(props: MaquinaProps): JSX.Element {
  const { ref, maquina, giro, encenar, recusa, linhas, grande, festa, maoDaFesta, forcas, calmo, som, aoPuxar, aoEscolherLinhas, aoMexer } = props
  const frente = FRENTE_DA_MAQUINA[maquina]
  const { vidro, letreiro, botao } = MEDIDAS[maquina]
  const parada = giro !== undefined && !encenar ? (giro.giro.rodadas[giro.giro.rodadas.length - 1] ?? null) : null
  const [vista, setVista] = useState<Vista>({ correndo: false, pararam: frente.rolos, suspense: false, rodada: parada, indice: 0, parando: false, ligeiro: false, bau: false })
  const [linhaVista, setLinhaVista] = useState(0)

  const fitas = useRef<(HTMLDivElement | null)[]>([])
  const pintadas = useRef<string[][]>([])
  const vidroRef = useRef<HTMLDivElement>(null)
  const braco = useRef<MaoNaAlavanca>(null)
  const quadro = useRef(0)
  const giroRef = useRef(giro)
  const aviso = useRef<(evento: EventoDaPuxada) => void>(() => undefined)
  const [cena] = useState(() => new PuxadaEmCena(maquina, parada?.janela ?? null, (evento) => aviso.current(evento)))

  const pintar = useCallback(
    (agora: number) => {
      cena.posicoes(agora, calmo).forEach((posicao, i) => {
        const fita = fitas.current[i]
        if (fita == null) return
        const corre = !calmo && cena.velocidadeAlta(i, agora)
        fita.toggleAttribute('data-corre', corre)
        const antes = (pintadas.current[i] ??= [])
        for (let casa = 0; casa < CASAS; casa++) {
          const imagem = (corre ? rastroDoSimbolo : imagemDoSimbolo)(cena.fitas[i][casa % VOLTA])
          if (antes[casa] === imagem) continue
          antes[casa] = imagem
          fita.children[casa]?.setAttribute('src', imagem)
        }
        fita.style.transform = `translate3d(0, ${(-casaDoAlto(posicao) / CASAS) * 100}%, 0)`
      })
    },
    [calmo, cena],
  )

  const andar = useCallback(() => {
    cancelAnimationFrame(quadro.current)
    const passo = () => {
      const agora = performance.now()
      const segue = cena.quadro(agora)
      pintar(agora)
      if (segue) quadro.current = requestAnimationFrame(passo)
    }
    passo()
  }, [cena, pintar])

  useLayoutEffect(() => {
    giroRef.current = giro
    aviso.current = (evento) => {
      const atual = giroRef.current
      if (evento.tipo === 'parou') {
        som()?.parou(evento.rolo, evento.rolo === frente.rolos - 1)
        if (!calmo) vidroRef.current?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(0.6%)' }, { transform: 'translateY(0)' }], { duration: 130, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
        setVista((v) => ({ ...v, pararam: evento.rolo + 1 }))
      } else if (evento.tipo === 'suspense') {
        som()?.suspense(evento.emMs / 1000)
        setVista((v) => ({ ...v, suspense: true }))
      } else if (evento.tipo === 'rodada') {
        // Com giros grátis, cada um que paga já dá um sinal; a festa inteira vem no fim, com a soma.
        if ((atual?.giro.rodadas.length ?? 1) > 1 && evento.rodada.premio > 0) som()?.ficha()
        setLinhaVista(0)
        setVista((v) => ({ ...v, rodada: evento.rodada, indice: evento.indice, suspense: false }))
      } else if (evento.tipo === 'proxima') {
        som()?.rolando()
        setVista((v) => ({ ...v, rodada: null, indice: evento.indice, pararam: 0 }))
      } else if (evento.tipo === 'tesouro') {
        som()?.bau()
        setVista((v) => ({ ...v, bau: true }))
      } else if (evento.tipo === 'segura') {
        maoDaFesta?.segurar(atual?.vez ?? 0, evento.ms)
      } else {
        const tamanho = atual === undefined ? 'nada' : tamanhoDaFesta(atual.giro.premio, custoDaAposta(maquina, atual.aposta), atual.giro.grande !== undefined)
        maoDaFesta?.comecar(atual?.vez ?? 0, tamanho)
        setVista((v) => ({ ...v, correndo: false, bau: false }))
        aoMexer(false)
      }
    }
  })

  // A resposta do mestre, ou a puxada que ficou no ar quando a conexão caiu: aí os rolos arrancam agora.
  const pausa = useRef(forcas.pausa)
  useLayoutEffect(() => {
    pausa.current = forcas.pausa
  }, [forcas.pausa])
  const vezVista = useRef(encenar ? 0 : (giro?.vez ?? 0))
  useEffect(() => {
    if (giro === undefined || giro.vez === vezVista.current) return
    vezVista.current = giro.vez
    const agora = performance.now()
    if (cena.fase === 'parada') cena.puxar(agora)
    cena.chegou(giro.giro, agora, pausaDaFestaMs(giro.giro, pausa.current))
    maoDaFesta?.limpar()
    setVista((v) => ({ ...v, correndo: true, parando: false, rodada: null, pararam: 0 }))
    aoMexer(true)
    andar()
  }, [andar, aoMexer, cena, giro, maoDaFesta])

  useEffect(() => {
    // Os rolos já têm resultado (a mesa reabriu no meio de um giro pago): eles param nele, e o aviso vem depois.
    if (recusa === undefined || !cena.desistir()) return
    pintar(performance.now())
    som()?.negado()
    setVista((v) => ({ ...v, correndo: false, parando: false, pararam: frente.rolos }))
    aoMexer(false)
    // Só a recusa nova importa: o resto é lido como está na hora.
  }, [recusa]) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => pintar(performance.now()), [pintar])
  useEffect(() => () => cancelAnimationFrame(quadro.current), [])
  useEffect(() => {
    // Sem rastro (imagem que não abriu), os rolos correm com o desenho nítido.
    if (!calmo) prepararRastros(simbolosDaMaquina(maquina)).catch(() => undefined)
  }, [calmo, maquina])

  // As linhas que pagaram se revezam enquanto a máquina está parada; no prêmio grande, só depois da festa.
  const quantosGanhos = vista.rodada?.ganhos.length ?? 0
  const noGrande = festa?.tamanho === 'grande' && festa.fase !== 'sobra'
  const contando = festa?.fase === 'contando'
  const acesa = festejando(festa) && forcas.luzes > 0 ? festa.tamanho : 'nada'
  useEffect(() => {
    if (quantosGanhos < 2 || noGrande) return
    const troca = setInterval(() => setLinhaVista((i) => i + 1), TROCA_DE_LINHA_MS)
    return () => clearInterval(troca)
  }, [noGrande, quantosGanhos])

  const apressar = useCallback(() => {
    cena.apressar(performance.now())
    setVista((v) => ({ ...v, parando: cena.vaiPararAoChegar, ligeiro: v.indice > 0 }))
  }, [cena])
  const agir = useCallback(() => {
    if (cena.fase !== 'parada') {
      apressar()
      return
    }
    // O valor ainda sobe: o primeiro toque o traz inteiro, e só o seguinte gira.
    if (contando) {
      maoDaFesta?.pular()
      return
    }
    if (!aoPuxar()) {
      som()?.negado()
      return
    }
    som()?.puxou()
    som()?.rolando()
    maoDaFesta?.limpar()
    setVista((v) => ({ ...v, correndo: true, rodada: null, indice: 0, ligeiro: false, pararam: 0, suspense: false }))
    aoMexer(true)
    cena.puxar(performance.now())
    andar()
  }, [andar, aoMexer, aoPuxar, apressar, cena, contando, maoDaFesta, som])
  useImperativeHandle(ref, () => ({ agir: () => (braco.current === null ? agir() : braco.current.puxar()), apressar }), [agir, apressar])

  const ganhoVisto = quantosGanhos === 0 ? null : linhaVista % quantosGanhos
  const acesas = casasDoGanho(maquina, vista.rodada, ganhoVisto ?? -1)
  const ganho = ganhoVisto === null ? undefined : vista.rodada?.ganhos[ganhoVisto]
  const gratis = giro !== undefined && vista.indice > 0 ? `Giro grátis ${vista.indice} de ${giro.giro.rodadas.length - 1}` : null
  const acelera = gratis !== null && !vista.ligeiro
  /** O valor do prêmio grande só aparece contando: escrito na linha antes, ele estragaria a festa. */
  const escondeOValor = contando || (vista.correndo && giro?.giro.grande !== undefined) || (festejando(festa) && festa.tamanho === 'grande')
  /** A placa do valor passa por cima do letreiro: ele apaga, em vez de os dois se misturarem. */
  const comAPlaca = festejando(festa) && festa.tamanho !== 'bom'
  const nomeDoGesto = contando ? 'Pular a contagem' : vista.correndo ? (acelera ? 'Acelerar os giros grátis' : 'Parar os rolos') : maquina === 'antigo' ? 'Puxar a alavanca' : 'Girar'

  return (
    <div
      className="cas-maquina" data-maquina={maquina} data-correndo={vista.correndo || undefined} data-calmo={calmo || undefined} style={{ '--luzes': forcas.luzes } as CSSProperties}
      data-festa={acesa} data-segura={festa?.fase === 'segura' || undefined}
    >
      <div className="cas-raios" />
      <Corpo maquina={maquina} />
      <div className="cas-acesa" />
      <div className="cas-sombra" />
      <output className="cas-letreiro" data-apagado={comAPlaca || undefined} style={{ left: pct(letreiro.x, LARGURA), top: pct(letreiro.y, ALTURA), width: pct(letreiro.w, LARGURA), height: pct(letreiro.h, ALTURA) }}>
        {acesa === 'grande' ? 'Prêmio grande!' : gratis ?? `Prêmio grande ${grande.toLocaleString('pt-BR')}`}
      </output>
      <div className="cas-vidro" ref={vidroRef} style={{ left: pct(vidro.x, LARGURA), top: pct(vidro.y, ALTURA), width: pct(vidro.w, LARGURA), height: pct(vidro.h, ALTURA) }}>
        {Array.from({ length: frente.rolos }, (_, i) => (
          <div key={i} className="cas-rolo" data-espera={(vista.suspense && i === frente.rolos - 1) || undefined}>
            <div className="cas-fita" ref={(no) => { fitas.current[i] = no }} data-some={(calmo && vista.correndo && i >= vista.pararam) || undefined}>
              {Array.from({ length: CASAS }, (__, casa) => (
                <img key={casa} alt="" draggable={false} decoding="sync" />
              ))}
            </div>
            {[0, 1, 2].map((altura) => (
              <i key={altura} className="cas-casa" style={{ top: `${(altura * 100) / 3}%` }} data-acesa={acesas.has(`${i}:${altura}`) || undefined} data-apagada={(ganhoVisto !== null && !acesas.has(`${i}:${altura}`)) || undefined} />
            ))}
          </div>
        ))}
        <svg className="cas-linhas" viewBox={`0 0 ${frente.rolos * 100} 300`} preserveAspectRatio="none" aria-hidden="true">
          {ganho !== undefined && <polyline key={ganho.linha} points={frente.linhas[ganho.linha].map((altura, i) => `${i * 100 + 50},${altura * 100 + 50}`).join(' ')} />}
        </svg>
        {ganho !== undefined && !escondeOValor && <b className="cas-valor" data-em-cima={frente.linhas[ganho.linha][Math.floor(frente.rolos / 2)] === 2 || undefined}>+{ganho.valor.toLocaleString('pt-BR')}</b>}
        <span className="cas-seta esquerda" /><span className="cas-seta direita" />
      </div>
      {botao !== undefined && (
        <button
          type="button" className="cas-botao" aria-label={nomeDoGesto} title={nomeDoGesto} data-comprido={(vista.correndo && (acelera || vista.parando)) || undefined} onClick={agir}
          style={{ left: pct(botao.x - botao.r, LARGURA), top: pct(botao.y - botao.r, ALTURA), width: pct(botao.r * 2, LARGURA), height: pct(botao.r * 2, ALTURA) }}
        >
          {contando ? 'Pular' : !vista.correndo ? 'Girar' : vista.parando ? 'Parando' : acelera ? 'Acelerar' : 'Parar'}
        </button>
      )}
      {maquina === 'antigo' && (
        <div className="cas-alavanca__lugar" style={{ left: pct(ALAVANCA.x, LARGURA), top: pct(ALAVANCA.y, ALTURA), width: pct(ALAVANCA.w, LARGURA), height: pct(ALAVANCA.h, ALTURA) }}>
          <Alavanca ref={braco} rotulo={nomeDoGesto} calmo={calmo} aoPuxar={agir} aoDente={() => som()?.dente()} aoTocar={() => som()?.retomar()} />
        </div>
      )}
      {frente.opcoesDeLinhas.length > 1 && (
        <div className="cas-teclas" role="radiogroup" aria-label="Linhas que valem">
          {frente.opcoesDeLinhas.map((quantas) => (
            <button key={quantas} type="button" role="radio" aria-checked={quantas === linhas} disabled={vista.correndo} onClick={() => aoEscolherLinhas(quantas)}>
              <b>{quantas}</b> {quantas === 1 ? 'linha' : 'linhas'}
            </button>
          ))}
        </div>
      )}
      {vista.bau && giro?.giro.tesouro !== undefined && (
        <div className="cas-bau" role="status">
          <img src={imagemDoSimbolo('bau')} alt="" />
          <strong>O baú abriu: {giro.giro.tesouro.vezes} vezes a aposta</strong>
          <span>{ROLOS_PARA_ABRIR} baús no vidro abrem o tesouro</span>
        </div>
      )}
    </div>
  )
}

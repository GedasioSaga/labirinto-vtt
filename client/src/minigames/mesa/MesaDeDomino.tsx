import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { LadoDaMesa, LanceDomino, LanceFeitoDomino, PecaDomino, VisaoDomino } from '../../lib/jogosDeMesa/index'
import { classes } from '../../lib/primitivosDaTela'
import { distanciaDaCaixa, menos, type Ponto } from './arrastoDaPeca'
import { useArrastoNoDomino } from './arrastoNoDomino'
import { animar, BlocoDaVez, CartaoDoFim, DURACAO_ENTRAR_MS, nomeDoLugar, plural, quadrosDeEntrar, type PropsDoJogoDeMesa } from './comum'
import { encaixar, type PecaNaFila } from './layoutDomino'
import { pousar } from './movimentoDasCartas'
import { CostasDomino, DefsDasPecas, DesenhoDoDomino } from './pecas'
import { tocarSomDoTabuleiro } from './somDoTabuleiro'
import { sonsDoDomino, useSonsDaPartida } from './sonsDaPartida'
import { feltroDoDomino, madeiraDaMoldura } from './texturas'
import './mesa.css'
import './arrasto.css'

/**
 * DOMINÓ na mesa do mapa, fatia F5 do PLANO. A mesa em serpentina no feltro;
 * embaixo, a mão do lugar desta tela (só ela: a visão não traz as outras); em
 * volta, os outros lugares de costas, com a quantidade de peças. Toque na
 * peça que serve numa ponta só devolve o índice na hora; a que serve nas duas
 * marca as duas pontas no feltro para escolher. Com o mouse, a peça também se
 * arrasta até a ponta (`arrastoNoDomino.ts`). Comprar e passar são botões.
 */

/** O que a tela lê da visão; a guarda do fio (visaoNoFio.ts) confere exatamente isto. */
export type VisaoDoDomino = Pick<
  VisaoDomino,
  'lugares' | 'duplas' | 'minhaMao' | 'quantidadeNaMao' | 'monte' | 'mesa' | 'centro' | 'pontas' | 'vez' | 'abertura' | 'lancesFeitos' | 'ultimo' | 'fim'
>
export type PropsDoDomino = PropsDoJogoDeMesa<VisaoDoDomino, LanceDomino>

/** Onde ficam os outros lugares, a partir de quem está nesta tela (embaixo). */
const POSICOES: Record<number, readonly ('esq' | 'topo' | 'dir')[]> = { 2: ['topo'], 3: ['esq', 'dir'], 4: ['esq', 'topo', 'dir'] }
const ALVO_MINIMO_PX = 44
const LADOS: readonly LadoDaMesa[] = ['esquerda', 'direita']
/** A peça solta até esta distância do alvo, em px, ainda vale. */
const FOLGA_DO_ALVO_PX = 24

interface Escolha {
  visao: VisaoDoDomino
  peca: PecaDomino | null
  /** Está no ar, com o ponteiro: marca também a ponta única e o centro da mesa vazia. */
  puxada: boolean
  erro: string
}

const mesmaPeca = (x: readonly number[], y: readonly number[]): boolean => (x[0] === y[0] && x[1] === y[1]) || (x[0] === y[1] && x[1] === y[0])
const textoPeca = (p: readonly number[]): string => `${p[0]}|${p[1]}`

function chipDoLugar(visao: VisaoDoDomino, lugar: number): string {
  if (!visao.duplas) return 'solo'
  return lugar % 2 === 0 ? 'dupla-a' : 'dupla-b'
}

function textoDoUltimo(u: LanceFeitoDomino | null, visao: VisaoDoDomino, nomes: readonly string[]): string {
  if (u === null) return 'Ninguém jogou ainda.'
  const quem = nomeDoLugar(nomes, u.lugar)
  if (u.tipo === 'comprar') return `${quem} comprou uma peça do monte.`
  if (u.tipo === 'passar') return `${quem} passou: nenhuma peça servia.`
  const peca = u.peca ? textoPeca(u.peca) : ''
  return visao.mesa.length === 1 ? `${quem} abriu com ${peca}.` : `${quem} jogou ${peca} na ponta ${u.lado ?? ''}.`
}

function caixaDaPeca(p: PecaNaFila, u: number, x0: number, y0: number, folga: number): CSSProperties {
  const w = p.eixo === 'h' ? 2 : 1
  const h = p.eixo === 'h' ? 1 : 2
  return {
    left: `${(x0 + (p.cx - w / 2) * u + folga).toFixed(1)}px`,
    top: `${(y0 + (p.cy - h / 2) * u + folga).toFixed(1)}px`,
    width: `${(w * u - folga * 2).toFixed(1)}px`,
    height: `${(h * u - folga * 2).toFixed(1)}px`,
  }
}

/** Alvo de toque centrado na ponta livre, nunca menor que 44 px de lado; medidas em px do feltro. */
function caixaDoAlvo(p: Pick<PecaNaFila, 'cx' | 'cy' | 'eixo'>, u: number, x0: number, y0: number): { left: number; top: number; width: number; height: number } {
  const width = Math.max(ALVO_MINIMO_PX, (p.eixo === 'h' ? 2 : 1) * u)
  const height = Math.max(ALVO_MINIMO_PX, (p.eixo === 'h' ? 1 : 2) * u)
  return { left: x0 + p.cx * u - width / 2, top: y0 + p.cy * u - height / 2, width, height }
}

/** Com a mesa vazia, a peça que abre pousa no meio do feltro. */
const CENTRO_DA_MESA: Pick<PecaNaFila, 'cx' | 'cy' | 'eixo'> = { cx: 0, cy: 0, eixo: 'v' }

function Assento(props: { visao: VisaoDoDomino; vez: number | null; nomes: readonly string[]; lugar: number; posicao: string; meu: number | null }) {
  const { visao, vez, nomes, lugar, posicao, meu } = props
  const quantidade = visao.quantidadeNaMao[lugar] ?? 0
  const parceiro = visao.duplas && meu !== null && lugar !== meu && lugar % 2 === meu % 2
  return (
    <div className={classes('jm-assento', `jm-assento--${posicao}`, vez === lugar && 'jm-assento--vez')}>
      <div className="jm-assento-nome">
        <span className={`jm-chip jm-chip--${chipDoLugar(visao, lugar)}`} aria-hidden="true" />
        {nomeDoLugar(nomes, lugar)}
      </div>
      <div className="jm-assento-info">
        {plural(quantidade, 'peça', 'peças')}
        {parceiro ? ', sua dupla' : ''}
      </div>
      <div className="jm-costas" aria-hidden="true">
        {Array.from({ length: quantidade }, (_, i) => (
          <CostasDomino key={i} />
        ))}
      </div>
    </div>
  )
}

export function MesaDeDomino({ visao, lances, nomes, lugar, encerrada, onLance, onFechar }: PropsDoDomino) {
  const vez = encerrada === true ? null : visao.vez
  const [guardada, setEscolha] = useState<Escolha | null>(null)
  const escolha = guardada !== null && guardada.visao === visao ? guardada : null
  const escolhida = escolha?.peca ?? null
  const puxada = escolha?.puxada ?? false
  const escolher = (mudanca: Partial<Omit<Escolha, 'visao'>>): void => setEscolha({ visao, peca: null, puxada: false, erro: '', ...mudanca })
  /** A peça já pousou, e já soou, na mão de quem a soltou: o lance que chega não repete nada. */
  const soltou = useRef(false)
  useSonsDaPartida(visao, lugar, sonsDoDomino, soltou)

  const mesa = useRef<HTMLDivElement>(null)
  const feltro = useRef<HTMLDivElement>(null)
  const ultimaPeca = useRef<HTMLDivElement>(null)
  const ultimaChave = useRef(visao.lancesFeitos)
  const [tamanho, setTamanho] = useState({ largura: 0, altura: 0 })

  useLayoutEffect(() => {
    const el = feltro.current
    if (el === null) return
    const medir = (): void => setTamanho((t) => (t.largura === el.clientWidth && t.altura === el.clientHeight ? t : { largura: el.clientWidth, altura: el.clientHeight }))
    medir()
    if (typeof ResizeObserver === 'undefined') return
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  const n = visao.lugares
  const perspectiva = lugar ?? 0
  const minhaVez = vez !== null && vez === lugar && lances.length > 0
  const { u, fila } = encaixar(visao.mesa, visao.centro, tamanho.largura, tamanho.altura)
  const x0 = tamanho.largura / 2
  const y0 = tamanho.altura / 2
  const ultimo = visao.ultimo
  const indiceDaUltima = ultimo?.tipo === 'jogar' ? (ultimo.lado === 'esquerda' ? 0 : visao.mesa.length - 1) : -1

  const opcoesDa = (peca: readonly number[]): { lance: LanceDomino; indice: number }[] =>
    lances.flatMap((lance, indice) => (lance.tipo === 'jogar' && mesmaPeca(lance.peca, peca) ? [{ lance, indice }] : []))

  const tocarPeca = (peca: PecaDomino): void => {
    if (noAr?.solta === true) return
    if (!minhaVez) {
      escolher({ erro: vez === null ? '' : 'Espere a sua vez.' })
      return
    }
    const opcoes = opcoesDa(peca)
    const unica = opcoes.length === 1 ? opcoes[0] : undefined
    if (unica !== undefined) {
      escolher({})
      onLance(unica.indice)
      return
    }
    if (opcoes.length > 1) {
      const solta = escolhida !== null && mesmaPeca(escolhida, peca)
      if (!solta) tocarSomDoTabuleiro('pegar')
      escolher({ peca: solta ? null : peca })
      return
    }
    if (visao.pontas === null) escolher({ erro: visao.abertura ? `A partida abre com a peça ${textoPeca(visao.abertura)}.` : 'Essa peça não abre a partida.' })
    else escolher({ erro: `A ${textoPeca(peca)} não encaixa: as pontas são ${visao.pontas.esquerda} e ${visao.pontas.direita}.` })
  }

  /** A ponta (ou o centro da mesa vazia) onde a peça foi solta; `null` = longe de todas. */
  const alvoPerto = (onde: readonly Ponto[]): LadoDaMesa | 'centro' | null => {
    const caixa = feltro.current?.getBoundingClientRect()
    if (caixa === undefined) return null
    const canto = { x: caixa.left, y: caixa.top }
    const { pontas } = fila
    const alvos: { alvo: LadoDaMesa | 'centro'; ponta: Pick<PecaNaFila, 'cx' | 'cy' | 'eixo'> }[] = pontas === null ? [{ alvo: 'centro', ponta: CENTRO_DA_MESA }] : LADOS.map((lado) => ({ alvo: lado, ponta: pontas[lado] }))
    const [perto] = alvos
      .map(({ alvo, ponta }) => ({ alvo, longe: Math.min(...onde.map((p) => distanciaDaCaixa(caixaDoAlvo(ponta, u, x0, y0), menos(p, canto)))) }))
      .sort((a, b) => a.longe - b.longe)
    return perto !== undefined && perto.longe <= FOLGA_DO_ALVO_PX ? perto.alvo : null
  }

  const soltarPeca = (peca: PecaDomino, onde: readonly Ponto[] | null): boolean => {
    const alvo = onde === null || !minhaVez ? null : alvoPerto(onde)
    const opcao = alvo === null ? undefined : opcoesDa(peca).find((o) => alvo === 'centro' || (o.lance.tipo === 'jogar' && o.lance.lado === alvo))
    if (opcao === undefined) {
      const { pontas } = visao
      escolher({ erro: alvo === null || alvo === 'centro' || pontas === null ? '' : `A ${textoPeca(peca)} não encaixa na ponta ${alvo}, que mostra ${pontas[alvo]}.` })
      return false
    }
    escolher({})
    soltou.current = true
    tocarSomDoTabuleiro(visao.minhaMao?.length === 1 ? 'bater' : 'pedra')
    onLance(opcao.indice)
    return true
  }

  const arrasto = useArrastoNoDomino(mesa, {
    pegavel: (peca) => minhaVez && opcoesDa(peca).length > 0,
    onPegar: (peca) => {
      tocarSomDoTabuleiro('pegar')
      escolher({ peca, puxada: true })
    },
    onSoltar: soltarPeca,
    onSemResposta: () => {
      soltou.current = false
    },
  })
  const { noAr } = arrasto

  // A peça que acabou de cair na mesa entra com uma escala curta (só quando chega lance novo);
  // a que a pessoa arrastou segue de onde foi solta.
  useLayoutEffect(() => {
    if (ultimaChave.current === visao.lancesFeitos) return
    ultimaChave.current = visao.lancesFeitos
    const deOndeSoltou = soltou.current ? arrasto.copia.current?.getBoundingClientRect() : undefined
    if (deOndeSoltou !== undefined && ultimaPeca.current !== null) pousar(ultimaPeca.current, deOndeSoltou, deOndeSoltou.height / (2 * u))
    else animar(ultimaPeca.current, quadrosDeEntrar(0.9), DURACAO_ENTRAR_MS)
    arrasto.recolher()
  })

  const jogarNaPonta = (lado: LadoDaMesa): void => {
    if (escolhida === null) return
    const opcao = opcoesDa(escolhida).find((o) => o.lance.tipo === 'jogar' && o.lance.lado === lado)
    if (opcao === undefined) return
    escolher({})
    onLance(opcao.indice)
  }

  const indiceDoTipo = (tipo: 'comprar' | 'passar'): number => lances.findIndex((l) => l.tipo === tipo)
  const comprar = indiceDoTipo('comprar')
  const passar = indiceDoTipo('passar')
  const mao = lugar !== null ? visao.minhaMao : null
  const madeira = madeiraDaMoldura()
  const textura = feltroDoDomino()

  return (
    <div className="jm-raiz">
      <div className="jm-jogo-domino" data-pessoas={n} ref={mesa}>
        <DefsDasPecas />
        {(POSICOES[n] ?? []).map((posicao, k) => {
          const outro = (perspectiva + k + 1) % n
          return <Assento key={outro} visao={visao} vez={vez} nomes={nomes} lugar={outro} posicao={posicao} meu={lugar} />
        })}
        <div className="jm-feltro-moldura" style={madeira ? { backgroundImage: madeira } : undefined}>
          <div className="jm-feltro" ref={feltro} role="group" aria-label="Mesa do dominó" style={textura ? { backgroundImage: `radial-gradient(ellipse at 50% 45%, rgba(255, 255, 255, 0.06), rgba(0, 0, 0, 0.22) 85%), ${textura}` } : undefined}>
            {fila.pecas.map((p, i) => (
              <div
                key={i}
                ref={i === indiceDaUltima ? ultimaPeca : undefined}
                className={classes('jm-domino-peca', i === indiceDaUltima && 'jm-domino-peca--ultima')}
                style={caixaDaPeca(p, u, x0, y0, 1)}
              >
                <DesenhoDoDomino a={p.a} b={p.b} eixo={p.eixo} />
              </div>
            ))}
            {visao.mesa.length === 0 && (
              <p className="jm-mesa-vazia">
                {mao !== null && visao.abertura !== null && mao.some((p) => visao.abertura !== null && mesmaPeca(p, visao.abertura))
                  ? `Você abre a partida com a peça ${textoPeca(visao.abertura)}. Toque nela na sua mão, ou arraste até aqui.`
                  : 'A mesa está vazia. Abre quem tem a maior carroça.'}
              </p>
            )}
            {escolhida !== null &&
              fila.pontas !== null &&
              LADOS.map((lado) => {
                const ponta = fila.pontas?.[lado]
                if (ponta === undefined || !opcoesDa(escolhida).some((o) => o.lance.tipo === 'jogar' && o.lance.lado === lado)) return null
                return (
                  <button
                    key={lado}
                    type="button"
                    className="jm-ponta-alvo"
                    data-lado={lado}
                    style={caixaDoAlvo(ponta, u, x0, y0)}
                    aria-label={`Jogar ${textoPeca(escolhida)} na ponta ${lado}${visao.pontas ? `, que mostra ${visao.pontas[lado]}` : ''}`}
                    onClick={() => jogarNaPonta(lado)}
                  >
                    Aqui
                  </button>
                )
              })}
            {puxada && fila.pontas === null && <div className="jm-ponta-alvo" data-lado="centro" style={caixaDoAlvo(CENTRO_DA_MESA, u, x0, y0)} aria-hidden="true" />}
            {!visao.duplas && (
              <div className="jm-monte">
                <CostasDomino />
                <span>{visao.monte ? `Monte ${visao.monte}` : 'Monte vazio'}</span>
              </div>
            )}
          </div>
          {visao.fim && <CartaoDoFim resultado={visao.fim} nomes={nomes} lugar={lugar} onFechar={onFechar} />}
        </div>
        <div className="jm-mao-area">
          {mao === null ? (
            <>
              <Assento visao={visao} vez={vez} nomes={nomes} lugar={0} posicao="baixo" meu={null} />
              <p className="jm-assistindo">Você está assistindo: as mãos ficam escondidas.</p>
            </>
          ) : (
            <>
              <div className="jm-mao-rotulo">
                <strong>
                  <span className={`jm-chip jm-chip--${chipDoLugar(visao, perspectiva)}`} aria-hidden="true" /> {nomeDoLugar(nomes, perspectiva)}
                </strong>
                <BlocoDaVez vez={vez} nomes={nomes} lugar={lugar} />
              </div>
              <div
                className="jm-mao"
                role="group"
                aria-label="Sua mão"
                onKeyDown={(evento) => {
                  if (evento.key === 'Escape' && arrasto.cancelar()) evento.stopPropagation()
                }}
              >
                {mao.map((peca) => {
                  const opcoes = minhaVez ? opcoesDa(peca) : []
                  const onde = opcoes.length === 2 ? 'serve nas duas pontas' : opcoes.length === 1 ? `serve na ponta ${opcoes[0]?.lance.tipo === 'jogar' ? opcoes[0].lance.lado : ''}` : 'não serve agora'
                  const marcada = escolhida !== null && mesmaPeca(escolhida, peca)
                  return (
                    <button
                      key={`${peca[0]}${peca[1]}`}
                      type="button"
                      className={classes(
                        'jm-mao-peca',
                        opcoes.length > 0 && 'jm-mao-peca--joga',
                        marcada && !puxada && 'jm-mao-peca--escolhida',
                        noAr !== null && mesmaPeca(noAr.peca, peca) && 'jm-mao-peca--no-ar',
                      )}
                      data-peca={`${peca[0]}${peca[1]}`}
                      aria-disabled={opcoes.length === 0}
                      aria-pressed={opcoes.length > 1 ? marcada : undefined}
                      aria-label={`Peça ${peca[0]} e ${peca[1]}, ${onde}`}
                      onPointerDown={(evento) => arrasto.aoApertar(evento, peca)}
                      onPointerMove={arrasto.aoMover}
                      onPointerUp={arrasto.aoSoltar}
                      onPointerCancel={arrasto.cancelar}
                      onLostPointerCapture={arrasto.cancelar}
                      onClick={(evento) => {
                        if (!arrasto.veioDoArrasto(evento)) tocarPeca(peca)
                      }}
                    >
                      <DesenhoDoDomino a={peca[0]} b={peca[1]} eixo="v" />
                    </button>
                  )
                })}
              </div>
              {(comprar >= 0 || passar >= 0) && (
                <div className="jm-mao-acoes">
                  {comprar >= 0 && (
                    <button type="button" className="jm-btn jm-btn--primario" onClick={() => onLance(comprar)}>
                      Comprar do monte
                    </button>
                  )}
                  {passar >= 0 && (
                    <button type="button" className="jm-btn jm-btn--primario" onClick={() => onLance(passar)}>
                      Passar a vez
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
        <div className="jm-rodape">
          <span>{textoDoUltimo(ultimo, visao, nomes)}</span>
          {visao.pontas && (
            <span>
              Pontas: {visao.pontas.esquerda} e {visao.pontas.direita}
            </span>
          )}
          {escolhida !== null && !puxada && <span>A {textoPeca(escolhida)} serve nas duas pontas: escolha onde na mesa.</span>}
          <p className="jm-erro" role="status">
            {escolha?.erro ?? ''}
          </p>
        </div>
        {noAr !== null && (
          <div className="jm-peca-no-ar" key={`${noAr.peca[0]}${noAr.peca[1]}`} ref={arrasto.copia} style={noAr.caixa} aria-hidden="true">
            <DesenhoDoDomino a={noAr.peca[0]} b={noAr.peca[1]} eixo="v" />
          </div>
        )}
      </div>
    </div>
  )
}


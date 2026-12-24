import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { SENHA_MAX } from '../../lib/fechaduras/tipos'
import { PlayerLockPad } from '../../player/PlayerLockPad'
import { useMaoDaDemonstracao } from '../demonstracao/useMaoDaDemonstracao'
import type { PropsDaTela } from '../tipos'
import { tremer } from '../tremor'
import {
  apagar,
  avancar,
  confirmar,
  criarPartida,
  enviarDoCampo,
  faltaParaEsquecer,
  limpar,
  PONTO,
  responder,
  teclaLimpa,
  TECLAS_DE_LETRAS,
  TECLAS_DE_NUMEROS,
  teclar,
  terminou,
  trocarModo,
  visorDe,
  type ConfigDaSenha,
  type EventoDaSenha,
  type MensagemDoVisor,
  type ModoDoTeclado,
  type PartidaDaSenha,
  type PassoDaSenha,
} from './logica'
import { maoDaSenha } from './mao'
import { tocarSomDaSenha, type SomDaSenha } from './som'
import './senha.css'

/**
 * A TELA DA SENHA (docs/design/fechaduras/PLANO.md, tipo 3): o painel de aço
 * da porta de tecnologia. O visor mostra só pontos; o teclado tem 123 e ABC
 * (e o teclado do computador também digita). OK manda a senha ao host, que
 * confere sem nunca mandá-la ao jogador: errada, o visor diz NEGADO, o painel
 * treme e zumbe; certa, a moldura diz "A porta abriu". A regra é a
 * `logica.ts`; aqui só o desenho, os gestos, o som e o movimento.
 */

/** O quadro mais longo que o relógio do painel anda de uma vez (aba escondida, engasgo). */
const QUADRO_MAX_MS = 100
/** O aviso do host que diz que a fechadura travou (net/fechaduraNoHost.ts, "Senha errada. A fechadura travou."). */
const AVISO_DE_TRAVOU = /travou/i
/** Quanto a tecla do painel fica apertada quando se digita no teclado do computador. */
const ACENDE_MS = 110

const TEXTO_DA_MENSAGEM: Readonly<Record<MensagemDoVisor, string>> = {
  conferindo: 'CONFERINDO',
  negado: 'NEGADO',
  aberta: 'LIBERADO',
  travada: 'TRAVADO',
}

function regraDoPainel(config: ConfigDaSenha): string {
  if (config.esqueceMs !== null) return `Só pontos no visor. Sem apagar um: Limpar apaga tudo. Parado ${Math.round(config.esqueceMs / 1000)} s, o painel apaga.`
  if (config.revelaMs > 0) return 'Cada tecla aparece por um instante antes de virar ponto.'
  return 'Só pontos no visor.'
}

function somDos(eventos: readonly EventoDaSenha[]): SomDaSenha | null {
  if (eventos.includes('negado') || eventos.includes('travou')) return 'negado'
  if (eventos.includes('limpou') || eventos.includes('esqueceu')) return 'limpou'
  if (eventos.includes('apagou') || eventos.includes('cheio')) return 'apagar'
  if (eventos.includes('tecla')) return 'tecla'
  return null
}

function anuncioDos(eventos: readonly EventoDaSenha[]): string | null {
  if (eventos.includes('esqueceu')) return 'O painel apagou a senha: ficou parado demais.'
  if (eventos.includes('cheio')) return `O visor está cheio: até ${SENHA_MAX} caracteres.`
  if (eventos.includes('limpou')) return 'Visor limpo.'
  if (eventos.includes('travou')) return 'Painel travado.'
  if (eventos.includes('negado')) return 'Negado.'
  return null
}

function rotuloDoVisor(p: PartidaDaSenha): string {
  const visor = visorDe(p)
  if (visor.tipo === 'mensagem') return `Visor: ${TEXTO_DA_MENSAGEM[visor.mensagem].toLowerCase()}`
  const n = visor.simbolos.length
  if (n === 0) return 'Visor vazio'
  const ultimo = visor.simbolos[n - 1]
  const quantos = n === 1 ? '1 caractere' : `${n} caracteres`
  return ultimo === PONTO ? `Visor: ${quantos}` : `Visor: ${quantos}, o último é ${ultimo}`
}

/**
 * As teclas do painel não pegam o foco no clique do mouse: assim o Enter do
 * teclado do computador confirma, em vez de repetir a última tecla clicada.
 * O Tab continua andando por elas.
 */
function semFoco(evento: { preventDefault: () => void }): void {
  evento.preventDefault()
}

/**
 * O "não" do painel: o tremor comum das fechaduras (`../tremor.ts`), com a
 * amplitude caindo até parar. (Um ease-out na animação inteira espremeria os
 * 6 px nos primeiros 30 ms: medido em provas/tremor-do-negado.json.)
 */
export const TREMOR_DO_NEGADO = { deslocamentos: [-6, 5, -3, 1.5], duracaoMs: 300 } as const

export default function TelaDeSenha({ fechadura, reduzido, aoTentarSenha, aviso, demonstracao = false }: PropsDaTela) {
  const [partida, setPartida] = useState(() => criarPartida(fechadura))
  const [anuncio, setAnuncio] = useState('')
  const partidaRef = useRef(partida)
  const raizRef = useRef<HTMLDivElement>(null)
  const painelRef = useRef<HTMLDivElement>(null)
  const barraRef = useRef<HTMLSpanElement>(null)
  const avisoVisto = useRef(aviso?.id ?? 0)
  const aoTentarRef = useRef(aoTentarSenha)

  useEffect(() => {
    aoTentarRef.current = aoTentarSenha
  }, [aoTentarSenha])

  const aplicar = useCallback(
    ({ partida: p, eventos }: PassoDaSenha) => {
      if (p === partidaRef.current) return
      partidaRef.current = p
      // Só o relógio andou: nada muda na tela.
      if (eventos.length === 0) return
      setPartida(p)
      const som = somDos(eventos)
      if (som !== null) tocarSomDaSenha(som)
      const texto = anuncioDos(eventos)
      if (texto !== null) setAnuncio(texto)
      if (eventos.includes('negado') || eventos.includes('travou')) tremer(painelRef.current, reduzido, TREMOR_DO_NEGADO.deslocamentos, TREMOR_DO_NEGADO.duracaoMs)
    },
    [reduzido],
  )

  const tocarTecla = useCallback((tecla: string) => aplicar(teclar(partidaRef.current, tecla)), [aplicar])
  const apagarUm = useCallback(() => aplicar(apagar(partidaRef.current)), [aplicar])
  const limparTudo = useCallback(() => aplicar(limpar(partidaRef.current)), [aplicar])
  const trocar = useCallback((modo: ModoDoTeclado) => aplicar(trocarModo(partidaRef.current, modo)), [aplicar])
  const enviar = useCallback(() => {
    const passo = confirmar(partidaRef.current)
    aplicar(passo)
    if (passo.tentativa !== null) aoTentarRef.current(passo.tentativa)
  }, [aplicar])
  // O campo de texto: o mesmo do pino (uma coisa, um lugar). Bom para colar o bilhete e para o leitor de tela.
  const enviarDoCampoDeTexto = useCallback(
    (texto: string) => {
      const passo = enviarDoCampo(partidaRef.current, texto)
      aplicar(passo)
      if (passo.tentativa !== null) aoTentarRef.current(passo.tentativa)
    },
    [aplicar],
  )
  const [comCampo, setComCampo] = useState(false)
  const idDoCampo = useId()

  // Abriu o campo: o foco vai para ele (quem abriu pelo teclado já digita).
  useEffect(() => {
    if (comCampo) raizRef.current?.querySelector<HTMLInputElement>('.fch-senha__campo input')?.focus()
  }, [comCampo])

  // A resposta do host chega como aviso ("Senha errada. Restam 2 tentativas."): NEGADO. A certa fecha a tela (a moldura diz "A porta abriu").
  useEffect(() => {
    if (aviso === null || aviso.id === avisoVisto.current) return
    avisoVisto.current = aviso.id
    if (partidaRef.current.fase !== 'conferindo') return
    aplicar(responder(partidaRef.current, AVISO_DE_TRAVOU.test(aviso.texto) ? 'travada' : 'negado'))
  }, [aviso, aplicar])

  // A senha certa desmonta a tela no mesmo instante em que a moldura passa a "venceu": o som do aceito toca na saída.
  useEffect(() => {
    const moldura = raizRef.current?.closest('.fch-moldura') ?? null
    return () => {
      if (partidaRef.current.fase === 'conferindo' && moldura?.getAttribute('data-fase') === 'venceu') tocarSomDaSenha('aceito')
    }
  }, [])

  // O relógio do painel: a tecla revelada vira ponto, o NEGADO passa e o Difícil esquece.
  useEffect(() => {
    let id = 0
    let antes: number | null = null
    const quadro = (agora: number) => {
      const dt = antes === null ? 0 : Math.min(QUADRO_MAX_MS, agora - antes)
      antes = agora
      const p = partidaRef.current
      if (!terminou(p) && dt > 0) aplicar(avancar(p, dt))
      id = window.requestAnimationFrame(quadro)
    }
    id = window.requestAnimationFrame(quadro)
    return () => window.cancelAnimationFrame(id)
  }, [aplicar])

  // A barra do Difícil: encolhe até o painel apagar; cada tecla a enche de novo.
  useEffect(() => {
    const barra = barraRef.current
    const esquece = partida.config.esqueceMs
    if (barra === null || esquece === null || typeof barra.animate !== 'function') return
    for (const animacao of barra.getAnimations()) animacao.cancel()
    const falta = faltaParaEsquecer(partida)
    if (falta === null || falta <= 0) return
    barra.animate([{ transform: `scaleX(${falta / esquece})` }, { transform: 'scaleX(0)' }], { duration: falta, easing: 'linear', fill: 'forwards' })
  }, [partida])

  /** A tecla do painel afunda quando se digita no teclado do computador (se estiver à vista). */
  const acender = useCallback((tecla: string) => {
    const botao = raizRef.current?.querySelector<HTMLElement>(`[data-tecla="${tecla}"]`)
    if (botao === null || botao === undefined) return
    botao.classList.add('is-apertada')
    window.setTimeout(() => botao.classList.remove('is-apertada'), ACENDE_MS)
  }, [])

  useMaoDaDemonstracao(demonstracao, maoDaSenha, () => partidaRef.current, (tecla) => {
    acender(tecla)
    if (tecla === 'ok') enviar()
    else tocarTecla(tecla)
  })

  // O teclado do computador digita, apaga e confirma (o Esc é da moldura: desiste).
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.ctrlKey || evento.metaKey || evento.altKey || evento.isComposing) return
      const alvo = evento.target instanceof Element ? evento.target : null
      if (alvo?.closest('input, textarea, select, [contenteditable="true"]')) return
      let acao: (() => void) | null = null
      if (evento.key === 'Enter') {
        // No botão com foco, o Enter é do botão.
        if (alvo?.closest('button')) return
        acao = () => {
          acender('ok')
          enviar()
        }
      } else if (evento.key === 'Backspace') {
        const um = partidaRef.current.config.apagaUm
        acao = () => {
          acender(um ? 'apagar' : 'limpar')
          if (um) apagarUm()
          else limparTudo()
        }
      } else if (evento.key === 'Delete') {
        acao = limparTudo
      } else {
        const tecla = teclaLimpa(evento.key)
        if (tecla !== null)
          acao = () => {
            acender(tecla)
            tocarTecla(tecla)
          }
      }
      if (acao === null) return
      evento.preventDefault()
      evento.stopPropagation()
      acao()
    }
    window.addEventListener('keydown', aoTeclar, true)
    return () => window.removeEventListener('keydown', aoTeclar, true)
  }, [acender, apagarUm, enviar, limparTudo, tocarTecla])

  const visor = visorDe(partida)
  const { config, fase, modo } = partida
  const inerte = terminou(partida)
  const led = fase === 'aberta' ? 'aberta' : fase === 'negado' || fase === 'travada' ? 'negado' : fase === 'conferindo' ? 'conferindo' : 'espera'
  const teclas = modo === 'numeros' ? TECLAS_DE_NUMEROS.slice(0, 9) : TECLAS_DE_LETRAS
  const dica = fechadura.dica?.trim() ?? ''

  const teclaDeApagar = config.apagaUm ? (
    <button type="button" className="fch-senha__tecla fch-senha__tecla--funcao" data-tecla="apagar" aria-label="Apagar um" aria-disabled={inerte || undefined} onMouseDown={semFoco} onClick={apagarUm}>
      <span aria-hidden="true">⌫</span>
    </button>
  ) : (
    <button type="button" className="fch-senha__tecla fch-senha__tecla--funcao fch-senha__tecla--limpar" data-tecla="limpar" aria-label="Limpar tudo" aria-disabled={inerte || undefined} onMouseDown={semFoco} onClick={limparTudo}>
      Limpar
    </button>
  )
  const teclaOk = (
    <button type="button" className="fch-senha__tecla fch-senha__tecla--ok" data-tecla="ok" aria-label="Confirmar a senha" aria-disabled={fase !== 'digitando' || partida.entrada === '' || undefined} onMouseDown={semFoco} onClick={enviar}>
      OK
    </button>
  )

  return (
    <div ref={raizRef} className="fch-senha" data-fase={fase} data-modo={modo}>
      {dica !== '' && (
        <p className="fch-senha__dica">
          <span className="fch-senha__dica-rotulo">Dica</span>
          <span>{dica}</span>
        </p>
      )}
      <div ref={painelRef} className="fch-senha__painel">
        <div className="fch-senha__topo">
          <span className="fch-senha__led" data-estado={led} aria-hidden="true" />
          <span className="fch-senha__marca">Painel de acesso</span>
        </div>
        <div className="fch-senha__visor" data-tipo={visor.tipo === 'mensagem' ? visor.mensagem : 'entrada'} role="img" aria-label={rotuloDoVisor(partida)}>
          {visor.tipo === 'entrada' ? (
            <span className="fch-senha__simbolos" aria-hidden="true">
              {visor.simbolos.map((simbolo, i) =>
                simbolo === PONTO ? <span key={i} className="fch-senha__ponto" /> : <span key={i} className="fch-senha__letra">{simbolo}</span>,
              )}
              <span className="fch-senha__cursor" />
            </span>
          ) : (
            <span className="fch-senha__mensagem" aria-hidden="true">
              {TEXTO_DA_MENSAGEM[visor.mensagem]}
            </span>
          )}
          {config.esqueceMs !== null && <span ref={barraRef} className="fch-senha__esquece" data-ativa={faltaParaEsquecer(partida) !== null} aria-hidden="true" />}
        </div>
        <div className="fch-senha__modos" role="group" aria-label="Teclado do painel">
          <button type="button" className="fch-senha__modo" aria-pressed={modo === 'numeros'} aria-disabled={inerte || undefined} onMouseDown={semFoco} onClick={() => trocar('numeros')}>
            123
          </button>
          <button type="button" className="fch-senha__modo" aria-pressed={modo === 'letras'} aria-disabled={inerte || undefined} onMouseDown={semFoco} onClick={() => trocar('letras')}>
            ABC
          </button>
        </div>
        <div className={`fch-senha__teclas fch-senha__teclas--${modo}`}>
          {teclas.map((tecla) => (
            <button key={tecla} type="button" className="fch-senha__tecla" data-tecla={tecla} aria-disabled={inerte || undefined} onMouseDown={semFoco} onClick={() => tocarTecla(tecla)}>
              {tecla}
            </button>
          ))}
          {teclaDeApagar}
          {modo === 'numeros' && (
            <button type="button" className="fch-senha__tecla" data-tecla="0" aria-disabled={inerte || undefined} onMouseDown={semFoco} onClick={() => tocarTecla('0')}>
              0
            </button>
          )}
          {teclaOk}
        </div>
      </div>
      <p className="fch-senha__regra">{regraDoPainel(config)} O teclado do computador também digita.</p>
      <button type="button" className="fch-senha__abrir-campo" aria-expanded={comCampo} aria-controls={idDoCampo} onClick={() => setComCampo((aberto) => !aberto)}>
        {/* O nome não muda ao abrir: o estado é o aria-expanded (o leitor diz "expandido"), e a seta mostra. */}
        Digitar num campo de texto <span aria-hidden="true">{comCampo ? '▴' : '▾'}</span>
      </button>
      {comCampo && (
        <div id={idDoCampo} className="fch-senha__campo">
          <PlayerLockPad pinId={`senha-${idDoCampo}`} lock={{ forma: 'teclado' }} rotulo="Senha" sending={fase === 'conferindo'} onTry={inerte ? undefined : enviarDoCampoDeTexto} />
        </div>
      )}
      <p className="fch-senha__falado" role="status">
        {anuncio}
      </p>
    </div>
  )
}

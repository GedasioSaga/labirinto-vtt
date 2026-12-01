import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { fichasQueOJudgeTapa } from '../../lib/arena/grade'
import type { PalcoDaArenaProps } from '../../lib/arena/tipos'
import { criarPalcoDaArena, type DadosDoPalco, type PalcoPixiDaArena } from '../../pixi/palcoDaArena'
import type { Bounds } from '../../pixi/world'
import { useToastStore } from '../../stores/toastStore'

/**
 * O PALCO DA ARENA DE TESTES: a casca React do Pixi próprio da arena
 * (`pixi/palcoDaArena.ts`). Só props (`PalcoDaArenaProps`), sem store da
 * batalha: quem monta (`TelaDaArena`) lê a sessão e a batalha da arena e
 * passa para cá. Ocupa a caixa do pai inteira (classe `arena-palco`).
 *
 * Arrastar a ficha e soltar = `onMover` no centro da casa; clicar na ficha (ou
 * no corpo do Judge-boneco) = `onTocarFicha`; arrastar no vazio = pan; roda =
 * zoom; duplo clique no vazio = enquadra a grade de novo.
 */
export function PalcoDaArena(props: PalcoDaArenaProps) {
  const caixa = useRef<HTMLDivElement>(null)
  const palco = useRef<PalcoPixiDaArena | null>(null)
  // O Pixi monta uma vez só e lê sempre as props mais recentes por aqui.
  const propsRef = useRef(props)
  propsRef.current = props
  /** Sobe quando o WebGL perde o contexto: o palco é trocado por um novo. */
  const [geracao, setGeracao] = useState(0)

  useEffect(() => {
    const el = caixa.current
    if (el === null) return
    const novo = criarPalcoDaArena(el, {
      dados: () => dadosDe(propsRef.current),
      onMover: (tokenId, x, y) => propsRef.current.onMover(tokenId, x, y),
      onTocarFicha: (tokenId) => propsRef.current.onTocarFicha(tokenId),
      aoFalhar: (erro) => {
        console.warn('Arena: o palco não conseguiu desenhar', erro)
        useToastStore.getState().push('error', 'A arena não conseguiu desenhar o palco (WebGL indisponível).')
      },
      aoPerderContexto: () => setGeracao((atual) => atual + 1),
      obstaculos: () => obstaculosSobre(el),
    })
    palco.current = novo
    propsRef.current.onConsulta(novo.consulta)
    // T0 (auditor do bloco 8, print L6-03): o Registro abre por cima, logo abaixo da faixa da ordem, e cobria as fileiras de
    // cima da grade. O botão dele troca o `aria-expanded` no mesmo quadro em que o Registro entra ou sai: aí a grade é
    // enquadrada de novo abaixo dele (e volta ao fechar). Só o atributo, para não acordar a cada linha nova da batalha.
    const tela = el.closest('.ar-tela')
    let comRegistro = registroAberto(tela)
    const vigia = new MutationObserver(() => {
      const agora = registroAberto(tela)
      if (agora === comRegistro) return
      comRegistro = agora
      novo.reenquadrar()
    })
    if (tela !== null) vigia.observe(tela, { attributes: true, attributeFilter: ['aria-expanded'], subtree: true })
    return () => {
      vigia.disconnect()
      palco.current = null
      novo.destruir()
      propsRef.current.onConsulta(null)
    }
  }, [geracao])

  // Quem montou trocou a callback: ela recebe a consulta de agora.
  const { onConsulta } = props
  useEffect(() => {
    const atual = palco.current
    if (atual !== null) onConsulta(atual.consulta)
  }, [onConsulta])

  const { tokens, grade, vezTokenId, vidas, selos, fotoDaForma, judge, judgeAlvo, gestoDoJudge, bonecoTokenId, zonas, selosDaBatalha, condicoesCriadas } = props
  // Antes da pintura: a ficha solta já aparece na casa nova no mesmo quadro.
  useLayoutEffect(() => {
    palco.current?.atualizar()
  }, [tokens, grade, vezTokenId, vidas, selos, fotoDaForma, judge, judgeAlvo, gestoDoJudge, bonecoTokenId, zonas, selosDaBatalha, condicoesCriadas])

  // R0 (auditor do bloco 6): as fichas que o Judge tapa agora (corpo, capa e faixa do nome), para a jornada conferir que
  // ninguém; no modo boneco ele É a ficha do boneco, que fica fora da conta.
  const tapadas = fichasQueOJudgeTapa(judge, tokens.filter((token) => token.id !== bonecoTokenId))

  return <div ref={caixa} className="arena-palco" aria-label="Palco da arena" data-judge-tapa={tapadas.join(' ')} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }} />
}

/** Colunas (comem a esquerda ou a direita do palco): o menu da vez e o placar do Judge. */
const COLUNAS_POR_CIMA = ['.pp-batalha-menu > *', '.ar-placar-lugar']
/**
 * Faixas (comem o alto ou o baixo, pelo lado de que estão mais perto): a ordem dos turnos em cima e o botão REAÇÃO,
 * fixo no meio de baixo (S0 do auditor do bloco 7, print L6-03: ele pisava na última fileira da grade e na base do Judge).
 */
const FAIXAS_SOBRE_O_PALCO = ['.pp-batalha-faixa', '.pp-batalha-reacao-botao']
/**
 * O Registro aberto da faixa da ordem (`position: absolute`, logo abaixo dela): fora da caixa da faixa, então é somado a
 * ela. Medido sozinho, o meio dele ficaria mais perto de baixo e comeria o baixo do palco em vez do alto.
 */
const REGISTRO_DA_FAIXA = '.pp-batalha-faixa .bt-faixa__registro'

/** O Registro da faixa da ordem está aberto agora. */
function registroAberto(tela: Element | null): boolean {
  return tela !== null && tela.querySelector(REGISTRO_DA_FAIXA) !== null
}

interface Caixa {
  left: number
  top: number
  right: number
  bottom: number
}

/** A caixa da peça na janela; a faixa da ordem com o Registro aberto vai até o fim dele. */
function caixaDaPeca(peca: HTMLElement): Caixa {
  const caixa = peca.getBoundingClientRect()
  const registro = peca.querySelector<HTMLElement>('.bt-faixa__registro')
  if (registro === null) return caixa
  const doRegistro = registro.getBoundingClientRect()
  return { left: Math.min(caixa.left, doRegistro.left), top: caixa.top, right: Math.max(caixa.right, doRegistro.right), bottom: Math.max(caixa.bottom, doRegistro.bottom) }
}

/**
 * O que flutua sobre o palco agora, em px relativos ao canvas, para o
 * enquadramento (`freeArea`). Coluna vira a altura inteira e faixa a largura
 * inteira: o menu em modo lista é mais largo que alto e, medido como veio,
 * comeria o alto em vez da esquerda.
 */
function obstaculosSobre(el: HTMLElement): Bounds[] {
  const tela = el.closest('.ar-tela')
  if (tela === null) return []
  const base = el.getBoundingClientRect()
  const medir = (seletores: string[]) =>
    seletores
      .flatMap((seletor) => Array.from(tela.querySelectorAll<HTMLElement>(seletor)))
      .map(caixaDaPeca)
      .filter((caixa) => caixa.right > caixa.left && caixa.bottom > caixa.top)
  return [
    ...medir(COLUNAS_POR_CIMA).map((caixa) => ({ minX: caixa.left - base.left, maxX: caixa.right - base.left, minY: 0, maxY: base.height })),
    ...medir(FAIXAS_SOBRE_O_PALCO).map((caixa) => ({ minX: 0, maxX: base.width, minY: caixa.top - base.top, maxY: caixa.bottom - base.top })),
  ]
}

function dadosDe(props: PalcoDaArenaProps): DadosDoPalco {
  return {
    tokens: props.tokens,
    grade: props.grade,
    vezTokenId: props.vezTokenId,
    vidas: props.vidas,
    selos: props.selos,
    fotoDaForma: props.fotoDaForma,
    judge: props.judge,
    judgeAlvo: props.judgeAlvo,
    gestoDoJudge: props.gestoDoJudge,
    bonecoTokenId: props.bonecoTokenId,
    zonas: props.zonas,
    selosDaBatalha: props.selosDaBatalha,
    condicoesCriadas: props.condicoesCriadas,
  }
}

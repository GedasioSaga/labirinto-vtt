import { type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react'
import type { AlvoDaNevoa, EscopoDaNevoa, ResultadoDoReinicio } from '../../regras/nevoaDoGrupo'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoSeg } from '../grimorio/CampoSeg'
import { IconeDoLivro } from '../livro/icones'
import type { NevoaDaMesaProps } from './NevoaDaMesa'
import './nevoa.css'

export interface ReiniciarNevoaProps {
  readonly alvo: AlvoDaNevoa
  /** O nome do jogador; para todos, não aparece. */
  readonly quem: string
  readonly onReiniciar: NevoaDaMesaProps['onReiniciar']
}

const ESCOPOS: readonly { valor: EscopoDaNevoa; rotulo: string }[] = [
  { valor: 'cena', rotulo: 'Só esta cena' },
  { valor: 'tudo', rotulo: 'Todas as cenas' },
]

const PLANTA_CONHECIDA = 'Esta cena está com a planta conhecida por todos. Desligue na lista Cenas para a névoa ficar fechada.'

function pergunta(alvo: AlvoDaNevoa, quem: string, escopo: EscopoDaNevoa): string {
  if (alvo === 'todos') {
    return `A névoa ${escopo === 'cena' ? 'desta cena' : 'de todas as cenas'} volta a fechar para todos, até para quem não está na mesa, menos onde as fichas veem agora. Não dá para desfazer.`
  }
  // "Esta cena" é a do jogador, não a que o mestre está olhando: a frase diz qual.
  return `A névoa de ${quem} volta a fechar ${escopo === 'cena' ? 'na cena em que está' : 'em todas as cenas'}, menos onde a ficha vê agora. Não dá para desfazer. Com "Quem faltou recebe" ligado, o que o grupo abriu pode voltar para ele depois de uma falta.`
}

function desfecho(alvo: AlvoDaNevoa, quem: string, resultado: ResultadoDoReinicio | null): string {
  if (resultado === null) return 'A sala está fechada: não há névoa para reiniciar.'
  const { jogadores, plantaConhecida } = resultado
  if (jogadores === 0) return alvo === 'todos' ? 'Ninguém entrou nesta sala ainda.' : `${quem} não está em nenhuma cena agora. Escolha "Todas as cenas".`
  const deQuem = alvo !== 'todos' ? quem : jogadores === 1 ? 'um jogador' : `${jogadores} jogadores`
  return `A névoa de ${deQuem} foi reiniciada.${plantaConhecida ? ` ${PLANTA_CONHECIDA}` : ''}`
}

/**
 * Reiniciar a névoa de um jogador (na aba Visão dele) ou de todos (no pé do Grupo). Pergunta antes: apaga o que levou
 * noites para abrir. O foco cai em "Manter" (Enter sem ler não reinicia), Esc desiste, e nos dois casos volta ao botão.
 */
export function ReiniciarNevoa({ alvo, quem, onReiniciar }: ReiniciarNevoaProps) {
  const [perguntando, setPerguntando] = useState(false)
  const [escopo, setEscopo] = useState<EscopoDaNevoa>('cena')
  const [aviso, setAviso] = useState<string | null>(null)
  const gatilho = useRef<HTMLButtonElement>(null)
  const manter = useRef<HTMLButtonElement>(null)
  const jaPerguntou = useRef(false)
  useLayoutEffect(() => {
    if (perguntando) manter.current?.focus()
    else if (jaPerguntou.current) gatilho.current?.focus()
    jaPerguntou.current = perguntando
  }, [perguntando])

  const rotulo = alvo === 'todos' ? 'Reiniciar a névoa de todos' : 'Reiniciar a névoa'
  if (!perguntando) {
    const perguntar = () => {
      // A escolha que apaga menos é sempre a de partida.
      setEscopo('cena')
      setAviso(null)
      setPerguntando(true)
    }
    return (
      <>
        <Botao ref={gatilho} tamanho="p" onClick={perguntar}>
          <IconeDoLivro nome="olhoFechado" />
          {rotulo}
        </Botao>
        {aviso !== null && (
          <p className="gr-nota nevoa-linha" role="status">
            {aviso}
          </p>
        )}
      </>
    )
  }
  const teclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.key !== 'Escape') return
    evento.stopPropagation()
    setPerguntando(false)
  }
  const reiniciar = () => {
    setAviso(desfecho(alvo, quem, onReiniciar(alvo, escopo)))
    setPerguntando(false)
  }
  return (
    <div className="nevoa-confirma nevoa-linha" role="group" aria-label={alvo === 'todos' ? rotulo : `${rotulo} de ${quem}`} onKeyDown={teclar}>
      <CampoSeg nomeAcessivel="Onde reiniciar" opcoes={ESCOPOS} valor={escopo} onChange={setEscopo} />
      <p className="nevoa-confirma__txt">{pergunta(alvo, quem, escopo)}</p>
      <Acoes>
        <Botao variante="perigo" tamanho="p" onClick={reiniciar}>
          Reiniciar
        </Botao>
        <Botao ref={manter} tamanho="p" onClick={() => setPerguntando(false)}>
          Manter
        </Botao>
      </Acoes>
    </div>
  )
}

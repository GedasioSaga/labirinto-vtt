import { useId, useState } from 'react'
import type { ConteudoDoObjeto } from '../../../types/map'
import { comFechaduraNoConteudo, type MobiliaQueAbre } from '../../../lib/conteudoDoObjeto'
import { combinacaoLida, fechaduraPadrao } from '../../../lib/fechaduras/fechadura'
import { COMBINACAO_MAX, COMBINACAO_MIN, DIFICULDADES_DA_FECHADURA, NOME_DA_DIFICULDADE, NUMEROS_NO_DISCO_DO_COFRE, type DificuldadeDaFechadura, type Fechadura } from '../../../lib/fechaduras/tipos'
import { puzzlePresoAo } from '../../../regras/puzzleNaTampa'
import { useMapStore } from '../../../stores/mapStore'
import { combinacaoNova } from '../../fechaduras/combinacaoNova'
import { DicaETrava, OpcoesDaSenha } from '../../fechaduras/OpcoesDaSenha'
import { CampoSeg, type OpcaoDoSeg } from '../../grimorio/CampoSeg'
import { CampoTexto } from '../../grimorio/CampoTexto'
import { Desenho } from './DesenhosDoConteudo'
import './senhaDoObjetoFicha.css'

/*
 * A SENHA do cofre e do baú (pedido de 23/12/2026), entre o que tem dentro e o "Ao abrir": sem senha, o teclado (texto ou
 * números) ou o disco. As opções são as da fechadura da porta (`fechaduras/OpcoesDaSenha.tsx`). Quem confere é o mestre
 * (`net/senhaDoObjetoNoHost.ts`): nada daqui vai à tela do jogador, menos a dica.
 */

type ComoSeAbre = 'nenhuma' | 'senha' | 'cofre'

const OPCOES: readonly OpcaoDoSeg<ComoSeAbre>[] = [
  { valor: 'nenhuma', rotulo: 'Sem senha' },
  { valor: 'senha', rotulo: 'Teclado' },
  { valor: 'cofre', rotulo: 'Disco' },
]
const OPCOES_DA_DIFICULDADE: readonly OpcaoDoSeg<DificuldadeDaFechadura>[] = DIFICULDADES_DA_FECHADURA.map((valor) => ({ valor, rotulo: NOME_DA_DIFICULDADE[valor] }))

/** O que a dificuldade muda em cada tela, numa linha. */
const DIFICULDADE_DO_TECLADO: Readonly<Record<DificuldadeDaFechadura, string>> = {
  facil: 'O visor mostra cada tecla por um instante.',
  normal: 'O visor mostra só pontos.',
  dificil: 'O visor mostra só pontos e se apaga sozinho.',
}
const DIFICULDADE_DO_DISCO: Readonly<Record<DificuldadeDaFechadura, string>> = {
  facil: 'Vale errar cada número por um.',
  normal: 'Cada número tem de ser o certo.',
  dificil: 'O número certo, com o disco mais rápido.',
}

/** Quantos números tem a combinação que o app sorteia ao escolher o disco. */
const NUMEROS_AO_ESCOLHER = 3

const LUGAR: Readonly<Record<MobiliaQueAbre, { este: string }>> = {
  cofre: { este: 'este cofre' },
  bau: { este: 'este baú' },
  gaveteiroDeArquivo: { este: 'este gaveteiro' },
  armarioDeEvidencias: { este: 'este armário' },
  mesaDeEscritorio: { este: 'esta mesa' },
}

function resumo(fechadura: Fechadura | undefined): string {
  if (fechadura === undefined) return 'Sem senha'
  if (fechadura.tipo === 'cofre') return fechadura.combinacao === undefined ? 'Falta a combinação' : fechadura.combinacao.join('-')
  return fechadura.senha ?? 'Falta a senha'
}

export interface SenhaDoObjetoFichaProps {
  propId: string
  tipo: MobiliaQueAbre
  conteudo: ConteudoDoObjeto
  /** `chave`: a mesma em passos seguidos é um Ctrl+Z só (digitação). */
  mudar: (novo: ConteudoDoObjeto, chave?: string) => void
}

export function SenhaDoObjetoFicha({ propId, tipo, conteudo, mudar }: SenhaDoObjetoFichaProps) {
  const tituloId = useId()
  const desafios = useMapStore((state) => state.map.desafios)
  const puzzle = puzzlePresoAo({ desafios }, propId)
  const { fechadura } = conteudo
  const lugar = LUGAR[tipo]
  const escolha: ComoSeAbre = fechadura?.tipo === 'cofre' ? 'cofre' : fechadura === undefined ? 'nenhuma' : 'senha'
  const trocar = (nova: Fechadura | null, chave?: string) => mudar(comFechaduraNoConteudo(conteudo, nova), chave)
  const escolher = (valor: ComoSeAbre) => {
    if (valor === escolha) return
    if (valor === 'nenhuma') return trocar(null)
    // A dica e a trava já escritas passam de uma para a outra; só o segredo é de cada tela.
    const { dica, travaApos, travaS, travaRodadas } = fechadura ?? {}
    const guardado = { ...(dica === undefined ? {} : { dica }), ...(travaApos === undefined ? {} : { travaApos }), ...(travaS === undefined ? {} : { travaS }), ...(travaRodadas === undefined ? {} : { travaRodadas }) }
    trocar({ ...fechaduraPadrao(valor), ...guardado, ...(valor === 'cofre' ? { combinacao: combinacaoNova(NUMEROS_AO_ESCOLHER) } : {}) })
  }
  return (
    <section className="lb-conteudo__secao lb-senha-do-objeto" aria-labelledby={tituloId} data-flip="senha">
      <div className="lb-conteudo__secao-cab">
        <span id={tituloId}>Senha</span>
      </div>
      <div className="lb-conteudo__linha lb-conteudo__linha--ao">
        <span className={`lb-conteudo__vaga${fechadura === undefined ? ' lb-conteudo__vaga--vazia' : ''}`} aria-hidden="true">
          <Desenho nome={fechadura === undefined ? 'nada' : fechadura.tipo === 'cofre' ? 'disco' : 'teclado'} />
        </span>
        <span className="lb-conteudo__linha-nome">{fechadura === undefined ? 'Como se abre' : fechadura.tipo === 'cofre' ? 'Combinação do disco' : 'Senha do teclado'}</span>
        <span className="lb-conteudo__linha-sub">{fechadura === undefined && puzzle !== null ? 'Com o puzzle' : resumo(fechadura)}</span>
      </div>
      {puzzle !== null && (
        <p className="lb-senha-do-objeto__aviso" role="note">
          {puzzle.resolvido ? 'O puzzle já foi resolvido' : 'Abre quando o puzzle for resolvido'}: <b>{puzzle.desafio.nome.trim() || 'sem nome'}</b>, na página Jogos.{' '}
          {puzzle.resolvido ? `Para trancar ${lugar.este} de novo, use “Zerar progresso” na ficha dele.` : 'O jogador leva o prêmio do puzzle e também o que está aqui dentro.'}
          {fechadura !== undefined && ' Depois do puzzle, ainda falta a senha.'}
        </p>
      )}
      {(puzzle === null || fechadura !== undefined) && <CampoSeg nomeAcessivel={`Como ${lugar.este} se abre`} opcoes={OPCOES} valor={escolha} onChange={escolher} />}
      {fechadura === undefined ? (
        puzzle === null && <p className="lb-conteudo__nota">Teclado: o jogador digita um texto ou números que você escolhe. Disco: ele gira até os números da combinação.</p>
      ) : (
        <>
          {fechadura.tipo === 'cofre' ? (
            <CombinacaoDoDisco key={propId} fechadura={fechadura} onChange={trocar} />
          ) : (
            <OpcoesDaSenha fechadura={fechadura} onChange={trocar} lugar={lugar.este} />
          )}
          <CampoSeg rotulo="Dificuldade" opcoes={OPCOES_DA_DIFICULDADE} valor={fechadura.dificuldade} onChange={(dificuldade) => trocar({ ...fechadura, dificuldade })} />
          <p className="lb-conteudo__nota">{(fechadura.tipo === 'cofre' ? DIFICULDADE_DO_DISCO : DIFICULDADE_DO_TECLADO)[fechadura.dificuldade]}</p>
          <p className="lb-conteudo__nota">
            O jogador vê só a dica. A senha e o que tem dentro <b>não vão para a tela dele</b> antes de acertar.
          </p>
        </>
      )}
    </section>
  )
}

/** A combinação do disco. O texto fica aqui enquanto o mestre digita; só a bem formada vai ao objeto. */
function CombinacaoDoDisco({ fechadura, onChange }: { fechadura: Fechadura; onChange: (nova: Fechadura, chave?: string) => void }) {
  const externa = fechadura.combinacao?.join('-') ?? ''
  const [texto, setTexto] = useState(externa)
  const [anterior, setAnterior] = useState(externa)
  // O Ctrl+Z, ou a volta do Teclado: a combinação mudou por fora e o campo volta a mostrá-la.
  if (anterior !== externa) {
    setAnterior(externa)
    if (combinacaoLida(texto)?.join('-') !== externa) setTexto(externa)
  }
  const lida = combinacaoLida(texto)
  return (
    <>
      <CampoTexto
        rotulo={`Combinação (de ${COMBINACAO_MIN} a ${COMBINACAO_MAX} números de 0 a ${NUMEROS_NO_DISCO_DO_COFRE - 1})`}
        valor={texto}
        maxLength={COMBINACAO_MAX * 3}
        onChange={(novo) => {
          setTexto(novo)
          const numeros = combinacaoLida(novo)
          if (numeros !== null) onChange({ ...fechadura, combinacao: numeros }, 'combinacao')
        }}
      />
      {lida === null && (
        <p className="lb-conteudo__nota" role="status">
          Ainda não vale: escreva os números separados por espaço ou traço, como 5-17-30.{externa === '' ? '' : ` Até lá vale ${externa}.`}
        </p>
      )}
      <DicaETrava fechadura={fechadura} onChange={onChange} oQue="combinação" />
    </>
  )
}

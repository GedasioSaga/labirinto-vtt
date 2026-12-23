import { destravada, duracaoFalada, rodadasFaladas, senhaLimpa } from '../../lib/fechaduras/fechadura'
import { DICA_MAX, SENHA_MAX, type Fechadura } from '../../lib/fechaduras/tipos'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoSel, CampoTexto, type OpcaoDoSel } from '../grimorio/CampoTexto'
import { Nota } from '../grimorio/Nota'

/**
 * AS OPÇÕES DA SENHA, as mesmas na fechadura da porta (`CampoDaFechadura.tsx`) e na senha do cofre e do baú
 * (`components/livro/conteudo/SenhaDoObjetoFicha.tsx`): a senha, a dica, depois de quantos erros trava e por quanto tempo.
 */
export interface OpcoesDaSenhaProps {
  fechadura: Fechadura
  /** `chave`: a mesma em passos seguidos é UM Ctrl+Z (digitação). */
  onChange: (fechadura: Fechadura, chave?: string) => void
  /** Onde a senha está, para os textos. */
  lugar?: string
}

const TRAVAS: readonly OpcaoDoSel<string>[] = [{ valor: '0', rotulo: 'Nunca' }, ...Array.from({ length: 10 }, (_, i) => ({ valor: String(i + 1), rotulo: i === 0 ? 'Depois de 1 erro' : `Depois de ${i + 1} erros` }))]

/** O valor da trava por rodadas no campo ("r2" = 2 rodadas); o número puro é a por tempo, em segundos. */
const PREFIXO_DAS_RODADAS = 'r'

/**
 * A trava da Senha: até o mestre destravar (o de antes, padrão), por um tempo
 * ou por rodadas da batalha (G4); depois as tentativas voltam cheias.
 */
const TEMPOS_DA_TRAVA: readonly OpcaoDoSel<string>[] = [
  { valor: '0', rotulo: 'Até você destravar' },
  ...[30, 60, 300, 600, 1800].map((s) => ({ valor: String(s), rotulo: `Por ${duracaoFalada(s)}` })),
  ...[1, 2, 3, 5].map((r) => ({ valor: `${PREFIXO_DAS_RODADAS}${r}`, rotulo: `Por ${rodadasFaladas(r)} da batalha` })),
]

/** O que o campo "Trava por quanto tempo" mostra para a fechadura. */
function valorDaTrava(fechadura: Fechadura): string {
  return fechadura.travaRodadas !== undefined ? `${PREFIXO_DAS_RODADAS}${fechadura.travaRodadas}` : String(fechadura.travaS ?? 0)
}

/** A fechadura com a trava escolhida no campo; a trava que estava valendo (o fim do tempo, a rodada) sai junto. */
function comATrava(fechadura: Fechadura, valor: string): Fechadura {
  const { travaS: _s, travadaAte: _ate, travaRodadas: _r, travadaNaRodada: _na, travadaNaBatalha: _naBatalha, ...semTrava } = fechadura
  if (valor === '0') return semTrava
  if (valor.startsWith(PREFIXO_DAS_RODADAS)) return { ...semTrava, travaRodadas: Number(valor.slice(PREFIXO_DAS_RODADAS.length)) }
  return { ...semTrava, travaS: Number(valor) }
}

export function OpcoesDaSenha({ fechadura, onChange, lugar = 'esta porta' }: OpcoesDaSenhaProps) {
  const { senha: _senha, ...semSenha } = fechadura
  return (
    <>
      <CampoTexto
        rotulo={`Senha (letras e números, até ${SENHA_MAX})`}
        valor={fechadura.senha ?? ''}
        maxLength={SENHA_MAX}
        onChange={(texto) => {
          // Caractere fora de letras e números não entra: o campo fica como estava.
          if (texto.trim() === '') return onChange(semSenha, 'senha')
          const senha = senhaLimpa(texto)
          if (senha !== null) onChange({ ...fechadura, senha }, 'senha')
        }}
      />
      {fechadura.senha === undefined && <Nota>Sem senha, ninguém abre {lugar} pelo teclado.</Nota>}
      <DicaETrava fechadura={fechadura} onChange={onChange} oQue="senha" />
    </>
  )
}

/** A dica, a trava e os erros de até agora: iguais na senha digitada e na combinação do disco. */
export function DicaETrava({ fechadura, onChange, oQue }: Pick<OpcoesDaSenhaProps, 'fechadura' | 'onChange'> & { oQue: 'senha' | 'combinação' }) {
  const { dica: _dica, ...semDica } = fechadura
  const erros = fechadura.erros ?? 0
  return (
    <>
      <CampoTexto rotulo="Dica que o jogador lê" valor={fechadura.dica ?? ''} maxLength={DICA_MAX} onChange={(dica) => onChange(dica.trim() === '' ? semDica : { ...fechadura, dica }, 'dica')} />
      <CampoSel
        rotulo="A fechadura trava"
        opcoes={TRAVAS}
        valor={String(fechadura.travaApos ?? 0)}
        onChange={(valor) => {
          const { travaApos: _antes, ...semTrava } = fechadura
          onChange(valor === '0' ? semTrava : { ...fechadura, travaApos: Number(valor) })
        }}
      />
      {fechadura.travaApos !== undefined && (
        <CampoSel rotulo="Trava por quanto tempo" opcoes={TEMPOS_DA_TRAVA} valor={valorDaTrava(fechadura)} onChange={(valor) => onChange(comATrava(fechadura, valor))} />
      )}
      {fechadura.travaApos !== undefined && fechadura.travaRodadas !== undefined && <Nota>Conta as rodadas da batalha desta cena. Fora da batalha não passam rodadas: lá a trava fica até você destravar.</Nota>}
      {erros > 0 && (
        <>
          <Nota>{erros === 1 ? `Os jogadores erraram a ${oQue} 1 vez.` : `Os jogadores erraram a ${oQue} ${erros} vezes.`}</Nota>
          <Acoes>
            <Botao onClick={() => onChange(destravada(fechadura))}>Destravar (zerar os erros)</Botao>
          </Acoes>
        </>
      )}
    </>
  )
}

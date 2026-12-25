import { useId, useState } from 'react'
import { DIFICULDADES_ALQUIMIA, FALA_MAX_LENGTH, NOME_DA_DIFICULDADE, NPC_MAX_LENGTH, type DificuldadeAlquimia, type MinigameAlquimia } from '../../minigames/alquimia/tipos'
import { receitasDaMesa } from '../../regras/alquimia/preparo'
import { ingredienteDe, RECEITAS } from '../../regras/alquimia/tabela'
import { CadernoDoMestre } from '../alquimia/CadernoDoMestre'
import { Botao } from '../grimorio/Botao'
import { Toggle } from '../Toggle'
import { CampoDeTexto, Pastilhas } from './campos'

const DIFICULDADES: readonly { valor: DificuldadeAlquimia; rotulo: string }[] = DIFICULDADES_ALQUIMIA.map((valor) => ({ valor, rotulo: NOME_DA_DIFICULDADE[valor] }))

/** O que cada dificuldade muda, na linha embaixo das pastilhas. */
const O_QUE_MUDA: Readonly<Record<DificuldadeAlquimia, string>> = {
  facil: 'Fácil: alvos largos, tempo folgado e dicas o tempo todo. A de abertura.',
  normal: 'Normal: alvos menores e menos folga, ainda com dicas.',
  dificil: 'Difícil: alvos pequenos, tempo curto e nenhuma dica.',
}

type Modo = 'livre' | 'receitas'
const MODOS: readonly { valor: Modo; rotulo: string }[] = [
  { valor: 'livre', rotulo: 'Livre' },
  { valor: 'receitas', rotulo: 'Só receitas' },
]
const O_QUE_E: Readonly<Record<Modo, string>> = {
  livre: 'Livre: de uma a três coisas da mochila, e o grupo descobre o que cada mistura faz.',
  receitas: 'Só receitas: a mesa mostra as receitas ligadas abaixo, e só elas dão certo.',
}

interface PainelDaAlquimiaProps {
  minigame: MinigameAlquimia
  onChange: (minigame: MinigameAlquimia) => void
  /** Na página do desafio o nome e a fala têm bloco próprio; aqui eles sairiam em dobro. */
  naFicha?: boolean
}

/**
 * A MESA DE ALQUIMIA no painel do mestre: Livre ou Só receitas, a dificuldade, se o preparo é jogado, e quais receitas esta mesa sabe fazer. O mesmo
 * painel serve à página do desafio e à ficha do objeto da mesa.
 */
export function PainelDaAlquimia({ minigame, onChange, naFicha = false }: PainelDaAlquimiaProps) {
  const baseId = useId()
  const id = (nome: string) => `${baseId}-${nome}`
  const [caderno, setCaderno] = useState(false)
  const modo: Modo = minigame.livre === true ? 'livre' : 'receitas'
  const mudarModo = (novo: Modo) => {
    const { livre: _antes, ...resto } = minigame
    onChange(novo === 'livre' ? { ...resto, livre: true } : resto)
  }
  const mudar = (patch: Partial<MinigameAlquimia>) => onChange({ ...minigame, ...patch })
  const daMesa = new Set(receitasDaMesa(minigame.receitas).map((receita) => receita.id))
  const mudarReceita = (receita: string, vale: boolean) => {
    const permitidas = RECEITAS.map((r) => r.id).filter((r) => (r === receita ? vale : daMesa.has(r)))
    // Todas = campo ausente: a receita que a tabela ganhar depois já vale nesta mesa.
    const { receitas: _antes, ...resto } = minigame
    onChange(permitidas.length === RECEITAS.length ? resto : { ...resto, receitas: permitidas })
  }
  return (
    <>
      {!naFicha && (
        <>
          <div className="lb-field">
            <label className="lb-label" htmlFor={id('npc')}>
              Nome no convite
            </label>
            <CampoDeTexto id={id('npc')} valor={minigame.npc} max={NPC_MAX_LENGTH} onCommit={(npc) => mudar({ npc })} />
          </div>
          <div className="lb-field">
            <label className="lb-label" htmlFor={id('fala')}>
              Fala
            </label>
            <CampoDeTexto id={id('fala')} valor={minigame.fala} max={FALA_MAX_LENGTH} linhas={2} onCommit={(fala) => mudar({ fala })} />
          </div>
        </>
      )}
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">O que se faz aqui</legend>
        <Pastilhas rotulo="O que se faz aqui" opcoes={MODOS} valor={modo} onChange={mudarModo} />
        <span className="lb-label">{O_QUE_E[modo]}</span>
        {modo === 'livre' && <Botao onClick={() => setCaderno(true)}>Abrir o caderno de alquimia</Botao>}
        <CadernoDoMestre aberto={caderno} onFechar={() => setCaderno(false)} />
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Dificuldade</legend>
        <Pastilhas rotulo="Dificuldade" opcoes={DIFICULDADES} valor={minigame.dificuldade} onChange={(dificuldade) => mudar({ dificuldade })} />
        <span className="lb-label">{O_QUE_MUDA[minigame.dificuldade]}</span>
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Preparo</legend>
        <Toggle label="Jogar o preparo" checked={minigame.jogarOPreparo} onChange={(jogarOPreparo) => mudar({ jogarOPreparo })} describedBy={id('preparo')} />
        <span className="lb-label" id={id('preparo')}>
          {minigame.jogarOPreparo ? 'Cada etapa é jogada, e a mão decide a qualidade.' : 'Sem jogar: quem tem os ingredientes leva o frasco na hora, de qualidade Boa.'}
        </span>
      </fieldset>
      {modo === 'receitas' && <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Receitas desta mesa</legend>
        {RECEITAS.map((receita) => (
          <div key={receita.id}>
            {/* A última ligada não desliga: mesa sem receita é a alquimia desligada, e para isso há outro lugar. */}
            <Toggle label={receita.nome} checked={daMesa.has(receita.id)} disabled={daMesa.size === 1 && daMesa.has(receita.id)} onChange={(vale) => mudarReceita(receita.id, vale)} describedBy={id(receita.id)} />
            <span className="lb-label" id={id(receita.id)}>
              {receita.ingredientes.map((ingrediente) => ingredienteDe(ingrediente)?.nome ?? ingrediente).join(' e ')}
            </span>
          </div>
        ))}
      </fieldset>}
    </>
  )
}

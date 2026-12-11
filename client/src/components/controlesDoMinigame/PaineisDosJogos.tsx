import { useId } from 'react'
import { FALA_MAX_LENGTH, NPC_MAX_LENGTH } from '../../minigames/danca/tipos'
import { LAGO_MAX_LENGTH, LANCES_MAX, LANCES_MIN, PESCA_TEXTO_MAX_LENGTH, type DificuldadePesca, type EntradaPesca, type MinigamePesca } from '../../minigames/pesca/tipos'
import { NOTA_DAS_MEDALHAS } from '../../minigames/tiro/tela/textos'
import { BARRACA_MAX_LENGTH, TENTATIVAS_MAX, TENTATIVAS_MIN, TIRO_TEXTO_MAX_LENGTH, type DificuldadeTiro, type EntradaTiro, type MedalhaTiro, type MinigameTiro } from '../../minigames/tiro/tipos'
import { FLORESTA_MAX_LENGTH, FOGO_TEXTO_MAX_LENGTH, DIFICULDADES_FOGO, type DificuldadeFogo, type MinigameFogo } from '../../minigames/fogo/tipos'
import { NOME_DA_DIFICULDADE_FOGO } from '../../minigames/fogo/tela/textos'
import { PescaAoVivoPainel } from '../PescaAoVivo'
import { TiroAoVivoPainel } from '../TiroAoVivo'
import { FogoAoVivoPainel } from '../FogoAoVivo'
import { BOLHA_TEXTO_MAX_LENGTH, bolhaNoCenario, CENARIOS_BOLHA, DIFICULDADES_BOLHA, NOME_DA_DIFICULDADE_BOLHA, NOME_DO_CENARIO_BOLHA, type CenarioBolha, type DificuldadeBolha, type MinigameBolha } from '../../minigames/bolha/tipos'
import { BolhaAoVivoPainel } from '../BolhaAoVivo'
import { PacoteDoMinigame } from '../PacoteDoMinigame'
import { CampoDeTexto, Pastilhas } from './campos'
import type { MinigameControlsProps } from './props'

const PERMITIDAS_DO_FOGO: readonly { valor: 'escolha' | DificuldadeFogo; rotulo: string }[] = [
  { valor: 'escolha', rotulo: 'Você escolhe ao chamar' },
  ...DIFICULDADES_FOGO.map((d) => ({ valor: d, rotulo: `Só ${NOME_DA_DIFICULDADE_FOGO[d]}` })),
]

const PERMITIDAS_DA_BOLHA: readonly { valor: 'escolha' | DificuldadeBolha; rotulo: string }[] = [
  { valor: 'escolha', rotulo: 'Quem começa escolhe' },
  ...DIFICULDADES_BOLHA.map((d) => ({ valor: d, rotulo: `Só ${NOME_DA_DIFICULDADE_BOLHA[d]}` })),
]

const CENARIOS_DA_BOLHA: readonly { valor: CenarioBolha; rotulo: string }[] = CENARIOS_BOLHA.map((c) => ({ valor: c, rotulo: NOME_DO_CENARIO_BOLHA[c] }))

export const ENTRADAS: readonly { valor: EntradaPesca; rotulo: string }[] = [
  { valor: 'pino', rotulo: 'O jogador começa no selo' },
  { valor: 'mestre', rotulo: 'Só você chama' },
]

const LANCES: readonly { valor: string; rotulo: string }[] = Array.from({ length: LANCES_MAX - LANCES_MIN + 1 }, (_, i) => {
  const n = String(LANCES_MIN + i)
  return { valor: n, rotulo: n }
})

const PERMITIDAS_PESCA: readonly { valor: 'escolha' | DificuldadePesca; rotulo: string }[] = [
  { valor: 'escolha', rotulo: 'O jogador escolhe' },
  { valor: 'normal', rotulo: 'Só Normal' },
  { valor: 'extremo', rotulo: 'Só Extremo' },
]

/** A barraca de tiro, na ordem e com os nomes do protótipo aprovado. */
const ENTRADAS_DO_TIRO: readonly { valor: EntradaTiro; rotulo: string }[] = ENTRADAS

const TENTATIVAS: readonly { valor: string; rotulo: string }[] = Array.from({ length: TENTATIVAS_MAX - TENTATIVAS_MIN + 1 }, (_, i) => {
  const n = String(TENTATIVAS_MIN + i)
  return { valor: n, rotulo: n }
})

const PERMITIDAS_DO_TIRO: readonly { valor: 'escolha' | DificuldadeTiro; rotulo: string }[] = [
  { valor: 'escolha', rotulo: 'O jogador escolhe' },
  { valor: 'normal', rotulo: 'Só Normal' },
  { valor: 'extremo', rotulo: 'Só Extremo' },
]

const METAS_DO_TIRO: readonly { valor: MedalhaTiro; rotulo: string }[] = [
  { valor: 'bronze', rotulo: 'Bronze' },
  { valor: 'prata', rotulo: 'Prata' },
  { valor: 'ouro', rotulo: 'Ouro' },
]

// ------------------------------------------------------------------ memória da música

type PainelDaPescaProps = Pick<MinigameControlsProps, 'pinId' | 'onChange' | 'aoVivoDaPesca' | 'naFicha'> & { minigame: MinigamePesca }

/**
 * A pesca do pino, na ordem do protótipo aprovado (visão "Mestre"): quem
 * desafia, a fala, o lago, como começa, os lances, a dificuldade, o prêmio e
 * a consequência. Sem música, nota mínima nem porta: a pesca não abre nada.
 */
export function PainelDaPesca({ pinId, minigame, onChange, aoVivoDaPesca, naFicha = false }: PainelDaPescaProps) {
  const baseId = useId()
  const mudar = (patch: Partial<MinigamePesca>) => onChange({ ...minigame, ...patch })
  const id = (nome: string) => `${baseId}-${nome}`
  return (
    <>
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('npc')}>
          Quem chama
        </label>
        <CampoDeTexto id={id('npc')} valor={minigame.npc} max={NPC_MAX_LENGTH} onCommit={(npc) => mudar({ npc })} />
      </div>
      )}
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('fala')}>
          O que diz
        </label>
        <CampoDeTexto id={id('fala')} valor={minigame.fala} max={FALA_MAX_LENGTH} linhas={3} onCommit={(fala) => mudar({ fala })} />
      </div>
      )}
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('lago')}>
          Lugar no convite
        </label>
        <CampoDeTexto id={id('lago')} valor={minigame.lago} max={LAGO_MAX_LENGTH} onCommit={(lago) => mudar({ lago })} />
      </div>
      )}
      {!naFicha && (
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Como começa</legend>
        <Pastilhas rotulo="Como começa" opcoes={ENTRADAS} valor={minigame.entrada} onChange={(entrada) => mudar({ entrada })} />
        <span className="lb-label">
          {minigame.entrada === 'mestre' ? 'Você chama quem pesca, daqui do painel.' : 'O jogador encostado no selo toca em "Pescar" e começa sozinho.'}
        </span>
      </fieldset>
      )}
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Lances por pesca</legend>
        <Pastilhas
          rotulo="Lances por pesca"
          opcoes={LANCES}
          valor={String(minigame.lances)}
          onChange={(lances) => mudar({ lances: Number(lances) })}
          classe="lb-minigame__seg--letras"
        />
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Dificuldade</legend>
        <Pastilhas rotulo="Dificuldade" opcoes={PERMITIDAS_PESCA} valor={minigame.permitida} onChange={(permitida) => mudar({ permitida })} />
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">O que vale</legend>
        <label className="lb-label" htmlFor={id('premio')}>
          Se pegar algum peixe
        </label>
        <CampoDeTexto id={id('premio')} valor={minigame.premio.texto} max={PESCA_TEXTO_MAX_LENGTH} onCommit={(texto) => mudar({ premio: { texto } })} />
        <label className="lb-label" htmlFor={id('consequencia')}>
          Se o cesto voltar vazio
        </label>
        <CampoDeTexto id={id('consequencia')} valor={minigame.consequencia.texto} max={PESCA_TEXTO_MAX_LENGTH} onCommit={(texto) => mudar({ consequencia: { texto } })} />
        <span className="lb-label">Só texto: aparece no convite e no cesto do jogador. A pesca não abre porta nem entrega item; o peixe fica no cesto.</span>
      </fieldset>
      {aoVivoDaPesca === null || aoVivoDaPesca === undefined ? (
        <span className="lb-label lb-minigame__sem-sala">Abra a mesa online para acompanhar a pesca{minigame.entrada === 'mestre' ? ' e chamar quem pesca' : ''}.</span>
      ) : (
        <PescaAoVivoPainel pinId={pinId} entrada={minigame.entrada} {...aoVivoDaPesca} />
      )}
    </>
  )
}

type PainelDoTiroProps = Pick<MinigameControlsProps, 'pinId' | 'onChange' | 'aoVivoDoTiro' | 'naFicha'> & { minigame: MinigameTiro }

/**
 * A barraca de tiro do pino, na ordem do protótipo aprovado (visão
 * "Mestre"): quem desafia, a fala, o nome da barraca, como começa, as
 * tentativas, a dificuldade permitida, a meta, o prêmio e a consequência.
 * Sem porta nem música: o tiro não abre nada.
 */
export function PainelDoTiro({ pinId, minigame, onChange, aoVivoDoTiro, naFicha = false }: PainelDoTiroProps) {
  const baseId = useId()
  const mudar = (patch: Partial<MinigameTiro>) => onChange({ ...minigame, ...patch })
  const id = (nome: string) => `${baseId}-${nome}`
  return (
    <>
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('npc')}>
          Quem chama
        </label>
        <CampoDeTexto id={id('npc')} valor={minigame.npc} max={NPC_MAX_LENGTH} onCommit={(npc) => mudar({ npc })} />
      </div>
      )}
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('fala')}>
          O que diz
        </label>
        <CampoDeTexto id={id('fala')} valor={minigame.fala} max={FALA_MAX_LENGTH} linhas={3} onCommit={(fala) => mudar({ fala })} />
      </div>
      )}
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('barraca')}>
          Lugar no convite
        </label>
        <CampoDeTexto id={id('barraca')} valor={minigame.barraca} max={BARRACA_MAX_LENGTH} onCommit={(barraca) => mudar({ barraca })} />
      </div>
      )}
      {!naFicha && (
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Como começa</legend>
        <Pastilhas rotulo="Como começa" opcoes={ENTRADAS_DO_TIRO} valor={minigame.entrada} onChange={(entrada) => mudar({ entrada })} />
        <span className="lb-label">
          {minigame.entrada === 'mestre' ? 'Os jogadores veem o convite quando você chamar, daqui do painel.' : 'Quem encosta no selo vê o convite e começa quando quiser.'}
        </span>
      </fieldset>
      )}
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Tentativas</legend>
        <Pastilhas rotulo="Tentativas" opcoes={TENTATIVAS} valor={String(minigame.tentativas)} onChange={(n) => mudar({ tentativas: Number(n) })} classe="lb-minigame__seg--letras" />
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Dificuldade</legend>
        <Pastilhas rotulo="Dificuldade" opcoes={PERMITIDAS_DO_TIRO} valor={minigame.permitida} onChange={(permitida) => mudar({ permitida })} />
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Meta para passar</legend>
        <Pastilhas rotulo="Meta para passar" opcoes={METAS_DO_TIRO} valor={minigame.meta} onChange={(meta) => mudar({ meta })} />
        <span className="lb-label">{NOTA_DAS_MEDALHAS}</span>
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">O que vale</legend>
        <label className="lb-label" htmlFor={id('premio')}>
          Se passar da meta
        </label>
        <CampoDeTexto id={id('premio')} valor={minigame.premio.texto} max={TIRO_TEXTO_MAX_LENGTH} onCommit={(texto) => mudar({ premio: { texto } })} />
        <label className="lb-label" htmlFor={id('consequencia')}>
          Se não passar
        </label>
        <CampoDeTexto id={id('consequencia')} valor={minigame.consequencia.texto} max={TIRO_TEXTO_MAX_LENGTH} onCommit={(texto) => mudar({ consequencia: { texto } })} />
        <span className="lb-label">Só texto: aparece no convite e no resultado do jogador. O tiro não abre porta nem entrega item.</span>
      </fieldset>
      {aoVivoDoTiro === null || aoVivoDoTiro === undefined ? (
        <span className="lb-label lb-minigame__sem-sala">Abra a mesa online para acompanhar o placar{minigame.entrada === 'mestre' ? ' e chamar para a barraca' : ''}.</span>
      ) : (
        <TiroAoVivoPainel pinId={pinId} entrada={minigame.entrada} {...aoVivoDoTiro} />
      )}
    </>
  )
}

type PainelDoFogoProps = Pick<MinigameControlsProps, 'pinId' | 'onChange' | 'aoVivoDoFogo' | 'naFicha'> & { minigame: MinigameFogo }

/**
 * O Fogo na Floresta do pino: quem pede ajuda, a fala, a floresta, a
 * dificuldade, o prêmio e a consequência. No selo, qualquer jogador apaga
 * sozinho ("Apagar o fogo", `entradaDe` do registro); a EQUIPE, o mestre chama
 * daqui do painel, com a sala aberta. Não há "Como começa" para escolher: o
 * `entrada` gravado no fogo é de antes e não vale. Sem porta: o fogo não abre nada.
 */
export function PainelDoFogo({ pinId, minigame, onChange, aoVivoDoFogo, naFicha = false }: PainelDoFogoProps) {
  const baseId = useId()
  const mudar = (patch: Partial<MinigameFogo>) => onChange({ ...minigame, ...patch })
  const id = (nome: string) => `${baseId}-${nome}`
  // Sala fechada ou sem incêndio = nada aberto; com incêndio aberto o jogo não troca de versão.
  const faseDoFogo = aoVivoDoFogo?.fogo?.fase
  const fogoAberto = faseDoFogo === 'convite' || faseDoFogo === 'jogo' || faseDoFogo === 'pausa'
  return (
    <>
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('npc')}>
          Quem chama
        </label>
        <CampoDeTexto id={id('npc')} valor={minigame.npc} max={NPC_MAX_LENGTH} onCommit={(npc) => mudar({ npc })} />
      </div>
      )}
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('fala')}>
          O que diz
        </label>
        <CampoDeTexto id={id('fala')} valor={minigame.fala} max={FALA_MAX_LENGTH} linhas={3} onCommit={(fala) => mudar({ fala })} />
      </div>
      )}
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('floresta')}>
          Lugar no convite
        </label>
        <CampoDeTexto id={id('floresta')} valor={minigame.floresta} max={FLORESTA_MAX_LENGTH} onCommit={(floresta) => mudar({ floresta })} />
      </div>
      )}
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Dificuldade</legend>
        <Pastilhas rotulo="Dificuldade" opcoes={PERMITIDAS_DO_FOGO} valor={minigame.permitida} onChange={(permitida) => mudar({ permitida })} />
        <span className="lb-label">A equipe inteira joga na mesma dificuldade.</span>
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">O que vale</legend>
        <label className="lb-label" htmlFor={id('premio')}>
          Se apagarem o fogo
        </label>
        <CampoDeTexto id={id('premio')} valor={minigame.premio.texto} max={FOGO_TEXTO_MAX_LENGTH} onCommit={(texto) => mudar({ premio: { texto } })} />
        <label className="lb-label" htmlFor={id('consequencia')}>
          Se o fogo vencer
        </label>
        <CampoDeTexto id={id('consequencia')} valor={minigame.consequencia.texto} max={FOGO_TEXTO_MAX_LENGTH} onCommit={(texto) => mudar({ consequencia: { texto } })} />
        <span className="lb-label">Só texto: aparece no convite e no resultado do jogador. O fogo não abre porta nem entrega item.</span>
      </fieldset>
      <PacoteDoMinigame jogo="fogo" ocupado={fogoAberto}>
        {aoVivoDoFogo === null || aoVivoDoFogo === undefined ? (
          <span className="lb-label lb-minigame__sem-sala">Abra a mesa online para chamar para o fogo.</span>
        ) : (
          <FogoAoVivoPainel pinId={pinId} permitida={minigame.permitida} {...aoVivoDoFogo} />
        )}
      </PacoteDoMinigame>
    </>
  )
}

type PainelDaBolhaProps = Pick<MinigameControlsProps, 'pinId' | 'onChange' | 'aoVivoDaBolha' | 'naFicha'> & { minigame: MinigameBolha }

/**
 * A Bolha d'Água do pino, no molde do fogo: quem pede ajuda, a fala, o
 * cenário, como começa, a dificuldade permitida, o prêmio e a consequência.
 * O mestre chama daqui (equipe ou cada um no seu); com "Jogador toca no
 * pino", o jogador também começa sozinho no cartão. Sem porta: a bolha não
 * abre nada.
 */
export function PainelDaBolha({ pinId, minigame, onChange, aoVivoDaBolha, naFicha = false }: PainelDaBolhaProps) {
  const baseId = useId()
  const mudar = (patch: Partial<MinigameBolha>) => onChange({ ...minigame, ...patch })
  const id = (nome: string) => `${baseId}-${nome}`
  // Sala fechada ou sem partida = nada aberto; com partida aberta o jogo não troca de versão.
  const faseDaBolha = aoVivoDaBolha?.bolha?.fase
  const bolhaAberta = faseDaBolha === 'convite' || faseDaBolha === 'jogo' || faseDaBolha === 'pausa'
  return (
    <>
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('npc')}>
          Quem chama
        </label>
        <CampoDeTexto id={id('npc')} valor={minigame.npc} max={NPC_MAX_LENGTH} onCommit={(npc) => mudar({ npc })} />
      </div>
      )}
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('fala')}>
          O que diz
        </label>
        <CampoDeTexto id={id('fala')} valor={minigame.fala} max={FALA_MAX_LENGTH} linhas={3} onCommit={(fala) => mudar({ fala })} />
      </div>
      )}
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Cenário</legend>
        <Pastilhas rotulo="Cenário" opcoes={CENARIOS_DA_BOLHA} valor={minigame.cenario} onChange={(cenario) => cenario !== minigame.cenario && onChange(bolhaNoCenario(minigame, cenario))} />
      </fieldset>
      {!naFicha && (
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Como começa</legend>
        <Pastilhas rotulo="Como começa" opcoes={ENTRADAS} valor={minigame.entrada} onChange={(entrada) => mudar({ entrada })} />
        <span className="lb-label">
          {minigame.entrada === 'pino' ? 'O jogador começa sozinho no cartão do selo; você também pode chamar a mesa daqui.' : 'Só você chama, daqui do painel.'}
        </span>
      </fieldset>
      )}
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Dificuldade</legend>
        <Pastilhas rotulo="Dificuldade" opcoes={PERMITIDAS_DA_BOLHA} valor={minigame.permitida} onChange={(permitida) => mudar({ permitida })} />
        <span className="lb-label">Quem começa escolhe: você, ao chamar a mesa, ou o jogador sozinho no selo.</span>
      </fieldset>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">O que vale</legend>
        <label className="lb-label" htmlFor={id('premio')}>
          Se apagar o fogo
        </label>
        <CampoDeTexto id={id('premio')} valor={minigame.premio.texto} max={BOLHA_TEXTO_MAX_LENGTH} onCommit={(texto) => mudar({ premio: { texto } })} />
        <label className="lb-label" htmlFor={id('consequencia')}>
          Se não apagar
        </label>
        <CampoDeTexto id={id('consequencia')} valor={minigame.consequencia.texto} max={BOLHA_TEXTO_MAX_LENGTH} onCommit={(texto) => mudar({ consequencia: { texto } })} />
        <span className="lb-label">Só texto: aparece no convite e no resultado do jogador. A bolha não abre porta nem entrega item.</span>
      </fieldset>
      <PacoteDoMinigame jogo="bolha" ocupado={bolhaAberta}>
        {aoVivoDaBolha === null || aoVivoDaBolha === undefined ? (
          <span className="lb-label lb-minigame__sem-sala">Abra a mesa online para chamar para a bolha.</span>
        ) : (
          <BolhaAoVivoPainel pinId={pinId} permitida={minigame.permitida} {...aoVivoDaBolha} />
        )}
      </PacoteDoMinigame>
    </>
  )
}

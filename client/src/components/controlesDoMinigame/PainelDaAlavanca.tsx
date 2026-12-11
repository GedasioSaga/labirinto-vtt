import { useId, useState } from 'react'
import { AlavancaAoVivoPainel } from '../AlavancaAoVivo'
import { TEXTOS_DA_CENA } from '../../minigames/alavanca/cenas'
import { DIF } from '../../minigames/alavanca/sim'
import { ALAVANCA_FALA_MAX_LENGTH, ALAVANCA_LUGAR_MAX_LENGTH, ALAVANCA_TEMPO_MAX_S, ALAVANCA_TEMPO_MIN_S, alavancaNaCena, CENAS_ALAVANCA, DIFICULDADES_ALAVANCA, NOME_DA_CENA_ALAVANCA, NOME_DA_DIFICULDADE_ALAVANCA, tempoDaAlavanca, type CenaAlavanca, type DificuldadeAlavanca, type EntradaAlavanca, type MinigameAlavanca } from '../../minigames/alavanca/tipos'
import { ENTRADAS } from './PaineisDosJogos'
import { CampoDeTexto, Pastilhas } from './campos'
import type { MinigameControlsProps } from './props'

type PainelDaAlavancaProps = Omit<MinigameControlsProps, 'minigame'> & { minigame: MinigameAlavanca }

const CENAS_DA_ALAVANCA: readonly { valor: CenaAlavanca; rotulo: string }[] = CENAS_ALAVANCA.map((c) => ({ valor: c, rotulo: NOME_DA_CENA_ALAVANCA[c] }))

const DIFICULDADES_DA_ALAVANCA: readonly { valor: DificuldadeAlavanca; rotulo: string }[] = DIFICULDADES_ALAVANCA.map((d) => ({ valor: d, rotulo: NOME_DA_DIFICULDADE_ALAVANCA[d] }))

const ENTRADAS_DA_ALAVANCA: readonly { valor: EntradaAlavanca; rotulo: string }[] = ENTRADAS

/**
 * O DESAFIO DA ALAVANCA DA PONTE, como a aba Mestre do protótipo aprovado em
 * 20/11/2026: dificuldade, tempo limite (8 a 40 s, ou o padrão) e o que
 * acontece quando a ponte desce. "Quantos giram juntos" não é regra (não
 * grava nada): saiu da ficha (decisão 16 de docs/design/jogos/NOTAS.md, B24)
 * e a chance de vitória mora no "Chamar", com quem você marcou de verdade.
 * Mais o lugar e a fala do convite, e como começa (o molde dos outros jogos).
 * No topo, a CENA (Ponte levadiça | Canhão do chão, protótipo do canhão
 * aprovado em 20/11/2026): o mesmo jogo e os mesmos números, só muda o que
 * se vê e se ouve.
 */
export function PainelDaAlavanca({ pinId, minigame, onChange, porta, aoVivoDaAlavanca, naFicha = false }: PainelDaAlavancaProps) {
  const baseId = useId()
  const id = (nome: string) => `${baseId}-${nome}`
  const mudar = (patch: Partial<MinigameAlavanca>) => onChange({ ...minigame, ...patch })
  const tempoPadrao = DIF[minigame.dificuldade].tempo
  // O controle desliza sem gravar: cada passo gravado seria um Ctrl+Z a mais. Grava ao soltar.
  const [arrastando, setArrastando] = useState<number | null>(null)
  const tempoVisto = arrastando ?? minigame.tempo ?? tempoPadrao
  const gravarTempo = () => {
    if (arrastando === null) return
    setArrastando(null)
    const tempo = tempoDaAlavanca(arrastando)
    if (tempo !== minigame.tempo) mudar({ tempo })
  }
  const portaAtual = porta.value !== null && porta.options.some((o) => o.id === porta.value) ? porta.value : ''
  const semPorta = porta.options.length === 0
  const T = TEXTOS_DA_CENA[minigame.cena]
  return (
    <>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Cena</legend>
        <Pastilhas rotulo="Cena" opcoes={CENAS_DA_ALAVANCA} valor={minigame.cena} onChange={(cena) => cena !== minigame.cena && onChange(alavancaNaCena(minigame, cena))} />
        <span className="lb-label">O mesmo jogo e os mesmos números nas duas cenas: só muda o que se vê e se ouve.</span>
      </fieldset>
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('lugar')}>
          Lugar no convite
        </label>
        <CampoDeTexto id={id('lugar')} valor={minigame.lugar} max={ALAVANCA_LUGAR_MAX_LENGTH} onCommit={(lugar) => mudar({ lugar })} />
      </div>
      )}
      {!naFicha && (
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('fala')}>
          O que diz
        </label>
        <CampoDeTexto id={id('fala')} valor={minigame.fala} max={ALAVANCA_FALA_MAX_LENGTH} linhas={3} onCommit={(fala) => mudar({ fala })} />
      </div>
      )}
      {!naFicha && (
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Como começa</legend>
        <Pastilhas rotulo="Como começa" opcoes={ENTRADAS_DA_ALAVANCA} valor={minigame.entrada} onChange={(entrada) => mudar({ entrada })} />
        <span className="lb-label">
          {minigame.entrada === 'pino' ? 'O jogador gira sozinho pelo cartão do selo; você também pode chamar a equipe daqui.' : 'Só você chama, daqui do painel.'}
        </span>
      </fieldset>
      )}
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">Dificuldade</legend>
        <Pastilhas rotulo="Dificuldade" opcoes={DIFICULDADES_DA_ALAVANCA} valor={minigame.dificuldade} onChange={(dificuldade) => mudar({ dificuldade })} />
      </fieldset>
      <div className="lb-field">
        <label className="lb-label" htmlFor={id('tempo')}>
          Tempo limite
        </label>
        <div className="lb-alavanca-tempo">
          <input
            id={id('tempo')}
            className="lb-range"
            type="range"
            min={ALAVANCA_TEMPO_MIN_S}
            max={ALAVANCA_TEMPO_MAX_S}
            step={1}
            value={tempoVisto}
            onChange={(event) => setArrastando(Number(event.target.value))}
            onPointerUp={gravarTempo}
            onKeyUp={gravarTempo}
            onBlur={gravarTempo}
          />
          <output className="lb-num" htmlFor={id('tempo')}>
            {tempoVisto} s
          </output>
          <button type="button" className="lb-btn lb-btn--compact" disabled={minigame.tempo === null && arrastando === null} onClick={() => {
            setArrastando(null)
            mudar({ tempo: null })
          }}>
            Padrão
          </button>
        </div>
      </div>
      <fieldset className="lb-minigame__grupo">
        <legend className="lb-label">{T.quandoVencer}</legend>
        <label className="lb-label" htmlFor={id('porta')}>
          Abre a porta
        </label>
        <select
          id={id('porta')}
          className="lb-input"
          value={portaAtual}
          disabled={semPorta}
          aria-describedby={id('porta-efeito')}
          onChange={(event) => porta.onChange(event.target.value === '' ? null : event.target.value)}
        >
          <option value="">{T.semPorta}</option>
          {porta.options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        <span id={id('porta-efeito')} className="lb-label">
          {semPorta ? T.ponhaPorta : portaAtual === '' ? T.efeitoSemPorta : T.efeitoComPorta}
        </span>
      </fieldset>
      {aoVivoDaAlavanca === null || aoVivoDaAlavanca === undefined ? (
        <span className="lb-label lb-minigame__sem-sala">Abra a mesa online para chamar para a alavanca.</span>
      ) : (
        <AlavancaAoVivoPainel pinId={pinId} cena={minigame.cena} dificuldade={minigame.dificuldade} tempo={minigame.tempo} {...aoVivoDaAlavanca} />
      )}
    </>
  )
}

import { useId } from 'react'
import { nomeDoPiso } from '../lib/pisos'
import { TEMAS_DO_AMBIENTE, corEForcaDoTema, temaPronto, type EscolhaDoTema } from '../lib/temasDoAmbiente'
import { useTintaNoEditor } from '../stores/tintaNoEditor'
import { andarPelosRadios } from './grimorio/comum'
import { Toggle } from './Toggle'
import { umPassoPorEscolha } from './umPassoPorEscolha'

/** O andar de que é o tema, no mapa com andares. */
export interface AndarDoTema {
  /** O piso da tela (0 = térreo): o mesmo da barra dos andares. */
  piso: number
  /**
   * O andar da própria cena, o que a escada deu a ela no nome (`andarDoNome` em `lib/stairTravel.ts`: −1 na
   * "Casa – subsolo 1"). Só o nome soma: o piso 0 dela é o 1º subsolo. Ausente = 0, a cena comum.
   */
  andarDaCena?: number
  /** Todos os andares já seguem este tema: "Usar em todos os andares" não teria o que fazer. */
  emTodos: boolean
  onUsarEmTodos: () => void
}

export interface TemaDoAmbienteControlsProps {
  /** O tema que vale no andar da tela, o mesmo da barra dos andares (`temaDoPiso`); ausente = Normal (o período manda). */
  tema: EscolhaDoTema | undefined
  /** `juntar`: a mesma chave em passos seguidos (o arrasto da força, da cor) é UM Ctrl+Z. */
  onTemaChange: (tema: EscolhaDoTema | undefined, juntar?: string) => void
  /** Mapa com andares: de qual andar é o tema, e o "Usar em todos os andares". Ausente = mapa sem andares (o tema é o do mapa). */
  andar?: AndarDoTema
}

const PASSO_DA_FORCA = 0.05
const JUNTAR_FORCA = 'tema:forca'
const JUNTAR_COR = 'tema:cor'

/** No mapa o tema aparece pela metade, como a tarde e a noite. */
const VER_COMO_JOGADOR_DICA = 'No seu mapa o tema aparece pela metade. Ligado, você vê a cor inteira, como os jogadores veem.'

function porcento(forca: number): string {
  return `${Math.round(forca * 100)}%`
}

/** "Tema do Térreo", "Tema do 1º piso", "Tema do 1º subsolo" (a cena da escada): o rótulo diz de qual andar é o tema. */
function rotuloDoTema(andar: AndarDoTema | undefined): string {
  if (andar === undefined) return 'Tema'
  const nome = nomeDoPiso(andar.piso + (andar.andarDaCena ?? 0))
  return `Tema do ${nome.charAt(0).toUpperCase()}${nome.slice(1)}`
}

/**
 * TEMA DO AMBIENTE (pedido do mestre de 17/11/2026), na seção "Ambiente" de
 * Configurar: os cinco temas prontos e, fora do Normal, a cor e a força. O
 * tema substitui a cor da tarde e da noite. Desde 07/12/2026 ("se um muda o
 * outro muda, só que em configurações tem mais opções") é o MESMO tema da
 * barra dos andares: o do andar da tela, com o nome dele no rótulo; no mapa
 * sem andares, o do mapa. "Usar em todos os andares" passa este tema, com a
 * cor e a força, a todos. Cada mudança vai ao mapa na hora e entra no Ctrl+Z
 * (o App grava, `definirTemaDoAndar`).
 *
 * A cor é a amostra nativa sem a pipeta: a janela cobre o mapa, e o
 * conta-gotas pede um clique nele.
 */
export function TemaDoAmbienteControls({ tema, onTemaChange, andar }: TemaDoAmbienteControlsProps) {
  const id = useId()
  const rotuloId = `${id}-tema`
  const dicaId = `${id}-dica`
  const corId = `${id}-cor`
  const forcaId = `${id}-forca`
  const comoJogadorDicaId = `${id}-como-jogador`
  const emTodosDicaId = `${id}-em-todos`
  const comoJogador = useTintaNoEditor((estado) => estado.comoJogador)
  const setComoJogador = useTintaNoEditor((estado) => estado.setComoJogador)

  const escolhido = tema?.id ?? 'normal'
  const pronto = temaPronto(escolhido)
  const ajustado = tema !== undefined && (tema.cor !== undefined || tema.forca !== undefined)
  const { cor, forca } = tema === undefined ? { cor: pronto.cor, forca: pronto.forca } : corEForcaDoTema(tema)

  return (
    <div className="lb-ambiente">
      <div className="lb-field">
        <span className="lb-label" id={rotuloId}>
          {rotuloDoTema(andar)}
        </span>
        <div className="lb-seg" role="radiogroup" aria-labelledby={rotuloId} aria-describedby={dicaId} onKeyDown={andarPelosRadios}>
          {TEMAS_DO_AMBIENTE.map((opcao) => (
            <button
              key={opcao.id}
              type="button"
              role="radio"
              aria-checked={escolhido === opcao.id}
              tabIndex={escolhido === opcao.id ? 0 : -1}
              className="lb-seg__option"
              title={opcao.dica}
              onClick={() => onTemaChange(opcao.id === 'normal' ? undefined : { id: opcao.id })}
            >
              {opcao.rotulo}
            </button>
          ))}
        </div>
        {/* `status`: trocar o tema muda a frase, e o leitor de tela a lê sem roubar o foco. */}
        <p id={dicaId} className="lb-field__hint" role="status">
          {pronto.dica}
        </p>
      </div>

      {tema !== undefined && escolhido !== 'normal' && (
        <div className="lb-ambiente__grupo">
          <div className="lb-section__row">
            <label className="lb-label" htmlFor={corId}>
              Cor
            </label>
            <input ref={umPassoPorEscolha} id={corId} className="lb-swatch" type="color" value={cor} onChange={(event) => onTemaChange({ ...tema, cor: event.target.value }, JUNTAR_COR)} />
          </div>

          <div className="lb-field">
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={forcaId}>
                Força
              </label>
              <span className="lb-num">{porcento(forca)}</span>
            </div>
            <input
              id={forcaId}
              className="lb-range"
              type="range"
              min={0}
              max={1}
              step={PASSO_DA_FORCA}
              value={forca}
              aria-valuetext={porcento(forca)}
              onChange={(event) => onTemaChange({ ...tema, forca: Number(event.target.value) }, JUNTAR_FORCA)}
            />
          </div>

          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" disabled={!ajustado} onClick={() => onTemaChange({ id: tema.id })}>
            Voltar ao padrão do tema
          </button>
        </div>
      )}

      {andar !== undefined && (
        <div className="lb-ambiente__grupo">
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" disabled={andar.emTodos} aria-describedby={emTodosDicaId} onClick={andar.onUsarEmTodos}>
            Usar em todos os andares
          </button>
          <p id={emTodosDicaId} className="lb-field__hint">
            {andar.emTodos ? 'Todos os andares já estão com este tema.' : 'Leva este tema, com a cor e a força, a todos os andares.'} A barra dos andares mostra e muda este mesmo tema.
          </p>
        </div>
      )}

      <div className="lb-ambiente__grupo">
        <Toggle label="Ver como jogador" checked={comoJogador} describedBy={comoJogadorDicaId} onChange={setComoJogador} />
        <p id={comoJogadorDicaId} className="lb-field__hint">
          {VER_COMO_JOGADOR_DICA} Só a cor muda: a visão dos jogadores fica igual, e as luzes do mapa continuam acendendo.
        </p>
      </div>
    </div>
  )
}

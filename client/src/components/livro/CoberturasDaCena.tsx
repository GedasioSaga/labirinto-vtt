import { useId } from 'react'
import { CLAREIRA_DA_COPA, FORCA_DA_COPA, FORCA_DO_TELHADO } from '../../regras/coberturas'
import type { Faixa } from '../../regras/faixa'
import { useMapStore } from '../../stores/mapStore'
import { Toggle } from '../Toggle'
import './coberturasDaCena.css'

/** Os textos do telhado e da copa moram aqui, junto do único lugar que os mostra. */
const TEXTOS = {
  titulo: 'Telhado e copa',
  telhado: 'O telhado abre só no que a ficha vê',
  sobreOTelhado: 'Quem entra vê o cômodo em que está e o que aparece pela porta aberta; o resto segue coberto. Quem ficou na rua continua vendo o telhado.',
  telhadoDesligado: 'Desligado, a casa abre inteira para quem entra.',
  copa: 'Copas cobrem o chão',
  sobreACopa: 'A copa das árvores cobre o chão, os objetos e a gente de fundo; as fichas continuam à vista. Ela abre em volta da ficha que está embaixo, e os outros jogadores seguem vendo a copa fechada.',
  sobreACopaQueEsconde: 'A copa das árvores cobre o chão, os objetos, a gente de fundo e as suas fichas. Ela abre em volta da ficha que está embaixo, e os outros jogadores seguem vendo a copa fechada.',
  copaDesligada: 'Desligado, as árvores ficam no chão, atrás das fichas.',
  esconde: 'A copa esconde quem está embaixo',
  sobreEsconder: 'Personagem ou inimigo seu debaixo da copa fechada some da tela do jogador, com nome, pegadas e grito, e volta quando a copa abre para ele. As fichas dos jogadores e a TV da mesa não mudam.',
  semEsconder: 'Desligado, todos veem quem está debaixo da copa.',
  forca: 'Força',
  clareira: 'Clareira',
} as const

/** De 5 em 5: mais fino que isto não se nota no mapa. */
const PASSO_DA_FORCA = 5

const emCasas = (n: number): string => `${n} ${n === 1 ? 'casa' : 'casas'}`

function Regua(props: { titulo: string; mostra: string; faixa: Faixa; passo: number; valor: number; aoMudar: (valor: number) => void }) {
  const id = useId()
  return (
    <div className="lb-regua-da-chave">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {props.titulo}
        </label>
        <span className="lb-num">{props.mostra}</span>
      </div>
      <input
        id={id}
        className="lb-range"
        type="range"
        min={props.faixa.minimo}
        max={props.faixa.maximo}
        step={props.passo}
        value={props.valor}
        aria-valuetext={props.mostra}
        onChange={(event) => props.aoMudar(Number(event.target.value))}
      />
    </div>
  )
}

/**
 * O TELHADO E A COPA DA CENA (22/12/2026, item 20) na página "Esta cena" do Livro: cada um com a chave dele e, ligado, a
 * força. Desligar guarda os números. Cada arrasto de um deslizante é um passo só no desfazer.
 */
export function CoberturasDaCena() {
  const telhado = useMapStore((s) => s.map.coberturas?.telhado)
  const copa = useMapStore((s) => s.map.coberturas?.copa)
  const mudarCoberturas = useMapStore((s) => s.mudarCoberturas)
  const sobreOTelhadoId = useId()
  const sobreACopaId = useId()
  const sobreEsconderId = useId()
  const telhadoLigado = telhado?.ligado === true
  const copaLigada = copa?.ligada === true
  const copaEsconde = copa?.esconde === true
  const forcaDoTelhado = telhado?.forca ?? FORCA_DO_TELHADO.padrao
  const forcaDaCopa = copa?.forca ?? FORCA_DA_COPA.padrao
  const clareira = copa?.clareira ?? CLAREIRA_DA_COPA.padrao
  return (
    <div className="lb-field lb-coberturas" data-coberturas-da-cena="">
      <h2 className="lb-eyebrow">{TEXTOS.titulo}</h2>
      <Toggle label={TEXTOS.telhado} checked={telhadoLigado} describedBy={sobreOTelhadoId} onChange={(ligado) => mudarCoberturas({ telhado: { ligado } })} />
      <p id={sobreOTelhadoId} className="lb-field__hint">
        {telhadoLigado ? TEXTOS.sobreOTelhado : TEXTOS.telhadoDesligado}
      </p>
      {telhadoLigado && (
        <Regua
          titulo={TEXTOS.forca}
          mostra={`${forcaDoTelhado}%`}
          faixa={FORCA_DO_TELHADO}
          passo={PASSO_DA_FORCA}
          valor={forcaDoTelhado}
          aoMudar={(forca) => mudarCoberturas({ telhado: { forca } }, 'coberturas-forca-do-telhado')}
        />
      )}
      <Toggle label={TEXTOS.copa} checked={copaLigada} describedBy={sobreACopaId} onChange={(ligada) => mudarCoberturas({ copa: { ligada } })} />
      <p id={sobreACopaId} className="lb-field__hint">
        {!copaLigada ? TEXTOS.copaDesligada : copaEsconde ? TEXTOS.sobreACopaQueEsconde : TEXTOS.sobreACopa}
      </p>
      {copaLigada && (
        <>
          <Regua
            titulo={TEXTOS.forca}
            mostra={`${forcaDaCopa}%`}
            faixa={FORCA_DA_COPA}
            passo={PASSO_DA_FORCA}
            valor={forcaDaCopa}
            aoMudar={(forca) => mudarCoberturas({ copa: { forca } }, 'coberturas-forca-da-copa')}
          />
          <Regua
            titulo={TEXTOS.clareira}
            mostra={emCasas(clareira)}
            faixa={CLAREIRA_DA_COPA}
            passo={1}
            valor={clareira}
            aoMudar={(casas) => mudarCoberturas({ copa: { clareira: casas } }, 'coberturas-clareira')}
          />
          <Toggle label={TEXTOS.esconde} checked={copaEsconde} describedBy={sobreEsconderId} onChange={(esconde) => mudarCoberturas({ copa: { esconde } })} />
          <p id={sobreEsconderId} className="lb-field__hint">
            {copaEsconde ? TEXTOS.sobreEsconder : TEXTOS.semEsconder}
          </p>
        </>
      )}
    </div>
  )
}

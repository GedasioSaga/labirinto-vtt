/**
 * A PLACA DE PRESSÃO na ficha do objeto (29/12/2026; regra em `regras/placa/`): se funciona, o feitio, quando funciona, quem pesa, se os
 * jogadores a veem e o som. O que ela faz é a seção "Ao acionar", logo abaixo, a mesma da alavanca.
 */
import { useId } from 'react'
import { juntarNaFrase } from '../../regras/automacao/frases'
import { FEITIOS_DA_PLACA, feitioDaPlaca, modoDaPlaca, placaApertada, placaGasta, placaLigada, type FeitioDaPlaca, type ModoDaPlaca } from '../../regras/placa/estado'
import { pesosNaPlaca } from '../../regras/placa/pesos'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, PlacaDePressao, Prop } from '../../types/map'
import { CampoSeg } from '../grimorio/CampoSeg'
import { Toggle } from '../Toggle'
import { ehFichaDeJogador } from '../vida/soltarJeito'

const MODOS: readonly { valor: ModoDaPlaca; rotulo: string }[] = [
  { valor: 'enquanto', rotulo: 'Enquanto há peso' },
  { valor: 'troca', rotulo: 'Troca a cada pisada' },
  { valor: 'repete', rotulo: 'Repete a cada pisada' },
  { valor: 'umaVez', rotulo: 'Uma vez só' },
]
const DICA_DO_MODO: Readonly<Record<ModoDaPlaca, string>> = {
  enquanto: 'Quando o peso sai, tudo volta na hora. Uma caixa em cima segura a porta aberta.',
  troca: 'Uma pisada faz, a seguinte desfaz.',
  repete: 'Cada pisada faz tudo de novo.',
  umaVez: 'Depois da primeira pisada ela fica afundada, até você rearmar.',
}
const QUEM: readonly { chave: 'semJogadores' | 'semNpcs' | 'semVeiculos' | 'semObjetos'; rotulo: string }[] = [
  { chave: 'semJogadores', rotulo: 'Jogadores' },
  { chave: 'semNpcs', rotulo: 'NPCs' },
  { chave: 'semVeiculos', rotulo: 'Veículos' },
  { chave: 'semObjetos', rotulo: 'Objetos em cima' },
]

const NOMES_NA_FICHA = 3

/** "Ana e barril", "Ana, Beto, barril e mais 2": quem segura a placa agora; vazio = ninguém. */
function quemPesaAgora(map: MapData, prop: Prop): string {
  const nomes = pesosNaPlaca(map, prop, ehFichaDeJogador).map(({ nome }) => (nome === '' ? 'alguém sem nome' : nome))
  return juntarNaFrase(nomes.length <= NOMES_NA_FICHA ? nomes : [...nomes.slice(0, NOMES_NA_FICHA), `mais ${nomes.length - NOMES_NA_FICHA}`])
}

function comoEsta(prop: Prop, emCima: string): string {
  if (!placaLigada(prop)) return 'Só enfeita: ninguém a afunda.'
  if (placaGasta(prop)) return 'Já funcionou, e fica afundada.'
  if (!placaApertada(prop)) return 'Agora: solta. Quem voa não pesa.'
  return `Agora: afundada.${emCima === '' ? '' : ` Em cima: ${emCima}.`}`
}

export interface PlacaDoObjetoProps {
  prop: Prop
  /** Esconde ou revela aos jogadores: a mesma ação do cadeado de olho da ficha. */
  esconder?: (secret: boolean) => void
}

export function PlacaDoObjeto({ prop, esconder }: PlacaDoObjetoProps) {
  const ids = useId()
  const { ligarPlaca, mudarPlaca, trocarFeitioDaPlaca, desenharPlaca, trocarModoDaPlaca, rearmarPlaca } = useMapStore.getState()
  const ligada = placaLigada(prop)
  const emCima = useMapStore(({ map }) => (ligada ? quemPesaAgora(map, prop) : ''))
  const placa: PlacaDePressao = prop.placa ?? {}
  const modo = modoDaPlaca(prop)
  const gasta = placaGasta(prop)
  const som = Math.round((placa.som ?? 1) * 100)
  const mostraSom = som === 0 ? 'mudo' : `${som}%`
  const mudarQuemPesa = (chave: (typeof QUEM)[number]['chave'], pesa: boolean): void => {
    const troca: Partial<PlacaDePressao> = {}
    troca[chave] = pesa ? undefined : true
    mudarPlaca(prop.id, troca)
  }
  return (
    <section className="lb-section">
      <Toggle label="Funciona" checked={ligada} describedBy={`${ids}-liga`} onChange={(sim) => ligarPlaca(prop.id, sim)} />
      <p className="lb-field__hint" id={`${ids}-liga`}>
        {comoEsta(prop, emCima)}
      </p>
      <CampoSeg<FeitioDaPlaca>
        rotulo="Feitio"
        forma="grade"
        opcoes={FEITIOS_DA_PLACA.map(({ id, nome }) => ({ valor: id, rotulo: nome }))}
        valor={feitioDaPlaca(prop).id}
        onChange={(feitio) => trocarFeitioDaPlaca(prop.id, feitio)}
      />
      {!ligada && (
        <CampoSeg<'solta' | 'afundada'>
          rotulo="Desenho"
          opcoes={[
            { valor: 'solta', rotulo: 'Solta' },
            { valor: 'afundada', rotulo: 'Afundada' },
          ]}
          valor={placaApertada(prop) ? 'afundada' : 'solta'}
          onChange={(desenho) => desenharPlaca(prop.id, desenho === 'afundada')}
        />
      )}
      {ligada && (
        <>
          {gasta && (
            <button type="button" className="gr-bt" onClick={() => rearmarPlaca(prop.id)}>
              Rearmar
            </button>
          )}
          <div className="lb-field">
            <CampoSeg<ModoDaPlaca> rotulo="Quando funciona" forma="grade" opcoes={[...MODOS]} valor={modo} onChange={(novo) => trocarModoDaPlaca(prop.id, novo)} />
            <p className="lb-field__hint">{DICA_DO_MODO[modo]}</p>
          </div>
          <div className="lb-field" role="group" aria-labelledby={`${ids}-quem`}>
            <span className="lb-label" id={`${ids}-quem`}>
              Quem pesa
            </span>
            {QUEM.map(({ chave, rotulo }) => (
              <Toggle key={chave} label={rotulo} checked={placa[chave] !== true} onChange={(pesa) => mudarQuemPesa(chave, pesa)} />
            ))}
          </div>
          {esconder !== undefined && (
            <div className="lb-field">
              <button type="button" className="gr-bt" onClick={() => esconder(prop.secret !== true)}>
                {prop.secret === true ? 'Revelar agora' : 'Esconder dos jogadores'}
              </button>
              {prop.secret === true && (
                <Toggle label="Aparece quando um jogador pisa" checked={placa.naoAparece !== true} describedBy={`${ids}-aparece`} onChange={(aparece) => mudarPlaca(prop.id, { naoAparece: aparece ? undefined : true })} />
              )}
              <p className="lb-field__hint" id={`${ids}-aparece`}>
                {prop.secret !== true
                  ? 'Todos veem a placa.'
                  : placa.naoAparece === true
                    ? 'Ela funciona e ninguém vê, nem quem pisou.'
                    : 'Escondida: só você a vê. Quem pisa lê “O chão cedeu sob os seus pés.” e ela aparece. NPC e caixa não a revelam.'}
              </p>
            </div>
          )}
          <div className="lb-field">
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={`${ids}-som`}>
                Som
              </label>
              <span className="lb-num">{mostraSom}</span>
            </div>
            <input
              id={`${ids}-som`}
              className="lb-range"
              type="range"
              min={0}
              max={100}
              step={5}
              value={som}
              aria-valuetext={mostraSom}
              onChange={(evento) => mudarPlaca(prop.id, { som: Number(evento.target.value) / 100 }, 'som')}
            />
          </div>
        </>
      )}
    </section>
  )
}

/** O resumo da seção fechada. */
export function resumoDaPlaca(prop: Prop): string {
  if (!placaLigada(prop)) return 'Desligada'
  if (placaGasta(prop)) return 'Já funcionou'
  return MODOS.find(({ valor }) => valor === modoDaPlaca(prop))?.rotulo ?? ''
}

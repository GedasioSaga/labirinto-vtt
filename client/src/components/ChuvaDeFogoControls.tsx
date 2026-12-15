import { useId } from 'react'
import { ACENDE_A_CADA_S, DANO_DO_CEU, INTENSIDADE_MAX, INTENSIDADE_MIN, PASSO_DA_INTENSIDADE_DA_CHUVA_DE_FOGO, chuvaDeFogoDoMapa, nomeDaChuvaDeFogo } from '../lib/ambiente'
import { useMapStore } from '../stores/mapStore'
import { Toggle } from './Toggle'

/** Os textos da chuva de fogo moram aqui, junto do único lugar que os mostra. */
const TEXTOS = {
  titulo: 'Chuva de fogo',
  sobre: 'Pedras de fogo caindo no mapa inteiro, inclinadas pelo vento da cena, com faísca e marca de queimado no chão. Não caem dentro de casa de teto fechado nem de cômodo fechado. Não tem pincel.',
  chave: 'Chuva de fogo no mapa inteiro',
  desligada: 'Ligue a chave acima para ajustar.',
  acende: 'Acende o chão',
  acendeDica: 'De tempos em tempos, a Caixa propõe um fogo numa Sala a céu aberto onde a pedra caiu. Nada acende sem você confirmar.',
  aCada: 'A cada',
  dano: 'Dano a céu aberto',
  danoDica: 'Na batalha, quem começa a vez a céu aberto perde essa vida. Entra no Comparar e balancear.',
  porTurno: 'Por turno',
  segredo: 'Os jogadores veem as pedras caindo; as duas chaves de jogo ficam só com você.',
} as const

/**
 * A CHUVA DE FOGO no painel do Ambiente (mecânica 7, 15/12/2026): a chave do
 * mapa inteiro, a intensidade e as duas chaves de jogo, que nascem desligadas.
 * Cada controle arrastado vira um passo só no desfazer.
 */
export function ChuvaDeFogoControls() {
  const ambiente = useMapStore((s) => s.map.ambiente)
  const setAmbiente = useMapStore((s) => s.setAmbiente)
  const fogo = chuvaDeFogoDoMapa({ ambiente })
  const intensidadeId = useId()
  const desligadaId = useId()
  const acendeId = useId()
  const aCadaId = useId()
  const danoId = useId()
  const porTurnoId = useId()
  const trocar = (parte: Partial<typeof fogo>, juntar?: string) => setAmbiente({ chuvaDeFogo: { ...fogo, ...parte } }, juntar)
  return (
    <>
      <h2 className="lb-eyebrow">{TEXTOS.titulo}</h2>
      <p className="lb-field__hint">{TEXTOS.sobre}</p>
      <div className="lb-field">
        <Toggle label={TEXTOS.chave} checked={fogo.ligada} onChange={(ligada) => trocar({ ligada })} />
      </div>
      <div className="lb-field">
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={intensidadeId}>
            Intensidade
          </label>
          <span className="lb-num">
            {nomeDaChuvaDeFogo(fogo.intensidade)} · {fogo.intensidade}%
          </span>
        </div>
        <input
          id={intensidadeId}
          className="lb-range"
          type="range"
          min={INTENSIDADE_MIN}
          max={INTENSIDADE_MAX}
          step={PASSO_DA_INTENSIDADE_DA_CHUVA_DE_FOGO}
          value={fogo.intensidade}
          aria-label="Intensidade da chuva de fogo"
          disabled={!fogo.ligada}
          aria-describedby={fogo.ligada ? undefined : desligadaId}
          onChange={(event) => trocar({ ligada: true, intensidade: Number(event.target.value) }, 'chuvaDeFogo-intensidade')}
        />
        {!fogo.ligada && (
          <p id={desligadaId} className="lb-field__hint">
            {TEXTOS.desligada}
          </p>
        )}
      </div>
      <div className="lb-field">
        <Toggle label={TEXTOS.acende} checked={fogo.acende.ligado} disabled={!fogo.ligada} describedBy={acendeId} onChange={(ligado) => trocar({ acende: { ...fogo.acende, ligado } })} />
        <p id={acendeId} className="lb-field__hint">
          {TEXTOS.acendeDica}
        </p>
        {/* Com a chave desligada, a régua inteira (nome, valor e trilho) fica esmaecida, não só o trilho. */}
        <div className="lb-regua-da-chave" data-apagada={!fogo.ligada || !fogo.acende.ligado ? '' : undefined}>
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={aCadaId}>
            {TEXTOS.aCada}
          </label>
          <span className="lb-num">{fogo.acende.aCadaS} s</span>
        </div>
        <input
          id={aCadaId}
          className="lb-range"
          type="range"
          min={ACENDE_A_CADA_S.minimo}
          max={ACENDE_A_CADA_S.maximo}
          step={ACENDE_A_CADA_S.passo}
          value={fogo.acende.aCadaS}
          disabled={!fogo.ligada || !fogo.acende.ligado}
          onChange={(event) => trocar({ acende: { ligado: true, aCadaS: Number(event.target.value) } }, 'chuvaDeFogo-acende')}
        />
        </div>
      </div>
      <div className="lb-field">
        <Toggle label={TEXTOS.dano} checked={fogo.dano.ligado} disabled={!fogo.ligada} describedBy={danoId} onChange={(ligado) => trocar({ dano: { ...fogo.dano, ligado } })} />
        <p id={danoId} className="lb-field__hint">
          {TEXTOS.danoDica}
        </p>
        <div className="lb-regua-da-chave" data-apagada={!fogo.ligada || !fogo.dano.ligado ? '' : undefined}>
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={porTurnoId}>
            {TEXTOS.porTurno}
          </label>
          <span className="lb-num">{fogo.dano.porTurno} de vida</span>
        </div>
        <input
          id={porTurnoId}
          className="lb-range"
          type="range"
          min={DANO_DO_CEU.minimo}
          max={DANO_DO_CEU.maximo}
          step={DANO_DO_CEU.passo}
          value={fogo.dano.porTurno}
          disabled={!fogo.ligada || !fogo.dano.ligado}
          onChange={(event) => trocar({ dano: { ligado: true, porTurno: Number(event.target.value) } }, 'chuvaDeFogo-dano')}
        />
        </div>
      </div>
      <p className="lb-field__hint">{TEXTOS.segredo}</p>
    </>
  )
}

import { useId } from 'react'
import { CASAS_MOLHADAS, DURACAO_MAXIMA_MIN, DURACAO_MINIMA_MIN, LIMIAR_PADRAO_DA_VIDA, rastrosDe } from '../../regras/rastros'
import { useMapStore } from '../../stores/mapStore'
import { useRastrosStore } from '../../stores/rastrosStore'
import { cenaAbertaDaVida } from '../../stores/vidaStore'
import type { QuemDeixaRastro } from '../../types/mapa/rastros'
import { Toggle } from '../Toggle'

/** Os textos dos rastros moram aqui, junto do único lugar que os mostra. */
const TEXTOS = {
  titulo: 'Rastros',
  chave: 'Quem anda deixa rastro',
  sobre: 'Pegadas no chão que somem com o tempo. Cada jogador só vê as que a ficha dele enxerga agora.',
  desligado: 'Ligue a chave acima para ajustar.',
  duracao: 'Duram',
  quem: 'Quem deixa',
  escolhidas: 'Só deixa a ficha marcada com "Sempre deixa": clique nela com o botão direito, em Rastro.',
  pegadas: 'Pegadas',
  sangue: 'Sangue de quem está ferido',
  limiar: 'Abaixo de',
  arrasto: 'Risco de quem é arrastado (caído)',
  molhada: 'Pegada molhada ao sair de poça',
  casasMolhadas: 'Por',
  limpar: 'Limpar rastros desta cena',
} as const

const casasNoTexto = (n: number): string => `${n} ${n === 1 ? 'casa' : 'casas'}`

const QUEM: readonly { valor: QuemDeixaRastro; nome: string }[] = [
  { valor: 'jogadores', nome: 'Só jogadores' },
  { valor: 'todos', nome: 'Todos' },
  { valor: 'escolhidas', nome: 'Só quem eu escolher' },
]

const PASSO_DO_LIMIAR = 5
const LIMIAR_MAXIMO = 95

/**
 * OS RASTROS DA CENA (mecânica 1) na página "Esta cena" do Livro: a chave, quanto duram, quem deixa e cada tipo de
 * marca, cada um liga e desliga. A pegada molhada só aparece com poça no mapa, e o "por N casas" dela só com a chave
 * ligada. "Limpar" tira as marcas da cena (são da sessão, não do arquivo: não entra no desfazer). Cada deslizante
 * arrastado é um passo só no desfazer.
 */
export function RastrosDaCena() {
  const salvos = useMapStore((s) => s.map.rastros)
  const temPoca = useMapStore((s) => (s.map.pocas ?? []).length > 0)
  const mudarRastros = useMapStore((s) => s.mudarRastros)
  const marcas = useRastrosStore((s) => s.porCena.get(cenaAbertaDaVida())?.length ?? 0)
  const config = rastrosDe(salvos)
  const ligado = config.ligado
  const quemId = useId()
  const duracaoId = useId()
  const limiarId = useId()
  const casasMolhadasId = useId()
  const sobreId = useId()
  return (
    <div className="lb-field" data-rastros-da-cena="">
      <h2 className="lb-eyebrow">{TEXTOS.titulo}</h2>
      <Toggle label={TEXTOS.chave} checked={ligado} describedBy={sobreId} onChange={(liga) => mudarRastros({ ligado: liga })} />
      <p id={sobreId} className="lb-field__hint">
        {ligado ? TEXTOS.sobre : TEXTOS.desligado}
      </p>
      {ligado && (
        <>
          <div className="lb-section__row">
            <label className="lb-label" htmlFor={duracaoId}>
              {TEXTOS.duracao}
            </label>
            <span className="lb-num">{config.duracaoMin} min</span>
          </div>
          <input
            id={duracaoId}
            className="lb-range"
            type="range"
            min={DURACAO_MINIMA_MIN}
            max={DURACAO_MAXIMA_MIN}
            step={1}
            value={config.duracaoMin}
            onChange={(event) => mudarRastros({ duracaoMin: Number(event.target.value) }, 'rastros-duracao')}
          />
          <span id={quemId} className="lb-field__title">
            {TEXTOS.quem}
          </span>
          <div className="lb-seg" role="radiogroup" aria-labelledby={quemId}>
            {QUEM.map((q) => (
              <button key={q.valor} type="button" role="radio" aria-checked={config.quem === q.valor} className="lb-seg__option" onClick={() => mudarRastros({ quem: q.valor })}>
                {q.nome}
              </button>
            ))}
          </div>
          {config.quem === 'escolhidas' && <p className="lb-field__hint">{TEXTOS.escolhidas}</p>}
          <Toggle label={TEXTOS.pegadas} checked={config.pegadas} onChange={(pegadas) => mudarRastros({ pegadas })} />
          <Toggle label={TEXTOS.sangue} checked={config.sangue} onChange={(sangue) => mudarRastros({ sangue: { ligado: sangue, limiarDaVida: salvos?.sangue?.limiarDaVida ?? LIMIAR_PADRAO_DA_VIDA } })} />
          <div className="lb-regua-da-chave" data-apagada={config.sangue ? undefined : ''}>
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={limiarId}>
                {TEXTOS.limiar}
              </label>
              <span className="lb-num">{config.limiarDaVida}% de vida</span>
            </div>
            <input
              id={limiarId}
              className="lb-range"
              type="range"
              min={PASSO_DO_LIMIAR}
              max={LIMIAR_MAXIMO}
              step={PASSO_DO_LIMIAR}
              value={config.limiarDaVida}
              disabled={!config.sangue}
              onChange={(event) => mudarRastros({ sangue: { ligado: true, limiarDaVida: Number(event.target.value) } }, 'rastros-limiar')}
            />
          </div>
          <Toggle label={TEXTOS.arrasto} checked={config.arrasto} onChange={(arrasto) => mudarRastros({ arrasto })} />
          {temPoca && <Toggle label={TEXTOS.molhada} checked={config.molhada} onChange={(molhada) => mudarRastros({ molhada })} />}
          {temPoca && config.molhada && (
            <div className="lb-regua-da-chave" data-casas-molhadas="">
              <div className="lb-section__row">
                <label className="lb-label" htmlFor={casasMolhadasId}>
                  {TEXTOS.casasMolhadas}
                </label>
                <span className="lb-num">{casasNoTexto(config.casasMolhadas)}</span>
              </div>
              <input
                id={casasMolhadasId}
                className="lb-range"
                type="range"
                min={CASAS_MOLHADAS.minimo}
                max={CASAS_MOLHADAS.maximo}
                step={1}
                value={config.casasMolhadas}
                onChange={(event) => mudarRastros({ casasMolhadas: Number(event.target.value) }, 'rastros-casas-molhadas')}
              />
            </div>
          )}
          <button type="button" className="lb-btn lb-btn--ghost" disabled={marcas === 0} onClick={() => useRastrosStore.getState().limpar(cenaAbertaDaVida())}>
            {TEXTOS.limpar}
          </button>
        </>
      )}
    </div>
  )
}

import { FERRAMENTAS, type OpcoesDaMao } from '../../mundo/ferramentas'
import { BIOMAS } from '../../regras/mundo/clima'
import { TIPOS_DE_LUGAR } from '../../regras/mundo/lugares'
import { emKm } from '../../regras/mundo/viagem'
import { useMapStore } from '../../stores/mapStore'
import { type PalcoDoMundo, useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import type { ConhecidoDoMundo, IdDoBioma, TipoDeLugar } from '../../types/mapa/mundo'
import { Botao } from '../grimorio/Botao'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { CampoLiga } from '../grimorio/CampoLiga'
import { Icone } from './Icone'
import './mundo.css'

const COR_DO_BIOMA: Record<IdDoBioma, string> = { mar: '#4a7f95', gelo: '#e6eef2', tundra: '#a3a98f', taiga: '#6f8a5a', mata: '#5e8a3c', pradaria: '#aab45e', savana: '#c2ae5c', deserto: '#dfb873', selva: '#2f7a34', pantano: '#5f7a56', magica: '#8a5cb0', cinzas: '#54484a' }
const DO_CLIMA = BIOMAS.filter((b) => b.id !== 'mar')
const LUGARES: readonly TipoDeLugar[] = ['capital', 'cidade', 'porto', 'fortaleza', 'vila', 'mina', 'torre', 'templo', 'ruina', 'misterio']
const conhecer = (c: ConhecidoDoMundo): void => useMapStore.getState().mudarMundo((m) => ({ ...m, conhecido: [...(m.conhecido ?? []), c] }))

function Opcoes({ palco, opcoes }: { palco: PalcoDoMundo; opcoes: OpcoesDaMao }) {
  const ferramenta = useTelaDoMundo((s) => s.ferramenta), km = useTelaDoMundo((s) => s.mundo?.km ?? 1)
  const raio = <CampoFaixa rotulo="Tamanho" valor={opcoes.raio} min={16} max={170} passo={2} formatar={(v) => emKm(v * 2 * km)} onChange={(v) => palco.mudarOpcoes({ raio: v })} />
  if (ferramenta === 'serra') return (
    <div className="lb-mundo-opcoes">
      <CampoFaixa rotulo="Altura" valor={opcoes.altura} min={0.3} max={1} passo={0.05} formatar={(v) => `${Math.round(v * 100)}%`} onChange={(v) => palco.mudarOpcoes({ altura: v })} />
      <CampoFaixa rotulo="Largura" valor={opcoes.largura} min={20} max={100} passo={2} formatar={(v) => emKm(v * 2 * km)} onChange={(v) => palco.mudarOpcoes({ largura: v })} />
    </div>
  )
  if (ferramenta === 'lugar') return (
    <div className="lb-mundo-opcoes" role="group" aria-label="O que pôr no mapa">
      {LUGARES.map((t) => <button key={t} type="button" className="lb-mundo-ficha" aria-pressed={opcoes.qual === t} onClick={() => palco.mudarOpcoes({ qual: t })}>{TIPOS_DE_LUGAR[t].nome}</button>)}
    </div>
  )
  if (ferramenta === 'clima') return (
    <div className="lb-mundo-opcoes">
      <div className="lb-mundo-fichas" role="group" aria-label="Que chão pintar">
        {DO_CLIMA.map((b) => <button key={b.id} type="button" className="lb-mundo-ficha" aria-pressed={opcoes.bioma === b.id} onClick={() => palco.mudarOpcoes({ bioma: b.id })}><i style={{ background: COR_DO_BIOMA[b.id] }} />{b.nome}</button>)}
      </div>
      {raio}
    </div>
  )
  if (ferramenta === 'revelar') return (
    <div className="lb-mundo-opcoes">
      {raio}
      <CampoLiga rotulo="Esconder de novo" ligado={opcoes.fechar} onChange={(v) => palco.mudarOpcoes({ fechar: v })} />
      <Botao onClick={() => conhecer({ tipo: 'tudo' })}>Revelar tudo</Botao>
      <Botao onClick={() => conhecer({ tipo: 'nada' })}>Esconder tudo</Botao>
    </div>
  )
  return ['terra', 'mar', 'aplainar', 'lago', 'ilha', 'vulcao', 'fronteira'].includes(ferramenta) ? <div className="lb-mundo-opcoes">{raio}</div> : null
}

/** As 14 ferramentas do mapa do mundo, no lugar da barra do editor, com as opções e a dica em cima. */
export function BarraDoMundo() {
  const palco = useTelaDoMundo((s) => s.palco), ferramenta = useTelaDoMundo((s) => s.ferramenta), opcoes = useTelaDoMundo((s) => s.opcoes), recado = useTelaDoMundo((s) => s.recado), verComo = useTelaDoMundo((s) => s.verComo), plano = useTelaDoMundo((s) => s.plano), andando = useTelaDoMundo((s) => s.passeio !== null)
  if (!palco) return null
  const dica = FERRAMENTAS.find((f) => f.id === ferramenta)?.dica ?? ''
  if (verComo) return (
    <div className="lb-mundo-base">
      <div className="lb-panel lb-mundo-modo">
        <span role="status">{recado?.texto ?? 'Esta é a tela da jogadora: só o que o grupo conhece.'}</span>
        {plano && !andando && <Botao variante="primario" onClick={() => palco.andar()}>Andar com o grupo</Botao>}
        <Botao onClick={() => palco.verComo(false)}>Voltar ao mestre</Botao>
      </div>
    </div>
  )
  return (
    <div className="lb-mundo-base">
      <p className="lb-panel lb-mundo-recado" role="status" data-tom={recado?.ruim ? 'ruim' : undefined}>{recado?.texto ?? dica}</p>
      <div className="lb-panel lb-mundo-mesa">
        <Opcoes palco={palco} opcoes={opcoes} />
        <div className="lb-mundo-ferramentas" role="toolbar" aria-label="Ferramentas do mundo">
          {FERRAMENTAS.map((f) => (
            <button key={f.id} type="button" className="lb-mundo-ferr" data-grupo={f.grupo || undefined} aria-pressed={ferramenta === f.id} aria-keyshortcuts={f.tecla} title={`${f.nome} (${f.tecla})`} onClick={() => palco.trocarFerramenta(f.id)}>
              <Icone nome={f.id} />
              <span>{f.nome}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

import { useEffect, useId, useState } from 'react'
import { Toggle } from './Toggle'
import { nomeDoPiso } from '../lib/pisos'
import { APARENCIAS_DA_PLATAFORMA, emViagem, LADO_DA_PLATAFORMA_CASAS, paradaNoSentido, paradasValidas, SEGUNDOS_DA_PLATAFORMA } from '../regras/plataforma'
import { plataformaDaSala } from '../regras/usoDaPlataforma'
import type { MudancaDaPlataforma } from '../stores/mapa/fatiaDasPlataformas'
import type { Region } from '../types/map'
import type { AparenciaDaPlataforma, Plataforma, SentidoDaPlataforma } from '../types/mapa/plataformas'

export interface PlataformaDaSalaControlsProps {
  plataformas: readonly Plataforma[] | undefined
  sala: Pick<Region, 'id' | 'points' | 'piso'>
  grid: number
  onPor: () => void
  onMudar: (id: string, mudanca: MudancaDaPlataforma, juntar?: string) => void
  onAcionar: (id: string, sentido: SentidoDaPlataforma) => void
  onTirar: (id: string) => void
}

const NOME_DA_APARENCIA: Readonly<Record<AparenciaDaPlataforma, string>> = { madeira: 'Madeira', metal: 'Metal', gaiola: 'Gaiola' }
/** O painel relê um pouco depois do fim da viagem, para o relógio já dar a plataforma parada. */
const FOLGA_DO_FIM_DA_VIAGEM_MS = 50

/** "0, 1, 2" → os pisos; o que não é número sai. */
function pisosDoTexto(texto: string): number[] {
  return texto
    .split(/[,;\s]+/)
    .filter((parte) => parte !== '')
    .map(Number)
    .filter((n) => Number.isInteger(n))
}

interface DeslizadorProps {
  id: string
  rotulo: string
  valor: number
  min: number
  max: number
  texto: string
  onChange: (valor: number) => void
}

function Deslizador({ id, rotulo, valor, min, max, texto, onChange }: DeslizadorProps) {
  return (
    <div className="lb-field">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {rotulo}
        </label>
        <span className="lb-num">{texto}</span>
      </div>
      <input id={id} className="lb-range" type="range" min={min} max={max} step={1} value={valor} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  )
}

/** As paradas digitadas: o campo guarda o texto enquanto o mestre digita e grava ao sair (ou no Enter). */
function CampoDasParadas({ id, paradas, onGravar }: { id: string; paradas: readonly number[]; onGravar: (pisos: number[]) => void }) {
  const doMapa = paradas.join(', ')
  const [texto, setTexto] = useState(doMapa)
  useEffect(() => setTexto(doMapa), [doMapa])
  const pisos = pisosDoTexto(texto)
  const torta = paradasValidas(pisos) === null
  const gravar = (): void => {
    if (torta) setTexto(doMapa)
    else onGravar(pisos)
  }
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={id}>
        Para nos pisos
      </label>
      <input
        id={id}
        className="lb-input"
        type="text"
        inputMode="numeric"
        value={texto}
        aria-invalid={torta}
        aria-describedby={`${id}-dica`}
        onChange={(event) => setTexto(event.target.value)}
        onBlur={gravar}
        onKeyDown={(event) => {
          if (event.key === 'Enter') gravar()
        }}
      />
      <p className="lb-field__hint" id={`${id}-dica`}>
        {torta ? 'Escreva 2 pisos ou mais, separados por vírgula (ex.: 0, 1).' : 'O térreo é 0; o de cima, 1; o porão, -1.'}
      </p>
    </div>
  )
}

/**
 * PLATAFORMAS E ELEVADORES NA MESMA CENA (mecânica 3b, `regras/plataforma.ts`): o bloco "Plataforma" do painel da
 * Sala. Sem plataforma: o botão que põe uma de 2 x 2 casas no meio da sala, parada no piso dela. Com ela: Subir e
 * Descer (quem está em cima vai junto, na mesma casa), as paradas, o tempo da viagem, o tamanho, a posição, a
 * aparência, "Jogadores usam", "Oculta para jogadores" e Tirar. A de um lugar pronto, e a que passa pela sala vinda
 * de outro andar, aparecem aqui também (`plataformaDaSala`).
 */
export function PlataformaDaSalaControls({ plataformas, sala, grid, onPor, onMudar, onAcionar, onTirar }: PlataformaDaSalaControlsProps) {
  const p = plataformaDaSala(plataformas, sala)
  if (p === undefined) {
    return (
      <section className="lb-section" aria-label="Plataforma">
        <h2 className="lb-eyebrow">Plataforma</h2>
        <p className="lb-field__hint">Um elevador no chão da sala: sobe e desce entre os pisos da cena e leva junto quem está em cima.</p>
        <button type="button" className="lb-btn lb-btn--block" onClick={onPor}>
          Pôr plataforma
        </button>
      </section>
    )
  }
  return <CorpoDaPlataforma plataforma={p} grid={grid} onMudar={onMudar} onAcionar={onAcionar} onTirar={onTirar} />
}

/** A ficha de uma plataforma: a da Sala, e a da que o mestre escolheu com a seta. */
export function CorpoDaPlataforma({ plataforma: p, grid, onMudar, onAcionar, onTirar }: { plataforma: Plataforma } & Pick<PlataformaDaSalaControlsProps, 'grid' | 'onMudar' | 'onAcionar' | 'onTirar'>) {
  const id = useId()
  const [, setRelogio] = useState(0)
  const andando = emViagem(p, Date.now())
  const fimDaViagem = p.viagem === undefined ? 0 : p.viagem.inicio + p.viagem.ms

  // Na viagem, o painel relê uma vez no fim (o Subir e o Descer voltam a valer).
  useEffect(() => {
    if (!andando) return
    const espera = setTimeout(() => setRelogio((n) => n + 1), Math.max(0, fimDaViagem - Date.now()) + FOLGA_DO_FIM_DA_VIAGEM_MS)
    return () => clearTimeout(espera)
  }, [andando, fimDaViagem])

  const acima = paradaNoSentido(p, 'sobe')
  const abaixo = paradaNoSentido(p, 'desce')
  // O piso pelo mesmo nome do seletor de pisos ("térreo", "1º piso"), nunca o número cru.
  const situacao = andando ? `${p.atual > (p.viagem?.de ?? p.atual) ? 'Subindo' : 'Descendo'} para o ${nomeDoPiso(p.atual)}.` : `Parada no ${nomeDoPiso(p.atual)}.`
  const casas = (px: number): number => Math.round(px / grid)
  const juntar = (campo: string): string => `plataforma:${p.id}:${campo}`
  const mover = (dx: number, dy: number): void => onMudar(p.id, { x: p.x + dx * grid, y: p.y + dy * grid })

  return (
    <section className="lb-section" aria-label="Plataforma">
      <h2 className="lb-eyebrow">Plataforma</h2>
      <p className="lb-label" role="status" aria-live="polite" data-piso={p.atual} data-andando={andando ? '1' : '0'}>
        {situacao}
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
        <button type="button" className="lb-btn" disabled={andando || acima === null} title={acima === null ? 'Não há parada acima.' : `Leva quem está em cima ao ${nomeDoPiso(acima)}.`} onClick={() => onAcionar(p.id, 'sobe')}>
          Subir
        </button>
        <button type="button" className="lb-btn" disabled={andando || abaixo === null} title={abaixo === null ? 'Não há parada abaixo.' : `Leva quem está em cima ao ${nomeDoPiso(abaixo)}.`} onClick={() => onAcionar(p.id, 'desce')}>
          Descer
        </button>
      </div>
      <p className="lb-field__hint">Quem está com o centro em cima vai junto e chega na mesma casa. Onde ela não está, a área vira um poço que barra a passagem.</p>
      <CampoDasParadas id={`${id}-paradas`} paradas={p.paradas} onGravar={(paradas) => onMudar(p.id, { paradas })} />
      <Deslizador
        id={`${id}-tempo`}
        rotulo="Tempo da viagem"
        valor={p.segundos}
        min={SEGUNDOS_DA_PLATAFORMA.min}
        max={SEGUNDOS_DA_PLATAFORMA.max}
        texto={`${p.segundos} s`}
        onChange={(segundos) => onMudar(p.id, { segundos }, juntar('tempo'))}
      />
      <Deslizador
        id={`${id}-largura`}
        rotulo="Largura"
        valor={casas(p.largura)}
        min={LADO_DA_PLATAFORMA_CASAS.min}
        max={LADO_DA_PLATAFORMA_CASAS.max}
        texto={`${casas(p.largura)} casas`}
        onChange={(n) => onMudar(p.id, { largura: n * grid }, juntar('largura'))}
      />
      <Deslizador
        id={`${id}-altura`}
        rotulo="Altura"
        valor={casas(p.altura)}
        min={LADO_DA_PLATAFORMA_CASAS.min}
        max={LADO_DA_PLATAFORMA_CASAS.max}
        texto={`${casas(p.altura)} casas`}
        onChange={(n) => onMudar(p.id, { altura: n * grid }, juntar('altura'))}
      />
      <div className="lb-field">
        <span className="lb-label">Posição</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
          <button type="button" className="lb-btn" aria-label="Mover a plataforma uma casa para a esquerda" onClick={() => mover(-1, 0)}>
            ←
          </button>
          <button type="button" className="lb-btn" aria-label="Mover a plataforma uma casa para cima" onClick={() => mover(0, -1)}>
            ↑
          </button>
          <button type="button" className="lb-btn" aria-label="Mover a plataforma uma casa para baixo" onClick={() => mover(0, 1)}>
            ↓
          </button>
          <button type="button" className="lb-btn" aria-label="Mover a plataforma uma casa para a direita" onClick={() => mover(1, 0)}>
            →
          </button>
        </div>
      </div>
      <div className="lb-field">
        <label className="lb-label" htmlFor={`${id}-aparencia`}>
          Aparência
        </label>
        <select id={`${id}-aparencia`} className="lb-input" value={p.aparencia} onChange={(event) => {
          const escolhida = APARENCIAS_DA_PLATAFORMA.find((a) => a === event.target.value)
          if (escolhida !== undefined) onMudar(p.id, { aparencia: escolhida })
        }}>
          {APARENCIAS_DA_PLATAFORMA.map((a) => (
            <option key={a} value={a}>
              {NOME_DA_APARENCIA[a]}
            </option>
          ))}
        </select>
      </div>
      <Toggle label="Jogadores usam" checked={p.jogadorChama === true} describedBy={`${id}-uso`} onChange={(jogadorChama) => onMudar(p.id, { jogadorChama })} />
      <p className="lb-field__hint" id={`${id}-uso`}>
        Encostado nela, o jogador chama e escolhe o andar.
      </p>
      <Toggle label="Oculta para jogadores" checked={p.secret === true} onChange={(secret) => onMudar(p.id, { secret })} />
      <button type="button" className="lb-btn lb-btn--block lb-btn--danger" title="Apaga a plataforma (Ctrl+Z devolve)." onClick={() => onTirar(p.id)}>
        Tirar a plataforma
      </button>
    </section>
  )
}

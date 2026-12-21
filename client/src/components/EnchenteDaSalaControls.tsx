import { useEffect, useId, useState } from 'react'
import { CORES_DA_AGUA, corProntaDaLavaPelaCor, liquidoDa } from '../lib/agua/dados'
import { andando, limiarBarraDa, msParaOAlvo, NIVEL_MAXIMO, nivelNoInstante, segundosValidos, SEGUNDOS_DA_ENCHENTE, subidaDaEnchente } from '../lib/agua/enchente'
import type { CorPronta } from '../stores/ferramentaDaAgua'
import type { MudancaDaEnchente } from '../stores/mapa/fatiaDaEnchente'
import type { Agua, CorProntaDaAgua } from '../types/map'
import { SeletorDeCor } from './AguaControls'

export interface EnchenteDaSalaControlsProps {
  aguas: readonly Agua[] | undefined
  salaId: string
  onPor: () => void
  onMudar: (aguaId: string, mudanca: MudancaDaEnchente, juntar: string) => void
  /** A cor do lago da sala (a pronta ou a livre; `corPronta` ausente = cor livre). `juntar`: o seletor de cor livre vira um passo só do desfazer. */
  onCor: (aguaId: string, cor: string, corPronta: CorProntaDaAgua | undefined, juntar: string) => void
  onComecar: (aguaId: string) => void
  onPausar: (aguaId: string) => void
  onEsvaziar: (aguaId: string) => void
  onTirar: (aguaId: string) => void
}

/** O painel relê o nível 4 vezes por segundo só enquanto a água anda. */
const RELER_MS = 250
/** O passo dos deslizantes: o tempo (s) e os níveis (até onde, o limiar). */
const PASSO_DO_TEMPO_S = 10
const PASSO_DO_NIVEL = 5

function textoDoTempo(segundos: number): string {
  const s = Math.round(segundos)
  if (s < 60) return `${s} s`
  const min = Math.floor(s / 60)
  const resto = s % 60
  return resto === 0 ? `${min} min` : `${min} min ${resto} s`
}

interface DeslizadorProps {
  id: string
  rotulo: string
  valor: number
  min: number
  max: number
  passo: number
  texto: string
  onChange: (valor: number) => void
}

function Deslizador({ id, rotulo, valor, min, max, passo, texto, onChange }: DeslizadorProps) {
  return (
    <div className="lb-field">
      <div className="lb-section__row">
        <label className="lb-label" htmlFor={id}>
          {rotulo}
        </label>
        <span className="lb-num">{texto}</span>
      </div>
      <input id={id} className="lb-range" type="range" min={min} max={max} step={passo} value={valor} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  )
}

/**
 * A SALA QUE INUNDA (6a, 15/12/2026, `lib/agua/enchente.ts`): o bloco "Água sobe" do painel da Sala. Sem água: o
 * botão que põe o lago no contorno da sala, seco. Com água: o tempo, até onde e o limiar que barra; Começar, Pausar,
 * Esvaziar e Tirar a água.
 */
export function EnchenteDaSalaControls({ aguas, salaId, onPor, onMudar, onCor, onComecar, onPausar, onEsvaziar, onTirar }: EnchenteDaSalaControlsProps) {
  const id = useId()
  const agua = (aguas ?? []).find((a) => a.enchente?.sala === salaId)
  const enchente = agua?.enchente
  const [agora, setAgora] = useState(() => Date.now())
  const subida = enchente === undefined ? null : subidaDaEnchente(enchente)
  const anda = subida !== null && andando(subida, Date.now())

  useEffect(() => {
    if (!anda) return
    const relogio = setInterval(() => setAgora(Date.now()), RELER_MS)
    return () => clearInterval(relogio)
  }, [anda])

  if (agua === undefined || enchente === undefined || subida === null) {
    return (
      <section className="lb-section" aria-label="Água sobe">
        <h2 className="lb-eyebrow">Água sobe</h2>
        <p className="lb-field__hint">A sala enche aos poucos, do ralo para as beiras. Acima do limiar, a água barra a passagem dos jogadores.</p>
        <button type="button" className="lb-btn lb-btn--block" onClick={onPor}>
          Água sobe
        </button>
      </section>
    )
  }

  const nivel = Math.round(nivelNoInstante(subida, Math.max(agora, Date.now())))
  const limiar = limiarBarraDa(enchente)
  const falta = Math.ceil(msParaOAlvo(subida, Date.now()) / 1000)
  let situacao: string
  if (!anda) situacao = nivel <= 0 ? 'Seca, parada.' : `Parada em ${nivel}%.`
  else if (enchente.esvaziando === true) situacao = `Esvaziando: ${nivel}%, falta ${textoDoTempo(falta)}.`
  else situacao = `Subindo: ${nivel}%, falta ${textoDoTempo(falta)}.`
  const juntar = (campo: string): string => `enchente:${agua.id}:${campo}`
  // Como na água escolhida (`AguaControls`): a lava guarda só a cor (o arquivo não conhece as cores prontas dela).
  const liquido = liquidoDa(agua)
  const lava = liquido === 'lava'
  const trocarCor = (cor: string, corPronta: CorPronta | null): void => {
    const pronta = lava || corPronta === null ? undefined : CORES_DA_AGUA.find((c) => c.id === corPronta)?.id
    onCor(agua.id, cor, pronta, juntar('cor'))
  }

  return (
    <section className="lb-section" aria-label="Água sobe">
      <h2 className="lb-eyebrow">Água sobe</h2>
      <p className="lb-label" role="status" aria-live="polite" data-nivel={nivel}>
        {situacao}
      </p>
      <meter style={{ width: '100%' }} min={0} max={100} low={limiar} optimum={0} value={nivel} aria-label="Nível da água">
        {nivel}%
      </meter>
      <p className="lb-field__hint">{nivel >= limiar ? 'A água barra a passagem.' : `Barra a passagem a partir de ${limiar}%.`}</p>
      <Deslizador
        id={`${id}-tempo`}
        rotulo="Tempo para subir"
        valor={segundosValidos(enchente.segundos)}
        min={SEGUNDOS_DA_ENCHENTE.min}
        max={SEGUNDOS_DA_ENCHENTE.max}
        passo={PASSO_DO_TEMPO_S}
        texto={textoDoTempo(enchente.segundos)}
        onChange={(segundos) => onMudar(agua.id, { segundos }, juntar('segundos'))}
      />
      <Deslizador
        id={`${id}-ate`}
        rotulo="Até onde"
        valor={enchente.ate}
        min={0}
        max={NIVEL_MAXIMO}
        passo={PASSO_DO_NIVEL}
        texto={`${enchente.ate}%`}
        onChange={(ate) => onMudar(agua.id, { ate }, juntar('ate'))}
      />
      <Deslizador
        id={`${id}-barra`}
        rotulo="Barra a passagem a partir de"
        valor={limiar}
        min={0}
        max={NIVEL_MAXIMO}
        passo={PASSO_DO_NIVEL}
        texto={`${limiar}%`}
        onChange={(limiarBarra) => onMudar(agua.id, { limiarBarra }, juntar('barra'))}
      />
      <SeletorDeCor id={`${id}-cor`} liquido={liquido} cor={agua.cor} corPronta={lava ? corProntaDaLavaPelaCor(agua.cor) : (agua.corPronta ?? null)} onChange={trocarCor} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
        <button type="button" className="lb-btn" disabled={anda && enchente.esvaziando !== true} onClick={() => onComecar(agua.id)}>
          Começar
        </button>
        <button type="button" className="lb-btn" disabled={!anda} onClick={() => onPausar(agua.id)}>
          Pausar
        </button>
        <button
          type="button"
          className="lb-btn"
          disabled={nivel <= 0 && !anda}
          title="Baixa a água até secar, no mesmo tempo da subida. A sala continua pronta para encher de novo."
          onClick={() => onEsvaziar(agua.id)}
        >
          Esvaziar
        </button>
      </div>
      <p className="lb-field__hint">Esvaziar baixa a água aos poucos e a sala continua pronta para encher. Tirar a água apaga o lago da sala na hora.</p>
      <button
        type="button"
        className="lb-btn lb-btn--block lb-btn--danger"
        title="Apaga o lago desta sala na hora (Ctrl+Z devolve). Para baixar a água no tempo, use Esvaziar."
        onClick={() => onTirar(agua.id)}
      >
        Tirar a água da sala
      </button>
    </section>
  )
}

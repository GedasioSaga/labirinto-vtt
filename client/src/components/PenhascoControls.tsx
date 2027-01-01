import type { AlturaDoPenhasco, ModoDoPenhasco } from '../types/map'
import type { LarguraDoPenhasco } from '../lib/penhasco'
import { relevoLigado } from '../lib/relevo'
import { isContinente } from '../lib/marcadorDeContinente'
import { mapaDoPiso } from '../lib/pisos'
import { DICA_DO_PENHASCO_FORA_DO_CONTINENTE } from './labels'
import { BotaoEscolherMancha, DICA_DO_ESCOLHER } from './manchas/BotaoEscolherMancha'
import { useManchaEscolhida } from '../stores/manchaEscolhida'
import { useMapStore } from '../stores/mapStore'

const MODOS: Array<{ modo: ModoDoPenhasco; rotulo: string }> = [
  { modo: 'riscar', rotulo: 'Riscar' },
  { modo: 'apagar', rotulo: 'Apagar' },
]

export const LARGURAS_DO_PENHASCO: Array<{ largura: LarguraDoPenhasco; rotulo: string }> = [
  { largura: 'fina', rotulo: 'Fino' },
  { largura: 'media', rotulo: 'Médio' },
  { largura: 'larga', rotulo: 'Largo' },
]

export const ALTURAS_DO_PENHASCO: Array<{ altura: AlturaDoPenhasco; rotulo: string }> = [
  { altura: 'baixo', rotulo: 'Baixo' },
  { altura: 'medio', rotulo: 'Médio' },
  { altura: 'alto', rotulo: 'Alto' },
]

/**
 * Painel do Penhasco (`lib/penhasco.ts`): o que o PRÓXIMO risco faz, a largura
 * do pincel e a altura da parede, no mesmo segmentado do Pincel de revelar
 * (`ConcealBrushControls`).
 * "Apagar" existe além do Alt pelo mesmo motivo de lá: Alt segurado durante um
 * arrasto não é gesto que todo mundo descobre.
 *
 * Lê e escreve a store direto (como `EndireitarControl`): são preferências da
 * ferramenta e a chave do relevo da cena aberta, sem nada para o App repassar.
 * Com o relevo desligado o penhasco não aparece, e o painel diz isso com o
 * botão que resolve, em vez de o risco sumir calado.
 */
export function PenhascoControls() {
  const modo = useMapStore((s) => s.penhascoModo)
  const setModo = useMapStore((s) => s.setPenhascoModo)
  const escolhendo = useManchaEscolhida((s) => s.escolhendo)
  const largura = useMapStore((s) => s.penhascoLargura)
  const setLargura = useMapStore((s) => s.setPenhascoLargura)
  const altura = useMapStore((s) => s.penhascoAltura)
  const setAltura = useMapStore((s) => s.setPenhascoAltura)
  const comRelevo = useMapStore((s) => relevoLigado(s.map))
  const continente = useMapStore((s) => isContinente(s.map))
  // PISOS: "apagar todos" só alcança o piso em edição; o botão aparece pelo mesmo recorte.
  const temPenhasco = useMapStore((s) => (mapaDoPiso(s.map, s.pisoAtivo).penhascos?.length ?? 0) > 0)
  const setRelevo = useMapStore((s) => s.setRelevo)
  const apagarTodos = useMapStore((s) => s.apagarTodosOsPenhascos)

  return (
    <section className="lb-section">
      <h2 className="lb-eyebrow">Ao riscar</h2>
      <div className="lb-seg" role="radiogroup" aria-label="Ao riscar">
        <BotaoEscolherMancha />
        {MODOS.map((opcao) => (
          <button
            key={opcao.modo}
            type="button"
            role="radio"
            aria-checked={!escolhendo && modo === opcao.modo}
            className="lb-seg__option"
            onClick={() => {
              useManchaEscolhida.setState({ escolhendo: false })
              setModo(opcao.modo)
            }}
          >
            {opcao.rotulo}
          </button>
        ))}
      </div>
      <p className="lb-field__hint">
        {escolhendo
          ? DICA_DO_ESCOLHER
          : modo === 'apagar'
          ? 'Arraste sobre o penhasco para tirar o trecho. Segure Alt para riscar.'
          : continente
            ? 'Risque por cima da costa: a parede nasce na beira entre a terra e o mar, descendo para a água. Segure Alt para apagar.'
            : DICA_DO_PENHASCO_FORA_DO_CONTINENTE}
      </p>
      <h2 className="lb-eyebrow">Largura do pincel</h2>
      <div className="lb-seg" role="radiogroup" aria-label="Largura do pincel">
        {LARGURAS_DO_PENHASCO.map((opcao) => (
          <button
            key={opcao.largura}
            type="button"
            role="radio"
            aria-checked={largura === opcao.largura}
            className="lb-seg__option"
            onClick={() => setLargura(opcao.largura)}
          >
            {opcao.rotulo}
          </button>
        ))}
      </div>
      <h2 className="lb-eyebrow">Altura do penhasco</h2>
      <div className="lb-seg" role="radiogroup" aria-label="Altura do penhasco">
        {ALTURAS_DO_PENHASCO.map((opcao) => (
          <button
            key={opcao.altura}
            type="button"
            role="radio"
            aria-checked={altura === opcao.altura}
            className="lb-seg__option"
            onClick={() => setAltura(opcao.altura)}
          >
            {opcao.rotulo}
          </button>
        ))}
      </div>
      {/* A altura fica no risco: trocar aqui não mexe no que já está no mapa, e o mestre precisa saber como mudar um trecho. */}
      <p className="lb-field__hint">Vale para os próximos riscos. Para mudar um risco que já está no mapa, clique nele com Escolher e depois em Trocar.</p>
      {!comRelevo && (
        <>
          <p className="lb-field__hint">O penhasco faz parte do relevo, que está desligado nesta cena.</p>
          <button type="button" className="lb-btn lb-btn--compact" onClick={() => setRelevo(true)}>
            Ligar o relevo
          </button>
        </>
      )}
      {temPenhasco && (
        <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={apagarTodos}>
          Apagar todos os penhascos
        </button>
      )}
    </section>
  )
}

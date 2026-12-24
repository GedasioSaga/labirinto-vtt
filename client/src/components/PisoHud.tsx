import { useLayoutEffect, useRef } from 'react'
import { PISO_MAX, PISO_MIN, alturaDoPiso, nomeDoPiso } from '../lib/pisos'
import { TEMAS_DO_AMBIENTE, corEForcaDoTema, temaDoPiso } from '../lib/temasDoAmbiente'
import { NOME_DA_ALTURA } from '../lib/terrenoAlto'
import { type ModoDoAndarDeBaixo, ehModoDoAndarDeBaixo, useAndarDeBaixoNoEditor } from '../stores/andarDeBaixoNoEditorStore'
import { useMapStore } from '../stores/mapStore'
import type { AlturaDoPiso, IdDoTema } from '../types/map'
import './PisoHud.css'

export interface PisoHudProps {
  /** O piso que o editor mostra e em que ele constrói (0 = térreo). */
  piso: number
  /**
   * O andar da própria cena, o que a escada deu a ela no nome (`andarDoNome` em `lib/stairTravel.ts`: −1 na
   * "Casa – subsolo 1"). Só os nomes somam: o piso 0 dela se chama 1º subsolo. Ausente = 0, a cena comum.
   */
  andarDaCena?: number
  onPisoChange: (piso: number) => void
}

/** "Térreo", "1º piso": o nome do piso com a inicial maiúscula, para o rótulo solto no canto. */
function rotuloDoPiso(nome: string): string {
  return nome.charAt(0).toUpperCase() + nome.slice(1)
}

const ALTURAS: readonly AlturaDoPiso[] = ['baixa', 'media', 'alta']
/** O que cada altura faz com o piso de baixo, na dica do botão. */
const EFEITO_NA_DICA: Readonly<Record<AlturaDoPiso, string>> = { baixa: 'pouco borrado', media: 'borrado', alta: 'bem borrado e escuro' }

/**
 * TERRENO ALTO — a "Altura" do piso em edição sobre o de baixo: quanto mais
 * alto, mais borrado e escuro o piso de baixo aparece (no editor e para quem
 * está em cima). Lê e grava a cena aberta direto na store, com desfazer, sem
 * passar pelo App; o térreo não tem a escolha (não há o que ver embaixo).
 */
function AlturaDoPisoHud({ piso, andarDaCena }: { piso: number; andarDaCena: number }) {
  const altura = useMapStore((state) => alturaDoPiso(state.map, piso))
  return (
    <div className="lb-seg lb-pisohud__altura" role="radiogroup" aria-label={`Altura do ${nomeDoPiso(piso + andarDaCena)}`}>
      <span className="lb-pisohud__rotulo" aria-hidden="true">
        Altura
      </span>
      {ALTURAS.map((opcao) => (
        <button
          key={opcao}
          type="button"
          role="radio"
          aria-checked={altura === opcao}
          className="lb-seg__option lb-pisohud__opcao"
          title={`${NOME_DA_ALTURA[opcao]}: o ${nomeDoPiso(piso - 1 + andarDaCena)} embaixo fica ${EFEITO_NA_DICA[opcao]}`}
          onClick={() => useMapStore.getState().definirAlturaDoPiso(piso, opcao)}
        >
          {NOME_DA_ALTURA[opcao]}
        </button>
      ))}
    </div>
  )
}

function ehIdDoTema(valor: string): valor is IdDoTema {
  return TEMAS_DO_AMBIENTE.some((tema) => tema.id === valor)
}

/**
 * TEMA DO AMBIENTE do piso em edição: o MESMO de Configurar > Ambiente (pedido
 * do dono de 07/12/2026, "se um muda o outro muda"). Mostra o tema que vale no
 * piso (`temaDoPiso`) e grava pelo mesmo caminho do painel
 * (`definirTemaDoAndar`); a cor e a força ficam no painel. Normal aqui = este
 * piso sem tema. O antigo "Do mapa (X)" saiu: o piso que seguia o mapa mostra
 * o tema do mapa, que é o que vale nele, e "Usar em todos os andares" (no
 * painel) é quem volta todos ao mesmo. A bolinha mostra a cor que vale no
 * piso. Lê e grava a cena aberta direto na store, com desfazer, como a Altura.
 */
function TemaDoPisoHud({ piso, andarDaCena }: { piso: number; andarDaCena: number }) {
  const vale = useMapStore((state) => temaDoPiso(state.map, piso))
  const escolhido = vale?.id ?? 'normal'
  const cor = vale === undefined || escolhido === 'normal' ? null : corEForcaDoTema(vale).cor
  const escolher = (valor: string) => {
    if (ehIdDoTema(valor)) useMapStore.getState().definirTemaDoAndar(piso, { id: valor })
  }
  return (
    <label className="lb-pisohud__tema" title={`Tema do ${nomeDoPiso(piso + andarDaCena)}: a cor da luz neste andar, a mesma de Configurar > Ambiente (lá, com a cor e a força).`}>
      <span className="lb-pisohud__rotulo">Tema</span>
      <span className={`lb-pisohud__amostra${cor === null ? ' lb-pisohud__amostra--sem' : ''}`} style={cor === null ? undefined : { background: cor }} aria-hidden="true" />
      <select className="lb-pisohud__escolha" value={escolhido} aria-label={`Tema do ${nomeDoPiso(piso + andarDaCena)}`} onChange={(event) => escolher(event.target.value)}>
        {TEMAS_DO_AMBIENTE.map((tema) => (
          <option key={tema.id} value={tema.id}>
            {tema.rotulo}
          </option>
        ))}
      </select>
    </label>
  )
}

const MODOS: readonly { id: ModoDoAndarDeBaixo; rotulo: string }[] = [
  { id: 'borrado', rotulo: 'Borrado' },
  { id: 'nitido', rotulo: 'Nítido' },
  { id: 'oculto', rotulo: 'Não ver' },
]

/**
 * COMO VER O ANDAR DE BAIXO enquanto se edita este (23/12/2026): Borrado (o de sempre), Nítido ou Não ver. É do
 * computador do mestre, não do mapa: não entra no arquivo nem no desfazer, e a tela dos jogadores não muda.
 */
function AndarDeBaixoHud({ piso, andarDaCena }: { piso: number; andarDaCena: number }) {
  const modo = useAndarDeBaixoNoEditor((state) => state.modo)
  const escolher = (valor: string) => {
    if (ehModoDoAndarDeBaixo(valor)) useAndarDeBaixoNoEditor.getState().definir(valor)
  }
  return (
    <label className="lb-pisohud__tema" title={`Como você vê o ${nomeDoPiso(piso - 1 + andarDaCena)} por baixo enquanto edita este andar. Vale só neste computador; os jogadores não percebem.`}>
      <span className="lb-pisohud__rotulo">Embaixo</span>
      <select className="lb-pisohud__escolha" value={modo} aria-label="Ver o andar de baixo" onChange={(event) => escolher(event.target.value)}>
        {MODOS.map(({ id, rotulo }) => (
          <option key={id} value={id}>
            {rotulo}
          </option>
        ))}
      </select>
    </label>
  )
}

/**
 * A largura do HUD no `.lb-editor` onde ele mora (`--lb-pisohud-largura`),
 * enquanto ele está no mapa: os avisos dos NPCs, no mesmo pé do mapa, param
 * antes dele (AvisoDaRotina.css). Medida, porque muda com a Altura (do 1º
 * piso para cima) e com o nome do piso. Antes da pintura, para o aviso não
 * passar um quadro por cima.
 */
function usePublicarLargura() {
  const ref = useRef<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    const hud = ref.current
    const editor = hud?.parentElement ?? null
    if (hud === null || editor === null || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => editor.style.setProperty('--lb-pisohud-largura', `${hud.offsetWidth}px`))
    observer.observe(hud)
    return () => {
      observer.disconnect()
      editor.style.removeProperty('--lb-pisohud-largura')
    }
  }, [])
  return ref
}

/**
 * PISOS NA MESMA CENA — o piso em edição, no canto do canvas, acima do zoom.
 * O editor desenha e mira só este piso, e tudo que o mestre cria nasce nele;
 * os botões sobem e descem um piso (o de cima pode estar vazio: é assim que
 * um piso novo começa). Do 1º piso para cima, a "Altura" dele e como ver o
 * andar de baixo ficam ao lado;
 * em todo piso, o "Tema" da luz dele (17/11/2026).
 * Plano em `docs/planos/pisos-na-mesma-cena.md`.
 */
export function PisoHud({ piso, andarDaCena = 0, onPisoChange }: PisoHudProps) {
  const ref = usePublicarLargura()
  const acima = piso + 1
  const abaixo = piso - 1
  // O dado anda pelo piso da cena; só o nome soma o andar dela (a cena "– subsolo 1" começa no 1º subsolo).
  const nome = (p: number): string => nomeDoPiso(p + andarDaCena)
  return (
    <div ref={ref} className="lb-panel lb-pisohud" role="group" aria-label="Piso em edição">
      <TemaDoPisoHud piso={piso} andarDaCena={andarDaCena} />
      <span className="lb-pisohud__divisa" aria-hidden="true" />
      {piso >= 1 && (
        <>
          <AlturaDoPisoHud piso={piso} andarDaCena={andarDaCena} />
          <AndarDeBaixoHud piso={piso} andarDaCena={andarDaCena} />
          <span className="lb-pisohud__divisa" aria-hidden="true" />
        </>
      )}
      <button
        type="button"
        className="lb-pisohud__step"
        disabled={abaixo < PISO_MIN}
        onClick={() => onPisoChange(abaixo)}
        aria-label={`Editar o ${nome(abaixo)}`}
        title={`Editar o ${nome(abaixo)}`}
      >
        <span aria-hidden="true">▼</span>
      </button>
      <span className="lb-pisohud__value" aria-live="polite">
        {rotuloDoPiso(nome(piso))}
      </span>
      <button
        type="button"
        className="lb-pisohud__step"
        disabled={acima > PISO_MAX}
        onClick={() => onPisoChange(acima)}
        aria-label={`Editar o ${nome(acima)}`}
        title={`Editar o ${nome(acima)}`}
      >
        <span aria-hidden="true">▲</span>
      </button>
    </div>
  )
}

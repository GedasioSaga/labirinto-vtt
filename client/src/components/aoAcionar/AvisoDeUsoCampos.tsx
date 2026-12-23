/**
 * OS CAMPOS DO AVISO DE QUE DÁ PARA USAR (23/12/2026, `regras/avisoDeUso.ts`): a cor, quando aparece e se some depois de
 * usado. Os mesmos na ficha da peça (`AvisoDeUsoDaPeca.tsx`) e na página Cena (`livro/AvisosDeUsoDaCena.tsx`).
 */
import { useId, useRef } from 'react'
import { CASAS_DO_AVISO, COR_DO_AVISO, CORES_DO_AVISO } from '../../regras/avisoDeUso'
import type { AvisoDeUso, DesenhoDoAviso } from '../../types/mapa/avisoDeUso'
import { CampoCor } from '../grimorio/CampoCor'
import { CampoSeg } from '../grimorio/CampoSeg'
import { Toggle } from '../Toggle'
import { NumeroComPassos } from './LinhaDoEfeito'
import '../livro/fichaDoPino.css'
import './aoAcionar.css'
import './avisoDeUso.css'

export const DESENHOS_DO_AVISO: readonly { valor: DesenhoDoAviso; rotulo: string }[] = [
  { valor: 'contorno', rotulo: 'Contorno' },
  { valor: 'seta', rotulo: 'Seta' },
  { valor: 'ambos', rotulo: 'Os dois' },
]

const NOMES_DAS_CORES: readonly string[] = ['Latão claro', 'Brasa', 'Coral', 'Folha', 'Céu', 'Lilás']
const CORES = CORES_DO_AVISO.map((valor, i) => ({ valor, nome: NOMES_DAS_CORES[i] }))

const TEXTOS = {
  cor: 'Cor do aviso',
  outraCor: 'Outra cor…',
  quando: 'Quando aparece',
  sempre: 'Sempre à vista',
  dePerto: 'Só de perto',
  distancia: 'A até',
  sobreDePerto: 'Aparece só para o jogador que tem uma ficha a essa distância.',
  sobreSempre: 'Aparece para todo jogador que vê o objeto.',
  some: 'Some depois de usado',
  sobreSome: 'O aviso sai quando um jogador usa. O seu “Acionar agora” não conta.',
} as const

const casasNoTexto = (n: number): string => `${n} ${n === 1 ? 'casa' : 'casas'}`

export interface AvisoDeUsoCamposProps {
  aviso: AvisoDeUso
  /** `juntar`: mudanças seguidas com a mesma chave são um Ctrl+Z só. */
  mudar: (aviso: AvisoDeUso, juntar?: string) => void
  /** De quem é o aviso (o id da peça, ou "cena"), para a chave do Ctrl+Z. */
  dono: string
}

export function AvisoDeUsoCampos({ aviso, mudar, dono }: AvisoDeUsoCamposProps) {
  const ids = useId()
  // Cada abertura do seletor de cor é um Ctrl+Z: o arrasto dentro dele manda dezenas de cores.
  const abertura = useRef(0)
  const cor = aviso.cor ?? COR_DO_AVISO
  const outra = !CORES_DO_AVISO.includes(cor)
  const comCor = (nova: string | undefined, juntar?: string) => {
    const { cor: _antes, ...resto } = aviso
    mudar(nova === undefined || nova === COR_DO_AVISO ? resto : { ...resto, cor: nova }, juntar)
  }
  const comPerto = (perto: number | undefined, juntar?: string) => {
    const { perto: _antes, ...resto } = aviso
    mudar(perto === undefined ? resto : { ...resto, perto }, juntar)
  }
  const comSome = (some: boolean) => {
    const { someDepois: _antes, ...resto } = aviso
    mudar(some ? { ...resto, someDepois: true } : resto)
  }
  return (
    <>
      <CampoCor
        rotulo={TEXTOS.cor}
        opcoes={CORES}
        valor={cor}
        onChange={(nova) => comCor(nova)}
        extra={
          <input
            type="color"
            className={outra ? 'gr-cor lb-pin-outra-cor lb-pin-outra-cor--marcada' : 'gr-cor lb-pin-outra-cor'}
            aria-label={TEXTOS.outraCor}
            title={TEXTOS.outraCor}
            value={cor}
            onClick={() => (abertura.current += 1)}
            onChange={(evento) => comCor(evento.currentTarget.value, `aviso-de-uso-cor:${dono}:${abertura.current}`)}
          />
        }
      />
      <div className="lb-field">
        <CampoSeg
          rotulo={TEXTOS.quando}
          opcoes={[
            { valor: 'sempre', rotulo: TEXTOS.sempre },
            { valor: 'perto', rotulo: TEXTOS.dePerto },
          ]}
          valor={aviso.perto === undefined ? 'sempre' : 'perto'}
          onChange={(quando) => comPerto(quando === 'perto' ? CASAS_DO_AVISO.padrao : undefined)}
        />
        {aviso.perto !== undefined && (
          <div className="lb-ao-acionar__linha">
            <span className="lb-label">{TEXTOS.distancia}</span>
            <NumeroComPassos rotulo={TEXTOS.distancia} valor={aviso.perto} faixa={CASAS_DO_AVISO} passo={1} mostrar={casasNoTexto} onChange={(perto) => comPerto(perto, `aviso-de-uso-perto:${dono}`)} />
          </div>
        )}
        <p className="lb-field__hint">{aviso.perto === undefined ? TEXTOS.sobreSempre : TEXTOS.sobreDePerto}</p>
      </div>
      <div className="lb-field">
        <Toggle label={TEXTOS.some} checked={aviso.someDepois === true} describedBy={`${ids}-some`} onChange={comSome} />
        <p className="lb-field__hint" id={`${ids}-some`}>
          {TEXTOS.sobreSome}
        </p>
      </div>
    </>
  )
}

import type { ReactNode } from 'react'
import { MATERIAIS } from '../../regras/relevo/medidas'
import { TINTA_DO_MATERIAL } from '../../texturas/relevo/medidas'
import type { BeiraDoRelevo, MaterialDoRelevo } from '../../types/mapa/relevo'
import { emHex } from '../caverna/corDaCaverna'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'

const NOMES_DOS_MATERIAIS: Readonly<Record<MaterialDoRelevo, string>> = { grama: 'Grama', terra: 'Terra', pedra: 'Pedra', areia: 'Areia', neve: 'Neve', vulcanica: 'Vulcão', gelo: 'Gelo' }
const BEIRAS = [{ valor: 'rochosa', nome: 'Rochosa' }, { valor: 'aPique', nome: 'A pique' }, { valor: 'emDegraus', nome: 'Em degraus' }] as const

/** Escolhas de texto, uma ao lado da outra. */
export function Opcoes<T extends string>({ rotulo, opcoes, valor, aoEscolher }: { readonly rotulo: string; readonly opcoes: readonly { readonly valor: T; readonly nome: string }[]; readonly valor: T; readonly aoEscolher: (valor: T) => void }) {
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">{rotulo}</p>
      <GrupoDeEscolha rotulo={rotulo} className="lb-seg" opcaoClassName="lb-seg__option" opcoes={opcoes} valor={valor} aoEscolher={aoEscolher} />
    </div>
  )
}

export const Beira = ({ valor, aoEscolher }: { readonly valor: BeiraDoRelevo; readonly aoEscolher: (beira: BeiraDoRelevo) => void }) => <Opcoes rotulo="Beira" opcoes={BEIRAS} valor={valor} aoEscolher={aoEscolher} />

/** O material, em amostras. `semNenhum` é o nome da primeira opção, a que não escolhe: `undefined`. */
export function Material({ rotulo = 'Material', semNenhum, valor, aoEscolher, children }: {
  readonly rotulo?: string
  readonly semNenhum: string
  readonly valor: MaterialDoRelevo | undefined
  readonly aoEscolher: (material: MaterialDoRelevo | undefined) => void
  readonly children?: ReactNode
}) {
  const opcoes = [{ valor: 'nenhum' as const, nome: semNenhum }, ...MATERIAIS.map((m) => ({ valor: m, nome: NOMES_DOS_MATERIAIS[m] }))] // `as const`: a união dos valores da escolha, sem ele seria string
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">
        {rotulo}
        <output>{valor === undefined ? semNenhum : NOMES_DOS_MATERIAIS[valor]}</output>
      </p>
      <GrupoDeEscolha<MaterialDoRelevo | 'nenhum'>
        rotulo={rotulo}
        className="lb-relevo-materiais"
        opcaoClassName="lb-relevo-material"
        opcoes={opcoes}
        valor={valor ?? 'nenhum'}
        aoEscolher={(m) => aoEscolher(m === 'nenhum' ? undefined : m)}
        desenhar={(m) => <span className="lb-relevo-amostra" style={m === 'nenhum' ? undefined : { background: emHex(TINTA_DO_MATERIAL[m]) }} />}
      />
      {children}
    </div>
  )
}

export function Chave({ ligada, aoMudar, dica, children }: { readonly ligada: boolean; readonly aoMudar: (ligada: boolean) => void; readonly dica: string; readonly children: string }) {
  return (
    <div className="lb-field">
      <label className="lb-switch">
        <span>{children}</span>
        <span className="lb-switch__track">
          <input className="lb-switch__input" type="checkbox" checked={ligada} onChange={(evento) => aoMudar(evento.target.checked)} />
        </span>
      </label>
      <p className="lb-field__hint">{dica}</p>
    </div>
  )
}

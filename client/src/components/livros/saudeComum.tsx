import { ABA_DAS_TECNICAS } from '../../lib/batalha/leituraDaFicha'
import { ROTULO_DO_ESTADO, type CampoDaSaude, type EstadoDaLeitura, type LeituraDoCampo } from '../../lib/livros/saude'
import { abaDoSistema, type SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { IconeDoMundo } from './icones'

/**
 * Peças da Saúde da ficha que a lista de um a um (`PaginaSaude`) e o "Corrigir
 * em lote" mostram iguais: o selo do estado, a releitura e o nome dos outros
 * campos que a correção muda.
 */

function IconeDoEstado({ estado }: { estado: EstadoDaLeitura }) {
  if (estado === 'aMao') return <IconeDoMundo nome="nota" />
  return <IconeDoMundo nome={estado === 'lido' ? 'ok' : estado === 'naHora' ? 'relogio' : 'nao'} />
}

export function SeloDoEstado({ estado }: { estado: EstadoDaLeitura }) {
  return (
    <span className={`mu-status mu-status--${estado}`}>
      <IconeDoEstado estado={estado} />
      {ROTULO_DO_ESTADO[estado]}
    </span>
  )
}

/** Os nomes (como o sistema os escreve) dos campos que a correção muda além do medido: "Efeito", "Descrição". */
export function outrosCampos(campos: Readonly<Record<string, string>>, campoId: string, sistema: SistemaDeRpg): string[] {
  const aba = abaDoSistema(sistema, ABA_DAS_TECNICAS)
  return Object.keys(campos)
    .filter((id) => id !== campoId)
    .map((id) => aba?.campos.find((campo) => campo.id === id)?.rotulo ?? id)
}

/** A releitura do campo com o texto novo, como o protótipo a escreve. */
export function Releitura({ campo, leitura }: { campo: CampoDaSaude; leitura: LeituraDoCampo | null }) {
  if (leitura === null) {
    return (
      <>
        <span className="mu-status mu-status--aMao">
          <IconeDoMundo nome="nota" />
          Vazio
        </span>{' '}
        {campo === 'dano' ? 'Sem dano: a técnica vira suporte.' : 'Sem valor neste campo.'}
      </>
    )
  }
  if (leitura.estado === 'naoLe') {
    return (
      <>
        <SeloDoEstado estado="naoLe" /> Ainda não lê: {leitura.motivo}
      </>
    )
  }
  if (leitura.estado === 'aMao') {
    return (
      <>
        <SeloDoEstado estado="aMao" /> {leitura.motivo}
      </>
    )
  }
  return (
    <>
      <SeloDoEstado estado={leitura.estado} /> O app lê: {leitura.leitura}
      {leitura.estado === 'naHora' && leitura.motivo.length > 0 ? `. ${leitura.motivo}` : ''}
    </>
  )
}

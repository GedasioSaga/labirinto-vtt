/**
 * O SELO NA MIRA (F3): a chave do selo que a técnica sugere (marcada ao abrir), com o nome, os turnos e, no Buff e no
 * Debuff, as linhas "atributo / delta" lidas do Efeito. Saiu de `MiraDoGolpe.tsx` no corte da Fase 3: o estado continua
 * na mira, que passa o que o selo mostra e ouve o que ele muda.
 */

import { NOME_DO_SELO_MAX, TURNOS_DO_SELO_MAX, type SeloDoGolpe } from '../../../lib/batalha/combate'
import { ehNomeDeSelo, textoDoSelo } from '../../../lib/batalha/selos'
import { lerInteiro, type GolpeNaTela } from '../dadosDoMenu'
import { LinhasDeMods, type LinhaDeMod } from '../LinhasDeMods'
import { textoDosTurnos } from './textosDaMira'

export interface SeloDaMiraProps {
  idBase: string
  golpe: Pick<GolpeNaTela, 'reacao' | 'reviver' | 'alvosDeMod'>
  sugerido: SeloDoGolpe
  /** O golpe é Buff: o selo pega em quem for marcado, sem reação. */
  buff: boolean
  comSelo: boolean
  seloNome: string
  seloTurnos: string
  resumoDoSelo: string
  linhasDoSelo: LinhaDeMod[]
  onComSelo: (marcado: boolean) => void
  onNome: (texto: string) => void
  onTurnos: (texto: string) => void
  onLinhas: (linhas: LinhaDeMod[]) => void
}

export function SeloDaMira({ idBase, golpe, sugerido, buff, comSelo, seloNome, seloTurnos, resumoDoSelo, linhasDoSelo, onComSelo, onNome, onTurnos, onLinhas }: SeloDaMiraProps) {
  const alvosDeMod = golpe.alvosDeMod
  return (
    <div className="bt-mira__selo" data-marcado={comSelo ? 'sim' : 'nao'} data-natureza={sugerido.natureza}>
      <label className="bt-chave">
        <input type="checkbox" role="switch" checked={comSelo} onChange={(evento) => onComSelo(evento.target.checked)} />
        <span className="bt-chave__trilho" aria-hidden="true" />
        Selo: {seloNome.trim() || sugerido.nome} · {textoDosTurnos(seloTurnos.trim() === '' ? null : lerInteiro(seloTurnos, TURNOS_DO_SELO_MAX))}
        {resumoDoSelo !== '' && <span className="bt-mira__selo-mods">{resumoDoSelo}</span>}
        {/* L6d (h): o reviver no inimigo caído também não tem reação: o selo pega em quem foi marcado. */}
        <small>{buff || (golpe.reacao === 'nunca' && golpe.reviver === true) ? 'sugerido pela técnica; pega em quem você marcar' : 'sugerido pela técnica; pega só se o golpe acertar'}</small>
      </label>
      {comSelo && (
        <div className="bt-mira__selo-campos">
          <label className="bt-linha-campo">
            <span>Nome</span>
            <input className="bt-num bt-num--texto" maxLength={NOME_DO_SELO_MAX} value={seloNome} aria-invalid={ehNomeDeSelo(seloNome.trim()) ? undefined : true} onChange={(evento) => onNome(evento.target.value)} />
          </label>
          <label className="bt-linha-campo">
            <span>Turnos</span>
            <input className="bt-num" inputMode="numeric" value={seloTurnos} placeholder="até tirar" onChange={(evento) => onTurnos(evento.target.value)} />
            <small className="bt-mira__nota">vazio = até o mestre tirar</small>
          </label>
          {alvosDeMod !== undefined && <LinhasDeMods idBase={`${idBase}-selo`} linhas={linhasDoSelo} alvos={alvosDeMod} dica="lidas do Efeito; confira e ajuste" onMudar={onLinhas} />}
        </div>
      )}
      {!comSelo && <span className="bt-sr">{`Selo ${textoDoSelo(sugerido)} desmarcado: o golpe não põe selo.`}</span>}
    </div>
  )
}

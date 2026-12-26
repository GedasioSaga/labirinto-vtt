import { useEffect, useId, useMemo } from 'react'
import { ehCategoriaDeMunicao } from '../../lib/acervoDeItens'
import { EFEITOS_DO_CANHAO, efeitosMudados, MUNICAO_DO_CANHAO, RECARGA_DO_CANHAO, resolverCanhao, type FormaDoTiro } from '../../regras/canhao'
import { lerOAcervoSeFaltar, useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import type { CanhaoDoObjeto, EfeitoDoCanhao } from '../../types/mapa/objetos'
import { Toggle } from '../Toggle'
import * as R from './rotulosDoCanhao'

/** Ligado, o efeito nunca desce até sumir: quem apaga é o interruptor. */
const FORCA_MINIMA = 0.1

/** Só entra na ficha o efeito que este canhão tem: o aviso é do inimigo, a vista é de quem joga e o jato não estoura. */
function temEfeito(qual: EfeitoDoCanhao, lado: CanhaoDoObjeto['lado'], forma: FormaDoTiro, daJogadora: boolean): boolean {
  if (qual === 'aviso') return lado === 'inimigo'
  if (qual === 'vista') return daJogadora
  return qual !== 'clarao' || forma !== 'jato'
}

/**
 * AS OPÇÕES DO CANHÃO na ficha do objeto (25/12/2026), desligadas de fábrica: a RECARGA, que é do canhão e não de quem o
 * pega, e a MUNIÇÃO, que sai da mochila da jogadora. Desligar tira o campo da peça: o canhão volta a ser como antes. A
 * PAREDE ("Para na parede" e "Arromba porta") e os EFEITOS (som, aviso, fumaça, clarão, coice e a vista que abre) vêm
 * ligados.
 */
export function OpcoesDoCanhao({ canhao, mudar }: { canhao: CanhaoDoObjeto; mudar: (troca: Partial<CanhaoDoObjeto>, arrasto?: string) => void }) {
  const ids = useId()
  const { recarga, efeitos, forma, paraNaParede, arrombaPorta } = resolverCanhao(canhao)
  const mudarEfeito = (qual: EfeitoDoCanhao, forca: number, arrasto?: string) => mudar({ efeitos: efeitosMudados({ ...efeitos, [qual]: forca }) }, arrasto)
  const daJogadora = canhao.lado === 'grupo' && canhao.quem === 'todos'
  return (
    <>
      <div className="lb-field">
        <Toggle label={R.PARA_NA_PAREDE} checked={paraNaParede} describedBy={`${ids}-parede-dica`} onChange={(liga) => mudar({ paraNaParede: liga ? undefined : false })} />
        <p className="lb-field__hint" id={`${ids}-parede-dica`}>
          {forma === 'arco' ? R.DICA_DA_PAREDE_NO_ARCO : R.DICA_DA_PAREDE}
        </p>
      </div>
      {paraNaParede && forma !== 'arco' && (
        <div className="lb-field">
          <Toggle label={R.ARROMBA_PORTA} checked={arrombaPorta} describedBy={`${ids}-porta-dica`} onChange={(liga) => mudar({ arrombaPorta: liga ? undefined : false })} />
          <p className="lb-field__hint" id={`${ids}-porta-dica`}>
            {R.DICA_DA_PORTA}
          </p>
        </div>
      )}
      <div className="lb-field">
        <Toggle label={R.RECARGA} checked={canhao.recarga !== undefined} describedBy={`${ids}-recarga-dica`} onChange={(liga) => mudar({ recarga: liga ? RECARGA_DO_CANHAO.padrao : undefined })} />
        <p className="lb-field__hint" id={`${ids}-recarga-dica`}>
          {R.DICA_DA_RECARGA}
        </p>
        {canhao.recarga !== undefined && (
          <>
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={`${ids}-recarga`}>
                {R.TEMPO_DA_RECARGA}
              </label>
              <span className="lb-num">{R.segundos(recarga)}</span>
            </div>
            <input
              id={`${ids}-recarga`}
              className="lb-range"
              type="range"
              min={RECARGA_DO_CANHAO.min}
              max={RECARGA_DO_CANHAO.max}
              step={1}
              value={recarga}
              aria-valuetext={R.segundos(recarga)}
              onChange={(e) => mudar({ recarga: Number(e.target.value) }, 'recarga')}
            />
          </>
        )}
      </div>
      {daJogadora && (
        <div className="lb-field">
          <Toggle label={R.MUNICAO} checked={canhao.municao !== undefined} describedBy={`${ids}-municao-dica`} onChange={(liga) => mudar({ municao: liga ? MUNICAO_DO_CANHAO.padrao : undefined })} />
          <p className="lb-field__hint" id={`${ids}-municao-dica`}>
            {R.DICA_DA_MUNICAO}
          </p>
          {canhao.municao !== undefined && <CampoDaMunicao nome={canhao.municao} mudar={(municao) => mudar({ municao }, 'municao')} />}
        </div>
      )}
      <div className="lb-field" role="group" aria-labelledby={`${ids}-efeitos`}>
        <span className="lb-label" id={`${ids}-efeitos`}>
          {R.EFEITOS}
        </span>
        {EFEITOS_DO_CANHAO.filter((qual) => temEfeito(qual, canhao.lado, forma, daJogadora)).map((qual) => (
          <div key={qual}>
            <Toggle label={R.EFEITO[qual].nome} checked={efeitos[qual] > 0} describedBy={qual === 'aviso' ? `${ids}-aviso-dica` : undefined} onChange={(liga) => mudarEfeito(qual, liga ? 1 : 0)} />
            {qual === 'aviso' && (
              <p className="lb-field__hint" id={`${ids}-aviso-dica`}>
                {R.DICA_DO_AVISO}
              </p>
            )}
            {efeitos[qual] > 0 && (
              <div className="lb-section__row lb-canhao-ficha__forca">
                <input
                  className="lb-range"
                  type="range"
                  min={FORCA_MINIMA}
                  max={1}
                  step={0.1}
                  value={efeitos[qual]}
                  aria-label={R.EFEITO[qual].forca}
                  aria-valuetext={R.porcento(efeitos[qual])}
                  onChange={(e) => mudarEfeito(qual, Number(e.target.value), qual)}
                />
                <span className="lb-num">{R.porcento(efeitos[qual])}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  )
}

/** O nome do item, com os da pasta Munição do Acervo como sugestão. */
function CampoDaMunicao({ nome, mudar }: { nome: string; mudar: (nome: string) => void }) {
  const ids = useId()
  const itens = useAcervoDeItensStore((s) => s.itens)
  useEffect(lerOAcervoSeFaltar, [])
  const nomes = useMemo(() => [...new Set([MUNICAO_DO_CANHAO.padrao, ...itens.filter((i) => ehCategoriaDeMunicao(i.categoria)).map((i) => i.nome)])], [itens])
  const vazio = nome.trim() === ''
  return (
    <>
      <label className="lb-label" htmlFor={`${ids}-nome`}>
        {R.ITEM_DA_MUNICAO}
      </label>
      <input
        id={`${ids}-nome`}
        className="lb-input"
        type="text"
        value={nome}
        maxLength={MUNICAO_DO_CANHAO.letras}
        list={`${ids}-nomes`}
        aria-describedby={vazio ? `${ids}-falta` : undefined}
        onChange={(e) => mudar(e.target.value)}
      />
      <datalist id={`${ids}-nomes`}>
        {nomes.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      {vazio && (
        <p className="lb-field__hint" id={`${ids}-falta`}>
          {R.SEM_NOME_DA_MUNICAO}
        </p>
      )}
    </>
  )
}

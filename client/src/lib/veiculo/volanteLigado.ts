/**
 * A CHAVE DO VOLANTE (V2 dos veículos, 26/12/2026): `false` apaga a V2 inteira das telas e do fio, e o veículo volta a ser o da
 * V1 (dirige o primeiro a bordo; subir, descer e o mapa de dentro seguem iguais). O que já está gravado no mapa não se perde.
 *
 * Quem a lê: a sessão (`net/sessao/volanteNaSessao.ts`), a conexão da página (`player/conexao/volanteNaConexao.ts`) e as duas
 * telas do mestre (`components/veiculo/QuemDirige.tsx` e `DaquiSePilota.tsx`).
 */
export const VOLANTE_LIGADO: boolean = true

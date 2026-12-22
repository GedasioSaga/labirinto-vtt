# client/src/regras/sombra: as contas das sombras do mapa

Puras e iguais no mestre e na jogadora: sem React, Pixi, rede nem store. Quem pinta é `pixi/sombra/`.

- `leitura.ts`: o campo `MapData.sombras` (tipos em `types/mapa/sombras.ts`), do arquivo, da rede e da tela; o padrão do mapa novo (`SOMBRAS_PADRAO`) e os limites de cada número (`FAIXAS_DA_SOMBRA`).
- `faixaDoPe.ts` (item 1): quanto escurece um ponto a tantas casas do pé (`escuroDoPe`), a beira torta (`parteDaLargura`) e quanto da largura vale para cada peça (`parteDaPeca`). O torto sai da coordenada do MAPA, nunca da peça: é isso que emenda os blocos sem costura e dá a mesma beira nas duas telas.
- `peDoMovel.ts` (item 1): que objeto tem pé no chão, e quanto da sombra fica no que está aceso (`forcaDoPe`: o fogo clareia o chão encostado nele). Tipo novo que pende da parede ou do teto entra em `SEM_PE`; o que é um pedaço de chão mais alto, em `CHAO_QUE_SOBE`.
- `alturas.ts` (item 3): a altura de cada peça para a sombra; 0 = sem sombra.
- `sol.ts` (item 2): a direção e o comprimento da sombra do sol.

Mudou um número de aparência? Tire foto na mata, na taverna e na cripta antes de commitar: o teste só prende a largura, a beira torta e a emenda.

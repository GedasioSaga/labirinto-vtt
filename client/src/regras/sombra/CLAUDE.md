# client/src/regras/sombra: as contas das sombras do mapa

Puras e iguais no mestre e na jogadora: sem React, Pixi, rede nem store. Quem pinta é `pixi/sombra/`.

- `leitura.ts`: o campo `MapData.sombras` (tipos em `types/mapa/sombras.ts`), do arquivo, da rede e da tela; o padrão do mapa novo (`SOMBRAS_PADRAO`) e os limites de cada número (`FAIXAS_DA_SOMBRA`).
- `faixaDoPe.ts` (item 1): quanto escurece um ponto a tantas casas do pé (`escuroDoPe`), a beira torta (`parteDaLargura`) e quanto da largura vale para cada peça (`parteDaPeca`). O torto sai da coordenada do MAPA, nunca da peça: é isso que emenda os blocos sem costura e dá a mesma beira nas duas telas.
- `peDoMovel.ts` (item 1): que objeto tem pé no chão, e quanto da sombra fica no que está aceso (`forcaDoPe`: o fogo clareia o chão encostado nele). Tipo novo que pende da parede ou do teto entra em `SEM_PE`; o que é um pedaço de chão mais alto, em `CHAO_QUE_SOBE`.
- `sol.ts` (item 2): UM sol por cena. `solDaCena(sombras, { periodo, hora })` dá para onde a sombra cai, o comprimento (casas de sombra por casa de altura), o desfoque e a força; `null` = sem sol. "Pela hora": gira 130° do nascer ao pôr, mais comprida perto deles; a lua volta pelo mesmo arco, então nada salta às 18h nem às 6h. Sem hora do calendário, cada período vale uma hora fixa (`HORA_DO_PERIODO`). O ângulo anda de 2 em 2 graus e o comprimento de 0,05 em 0,05: a hora que anda um pouco não repinta o mapa. Quem quer a direção da luz (telhado, janela, peça nova) pergunta aqui ou a `solDaCenaAgora()` de `lib/sombra.ts`; não crie outra direção.
- `projecao.ts` (item 2): do contorno de uma peça aos polígonos da sombra dela no chão. `MAIOR_SOMBRA` é o teto, em casas.
- `alturas.ts` (item 3): a altura de cada peça, em casas; 0 = sem sombra. A do carimbo visto de cima vem da tabela dele e encolhe com o tamanho. A mesma altura decide quem voa por cima (`regras/movimento/alturaDoQueBarra.ts`), salvo a do móvel alto, que o movimento lê de `regras/movimento/moveisAltos.ts` enquanto a tabela completa (item 3) não chega: subir o número aqui mudaria a sombra do mapa antigo.

Mudou um número de aparência? Tire foto na mata, na taverna e na cripta antes de commitar: o teste só prende a largura, a beira torta, a emenda e o andar do sol nas 24 horas (`sol.test.ts`).

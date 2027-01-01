# O peso do terreno: caverna, relevo e vulcão

Roda o editor inteiro (o `PixiCanvas`, a store e os gestos) em node puro, sem navegador nem vitest, e cronometra cada tarefa da página: um movimento do mouse, um quadro, um relógio que vence. Não mede a placa de vídeo nem o worker que pinta; mede o que a página paga para mandar a cena a ele.

```
cd client
node desempenho/terreno/medir.mjs 500                        # tudo junto
node desempenho/terreno/medir.mjs 1000 vazio caverna         # mapa sem Chão: a rocha nasce no mapa todo
node desempenho/terreno/medir.mjs 1000 editar                # a montanha pronta mexida à mão: ponto, giro, pincel, plantas
node desempenho/terreno/medir.mjs 500 relevo --perfil        # e as funções mais caras de cada fase
node desempenho/terreno/medir.mjs 1000 jogadora caverna niveis relevo   # o recorte da mesa e a página dela, passo a passo
TERRENO_FONTE=<outro client/src> node desempenho/terreno/medir.mjs 500   # o mesmo roteiro noutra versão do código
```

Na tela, com a placa de vídeo e os workers de verdade: `desempenho/terreno.spec.ts`, pela fila do navegador.

O guarda que não depende da máquina é `src/pixi/pesoDoTerreno.test.ts`: conta o que cada gesto refaz.

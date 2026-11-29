# Trilhas — como foram feitas

Geradas na **ElevenLabs Music** (`music_v2_5`) com *composition plan*: uma faixa por lugar,
dividida em seções com **número inteiro de compassos** (o modelo respeita a duração exata de cada
seção, então os cortes caem na batida — medido com `ritmo.py`: fase da batida 0 ms em todas).

Cada fase = 1 geração com as seções `[Intro] [Calma] [Build] [Agitada] [Lift] [Acelerada] [continua]`.
As seções de 2 compassos (`descartar: true`) absorvem a transição — o modelo "antecipa" a próxima
seção e esvazia o fim da anterior; recortando só o miolo os loops ficam estáveis.

Fluxo:
1. `node compor.mjs faixas.json bruto/ [id1,id2]` — gera (máx. 2 em paralelo no plano atual).
2. `python3 linha.py bruto/x.mp3 BPM` e `secoes.py` — confere energia e contraste entre seções.
3. `python3 recortar.py faixas.json bruto/ ../../public/musica ../../game/sons/musica.json`
   — escolhe 24 compassos estáveis por seção (hub: A+B = 48), fecha o loop com crossfade do compasso
   seguinte e grava o arquivo "periódico" ([fim][loop][começo]) pra volta não estalar. Gera o musica.json
   com início/duração de cada loop.
4. Stingers (fim de fase, scratch, rebobinar, destrancar): modelo de **efeitos** (`stingers.json`, via
   `../sons/eleven.mjs`), bem mais barato.

Custo real: ~1.500 créditos por faixa de ~3,5 min (música é cara; efeitos são baratos).
BAR e CLUB saíram com pouco contraste entre seções; o contraste vem do filtro/volume por momento em
`game/sons/trilhas.js`. Os planos v2 deles (mais contrastados) estão em faixas.json — é só gerar de novo
quando houver crédito (remova `versao` ou renomeie o arquivo pra `bar.mp3`/`club.mp3`).

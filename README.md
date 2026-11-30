<p align="center">
  <img src="docs/logo.png" alt="Ratel Smith" width="420">
</p>

<p align="center">
  <b>Jogo de plataforma 3D que roda no navegador, feito do zero com o Claude Code, ao vivo, em 5 episódios.</b><br>
  three.js · Rapier · Nuxt 4 · Blender por script · trilha, voz e sons gerados por IA
</p>

<p align="center">
  <a href="https://ratel.unic.page/"><b>▶ Jogar agora</b></a> ·
  <a href="#a-série-no-youtube">Assistir à série</a> ·
  <a href="#rodando-na-sua-máquina">Rodar local</a>
</p>

---

O **Ratel Smith** é um texugo-do-mel (o *ratel*) de capuz verde que atravessa uma cidade neon pulando, girando
e fugindo da polícia. Tem tela inicial em 3D, um hub com 6 portais (um por fase), 10 personagens modelados no
Blender, trilha sonora que muda conforme a fase esquenta, voz própria, conta com login e versão para celular.

Todo o código deste repositório foi escrito com o **Claude Code** durante a série **JOGO COM CLAUDE** do canal
[Edu Sites](https://youtube.com/@eduardosites): cinco lives, de segunda a sexta, do primeiro rabisco ao jogo no ar.
O repositório está aberto para quem quiser estudar como cada parte foi feita.

<p align="center">
  <img src="docs/ratel.png" alt="O Ratel Smith renderizado no Blender" width="300">
</p>

## A série no YouTube

| Ep. | O que foi feito | Assistir |
|---|---|---|
| **1/5** | A ideia, o nome, a identidade visual no Figma, o protótipo cinza jogável (pulo duplo, giro, checkpoint), o hub com 6 portais e o Claude modelando o personagem no Blender | [youtu.be/xOsKZPplMj0](https://youtu.be/xOsKZPplMj0) |
| **2/5** | Tela inicial 3D (o Ratel cai num buraco no chão), hub neon com texturas geradas por IA, logo grafitada na parede, otimização do three.js e vitrine do personagem | [youtu.be/I59Iz0q8pO0](https://youtu.be/I59Iz0q8pO0) |
| **3/5** | Tudo vira componente, voz e efeitos do Ratel (ElevenLabs), trilha adaptativa, a fase 1 (fliperama), contador de moedas e caixas e o elenco de 10 personagens | [youtu.be/781UaDIUino](https://youtu.be/781UaDIUino) |
| **4/5** | Mapa da cidade, menu de pausa, backend com login e banco de dados, HUD com corações, modelos 3D na CDN e o jogo no ar | [youtu.be/tpdM9aMdKJs](https://youtu.be/tpdM9aMdKJs) |
| **5/5** | Polícia perseguindo o Ratel, trânsito, buracos sorteados, a fase 2D no esgoto, fases 2 a 6 e a versão para celular com controles de toque | [youtu.be/uGAVB8n54dg](https://youtu.be/uGAVB8n54dg) |

## Tecnologias

### Jogo (navegador)

| Tecnologia | Para quê |
|---|---|
| [three.js](https://threejs.org) `0.187` | Renderização 3D: cenas, luzes, sombras, materiais, `GLTFLoader` dos personagens, `SkeletonUtils` para clonar personagens com esqueleto |
| Pós-processamento do three.js | `EffectComposer` com `UnrealBloomPass` (o neon), `FXAAPass` e `OutputPass` |
| [Rapier](https://rapier.rs) (`@dimforge/rapier3d-compat`) | Física em WebAssembly: colisão do personagem, plataformas, caixas, passo fixo de 1/60 s |
| Física de mola própria (`game/OssosMola.js`) | Cauda, orelhas e lenço do Ratel balançam com inércia, gravidade, arrasto e colisão com o corpo |
| Web Audio API | Música por compasso com crossfade (`game/Musica.js`), efeitos com variação de tom (`game/Som.js`, `game/SonsPersonagem.js`) |
| Pointer Lock + eventos de toque | Mouse e teclado no computador; joystick e botões virtuais no celular (`game/Controles.js`, `ControlesToque.vue`) |
| Canvas 2D | Texturas procedurais (quadriculado, neon, fachadas) geradas em tempo de execução |
| Aleatório com semente | Cada fase é montada igual toda vez a partir da sua semente (`game/fases/index.js`) |
| Resolução dinâmica | O jogo baixa a resolução sozinho quando o FPS cai |

### Aplicação (Nuxt)

| Tecnologia | Para quê |
|---|---|
| [Nuxt 4](https://nuxt.com) (Vue 3, SSR) | Páginas, layout do jogo, menus e HUD em Vue por cima do canvas |
| [Pinia](https://pinia.vuejs.org) | Estado da conta, alertas e personalização |
| SASS (sintaxe indentada) | Estilos com variáveis de design |
| `@nuxt/image` | Imagens otimizadas (webp/avif) |
| mitt | Barramento de eventos entre o jogo e a interface |
| Axios | Chamadas para a API |

### Backend (no próprio Nuxt)

| Tecnologia | Para quê |
|---|---|
| Nitro (`server/api`) | API rodando como Worker na UnicPages |
| Banco de Dados Unic | Coleções `jogadores` e `limites` (esquema em `docs/banco-unic.json`) |
| WebCrypto | Senha com PBKDF2-SHA256 (100 mil voltas), cookie de sessão assinado com HMAC |
| Resend | E-mail de recuperação de senha |

### Arte, som e produção (feitos com IA)

| Ferramenta | Para quê |
|---|---|
| **Claude Code** | Todo o código do jogo, dos scripts do Blender e das ferramentas de áudio |
| **Blender** (`bpy`, em segundo plano) | Os 10 personagens são gerados 100% por script Python: corpo em metaballs, ~5 mil tufos de pelo, esqueleto, pesos e animações (parado, andar, correr, pular, cair, giro), exportados em `.glb` (pasta `blender/`) |
| **ElevenLabs Music** | Trilhas de cada lugar, compostas por seções com número exato de compassos para os loops caírem na batida (`ferramentas/musica`) |
| **ElevenLabs** (efeitos e Voice Design) | Passos, pulos, giros e a voz do Ratel (`ferramentas/sons`) |
| **Magnific** | Texturas e artes do hub (grafites, letreiros, logos das fases) |
| **Figma** (via MCP) | Exploração da identidade visual |
| Python (numpy) + ffmpeg | Recortar loops sem estalo, nivelar volume, fatiar passos e analisar ritmo |
| **UnicPages** | Hospedagem do jogo, CDN dos modelos e áudios e banco de dados |

## Como jogar

| Ação | Teclado e mouse | Celular |
|---|---|---|
| Andar | `W` `A` `S` `D` ou setas | Joystick |
| Correr | `Shift` | — |
| Pular (duplo no ar) | `Espaço` | Botão de pulo |
| Giro (quebra caixas e derruba inimigos) | `E`, `F` ou clique | Botão de giro |
| Câmera | Mouse, roda para zoom, `Q`/`R` para girar | Arrastar a tela |
| Voltar ao checkpoint | `T` | — |
| Voltar ao hub | `H` | — |
| Pausa | `Esc` | Botão de pausa |

Pegue as moedas, quebre as caixas e chegue ao fim de cada fase sem ser visto pela polícia. Moedas e caixas
completas valem um diamante.

## Rodando na sua máquina

Precisa de Node 20+ e [pnpm](https://pnpm.io).

```bash
git clone https://github.com/eduardolecdt/ratel-smith.git
cd ratel-smith
pnpm install
cp .env.example .env
pnpm dev            # http://localhost:9800
```

Sem nenhuma variável preenchida o jogo já abre: os modelos 3D, as trilhas e os sons vêm da CDN (mapa em
`game/assets-cdn.json`). O que precisa de `.env` é a parte de conta (cadastro, login e progresso salvo), que fala
com o Banco de Dados Unic. Para usar outro banco, troque `server/utils/unicdb.js`; o resto do servidor só usa
as funções `lista`, `registro`, `criar`, `alterar` e `excluir`.

| Variável | Para quê |
|---|---|
| `UNICDB_URL`, `UNICDB_CHAVE_PUBLICA`, `UNICDB_CHAVE_SECRETA` | Banco de Dados Unic |
| `NUXT_PUBLIC_APP_URL` | Endereço público (vai no link do e-mail de senha) |
| `RESEND_API_KEY`, `RESEND_FROM` | E-mail de recuperação de senha (opcional) |
| `SESSAO_SEGREDO` | Segredo do cookie de sessão (opcional) |

Páginas de ferramenta, úteis para estudar cada parte isolada:

| Rota | O que mostra |
|---|---|
| `/` | O jogo |
| `/personagem` | O Ratel girando, com todas as animações |
| `/personagens` | O elenco inteiro |
| `/componentes` | Vitrine com todas as peças de cenário |
| `/musica` | As trilhas e os momentos de cada fase |
| `/sons` | Todos os efeitos e falas |

## Estrutura

```
game/                     o jogo (JavaScript puro, sem Vue)
  Jogo.js                 laço principal, câmera, troca de cena, pausa, vidas
  Jogador.js              movimento do Ratel: pulo, pulo duplo, coyote time, giro, animações
  Fase.js                 base das fases: chão, caixas, moedas, checkpoints
  OssosMola.js            física de mola da cauda, orelhas e lenço
  Controles.js            teclado, mouse e toque
  Musica.js · Som.js      áudio
  fases/                  menu, hub, as 6 fases, polícia, perigos
  componentes/            peças de cenário (cidade, rua, lojas, fliperama, portais)
  personagens/            elenco e contrato dos modelos
  sons/                   catálogo de efeitos e trilhas
  regras.js               regras divididas entre navegador e servidor
components/pages/jogo/    HUD, menus, painel de conta, controles de toque
pages/                    rotas do Nuxt
server/                   API: conta, sessão, progresso, limites
blender/scripts/          geração dos personagens no Blender (Python)
ferramentas/              scripts de música, sons e upload para a CDN
docs/                     esquema do banco e imagens deste README
```

## Personagens no Blender

Nenhum personagem foi modelado à mão. Cada um é um script em `blender/scripts/personagens/<id>.py` sobre a base
comum `base.py`, e todos seguem o mesmo contrato: pés em `y=0`, frente `+z`, 1 unidade = 1 metro, os mesmos
ossos e as mesmas animações.

```bash
# Ratel (versão detalhada)
blender -b -P blender/scripts/ratel.py -- saida.blend pasta_renders/ public/modelos/ratel.glb

# Elenco inteiro (ou só alguns: ./gerar-todos.sh lobo gato)
blender/scripts/personagens/gerar-todos.sh
```

Elenco: Ratel Smith, Sargento Tonhão, Jacaré Bocão, Casco Duro, Lobão, Rino, Gatão, Pintada, Zica e Raposa.

## Segurança do backend

- Senha com PBKDF2-SHA256 e comparação em tempo constante; hash fictício quando a conta não existe, para o tempo
  de resposta não revelar quem tem conta.
- Sessão em cookie `__Host-`, `httpOnly`, `Secure` e `SameSite=Lax`, assinada com HMAC e conferida no banco a
  cada requisição. Trocar a senha derruba as outras sessões; "sair" encerra a sessão no servidor, então uma
  cópia do cookie para de valer.
- O link de "esqueci a senha" vale uma hora e só uma vez, mesmo com dois pedidos chegando ao mesmo tempo.
- Validação estrita de cada corpo (campo extra é recusado), proteção CSRF pelo header `Origin` e cabeçalhos
  `X-Frame-Options`, `X-Content-Type-Options` e `Referrer-Policy`.
- Limite de tentativas por IP e por conta no login, por IP no cadastro e por jogador nos salvamentos.
- O servidor calcula o diamante e as moedas: rejogar a fase ou recomeçar o jogo não gera moeda nova, e cada
  fase tem um teto de moedas e caixas (`TETO_FASE` em `game/regras.js`).

Achou uma falha? Abra uma issue sem detalhes do ataque e eu entro em contato.

## Observações

- A fonte de interface do jogo original (Söhne) é comercial e **não** está neste repositório. Sem ela o jogo usa
  a fonte do sistema. As fontes de título (Knewave e Permanent Marker) são livres (SIL OFL).
- Os modelos (`.glb`), trilhas e sons não estão no git: são carregados da CDN, e os endereços de todos estão em
  `game/assets-cdn.json`.

## Licença

Tudo livre sob a [licença MIT](LICENSE): o código **e** o personagem Ratel Smith, o nome, a logo, os modelos
3D, as trilhas, a voz e os sons. Pode estudar, modificar, publicar o seu jogo e até vender; só mantenha o aviso
de copyright. A única exceção é a fonte Söhne, que é de terceiros e não faz parte do projeto.

---

<p align="center">
  Feito ao vivo por <a href="https://youtube.com/@eduardosites">Edu Sites</a> com o Claude Code ·
  <a href="https://eduardosites.com">eduardosites.com</a>
</p>

# Skills de vídeo e animação

Instaladas em 2026-12-06 para teste. Copiadas dos repositórios abaixo, no commit indicado.

| Pasta(s) | Repositório | Commit | Licença |
|---|---|---|---|
| remotion-* (14) | github.com/remotion-dev/skills | 10b5cd0 | ver repositório |
| blender-* (28) | github.com/EL4CTEO/blender-skills | 9e2c3aa | MIT |
| motion-design | github.com/LottieFiles/motion-design-skill | d77a9fc | ver repositório |
| reanimate | github.com/NiazMorshed2007/reanimate | 3f7a55a | ver repositório |
| cinetic | github.com/Leonxlnx/cinetic | 9525231 | MIT |
| motionmaxxing | github.com/Tejashmakwana/motionmaxxing | 8c8ec0f | ver repositório |
| huashu-art-motion | github.com/alchaincyf/huashu-art-motion | c1ec25f | ver repositório |
| lemo-opuscar | github.com/lemomo-ai/lemo-opuscar (pasta plugin/skills/lemo-opuscar) | 439b98a | código MIT; documentação CC BY-NC 4.0 com permissão para fazer os próprios filmes, inclusive comerciais (ver LICENSE-lemo-opuscar.txt) |
| animacao-personagem-2d | github.com/JohnHeibel/ClaudeAnimationBase (só o guia e parte do código) | 0ac8bf2 | MIT |

## O que ficou de fora

- motionmaxxing: `docs/media` (vídeos de demonstração, 20 MB)
- huashu-art-motion: `assets/showcase` (GIFs de demonstração, 41 MB) e `.github`
- reanimate: só a pasta `skills/reanimate` (o site de demonstração ficou de fora)

## Revisão de segurança (automática, não é auditoria completa)

- Nenhuma skill instala hooks, servidores MCP ou configurações do Claude Code.
- Nenhum script roda sozinho na instalação; só rodam quando a skill é usada.
- Não foram encontrados `curl | sh`, decodificação base64, leitura de `~/.ssh` ou instruções escondidas para o agente.
- Acessos de rede, só quando a skill é usada:
  - cinetic: bancos de mídia livre (Pexels, Pixabay, Mixkit, Wikimedia etc.)
  - motionmaxxing: ElevenLabs (voz, lê `ELEVENLABS_API_KEY`), api.svgl.app (logos), cdn.jsdelivr.net
  - huashu-art-motion: openspeech.bytedance.com (voz, só se houver credenciais configuradas)
  - remotion-maps: api.maptiler.com

## Adições de 07/12/2026 (branch skills-video-2)

- lemo-opuscar: só a skill (36 KB). Ao ser usada, o `scripts/setup.sh` baixa a biblioteca de estilos de github.com/lemomo-ai/lemo-opuscar para `~/lemo-opuscar` e instala dependências (Node, ffmpeg, Python). Não embutir a documentação dela dentro do app: o uso comercial da documentação fora dos próprios filmes exige licença.
- animacao-personagem-2d: SKILL.md escrito para a SPLA. O Clawd (personagem da Anthropic), seus arquivos e as imagens de demonstração ficaram de fora e não podem ser usados no material da SPLA.
- Revisão automática: sem hooks, sem MCP, sem `curl | sh`, sem leitura de `~/.ssh`. A biblioteca do lemo-opuscar acessa bancos de mídia livre (Wikimedia, archive.org, NASA) e Google Fonts quando usada.

## Só referência (não instaladas)

- Apresentador falando com gráficos em volta, útil para aulas gravadas com a Marie: TALKING-HEAD.md em github.com/zhgarylu/claude-video (MIT). A skill desse repositório baixa a biblioteca original, por isso não foi instalada; o fluxo pode ser adaptado à mão.
- Galerias de prompts de vídeo: github.com/joeseesun/opus-video-prompts, github.com/yihui-dev/awesome-opus5-5-videos (MIT) e github.com/athemeroy/awesome-claude-5-5-videos (CC BY 4.0).

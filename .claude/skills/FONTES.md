# Skills de vídeo e animação (branch de teste)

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

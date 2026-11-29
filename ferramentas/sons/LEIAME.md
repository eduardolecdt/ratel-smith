# Sons do Ratel — como foram feitos

Tudo gerado na ElevenLabs (chave na variável `ELEVENLABS_API_KEY`, nunca no repo).

- **Efeitos** (passos, pulos, pouso, giro…): modelo `eleven_text_to_sound_v3`. Os prompts estão em `pedidos.json`.
- **Voz**: Voice Design (`desenhar-voz.mjs`) gerou 3 prévias; a 2 virou a voz "Ratel Smith"
  (`TFKCCd890WuwEO1XpALx`). As falas usam `eleven_v3` com tags ([shouting], [grunts]…).

Fluxo:
1. `node eleven.mjs pedidos.json bruto/` gera várias tomadas de cada pedido (pula o que já existe).
2. `python3 preparar.py bruto/ ../../public/sons/ratel` corta o silêncio, fatia os passos (1 arquivo de 6 s vira várias pisadas),
   nivela o volume (RMS -18 dB, passos -22 dB) e exporta mp3 mono 96k. A escolha de quais tomadas
   entram fica nos dicionários SFX/VOZ do script. As falas de ação (pulo/giro) ficam só com a 1ª emissão e são cortadas em ≤0,9 s.
3. `python3 analisar.py arquivo.mp3` mostra o envelope e os transientes (dá para conferir sem ouvir).
4. Volume, variação de tom e chance de fala de cada som: `game/sons/catalogo.js`. Para ouvir: tela `/sons`.

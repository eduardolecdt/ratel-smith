// Gera sons na ElevenLabs a partir de um JSON de pedidos. Pula o que já existe (cache).
// uso: node eleven.mjs pedidos.json pastaSaida
import { readFileSync, writeFileSync, existsSync } from 'fs'

const [arquivo, saida] = process.argv.slice(2)
const pedidos = JSON.parse(readFileSync(arquivo, 'utf8'))
const chave = process.env.ELEVENLABS_API_KEY
if (!chave) throw new Error('Defina ELEVENLABS_API_KEY no ambiente')
const H = { 'xi-api-key': chave, 'Content-Type': 'application/json' }

async function sfx(p) {
  const r = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST', headers: H,
    body: JSON.stringify({ text: p.texto, model_id: p.modelo ?? 'eleven_text_to_sound_v3', duration_seconds: p.dur ?? null, prompt_influence: p.influencia ?? 0.5, loop: false })
  })
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
  return Buffer.from(await r.arrayBuffer())
}

async function voz(p) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${p.vozId}?output_format=mp3_44100_128`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ text: p.texto, model_id: 'eleven_v3', language_code: p.idioma ?? undefined, voice_settings: { stability: p.estabilidade ?? 0.0 } })
  })
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`)
  return Buffer.from(await r.arrayBuffer())
}

for (const p of pedidos) {
  for (let n = 1; n <= (p.takes ?? 1); n++) {
    const destino = `${saida}/${p.id}_${n}.mp3`
    if (existsSync(destino)) continue
    try {
      const audio = p.tipo === 'voz' ? await voz(p) : await sfx(p)
      writeFileSync(destino, audio)
      console.log('ok', destino)
    } catch (e) {
      console.log('ERRO', p.id, n, e.message.slice(0, 300))
    }
  }
}

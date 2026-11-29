// Voice Design: gera prévias de voz a partir de uma descrição e salva os mp3 + ids
import { writeFileSync } from 'fs'
const [saida, rotulo, descricao, texto] = process.argv.slice(2)
const chave = process.env.ELEVENLABS_API_KEY
if (!chave) throw new Error('Defina ELEVENLABS_API_KEY no ambiente')
const r = await fetch('https://api.elevenlabs.io/v1/text-to-voice/design?output_format=mp3_44100_128', {
  method: 'POST', headers: { 'xi-api-key': chave, 'Content-Type': 'application/json' },
  body: JSON.stringify({ voice_description: descricao, model_id: 'eleven_ttv_v3', text: texto, guidance_scale: 5 })
})
if (!r.ok) { console.log('ERRO', r.status, (await r.text()).slice(0, 400)); process.exit(1) }
const d = await r.json()
const ids = {}
d.previews.forEach((p, i) => {
  writeFileSync(`${saida}/${rotulo}-${i + 1}.mp3`, Buffer.from(p.audio_base_64, 'base64'))
  ids[`${rotulo}-${i + 1}`] = p.generated_voice_id
  console.log(rotulo, i + 1, p.duration_secs?.toFixed?.(1), p.generated_voice_id)
})
writeFileSync(`${saida}/${rotulo}-ids.json`, JSON.stringify(ids, null, 2))

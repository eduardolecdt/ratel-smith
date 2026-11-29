// Gera faixas na ElevenLabs Music a partir de faixas.json (plano por seções com compassos inteiros).
// uso: node compor.mjs faixas.json pastaSaida [id1,id2]
import { readFileSync, writeFileSync, existsSync } from 'fs'

const [arquivo, saida, filtro] = process.argv.slice(2)
const faixas = JSON.parse(readFileSync(arquivo, 'utf8'))
const ids = filtro ? filtro.split(',') : null
const chave = process.env.ELEVENLABS_API_KEY
if (!chave) throw new Error('Defina ELEVENLABS_API_KEY no ambiente')

const SEM_VOZ = ['vocals', 'lyrics', 'singing', 'rap vocals', 'spoken word', 'choir', 'humming']

async function compor(f) {
  const compasso = (60000 / f.bpm) * 4
  const chunks = f.secoes.map((s, i) => ({
    text: `[${s.nome}]${s.dica ? `\n{${s.dica}}` : ''}`,
    duration_ms: Math.round(s.compassos * compasso),
    positive_styles: [...(i === 0 ? f.estilo : []), ...s.estilo, `${f.bpm} BPM`, f.tom, 'instrumental', 'steady tempo, no tempo changes', 'high quality production'],
    negative_styles: [...SEM_VOZ, ...(f.evitar ?? []), ...(s.evitar ?? [])],
    context_adherence: s.aderencia ?? 'high'
  }))
  const r = await fetch('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192', {
    method: 'POST',
    headers: { 'xi-api-key': chave, 'Content-Type': 'application/json' },
    body: JSON.stringify({ composition_plan: { chunks }, model_id: 'music_v2_5', ...(f.seed ? { seed: f.seed } : {}) })
  })
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 600)}`)
  return Buffer.from(await r.arrayBuffer())
}

await Promise.all(
  faixas
    .filter((f) => !ids || ids.includes(f.id))
    .map(async (f) => {
      const destino = `${saida}/${f.id}${f.versao ? '-v' + f.versao : ''}.mp3`
      if (existsSync(destino)) return
      try {
        writeFileSync(destino, await compor(f))
        console.log('ok', destino)
      } catch (e) {
        console.log('ERRO', f.id, e.message)
      }
    })
)

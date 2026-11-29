#!/usr/bin/env node
// Sobe os modelos 3D, trilhas e sons do jogo pra CDN da Unic (upload por projeto) e atualiza game/assets-cdn.json.
//
//   node ferramentas/assets/subir.mjs            → sobe só o que é novo ou mudou (compara pelo sha256)
//   node ferramentas/assets/subir.mjs --simular  → só mostra o que subiria
//
// Precisa de UNICDB_CHAVE_SECRETA no .env (conector Banco de Dados Unic do projeto na UnicPages).
// Arquivo trocado: sobe o novo, aponta o mapa pra ele e apaga o antigo da CDN. Arquivo que sumiu do public/ sai do mapa e da CDN.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative, extname, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = join(RAIZ, 'public')
const PASTAS = ['modelos', 'musica', 'sons'] // public/<pasta> → CDN; o resto de public/ continua no git
const MAPA = join(RAIZ, 'game/assets-cdn.json')
const API = 'https://api-upload.unicpages.com'
const TIPOS = { '.glb': 'modelo', '.mp3': 'audio', '.ogg': 'audio', '.wav': 'audio', '.m4a': 'audio' }
const SIMULAR = process.argv.includes('--simular')
const PARALELO = 4

function lerEnv() {
  const arquivo = join(RAIZ, '.env')
  if (!existsSync(arquivo)) return {}
  return Object.fromEntries(
    readFileSync(arquivo, 'utf8')
      .split('\n')
      .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
      .filter(Boolean)
      .map(([, k, v]) => [k, v.replace(/^['"]|['"]$/g, '')])
  )
}

const CHAVE = process.env.UNICDB_CHAVE_SECRETA || lerEnv().UNICDB_CHAVE_SECRETA
if (!CHAVE && !SIMULAR) {
  console.error('Falta UNICDB_CHAVE_SECRETA no .env (ligue o conector Banco de Dados Unic do projeto e copie a chave).')
  process.exit(1)
}

function listar(pasta) {
  const saida = []
  for (const nome of readdirSync(pasta)) {
    if (nome.startsWith('.')) continue
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) saida.push(...listar(caminho))
    else if (TIPOS[extname(nome).toLowerCase()]) saida.push(caminho)
  }
  return saida
}

// Mesma CDN, pelo endpoint com cache de borda da DigitalOcean
const paraCdn = (url) => url.replace('.digitaloceanspaces.com/', '.cdn.digitaloceanspaces.com/').replace('.cdn.cdn.', '.cdn.')

async function pedir(caminho, opcoes = {}) {
  const r = await fetch(API + caminho, { ...opcoes, headers: { 'content-type': 'application/json', 'x-unicdb-chave': CHAVE, ...(opcoes.headers || {}) } })
  const json = await r.json().catch(() => null)
  if (!r.ok || json?.status !== 'ok') throw new Error(`${r.status} ${typeof json?.body === 'string' ? json.body : r.statusText}`)
  return json.body
}

async function subir(arquivo, chaveMapa) {
  const tipo = TIPOS[extname(arquivo).toLowerCase()]
  const pasta = `ratel-smith/${chaveMapa.split('/')[1]}` // ratel-smith/modelos | musica | sons
  const { envio, campo } = await pedir('/projeto/envios', { method: 'POST', body: JSON.stringify({ tipo, pasta }) })
  const dados = new FormData()
  dados.append(campo, new Blob([readFileSync(arquivo)]), arquivo.split('/').pop())
  const r = await fetch(envio, { method: 'POST', body: dados })
  const json = await r.json().catch(() => null)
  if (!r.ok || json?.status !== 'ok') throw new Error(`${r.status} ${typeof json?.body === 'string' ? json.body : 'falha no envio'}`)
  const url = paraCdn(json.body.url)
  const confere = await fetch(url, { method: 'HEAD' })
  if (!confere.ok) throw new Error(`subiu mas a CDN respondeu ${confere.status} em ${url}`)
  return { url, caminho: json.body.caminho }
}

const apagar = (caminho) => pedir('/projeto/arquivos', { method: 'DELETE', body: JSON.stringify({ caminho }) }).catch((e) => console.warn('  ! não apagou', caminho, e.message))

const mapa = existsSync(MAPA) ? JSON.parse(readFileSync(MAPA, 'utf8')) : {}
const arquivos = PASTAS.filter((p) => existsSync(join(PUBLIC, p))).flatMap((p) => listar(join(PUBLIC, p)))
const fila = []
for (const arquivo of arquivos) {
  const chaveMapa = '/' + relative(PUBLIC, arquivo).split('\\').join('/')
  const hash = createHash('sha256').update(readFileSync(arquivo)).digest('hex')
  if (mapa[chaveMapa]?.hash !== hash) fila.push({ arquivo, chaveMapa, hash, tamanho: statSync(arquivo).size })
}
const vivos = new Set(arquivos.map((a) => '/' + relative(PUBLIC, a).split('\\').join('/')))
const sumiram = Object.keys(mapa).filter((k) => !vivos.has(k))

const mb = (b) => (b / 1048576).toFixed(1) + ' MB'
console.log(`${arquivos.length} arquivos em public/{${PASTAS.join(',')}} · ${fila.length} pra subir (${mb(fila.reduce((s, f) => s + f.tamanho, 0))}) · ${sumiram.length} pra tirar`)
if (SIMULAR) {
  for (const f of fila) console.log('  ↑', f.chaveMapa, mb(f.tamanho))
  for (const k of sumiram) console.log('  ✕', k)
  process.exit(0)
}

const salvar = () => writeFileSync(MAPA, JSON.stringify(Object.fromEntries(Object.entries(mapa).sort()), null, 2) + '\n')
let falhas = 0
let i = 0
async function trabalhador() {
  while (i < fila.length) {
    const f = fila[i++]
    try {
      const antigo = mapa[f.chaveMapa]?.caminho
      const { url, caminho } = await subir(f.arquivo, f.chaveMapa)
      mapa[f.chaveMapa] = { url, hash: f.hash, caminho }
      salvar() // grava a cada arquivo: se cair no meio, o próximo rode continua de onde parou
      if (antigo && antigo !== caminho) await apagar(antigo)
      console.log('  ✔', f.chaveMapa, mb(f.tamanho))
    } catch (e) {
      falhas++
      console.error('  ✘', f.chaveMapa, e.message)
    }
  }
}
await Promise.all(Array.from({ length: PARALELO }, trabalhador))
for (const k of sumiram) {
  if (mapa[k]?.caminho) await apagar(mapa[k].caminho)
  delete mapa[k]
  console.log('  ✕', k)
}
salvar()
console.log(falhas ? `\n${falhas} falharam: rode de novo (só o que falhou sobe).` : '\nTudo na CDN. Faça commit do game/assets-cdn.json.')
process.exit(falhas ? 1 : 0)

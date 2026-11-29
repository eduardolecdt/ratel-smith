// robots.txt com o endereço público do jogo (NUXT_PUBLIC_APP_URL). As vitrines de bastidor
// e a API ficam fora da busca.
export default defineEventHandler((event) => {
  const { appUrl } = useRuntimeConfig(event).public
  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /componentes',
    'Disallow: /personagem',
    'Disallow: /sons',
    'Disallow: /musica',
    'Disallow: /senha',
    '',
    `Sitemap: ${appUrl}/sitemap.xml`,
    ''
  ].join('\n')
})

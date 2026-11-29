// Sitemap: o jogo é uma página só (a tela inicial)
export default defineEventHandler((event) => {
  const { appUrl } = useRuntimeConfig(event).public
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${appUrl}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
    <image:image>
      <image:loc>${appUrl}/favicons/share.jpg</image:loc>
      <image:title>Ratel Smith</image:title>
    </image:image>
  </url>
</urlset>
`
})

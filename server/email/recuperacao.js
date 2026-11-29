const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export default function templateRecuperacao(jogador, link) {
  const usuario = escapar(jogador.usuario || '')
  const url = escapar(link)
  return `
<!DOCTYPE html>
<html lang="pt-BR">
  <head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Senha nova</title></head>
  <body style="margin:0;padding:0;background:#12131c;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#12131c;padding:40px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:#1b1730;border:3px solid #b5e48c;border-radius:16px;">
          <tr><td style="padding:32px 28px 8px;text-align:center;">
            <p style="margin:0;font-size:30px;font-weight:900;letter-spacing:3px;color:#b5e48c;text-transform:uppercase;">Ratel Smith</p>
          </td></tr>
          <tr><td style="padding:16px 28px 8px;color:#f4f4f4;font-size:16px;line-height:1.6;text-align:center;">
            Fala, <b>${usuario}</b>! Pediram pra trocar a senha da sua conta.<br />O link vale por <b>1 hora</b>.
          </td></tr>
          <tr><td align="center" style="padding:20px 28px;">
            <a href="${url}" style="display:inline-block;background:#f72585;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:10px;font-size:16px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">Criar senha nova</a>
          </td></tr>
          <tr><td style="padding:0 28px 24px;color:#9a97ad;font-size:12px;line-height:1.6;text-align:center;word-break:break-all;">
            Se o botão não abrir, copie este link:<br />${url}<br /><br />Não foi você? Ignore este e-mail: sua senha continua a mesma.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`.trim()
}

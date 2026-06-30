const transporter = require('../config/email')

async function sendEmail({ to, subject, text, html }, maxRetries = 3) {
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'FinFast <noreply@finfast.app>',
    to,
    subject,
    text,
    html,
  }

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await transporter.sendMail(mailOptions)
      return
    } catch (err) {
      console.error(`[Email] Falha ao enviar para ${to} (tentativa ${attempt}/${maxRetries}):`, err.message)
      if (attempt === maxRetries) {
        console.error(`[Email] Todas as tentativas falharam para ${to}: ${subject}`)
        return
      }
      await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt - 1)))
    }
  }
}

module.exports = { sendEmail }

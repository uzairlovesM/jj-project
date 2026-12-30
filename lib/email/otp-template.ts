export function buildOtpEmailHtml(code: string, email: string, expiresMinutes = 10): string {
  const safeCode = code.replace(/[^0-9]/g, '').slice(0, 6);
  const safeEmail = email.replace(/[<>&"']/g, '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your Nexora Verification Code</title>
</head>
<body style="margin:0;padding:0;background-color:#07050c;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f8fafc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#07050c;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background-color:#110d1b;border:1px solid #3c3018;border-radius:20px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.65);">
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#8b5cf6 0%,#e6c15a 50%,#8b5cf6 100%);"></td>
          </tr>
          <tr>
            <td align="center" style="padding:34px 32px 12px 32px;">
              <div style="display:inline-block;padding:10px 16px;border-radius:999px;background-color:#1c1629;border:1px solid #59461e;color:#e6c15a;font-size:11px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;">
                NEXORA &middot; SECURITY
              </div>
              <h1 style="margin:18px 0 8px 0;font-size:26px;line-height:1.2;font-weight:800;color:#ffffff;letter-spacing:-0.02em;">
                Confirm your email
              </h1>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#b8b2c7;max-width:380px;">
                Use this one-time 6-digit security code to verify <strong style="color:#f5dc93;">${safeEmail}</strong> and enter Nexora.
              </p>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:20px 32px 24px 32px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="width:100%;background-color:#0b0812;border:1px solid #e6c15a;border-radius:16px;">
                <tr>
                  <td align="center" style="padding:24px 16px;">
                    <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:38px;font-weight:800;letter-spacing:0.34em;color:#f5dc93;padding-left:0.34em;">
                      ${safeCode}
                    </div>
                  </td>
                </tr>
              </table>
              <p style="margin:14px 0 0 0;font-size:12px;color:#9d95b0;">
                This code expires in <strong style="color:#e6c15a;">${expiresMinutes} minutes</strong> and can only be used once.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:0 32px 28px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#181226;border:1px solid #2b2340;border-radius:12px;">
                <tr>
                  <td style="padding:14px 16px;font-size:12px;line-height:1.55;color:#a9a1bd;">
                    <strong style="color:#f8fafc;">Security Notice:</strong> Never share this code with anyone. Nexora will never ask for your verification code over chat or phone. If you didn&rsquo;t request this code, you can safely ignore this email.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:18px 32px 26px 32px;border-top:1px solid #231c33;font-size:11px;color:#78708c;">
              Nexora &middot; Social Quiz &amp; Live Arena<br />
              <span style="color:#5c556e;">Encrypted verification &middot; nexora-xi-pied.vercel.app</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildOtpEmailText(code: string, expiresMinutes = 10): string {
  const safeCode = code.replace(/[^0-9]/g, '').slice(0, 6);
  return [
    'NEXORA - Email Verification Code',
    '',
    `Your 6-digit verification code is: ${safeCode}`,
    '',
    `This code expires in ${expiresMinutes} minutes and can only be used once.`,
    'Never share this code with anyone. If you did not request it, ignore this email.',
  ].join('\n');
}

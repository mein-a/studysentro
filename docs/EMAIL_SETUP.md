# Email verification setup (Supabase)

The app asks new accounts for a 6-digit code that is emailed to them. The code screen is already in the
app; these steps are done once in your Supabase dashboard (they cannot be set from the app's code).

## 1. Turn on email confirmation
Authentication → Sign In / Providers → **Email**: switch **Confirm email** ON. Leave **Email OTP Length** at 6
and **Email OTP Expiration** at 3600 seconds (or shorter).

## 2. Put the code in the email
Authentication → **Emails** (Templates) → **Confirm signup**. Replace the body with:

```html
<h2>Your StudySentro code</h2>
<p>Enter this code in the app to verify your email:</p>
<h1 style="letter-spacing:6px">{{ .Token }}</h1>
<p>It expires in one hour. If you did not sign up, ignore this email.</p>
```
(`{{ .Token }}` is the 6-digit code. Do not use `{{ .ConfirmationURL }}`; the app does not use links.)

## 3. Use your own sender (SMTP)
Supabase's built-in sender only allows a few emails per hour and only to your team. For real users:
Authentication → Emails → **SMTP Settings** → Enable custom SMTP.

| Provider | Host | Port | Username | Password |
| --- | --- | --- | --- | --- |
| Resend | smtp.resend.com | 465 | resend | your Resend API key |
| Gmail | smtp.gmail.com | 465 | your Gmail address | a Google **App password** (needs 2-step verification) |

Set the sender email to an address you own (with Resend, a domain you verified there). Then raise or check
Authentication → Rate Limits → "Rate limit for sending emails".

## 4. Try it
Create an account with a real email: you should land on "Check your email", receive the code, enter it,
and arrive on the dashboard. An account that was never verified gets a fresh code when it tries to log in.

## Delete account
Run `supabase/migrations/0007_delete_account.sql` (adds the `delete_my_account` function used by
Settings → Your data → Delete my account).

/** Privacy page: plain-language description of what StudySentro stores and who can see it. */
export default function Privacy() {
  return (
    <main className="page-narrow" style={{ maxWidth: 760, margin: '0 auto', padding: '32px 16px' }}>
      <h1>Privacy</h1>
      <p className="muted small">
        A plain-language summary of how StudySentro treats your information. This is a project
        template: the person who runs a copy of the app should review it, and adjust it to their
        country's rules, before inviting other people.
      </p>
      <h2>What is stored</h2>
      <ul>
        <li>
          Your name, email address and a password handled by the sign-in service (we never see the
          password).
        </li>
        <li>
          What you add: subjects, notes, flashcards, quiz results, tasks, calendar events, exams and
          class scores.
        </li>
        <li>
          Study habits: when you studied, answers, focus-session interruptions, and your
          welcome-setup answers and starting-test results.
        </li>
      </ul>
      <h2>Where it is stored</h2>
      <p>
        On your device, and, when online sign-in is on, in a Supabase database. Every row belongs to
        your account and database rules let only you read or change it.
      </p>
      <h2>AI</h2>
      <p>
        When you ask for AI-written questions, cards or notes, or let it read a teacher's message,
        the text you chose is sent through our server to an AI provider (Google Gemini) and the
        answer comes back. It is not used for advertising. Do not send text you are not allowed to
        share.
      </p>
      <h2>School accounts</h2>
      <p>
        Connecting Google Classroom or Microsoft Teams is optional. It reads only your own scores,
        due dates and announcements when you press Sync, and you review everything before it is
        added.
      </p>
      <h2>Your choices</h2>
      <ul>
        <li>
          Settings → Your data → <strong>Download my data</strong> gives you a copy.
        </li>
        <li>
          Settings → Your data → <strong>Delete my account</strong> removes the account and
          everything in it.
        </li>
      </ul>
      <h2>Ads and selling data</h2>
      <p>There are no ads and your data is not sold.</p>
    </main>
  )
}

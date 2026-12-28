const day = value => (/^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? value : null);

/** Copies a job tracker into an existing account. Running it again adds what is new and brings the rest up to date with the tracker.
    People's names, contacts and private notes stay in the tracker. */
export async function move(query, email, applications, place) {
  const [user] = await query('select id from users where email = $1', [email]);
  if (!user) throw new Error('There is no account with this email.');
  const rows = applications
    .filter(a => day(a.sentOn) && !['Drafted', 'Skipped'].includes(a.status))
    .map(a => ({
      slug: `~${a.id}`,
      company: a.company,
      source: a.source,
      status: a.status,
      sent_on: a.sentOn,
      replied_on: day(a.repliedOn),
      follow_up_on: day(a.followUpOn),
      place: place(a) ?? '',
      email: a.email ?? '',
      subject: a.subject ?? '',
      reply: a.reply ?? '',
      next_step: a.nextStep ?? '',
    }));
  const columns =
    'slug, company, source, status, sent_on, replied_on, follow_up_on, place, email, subject, reply, next_step';
  const done = await query(
    `insert into applications (user_id, ${columns}) select $1::bigint, ${columns}
    from jsonb_to_recordset($2::jsonb) as a(slug text, company text, source text, status text, sent_on date, replied_on date, follow_up_on date, place text, email text, subject text, reply text, next_step text)
    on conflict (user_id, slug) do update set ${columns
      .split(', ')
      .slice(1)
      .map(c => `${c} = excluded.${c}`)
      .join(', ')} returning place`,
    [user.id, JSON.stringify(rows)],
  );
  return { moved: done.length, onMap: done.filter(r => r.place).length, left: applications.length - rows.length };
}

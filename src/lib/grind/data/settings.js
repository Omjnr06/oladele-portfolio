const EMPTY = { tracks: [], regions: [], terms: [], targets: [], onboarded_at: null, updated_at: null };

export async function get(tx) {
  const { rows } = await tx.query(
    "select tracks, regions, terms, targets, onboarded_at, updated_at from user_settings where user_id = $1",
    [tx.userId],
  );
  return rows[0] ?? EMPTY;
}

export async function save(tx, s) {
  const { rows } = await tx.query(
    `insert into user_settings (user_id, tracks, regions, terms, targets, onboarded_at)
     values ($1, $2, $3, $4, $5, now())
     on conflict (user_id) do update set tracks = excluded.tracks, regions = excluded.regions,
       terms = excluded.terms, targets = excluded.targets,
       onboarded_at = coalesce(user_settings.onboarded_at, excluded.onboarded_at)
     where user_settings.user_id = $1
     returning tracks, regions, terms, targets, onboarded_at, updated_at`,
    [tx.userId, s.tracks, s.regions, s.terms, s.targets],
  );
  return rows[0];
}

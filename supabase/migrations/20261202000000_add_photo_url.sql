/*
Foto de perfil de la cuenta vinculada (Google / Facebook).

- `player_profiles.photo_url`: la última foto que el jugador eligió
  compartir (interruptor activado al crear o entrar a una sala). Si el
  cliente no la envía, la columna se conserva: el interruptor apagado no
  borra la última foto compartida (ver `upsertProfile` en la Edge
  Function y `saveProfile` en roomService).
- `rankings.photo_url` y `tournament_entries.photo_url`: foto del jugador
  en la partida que premió. En el `ON CONFLICT` se conserva la última
  compartida cuando la partida no trajo foto (`COALESCE`).
- La foto NUNCA va en el progreso en la nube (player_progress): se
  refresca desde la sesión de Supabase en cada inicio.

Solo la Edge Function (service_role) escribe estas tablas (RLS activado
sin políticas para anon/authenticated, como en las migraciones
anteriores). La foto ya viene validada por la Edge Function (https y
hosts de Google/Facebook); la base solo la guarda.
*/

ALTER TABLE player_profiles ADD COLUMN IF NOT EXISTS photo_url text;
ALTER TABLE rankings ADD COLUMN IF NOT EXISTS photo_url text;
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS photo_url text;

-- Otorga los puntos de una partida al ranking de la temporada. Devuelve
-- false si esa partida ya se premió. `p_results` es un arreglo JSON con
-- {player_id, name, avatar, photo_url, level, points, outcome}
-- ('win' | 'tie' | 'loss').
CREATE OR REPLACE FUNCTION apply_ranking_award(
  p_room_id text,
  p_match_version integer,
  p_season text,
  p_game text,
  p_results jsonb
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r jsonb;
  g text;
  inserted_count integer;
BEGIN
  INSERT INTO ranking_awards (room_id, match_version, season)
  VALUES (p_room_id, p_match_version, p_season)
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  IF inserted_count = 0 THEN
    RETURN false;
  END IF;

  -- Cada partida suma en su juego y en el total ('all'): las pestañas por
  -- modo y la tabla global leen la misma tabla con otro filtro.
  FOR r IN SELECT * FROM jsonb_array_elements(p_results) LOOP
    FOREACH g IN ARRAY ARRAY[p_game, 'all'] LOOP
      IF g = 'all' AND p_game = 'all' THEN
        CONTINUE;
      END IF;
      INSERT INTO rankings (player_id, season, game, name, avatar, photo_url, level, points, wins, losses, matches, updated_at)
      VALUES (
        r->>'player_id',
        p_season,
        g,
        r->>'name',
        r->>'avatar',
        r->>'photo_url',
        (r->>'level')::integer,
        (r->>'points')::integer,
        CASE WHEN r->>'outcome' = 'win' THEN 1 ELSE 0 END,
        CASE WHEN r->>'outcome' = 'loss' THEN 1 ELSE 0 END,
        1,
        now()
      )
      ON CONFLICT (player_id, season, game) DO UPDATE SET
        name = EXCLUDED.name,
        avatar = EXCLUDED.avatar,
        photo_url = COALESCE(EXCLUDED.photo_url, rankings.photo_url),
        level = EXCLUDED.level,
        points = rankings.points + EXCLUDED.points,
        wins = rankings.wins + EXCLUDED.wins,
        losses = rankings.losses + EXCLUDED.losses,
        matches = rankings.matches + 1,
        updated_at = now();
    END LOOP;
  END LOOP;
  RETURN true;
END;
$$;

-- Igual que `apply_ranking_award`, para la tabla del torneo vigente.
CREATE OR REPLACE FUNCTION apply_tournament_award(
  p_room_id text,
  p_match_version integer,
  p_tournament_id text,
  p_results jsonb
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r jsonb;
  inserted_count integer;
BEGIN
  INSERT INTO tournament_awards (room_id, match_version, tournament_id)
  VALUES (p_room_id, p_match_version, p_tournament_id)
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  IF inserted_count = 0 THEN
    RETURN false;
  END IF;

  FOR r IN SELECT * FROM jsonb_array_elements(p_results) LOOP
    INSERT INTO tournament_entries (tournament_id, player_id, name, avatar, photo_url, level, points, wins, matches, updated_at)
    VALUES (
      p_tournament_id,
      r->>'player_id',
      r->>'name',
      r->>'avatar',
      r->>'photo_url',
      (r->>'level')::integer,
      (r->>'points')::integer,
      CASE WHEN r->>'outcome' = 'win' THEN 1 ELSE 0 END,
      1,
      now()
    )
    ON CONFLICT (tournament_id, player_id) DO UPDATE SET
      name = EXCLUDED.name,
      avatar = EXCLUDED.avatar,
      photo_url = COALESCE(EXCLUDED.photo_url, tournament_entries.photo_url),
      level = EXCLUDED.level,
      points = tournament_entries.points + EXCLUDED.points,
      wins = tournament_entries.wins + EXCLUDED.wins,
      matches = tournament_entries.matches + 1,
      updated_at = now();
  END LOOP;
  RETURN true;
END;
$$;

-- Igual que `apply_tournament_award`, pero la clave incluye el torneo:
-- la misma partida puede premiar el torneo del fin de semana y varios
-- torneos privados a la vez sin que uno bloquee a los demás.
CREATE OR REPLACE FUNCTION apply_private_tournament_award(
  p_room_id text,
  p_match_version integer,
  p_tournament_id text,
  p_results jsonb
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r jsonb;
  inserted_count integer;
BEGIN
  INSERT INTO private_tournament_awards (room_id, match_version, tournament_id)
  VALUES (p_room_id, p_match_version, p_tournament_id)
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  IF inserted_count = 0 THEN
    RETURN false;
  END IF;

  FOR r IN SELECT * FROM jsonb_array_elements(p_results) LOOP
    INSERT INTO tournament_entries (tournament_id, player_id, name, avatar, photo_url, level, points, wins, matches, updated_at)
    VALUES (
      p_tournament_id,
      r->>'player_id',
      r->>'name',
      r->>'avatar',
      r->>'photo_url',
      (r->>'level')::integer,
      (r->>'points')::integer,
      CASE WHEN r->>'outcome' = 'win' THEN 1 ELSE 0 END,
      1,
      now()
    )
    ON CONFLICT (tournament_id, player_id) DO UPDATE SET
      name = EXCLUDED.name,
      avatar = EXCLUDED.avatar,
      photo_url = COALESCE(EXCLUDED.photo_url, tournament_entries.photo_url),
      level = EXCLUDED.level,
      points = tournament_entries.points + EXCLUDED.points,
      wins = tournament_entries.wins + EXCLUDED.wins,
      matches = tournament_entries.matches + 1,
      updated_at = now();
  END LOOP;
  RETURN true;
END;
$$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261202000000', 'add_photo_url')
ON CONFLICT DO NOTHING;

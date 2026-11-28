/*
# Torneos privados con amigos

1. Problema
- El torneo del fin de semana es el único torneo: no había forma de
  competir solo con amigos, en el modo y la duración que el grupo quiera.
- Los puntos de torneo viven en `tournament_entries` con el id del torneo,
  así que un torneo privado cabe ahí con id `priv-<uuid>` sin tocar esa
  tabla. Lo que NO cabe es `tournament_awards`: su clave es solo
  (sala, versión), así que una partida que ya premió el torneo del fin de
  semana no podría premiar además un torneo privado.

2. Cambios
- `private_tournaments`: un torneo privado por fila (modo, ventana de
  24/48/72 h desde que se crea, creador). El código de 6 caracteres es
  único y es como se entra: se comparte como el código de amigo.
- `private_tournament_participants`: quiénes juegan cada torneo privado
  (máximo 8; el creador es el primer participante). Unirse cuando ya
  empezó está permitido mientras haya cupo y no haya cerrado.
- `private_tournament_awards`: una fila por (partida, torneo privado)
  premiado. La clave incluye el torneo: la misma partida puede premiar el
  torneo del fin de semana y varios privados a la vez.
- `apply_private_tournament_award`: igual que `apply_tournament_award`,
  pero con la clave (sala, versión, torneo) y sumando en
  `tournament_entries` con el id `priv-<uuid>`.
- `join_private_tournament`: une a un jugador con la fila del torneo
  bloqueada, así dos que entran a la vez no pueden pasar de 8 jugadores.
  Devuelve 'ok' | 'full' | 'finished' | 'already' | 'notFound'.
- El reclamo del premio reutiliza `tournament_prize_claims` (su
  `tournament_id` no tiene clave foránea al torneo del fin de semana) y
  la posición reutiliza `tournament_position` (lee `tournament_entries`
  por id de torneo, sea cual sea). Los premios son los mismos del torneo
  normal: 500/300/150 monedas a los 3 primeros, pagados por la casa.

3. Seguridad
- Solo la Edge Function (service_role) escribe estas tablas. RLS activado
  sin políticas para anon/authenticated: el navegador nunca las toca
  directo, todo pasa por la Edge Function `rooms`.
- Los puntos solo los otorga el servidor al terminar una partida online
  con al menos 2 participantes del mismo torneo privado en la mesa y en
  el modo del torneo (ver `privateTournamentAwardsForMatch`).
*/

CREATE TABLE IF NOT EXISTS private_tournaments (
  id text PRIMARY KEY,
  code text NOT NULL UNIQUE,
  game text NOT NULL,
  creator_id text NOT NULL,
  creator_name text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS private_tournaments_code_idx ON private_tournaments (code);

CREATE TABLE IF NOT EXISTS private_tournament_participants (
  tournament_id text NOT NULL,
  player_id text NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tournament_id, player_id)
);
CREATE INDEX IF NOT EXISTS private_tournament_participants_player_idx ON private_tournament_participants (player_id, tournament_id);

CREATE TABLE IF NOT EXISTS private_tournament_awards (
  room_id text NOT NULL,
  match_version integer NOT NULL,
  tournament_id text NOT NULL,
  awarded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, match_version, tournament_id)
);

ALTER TABLE private_tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_tournament_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_tournament_awards ENABLE ROW LEVEL SECURITY;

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
    INSERT INTO tournament_entries (tournament_id, player_id, name, avatar, level, points, wins, matches, updated_at)
    VALUES (
      p_tournament_id,
      r->>'player_id',
      r->>'name',
      r->>'avatar',
      (r->>'level')::integer,
      (r->>'points')::integer,
      CASE WHEN r->>'outcome' = 'win' THEN 1 ELSE 0 END,
      1,
      now()
    )
    ON CONFLICT (tournament_id, player_id) DO UPDATE SET
      name = EXCLUDED.name,
      avatar = EXCLUDED.avatar,
      level = EXCLUDED.level,
      points = tournament_entries.points + EXCLUDED.points,
      wins = tournament_entries.wins + EXCLUDED.wins,
      matches = tournament_entries.matches + 1,
      updated_at = now();
  END LOOP;
  RETURN true;
END;
$$;

-- Une a un jugador a un torneo privado con la fila bloqueada, así dos que
-- entran a la vez no pueden pasar de 8 jugadores.
CREATE OR REPLACE FUNCTION join_private_tournament(
  p_tournament_id text,
  p_player_id text
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ends_at timestamptz;
  v_count integer;
BEGIN
  SELECT ends_at INTO v_ends_at FROM private_tournaments WHERE id = p_tournament_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN 'notFound';
  END IF;
  IF EXISTS (
    SELECT 1 FROM private_tournament_participants
    WHERE tournament_id = p_tournament_id AND player_id = p_player_id
  ) THEN
    RETURN 'already';
  END IF;
  IF now() >= v_ends_at THEN
    RETURN 'finished';
  END IF;
  SELECT count(*) INTO v_count FROM private_tournament_participants WHERE tournament_id = p_tournament_id;
  IF v_count >= 8 THEN
    RETURN 'full';
  END IF;
  INSERT INTO private_tournament_participants (tournament_id, player_id) VALUES (p_tournament_id, p_player_id);
  RETURN 'ok';
END;
$$;

REVOKE ALL ON FUNCTION apply_private_tournament_award(text, integer, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION apply_private_tournament_award(text, integer, text, jsonb) TO service_role;
REVOKE ALL ON FUNCTION join_private_tournament(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION join_private_tournament(text, text) TO service_role;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261128120000', 'private_tournaments')
ON CONFLICT DO NOTHING;

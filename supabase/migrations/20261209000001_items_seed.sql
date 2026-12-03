-- A5: katalog item v1 (desain original MovieBlend). Data, bukan seed: ikut `supabase db push` ke produksi.
-- slug = nilai enum di public/rive/character.riv (docs/characters.md). Aset bingkai 2D (/items/frames/*) dibikin Orang B (B5).
-- Starter: 6 rambut, 6 outfit, 3 pose, 4 latar, 4 dekorasi. Item selera: 6. Set Duo: 1 (v1.1, di belakang flag).

insert into public.items (slug, name_key, kind, rarity, source, premium, frame2d, rig2d, unlock_rule, unlock_target)
values
  ('default', 'item.default', 'hair', 'common', 'starter', false, null, jsonb_build_object('socket', 'hair', 'value', 'default'), null, null),
  ('bob', 'item.bob', 'hair', 'common', 'starter', false, null, jsonb_build_object('socket', 'hair', 'value', 'bob'), null, null),
  ('curly', 'item.curly', 'hair', 'common', 'starter', false, null, jsonb_build_object('socket', 'hair', 'value', 'curly'), null, null),
  ('buzz', 'item.buzz', 'hair', 'common', 'starter', false, null, jsonb_build_object('socket', 'hair', 'value', 'buzz'), null, null),
  ('long', 'item.long', 'hair', 'common', 'starter', false, null, jsonb_build_object('socket', 'hair', 'value', 'long'), null, null),
  ('bun', 'item.bun', 'hair', 'common', 'starter', false, null, jsonb_build_object('socket', 'hair', 'value', 'bun'), null, null),
  ('default-outfit', 'item.defaultOutfit', 'outfit', 'common', 'starter', false, null, jsonb_build_object('socket', 'outfit', 'value', 'default-outfit'), null, null),
  ('hoodie', 'item.hoodie', 'outfit', 'common', 'starter', false, null, jsonb_build_object('socket', 'outfit', 'value', 'hoodie'), null, null),
  ('cardigan', 'item.cardigan', 'outfit', 'common', 'starter', false, null, jsonb_build_object('socket', 'outfit', 'value', 'cardigan'), null, null),
  ('denim-jacket', 'item.denimJacket', 'outfit', 'common', 'starter', false, null, jsonb_build_object('socket', 'outfit', 'value', 'denim-jacket'), null, null),
  ('turtleneck', 'item.turtleneck', 'outfit', 'common', 'starter', false, null, jsonb_build_object('socket', 'outfit', 'value', 'turtleneck'), null, null),
  ('overalls', 'item.overalls', 'outfit', 'common', 'starter', false, null, jsonb_build_object('socket', 'outfit', 'value', 'overalls'), null, null),
  ('idle', 'item.idle', 'pose', 'common', 'starter', false, null, jsonb_build_object('socket', 'pose', 'value', 'idle'), null, null),
  ('thinker', 'item.thinker', 'pose', 'common', 'starter', false, null, jsonb_build_object('socket', 'pose', 'value', 'thinker'), null, null),
  ('popcorn-hold', 'item.popcornHold', 'pose', 'common', 'starter', false, null, jsonb_build_object('socket', 'pose', 'value', 'popcorn-hold'), null, null),
  ('cinema-seats', 'item.cinemaSeats', 'backdrop', 'common', 'starter', false, null, jsonb_build_object('socket', 'backdrop', 'value', 'cinema-seats'), null, null),
  ('drive-in', 'item.driveIn', 'backdrop', 'common', 'starter', false, null, jsonb_build_object('socket', 'backdrop', 'value', 'drive-in'), null, null),
  ('neon-marquee', 'item.neonMarquee', 'backdrop', 'common', 'starter', false, null, jsonb_build_object('socket', 'backdrop', 'value', 'neon-marquee'), null, null),
  ('rooftop-screen', 'item.rooftopScreen', 'backdrop', 'common', 'starter', false, null, jsonb_build_object('socket', 'backdrop', 'value', 'rooftop-screen'), null, null),
  ('film-strip', 'item.filmStrip', 'decoration', 'common', 'starter', false, jsonb_build_object('animated', '/items/frames/film-strip.webp', 'still', '/items/frames/film-strip-still.webp'), jsonb_build_object('socket', 'aura', 'value', 'film-strip'), null, null),
  ('popcorn-spill', 'item.popcornSpill', 'decoration', 'common', 'starter', false, jsonb_build_object('animated', '/items/frames/popcorn-spill.webp', 'still', '/items/frames/popcorn-spill-still.webp'), jsonb_build_object('socket', 'aura', 'value', 'popcorn-spill'), null, null),
  ('marquee-lights', 'item.marqueeLights', 'decoration', 'common', 'starter', false, jsonb_build_object('animated', '/items/frames/marquee-lights.webp', 'still', '/items/frames/marquee-lights-still.webp'), jsonb_build_object('socket', 'aura', 'value', 'marquee-lights'), null, null),
  ('projector-glow', 'item.projectorGlow', 'decoration', 'common', 'starter', false, jsonb_build_object('animated', '/items/frames/projector-glow.webp', 'still', '/items/frames/projector-glow-still.webp'), jsonb_build_object('socket', 'aura', 'value', 'projector-glow'), null, null),
  ('horror-gremlin-hoodie', 'item.horrorGremlinHoodie', 'outfit', 'rare', 'taste', false, null, jsonb_build_object('socket', 'outfit', 'value', 'horror-gremlin-hoodie'), 'genre:27:watched', 50),
  ('critic-eye-glasses', 'item.criticEyeGlasses', 'accessory', 'rare', 'taste', false, null, jsonb_build_object('socket', 'face', 'value', 'critic-eye-glasses'), 'rating4plus:count', 100),
  ('marathoner-eyes', 'item.marathonerEyes', 'accessory', 'epic', 'taste', false, null, jsonb_build_object('socket', 'face', 'value', 'marathoner-eyes'), 'week:watched:max', 10),
  ('time-traveler-hourglass', 'item.timeTravelerHourglass', 'accessory', 'rare', 'taste', false, null, jsonb_build_object('socket', 'handR', 'value', 'time-traveler-hourglass'), 'decades:distinct', 5),
  ('animator-sketchbook', 'item.animatorSketchbook', 'accessory', 'rare', 'taste', false, null, jsonb_build_object('socket', 'handL', 'value', 'animator-sketchbook'), 'genre:16:watched', 30),
  ('rose-petals', 'item.rosePetals', 'aura', 'rare', 'taste', false, null, jsonb_build_object('socket', 'aura', 'value', 'rose-petals'), 'genre:10749:watched', 30),
  ('torn-ticket', 'item.tornTicket', 'decoration', 'epic', 'duo', false, jsonb_build_object('animated', '/items/frames/torn-ticket.webp', 'still', '/items/frames/torn-ticket-still.webp'), jsonb_build_object('socket', 'aura', 'value', 'torn-ticket'), null, null)
on conflict (slug) do update set
  name_key = excluded.name_key, kind = excluded.kind, rarity = excluded.rarity, source = excluded.source,
  frame2d = excluded.frame2d, rig2d = excluded.rig2d, unlock_rule = excluded.unlock_rule, unlock_target = excluded.unlock_target;

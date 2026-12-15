-- 2026-12-15 (Islamov): homework changes for centre groups. Safe to run more than once.
-- 1) Dictation ("Diktant") is removed from every lesson's homework (all levels).
--    Lessons already given read the syllabus live, so they lose it too.
update public.hw_syllabus set d = d - 'dc' where d ? 'dc';

-- 2) Pre-Intermediate: the unit's vocabulary test comes in EVERY lesson of that unit
--    (A, B and C lessons), not only on the last one. vt = unit number from "u" (e.g. "7B" -> "7", "1B/C" -> "1").
update public.hw_syllabus
   set d = d || jsonb_build_object('vt', substring(d ->> 'u' from '^(\d+)'))
 where level ilike 'pre%inter%'
   and coalesce(d ->> 'u', '') ~ '^\d+'
   and coalesce(d ->> 'vt', '') is distinct from substring(d ->> 'u' from '^(\d+)');

select level, count(*) filter (where d ? 'vt') as lessons_with_vocab_test, count(*) filter (where d ? 'dc') as lessons_with_dictation
  from public.hw_syllabus group by level order by level;

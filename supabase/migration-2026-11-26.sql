-- Mise à jour du 26/11/2026 — à exécuter une fois dans Supabase > SQL Editor > Run
-- (ne touche pas aux commandes)

-- 1) Conseil de dégustation
alter table public.settings add column if not exists tasting text not null default '';
update public.settings
set tasting = 'Le chocolat blanc donne à cette pâte à tartiner une texture qui évolue en fonction de la température ambiante. Pour la rendre plus liquide, placez simplement le pot près d’une source de chaleur douce : sur un radiateur quelques minutes ou dans un bain-marie tiède.'
where id = 1 and tasting = '';

-- 2) Contenance en grammes
update public.settings set volume = '200 g' where id = 1 and volume = '200 ml';

-- 3) Café fermé du 21 au 27 décembre inclus (jours bloqués à la commande)
update public.settings
set closed_dates = array(
  select distinct d from unnest(closed_dates || '{2026-12-21,2026-12-22,2026-12-23,2026-12-24,2026-12-25,2026-12-26,2026-12-27}'::date[]) as d order by d
)
where id = 1;

-- 4) Période de retrait : du 5 au 31 décembre
update public.settings
set start_date = '2026-12-05',
    end_date = '2026-12-31',
    intro = replace(intro, 'entre le 1er et le 20 décembre', 'entre le 5 et le 31 décembre')
where id = 1;

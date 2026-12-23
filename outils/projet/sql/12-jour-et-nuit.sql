-- Fill confirme et lance la production à toute heure (accord d'Ewen, 23 déc. 2026) ; il valide du lundi au vendredi, de 7 h à 20 h.
-- Le délai promis part du jour ouvré suivant pour une demande du soir ou du week-end : supabase/functions/pilote du dépôt fill.
select cron.alter_job((select jobid from cron.job where jobname = 'fill-pilote'), schedule := '*/15 * * * *');

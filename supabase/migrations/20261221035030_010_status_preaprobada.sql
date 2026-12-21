-- Aprobación por montos: una solicitud que supera el umbral queda "preaprobada" hasta la segunda autorización.
alter type public.request_status add value if not exists 'preaprobada' after 'enviada';

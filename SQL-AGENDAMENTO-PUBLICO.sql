-- LP Lava Car Express: permitir que visitantes solicitem agendamento.
-- Mantém SELECT/UPDATE/DELETE protegidos pela política administrativa existente.
-- Execute no Supabase SQL Editor somente depois de revisar este arquivo.

DROP POLICY IF EXISTS appointments_public_booking_insert ON public.appointments;
CREATE POLICY appointments_public_booking_insert
ON public.appointments
FOR INSERT
TO anon, authenticated
WITH CHECK (
  status = 'pending'
  AND total_cents >= 0
  AND length(trim(customer_name)) > 1
  AND length(trim(phone)) >= 8
  AND length(trim(vehicle)) > 1
  AND start_at > now()
  AND end_at > start_at
);

DROP POLICY IF EXISTS appointment_items_public_booking_insert ON public.appointment_items;
CREATE POLICY appointment_items_public_booking_insert
ON public.appointment_items
FOR INSERT
TO anon, authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.appointments a
    WHERE a.id = appointment_id
      AND a.status = 'pending'
      AND a.start_at > now()
  )
  AND price_cents >= 0
  AND duration_min > 0
);

GRANT INSERT ON public.appointments, public.appointment_items TO anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.appointments_id_seq, public.appointment_items_id_seq TO anon, authenticated;

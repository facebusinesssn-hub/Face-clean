ALTER TABLE public.orders ADD COLUMN user_id uuid, ADD COLUMN stage text NOT NULL DEFAULT 'devis', ADD COLUMN collection_due timestamptz, ADD COLUMN cleaning_due timestamptz, ADD COLUMN ready_due timestamptz, ADD COLUMN collected_at timestamptz, ADD COLUMN cleaning_at timestamptz, ADD COLUMN ready_at timestamptz, ADD COLUMN delivered_at timestamptz;
UPDATE public.orders SET stage = CASE WHEN status = 'en cours' THEN 'nettoyage' WHEN status = 'terminée' THEN 'prete' ELSE 'devis' END;
CREATE INDEX orders_user_id_id_idx ON public.orders(user_id,id DESC);
DROP POLICY admin_read_orders ON public.orders;
CREATE POLICY customer_admin_read_orders ON public.orders FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')));
CREATE OR REPLACE FUNCTION public.validate_order_tracking() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE old_rank integer; new_rank integer;
BEGIN
 new_rank := array_position(ARRAY['devis','collectee','nettoyage','prete','remise'],NEW.stage);
 IF new_rank IS NULL THEN RAISE EXCEPTION 'Étape invalide'; END IF;
 IF TG_OP='UPDATE' AND NEW.stage IS DISTINCT FROM OLD.stage THEN
 old_rank := array_position(ARRAY['devis','collectee','nettoyage','prete','remise'],OLD.stage);
 IF new_rank <> old_rank+1 THEN RAISE EXCEPTION 'Avancez une étape à la fois'; END IF;
 IF NEW.stage='collectee' THEN NEW.collected_at:=now(); END IF;
 IF NEW.stage='nettoyage' THEN NEW.cleaning_at:=now(); END IF;
 IF NEW.stage='prete' THEN NEW.ready_at:=now(); END IF;
 IF NEW.stage='remise' THEN NEW.delivered_at:=now(); END IF;
 NEW.status:=CASE WHEN new_rank>=4 THEN 'terminée' WHEN new_rank>=2 THEN 'en cours' ELSE 'reçue' END;
 END IF;
 IF (NEW.collection_due IS NOT NULL AND NEW.cleaning_due IS NOT NULL AND NEW.cleaning_due<NEW.collection_due) OR (NEW.cleaning_due IS NOT NULL AND NEW.ready_due IS NOT NULL AND NEW.ready_due<NEW.cleaning_due) OR (NEW.collection_due IS NOT NULL AND NEW.ready_due IS NOT NULL AND NEW.ready_due<NEW.collection_due) THEN RAISE EXCEPTION 'Dates prévues incohérentes'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_order_tracking BEFORE INSERT OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.validate_order_tracking();
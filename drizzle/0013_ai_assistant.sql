-- Anonymous visitors own their assistant conversations through the hashed browser token (same cookie as eligibility checks).
ALTER TABLE ai_conversations ADD COLUMN IF NOT EXISTS anonymous_token_hash varchar(64);
--> statement-breakpoint
DROP POLICY IF EXISTS ai_conversations_access ON ai_conversations;
--> statement-breakpoint
CREATE POLICY ai_conversations_access ON ai_conversations
  USING (app_is_platform_staff() OR user_id = app_user_id()
    OR (user_id IS NULL AND anonymous_token_hash IS NOT NULL AND anonymous_token_hash = current_setting('app.anon_token_hash', true)))
  WITH CHECK (app_is_platform_staff() OR user_id = app_user_id()
    OR (user_id IS NULL AND anonymous_token_hash IS NOT NULL AND anonymous_token_hash = current_setting('app.anon_token_hash', true)));
--> statement-breakpoint
ALTER TABLE ai_sources ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ai_sources_access ON ai_sources USING (EXISTS (SELECT 1 FROM ai_messages m WHERE m.id = ai_sources.ai_message_id));
--> statement-breakpoint
ALTER TABLE ai_feedback ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ai_feedback_access ON ai_feedback USING (app_is_platform_staff() OR EXISTS (SELECT 1 FROM ai_messages m WHERE m.id = ai_feedback.ai_message_id));
--> statement-breakpoint
-- Review queue: anyone may enqueue an answer they can see (the service decides when); only staff read and decide.
ALTER TABLE ai_review_queue ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ai_review_read ON ai_review_queue FOR SELECT USING (app_is_platform_staff());
--> statement-breakpoint
CREATE POLICY ai_review_insert ON ai_review_queue FOR INSERT WITH CHECK (status = 'pending' AND EXISTS (SELECT 1 FROM ai_messages m WHERE m.id = ai_review_queue.ai_message_id));
--> statement-breakpoint
CREATE POLICY ai_review_decide ON ai_review_queue FOR UPDATE USING (app_is_platform_staff()) WITH CHECK (app_is_platform_staff());

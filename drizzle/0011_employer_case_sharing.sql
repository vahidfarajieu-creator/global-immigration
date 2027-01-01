-- HR of an employer may read the client record behind a case linked to their organisation,
-- but only while that employee consents to sharing (same rule as cases_access).
CREATE POLICY clients_employer_read ON clients FOR SELECT USING (
  EXISTS (SELECT 1 FROM cases c WHERE c.client_id = clients.id AND c.deleted_at IS NULL AND app_employer_can_see_client(c.organisation_id, clients.id))
);

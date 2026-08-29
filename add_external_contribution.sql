
-- Add contribution_amount_external column
ALTER TABLE assets 
ADD COLUMN IF NOT EXISTS contribution_amount_external NUMERIC DEFAULT 0;

-- Comment: This allows tracking specific external funding (Employer Match, Gifts) separate from user contribution.

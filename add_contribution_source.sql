
-- Add contribution_source column to assets table
ALTER TABLE assets 
ADD COLUMN IF NOT EXISTS contribution_source TEXT DEFAULT 'internal' CHECK (contribution_source IN ('internal', 'external'));

-- Comment: 'internal' = funded from user's active income surplus. 'external' = funded from outside (e.g. employer match, family), does not reduce surplus.

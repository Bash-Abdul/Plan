ALTER TABLE "UserPreference"
ADD COLUMN "visibleLifeSpaces" TEXT[] NOT NULL DEFAULT ARRAY['wellbeing', 'home', 'finances']::TEXT[];

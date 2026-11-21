CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color_id TEXT NOT NULL DEFAULT 'slate',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hotels (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  map_query TEXT NOT NULL DEFAULT '',
  map_url TEXT NOT NULL DEFAULT '',
  price_min INTEGER,
  price_max INTEGER,
  price_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'tbd' CHECK (status IN ('available', 'full', 'tbd')),
  booking_url TEXT NOT NULL DEFAULT '',
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  map_image TEXT,
  starred BOOLEAN NOT NULL DEFAULT FALSE,
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hotel_tags (
  hotel_id TEXT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (hotel_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_hotel_tags_tag_id ON hotel_tags(tag_id);

CREATE TABLE IF NOT EXISTS rentals (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  badge TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#0f766e',
  soft TEXT NOT NULL DEFAULT '#f0fdfa',
  vehicle TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'THB' CHECK (currency IN ('THB', 'CNY')),
  pricing_unit TEXT NOT NULL DEFAULT 'per_day' CHECK (pricing_unit IN ('per_day', 'per_person')),
  daily_rate NUMERIC(12, 2) NOT NULL DEFAULT 0,
  package_label TEXT NOT NULL DEFAULT '',
  route TEXT NOT NULL DEFAULT '',
  hours TEXT NOT NULL DEFAULT '',
  fuel_included TEXT NOT NULL DEFAULT '',
  toll_included TEXT NOT NULL DEFAULT '',
  driver_included TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS checklist_items (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL DEFAULT 0,
  text TEXT NOT NULL,
  done BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS trip_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

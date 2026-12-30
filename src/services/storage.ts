import { createSeedDatabase, SEED_VERSION } from '../data/seed.ts';
import type { VendorDatabase } from '../types/index.ts';

const STORAGE_KEY = 'mvs_vendor_portal_db_v1';

export function loadDatabase(): VendorDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedDatabase();
      saveDatabase(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as VendorDatabase;
    if (!parsed || parsed.version !== SEED_VERSION || !Array.isArray(parsed.batches)) {
      const seeded = createSeedDatabase();
      saveDatabase(seeded);
      return seeded;
    }
    return parsed;
  } catch {
    const seeded = createSeedDatabase();
    saveDatabase(seeded);
    return seeded;
  }
}

export function saveDatabase(db: VendorDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error('Failed to persist vendor database to localStorage:', err);
  }
}

export function resetDatabase(): VendorDatabase {
  const seeded = createSeedDatabase();
  saveDatabase(seeded);
  return seeded;
}

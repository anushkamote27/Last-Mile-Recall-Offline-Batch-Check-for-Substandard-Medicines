import type { AllergyFlagEntry } from '../types/index.ts';

/**
 * Sourced allergy & ingredient flag reference file (DEMO DATA subset).
 * Rules:
 * - Never invent medical facts with AI.
 * - Flags come strictly from this sourced reference list with source attribution shown.
 * - Always display "Confirm with a pharmacist or doctor" alongside alternatives.
 */
export const ALLERGY_FLAGS: AllergyFlagEntry[] = [
  {
    id: 'alg-penicillin',
    ingredientKeyword: 'amoxicillin',
    flagType: 'ALLERGEN',
    title: 'Beta-lactam / Penicillin class ingredient',
    summary: 'Contains Amoxicillin (a penicillin-class antibiotic). Flagged for patients with documented penicillin or beta-lactam allergy.',
    sourceName: 'Indian Pharmacopoeia / CDSCO Label Guidance (DEMO DATA)',
    sourceRef: 'IPC-BETA-LACTAM-01',
    sourceUrl: 'https://cdsco.gov.in',
    sourceDate: '2026-01-15',
    isDemo: true,
  },
  {
    id: 'alg-clavulanate',
    ingredientKeyword: 'clavulanic',
    flagType: 'PRECAUTION',
    title: 'Beta-lactamase inhibitor combination',
    summary: 'Combined with beta-lactam antibiotic; listed for cross-sensitivity check and hepatic precaution notes on reference label.',
    sourceName: 'WHO Essential Medicines Reference (DEMO DATA)',
    sourceRef: 'WHO-EML-J01CR02',
    sourceUrl: 'https://www.who.int/groups/expert-committee-on-selection-and-use-of-essential-medicines',
    sourceDate: '2025-11-10',
    isDemo: true,
  },
  {
    id: 'alg-nsaid-ibu',
    ingredientKeyword: 'ibuprofen',
    flagType: 'ALLERGEN',
    title: 'NSAID class ingredient',
    summary: 'Contains Ibuprofen (non-steroidal anti-inflammatory drug). Flagged for documented NSAID/aspirin sensitivity on reference monograph.',
    sourceName: 'National Formulary of India (NFI) Reference (DEMO DATA)',
    sourceRef: 'NFI-NSAID-04',
    sourceUrl: 'https://ipc.gov.in',
    sourceDate: '2026-02-01',
    isDemo: true,
  },
  {
    id: 'alg-nsaid-diclo',
    ingredientKeyword: 'diclofenac',
    flagType: 'ALLERGEN',
    title: 'NSAID class ingredient',
    summary: 'Contains Diclofenac (NSAID). Flagged for NSAID hypersensitivity and GI/renal label warnings.',
    sourceName: 'National Formulary of India (NFI) Reference (DEMO DATA)',
    sourceRef: 'NFI-NSAID-07',
    sourceUrl: 'https://ipc.gov.in',
    sourceDate: '2026-02-01',
    isDemo: true,
  },
  {
    id: 'alg-sulfa',
    ingredientKeyword: 'sulfamethoxazole',
    flagType: 'ALLERGEN',
    title: 'Sulfonamide ("Sulfa") antibiotic',
    summary: 'Contains Sulfamethoxazole. Flagged for patients with documented sulfonamide antibiotic allergy.',
    sourceName: 'WHO Essential Medicines Reference (DEMO DATA)',
    sourceRef: 'WHO-EML-J01EE01',
    sourceUrl: 'https://www.who.int',
    sourceDate: '2025-10-20',
    isDemo: true,
  },
  {
    id: 'alg-cefixime',
    ingredientKeyword: 'cefixime',
    flagType: 'ALLERGEN',
    title: 'Cephalosporin class antibiotic',
    summary: 'Contains Cefixime (third-generation cephalosporin). Check cephalosporin and beta-lactam allergy history.',
    sourceName: 'CDSCO Monograph Reference (DEMO DATA)',
    sourceRef: 'CDSCO-CEPH-02',
    sourceUrl: 'https://cdsco.gov.in',
    sourceDate: '2026-03-05',
    isDemo: true,
  },
  {
    id: 'alg-aspirin',
    ingredientKeyword: 'aspirin',
    flagType: 'ALLERGEN',
    title: 'Salicylate / Antiplatelet NSAID',
    summary: 'Contains Acetylsalicylic acid (Aspirin). Flagged for salicylate or NSAID hypersensitivity.',
    sourceName: 'National Formulary of India (NFI) Reference (DEMO DATA)',
    sourceRef: 'NFI-SAL-01',
    sourceUrl: 'https://ipc.gov.in',
    sourceDate: '2025-12-12',
    isDemo: true,
  },
  {
    id: 'alg-paracetamol',
    ingredientKeyword: 'paracetamol',
    flagType: 'PRECAUTION',
    title: 'Duplicate-ingredient / hepatic caution',
    summary: 'Contains Paracetamol (Acetaminophen). Reference label cautions against co-administration with other paracetamol-containing products.',
    sourceName: 'CDSCO Fixed-Dose Label Notice (DEMO DATA)',
    sourceRef: 'CDSCO-PCM-LABEL-11',
    sourceUrl: 'https://cdsco.gov.in',
    sourceDate: '2026-01-22',
    isDemo: true,
  },
  {
    id: 'alg-azithromycin',
    ingredientKeyword: 'azithromycin',
    flagType: 'PRECAUTION',
    title: 'Macrolide antibiotic label flag',
    summary: 'Contains Azithromycin. Reference label notes macrolide hypersensitivity screening prior to dispensing.',
    sourceName: 'WHO Essential Medicines Reference (DEMO DATA)',
    sourceRef: 'WHO-EML-J01FA10',
    sourceUrl: 'https://www.who.int',
    sourceDate: '2025-09-14',
    isDemo: true,
  },
];

/**
 * Matches a medicine composition string strictly against the sourced demo allergy file.
 */
export function getAllergyFlagsForComposition(composition: string): AllergyFlagEntry[] {
  const lower = composition.toLowerCase();
  return ALLERGY_FLAGS.filter((entry) => lower.includes(entry.ingredientKeyword.toLowerCase()));
}

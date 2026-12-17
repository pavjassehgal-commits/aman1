# Arena Phase 4 customer experience

Start from development/phase-4-customer-experience. This is a standalone development snapshot. It has no deployment history or private receipts.

The Production application corresponds to release 4178f22ed98290b8e14ad3f6f76e940340940020, including resumable uploads, queue status, publishing safeguards, plan limits and the corrected worker schedule. Migration 0106 adds automatic activation for eligible businesses. The original Production SQL file (before anonymizing one comment) has SHA-256 971b700e4d56b257e3ccb410a499eda3e45d48ae63783062d090f543b2f10c03.

Production already has 0106. Do not reapply it, install another schedule or repeat live sends. Keep the branch opt-out in vercel.json. Use isolated fixtures for development and keep Track B separate.

The expired YouTube diagnostic uses synthetic identifiers. Historical examples and tests have been anonymized. Only comments differ in migrations 0023, 0041 and 0106, and the 0106 rollback. Compare executable SQL when reviewing those files.

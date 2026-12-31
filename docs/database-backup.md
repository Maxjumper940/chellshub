# ChellsHub database backup

scripts/backup-supabase.mjs saves the shop's Supabase tables (products, categories, orders, order items, helpers, reviews and settings) and product photos into one encrypted file. It needs only Node 22 or newer and works with the free Supabase plan.

This GitHub repository is public. **Never commit a backup, and never upload one to this repository**, including as a GitHub Actions artifact.

## Manual backup

Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and BACKUP_PASSPHRASE (at least 16 characters) in your terminal. Keep the passphrase safe; the file cannot be opened without it.

    npm run backup -- export ~/chellshub-backup.enc
    npm run backup -- inspect ~/chellshub-backup.enc

## Restore

1. Create an empty Supabase project and run the files in supabase/migrations/ in order. Do not run the seed script first.
2. Point SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY at that empty project.
3. Run:

       node scripts/backup-supabase.mjs restore ~/chellshub-backup.enc --confirm-restore=<project-host>

<project-host> is the address such as example.supabase.co. The script refuses to restore if any shop table or the photo storage already contains data.

## Optional GitHub Action (not enabled)

Use a separate free **private** repository, copy scripts/backup-supabase.mjs there, add the three values above as repository secrets, and copy docs/database-backup.workflow.yml to .github/workflows/database-backup.yml. The template only runs when started by hand and refuses to run in a public repository. It contains a commented weekly schedule.

## Limits

- The schema itself comes from supabase/migrations/.
- Temporary login-attempt counters are not saved.
- The export is not a single point-in-time snapshot.
- Older backups retain customer data deleted later. Delete old copies regularly.

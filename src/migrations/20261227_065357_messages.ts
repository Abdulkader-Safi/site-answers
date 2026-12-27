import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "projects" ADD COLUMN "messages_choices" varchar DEFAULT 'Did you mean one of these?' NOT NULL;
  ALTER TABLE "projects" ADD COLUMN "messages_summary" varchar DEFAULT 'Please check your details before I send them.' NOT NULL;
  ALTER TABLE "projects" ADD COLUMN "messages_cancelled" varchar DEFAULT 'Cancelled. Nothing was sent.' NOT NULL;
  ALTER TABLE "projects" ADD COLUMN "messages_required" varchar DEFAULT 'I need this one to continue.' NOT NULL;
  ALTER TABLE "projects" ADD COLUMN "messages_invalid_email" varchar DEFAULT 'That doesn''t look like a full email address. Try one like name@example.com.' NOT NULL;
  ALTER TABLE "projects" ADD COLUMN "messages_invalid_phone" varchar DEFAULT 'That doesn''t look like a phone number. Use digits, with the country code if you can.' NOT NULL;
  ALTER TABLE "projects" ADD COLUMN "messages_invalid_choice" varchar DEFAULT 'Please pick one of the options.' NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "projects" DROP COLUMN "messages_choices";
  ALTER TABLE "projects" DROP COLUMN "messages_summary";
  ALTER TABLE "projects" DROP COLUMN "messages_cancelled";
  ALTER TABLE "projects" DROP COLUMN "messages_required";
  ALTER TABLE "projects" DROP COLUMN "messages_invalid_email";
  ALTER TABLE "projects" DROP COLUMN "messages_invalid_phone";
  ALTER TABLE "projects" DROP COLUMN "messages_invalid_choice";`)
}

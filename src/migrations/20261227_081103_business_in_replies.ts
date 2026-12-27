import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "projects" ALTER COLUMN "small_talk_about" SET DEFAULT 'I am a bot, created to help you with your questions about {business}.';
  ALTER TABLE "projects" ALTER COLUMN "small_talk_unknown" SET DEFAULT 'Sorry, I don''t understand. I am here to help you with your questions about {business}.';
  -- Projects that still have the old sentences get the new ones. Edited sentences stay.
  UPDATE "projects" SET "small_talk_about" = DEFAULT, "content_version" = "content_version" + 1 WHERE "small_talk_about" = 'I am a bot. I answer from what is written on this website.';
  UPDATE "projects" SET "small_talk_unknown" = DEFAULT, "content_version" = "content_version" + 1 WHERE "small_talk_unknown" = 'I don''t have an answer to that.';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "projects" ALTER COLUMN "small_talk_about" SET DEFAULT 'I am a bot. I answer from what is written on this website.';
  ALTER TABLE "projects" ALTER COLUMN "small_talk_unknown" SET DEFAULT 'I don''t have an answer to that.';`)
}

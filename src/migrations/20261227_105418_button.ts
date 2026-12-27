import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_projects_theme_button_shows" AS ENUM('icon', 'both', 'text');
  CREATE TYPE "public"."enum_projects_theme_button_image_fit" AS ENUM('inside', 'fill');
  ALTER TYPE "public"."enum_projects_theme_icon" ADD VALUE 'image';
  ALTER TABLE "projects" ALTER COLUMN "theme_icon" DROP NOT NULL;
  ALTER TABLE "projects" ADD COLUMN "theme_button_shows" "enum_projects_theme_button_shows" DEFAULT 'icon' NOT NULL;
  ALTER TABLE "projects" ADD COLUMN "theme_button_text" varchar DEFAULT 'Ask a question';
  ALTER TABLE "projects" ADD COLUMN "theme_button_image" varchar;
  ALTER TABLE "projects" ADD COLUMN "theme_button_image_fit" "enum_projects_theme_button_image_fit" DEFAULT 'inside';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "projects" ALTER COLUMN "theme_icon" SET DATA TYPE text;
  ALTER TABLE "projects" ALTER COLUMN "theme_icon" SET DEFAULT 'chat'::text;
  DROP TYPE "public"."enum_projects_theme_icon";
  CREATE TYPE "public"."enum_projects_theme_icon" AS ENUM('chat', 'question', 'avatar');
  ALTER TABLE "projects" ALTER COLUMN "theme_icon" SET DEFAULT 'chat'::"public"."enum_projects_theme_icon";
  ALTER TABLE "projects" ALTER COLUMN "theme_icon" SET DATA TYPE "public"."enum_projects_theme_icon" USING "theme_icon"::"public"."enum_projects_theme_icon";
  ALTER TABLE "projects" ALTER COLUMN "theme_icon" SET NOT NULL;
  ALTER TABLE "projects" DROP COLUMN "theme_button_shows";
  ALTER TABLE "projects" DROP COLUMN "theme_button_text";
  ALTER TABLE "projects" DROP COLUMN "theme_button_image";
  ALTER TABLE "projects" DROP COLUMN "theme_button_image_fit";
  DROP TYPE "public"."enum_projects_theme_button_shows";
  DROP TYPE "public"."enum_projects_theme_button_image_fit";`)
}

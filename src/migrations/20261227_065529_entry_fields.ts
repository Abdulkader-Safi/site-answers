import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_entries_origin" AS ENUM('manual', 'claude', 'import');
  CREATE TYPE "public"."enum_entries_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__entries_v_version_origin" AS ENUM('manual', 'claude', 'import');
  CREATE TYPE "public"."enum__entries_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "projects_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"entries_id" integer
  );
  
  CREATE TABLE "entries_key_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "entries_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"entries_id" integer
  );
  
  CREATE TABLE "_entries_v_version_key_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_entries_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_project_id" integer,
  	"version_title" varchar,
  	"version_answer" varchar,
  	"version_priority" numeric DEFAULT 2,
  	"version_link_url" varchar,
  	"version_link_label" varchar,
  	"version_topic" varchar,
  	"version_origin" "enum__entries_v_version_origin" DEFAULT 'manual',
  	"version_source_url" varchar,
  	"version_source_key" varchar,
  	"version_source_hash" varchar,
  	"version_edited" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version_deleted_at" timestamp(3) with time zone,
  	"version__status" "enum__entries_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_entries_v_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "_entries_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"entries_id" integer
  );
  
  ALTER TABLE "entries" ALTER COLUMN "title" DROP NOT NULL;
  ALTER TABLE "entries" ALTER COLUMN "answer" DROP NOT NULL;
  ALTER TABLE "entries" ADD COLUMN "priority" numeric DEFAULT 2;
  ALTER TABLE "entries" ADD COLUMN "link_url" varchar;
  ALTER TABLE "entries" ADD COLUMN "link_label" varchar;
  ALTER TABLE "entries" ADD COLUMN "topic" varchar;
  ALTER TABLE "entries" ADD COLUMN "origin" "enum_entries_origin" DEFAULT 'manual';
  ALTER TABLE "entries" ADD COLUMN "source_url" varchar;
  ALTER TABLE "entries" ADD COLUMN "source_key" varchar;
  ALTER TABLE "entries" ADD COLUMN "source_hash" varchar;
  ALTER TABLE "entries" ADD COLUMN "edited" boolean DEFAULT false;
  ALTER TABLE "entries" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "entries" ADD COLUMN "_status" "enum_entries_status" DEFAULT 'draft';
  ALTER TABLE "projects_rels" ADD CONSTRAINT "projects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "projects_rels" ADD CONSTRAINT "projects_rels_entries_fk" FOREIGN KEY ("entries_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "entries_key_groups" ADD CONSTRAINT "entries_key_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "entries_rels" ADD CONSTRAINT "entries_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "entries_rels" ADD CONSTRAINT "entries_rels_entries_fk" FOREIGN KEY ("entries_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_entries_v_version_key_groups" ADD CONSTRAINT "_entries_v_version_key_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_entries_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_entries_v" ADD CONSTRAINT "_entries_v_parent_id_entries_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."entries"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_entries_v" ADD CONSTRAINT "_entries_v_version_project_id_projects_id_fk" FOREIGN KEY ("version_project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_entries_v_texts" ADD CONSTRAINT "_entries_v_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_entries_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_entries_v_rels" ADD CONSTRAINT "_entries_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_entries_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_entries_v_rels" ADD CONSTRAINT "_entries_v_rels_entries_fk" FOREIGN KEY ("entries_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "projects_rels_order_idx" ON "projects_rels" USING btree ("order");
  CREATE INDEX "projects_rels_parent_idx" ON "projects_rels" USING btree ("parent_id");
  CREATE INDEX "projects_rels_path_idx" ON "projects_rels" USING btree ("path");
  CREATE INDEX "projects_rels_entries_id_idx" ON "projects_rels" USING btree ("entries_id");
  CREATE INDEX "entries_key_groups_order_idx" ON "entries_key_groups" USING btree ("_order");
  CREATE INDEX "entries_key_groups_parent_id_idx" ON "entries_key_groups" USING btree ("_parent_id");
  CREATE INDEX "entries_rels_order_idx" ON "entries_rels" USING btree ("order");
  CREATE INDEX "entries_rels_parent_idx" ON "entries_rels" USING btree ("parent_id");
  CREATE INDEX "entries_rels_path_idx" ON "entries_rels" USING btree ("path");
  CREATE INDEX "entries_rels_entries_id_idx" ON "entries_rels" USING btree ("entries_id");
  CREATE INDEX "_entries_v_version_key_groups_order_idx" ON "_entries_v_version_key_groups" USING btree ("_order");
  CREATE INDEX "_entries_v_version_key_groups_parent_id_idx" ON "_entries_v_version_key_groups" USING btree ("_parent_id");
  CREATE INDEX "_entries_v_parent_idx" ON "_entries_v" USING btree ("parent_id");
  CREATE INDEX "_entries_v_version_version_project_idx" ON "_entries_v" USING btree ("version_project_id");
  CREATE INDEX "_entries_v_version_version_topic_idx" ON "_entries_v" USING btree ("version_topic");
  CREATE INDEX "_entries_v_version_version_updated_at_idx" ON "_entries_v" USING btree ("version_updated_at");
  CREATE INDEX "_entries_v_version_version_created_at_idx" ON "_entries_v" USING btree ("version_created_at");
  CREATE INDEX "_entries_v_version_version_deleted_at_idx" ON "_entries_v" USING btree ("version_deleted_at");
  CREATE INDEX "_entries_v_version_version__status_idx" ON "_entries_v" USING btree ("version__status");
  CREATE INDEX "_entries_v_created_at_idx" ON "_entries_v" USING btree ("created_at");
  CREATE INDEX "_entries_v_updated_at_idx" ON "_entries_v" USING btree ("updated_at");
  CREATE INDEX "_entries_v_latest_idx" ON "_entries_v" USING btree ("latest");
  CREATE INDEX "version_project_version_sourceKey_idx" ON "_entries_v" USING btree ("version_project_id","version_source_key");
  CREATE INDEX "_entries_v_texts_order_parent" ON "_entries_v_texts" USING btree ("order","parent_id");
  CREATE INDEX "_entries_v_rels_order_idx" ON "_entries_v_rels" USING btree ("order");
  CREATE INDEX "_entries_v_rels_parent_idx" ON "_entries_v_rels" USING btree ("parent_id");
  CREATE INDEX "_entries_v_rels_path_idx" ON "_entries_v_rels" USING btree ("path");
  CREATE INDEX "_entries_v_rels_entries_id_idx" ON "_entries_v_rels" USING btree ("entries_id");
  CREATE INDEX "entries_topic_idx" ON "entries" USING btree ("topic");
  CREATE INDEX "entries_deleted_at_idx" ON "entries" USING btree ("deleted_at");
  CREATE INDEX "entries__status_idx" ON "entries" USING btree ("_status");
  CREATE UNIQUE INDEX "project_sourceKey_idx" ON "entries" USING btree ("project_id","source_key");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "projects_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "entries_key_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "entries_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_entries_v_version_key_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_entries_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_entries_v_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_entries_v_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "projects_rels" CASCADE;
  DROP TABLE "entries_key_groups" CASCADE;
  DROP TABLE "entries_rels" CASCADE;
  DROP TABLE "_entries_v_version_key_groups" CASCADE;
  DROP TABLE "_entries_v" CASCADE;
  DROP TABLE "_entries_v_texts" CASCADE;
  DROP TABLE "_entries_v_rels" CASCADE;
  DROP INDEX "entries_topic_idx";
  DROP INDEX "entries_deleted_at_idx";
  DROP INDEX "entries__status_idx";
  DROP INDEX "project_sourceKey_idx";
  ALTER TABLE "entries" ALTER COLUMN "title" SET NOT NULL;
  ALTER TABLE "entries" ALTER COLUMN "answer" SET NOT NULL;
  ALTER TABLE "entries" DROP COLUMN "priority";
  ALTER TABLE "entries" DROP COLUMN "link_url";
  ALTER TABLE "entries" DROP COLUMN "link_label";
  ALTER TABLE "entries" DROP COLUMN "topic";
  ALTER TABLE "entries" DROP COLUMN "origin";
  ALTER TABLE "entries" DROP COLUMN "source_url";
  ALTER TABLE "entries" DROP COLUMN "source_key";
  ALTER TABLE "entries" DROP COLUMN "source_hash";
  ALTER TABLE "entries" DROP COLUMN "edited";
  ALTER TABLE "entries" DROP COLUMN "deleted_at";
  ALTER TABLE "entries" DROP COLUMN "_status";
  DROP TYPE "public"."enum_entries_origin";
  DROP TYPE "public"."enum_entries_status";
  DROP TYPE "public"."enum__entries_v_version_origin";
  DROP TYPE "public"."enum__entries_v_version_status";`)
}

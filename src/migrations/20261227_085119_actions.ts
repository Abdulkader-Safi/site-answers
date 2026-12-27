import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_actions_fields_type" AS ENUM('text', 'longtext', 'email', 'phone', 'choice', 'datetime');
  CREATE TYPE "public"."enum_actions_blocks_api_method" AS ENUM('POST', 'PUT');
  CREATE TYPE "public"."enum_actions_blocks_api_body_type" AS ENUM('json', 'form');
  CREATE TYPE "public"."enum_actions_blocks_api_preset" AS ENUM('generic', 'payload');
  CREATE TYPE "public"."enum_submissions_deliveries_kind" AS ENUM('email', 'api');
  CREATE TYPE "public"."enum_submissions_deliveries_status" AS ENUM('pending', 'sent', 'failed');
  CREATE TYPE "public"."enum_submissions_status" AS ENUM('new', 'replied', 'closed');
  CREATE TABLE "actions_key_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "actions_fields" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"type" "enum_actions_fields_type" DEFAULT 'text' NOT NULL,
  	"prompt" varchar NOT NULL,
  	"required" boolean DEFAULT true,
  	"name" varchar
  );
  
  CREATE TABLE "actions_blocks_email_to" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL
  );
  
  CREATE TABLE "actions_blocks_email" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"subject" varchar DEFAULT 'New request from the website' NOT NULL,
  	"reply_to" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "actions_blocks_api_mapping" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"field" varchar NOT NULL,
  	"target" varchar NOT NULL
  );
  
  CREATE TABLE "actions_blocks_api_headers" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"value" varchar,
  	"secret" boolean DEFAULT true
  );
  
  CREATE TABLE "actions_blocks_api" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"url" varchar NOT NULL,
  	"method" "enum_actions_blocks_api_method" DEFAULT 'POST' NOT NULL,
  	"body_type" "enum_actions_blocks_api_body_type" DEFAULT 'json' NOT NULL,
  	"preset" "enum_actions_blocks_api_preset" DEFAULT 'generic' NOT NULL,
  	"form_id" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "actions_blocks_link" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "actions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"project_id" integer,
  	"name" varchar NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"priority" numeric DEFAULT 0 NOT NULL,
  	"intro" varchar,
  	"success_text" varchar DEFAULT 'Thanks. Your request was sent.' NOT NULL,
  	"secrets" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "actions_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "submissions_deliveries" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_submissions_deliveries_kind" NOT NULL,
  	"result" varchar NOT NULL,
  	"status" "enum_submissions_deliveries_status" DEFAULT 'pending' NOT NULL,
  	"tries" numeric DEFAULT 0 NOT NULL,
  	"last_error" varchar
  );
  
  CREATE TABLE "submissions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"project_id" integer,
  	"status" "enum_submissions_status" DEFAULT 'new' NOT NULL,
  	"action_name" varchar NOT NULL,
  	"action_id" integer,
  	"conversation_id" integer,
  	"page_url" varchar,
  	"field_labels" jsonb NOT NULL,
  	"data" jsonb NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "projects" ADD COLUMN "contact_action_id" integer;
  ALTER TABLE "entries" ADD COLUMN "action_id" integer;
  ALTER TABLE "_entries_v" ADD COLUMN "version_action_id" integer;
  ALTER TABLE "actions_key_groups" ADD CONSTRAINT "actions_key_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."actions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "actions_fields" ADD CONSTRAINT "actions_fields_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."actions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "actions_blocks_email_to" ADD CONSTRAINT "actions_blocks_email_to_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."actions_blocks_email"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "actions_blocks_email" ADD CONSTRAINT "actions_blocks_email_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."actions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "actions_blocks_api_mapping" ADD CONSTRAINT "actions_blocks_api_mapping_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."actions_blocks_api"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "actions_blocks_api_headers" ADD CONSTRAINT "actions_blocks_api_headers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."actions_blocks_api"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "actions_blocks_api" ADD CONSTRAINT "actions_blocks_api_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."actions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "actions_blocks_link" ADD CONSTRAINT "actions_blocks_link_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."actions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "actions" ADD CONSTRAINT "actions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "actions_texts" ADD CONSTRAINT "actions_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."actions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "submissions_deliveries" ADD CONSTRAINT "submissions_deliveries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "submissions" ADD CONSTRAINT "submissions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "submissions" ADD CONSTRAINT "submissions_action_id_actions_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."actions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "submissions" ADD CONSTRAINT "submissions_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "actions_key_groups_order_idx" ON "actions_key_groups" USING btree ("_order");
  CREATE INDEX "actions_key_groups_parent_id_idx" ON "actions_key_groups" USING btree ("_parent_id");
  CREATE INDEX "actions_fields_order_idx" ON "actions_fields" USING btree ("_order");
  CREATE INDEX "actions_fields_parent_id_idx" ON "actions_fields" USING btree ("_parent_id");
  CREATE INDEX "actions_blocks_email_to_order_idx" ON "actions_blocks_email_to" USING btree ("_order");
  CREATE INDEX "actions_blocks_email_to_parent_id_idx" ON "actions_blocks_email_to" USING btree ("_parent_id");
  CREATE INDEX "actions_blocks_email_order_idx" ON "actions_blocks_email" USING btree ("_order");
  CREATE INDEX "actions_blocks_email_parent_id_idx" ON "actions_blocks_email" USING btree ("_parent_id");
  CREATE INDEX "actions_blocks_email_path_idx" ON "actions_blocks_email" USING btree ("_path");
  CREATE INDEX "actions_blocks_api_mapping_order_idx" ON "actions_blocks_api_mapping" USING btree ("_order");
  CREATE INDEX "actions_blocks_api_mapping_parent_id_idx" ON "actions_blocks_api_mapping" USING btree ("_parent_id");
  CREATE INDEX "actions_blocks_api_headers_order_idx" ON "actions_blocks_api_headers" USING btree ("_order");
  CREATE INDEX "actions_blocks_api_headers_parent_id_idx" ON "actions_blocks_api_headers" USING btree ("_parent_id");
  CREATE INDEX "actions_blocks_api_order_idx" ON "actions_blocks_api" USING btree ("_order");
  CREATE INDEX "actions_blocks_api_parent_id_idx" ON "actions_blocks_api" USING btree ("_parent_id");
  CREATE INDEX "actions_blocks_api_path_idx" ON "actions_blocks_api" USING btree ("_path");
  CREATE INDEX "actions_blocks_link_order_idx" ON "actions_blocks_link" USING btree ("_order");
  CREATE INDEX "actions_blocks_link_parent_id_idx" ON "actions_blocks_link" USING btree ("_parent_id");
  CREATE INDEX "actions_blocks_link_path_idx" ON "actions_blocks_link" USING btree ("_path");
  CREATE INDEX "actions_project_idx" ON "actions" USING btree ("project_id");
  CREATE INDEX "actions_updated_at_idx" ON "actions" USING btree ("updated_at");
  CREATE INDEX "actions_created_at_idx" ON "actions" USING btree ("created_at");
  CREATE INDEX "actions_texts_order_parent" ON "actions_texts" USING btree ("order","parent_id");
  CREATE INDEX "actions_texts_parent_idx" ON "actions_texts" USING btree ("parent_id");
  CREATE INDEX "submissions_deliveries_order_idx" ON "submissions_deliveries" USING btree ("_order");
  CREATE INDEX "submissions_deliveries_parent_id_idx" ON "submissions_deliveries" USING btree ("_parent_id");
  CREATE INDEX "submissions_project_idx" ON "submissions" USING btree ("project_id");
  CREATE INDEX "submissions_status_idx" ON "submissions" USING btree ("status");
  CREATE INDEX "submissions_action_idx" ON "submissions" USING btree ("action_id");
  CREATE INDEX "submissions_conversation_idx" ON "submissions" USING btree ("conversation_id");
  CREATE INDEX "submissions_updated_at_idx" ON "submissions" USING btree ("updated_at");
  CREATE INDEX "submissions_created_at_idx" ON "submissions" USING btree ("created_at");
  CREATE INDEX "submissions_deleted_at_idx" ON "submissions" USING btree ("deleted_at");
  ALTER TABLE "projects" ADD CONSTRAINT "projects_contact_action_id_actions_id_fk" FOREIGN KEY ("contact_action_id") REFERENCES "public"."actions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "entries" ADD CONSTRAINT "entries_action_id_actions_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."actions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_entries_v" ADD CONSTRAINT "_entries_v_version_action_id_actions_id_fk" FOREIGN KEY ("version_action_id") REFERENCES "public"."actions"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "projects_contact_action_idx" ON "projects" USING btree ("contact_action_id");
  CREATE INDEX "entries_action_idx" ON "entries" USING btree ("action_id");
  CREATE INDEX "_entries_v_version_version_action_idx" ON "_entries_v" USING btree ("version_action_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "actions_key_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "actions_fields" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "actions_blocks_email_to" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "actions_blocks_email" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "actions_blocks_api_mapping" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "actions_blocks_api_headers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "actions_blocks_api" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "actions_blocks_link" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "actions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "actions_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "submissions_deliveries" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "submissions" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "actions_key_groups" CASCADE;
  DROP TABLE "actions_fields" CASCADE;
  DROP TABLE "actions_blocks_email_to" CASCADE;
  DROP TABLE "actions_blocks_email" CASCADE;
  DROP TABLE "actions_blocks_api_mapping" CASCADE;
  DROP TABLE "actions_blocks_api_headers" CASCADE;
  DROP TABLE "actions_blocks_api" CASCADE;
  DROP TABLE "actions_blocks_link" CASCADE;
  DROP TABLE "actions" CASCADE;
  DROP TABLE "actions_texts" CASCADE;
  DROP TABLE "submissions_deliveries" CASCADE;
  DROP TABLE "submissions" CASCADE;
  ALTER TABLE "projects" DROP CONSTRAINT "projects_contact_action_id_actions_id_fk";
  
  ALTER TABLE "entries" DROP CONSTRAINT "entries_action_id_actions_id_fk";
  
  ALTER TABLE "_entries_v" DROP CONSTRAINT "_entries_v_version_action_id_actions_id_fk";
  
  DROP INDEX "projects_contact_action_idx";
  DROP INDEX "entries_action_idx";
  DROP INDEX "_entries_v_version_version_action_idx";
  ALTER TABLE "projects" DROP COLUMN "contact_action_id";
  ALTER TABLE "entries" DROP COLUMN "action_id";
  ALTER TABLE "_entries_v" DROP COLUMN "version_action_id";
  DROP TYPE "public"."enum_actions_fields_type";
  DROP TYPE "public"."enum_actions_blocks_api_method";
  DROP TYPE "public"."enum_actions_blocks_api_body_type";
  DROP TYPE "public"."enum_actions_blocks_api_preset";
  DROP TYPE "public"."enum_submissions_deliveries_kind";
  DROP TYPE "public"."enum_submissions_deliveries_status";
  DROP TYPE "public"."enum_submissions_status";`)
}

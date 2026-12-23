import { sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }) {
  await db.execute(sql`
   CREATE TABLE "site_codes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"google" varchar,
  	"pinterest" varchar,
  	"meta" varchar,
  	"bing" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  `)
}

export async function down({ db, payload, req }) {
  await db.execute(sql`
   DROP TABLE "site_codes" CASCADE;`)
}

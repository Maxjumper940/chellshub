import { getDb } from "@/lib/db";
import type { Helper, HelperInput } from "@/lib/helpers";
import { decodeSections, encodeSections } from "@/lib/sections";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function mapHelper(row: Record<string, unknown>): Helper {
  return {
    id: text(row.id),
    email: text(row.email).trim().toLowerCase(),
    name: text(row.name),
    sections: decodeSections(row.sections),
    paused: row.paused === 1 || row.paused === true,
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

export function listHelpers(): Helper[] {
  const rows = getDb().prepare("SELECT * FROM helpers ORDER BY created_at DESC, email COLLATE NOCASE ASC").all();
  return rows.map(mapHelper);
}

export function getHelperByEmail(email: string): Helper | null {
  const row = getDb().prepare("SELECT * FROM helpers WHERE email = ?").get(email.trim().toLowerCase());
  return row ? mapHelper(row) : null;
}

export function getHelper(id: string): Helper | null {
  const row = getDb().prepare("SELECT * FROM helpers WHERE id = ?").get(id);
  return row ? mapHelper(row) : null;
}

export function createHelper(input: HelperInput): Helper {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const email = input.email.trim().toLowerCase();
  getDb()
    .prepare(
      `INSERT INTO helpers (id, email, name, sections, paused, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`,
    )
    .run(id, email, input.name, encodeSections(input.sections), now, now);
  const helper = getHelper(id);
  if (!helper) throw new Error("Helper was not saved.");
  return helper;
}

export function updateHelper(id: string, input: HelperInput): Helper | null {
  const existing = getHelper(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  getDb()
    .prepare("UPDATE helpers SET name = ?, sections = ?, updated_at = ? WHERE id = ?")
    .run(input.name, encodeSections(input.sections), now, id);
  return getHelper(id);
}

export function setHelperPaused(id: string, paused: boolean): Helper | null {
  const existing = getHelper(id);
  if (!existing) return null;
  getDb()
    .prepare("UPDATE helpers SET paused = ?, updated_at = ? WHERE id = ?")
    .run(paused ? 1 : 0, new Date().toISOString(), id);
  return getHelper(id);
}

export function removeHelper(id: string): boolean {
  const result = getDb().prepare("DELETE FROM helpers WHERE id = ?").run(id);
  return Number(result.changes) > 0;
}

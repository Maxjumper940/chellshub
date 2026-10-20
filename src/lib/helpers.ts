import type { SectionId } from "@/lib/sections";
import { storageMode } from "@/lib/supabase/env";

export type Helper = {
  id: string;
  email: string;
  name: string;
  sections: SectionId[];
  paused: boolean;
  createdAt: string;
  updatedAt: string;
};

export type HelperInput = {
  email: string;
  name: string;
  sections: SectionId[];
};

export async function listHelpers(): Promise<Helper[]> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/helpers");
    return store.listHelpers();
  }
  const store = await import("@/lib/sqlite/helpers");
  return store.listHelpers();
}

export async function getHelperByEmail(email: string): Promise<Helper | null> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/helpers");
    return store.getHelperByEmail(email);
  }
  const store = await import("@/lib/sqlite/helpers");
  return store.getHelperByEmail(email);
}

export async function getHelper(id: string): Promise<Helper | null> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/helpers");
    return store.getHelper(id);
  }
  const store = await import("@/lib/sqlite/helpers");
  return store.getHelper(id);
}

export async function createHelper(input: HelperInput): Promise<Helper> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/helpers");
    return store.createHelper(input);
  }
  const store = await import("@/lib/sqlite/helpers");
  return store.createHelper(input);
}

export async function updateHelper(id: string, input: HelperInput): Promise<Helper | null> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/helpers");
    return store.updateHelper(id, input);
  }
  const store = await import("@/lib/sqlite/helpers");
  return store.updateHelper(id, input);
}

export async function setHelperPaused(id: string, paused: boolean): Promise<Helper | null> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/helpers");
    return store.setHelperPaused(id, paused);
  }
  const store = await import("@/lib/sqlite/helpers");
  return store.setHelperPaused(id, paused);
}

export async function removeHelper(id: string): Promise<boolean> {
  if (storageMode() === "supabase") {
    const store = await import("@/lib/supabase/helpers");
    return store.removeHelper(id);
  }
  const store = await import("@/lib/sqlite/helpers");
  return store.removeHelper(id);
}

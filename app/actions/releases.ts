"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/dal";
import { createRelease, updateRelease, updateReleaseStatus, movePoint, deleteRelease, saveBacklog } from "@/lib/releases";
import { actionError, type Res } from "@/lib/action";

export async function createReleaseAction(input: {
  title: string;
  scheduledDate: string;
  points: string;
  usPoints: string;
  resources: string;
  status: string;
  developers?: string;
  repos?: string;
}): Promise<Res> {
  try {
    await requireAdmin();
    if (!input.title.trim() || !input.scheduledDate) return { ok: false, error: "Add a title and a date." };
    await createRelease({
      title: input.title.trim(),
      scheduledDate: input.scheduledDate,
      points: input.points || "",
      usPoints: input.usPoints || "",
      resources: input.resources || "",
      status: input.status || "scheduled",
      developers: input.developers || "",
      repos: input.repos || "",
    });
    revalidatePath("/releases");
    return { ok: true, message: "Release added" };
  } catch (e) {
    return actionError(e);
  }
}

export async function updateReleaseAction(input: {
  id: string;
  title: string;
  scheduledDate: string;
  points: string;
  usPoints: string;
  resources: string;
  status: string;
  developers?: string;
  repos?: string;
}): Promise<Res> {
  try {
    await requireAdmin();
    if (!input.id) return { ok: false, error: "Missing release." };
    if (!input.title.trim() || !input.scheduledDate) return { ok: false, error: "Add a title and a date." };
    await updateRelease(input.id, {
      title: input.title.trim(),
      scheduledDate: input.scheduledDate,
      points: input.points || "",
      usPoints: input.usPoints || "",
      resources: input.resources || "",
      status: input.status || "scheduled",
      developers: input.developers || "",
      repos: input.repos || "",
    });
    revalidatePath("/releases");
    return { ok: true, message: "Release updated" };
  } catch (e) {
    return actionError(e);
  }
}

export async function saveBacklogAction(input: { points: string }): Promise<Res> {
  try {
    await requireAdmin();
    await saveBacklog(input.points || "");
    revalidatePath("/releases");
    return { ok: true, message: "Backlog saved" };
  } catch (e) {
    return actionError(e);
  }
}

export async function updateReleaseStatusAction(input: { id: string; status: string }): Promise<Res> {
  try {
    await requireAdmin();
    await updateReleaseStatus(input.id, input.status);
    revalidatePath("/releases");
    return { ok: true, message: "Updated" };
  } catch (e) {
    return actionError(e);
  }
}

export async function movePointAction(input: { fromId: string; toId: string; index: number }): Promise<Res> {
  try {
    await requireAdmin();
    if (!input.fromId || !input.toId) return { ok: false, error: "Pick a release to move it to." };
    const ok = await movePoint(input.fromId, input.toId, input.index);
    if (!ok) return { ok: false, error: "Couldn't move that point." };
    revalidatePath("/releases");
    return { ok: true, message: "Point moved" };
  } catch (e) {
    return actionError(e);
  }
}

export async function deleteReleaseAction(input: { id: string }): Promise<Res> {
  try {
    await requireAdmin();
    await deleteRelease(input.id);
    revalidatePath("/releases");
    return { ok: true, message: "Removed" };
  } catch (e) {
    return actionError(e);
  }
}

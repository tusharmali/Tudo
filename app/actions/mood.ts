"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/dal";
import { setMood } from "@/lib/mood";
import { actionError, type Res } from "@/lib/action";

/** Self: log (or change) your mood for today. 1-tap from the dashboard. */
export async function setMoodAction(input: { mood: string }): Promise<Res> {
  try {
    const u = await requireUser();
    await setMood(u.sub, input.mood);
    revalidatePath("/dashboard");
    return { ok: true, message: "Thanks for sharing 💜" };
  } catch (e) {
    return actionError(e);
  }
}

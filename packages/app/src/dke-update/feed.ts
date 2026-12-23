import { z } from "zod";

const releaseSchema = z.object({
  versionCode: z.number().int().positive(),
  version: z.string().min(1),
  // A bare file name, so a release can only come from the feed's own folder.
  apk: z.string().regex(/^[\w.-]+\.apk$/),
  size: z.number().int().positive(),
  notes: z.array(z.string()).default([]),
});

export type DkeRelease = z.infer<typeof releaseSchema>;

/** The feed's release when it is newer than the installed build, else null. */
export function pickNewerRelease(feed: unknown, installedVersionCode: number): DkeRelease | null {
  const parsed = releaseSchema.safeParse(feed);
  return parsed.success && parsed.data.versionCode > installedVersionCode ? parsed.data : null;
}

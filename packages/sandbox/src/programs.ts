import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { type SdkLocalnetProgramPaths, resolveSdkLocalnetProgramPaths } from "@ellipsis-labs/rise/litesvm";
import { z } from "zod";

const PinnedProgramSchema = z.object({
  file: z.string().regex(/^[a-z_]+\.so$/),
  programId: z.string(),
  programDataAddress: z.string(),
  lastDeploySlot: z.string(),
  fetchedAtSlot: z.number().int(),
  bytes: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export const ProgramManifestSchema = z.object({
  source: z.string(),
  fetchedAt: z.string(),
  programs: z.array(PinnedProgramSchema).length(4),
});
export type ProgramManifest = z.infer<typeof ProgramManifestSchema>;
export type PinnedProgram = z.infer<typeof PinnedProgramSchema>;

const MARKER = "fixtures/phoenix-programs.json";

export const findRepoRoot = (start: string = process.env.RIVORN_ROOT ?? process.cwd()): string => {
  let current = resolve(start);
  for (;;) {
    if (existsSync(resolve(current, MARKER))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      throw new Error(`could not find ${MARKER} above ${start}; set RIVORN_ROOT to the repository root`);
    }
    current = parent;
  }
};

export const REPO_ROOT = findRepoRoot();
export const PINNED_MANIFEST_PATH = resolve(REPO_ROOT, MARKER);
export const DEFAULT_PROGRAMS_DIR = resolve(REPO_ROOT, ".phoenix-programs");

export const loadPinnedManifest = (path: string = PINNED_MANIFEST_PATH): ProgramManifest =>
  ProgramManifestSchema.parse(JSON.parse(readFileSync(path, "utf8")));

const pinFor = (manifest: ProgramManifest, file: string): PinnedProgram => {
  const pin = manifest.programs.find((program) => program.file === file);
  if (!pin) {
    throw new Error(`pinned manifest has no entry for ${file}`);
  }
  return pin;
};

export const verifyProgramFile = (dir: string, pin: PinnedProgram): string => {
  const path = resolve(dir, pin.file);
  if (!existsSync(path)) {
    throw new Error(`missing Phoenix program binary ${path}; run pnpm programs:fetch`);
  }
  const bytes = readFileSync(path);
  const digest = createHash("sha256").update(bytes).digest("hex");
  if (digest !== pin.sha256 || bytes.length !== pin.bytes) {
    throw new Error(`Phoenix program ${pin.file} does not match the pinned sha256 ${pin.sha256}; found ${digest}`);
  }
  return path;
};

export interface VerifiedPrograms {
  readonly paths: SdkLocalnetProgramPaths;
  readonly manifest: ProgramManifest;
}

export const verifiedProgramPaths = (dir: string = process.env.RIVORN_PHOENIX_PROGRAMS_DIR ?? DEFAULT_PROGRAMS_DIR): VerifiedPrograms => {
  const manifest = loadPinnedManifest();
  const path = (file: string) => verifyProgramFile(dir, pinFor(manifest, file));
  const paths = resolveSdkLocalnetProgramPaths({
    programPaths: {
      phoenixEternal: path("phoenix_eternal.so"),
      ember: path("phoenix_ember_program.so"),
      hawkeye: path("phoenix_hawkeye.so"),
      flight: path("phoenix_flight.so"),
    },
  });
  return { paths, manifest };
};

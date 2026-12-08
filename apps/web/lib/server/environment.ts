import { type ExecutionEnvironment, loadCapture, loadRecoveryLab, verifiedProgramPaths } from "@rivorn/sandbox";

let cached: ExecutionEnvironment | null = null;

export const sandboxEnvironment = (): ExecutionEnvironment => {
  if (!cached) {
    cached = { capture: loadCapture(), lab: loadRecoveryLab(), programs: verifiedProgramPaths() };
  }
  return cached;
};

export const pinnedProgramRefs = (environment: ExecutionEnvironment) =>
  environment.programs.manifest.programs.map(({ file, programId, sha256 }) => ({ file, programId, sha256 }));

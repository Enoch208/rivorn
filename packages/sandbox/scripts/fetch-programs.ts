import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { getAddressDecoder } from "@solana/kit";
import { z } from "zod";

const RPC_URL = process.env.PHOENIX_MAINNET_RPC_URL ?? "https://api.mainnet-beta.solana.com";
const OUT_DIR = resolve(import.meta.dirname, "../../../.phoenix-programs");
const UPGRADEABLE_LOADER = "BPFLoaderUpgradeab1e11111111111111111111111";
const PROGRAM_DATA_HEADER_BYTES = 45;

const PROGRAMS = [
  { file: "phoenix_eternal.so", programId: "EtrnLzgbS7nMMy5fbD42kXiUzGg8XQzJ972Xtk1cjWih" },
  { file: "phoenix_ember_program.so", programId: "EMBERpYNE6ehWmXymZZS2skiFmCa9V5dp14e1iduM5qy" },
  { file: "phoenix_hawkeye.so", programId: "RiSeVw3ZjNfsaXPRb4mgaqYaEEt41pNNJoDvVh7pgQj" },
  { file: "phoenix_flight.so", programId: "F1ightu9cujFYo34k9CabifLrJT8qzfDVM2Q7BqhJn2W" },
] as const;

const AccountInfoResponse = z.object({
  result: z.object({
    context: z.object({ slot: z.number() }),
    value: z.object({
      owner: z.string(),
      executable: z.boolean(),
      data: z.tuple([z.string(), z.literal("base64")]),
    }),
  }),
});

const fetchAccount = async (address: string) => {
  const response = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getAccountInfo",
      params: [address, { encoding: "base64", commitment: "finalized" }],
    }),
  });
  if (!response.ok) {
    throw new Error(`getAccountInfo ${address} failed with HTTP ${response.status}`);
  }
  const parsed = AccountInfoResponse.parse(await response.json());
  if (parsed.result.value.owner !== UPGRADEABLE_LOADER) {
    throw new Error(`${address} is owned by ${parsed.result.value.owner}, not the upgradeable loader`);
  }
  return { slot: parsed.result.context.slot, data: Buffer.from(parsed.result.value.data[0], "base64") };
};

const programDataAddress = (programAccount: Buffer): string => {
  if (programAccount.readUInt32LE(0) !== 2) {
    throw new Error("program account is not an upgradeable Program state");
  }
  return getAddressDecoder().decode(programAccount.subarray(4, 36));
};

const dumpProgram = async (programId: string) => {
  const program = await fetchAccount(programId);
  const dataAddress = programDataAddress(program.data);
  const programData = await fetchAccount(dataAddress);
  if (programData.data.readUInt32LE(0) !== 3) {
    throw new Error(`${dataAddress} is not an upgradeable ProgramData state`);
  }
  const deploySlot = programData.data.readBigUInt64LE(4);
  return { dataAddress, deploySlot, slot: programData.slot, elf: programData.data.subarray(PROGRAM_DATA_HEADER_BYTES) };
};

mkdirSync(OUT_DIR, { recursive: true });
const manifest = [];
for (const program of PROGRAMS) {
  const dumped = await dumpProgram(program.programId);
  writeFileSync(resolve(OUT_DIR, program.file), dumped.elf);
  manifest.push({
    file: program.file,
    programId: program.programId,
    programDataAddress: dumped.dataAddress,
    lastDeploySlot: dumped.deploySlot.toString(),
    fetchedAtSlot: dumped.slot,
    bytes: dumped.elf.length,
    sha256: createHash("sha256").update(dumped.elf).digest("hex"),
  });
}
const record = { source: RPC_URL, fetchedAt: new Date().toISOString(), programs: manifest };
writeFileSync(resolve(OUT_DIR, "manifest.json"), `${JSON.stringify(record, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(record, null, 2)}\n`);

import demoReceipt from "../../../receipts/demo-receipt.json";
import { EntryPage } from "@/components/workstation/EntryPage";
import { recordedResult } from "@/lib/recorded";

export default function Page() {
  return <EntryPage recorded={recordedResult(demoReceipt)} />;
}

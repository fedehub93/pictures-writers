import "dotenv/config";

import {
  addressCheckExitCode,
  checkMediaAddresses,
  formatAddressCheckReport,
} from "@/modules/media/server/address-check";

/**
 * Read-only: requests the canonical address of every stored file, prints the
 * totals and names the first failure. Exits non-zero when any address did not
 * answer below 400, so it can gate the purge, a restore or a delivery change.
 * It takes no arguments and writes nothing.
 */
async function main() {
  const report = await checkMediaAddresses();

  for (const line of formatAddressCheckReport(report)) console.log(line);

  process.exitCode = addressCheckExitCode(report);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

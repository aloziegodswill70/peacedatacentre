import "dotenv/config";

const accountId = process.env.R2_ACCOUNT_ID?.trim();
const endpointValue = process.env.R2_ENDPOINT?.trim();

if (!accountId || !endpointValue) {
  throw new Error("R2_ACCOUNT_ID or R2_ENDPOINT is missing.");
}

let endpoint: URL;

try {
  endpoint = new URL(endpointValue);
} catch {
  throw new Error("R2_ENDPOINT is not a valid URL.");
}

const expectedHost = `${accountId}.r2.cloudflarestorage.com`;

console.log("\n--- R2 ENDPOINT DIAGNOSTICS ---");
console.log("HTTPS protocol:", endpoint.protocol === "https:" ? "PASS" : "FAIL");
console.log("Expected endpoint format:", "https://<ACCOUNT_ID>.r2.cloudflarestorage.com");
console.log("Endpoint hostname matches Account ID:", endpoint.hostname.toLowerCase() === expectedHost.toLowerCase() ? "PASS" : "FAIL");
console.log("Endpoint has no extra path:", endpoint.pathname === "/" ? "PASS" : "CHECK");
console.log("Account ID length:", accountId.length);
console.log("Account ID format:", /^[a-f0-9]{32}$/i.test(accountId) ? "PASS" : "CHECK");

if (endpoint.protocol !== "https:" || endpoint.hostname.toLowerCase() !== expectedHost.toLowerCase()) {
  console.log("\nPlease correct R2_ENDPOINT using the expected format.");
} else {
  console.log("\nEndpoint configuration looks correct.");
}

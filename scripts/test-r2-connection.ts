import "dotenv/config";
import {
  S3Client,
  HeadBucketCommand,
} from "@aws-sdk/client-s3";

async function main() {
  const required = [
    "R2_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET_NAME",
    "R2_ENDPOINT",
  ];

  for (const key of required) {
    if (!process.env[key]) {
      throw new Error(`Missing environment variable: ${key}`);
    }
  }

  const client = new S3Client({
    region: "auto",
    endpoint: process.env.R2_ENDPOINT!,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });

  try {
    console.log("Testing Cloudflare R2 connection...");

    await client.send(
      new HeadBucketCommand({
        Bucket: process.env.R2_BUCKET_NAME!,
      }),
    );

    console.log("SUCCESS: PeaceDataCenter connected to Cloudflare R2.");
    console.log(`Bucket: ${process.env.R2_BUCKET_NAME}`);
  } finally {
    client.destroy();
  }
}

main().catch((error: unknown) => {
  console.error("R2 CONNECTION FAILED.");

  if (error instanceof Error) {
    console.error("Error:", error.name);
    console.error("Message:", error.message);
  }

  process.exitCode = 1;
});

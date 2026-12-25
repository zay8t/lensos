// Vercel runs this instead of `build` (npm script "vercel-build").
// Production: apply pending migrations and the demo stores, then build.
// Previews: build only, so a preview can never change the production database.
import { execSync } from "node:child_process";

const run = (command) => execSync(command, { stdio: "inherit" });

// Newer npm versions can skip install scripts, so do not rely on `postinstall`.
run("npx prisma generate");

if (process.env.VERCEL_ENV === "production") {
  if (!process.env.DATABASE_URL) {
    console.error(
      "DATABASE_URL is missing. Connect a Neon database to this project for the Production environment, then redeploy.",
    );
    process.exit(1);
  }
  run("npx prisma migrate deploy");
  run("npx prisma db seed");
}

run("npx next build");

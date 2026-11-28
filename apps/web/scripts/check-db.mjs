// Runs before migrations on Vercel: fail early with a clear message when no database is attached.
if (!process.env.DATABASE_URL_UNPOOLED && !process.env.DATABASE_URL) {
  console.error(
    "\n✖ No database configured (DATABASE_URL is empty).\n" +
      "  In Vercel: Storage → Create Database → Neon → connect it to this project, then redeploy.\n" +
      "  See docs/DEPLOY_VERCEL.md, step 3.\n",
  );
  process.exit(1);
}

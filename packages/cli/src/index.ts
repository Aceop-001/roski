// @roski/cli entry — `roski <command>`; see src/run.ts. Exit codes: 0 ok, 1 not_found, 2 transport/usage.
import { run } from "./run.js";

process.exitCode = await run(process.argv.slice(2));

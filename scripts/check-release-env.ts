import { releaseConfigErrors } from "../src/server/release-env";

const problems = releaseConfigErrors(process.env);
if (problems.length) {
  for (const problem of problems) console.error(problem);
  process.exitCode = 1;
} else {
  console.log("Release environment configuration validated without printing secrets.");
}

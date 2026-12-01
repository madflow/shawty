#!/usr/bin/env node
import { createProgram } from "./program.js";
import { failureMessage } from "./services/admin.js";

try {
  await createProgram().parseAsync(process.argv);
} catch (error) {
  console.error(failureMessage(error));
  process.exitCode = 1;
}

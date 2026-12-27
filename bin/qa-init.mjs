#!/usr/bin/env node
import { main } from '../src/cli/main.mjs';
import { showFailure } from '../src/core/common.mjs';

try {
  await main(process.argv.slice(2));
} catch (error) {
  showFailure(error);
}

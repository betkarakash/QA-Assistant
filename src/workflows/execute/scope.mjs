import path from 'node:path';
import { check, slash } from '../../core/common.mjs';
import { checkID } from '../../services/preferences.mjs';

export function executeScope(ctx) {
  const { flags, inventory } = ctx;
  const selection = { ...ctx.selection };
  check(!(flags.feature && flags.spec), 'EX02', 'Select either --feature or --spec, not both.');
  if (flags.feature) {
    const feature = checkID(flags.feature, 'EX02');
    const files = inventory.specs.filter(name => {
      const base = path.posix.basename(name);
      return base.replace(/\.(spec|test)\.[cm]?[jt]s$/, '') === feature;
    });
    check(files.length, 'EX02', 'No exact specification files for feature ' + feature + '.');
    selection.files = files;
  } else if (flags.spec) {
    const file = slash(flags.spec);
    check(inventory.specs.includes(file), 'EX02', 'Use an exact project-relative specification path from inspect.');
    selection.files = [file];
  }
  if (flags.tag) selection.tag = flags.tag;
  return selection;
}

import { readFileSync } from 'node:fs';

export function loginCandidate() {
  const plan = {
    "summary": "AC-01. The sample application must reject an incorrect access code.",
    "cases": [
      {
        "id": "LOGIN-UI-01",
        "layer": "ui",
        "expect": "The form displays Invalid sign-in."
      },
      {
        "id": "LOGIN-API-01",
        "layer": "api",
        "expect": "POST /session returns 401 and Invalid sign-in."
      }
    ]
  };
  const files = {};
  for (const { layer } of plan.cases) {
    const name = 'tests/' + layer + '/login.spec.js';
    files[name] = readFileSync(new URL('./demo/' + name + '.txt', import.meta.url), 'utf8');
  }
  return { ...plan, files };
}

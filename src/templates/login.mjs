import { readFileSync } from 'node:fs';

export const demoEvidence = 'The sample application must reject an incorrect access code.';

export function loginCandidate(language = 'js') {
  const plan = {
    "summary": "AC-01. " + demoEvidence,
    "criteria": [{ id: "AC-01", evidence: demoEvidence }],
    "gaps": [],
    "cases": [
      {
        "id": "LOGIN-UI-01",
        "layer": "ui",
        "criteriaIds": ["AC-01"],
        "expect": "The form displays Invalid sign-in."
      },
      {
        "id": "LOGIN-API-01",
        "layer": "api",
        "criteriaIds": ["AC-01"],
        "expect": "POST /session returns 401 and Invalid sign-in."
      }
    ]
  };
  const files = {};
  for (const { layer } of plan.cases) {
    const name = 'tests/' + layer + '/login.spec.' + language;
    files[name] = readFileSync(new URL('./demo/tests/' + layer + '/login.spec.js.txt', import.meta.url), 'utf8');
  }
  return { ...plan, files };
}

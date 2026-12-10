import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { FORBIDDEN_SHARED_KNOWLEDGE_PATTERNS } from './shared-consultation-knowledge-policy.mjs';

const START = '<!-- shared-account-consultation:start -->';
const END = '<!-- shared-account-consultation:end -->';
const GENERATED_START = '// shared-consultation-knowledge:start';
const GENERATED_END = '// shared-consultation-knowledge:end';
const DEFAULT_OUTPUT = fileURLToPath(new URL('../api/account-consultation.js', import.meta.url));
export function extractSharedConsultationKnowledge(source) {
  const start = source.indexOf(START);
  const end = source.indexOf(END);
  if (start < 0 || end < 0 || end <= start) {
    throw new Error('shared public knowledge markers are missing or out of order');
  }
  if (source.lastIndexOf(START) !== start || source.lastIndexOf(END) !== end) {
    throw new Error('shared public knowledge markers must be unique');
  }

  const section = source.slice(start + START.length, end).trim();
  const bullets = section.split('\n').map((line) => line.trim()).filter(Boolean);
  if (bullets.length < 10 || bullets.some((line) => !line.startsWith('- '))) {
    throw new Error('shared public knowledge must contain at least 10 bullet rules');
  }
  const knowledge = bullets.join('\n');
  for (const pattern of FORBIDDEN_SHARED_KNOWLEDGE_PATTERNS) {
    if (pattern.test(knowledge)) throw new Error(`unsafe shared knowledge matched ${pattern}`);
  }
  return { knowledge, ruleCount: bullets.length };
}

export function embedSharedConsultationKnowledge(current, knowledge) {
  const hash = createHash('sha256').update(knowledge).digest('hex');
  const generated = `${GENERATED_START}\n`
    + `const SHARED_CONSULTATION_KNOWLEDGE_SHA256 = ${JSON.stringify(hash)};\n`
    + `const SHARED_CONSULTATION_KNOWLEDGE = ${JSON.stringify(knowledge)};\n`
    + `${GENERATED_END}`;
  const generatedStart = current.indexOf(GENERATED_START);
  const generatedEnd = current.indexOf(GENERATED_END);
  if (generatedStart < 0 || generatedEnd < 0 || generatedEnd <= generatedStart) {
    throw new Error('generated knowledge markers are missing or out of order');
  }
  if (current.lastIndexOf(GENERATED_START) !== generatedStart || current.lastIndexOf(GENERATED_END) !== generatedEnd) {
    throw new Error('generated knowledge markers must be unique');
  }
  return {
    hash,
    next: current.slice(0, generatedStart)
      + generated
      + current.slice(generatedEnd + GENERATED_END.length),
  };
}

export function assertSharedConsultationKnowledgeCurrent(current, next) {
  if (current !== next) throw new Error('generated shared consultation knowledge is stale');
}

export async function main() {
  const checkOnly = process.argv.includes('--check');
  const sourcePath = process.env.SHARED_CONSULTATION_KNOWLEDGE_SOURCE;
  const outputPath = process.env.SHARED_CONSULTATION_KNOWLEDGE_OUTPUT || DEFAULT_OUTPUT;
  if (!sourcePath) throw new Error('SHARED_CONSULTATION_KNOWLEDGE_SOURCE is required');
  const source = await readFile(sourcePath, 'utf8');
  const current = await readFile(outputPath, 'utf8');
  const { knowledge, ruleCount } = extractSharedConsultationKnowledge(source);
  const { hash, next } = embedSharedConsultationKnowledge(current, knowledge);
  if (checkOnly) {
    assertSharedConsultationKnowledgeCurrent(current, next);
    process.stdout.write(`OK ${ruleCount} rules ${hash}\n`);
  } else {
    await writeFile(outputPath, next, 'utf8');
    process.stdout.write(`UPDATED ${ruleCount} rules ${hash}\n`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main();
}

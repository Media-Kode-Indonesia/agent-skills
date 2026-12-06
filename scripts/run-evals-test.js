#!/usr/bin/env node

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { materializeWorkspace, parseGraderReply, compactTrace } = require('./run-evals');

const RUNNER = path.join(__dirname, 'run-evals.js');

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function writeSkill(root, name, description) {
  const dir = path.join(root, 'skills', name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'SKILL.md'),
    `---\nname: ${name}\ndescription: ${description}\n---\n\n# ${name}\n`,
  );
}

function behavioralEval(files = ['project/context.txt']) {
  return {
    id: 1,
    prompt: 'Inspect the attached project and complete the requested work.',
    expected_output: 'A verified result grounded in the attached project',
    files,
    expectations: ['The attached project is inspected before reporting a result'],
  };
}

function completeCase(skillName, positivePrompt, topK = 1, files) {
  return {
    skill_name: skillName,
    trigger: {
      positive: [1, 2, 3].map(() => ({ prompt: positivePrompt, top_k: topK })),
      negative: [
        { prompt: 'unrelated banana request' },
        { prompt: 'unrelated orange request' },
      ],
    },
    evals: [behavioralEval(files)],
  };
}

function makeSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skills-run-evals-test-'));
  fs.mkdirSync(path.join(root, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(root, 'evals', 'cases'), { recursive: true });
  fs.mkdirSync(path.join(root, 'evals', 'fixtures', 'project'), { recursive: true });
  fs.copyFileSync(RUNNER, path.join(root, 'scripts', 'run-evals.js'));
  fs.writeFileSync(path.join(root, 'evals', 'fixtures', 'project', 'context.txt'), 'fixture\n');
  return root;
}

function run(root, args = [], env = process.env) {
  return spawnSync(process.execPath, [path.join(root, 'scripts', 'run-evals.js'), ...args], {
    cwd: root,
    encoding: 'utf8',
    env,
  });
}

const GRADING = {
  expectations: [{ text: 'The attached project is inspected', passed: true, evidence: 'Read context.txt' }],
  summary: { passed: 1, failed: 0, total: 1, pass_rate: 1 },
};

const TRACE_DONE = '{"type":"result","result":"done"}\n';

// A stand-in `claude` on PATH. Executor calls (--verbose) and grader calls
// are each logged with their stdin and answered in turn from their own list;
// the last answer repeats. An answer is stdout text, or { out, code } to exit
// non-zero.
function fakeClaude(root, graderReplies, executorReplies = [TRACE_DONE]) {
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  writeJson(path.join(bin, 'replies.json'), { grader: graderReplies, executor: executorReplies });
  const script = path.join(bin, 'claude');
  fs.writeFileSync(script, `#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const input = fs.readFileSync(0, 'utf8');
const args = process.argv.slice(2);
const role = args.includes('--verbose') ? 'executor' : 'grader';
const log = path.join(__dirname, role + '-calls.json');
const calls = fs.existsSync(log) ? JSON.parse(fs.readFileSync(log, 'utf8')) : [];
calls.push({ args, input });
fs.writeFileSync(log, JSON.stringify(calls));
const replies = JSON.parse(fs.readFileSync(path.join(__dirname, 'replies.json'), 'utf8'))[role];
const reply = replies[Math.min(calls.length, replies.length) - 1];
const { out, code } = typeof reply === 'string' ? { out: reply, code: 0 } : reply;
process.stdout.write(out);
process.exitCode = code;
`);
  fs.chmodSync(script, 0o755);
  const calls = (role) => {
    const log = path.join(bin, `${role}-calls.json`);
    return fs.existsSync(log) ? JSON.parse(fs.readFileSync(log, 'utf8')) : [];
  };
  return {
    env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}` },
    graderCalls: () => calls('grader').map((c) => c.args),
    graderInputs: () => calls('grader').map((c) => c.input),
  };
}

function behavioralSandbox(evalCount = 1) {
  const root = makeSandbox();
  writeSkill(root, 'alpha-skill', 'Handles alpha widgets. Use when changing alpha widgets.');
  const testCase = completeCase('alpha-skill', 'change alpha widget');
  for (let id = 2; id <= evalCount; id++) testCase.evals.push({ ...behavioralEval(), id });
  writeJson(path.join(root, 'evals', 'cases', 'alpha-skill.json'), testCase);
  return root;
}

const envelope = (fields) => JSON.stringify({ type: 'result', subtype: 'success', is_error: false, ...fields });

test('fails when a skill has no eval case file', () => {
  const root = makeSandbox();
  writeSkill(root, 'alpha-skill', 'Handles alpha widgets. Use when changing alpha widgets.');

  const result = run(root);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /no eval case file/);
});

test('fails when an eval case is below the required minimums', () => {
  const root = makeSandbox();
  writeSkill(root, 'alpha-skill', 'Handles alpha widgets. Use when changing alpha widgets.');
  writeJson(path.join(root, 'evals', 'cases', 'alpha-skill.json'), {
    skill_name: 'alpha-skill',
    trigger: {
      positive: [{ prompt: 'change alpha widget', top_k: 1 }],
      negative: [],
    },
    evals: [behavioralEval()],
  });

  const result = run(root);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /below required minimums/);
});

test('fails when a behavioral eval references a missing fixture', () => {
  const root = makeSandbox();
  writeSkill(root, 'alpha-skill', 'Handles alpha widgets. Use when changing alpha widgets.');
  writeJson(
    path.join(root, 'evals', 'cases', 'alpha-skill.json'),
    completeCase('alpha-skill', 'change alpha widget', 1, ['missing/project.txt']),
  );

  const result = run(root);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /fixture not found/);
});

test('requires fixtures for execution evals', () => {
  const root = makeSandbox();
  writeSkill(root, 'alpha-skill', 'Handles alpha widgets. Use when changing alpha widgets.');
  writeJson(
    path.join(root, 'evals', 'cases', 'alpha-skill.json'),
    completeCase('alpha-skill', 'change alpha widget', 1, []),
  );

  const result = run(root);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /needs a non-empty files\[\] fixture list/);
});

test('allows dialogue evals without fixtures', () => {
  const root = makeSandbox();
  writeSkill(root, 'alpha-skill', 'Handles alpha widgets. Use when changing alpha widgets.');
  const evalCase = completeCase('alpha-skill', 'change alpha widget');
  evalCase.evals = [{ ...behavioralEval([]), kind: 'dialogue' }];
  writeJson(path.join(root, 'evals', 'cases', 'alpha-skill.json'), evalCase);

  const result = run(root);

  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('rejects provisional execution evals', () => {
  const root = makeSandbox();
  writeSkill(root, 'alpha-skill', 'Handles alpha widgets. Use when changing alpha widgets.');
  const evalCase = completeCase('alpha-skill', 'change alpha widget');
  evalCase.evals[0].trust_level = 'provisional';
  writeJson(path.join(root, 'evals', 'cases', 'alpha-skill.json'), evalCase);

  const result = run(root);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /is still provisional/);
});

test('allows dialogue evals with a legacy provisional marker', () => {
  const root = makeSandbox();
  writeSkill(root, 'alpha-skill', 'Handles alpha widgets. Use when changing alpha widgets.');
  const evalCase = completeCase('alpha-skill', 'change alpha widget');
  evalCase.evals = [{ ...behavioralEval([]), kind: 'dialogue', trust_level: 'provisional' }];
  writeJson(path.join(root, 'evals', 'cases', 'alpha-skill.json'), evalCase);

  const result = run(root);

  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('rejects unknown behavioral eval kinds', () => {
  const root = makeSandbox();
  writeSkill(root, 'alpha-skill', 'Handles alpha widgets. Use when changing alpha widgets.');
  const evalCase = completeCase('alpha-skill', 'change alpha widget');
  evalCase.evals[0].kind = 'conversation';
  writeJson(path.join(root, 'evals', 'cases', 'alpha-skill.json'), evalCase);

  const result = run(root);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /unknown kind "conversation"/);
});

test('dry-runs a fixtureless dialogue eval', () => {
  const root = makeSandbox();
  writeSkill(root, 'alpha-skill', 'Handles alpha widgets. Use when changing alpha widgets.');
  const evalCase = completeCase('alpha-skill', 'change alpha widget');
  evalCase.evals = [{ ...behavioralEval([]), kind: 'dialogue' }];
  writeJson(path.join(root, 'evals', 'cases', 'alpha-skill.json'), evalCase);

  const result = run(root, ['--behavioral', 'alpha-skill', '--dry-run']);

  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /dialogue transcript/);
});

test('enforces the configured rank-1 floor', () => {
  const root = makeSandbox();
  writeSkill(root, 'alpha-skill', 'Handles widget work. Use when implementing widget changes.');
  writeSkill(
    root,
    'beta-skill',
    'Diagnoses urgent widget failures in production. Use when repairing urgent widget failures.',
  );
  writeJson(
    path.join(root, 'evals', 'cases', 'alpha-skill.json'),
    completeCase('alpha-skill', 'urgent widget failure production', 2),
  );
  writeJson(
    path.join(root, 'evals', 'cases', 'beta-skill.json'),
    completeCase('beta-skill', 'repair urgent widget failure', 1),
  );

  const passing = run(root, ['--min-rank1', '50']);
  const failing = run(root, ['--min-rank1', '60']);

  assert.equal(passing.status, 0, passing.stdout + passing.stderr);
  assert.equal(failing.status, 1, failing.stdout + failing.stderr);
  assert.match(failing.stdout, /below required 60%/);
});

test('rejects an invalid rank-1 floor', () => {
  const root = makeSandbox();

  const result = run(root, ['--min-rank1', '101']);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /--min-rank1 must be a number from 0 to 100/);
});

test('materializes a git baseline and applies a working-tree patch', () => {
  const workspace = materializeWorkspace({ files: ['git-workflow-and-versioning'] });
  try {
    const status = spawnSync('git', ['status', '--short'], { cwd: workspace, encoding: 'utf8' });
    const commits = spawnSync('git', ['rev-list', '--count', 'HEAD'], { cwd: workspace, encoding: 'utf8' });

    assert.equal(status.status, 0, status.stdout + status.stderr);
    assert.match(status.stdout, / M git-workflow-and-versioning\/app\.js/);
    assert.equal(commits.stdout.trim(), '1');
    assert.equal(fs.existsSync(path.join(workspace, '.eval')), false);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('reads the grading from the structured output of a grader reply', () => {
  assert.deepEqual(parseGraderReply(envelope({ result: '', structured_output: GRADING })), GRADING);
});

test('rejects grader replies without a valid structured grading', () => {
  // The free-text result is never parsed, even when it holds valid JSON.
  assert.equal(parseGraderReply(envelope({ result: JSON.stringify(GRADING) })), null);
  assert.equal(parseGraderReply(envelope({ is_error: true, result: 'API Error: overloaded' })), null);
  assert.equal(parseGraderReply(envelope({ structured_output: { expectations: [{ text: 'x' }] } })), null);
  assert.equal(parseGraderReply('{"expectations":[] Correction: {"oops"'), null);
});

test('grades through --json-schema and keeps the execution trace', () => {
  const root = behavioralSandbox();
  const claude = fakeClaude(root, [envelope({ structured_output: GRADING })]);

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 0, result.stdout + result.stderr);
  const calls = claude.graderCalls();
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].slice(0, 4), ['-p', '--output-format', 'json', '--json-schema']);
  assert.deepEqual(JSON.parse(calls[0][4]).required, ['expectations', 'summary']);
  const results = path.join(root, 'evals', 'results');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(results, 'alpha-skill.eval-1.grading.json'), 'utf8')), GRADING);
  assert.match(fs.readFileSync(path.join(results, 'alpha-skill.eval-1.trace.jsonl'), 'utf8'), /"result":"done"/);
});

test('regrades once, then fails and drops the previous grading', () => {
  const root = behavioralSandbox();
  const results = path.join(root, 'evals', 'results');
  writeJson(path.join(results, 'alpha-skill.eval-1.grading.json'), GRADING);
  const claude = fakeClaude(root, [envelope({ is_error: true, result: 'API Error: overloaded' })]);

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.equal(claude.graderCalls().length, 2);
  assert.match(result.stdout, /no valid grading 2 times/);
  assert.equal(fs.existsSync(path.join(results, 'alpha-skill.eval-1.grading.json')), false);
  assert.match(fs.readFileSync(path.join(results, 'alpha-skill.eval-1.grading.raw.txt'), 'utf8'), /overloaded/);
});

test('passes when the regrade returns a valid grading', () => {
  const root = behavioralSandbox();
  const claude = fakeClaude(root, [
    envelope({ is_error: true, result: 'API Error: overloaded' }),
    envelope({ structured_output: GRADING }),
  ]);

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(claude.graderCalls().length, 2);
});

test('compacts a stream-json trace for the grader', () => {
  const long = `${'a'.repeat(15000)}${'b'.repeat(15000)}`;
  const lines = [
    { type: 'system', subtype: 'init', tools: ['Read'] },
    { type: 'stream_event', event: { delta: { text: 'Fix' } } },
    { type: 'system', subtype: 'thinking_tokens', count: 12 },
    { type: 'rate_limit_event' },
    { type: 'assistant', message: { content: [
      { type: 'thinking', thinking: 'Check the test first.', signature: 'SIGNATURE-BLOB' },
      { type: 'text', text: 'Reading the test.' },
      { type: 'tool_use', id: 'tu_1', name: 'Read', input: { file_path: 'test/a.test.js' } },
    ] } },
    { type: 'user', message: { content: [
      { type: 'tool_result', tool_use_id: 'tu_1', content: [{ type: 'text', text: long }] },
    ] }, tool_use_result: { file: { content: long } } },
    { type: 'system', subtype: 'task_started', task_id: 't1', description: 'Review the fix' },
    { type: 'assistant', parent_tool_use_id: 'tu_9', message: { content: [{ type: 'text', text: 'Subagent finding.' }] } },
    { type: 'result', subtype: 'success', is_error: false, num_turns: 4, result: 'Fixed.', usage: { input_tokens: 9 } },
  ].map((l) => JSON.stringify(l));
  lines.push('not json');

  const out = compactTrace(lines.join('\n')).split('\n');
  const events = out.slice(0, -1).map((l) => JSON.parse(l));

  assert.deepEqual(events.map((e) => e.subtype || e.type), ['assistant', 'user', 'task_started', 'assistant', 'success']);
  assert.deepEqual(events[0].content, [
    { type: 'thinking', thinking: 'Check the test first.' },
    { type: 'text', text: 'Reading the test.' },
    { type: 'tool_use', id: 'tu_1', name: 'Read', input: { file_path: 'test/a.test.js' } },
  ]);
  const result = events[1].content[0];
  assert.equal(result.tool_use_id, 'tu_1');
  assert.equal(events[1].tool_use_result, undefined);
  assert.match(result.content, /^a{10000}\n\[\.\.\. 10000 characters omitted \.\.\.\]\nb{10000}$/);
  assert.equal(events[3].parent_tool_use_id, 'tu_9');
  assert.deepEqual(events[4], { type: 'result', subtype: 'success', is_error: false, num_turns: 4, result: 'Fixed.' });
  assert.equal(out.at(-1), 'not json');
});

test('sends the grader the compacted trace and saves the full one', () => {
  const root = behavioralSandbox();
  const trace = [
    JSON.stringify({ type: 'stream_event', event: { delta: { text: 'partial' } } }),
    JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: 'Inspected context.txt.' }] } }),
    TRACE_DONE,
  ].join('\n');
  const claude = fakeClaude(root, [envelope({ structured_output: GRADING })], [trace]);

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 0, result.stdout + result.stderr);
  const [input] = claude.graderInputs();
  assert.match(input, /Inspected context\.txt\./);
  assert.doesNotMatch(input, /stream_event/);
  const saved = fs.readFileSync(path.join(root, 'evals', 'results', 'alpha-skill.eval-1.trace.jsonl'), 'utf8');
  assert.match(saved, /stream_event/);
});

test('fails an eval whose grader exits non-zero, and grades the next', () => {
  const root = behavioralSandbox(2);
  const tooLong = { out: envelope({ is_error: true, result: 'Prompt is too long' }), code: 1 };
  const claude = fakeClaude(root, [tooLong, tooLong, envelope({ structured_output: GRADING })]);

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /eval 1: grader returned no valid grading 2 times \(Prompt is too long\)/);
  assert.match(result.stdout, /eval 2: 1\/1 expectations passed/);
  assert.equal(claude.graderCalls().length, 3);
  const results = path.join(root, 'evals', 'results');
  assert.match(fs.readFileSync(path.join(results, 'alpha-skill.eval-1.grading.raw.txt'), 'utf8'), /Prompt is too long/);
});

test('fails an eval whose executor exits non-zero, and runs the next', () => {
  const root = behavioralSandbox(2);
  const partial = '{"type":"system","subtype":"init"}\n';
  const claude = fakeClaude(root, [envelope({ structured_output: GRADING })], [{ out: partial, code: 1 }, TRACE_DONE]);

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /eval 1: executor failed \(exit 1\)/);
  assert.match(result.stdout, /eval 2: 1\/1 expectations passed/);
  assert.equal(claude.graderCalls().length, 1);
  const results = path.join(root, 'evals', 'results');
  assert.equal(fs.readFileSync(path.join(results, 'alpha-skill.eval-1.trace.jsonl'), 'utf8'), partial);
});

#!/usr/bin/env node

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const { materializeWorkspace, parseGraderReply, compactTrace, combineGradings } = require('./run-evals');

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

const sandboxes = [];
test.after(() => {
  for (const root of sandboxes) fs.rmSync(root, { recursive: true, force: true });
});

function makeSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skills-run-evals-test-'));
  sandboxes.push(root);
  // The runner's own temp dirs (eval workspaces) go here, inside the sandbox.
  fs.mkdirSync(path.join(root, 'tmp'));
  fs.mkdirSync(path.join(root, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(root, 'evals', 'cases'), { recursive: true });
  fs.mkdirSync(path.join(root, 'evals', 'fixtures', 'project'), { recursive: true });
  fs.copyFileSync(RUNNER, path.join(root, 'scripts', 'run-evals.js'));
  fs.writeFileSync(path.join(root, 'evals', 'fixtures', 'project', 'context.txt'), 'fixture\n');
  return root;
}

function run(root, args = [], env = process.env) {
  const tmp = path.join(root, 'tmp');
  return spawnSync(process.execPath, [path.join(root, 'scripts', 'run-evals.js'), ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...env, TMPDIR: tmp, TMP: tmp, TEMP: tmp },
  });
}

const GRADING = {
  expectations: [{ text: 'The attached project is inspected', passed: true, evidence: 'Read context.txt' }],
  summary: { passed: 1, failed: 0, total: 1, pass_rate: 1 },
};

const TRACE_DONE = '{"type":"result","result":"done"}\n';

// A stand-in `claude` on PATH. Executor calls (--verbose) and grader calls
// are each numbered in the order they start and answered from their own list;
// the last answer repeats. An answer is stdout text, or { out, code } to exit
// non-zero. Graders run in parallel, so call numbers are claimed atomically,
// and each call records its args, stdin, start and end times, and what its
// temp dir held.
function fakeClaude(root, graderReplies, executorReplies = [TRACE_DONE], { graderDelayMs = 0 } = {}) {
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  writeJson(path.join(bin, 'replies.json'), { grader: graderReplies, executor: executorReplies, graderDelayMs });
  const script = path.join(bin, 'claude');
  fs.writeFileSync(script, `#!/usr/bin/env node
const fs = require('fs');
const os = require('os');
const path = require('path');
const input = fs.readFileSync(0, 'utf8');
const args = process.argv.slice(2);
const role = args.includes('--verbose') ? 'executor' : 'grader';
let n = 1;
for (;; n++) {
  try {
    fs.writeFileSync(path.join(__dirname, role + '-call-' + n + '.json'), '', { flag: 'wx' });
    break;
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  }
}
const start = Date.now();
const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'replies.json'), 'utf8'));
if (role === 'grader' && config.graderDelayMs) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, config.graderDelayMs);
const replies = config[role];
const reply = replies[Math.min(n, replies.length) - 1];
const { out, code } = typeof reply === 'string' ? { out: reply, code: 0 } : reply;
const tmp = fs.readdirSync(os.tmpdir());
fs.writeFileSync(path.join(__dirname, role + '-call-' + n + '.json'), JSON.stringify({ args, input, start, end: Date.now(), tmp }));
process.stdout.write(out);
process.exitCode = code;
`);
  fs.chmodSync(script, 0o755);
  const calls = (role) => fs.readdirSync(bin)
    .map((f) => f.match(new RegExp(`^${role}-call-(\\d+)\\.json$`)))
    .filter(Boolean)
    .sort((a, b) => a[1] - b[1])
    .map((m) => JSON.parse(fs.readFileSync(path.join(bin, m[0]), 'utf8')));
  return {
    env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}` },
    graderCalls: () => calls('grader').map((c) => c.args),
    graderInputs: () => calls('grader').map((c) => c.input),
    graderTimes: () => calls('grader').map((c) => ({ start: c.start, end: c.end })),
    graderTmp: () => calls('grader').map((c) => c.tmp),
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

const EXPECTATION = 'The attached project is inspected before reporting a result';
// A grader reply with one verdict on the sandbox's single expectation.
const verdict = (passed, evidence = passed ? 'Read context.txt' : 'Never opened context.txt') => envelope({
  structured_output: {
    expectations: [{ text: EXPECTATION, passed, evidence }],
    summary: { passed: passed ? 1 : 0, failed: passed ? 0 : 1, total: 1, pass_rate: passed ? 1 : 0 },
  },
});
const readGrading = (root, id = 1) => JSON.parse(fs.readFileSync(path.join(root, 'evals', 'results', `alpha-skill.eval-${id}.grading.json`), 'utf8'));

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

test('rejects a grading with a different number of verdicts than expectations', () => {
  const reply = envelope({ structured_output: GRADING });
  assert.deepEqual(parseGraderReply(reply, 1), GRADING);
  assert.equal(parseGraderReply(reply, 2), null);
});

test('grades through --json-schema with three graders and keeps the execution trace', () => {
  const root = behavioralSandbox();
  const claude = fakeClaude(root, [envelope({ structured_output: GRADING })]);

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 0, result.stdout + result.stderr);
  const calls = claude.graderCalls();
  assert.equal(calls.length, 3);
  for (const call of calls) {
    assert.deepEqual(call.slice(0, 4), ['-p', '--output-format', 'json', '--json-schema']);
    assert.deepEqual(JSON.parse(call[4]).required, ['expectations', 'summary']);
  }
  const grading = readGrading(root);
  assert.deepEqual(grading.expectations, [
    { text: EXPECTATION, passed: true, evidence: 'Read context.txt', votes: [true, true, true] },
  ]);
  assert.deepEqual(grading.summary, { passed: 1, failed: 0, total: 1, pass_rate: 1 });
  assert.deepEqual(grading.gradings, [GRADING, GRADING, GRADING]);
  const results = path.join(root, 'evals', 'results');
  assert.match(fs.readFileSync(path.join(results, 'alpha-skill.eval-1.trace.jsonl'), 'utf8'), /"result":"done"/);
});

test('regrades once, then fails and drops the previous grading', () => {
  const root = behavioralSandbox();
  const results = path.join(root, 'evals', 'results');
  writeJson(path.join(results, 'alpha-skill.eval-1.grading.json'), GRADING);
  const claude = fakeClaude(root, [envelope({ is_error: true, result: 'API Error: overloaded' })]);

  const result = run(root, ['--behavioral', 'alpha-skill', '--graders', '1'], claude.env);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.equal(claude.graderCalls().length, 2);
  assert.match(result.stdout, /grader 1\/1 returned no valid grading in 2 tries \(API Error: overloaded\)/);
  assert.match(result.stdout, /only 0 of 1 graders returned a valid grading, 1 needed/);
  assert.equal(fs.existsSync(path.join(results, 'alpha-skill.eval-1.grading.json')), false);
  assert.match(fs.readFileSync(path.join(results, 'alpha-skill.eval-1.grading.raw.txt'), 'utf8'), /overloaded/);
});

test('passes when the regrade returns a valid grading', () => {
  const root = behavioralSandbox();
  const claude = fakeClaude(root, [
    envelope({ is_error: true, result: 'API Error: overloaded' }),
    envelope({ structured_output: GRADING }),
  ]);

  const result = run(root, ['--behavioral', 'alpha-skill', '--graders', '1'], claude.env);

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

  const result = run(root, ['--behavioral', 'alpha-skill', '--graders', '1'], claude.env);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /eval 1: grader 1\/1 returned no valid grading in 2 tries \(Prompt is too long\)/);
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
  assert.equal(claude.graderCalls().length, 3);
  const results = path.join(root, 'evals', 'results');
  assert.equal(fs.readFileSync(path.join(results, 'alpha-skill.eval-1.trace.jsonl'), 'utf8'), partial);
});

test('removes each eval workspace, whether the eval was graded, ungraded or its executor failed', () => {
  const root = behavioralSandbox(3);
  const testCase = JSON.parse(fs.readFileSync(path.join(root, 'evals', 'cases', 'alpha-skill.json'), 'utf8'));
  testCase.evals[2] = { ...testCase.evals[2], kind: 'dialogue', files: [] };
  writeJson(path.join(root, 'evals', 'cases', 'alpha-skill.json'), testCase);
  const tooLong = { out: envelope({ is_error: true, result: 'Prompt is too long' }), code: 1 };
  // Eval 1: the executor fails. Eval 2: the grader gives up. Eval 3 (dialogue): graded.
  const claude = fakeClaude(
    root,
    [tooLong, tooLong, envelope({ structured_output: GRADING })],
    [{ out: '', code: 1 }, TRACE_DONE],
  );

  const result = run(root, ['--behavioral', 'alpha-skill', '--graders', '1'], claude.env);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /eval 1: executor failed/);
  assert.match(result.stdout, /eval 2: only 0 of 1 graders/);
  assert.match(result.stdout, /eval 3: 1\/1 expectations passed/);
  // Removed before grading, not just by the end of the run.
  assert.deepEqual(claude.graderTmp(), [[], [], []]);
  assert.deepEqual(fs.readdirSync(path.join(root, 'tmp')), []);
});

test('keeps the workspaces with --keep-workspaces, and only with --behavioral', () => {
  const root = behavioralSandbox();
  const claude = fakeClaude(root, [envelope({ structured_output: GRADING })]);

  const result = run(root, ['--behavioral', 'alpha-skill', '--keep-workspaces'], claude.env);

  assert.equal(result.status, 0, result.stdout + result.stderr);
  const kept = fs.readdirSync(path.join(root, 'tmp'));
  assert.equal(kept.length, 1);
  const workspace = path.join(root, 'tmp', kept[0]);
  assert.ok(result.stdout.includes(`eval 1: workspace kept: ${workspace}`), result.stdout);
  assert.ok(fs.existsSync(path.join(workspace, 'project', 'context.txt')));

  const misuse = run(root, ['--keep-workspaces']);
  assert.equal(misuse.status, 1, misuse.stdout + misuse.stderr);
  assert.match(misuse.stderr, /--keep-workspaces applies only to --behavioral/);
});

test('removes the workspace when the fixture setup fails', () => {
  const root = behavioralSandbox();
  const caseFile = path.join(root, 'evals', 'cases', 'alpha-skill.json');
  const testCase = JSON.parse(fs.readFileSync(caseFile, 'utf8'));
  testCase.evals[0].files = ['project'];
  writeJson(caseFile, testCase);
  fs.mkdirSync(path.join(root, 'evals', 'fixtures', 'project', '.eval'));
  fs.writeFileSync(
    path.join(root, 'evals', 'fixtures', 'project', '.eval', 'working-tree.patch'),
    '--- a/project/missing.txt\n+++ b/project/missing.txt\n@@ -1 +1 @@\n-old\n+new\n',
  );
  const claude = fakeClaude(root, [envelope({ structured_output: GRADING })]);

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /missing\.txt/);
  assert.deepEqual(fs.readdirSync(path.join(root, 'tmp')), []);
});

const graded = (...verdicts) => ({
  expectations: verdicts.map((passed, i) => ({ text: `e${i + 1}`, passed, evidence: `${passed ? 'yes' : 'no'} ${i + 1}` })),
  summary: { passed: 0, failed: 0, total: verdicts.length, pass_rate: 0 },
});

test('combines gradings by majority, with evidence from the winning side', () => {
  // The first grader is outvoted on #1 and #3, so its evidence must not be used.
  const a = graded(false, true, true);
  const b = graded(true, false, false);
  const c = graded(true, true, false);

  const combined = combineGradings(['one', 'two', 'three'], [a, b, c]);

  assert.deepEqual(combined.expectations, [
    { text: 'one', passed: true, evidence: 'yes 1', votes: [false, true, true] },
    { text: 'two', passed: true, evidence: 'yes 2', votes: [true, false, true] },
    { text: 'three', passed: false, evidence: 'no 3', votes: [true, false, false] },
  ]);
  assert.deepEqual(combined.summary, { passed: 2, failed: 1, total: 3, pass_rate: 2 / 3 });
  assert.deepEqual(combined.gradings, [a, b, c]);
});

test('counts a grader that gave up against, and needs a majority of valid gradings', () => {
  const split = combineGradings(['one'], [graded(true), null, graded(false)]);
  assert.deepEqual(split.expectations[0].votes, [true, null, false]);
  assert.equal(split.expectations[0].passed, false);
  assert.equal(combineGradings(['one'], [graded(true), null, graded(true)]).expectations[0].passed, true);
  assert.equal(combineGradings(['one'], [graded(true), null, null]), null);
});

test('runs the three graders in parallel and passes on a majority', () => {
  const root = behavioralSandbox();
  const claude = fakeClaude(root, [verdict(true), verdict(false), verdict(true)], undefined, { graderDelayMs: 500 });

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /eval 1: 1\/1 expectations passed \(split votes: #1 2\/3\)/);
  const grading = readGrading(root);
  assert.equal(grading.expectations[0].passed, true);
  assert.equal(grading.expectations[0].evidence, 'Read context.txt');
  assert.deepEqual([...grading.expectations[0].votes].sort(), [false, true, true]);
  const times = claude.graderTimes();
  assert.equal(times.length, 3);
  assert.ok(Math.max(...times.map((t) => t.start)) < Math.min(...times.map((t) => t.end)), 'all three graders overlap');
});

test('fails an expectation that only one of three graders passes', () => {
  const root = behavioralSandbox();
  const claude = fakeClaude(root, [verdict(true), verdict(false), verdict(false)]);

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /eval 1: 0\/1 expectations passed \(split votes: #1 1\/3\)/);
  assert.equal(readGrading(root).expectations[0].evidence, 'Never opened context.txt');
});

test('counts a grader that gives up as a vote against', () => {
  const root = behavioralSandbox();
  const overloaded = envelope({ is_error: true, result: 'API Error: overloaded' });
  const claude = fakeClaude(root, [verdict(true), verdict(false), overloaded]);

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /grader [123]\/3 returned no valid grading in 2 tries \(API Error: overloaded\)/);
  assert.match(result.stdout, /eval 1: 0\/1 expectations passed/);
  assert.equal(claude.graderCalls().length, 4);
  assert.deepEqual([...readGrading(root).expectations[0].votes].sort(), [false, null, true]);
  const raw = fs.readFileSync(path.join(root, 'evals', 'results', 'alpha-skill.eval-1.grading.raw.txt'), 'utf8');
  assert.match(raw, /=== grader [123]\/3: last raw reply ===\n.*overloaded/);
});

test('fails an eval when fewer than a majority of graders return a grading', () => {
  const root = behavioralSandbox();
  const results = path.join(root, 'evals', 'results');
  writeJson(path.join(results, 'alpha-skill.eval-1.grading.json'), GRADING);
  const claude = fakeClaude(root, [verdict(true), envelope({ is_error: true, result: 'API Error: overloaded' })]);

  const result = run(root, ['--behavioral', 'alpha-skill'], claude.env);

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /eval 1: only 1 of 3 graders returned a valid grading, 2 needed/);
  assert.equal(fs.existsSync(path.join(results, 'alpha-skill.eval-1.grading.json')), false);
  const raw = fs.readFileSync(path.join(results, 'alpha-skill.eval-1.grading.raw.txt'), 'utf8');
  assert.equal(raw.match(/=== grader \d\/3: last raw reply ===/g).length, 2);
});

test('rejects --graders that is not an odd whole number, or used without --behavioral', () => {
  const root = behavioralSandbox();
  for (const value of ['2', '0', '-1', '1.5', 'three']) {
    const result = run(root, ['--behavioral', 'alpha-skill', '--graders', value, '--dry-run']);
    assert.equal(result.status, 1, value);
    assert.match(result.stderr, /--graders must be an odd whole number/);
  }
  const deterministic = run(root, ['--graders', '3']);
  assert.equal(deterministic.status, 1);
  assert.match(deterministic.stderr, /--graders applies only to --behavioral/);
  const dry = run(root, ['--behavioral', 'alpha-skill', '--graders', '5', '--dry-run']);
  assert.equal(dry.status, 0, dry.stdout + dry.stderr);
  assert.match(dry.stdout, /graded by 5 grader\(s\), majority vote/);
});

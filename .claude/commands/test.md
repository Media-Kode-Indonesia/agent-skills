---
description: Run TDD workflow — write failing tests, implement, verify. For bugs, use the Prove-It pattern.
---

Invoke the agent-skills:test-driven-development skill.

For new features:
1. Write tests that describe the expected behavior, and watch them FAIL on their assertions (not on an import, typo, or setup error)
2. Implement the code to make them pass
3. Refactor while keeping tests green

For bug fixes (Prove-It pattern):
1. Write a test that reproduces the bug (must FAIL)
2. Confirm it fails for the reason in the bug report
3. Implement the fix
4. Confirm the test passes
5. Run the full test suite for regressions

For code without tests: write characterization tests that pin current behavior, confirm they pass, break the code once to see them fail, then change it test-first.

For browser-related issues, also invoke agent-skills:browser-testing-with-devtools to verify with Chrome DevTools MCP.

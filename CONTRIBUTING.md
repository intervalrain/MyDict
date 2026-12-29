# Contributing

Thank you for helping. These are the steps from an issue to a merged pull request.

## 1. Pick an issue

Every feature starts as an [issue](https://github.com/intervalrain/MyDict/issues) with user stories, acceptance criteria and test scenarios. Choose one from the [nearest open milestone](https://github.com/intervalrain/MyDict/milestones), and comment on it so that nobody else starts the same work.

If there is no issue for your idea or bug yet, [open one](https://github.com/intervalrain/MyDict/issues/new/choose) first. Report security problems privately, as described in [SECURITY.md](SECURITY.md).

Progress is visible in three places: the milestone shows how much of a version is done, the check boxes of an issue show which acceptance criteria are met, and its linked pull request shows the work in progress.

## 2. Set up

You need Git, Chrome or Edge, and Node.js 24. There are no packages to install. Fork the repository, then:

```
git clone https://github.com/<your account>/MyDict.git
cd MyDict
npm test
```

Open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select the `extension` folder. After a change, press the reload button of the extension there, then reload the page you test on.

## 3. Create a branch

Branch from `main` and name it `<type>/<issue number>-<short description>`, in lower case:

```
git switch -c feat/12-flashcards
```

The type is one of `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor` or `test`.

## 4. Write the test first

Work through the acceptance criteria of the issue one at a time:

1. **Write a failing test** in `test/` that describes the criterion. Run `npm test` and see it fail for the reason you expect.
2. **Make it pass** with the simplest change that works.
3. **Clean up** the code while the tests stay green.

Tests never contact the dictionary services: pass a fake `fetcher`, as in `test/lib.test.mjs`. Also try the change in the browser, in the light and the dark theme. The README exists in English and Traditional Chinese: change both.

## 5. Commit

Write the subject as an instruction, such as "Add flashcards for saved words", in at most 72 characters if you can. Add a line for users under `## Unreleased` at the top of `CHANGELOG.md` if they will notice the change. Add that heading if it is missing.

## 6. Open a pull request

Open it against `main` and fill in the template: the issue it closes, and the test that covers each acceptance criterion. One pull request covers one issue. A change to documentation alone needs no test.

Two checks must pass: `test` runs the tests and builds the package, and `rules` checks the branch name, the linked issue, the template and the included tests. The pull request is then squashed into `main`, which closes the issue.

## Releasing

1. Update the version in `extension/manifest.json` and `package.json`, add a `## <version> (<date>)` section to `CHANGELOG.md`, and merge that into `main`.
2. Tag that commit and push the tag: `git tag v<version> && git push origin v<version>`. GitHub Actions tests, builds and publishes the release.

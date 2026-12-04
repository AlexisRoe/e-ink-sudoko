<!-- myskill:begin releases content=a5563b225b4b template=a5563b225b4b -->
# Releases

Every change merged into `main` ends up in a release: a version tag, a `CHANGELOG.md` entry, release notes in
the repo and a GitHub release. Users read what changed in one place, and every version can be checked out by
its tag.

## When

- After a pull request is merged, release it, or batch several merged PRs into one release if asked.
- Version per [semver](https://semver.org/): `fix` -> patch, `feat` -> minor, breaking change (`!`) -> major
  (before 1.0.0 a breaking change bumps the minor version).

## Steps

1. **Release PR** on its own branch (`docs/release-vX.Y.Z`), never committed to `main` directly:
   - `CHANGELOG.md` per [Keep a Changelog](https://keepachangelog.com/en/1.1.0/): move the `[Unreleased]`
     entries under `## [X.Y.Z] - YYYY-MM-DD` (sections `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`,
     `Security`) and update the compare links at the bottom;
   - release notes in `docs/releases/vX.Y.Z.md` (template below);
   - bump the version in the project manifest (`pyproject.toml`, `package.json`, `Cargo.toml`) if it has one;
   - run `npm run check`, then commit as `docs(release): prepare vX.Y.Z changelog and release notes`, push and
     open the PR.
2. **After that PR is merged**, tag the merge commit on an up-to-date `main` and publish:

   ```bash
   git switch main && git pull --ff-only
   git tag -a vX.Y.Z -m "vX.Y.Z"
   git push origin vX.Y.Z
   gh release create vX.Y.Z --verify-tag --title "vX.Y.Z" --notes-file docs/releases/vX.Y.Z.md
   ```

3. Check `gh release view vX.Y.Z` and that the tag points at the merge commit.

Never move, delete or re-push an existing tag; a broken release is fixed by the next patch version.

## Release notes template

```markdown
# <project> vX.Y.Z

<one or two sentences: what this release brings and for whom>

## Upgrade
<commands to update, migrations, breaking changes; "Nothing to do" is a valid answer>

## Highlights
### <change>
<what it does for the user, links to docs>

## Verification
<`npm run check` result and the manual checks done>
```
<!-- myskill:end releases -->

# TODO

Open items for the ESPD documentation (release 5.0.x). Keep this list short.
Tick items off and delete them once done. Anything that needs an owner or a
discussion belongs in a GitHub issue instead (link it here).

Last reviewed: 2026-12-04

## Before the v5.0.0 release

- [ ] Merge the link-check automation (branch `link-checking-automation`, adds the internal link checker, ignore list and `.github/workflows/link-check.yml`)
- [ ] Fix real internal link errors (see `internal-links-report.csv`):
  - [ ] `technical/pages/espd-request.adoc`: xref `request-response-concepts.adoc` is missing the `ROOT:` prefix
  - [ ] `business/pages/business_info.adoc`: image `espd_bus_supplier.png` not found (goes away if the page is deleted, see below)
- [ ] Fix or remove dead external links (see `external-links-report.csv`):
  - [ ] ~10 `espd-validation-schematron` links pointing to the deleted branch `feature/testing_and_doc`
  - [ ] Links to `v5.0.0` paths and files: recheck after the `v5.0.0` tags exist
  - [ ] Other 404s: `docs.ted.europa.eu/ESPD-EDM/4.1.0/index.html`, `ec.europa.eu/.../eforms_en`, `ESPD-EDM/tree/master/ubl-2.4/xsdrt/maindoc`, one `ted.europa.eu/udl?uri...` link
  - [ ] `wiki.ds.unipi.gr` returns 503 and `eur-lex`/`minhafp.gob.es` time out: check in a browser, then fix or add to `scripts/link-check-ignore.txt`
- [ ] Resolve the two `// TODO SK` comments in `response-reference-model.adoc` (lines ~784 and ~926): `cbc:EconomicOperatorGroupName`, `cac:QualifyingParty` and `cac:PowerOfAttorney` are missing from `ESPD-Response-BASE.xml` (clarify with NM and PD)
- [ ] Reconcile release metadata:
  - [ ] `release_notes.adoc` says "v5.0.0 (December 2026)" but `:docdate:` is August 2026
  - [ ] Doc codes differ (`nav.adoc` `-004`, `release_notes.adoc` `-003`)
  - [ ] Decide whether `antora.yml` needs `prerelease` set
- [ ] Add the `espd-wgm` component to the playbook, or accept that `espd-wgm::` xrefs only resolve on the full site (5 findings in the internal report)

## Cleanup

- [ ] Remove orphaned legacy pages that are not in any nav (about 17 `tech_*` pages in `technical/pages`, `business/pages/{business_info,espd_form,implementation,using}.adoc`, both `index-old.adoc`). First check that nothing links to them. Branch `v5.0.x_refactor` already deleted most of them
- [ ] Fix the 8 duplicate block IDs in `technical/partials/business-rules-register.adoc` (for example `BR-OTH-04-01`)
- [ ] Fix the 3 heading-level jumps in `ROOT/pages/previous-versions-downloads.adoc`
- [ ] Fix the ESCO URL with a trailing `*` (AsciiDoc markup swallowed into the link)

## Tooling

- [ ] Decide on one package manager for `scripts/`: npm or yarn
  - Today both are present. `package.json` pins `packageManager: yarn@4.0.0-rc.18`, and `run.sh`, `.yarnrc.yml` and the `.gitignore` entries for `.yarn` and `yarn.lock` assume yarn. A `package-lock.json` also exists locally, which suggests npm is used in practice. The new CI workflow uses npm.
  - Option A, npm: remove the `packageManager` field, switch `run.sh` to npm, commit `package-lock.json` so CI can use `npm ci` and pin the Antora version.
  - Option B, yarn: commit `yarn.lock`, and switch the workflow to corepack and `yarn install`.
  - The `check-*` scripts are plain Node and work either way (`node check-internal-links.js`).
- [ ] Optional: make the weekly external link check open a GitHub issue when it fails
- [ ] Optional: add a CI rule that flags links to `ESPD-EDM/(tree|blob)/main` (the guidelines say to link to release tags)

## Later

- [ ] Reference implementation docs (authored in `espd-service-sandbox`): check that the Business Guide and Technical Guide placeholders link to them
- [ ] Decide whether to merge `v5.0.x_refactor` (95 commits behind `v5.0.x`) or only cherry-pick from it

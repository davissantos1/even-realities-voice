# Common entry points. Fill in per-language commands.
.DEFAULT_GOAL := help

.PHONY: help setup test lint fmt audit security secrets sbom mutation review dossie juiz gate gate-report review-pack hooks ci build deploy eval

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*?## "}{printf "  %-10s %s\n", $$1, $$2}'

setup: ## Install dependencies / tooling
	@echo "TODO: install deps"

test: ## Run the test suite
	.venv/bin/python scripts/test_gate_check.py
	.venv/bin/python scripts/test_stt_worker.py
	OMP_NUM_THREADS=4 TMPDIR="$$PWD/.tmp" node --test app/test/*.test.mjs server/test/*.test.mjs
	RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 OMP_NUM_THREADS=2 TMPDIR="$$PWD/.tmp" .venv/bin/python -m unittest discover -s tests/review_refresh -v

lint: ## Run linters / type checks
	cd app && npm run build

fmt: ## Auto-format the code
	@echo "TODO: run formatter"

audit: ## Audit dependencies for known vulnerabilities
	cd app && npm audit --audit-level=moderate

# dist/PLACEHOLDER below makes upload-artifact/download-artifact round-trip in
# cd.yml work out of the box; delete it once build produces a real artifact.
build: ## Produce the release artifact in dist/
	@mkdir -p dist
	@echo "TODO: build artifact into dist/" | tee dist/PLACEHOLDER

deploy: ## Deploy to $(ENV) (ENV=staging|production)
	@echo "TODO: deploy to $(ENV)"

eval: ## Run the frozen LLM eval set; report pass rate + cost/task per class
	@echo "TODO: run eval against config/model-routing.yml (skip if no LLM calls)"

secrets: ## Scan the full git history for secrets (gitleaks)
	gitleaks detect --no-banner --redact $(if $(wildcard .gitleaks.toml),--config .gitleaks.toml,)

security: secrets audit ## SAST + dependency audit + secrets (N2+ must pass)
	semgrep scan --config p/security-audit --config p/owasp-top-ten --error --quiet .

sbom: ## Generate an SBOM into dist/sbom.json (needs syft)
	@mkdir -p dist
	syft dir:. -o cyclonedx-json=dist/sbom.json

mutation: ## Mutation testing on critical modules listed in docs/criticos.txt (N3, goal >=80% killed)
	$${WORK_ROOT:-/home/davi/Work}/Brain/Tools/Mutacao_Noite.sh . --horas 2

review: ## Cross-review: make review CONSTRUTOR=codex REVISOR=agy MARCO=m1 [FRIA=--fria]
	$${WORK_ROOT:-/home/davi/Work}/Brain/Tools/Revisao_Cruzada.sh --construtor $(CONSTRUTOR) --revisor $(REVISOR) $(FRIA) . $(MARCO)

dossie: ## Compliance triage heuristic -> docs/dossie_triagem.md
	python3 $${WORK_ROOT:-/home/davi/Work}/Brain/Tools/Dossie_Conformidade.py . --write docs/dossie_triagem.md

juiz: ## Replicate the official judge score (competitions)
	python3 $${WORK_ROOT:-/home/davi/Work}/Brain/Tools/Replica_Juiz.py --root .

gate: ## Quality gate for this project's level (runs make test/lint/security[/mutation])
	python3 scripts/gate_check.py --full --run

gate-report: ## Same as gate but never fails (audit older projects)
	python3 scripts/gate_check.py --full --report

review-pack: ## Print what a reviewer needs (see also: make review)
	@echo "Give the reviewer: repo (read-only), docs/spec.md, docs/risk-register.md, QUALIDADE.md. NOT the builder's reasoning."
	@echo "Use docs/reviews/TEMPLATE.md; reviewer must be a different model family."

hooks: ## Install git hooks (pre-commit + pre-push gate)
	pre-commit install --hook-type pre-commit --hook-type pre-push

ci: lint test security ## What CI runs

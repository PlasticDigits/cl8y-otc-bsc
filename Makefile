.PHONY: gitleaks gitleaks-scan setup-hooks

gitleaks gitleaks-scan:
	gitleaks detect --source . --config .gitleaks.toml --verbose --redact

setup-hooks:
	chmod +x .githooks/pre-commit
	git config core.hooksPath .githooks

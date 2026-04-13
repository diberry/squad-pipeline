# Skill: Secret Scanning

## Purpose
Detect exposed secrets, API keys, hardcoded credentials, and sensitive patterns in code.

## Techniques

### 1. Entropy Detection
- Look for high-entropy strings (40+ random characters)
- Common patterns: `AKIA...` (AWS), `ghp_...` (GitHub), `sk_...` (Stripe)

### 2. Known Formats
- Private key headers: `-----BEGIN RSA PRIVATE KEY-----`
- Connection strings: `mongodb://user:password@...`
- JWT tokens: `eyJhbGc...`

### 3. Naming Conventions
- Variables named `SECRET`, `PASSWORD`, `API_KEY` followed by a value
- Config files: `.env`, `config.yml`, `secrets.json`

## Patterns to Search For
```
- /\b(password|passwd|pwd)\s*[:=]\s*['"]?[^\s'"]+/i
- /\b(api[_-]?key|apikey)\s*[:=]\s*['"]?[^\s'"]+/i
- /\b(secret|token|auth)\s*[:=]\s*['"]?[^\s'"]+/i
- /\b(akia[0-9a-z]{16})\b/i
- /ghp_[a-zA-Z0-9_]{36,255}/
```

## Output Format
Return findings as JSON array:
```json
{
  "findings": [
    {
      "type": "api-key",
      "location": "src/config.ts:42",
      "pattern": "API_KEY=sk_...",
      "severity": "critical",
      "recommendation": "Rotate immediately, add to .gitignore"
    }
  ]
}
```

## False Positives
- Placeholder values: `password: "TODO"`, `key: "your_key_here"`
- Documentation: Examples in README
- Encoded/hashed values (not secrets)
- Legitimate test fixtures with fake keys

Only report genuine secrets, not placeholders.

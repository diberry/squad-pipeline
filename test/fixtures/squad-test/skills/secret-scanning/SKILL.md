# Skill: Secret Scanning

## Purpose
Detect exposed secrets, API keys, and hardcoded credentials in code.

## Techniques
- Entropy detection for high-entropy strings
- Known format patterns (AWS keys, GitHub tokens)
- Variable naming conventions (SECRET, PASSWORD, API_KEY)

## Output Format
Return findings as JSON array with type, location, severity, recommendation.

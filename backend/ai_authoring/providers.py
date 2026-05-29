"""Subprocess-backed AI providers for host-authenticated CLI tools."""

import json
import subprocess


class CliProviderError(RuntimeError):
    pass


class CliProvider:
    def __init__(self, *, command: list[str], timeout_seconds: int = 90) -> None:
        if not command:
            raise ValueError("AI CLI command cannot be empty.")
        self.command = command
        self.timeout_seconds = timeout_seconds

    def run_json_prompt(self, *, prompt: str) -> dict:
        try:
            completed = subprocess.run(
                self.command,
                input=prompt,
                text=True,
                capture_output=True,
                timeout=self.timeout_seconds,
                start_new_session=True,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            raise CliProviderError("AI provider timed out.") from exc
        except OSError as exc:
            raise CliProviderError("AI provider could not start.") from exc

        if completed.returncode != 0:
            raise CliProviderError(completed.stderr.strip() or "AI provider failed.")

        stdout = completed.stdout.strip()
        if not stdout:
            raise CliProviderError("AI provider returned empty output.")

        try:
            output = json.loads(stdout)
        except json.JSONDecodeError as exc:
            raise CliProviderError("AI provider returned malformed JSON.") from exc

        if not isinstance(output, dict):
            raise CliProviderError("AI provider returned non-object JSON.")
        return output

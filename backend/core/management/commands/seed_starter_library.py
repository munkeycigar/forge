"""Seed a starter catalog of reusable coding rulesets, skills, and template agents.

This gives a new organization something to compose with immediately instead of a
blank library. It is idempotent: resources and template agents are matched by
title and reused on subsequent runs.

Usage:
    python manage.py seed_starter_library
    python manage.py seed_starter_library --user dev --org "My Team"
"""

from django.conf import settings
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.text import slugify

from accounts.models import Membership, Organization
from agents.models import Agent, AgentResourcePin
from library.models import Resource
from library.services import create_resource_version, create_resource_with_version

RULESETS = [
    (
        "DRY",
        "Don't repeat yourself; one authoritative representation per concept.",
        "- Every piece of knowledge has a single, authoritative representation.\n"
        "- Extract repeated logic into well-named functions, modules, or constants.\n"
        "- Prefer composition and shared utilities over copy-paste.\n"
        "- Before adding code, search for an existing implementation to reuse.",
    ),
    (
        "SOLID Principles",
        "Five object-oriented design principles for maintainable code.",
        "- Single Responsibility: a module has one reason to change.\n"
        "- Open/Closed: open for extension, closed for modification.\n"
        "- Liskov Substitution: subtypes must be substitutable for their base types.\n"
        "- Interface Segregation: prefer small, focused interfaces.\n"
        "- Dependency Inversion: depend on abstractions, not concretions.",
    ),
    (
        "Redux Toolkit Patterns",
        "Conventions for predictable state with Redux Toolkit.",
        "- Use configureStore and createSlice; never hand-write action constants.\n"
        "- Keep state minimal and normalized; derive values with memoized selectors.\n"
        "- Handle async with createAsyncThunk and the builder callback in extraReducers.\n"
        "- Mutate only the Immer draft inside reducers; never mutate state elsewhere.\n"
        "- Co-locate slices by feature and export typed useAppDispatch/useAppSelector hooks.",
    ),
    (
        "Clean Code",
        "Readable, intention-revealing code.",
        "- Use descriptive, intention-revealing names.\n"
        "- Keep functions small and at a single level of abstraction.\n"
        "- Prefer early returns over deep nesting.\n"
        "- Delete dead code; comment the why, not the what.",
    ),
    (
        "Test-Driven Development",
        "Specify behavior with tests before implementing.",
        "- Write a failing test that specifies the desired behavior first.\n"
        "- Implement the minimum code needed to pass.\n"
        "- Refactor with the tests green.\n"
        "- Cover edge cases and error paths, not just the happy path.",
    ),
    (
        "Strict TypeScript",
        "Type-safe TypeScript conventions.",
        "- Enable strict mode; no implicit any.\n"
        "- Avoid `any`; prefer precise types, unions, and generics.\n"
        "- Type function boundaries (parameters and return values) explicitly.\n"
        "- Model state with discriminated unions; avoid non-null assertions to silence the compiler.",
    ),
    (
        "Conventional Commits",
        "Structured, machine-readable commit messages.",
        "- Format: type(scope): summary, e.g. feat(auth): add token refresh.\n"
        "- Types: feat, fix, docs, refactor, test, chore, perf.\n"
        "- Use the imperative mood; keep the summary under ~72 characters.\n"
        "- Mark breaking changes with `!` or a BREAKING CHANGE footer.",
    ),
    (
        "Accessibility (a11y)",
        "Inclusive, accessible user interfaces.",
        "- Use semantic HTML; prefer native elements over ARIA where possible.\n"
        "- Every interactive element is keyboard operable and has a visible focus state.\n"
        "- Provide text alternatives for non-text content.\n"
        "- Meet WCAG AA contrast; never convey meaning by color alone.\n"
        "- Label form controls and associate validation errors programmatically.",
    ),
    (
        "Secure Coding",
        "Baseline application security practices.",
        "- Validate and sanitize all external input.\n"
        "- Use parameterized queries; never build SQL by string concatenation.\n"
        "- Never log or hard-code secrets; read them from the environment.\n"
        "- Apply least privilege and fail closed on authorization checks.\n"
        "- Encode output to prevent injection and XSS.",
    ),
]

SKILLS = [
    (
        "Code Generation",
        "Implement features that match the surrounding code.",
        "Produce working, idiomatic code that matches the surrounding style. Read "
        "existing patterns before writing. Keep changes focused and consistent with "
        "the project's conventions and attached rulesets.",
    ),
    (
        "Code Review",
        "Review changes for correctness and quality.",
        "Review diffs for correctness bugs, missing tests, security issues, and rule "
        "violations. Be specific and cite file and line. Prioritize high-confidence, "
        "high-impact findings over style nits.",
    ),
    (
        "Refactoring",
        "Improve structure without changing behavior.",
        "Improve naming, structure, and duplication while preserving behavior. Work "
        "in small, verifiable steps and keep tests green throughout.",
    ),
    (
        "Test Authoring",
        "Write focused automated tests.",
        "Write focused tests covering the happy path, edge cases, and error handling. "
        "Prefer fast, deterministic unit tests. Name each test by the behavior it verifies.",
    ),
    (
        "Debugging",
        "Diagnose and fix defects methodically.",
        "Reproduce the issue, form a hypothesis, isolate the root cause, then fix it "
        "and add a regression test. Verify the fix and check for related defects.",
    ),
]

TOOLS = [
    (
        "Repository Search",
        "Search the codebase for a string or pattern.",
        {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Search query or regular expression."},
                "path": {"type": "string", "description": "Optional path to scope the search."},
            },
            "required": ["query"],
        },
    ),
]

# (title, role, instructions, [pinned resource titles], [export target keys])
TEMPLATE_AGENTS = [
    (
        "Frontend Reviewer",
        "You are a senior frontend engineer reviewing React and TypeScript code.",
        "Review pull requests for correctness, accessibility, and adherence to our "
        "coding standards. Cite file and line, and flag missing tests.",
        [
            "Code Review",
            "DRY",
            "Clean Code",
            "Redux Toolkit Patterns",
            "Strict TypeScript",
            "Accessibility (a11y)",
        ],
        ["claude", "agents", "cursor"],
    ),
    (
        "Backend Service Author",
        "You are a senior backend engineer building services.",
        "Implement features test-first, following SOLID and our security standards. "
        "Keep commits conventional and changes focused.",
        [
            "Code Generation",
            "Test-Driven Development",
            "SOLID Principles",
            "Clean Code",
            "Secure Coding",
            "Conventional Commits",
        ],
        ["claude", "agents"],
    ),
]


class Command(BaseCommand):
    help = "Seed a starter library of rulesets, skills, tools, and template agents."

    def add_arguments(self, parser):
        parser.add_argument("--user", default="forge", help="Username to own the seeded data.")
        parser.add_argument("--password", default="forge", help="Password for a newly created user.")
        parser.add_argument("--email", default="forge@example.com", help="Email for a new user.")
        parser.add_argument("--org", default="Forge Demo", help="Organization name to seed into.")
        parser.add_argument(
            "--allow-prod",
            action="store_true",
            help="Allow seeding when DEBUG is False (used by bootstrap_user).",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not options["allow_prod"]:
            raise CommandError(
                "Refusing to seed the dev starter library with DEBUG off. Use "
                "'bootstrap_user' to provision the production admin, or pass "
                "--allow-prod with explicit --user/--org."
            )
        user = self._ensure_user(options["user"], options["email"], options["password"])
        organization = self._ensure_org(options["org"])
        Membership.objects.get_or_create(
            user=user,
            organization=organization,
            team=None,
            defaults={"role": Membership.Role.OWNER},
        )

        resources_by_title = {}
        for title, description, body in RULESETS:
            resources_by_title[title] = self._ensure_resource(
                user, organization, Resource.ResourceType.RULESET, title, description, body, {}
            )
        for title, description, body in SKILLS:
            resources_by_title[title] = self._ensure_resource(
                user, organization, Resource.ResourceType.SKILL, title, description, body, {}
            )
        for title, description, schema in TOOLS:
            resources_by_title[title] = self._ensure_resource(
                user, organization, Resource.ResourceType.TOOL, title, description, "", schema
            )

        agents_created = 0
        for title, role, instructions, pin_titles, targets in TEMPLATE_AGENTS:
            if self._ensure_agent(
                user, organization, title, role, instructions, pin_titles, targets, resources_by_title
            ):
                agents_created += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {len(resources_by_title)} resources and {len(TEMPLATE_AGENTS)} template "
                f"agents into '{organization.name}' (owner: {user.username})."
            )
        )

    def _ensure_user(self, username, email, password) -> User:
        user = User.objects.filter(username=username).first()
        if user:
            return user
        return User.objects.create_user(username=username, email=email, password=password)

    def _ensure_org(self, name) -> Organization:
        organization = Organization.objects.filter(name=name).first()
        if organization:
            return organization
        return Organization.objects.create(name=name, slug=slugify(name))

    def _ensure_resource(self, actor, organization, resource_type, title, description, body, schema) -> Resource:
        existing = Resource.objects.filter(
            organization=organization, resource_type=resource_type, title=title
        ).first()
        if existing:
            if existing.latest_version is None:
                create_resource_version(
                    actor=actor,
                    resource=existing,
                    body=body,
                    schema=schema,
                    change_summary="Initial version",
                )
            return existing
        return create_resource_with_version(
            actor=actor,
            organization=organization,
            resource_type=resource_type,
            title=title,
            description=description,
            body=body,
            schema=schema,
        )

    def _ensure_agent(
        self, actor, organization, title, role, instructions, pin_titles, targets, resources_by_title
    ) -> bool:
        if Agent.objects.filter(organization=organization, title=title).exists():
            return False
        agent = Agent.objects.create(
            organization=organization,
            created_by=actor,
            title=title,
            role=role,
            instructions=instructions,
            canvas_layout={"nodes": [], "edges": []},
            compilation_settings={
                "includeToolSchemas": True,
                "export": {"targets": targets, "canonical": "claude", "referenceMode": True},
            },
        )
        for sort_order, pin_title in enumerate(pin_titles):
            resource = resources_by_title.get(pin_title)
            if resource is None or resource.latest_version is None:
                continue
            AgentResourcePin.objects.create(
                agent=agent,
                resource_version=resource.latest_version,
                sort_order=sort_order,
            )
        return True

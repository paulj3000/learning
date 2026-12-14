"""AI-07 quest assembly (LAI-AI-07; plan tests T7-3 to T7-7; OD-29; manager rulings 2026-12-13).

T7-3: candidates are authored parts only, each valid in the band-start context for every band.
T7-4: one model choice through the Question Studio staff path; every fallback gives the first
      valid candidate; at most one call per assembly; no AIInteractionAudit row.
T7-5: a draft `Quest` revision (never published), with its provenance; EDIT permission, deny by
      default, in the service and the admin action.
T7-6: the copy is authored: the model returns an id only, and no model text is stored.
T7-7: no child data reaches the prompt; different seeds give different plans.
Real content export; the fake model; no AWS.
"""

import copy
import logging
import uuid

import pytest
from django.contrib.admin.sites import AdminSite
from django.contrib.auth.models import Permission
from django.core.exceptions import PermissionDenied
from django.test import Client, RequestFactory

from apps.ai.models import AIInteractionAudit, AIServiceControl
from apps.ai.providers import override_model_client
from apps.ai.providers.base import ProviderError
from apps.ai.providers.fake import GUARDRAIL_BLOCK, FakeModelClient
from apps.catalog import authoring
from apps.catalog.admin import QuestAdmin
from apps.catalog.models import ContentRevision, Quest, RevisionStatus
from apps.quests import assembly
from apps.quests.plan_validator import (
    VALIDATOR_VERSION,
    PlanIssue,
    current_catalog_version,
    reference,
    validate_band_plan,
)
from apps.users.models import ADMIN_ONLY_SUB_PREFIX, ParentAccount

pytestmark = [pytest.mark.postgres, pytest.mark.django_db]

#: Serves PATHFINDER and EXPLORER, and has six valid candidates in the real content.
BASE = "the-volcano-awakens"
SEED = "0123456789abcdef"
OTHER_SEED = "fedcba9876543210"
QUESTS = "/admin/catalog/quest/"


@pytest.fixture
def content():
    from apps.catalog.importer import import_content

    import_content()
    return current_catalog_version()


@pytest.fixture
def base(content):
    return Quest.objects.get(slug=BASE)


def person(name, *codenames, staff=True, active=True, superuser=False):
    account = ParentAccount.objects.create(
        cognito_sub=f"{ADMIN_ONLY_SUB_PREFIX}{name}-{uuid.uuid4()}",
        admin_username=f"{name[:12]}-{uuid.uuid4().hex[:8]}",
        is_staff=staff,
        is_active=active,
        is_superuser=superuser,
    )
    for codename in codenames:
        account.user_permissions.add(Permission.objects.get(codename=codename))
    return ParentAccount.objects.get(pk=account.pk)  # a fresh permission cache


@pytest.fixture
def editor():
    return person("editor", "edit_content_draft")


@pytest.fixture
def model():
    """model(*scripted) installs a FakeModelClient for the assembly route and returns it."""
    contexts = []

    def install(*responses):
        client = FakeModelClient(responses)
        context = override_model_client(client)
        context.__enter__()
        contexts.append(context)
        return client

    yield install
    for context in reversed(contexts):
        context.__exit__(None, None, None)


def texts(request):
    return "\n".join(part.text for part in request.content)


def drafts(quest):
    return ContentRevision.objects.filter(
        record_key=quest.slug, kind="quest", status=RevisionStatus.DRAFT
    )


def added(candidate, body):
    """The one objective `candidate` adds to `body` (the base quest's published body)."""
    before = {o["id"] for s in body["stages"] for o in s["objectives"]}
    (extra,) = [
        o for s in candidate.body["stages"] for o in s["objectives"] if o["id"] not in before
    ]
    return extra


# --- T7-3: candidates from authored parts, valid at the start of play for every band ----------


class TestCandidates:
    def test_there_are_several_and_each_is_valid_for_every_band(self, base, content):
        found = assembly.candidates(base, SEED, content)
        assert 2 <= len(found) <= assembly.MAX_CANDIDATES
        for candidate in found:
            for band in base.age_bands:
                assert validate_band_plan(candidate.plan, band, content) == []

    def test_each_adds_exactly_one_authored_optional_objective(self, base, content):
        body = authoring.current_body(base)
        authored = {
            reference(o)
            for q in Quest.objects.filter(active=True)
            for s in q.source["stages"]
            for o in s["objectives"]
            if o.get("optional") is True
        }
        for candidate in assembly.candidates(base, SEED, content):
            extra = added(candidate, body)
            assert extra == candidate.objective
            assert extra["optional"] is True and reference(extra) in authored
            # Everything else is the base quest's body, consequences included.
            rest = copy.deepcopy(candidate.body)
            for stage in rest["stages"]:
                stage["objectives"] = [o for o in stage["objectives"] if o["id"] != extra["id"]]
            assert rest == body

    def test_the_authored_consequences_are_kept_in_the_body_and_absent_from_the_plan(
        self, base, content
    ):
        (candidate, *_) = assembly.candidates(base, SEED, content)
        body = authoring.current_body(base)
        assert candidate.body["completion"] == body["completion"]
        assert [s.get("worldChanges") for s in candidate.body["stages"]] == [
            s.get("worldChanges") for s in body["stages"]
        ]
        text = str(candidate.plan)
        assert "worldChanges" not in text and "setsNpcMemoryFlags" not in text

    def test_the_same_seed_gives_the_same_candidates(self, base, content):
        one = assembly.candidates(base, SEED, content)
        two = assembly.candidates(base, SEED, content)
        assert [c.body for c in one] == [c.body for c in two]

    def test_a_candidate_invalid_for_one_band_is_dropped(self, base, content, monkeypatch):
        bands = base.age_bands
        real = assembly.validate_band_plan

        def refuse_explorers(plan, band, version):
            return ["refused"] if band == "EXPLORER" else real(plan, band, version)

        monkeypatch.setattr(assembly, "validate_band_plan", refuse_explorers)
        assert "EXPLORER" in bands
        assert assembly.candidates(base, SEED, content) == []

    def test_no_candidate_means_no_draft_and_no_call(self, base, editor, model, monkeypatch):
        fake = model()
        monkeypatch.setattr(assembly, "candidates", lambda *a: [])
        with pytest.raises(assembly.AssemblyRefused) as refused:
            assembly.assemble(base, user=editor, seed=SEED)
        assert refused.value.code == "NO_CANDIDATE"
        assert fake.requests == [] and not drafts(base).exists()

    def test_no_catalog_means_no_draft(self, editor):
        quest = Quest(slug="nothing")
        with pytest.raises(assembly.AssemblyRefused) as refused:
            assembly.assemble(quest, user=editor, seed=SEED)
        assert refused.value.code == "NO_CATALOG"

    @pytest.mark.parametrize("seed", ["short", "NOT-HEX-0123456789", "0123456789ABCDEF"])
    def test_a_malformed_seed_is_refused(self, base, editor, seed):
        with pytest.raises(assembly.AssemblyRefused) as refused:
            assembly.assemble(base, user=editor, seed=seed)
        assert refused.value.code == "SEED"


# --- T7-4: one model choice through the staff path, and every fallback --------------------------


class TestModelChoice:
    def test_the_model_picks_one_candidate(self, base, content, editor, model):
        found = assembly.candidates(base, SEED, content)
        fake = model({"candidateId": found[1].id})
        draft = assembly.assemble(base, user=editor, seed=SEED)
        assert len(fake.requests) == 1
        assert draft.body == found[1].body
        assert f"choice AI {found[1].id};" in draft.note

    def test_the_request_offers_only_the_valid_candidate_ids(self, base, content, editor, model):
        found = assembly.candidates(base, SEED, content)
        fake = model()
        assembly.assemble(base, user=editor, seed=SEED)
        (request,) = fake.requests
        assert request.route == assembly.ROUTE
        enum = request.output_schema["properties"]["candidateId"]["enum"]
        assert enum == [c.id for c in found]
        assert request.fake_hints == {"candidateIds": enum}

    def first_fallback(self, base, content, editor, reason, calls, monkeypatch):
        logged = []
        monkeypatch.setattr(assembly, "_log", lambda *a, **fields: logged.append(fields))
        found = assembly.candidates(base, SEED, content)
        draft = assembly.assemble(base, user=editor, seed=SEED)
        assert draft.body == found[0].body
        assert f"choice FALLBACK {found[0].id};" in draft.note
        (fields,) = logged
        assert (fields["reason"], fields["called"]) == (reason, calls == 1)
        return draft

    def test_ai_off_gives_the_first_candidate(self, base, content, editor, settings, monkeypatch):
        settings.LAI_AI_PROVIDER = "disabled"
        self.first_fallback(base, content, editor, "AI_OFF", 0, monkeypatch)

    def test_the_kill_switch_gives_the_first_candidate_without_a_call(
        self, base, content, editor, model, monkeypatch
    ):
        AIServiceControl.objects.create(pk=1, model_calls_enabled=False)
        fake = model()
        self.first_fallback(base, content, editor, "KILL_SWITCH", 0, monkeypatch)
        assert fake.requests == []

    def test_studio_switched_off_gives_the_first_candidate_without_a_call(
        self, base, content, editor, model, monkeypatch
    ):
        from apps.question_studio.models import StudioLimits

        limits = StudioLimits.current()
        limits.generation_enabled = False
        limits.save()
        fake = model()
        self.first_fallback(base, content, editor, "STUDIO_DISABLED", 0, monkeypatch)
        assert fake.requests == []

    def test_an_exhausted_staff_token_cap_gives_the_first_candidate_without_a_call(
        self, base, content, editor, model, monkeypatch
    ):
        from apps.question_studio.models import StudioLimits

        limits = StudioLimits.current()
        limits.max_tokens_per_day = 0
        limits.save()
        fake = model()
        self.first_fallback(base, content, editor, "TOKEN_CAP", 0, monkeypatch)
        assert fake.requests == []

    def test_an_open_breaker_gives_the_first_candidate_without_a_call(
        self, base, content, editor, model, monkeypatch
    ):
        fake = model()
        monkeypatch.setattr(assembly, "breaker_open", lambda client: client is fake)
        self.first_fallback(base, content, editor, "CIRCUIT_OPEN", 0, monkeypatch)
        assert fake.requests == []

    @pytest.mark.parametrize(
        ("reply", "reason"),
        [
            ({"candidateId": "c99"}, "INVALID_CHOICE"),
            ({"candidateId": 2}, "INVALID_CHOICE"),
            ({"candidateId": None}, "INVALID_CHOICE"),
            ({"candidateId": "c2", "spokenText": "Hello"}, "INVALID_CHOICE"),
            ({}, "INVALID_CHOICE"),
            ("c2", "INVALID_CHOICE"),
            (None, "INVALID_CHOICE"),
            (ProviderError(), "PROVIDER_ERROR"),
            (RuntimeError("provider bug"), "PROVIDER_ERROR"),
        ],
        ids=repr,
    )
    def test_an_invalid_reply_or_failure_gives_the_first_candidate_after_one_call(
        self, base, content, editor, model, reply, reason, monkeypatch
    ):
        fake = model(reply)
        self.first_fallback(base, content, editor, reason, 1, monkeypatch)
        assert len(fake.requests) == 1

    def test_a_guardrail_block_gives_the_first_candidate(
        self, base, content, editor, model, monkeypatch
    ):
        fake = model(GUARDRAIL_BLOCK)
        self.first_fallback(base, content, editor, "GUARDRAIL", 1, monkeypatch)
        assert len(fake.requests) == 1

    def test_one_candidate_needs_no_call(self, base, content, editor, model, monkeypatch):
        (first, *_) = assembly.candidates(base, SEED, content)
        monkeypatch.setattr(assembly, "candidates", lambda *a: [first])
        fake = model()
        draft = assembly.assemble(base, user=editor, seed=SEED)
        assert fake.requests == [] and draft.body == first.body

    def test_never_more_than_one_call_and_never_a_child_audit_row(
        self, base, content, editor, model
    ):
        fake = model(ProviderError(), {"candidateId": "c2"})
        assembly.assemble(base, user=editor, seed=SEED)
        assert len(fake.requests) == 1
        assert not AIInteractionAudit.objects.exists()

    def test_a_failed_call_is_told_to_the_breaker(self, base, content, editor, model, monkeypatch):
        told = []
        fake = model(ProviderError())
        monkeypatch.setattr(assembly, "record_breaker", lambda c, cat: told.append((c, cat)))
        assembly.assemble(base, user=editor, seed=SEED)
        assert told == [(fake, ProviderError.category)]


# --- T7-5: a draft, never published, with its provenance -------------------------------------


class TestDraft:
    def test_it_is_a_draft_and_nothing_is_published(self, base, content, editor, model):
        model()
        published = base.published_revision_id
        before = copy.deepcopy(base.source)
        draft = assembly.assemble(base, user=editor, seed=SEED)
        base.refresh_from_db()
        assert draft.status == RevisionStatus.DRAFT
        assert draft.validation_report == []
        assert draft.created_by == editor and draft.published_at is None
        assert base.published_revision_id == published and base.source == before

    def test_the_note_records_the_provenance(self, base, content, editor, model):
        model()
        draft = assembly.assemble(base, user=editor, seed=SEED)
        for part in (
            f"base {BASE};",
            f"seed {SEED};",
            f"catalog {content};",
            f"validator v{VALIDATOR_VERSION};",
            "plan v1;",
        ):
            assert part in draft.note
        assert len(draft.note) <= 300

    def test_an_administrator_publishes_it_through_the_usual_step(
        self, base, content, editor, model
    ):
        model()
        draft = assembly.assemble(base, user=editor, seed=SEED)
        approver = person("approver", "edit_content_draft", "publish_content")
        authoring.publish(draft, user=approver)
        base.refresh_from_db()
        assert base.source["stages"] == draft.body["stages"]

    def test_the_log_line_holds_ids_versions_outcome_and_tokens_only(
        self, base, content, editor, model, caplog
    ):
        found = assembly.candidates(base, SEED, content)
        model({"candidateId": found[1].id})
        with caplog.at_level(logging.INFO, logger="lai.ai.assembly"):
            assembly.assemble(base, user=editor, seed=SEED)
        (record,) = [r for r in caplog.records if r.name == "lai.ai.assembly"]
        fields = record.assembly
        assert set(fields) <= {
            "baseQuestId",
            "seed",
            "catalogVersion",
            "validatorVersion",
            "planVersion",
            "promptVersion",
            "outcome",
            "reason",
            "candidates",
            "called",
            "model_id",
            "input_tokens",
            "output_tokens",
            "revision",
        }
        assert fields["outcome"] == "DRAFT_AI" and fields["called"] is True
        logged = str(fields) + record.getMessage()
        assert found[1].objective["label"] not in logged
        assert assembly.SYSTEM_PROMPT[:40] not in logged


class TestPermission:
    @pytest.mark.parametrize(
        "user",
        [
            None,
            "no-permission",
            "inactive",
            "not-staff",
        ],
    )
    def test_without_edit_permission_nothing_is_called_or_written(self, base, model, user):
        users = {
            None: None,
            "no-permission": lambda: person("plain"),
            "inactive": lambda: person("gone", "edit_content_draft", active=False),
            "not-staff": lambda: person("out", "edit_content_draft", staff=False),
        }
        account = users[user]() if users[user] else None
        fake = model()
        with pytest.raises(authoring.NotPermitted):
            assembly.assemble(base, user=account, seed=SEED)
        assert fake.requests == [] and not drafts(base).exists()


class TestAdminAction:
    def post(self, client, quests):
        return client.post(
            QUESTS,
            {"action": "assemble_draft", "_selected_action": [q.pk for q in quests], "index": 0},
        )

    def client_for(self, account):
        client = Client()
        client.force_login(account, backend="apps.users.backends.AdminPasswordBackend")
        return client

    def test_anonymous_is_sent_to_log_in_and_nothing_is_made(self, base, model):
        fake = model()
        response = self.post(Client(), [base])
        assert response.status_code == 302 and "/login/" in response["Location"]
        assert fake.requests == [] and not drafts(base).exists()

    def test_staff_without_edit_permission_is_not_offered_the_action(self, base, model):
        fake = model()
        client = self.client_for(person("viewer"))
        page = client.get(QUESTS)
        assert page.status_code == 200
        assert "assemble_draft" not in page.content.decode()
        self.post(client, [base])
        assert fake.requests == [] and not drafts(base).exists()

    def test_calling_the_action_without_permission_is_forbidden(self, base, model):
        fake = model()
        request = RequestFactory().post(QUESTS)
        request.user = person("viewer")
        with pytest.raises(PermissionDenied):
            QuestAdmin(Quest, AdminSite()).assemble_draft(request, Quest.objects.filter(pk=base.pk))
        assert fake.requests == [] and not drafts(base).exists()

    def test_an_editor_makes_a_draft(self, base, editor, model):
        model()
        client = self.client_for(editor)
        assert "assemble_draft" in client.get(QUESTS).content.decode()
        response = self.post(client, [base])
        assert response.status_code == 302
        (draft,) = drafts(base)
        assert draft.created_by == editor and draft.status == RevisionStatus.DRAFT

    def test_too_many_quests_at_once_makes_nothing(self, base, editor, model):
        fake = model()
        many = list(Quest.objects.filter(active=True)[: assembly.MAX_PER_ACTION + 1])
        assert len(many) > assembly.MAX_PER_ACTION
        self.post(self.client_for(editor), many)
        assert (
            fake.requests == []
            and not ContentRevision.objects.filter(
                status=RevisionStatus.DRAFT, created_by=editor
            ).exists()
        )


# --- T7-6 and T7-7: authored copy, no child data, seeds vary -----------------------------------


class TestCopyAndPrivacy:
    def test_the_model_returns_an_id_and_no_model_text_is_stored(
        self, base, content, editor, model
    ):
        found = assembly.candidates(base, SEED, content)
        model({"candidateId": found[1].id})
        draft = assembly.assemble(base, user=editor, seed=SEED)
        extra = added(found[1], authoring.current_body(base))
        source = {
            o["id"]: o["label"]
            for q in Quest.objects.filter(active=True)
            for s in q.source["stages"]
            for o in s["objectives"]
        }
        assert extra["label"] == source[extra["id"]]  # the authored label, unchanged
        assert draft.body == found[1].body

    def test_no_child_data_reaches_the_prompt(self, base, content, editor, model, families):
        fake = model()
        assembly.assemble(base, user=editor, seed=SEED)
        (request,) = fake.requests
        sent = request.system_prompt + texts(request) + str(request.fake_hints)
        for child in (families.a1, families.a2, families.b1, families.b2):
            assert child.nickname not in sent
            assert str(child.pk) not in sent
        assert str(editor.pk) not in sent and editor.admin_username not in sent
        assert "child" not in assembly.assemble.__code__.co_varnames  # no child argument

    def test_different_seeds_give_different_plans(self, base, content):
        one = [c.body for c in assembly.candidates(base, SEED, content)]
        two = [c.body for c in assembly.candidates(base, OTHER_SEED, content)]
        assert one != two


# --- the daily staff token cap is charged, not only checked (manager ruling, 2026-12-13) ------


class TestStaffTokenCap:
    def spend(self):
        from apps.question_studio.models import StaffModelSpend

        return StaffModelSpend.objects.filter(purpose="QUEST_ASSEMBLY")

    def test_an_assembly_call_is_charged_to_the_studio_cap(
        self, base, content, editor, model, settings
    ):
        from apps.question_studio.generation import tokens_today

        settings.LAI_AI_MAX_ATTEMPTS = 1  # one send: the reported counts are the whole charge

        before = tokens_today()
        model()  # the fake reports 10 input and 20 output tokens
        assembly.assemble(base, user=editor, seed=SEED)
        (row,) = self.spend()
        assert (row.input_tokens, row.output_tokens) == (10, 20)
        assert (row.requested_by, row.record_key) == (editor, f"{SEED}:{BASE}")
        assert tokens_today() == before + 30

    @pytest.mark.parametrize("reply", [ProviderError(), {"candidateId": "c99"}, GUARDRAIL_BLOCK])
    def test_a_failed_or_refused_call_is_still_charged(self, base, content, editor, model, reply):
        model(reply)
        assembly.assemble(base, user=editor, seed=SEED)
        assert self.spend().count() == 1

    def test_no_call_means_no_charge(self, base, content, editor, model):
        AIServiceControl.objects.create(pk=1, model_calls_enabled=False)
        fake = model()
        assembly.assemble(base, user=editor, seed=SEED)
        assert fake.requests == [] and not self.spend().exists()

    def test_assembly_spend_exhausts_the_cap_then_falls_back_without_a_call(
        self, base, content, editor, model, monkeypatch, settings
    ):
        from apps.question_studio.models import StudioLimits

        settings.LAI_AI_MAX_ATTEMPTS = 1

        limits = StudioLimits.current()
        limits.max_tokens_per_day = 30  # exactly one fake call
        limits.save()
        fake = model()
        assembly.assemble(base, user=editor, seed=SEED)
        assert len(fake.requests) == 1
        self.first = assembly.candidates(base, OTHER_SEED, content)[0]
        draft = assembly.assemble(base, user=editor, seed=OTHER_SEED)
        assert len(fake.requests) == 1  # the cap is spent: no second call
        assert draft.body == self.first.body and "choice FALLBACK" in draft.note

    def test_assembly_spend_counts_against_studio_batches_too(self, base, content, editor, model):
        from apps.question_studio.generation import tokens_today
        from apps.question_studio.models import StaffModelSpend

        StaffModelSpend.objects.create(
            purpose="QUEST_ASSEMBLY", input_tokens=1_000, output_tokens=234
        )
        assert tokens_today() == 1_234


# --- follow-up (LAI-09 on #458; manager ruling 2026-12-13) ---------------------------------------


class TestTheRequestAsBedrockSeesIt:
    """`ModelRequest.content` is a tuple of `ContentPart`s; instructions stay unwrapped and the
    one wrapped block is the guarded marker, as Question Studio and `run_turn` send."""

    def request(self, base, editor, model):
        fake = model()
        assembly.assemble(base, user=editor, seed=SEED)
        (request,) = fake.requests
        return request

    def test_the_content_is_content_parts_with_one_guarded_marker(self, base, editor, model):
        from apps.ai.providers.base import ContentPart

        request = self.request(base, editor, model)
        assert isinstance(request.content, tuple)
        assert all(isinstance(part, ContentPart) for part in request.content)
        assessed = [part for part in request.content if part.assessed]
        assert [(p.text, p.guarded, p.untrusted) for p in assessed] == [
            (assembly.NO_STAFF_INPUT, True, False)
        ]

    def test_bedrock_wraps_no_instruction_and_the_privacy_review_passes(self, base, editor, model):
        from apps.ai.providers import privacy
        from apps.ai.providers.bedrock import BedrockModelClient
        from apps.ai.tests.test_guardrail_content_layout import INSTRUCTION_WORDS

        request = self.request(base, editor, model)
        client = BedrockModelClient(
            region="us-west-1",
            model_id="m",
            guardrail_id="g",
            guardrail_version="1",
            timeout_seconds=10,
            client=object(),
        )
        blocks = client.converse_arguments(request)["messages"][0]["content"]
        wrapped = [b["guardContent"]["text"]["text"] for b in blocks if "guardContent" in b]
        assert wrapped == [assembly.NO_STAFF_INPUT]
        assert not any(w in wrapped[0].lower() for w in INSTRUCTION_WORDS)
        assert any("reply with" in b.get("text", "").lower() for b in blocks)
        privacy.review(request)  # raises PrivacyReviewError on a finding


class TestConservativeCharge:
    def spend(self):
        from apps.question_studio.models import StaffModelSpend

        return StaffModelSpend.objects.filter(purpose="QUEST_ASSEMBLY")

    def bound(self, request):
        sent = [request.system_prompt, *(p.text for p in request.content)]
        sent.append(__import__("json").dumps(request.output_schema, sort_keys=True))
        return sum(len(t.encode("utf-8")) for t in sent), request.max_output_tokens

    @pytest.mark.parametrize("failure", [ProviderError(), RuntimeError("bug")], ids=repr)
    def test_a_failed_call_is_charged_an_upper_bound(self, base, editor, model, failure):
        from apps.ai.providers.base import InvalidModelResponse

        for reply in (failure, InvalidModelResponse()):
            fake = model(reply)
            assembly.assemble(base, user=editor, seed=SEED)
            row = self.spend().order_by("-created_at").first()
            text_bytes, ceiling = self.bound(fake.requests[-1])
            sends = assembly.send_counts(fake)[1]
            assert sends == 2  # LAI_AI_MAX_ATTEMPTS in tests: botocore may send twice
            assert row.input_tokens >= sends * text_bytes  # a token covers at least one byte
            assert row.input_tokens == sends * (text_bytes + assembly.FRAMING_TOKENS)
            assert row.output_tokens == sends * ceiling

    def built(self, base):
        found = assembly.candidates(base, SEED, current_catalog_version())
        return assembly.ModelRequest(
            route=assembly.ROUTE,
            system_prompt=assembly.SYSTEM_PROMPT,
            content=assembly.prompt_content(base, found),
            output_schema=assembly.output_schema(found),
            schema_name="quest_assembly_choice",
            max_output_tokens=50,
            temperature=0.0,
        )

    def test_reported_counts_alone_when_one_send_was_possible(self, base, settings):
        settings.LAI_AI_MAX_ATTEMPTS = 1
        client = FakeModelClient()
        assert assembly.charged_tokens(self.built(base), FakeReply(10, 20), client) == (10, 20)

    def test_a_retry_that_may_have_preceded_the_answer_is_charged(self, base, settings):
        settings.LAI_AI_MAX_ATTEMPTS = 3
        built = self.built(base)
        bound_in, bound_out = assembly.send_bound(built)
        assert assembly.charged_tokens(built, FakeReply(10, 20), FakeModelClient()) == (
            10 + 2 * bound_in,
            20 + 2 * bound_out,
        )

    @pytest.mark.parametrize("reported", [(None, None), (10, None), (None, 20)])
    def test_missing_counts_are_charged_the_bound(self, base, reported):
        built = self.built(base)
        assert assembly.charged_tokens(built, FakeReply(*reported)) == assembly.charged_tokens(
            built
        )

    @pytest.mark.parametrize("refusal", ["privacy", "circuit", "configuration"])
    def test_a_call_refused_before_sending_is_not_charged_and_not_told_to_the_breaker(
        self, base, editor, model, monkeypatch, refusal
    ):
        from apps.ai.providers.privacy import PrivacyReviewError
        from apps.ai.providers.routing import CircuitOpen

        error = {
            "privacy": PrivacyReviewError(),
            "circuit": CircuitOpen(),
            "configuration": assembly.ProviderConfigurationError(),
        }[refusal]
        told = []
        monkeypatch.setattr(assembly, "record_breaker", lambda c, cat: told.append(cat))
        model(error)
        draft = assembly.assemble(base, user=editor, seed=SEED)
        assert "choice FALLBACK" in draft.note
        assert not self.spend().exists() and told == []

    def test_the_record_names_the_seed_and_the_quest(self, base, editor, model):
        model()
        assembly.assemble(base, user=editor, seed=SEED)
        (row,) = self.spend()
        assert row.record_key == f"{SEED}:{BASE}"


class FakeReply:
    def __init__(self, input_tokens, output_tokens):
        self.input_tokens = input_tokens
        self.output_tokens = output_tokens


class TestTwoTargets:
    """LAI-09 on #458: one invoke can be targets x attempts billed sends (botocore retries, and the
    router's fallback after TIMEOUT, THROTTLED or UNAVAILABLE)."""

    def routed(self, first, second):
        from apps.ai.tests.test_provider_routing import routed

        return routed(first, second)

    def charged(self, base, editor, client):
        from apps.question_studio.models import StaffModelSpend

        with override_model_client(client):
            assembly.assemble(base, user=editor, seed=SEED)
        (row,) = StaffModelSpend.objects.filter(purpose="QUEST_ASSEMBLY")
        return row.input_tokens, row.output_tokens

    def test_the_first_times_out_and_the_second_answers(self, base, content, editor, settings):
        from apps.ai.providers.base import ProviderTimeout

        settings.LAI_AI_MAX_ATTEMPTS = 2
        first = FakeModelClient([ProviderTimeout()])
        second = FakeModelClient()  # reports 10 and 20
        client = self.routed(first, second)
        charged = self.charged(base, editor, client)
        assert len(first.requests) == len(second.requests) == 1 and client.fell_back
        bound_in, bound_out = assembly.send_bound(second.requests[0])
        before = 2 + (2 - 1)  # every attempt of the first target, and the second's retries
        assert charged == (10 + before * bound_in, 20 + before * bound_out)

    def test_both_fail_and_every_possible_send_is_charged(self, base, content, editor, settings):
        from apps.ai.providers.base import ProviderTimeout

        settings.LAI_AI_MAX_ATTEMPTS = 3
        first = FakeModelClient([ProviderTimeout()])
        second = FakeModelClient([ProviderTimeout()])
        charged = self.charged(base, editor, self.routed(first, second))
        bound_in, bound_out = assembly.send_bound(first.requests[0])
        assert charged == (6 * bound_in, 6 * bound_out)  # 2 targets x 3 attempts

    def test_a_target_that_says_it_tries_more_is_bounded_by_its_own_count(self, settings):
        settings.LAI_AI_MAX_ATTEMPTS = 1
        first, second = FakeModelClient(), FakeModelClient()
        first.max_attempts = 3  # a Bedrock client carries its own max_attempts
        assert assembly.send_counts(self.routed(first, second)) == (2, 4)  # 3 - 1 retries, 3 + 1


# --- OD-37: tell-a-story-together's journal note is reworded; the rule is unchanged ----------
# (owner decision OD-37, 2026-12-13: "with your name on it" tripped the personal-information
# rule.) The copy finding is gone. Assembly still has no candidate for this quest, for a second
# reason found here and reported to the owner, not fixed: the quest is offered to PATHFINDER and
# EXPLORER, but its SOLVE adventure, the-storykeepers-tale, serves PATHFINDER only. light-the-harbor
# had the same kind of finding; OD-38 removed SPROUT from its bands, so assembly now accepts it
# (`apps/quests/tests/test_od38_light_the_harbor_bands.py`).

STORY = "tell-a-story-together"
OLD_NOTE = "Your story sits on Keeper Quill's shelf, with your name on it."
NEW_NOTE = "Your very own story sits on Keeper Quill's shelf."


@pytest.mark.postgres
@pytest.mark.django_db
class TestTheStoryJournalNote:
    @pytest.fixture
    def story(self, content):
        return authoring.current_body(Quest.objects.get(slug=STORY))

    def test_the_rule_is_unchanged_and_still_refuses_the_old_note(self):
        from apps.quests.plan_validator import unsafe

        assert unsafe(OLD_NOTE)
        assert not unsafe(NEW_NOTE)

    def test_the_imported_quest_carries_the_new_note(self, story):
        assert story["completion"]["journalNote"] == NEW_NOTE
        assert "\u2014" not in NEW_NOTE  # no em dash in child-facing copy

    def test_every_band_passes_the_authored_copy_rule(self, story, content):
        plan = assembly.plan_of(story, seed=SEED, catalog_version=content)
        for band in story["ageBands"]:
            issues = validate_band_plan(plan, band, content)
            assert not [issue for issue in issues if issue.code == "UNSAFE_COPY"], (band, issues)

    def test_the_only_finding_left_is_the_explorer_band_of_its_adventure(self, story, content):
        """Not a copy finding: an owner content decision, reported with OD-37."""
        plan = assembly.plan_of(story, seed=SEED, catalog_version=content)
        assert story["ageBands"] == ["PATHFINDER", "EXPLORER"]
        assert validate_band_plan(plan, "PATHFINDER", content) == []
        assert validate_band_plan(plan, "EXPLORER", content) == [
            PlanIssue("quest.stages[1].objectives[0].adventureSlug", "ADVENTURE_UNAVAILABLE")
        ]
        assert assembly.candidates(Quest.objects.get(slug=STORY), SEED, content) == []

    def test_light_the_harbor_is_accepted_after_od38(self, content):
        harbor = Quest.objects.get(slug="light-the-harbor")
        assert assembly.candidates(harbor, SEED, content) != []
